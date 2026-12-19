"""Isolated synthetic school operations. This module cannot contact a service."""
import hashlib
import json
import re
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from catalog import LANGS, INTENTS, PROGRAMMES, SERVICES, SCHOOLS, ZONE, estimate, INBOX
from correspondence import render, DOCS, MAIL, FIELDS

SCHEMA = """
CREATE TABLE IF NOT EXISTS people(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS cases(
 id TEXT PRIMARY KEY,person TEXT NOT NULL REFERENCES people,school TEXT NOT NULL,
 payload TEXT NOT NULL,stage TEXT NOT NULL DEFAULT 'new',created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS events(
 sequence INTEGER PRIMARY KEY,case_id TEXT REFERENCES cases,kind TEXT,value TEXT,
 created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS outbox(
 id INTEGER PRIMARY KEY, case_id TEXT REFERENCES cases, event INTEGER REFERENCES events,
 template INTEGER, audience TEXT, rendered TEXT, state TEXT DEFAULT 'draft',
 UNIQUE(event,audience));
CREATE TABLE IF NOT EXISTS sessions(
 id INTEGER PRIMARY KEY, case_id TEXT REFERENCES cases, at INTEGER NOT NULL,
 kind TEXT NOT NULL, minutes INTEGER NOT NULL CHECK(minutes BETWEEN 15 AND 180), progress TEXT DEFAULT 'planned');
CREATE TABLE IF NOT EXISTS ledger(
 event TEXT PRIMARY KEY, case_id TEXT REFERENCES cases, cents INTEGER NOT NULL,
 original TEXT REFERENCES ledger, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS documents(
 id INTEGER PRIMARY KEY, case_id TEXT REFERENCES cases, template INTEGER, rendered TEXT,
 digest TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS access(
 digest TEXT PRIMARY KEY,case_id TEXT UNIQUE REFERENCES cases,expires INTEGER NOT NULL);
"""
TRANSITIONS={'new':('reviewing','archived'),'reviewing':('qualified','declined','archived'),
             'qualified':('offered','archived'),'offered':('enrolled','declined'),
             'enrolled':('paused','completed','withdrawn'),'paused':('enrolled','withdrawn')}
ACTIVE=('enrolled','paused','completed')


def open_db(path):
    db=sqlite3.connect(path,timeout=8,isolation_level=None)
    db.row_factory=sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    db.executescript(SCHEMA)
    return db


@contextmanager
def transaction(db):
    db.execute('BEGIN IMMEDIATE')
    try:
        yield
        db.execute('COMMIT')
    except BaseException:
        db.rollback()
        raise


def clean(s,lo=1,hi=500):
    if not isinstance(s,str) or not lo<=len(s.strip())<=hi or any(ord(x)<32 and x not in '\n\r\t' for x in s):
        raise ValueError('Invalid text')
    return ' '.join(s.split())


def parse(school,data):
    if school not in SCHOOLS or not isinstance(data,dict):raise ValueError()
    fields={'name','email','locale','intent','service','goal','window','detail','id','privacy','accurate'}
    if school=='portuguese':fields.add('documents')
    if set(data)-fields or data.get('privacy') is not True:raise ValueError('Check consent and fields')
    key=clean(data.get('id'),36,36)
    if str(uuid.UUID(key))!=key or uuid.UUID(key).version!=4:raise ValueError('Invalid key')
    email=clean(data.get('email'),4,200).lower()
    if not re.fullmatch(r'[a-z0-9.+_-]+@example\.org',email):raise ValueError('Synthetic addresses only')
    intent,lang,service=data.get('intent'),data.get('locale'),data.get('service')
    if intent not in INTENTS or lang not in LANGS:raise ValueError()
    if intent=='application' and data.get('accurate') is not True:raise ValueError('Check application')
    if type(data.get('accurate',False)) is not bool:raise ValueError()
    if service not in (PROGRAMMES if school=='portuguese' else SERVICES+('help',)):raise ValueError('Service mismatch')
    docs=data.get('documents')
    if school=='portuguese' and docs not in ('no','yes','unsure'):raise ValueError()
    detail=clean(data.get('detail',''),0,200)
    if detail and (school=='portuguese' and docs!='yes' or school=='english' and service=='help'):raise ValueError()
    return dict(name=clean(data.get('name'),2,100),email=email,locale=lang,service=service,
                intent=intent,goal=clean(data.get('goal'),3,1000),window=clean(data.get('window',''),0,100),
                detail=detail,documents=docs,id=key,privacy=True,accurate=intent=='application')


