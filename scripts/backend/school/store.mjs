// One transaction boundary for inventory, money, lessons and queued work.
// SQLite is the disposable local harness. PostgreSQL is for an isolated staging DB.
import { DatabaseSync } from 'node:sqlite';

const schema = `
CREATE TABLE IF NOT EXISTS school_records (
  kind TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL,
  PRIMARY KEY(kind,id)
);
CREATE TABLE IF NOT EXISTS school_slots (
  teacher TEXT NOT NULL, starts BIGINT NOT NULL, student TEXT NOT NULL, lesson TEXT UNIQUE NOT NULL,
  PRIMARY KEY(teacher,starts), UNIQUE(student,starts)
);`;

// Domain commands are synchronous. Only the DB adapter does network I/O.
function unit(rows,slots,command) {
  const data=new Map(), edits=new Map(), booked=new Map(slots.map(r=>[r.lesson,{...r, starts:Number(r.starts)}]));
  for (const {kind,id,body} of rows) {
    if(!data.has(kind)) data.set(kind,new Map());
    data.get(kind).set(id,JSON.parse(body));
  }
  const writes=[], released=[];
  const tx={
    get:(kind,id)=>data.get(kind)?.get(id),
    list:(kind)=>[...(data.get(kind)?.values()??[])],
    put(kind,item){
      if(!item.id) throw Error('Missing record ID');
      if(!data.has(kind)) data.set(kind,new Map());
      data.get(kind).set(item.id,item);
      edits.set(kind+'|'+item.id,{kind,id:item.id,item});
      return item;
    },
    slots:()=>[...booked.values()],
    reserve(row){booked.set(row.lesson,row);writes.push(row)},
    release(lesson){booked.delete(lesson);released.push(lesson)}
  };
  const result=command(tx);
  if(result?.then) throw Error('Async work must run outside the transaction');
  return {result,released,writes,edits:[...edits.values()]};
}
const save='INSERT INTO school_records(kind,id,body) VALUES($1,$2,$3) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body';
const reserve='INSERT INTO school_slots(teacher,starts,student,lesson) VALUES($1,$2,$3,$4)';
const remove='DELETE FROM school_slots WHERE lesson=$1';
const local=s=>s.replace(/\$\d/g,'?');
export function memory(path=':memory:'){
  const db=new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout=5000;'+schema);
  return {close:()=>db.close(),async run(fn){
    db.exec('BEGIN IMMEDIATE');
    try{
      const u=unit(db.prepare('SELECT * FROM school_records').all(),db.prepare('SELECT * FROM school_slots').all(),fn);
      for(const id of u.released) db.prepare(local(remove)).run(id);
      for(const r of u.writes) db.prepare(local(reserve)).run(r.teacher,r.starts,r.student,r.lesson);
      for(const e of u.edits) db.prepare(local(save)).run(e.kind,e.id,JSON.stringify(e.item));
      db.exec('COMMIT');
      return u.result;
    }catch(e){db.exec('ROLLBACK');throw e}
  }};
}

// Pass an already configured, restricted pg Pool. Never expose this schema to PostgREST.
// Serialize the small school pilot across workers. Replace snapshot reads with indexed
// repositories before multi-school scale. No schema creation is run automatically.
export function postgres(pool){
  return {async run(fn){
    const c=await pool.connect();
    try{
      await c.query('BEGIN');
      await c.query('SET LOCAL search_path TO ashtra_school, pg_catalog');
      await c.query('LOCK TABLE school_slots,school_records IN SHARE ROW EXCLUSIVE MODE');
      const u=unit((await c.query('SELECT * FROM school_records')).rows,(await c.query('SELECT * FROM school_slots')).rows,fn);
      for(const id of u.released) await c.query(remove,[id]);
      for(const r of u.writes) await c.query(reserve,[r.teacher,r.starts,r.student,r.lesson]);
      for(const e of u.edits) await c.query(save,[e.kind,e.id,JSON.stringify(e.item)]);
      await c.query('COMMIT');
      return u.result;
    }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
  }};
}
export const stagingDDL=`BEGIN;
CREATE SCHEMA ashtra_school;
REVOKE ALL ON SCHEMA ashtra_school FROM PUBLIC,anon,authenticated;
SET LOCAL search_path TO ashtra_school,pg_catalog;
${schema}
REVOKE ALL ON ALL TABLES IN SCHEMA ashtra_school FROM PUBLIC,anon,authenticated;
ALTER TABLE school_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_slots ENABLE ROW LEVEL SECURITY;
COMMIT;`;
