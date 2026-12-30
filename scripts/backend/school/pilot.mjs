// Isolated rehearsal only. All roles share one synthetic household and a virtual clock.
// No third party calls, service credentials, real identities, or external network binding.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {school,pilotTeachers} from './school.mjs';
import {memory} from './store.mjs';
import {deliver} from './delivery.mjs';
import {pdf} from './receipt.mjs';
import {hour} from './schedule.mjs';

const port=8391,host='127.0.0.1:'+port,base='http://'+host;
const db=memory(),mail=new Map(),orders=new Map(),signals=new Map();
let offset=0;
const clock=()=>Date.now()+offset;
const api=school(db,clock);
await api.seed(pilotTeachers().map(t=>({...t,active:true,rate:2500})));
const sid=await api.enrol({name:'Alex',email:'alex@example.invalid',locale:'en',zone:'America/Sao_Paulo'});
const roster=await api.catalogue();
async function drain(){
  while(await deliver(db,clock,async m=>{mail.set(m.key,m);return true},base)){}
}
const bundle=readFileSync(new URL('./pilot-client.js',import.meta.url));
const style=readFileSync(new URL('./pilot.css',import.meta.url));
const shell='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ASH-TRA · Campus pilot</title><link rel="stylesheet" href="/pilot.css"><body><header><strong>ASH-TRA</strong>　 Campus · LOCAL TEST</header><main></main><p id="error" role="alert"></p><script src="/pilot.js"></script>';
const lessonFor=async id=>(await api.campus(sid)).lessons.find(l=>l.id===id);
async function roomAccess(a){
  const l=a.token?await api.join(a.token):await api.access(a.teacher,a.id);
  if(!l.room)throw Error('Classroom opens fifteen minutes before the lesson');
  return l;
}
async function action(a){
  const tid=a.teacher||'ashlyn';
  const t=roster.find(x=>x.id===tid);
  if(!t)throw Error('Unknown teacher');
  switch(a.op){
    case 'settings':
      new Intl.DateTimeFormat(a.locale,{timeZone:a.zone});
      if(!['en','pt-BR'].includes(a.locale))throw Error('Language');
      await db.run(tx=>tx.put('students',{...tx.get('students',sid),zone:a.zone,locale:a.locale}));break;
    case 'hold':{
      const o=await api.checkout(sid,{teacher:tid,key:a.key,programme:a.programme,start:a.start,count:a.count,credit:a.credit===true});
      if(o.state==='held'){
        const session='test-'+o.id;
        await api.bind(o.id,session);orders.set(o.id,{...o,session});
      }
      break;
    }
    case 'paid':case 'failed':{
      const o=orders.get(a.id);
      if(!o)throw Error('Checkout closed');
      await api.settle({id:o.id,event:'test-'+randomUUID(),session:o.session,status:a.op,total:o.price.total,currency:o.price.currency});
      orders.delete(o.id);break;
    }
    case 'cancel':await api.cancel(sid,a.id,a.version);break;
    case 'move':await api.move(sid,a.id,a.start,a.version);break;
    case 'block':await api.block(tid,a.start,a.start+hour);break;
    case 'jump':{
      const lesson=await lessonFor(a.id);
      if(!lesson||![1440,60,10,-60].includes(a.minutes))throw Error('Clock');
      offset=Math.max(offset,lesson.start-a.minutes*60000-Date.now());break;
    }
    case 'report':await api.report(tid,a.id,a);break;
    case 'share':await api.share(tid,a.id,a.title,a.body);break;
    case 'subscribe':await api.subscribe(sid,[t.school,'offers'],'pilot-1');break;
    case 'confirm':await api.confirm(a.code);return {ok:true};
    case 'unsubscribe':await api.unsubscribe(sid);break;
    case 'join':return {...await (a.token?api.join(a.token):api.access(tid,a.id)),now:clock()};
    case 'signal':{
      const l=await roomAccess(a);
      const role=l.moderator?'teacher':'student';
      const list=signals.get(l.room)||[];
      if(a.message){
        if(list.length>=1000)throw Error('Room limit');
        list.push({role,data:a.message});
        signals.set(l.room,list);
      }
      return {cursor:list.length,messages:list.slice(a.cursor||0).filter(m=>m.role!==role)};
    }
    case 'view':break;
    default:throw Error('Unknown action');
  }
  const campus=await api.campus(sid);
  await drain();
  return {now:clock(),roster,slots:await api.availability(tid,clock(),28),offer:await api.offer(sid,tid),
    orders:[...orders.values()].filter(o=>o.until>clock()),campus,
    diary:a.staff?await api.diary(tid):undefined,inbox:[...mail.values()].reverse(),
    subscribed:(await api.audience(t.school)).length>0};
}
const server=createServer(async(req,res)=>{
  const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store',
    'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});res.end(data)};
  const json=(data,status=200)=>send(status,'application/json',JSON.stringify(data));
  if(req.headers.host!==host)return json({},403);
  try{
    if(req.method==='GET'){
      if(['/', '/campus/','/join/','/confirm/','/teacher/'].includes(req.url))return send(200,'text/html; charset=utf-8',shell);
      if(req.url==='/pilot.js')return send(200,'text/javascript',bundle);
      if(req.url==='/pilot.css')return send(200,'text/css',style);
      if(req.url.startsWith('/receipt/')){
        const r=(await api.campus(sid)).receipts.find(r=>'/receipt/'+r.id===req.url);
        if(r)return send(200,'application/pdf',pdf(r));
      }
      return json({},404);
    }
    if(req.method!=='POST'||req.url!=='/api'||req.headers.origin!==base||req.headers['content-type']!=='application/json')return json({},403);
    let raw='';
    req.setEncoding('utf8');
    for await(const chunk of req){raw+=chunk;if(raw.length>65000)return json({},413)}
    return json(await action(JSON.parse(raw)));
  }catch(e){return json({error:e.message},409)}
});
server.listen(port,'127.0.0.1',()=>console.log('Synthetic data only · '+base));