def hq_fields(school, data):
    """Map to the existing HQ intake allowlist for offline contract tests."""
    d=parse(school,data)
    source={'application':'application','consultation':'consultation'}.get(d['intent'],'contact')
    fields={'full-name':d['name'],'email':d['email'],'privacy-consent':'Yes','goals':d['goal'],
            'programme':SCHOOLS[school]+'/'+d['service'],'meeting-language':d['locale'],
            'topic':d['intent'],'preferred-start':d['window'],'message':d['detail']}
    if d['documents']:fields['school-documents']=d['documents']
    if d['accurate']:fields['accurate-information']='Yes'
    return {'submission_id':d['id'],'source':source,'fields':fields}


def case(db,key):
    row=db.execute('SELECT * FROM cases WHERE id=?',(key,)).fetchone()
    if row is None:raise ValueError('Unknown case')
    return row


def event(db,key,kind,value):
    return db.execute('INSERT INTO events(case_id,kind,value) VALUES(?,?,?)',(key,kind,value)).lastrowid


def queue(db,key,seq,num,facts=None,staff=False):
    d=json.loads(case(db,key)['payload'])
    mail=render('mail',num,d['locale'],'ASH-TRA' if staff else d['name'],key,facts or {},case(db,key)['school'])
    db.execute('INSERT INTO outbox(case_id,event,template,audience,rendered) VALUES(?,?,?,?,?)',
               (key,seq,num,'staff' if staff else 'learner',json.dumps(mail)))


def intake(db,school,data):
    d=parse(school,data)
    payload=json.dumps(d,sort_keys=True)
    key=d['id']
    with transaction(db):
        old=db.execute('SELECT * FROM cases WHERE id=?',(key,)).fetchone()
        if old:
            if old['payload']!=payload or old['school']!=school:raise ValueError('Changed retry')
            return key
        db.execute('INSERT OR IGNORE INTO people VALUES(?,?)',(str(uuid.uuid4()),d['email']))
        person=db.execute('SELECT id FROM people WHERE email=?',(d['email'],)).fetchone()[0]
        db.execute('INSERT INTO cases(id,person,school,payload) VALUES(?,?,?,?)',(key,person,school,payload))
        seq=event(db,key,'intake',d['intent'])
        ack={'application':16,'lesson':71,'support':117}.get(d['intent'],3 if school=='english' else 2)
        queue(db,key,seq,ack)
        queue(db,key,seq,167 if ack==16 else 166,staff=True)
    return key


def document(db,key,num,facts):
    data=json.loads(case(db,key)['payload'])
    draft=render('doc',num,data['locale'],data['name'],key,facts,case(db,key)['school'])
    body=json.dumps(draft,sort_keys=True)
    digest=hashlib.sha256(body.encode()).hexdigest()
    db.execute('INSERT INTO documents(case_id,template,rendered,digest) VALUES(?,?,?,?)',(key,num,body,digest))
    return digest


def schedule(db,key,when,minutes,template=None,kind=None):
    local=datetime.fromisoformat(when)
    if local.tzinfo is None:raise ValueError('Offset required')
    local=local.astimezone(ZoneInfo(ZONE))
    start=int(local.timestamp())
    if (start<=datetime.now(timezone.utc).timestamp() or local.weekday()>=5 or local.hour<7 or local.hour*60+local.minute+minutes>17*60
        or minutes not in (30,60,90,120,180) or local.second or local.microsecond):
        raise ValueError('Outside planning hours')
    if db.execute("""SELECT 1 FROM sessions WHERE progress!='cancelled'
                  AND at<? AND at+minutes*60>?""",(start+minutes*60,start)).fetchone():
        raise ValueError('Schedule conflict')
    kind=kind or ('lesson' if case(db,key)['stage']=='enrolled' else 'consultation')
    reservation=db.execute('INSERT INTO sessions(case_id,at,minutes,kind) VALUES(?,?,?,?)',(key,start,minutes,kind))
    text=local.strftime('%Y-%m-%d %H:%M %Z (%z)')+' · '+str(minutes)+' min'
    seq=event(db,key,'schedule',str(reservation.lastrowid))
    queue(db,key,seq,template or (72 if kind=='lesson' else 8),{'dates':text})


def financial(db,key,ref,cents,original=''):
    """Record a synthetic USD test event. No external payment or webhook endpoint."""
    if type(cents) is not int or not 0<cents<=100_000_000 or not re.fullmatch(r'test-[a-zA-Z0-9_-]{3,60}',ref):
        raise ValueError('Invalid sandbox event')
    signed=-cents if original else cents
    prior=db.execute('SELECT case_id,cents,original FROM ledger WHERE event=?',(ref,)).fetchone()
    if prior:
        if tuple(prior)!=(key,signed,original or None):raise ValueError('Conflicting event')
        return
    if original:
        paid=db.execute('SELECT cents FROM ledger WHERE event=? AND case_id=? AND original IS NULL',(original,key)).fetchone()
        used=db.execute('SELECT COALESCE(sum(cents),0) FROM ledger WHERE original=?',(original,)).fetchone()[0]
        if not paid or paid[0]+used<cents:raise ValueError('Refund exceeds balance')
    db.execute('INSERT INTO ledger(event,case_id,cents,original) VALUES(?,?,?,?)',(ref,key,signed,original or None))
    seq=event(db,key,'refund' if original else 'payment',ref)
    facts={'reference':ref,'amount':f'USD {cents//100}.{cents%100:02d}'}
    queue(db,key,seq,65 if original else 54,facts)


def action(db,key,op,value='',extra='',reference=''):
    with transaction(db):
        row=case(db,key)
        stage=row['stage']
        if op=='stage':
            if value not in TRANSITIONS.get(stage,()):raise ValueError('Invalid transition')
            if value in ('offered','enrolled','completed'):clean(extra,3,240)
            db.execute('UPDATE cases SET stage=? WHERE id=?',(value,key))
            seq=event(db,key,'stage',value+' '+clean(extra,0,240))
            num={'reviewing':26,'declined':29,'enrolled':33,'completed':104}.get(value)
            if num and (num not in (26,29) or json.loads(row['payload'])['intent']=='application'):queue(db,key,seq,num)
            if value not in ACTIVE:db.execute('DELETE FROM access WHERE case_id=?',(key,))
        elif op in ('task','note','support','plan','assignment','feedback','progress','material'):
            if op in ('assignment','feedback','progress','material','plan') and stage!='enrolled':
                raise ValueError('Enrolment required')
            text=clean(value,2,1200)
            seq=event(db,key,op,text)
            if op in ('feedback','assignment','progress'):
                queue(db,key,seq,{'feedback':91,'assignment':92,'progress':96}[op],{'feedback':text})
        elif op=='quote':
            cost=estimate(row['school'],int(value))
            terms=clean(extra,3)
            data=json.loads(row['payload'])
            if row['school']=='portuguese':
                terms+=(' · Educational documents excluded. Confirm the fee separately.' if data['locale']=='en'
                        else ' · Documentação escolar à parte. Confirme o valor separadamente.')
            facts={'course':row['school'].title()+' / '+data['service'].replace('-',' '),'hours':cost['hours'],'tuition':cost['tuition'],
                   'conditions':terms,'next':INBOX}
            digest=document(db,key,1,facts)
            queue(db,key,event(db,key,'quote',digest),46,facts)
        elif op=='schedule':
            if stage not in ('reviewing','qualified','offered','enrolled'):raise ValueError('Review case first')
            schedule(db,key,value,int(extra))
        elif op in ('remind','move','cancel'):
            session=db.execute("SELECT * FROM sessions WHERE id=? AND case_id=? AND progress='planned' AND at>unixepoch()",
                               (int(value),key)).fetchone()
            if not session:raise ValueError('Expected a future reservation')
            lesson=session['kind']=='lesson'
            if op in ('move','cancel'):
                db.execute("UPDATE outbox SET state='cancelled' WHERE event IN (SELECT sequence FROM events WHERE case_id=? AND kind IN ('schedule','remind') AND value=?)",
                           (key,str(session['id'])))
            if op=='move':
                db.execute("UPDATE sessions SET progress='cancelled' WHERE id=?",(session['id'],))
                schedule(db,key,extra,session['minutes'],76 if lesson else 11,session['kind'])
            else:
                if op=='cancel':
                    db.execute("UPDATE sessions SET progress='cancelled' WHERE id=?",(session['id'],))
                elif db.execute("SELECT 1 FROM events WHERE case_id=? AND kind='remind' AND value=?",(key,str(session['id']))).fetchone():
                    raise ValueError('Reminder already prepared')
                moment=datetime.fromtimestamp(session['at'],ZoneInfo(ZONE)).strftime('%Y-%m-%d %H:%M %Z (%z)')
                num=(78 if lesson else 10) if op=='cancel' else (74 if lesson else 9)
                queue(db,key,event(db,key,op,str(session['id'])),num,{'dates':moment})
        elif op=='attendance':
            if extra not in ('present','absent','cancelled','excused'):raise ValueError()
            if extra=='cancelled' or stage!='enrolled':raise ValueError()
            changed=db.execute("""UPDATE sessions SET progress=? WHERE case_id=? AND id=? AND progress='planned'
                             AND (at+minutes*60<=unixepoch() OR ?='cancelled')""",(extra,key,int(value),extra))
            if changed.rowcount!=1:raise ValueError('Unknown, future or closed session')
            event(db,key,'attendance',str(value)+' '+extra)
        elif op in ('payment','refund'):
            if op=='refund' and not reference:raise ValueError()
            financial(db,key,value,int(extra),reference if op=='refund' else '')
        elif op=='review':
            if extra not in ('reviewed','cancelled','failed','draft'):raise ValueError()
            previous={'reviewed':'draft','cancelled':'draft','failed':'reviewed','draft':'failed'}[extra]
            changed=db.execute('UPDATE outbox SET state=? WHERE case_id=? AND id=? AND state=?',(extra,key,int(value),previous))
            if changed.rowcount!=1:raise ValueError()
            event(db,key,'outbox',str(value)+' '+extra)
        else:raise ValueError('Unknown action')


def snapshot(db,key,student=False):
    row=case(db,key)
    if student and row['stage'] not in ACTIVE:raise PermissionError()
    d=json.loads(row['payload'])
    view={'school':row['school'],'service':d['service'],'stage':row['stage'],'locale':d['locale']}
    if not student:view.update({'id':key,'request':d})
    for table,columns in [('events','kind,value,created'),('sessions','id,at,minutes,progress,kind'),
                          ('outbox','id,template,audience,state,rendered'),('documents','id,template,digest,rendered'),
                          ('ledger','event,cents,original')]:
        if student and table not in ('events','sessions'):continue
        rows=db.execute(f'SELECT {columns} FROM {table} WHERE case_id=? ORDER BY rowid',(key,))
        view[table]=[dict(x) for x in rows if not student or table!='events' or x['kind'] in
                     ('material','assignment','feedback','progress','plan','response')]
    return view


def report(db):
    counts=lambda table:db.execute('SELECT count(*) FROM '+table).fetchone()[0]
    return {'project':2,'environment':'synthetic-only','people':counts('people'),'requests':counts('cases'),
            'by_stage':dict(db.execute('SELECT stage,count(*) FROM cases GROUP BY stage')),
            'by_school':dict(db.execute('SELECT school,count(*) FROM cases GROUP BY school')),
            'outbox':dict(db.execute('SELECT state,count(*) FROM outbox GROUP BY state')),
            'sessions':counts('sessions'),'drafts':counts('documents'),
            'test_net_usd_cents':db.execute('SELECT coalesce(sum(cents),0) FROM ledger').fetchone()[0]}


def compose(db,key,kind,number,facts):
    clean_facts={k:clean(v,1,500) for k,v in facts.items()}
    with transaction(db):
        case(db,key)
        if kind=='doc' and number in DOCS and number!=1:
            digest=document(db,key,number,clean_facts)
            event(db,key,'document',str(number)+' '+digest)
        elif kind=='mail' and number in MAIL and not (126<=number<=154 and number!=128):
            if not clean_facts or set(clean_facts)-FIELDS.keys():raise ValueError()
            queue(db,key,event(db,key,'draft',str(number)),number,clean_facts,staff=number>=166)
        else:raise ValueError('Unavailable template')
