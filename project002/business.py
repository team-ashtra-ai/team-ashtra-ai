"""Phase D workflow rules, scoped to a case in the local test desk."""
from datetime import date
from zoneinfo import ZoneInfo
from datetime import datetime
import json
import re
from catalog import ZONE, estimate
from operations import case, clean, transaction, event, queue, document, financial, ACTIVE

SHAREABLE=(16,17,18,22,35,36,37,38,39,41,48)
EDUCATION=('assignment','assessment')


def today():
    return datetime.now(ZoneInfo(ZONE)).date()


def due_date(value):
    day=date.fromisoformat(value)
    if day<today():raise ValueError('Due date has passed')
    return day.isoformat()


def bills(db,key):
    rows=db.execute("""SELECT b.*,coalesce(sum(l.cents),0) AS paid
        FROM bills b LEFT JOIN allocations a ON a.bill=b.reference
        LEFT JOIN ledger l ON l.event=a.entry
        WHERE b.case_id=? GROUP BY b.reference ORDER BY b.due""",(key,))
    for row in rows:
        balance=0 if row['cancelled'] else row['cents']-row['paid']
        state=('cancelled' if row['cancelled'] else 'paid' if not balance else
               'overdue' if row['due']<today().isoformat() else 'partial' if row['paid'] else 'open')
        yield dict(row,balance=balance,state=state)


def usd(cents):
    return f'USD {cents//100}.{cents%100:02d}'


def bill_action(db,key,row,op,d):
    ref=d['bill']
    if op=='invoice':
        if row['stage'] not in ('offered','enrolled'):raise ValueError('Review offer first')
        if not re.fullmatch(r'test-[a-zA-Z0-9_-]{3,50}',ref):raise ValueError()
        data=json.loads(row['payload'])
        if data['service']=='combined':raise ValueError('Separate school quotes required')
        units=int(d['units'])
        cents=estimate(row['school'],units)['tuition']*100
        due=due_date(d['due'])
        old=db.execute('SELECT case_id,cents,due,units FROM bills WHERE reference=?',(ref,)).fetchone()
        values=(key,cents,due,units)
        if old:
            if tuple(old)!=values:raise ValueError()
            return
        db.execute('INSERT INTO bills(reference,case_id,cents,due,units) VALUES(?,?,?,?,?)',(ref,*values))
        facts=dict(reference=ref,amount=usd(cents),due=due,course=row['school'].title(),
                   terms='Test only · No transfer / Apenas teste · Não transfira valores')
        document(db,key,23,facts)
        queue(db,key,event(db,key,'invoice',ref),47,facts)
        return
    bill=next((x for x in bills(db,key) if x['reference']==ref),None)
    if not bill or bill['cancelled']:raise ValueError('Unknown or closed request')
    if op=='void':
        if bill['paid']:raise ValueError('Refund first')
        db.execute('UPDATE bills SET cancelled=1 WHERE reference=?',(ref,))
        db.execute("""UPDATE outbox SET state='cancelled' WHERE event IN
            (SELECT sequence FROM events WHERE case_id=? AND kind='invoice' AND value=?)""",(key,ref))
        event(db,key,'void',ref)
        return
    if op not in ('settle','reverse'):raise ValueError()
    cents=int(d['amount'])
    original=d['original'] if op=='reverse' else ''
    if op=='reverse' and not db.execute('SELECT 1 FROM allocations WHERE entry=? AND bill=?',(original,ref)).fetchone():
        raise ValueError('Unrelated transaction')
    old=db.execute('SELECT bill FROM allocations WHERE entry=?',(d['entry'],)).fetchone()
    if old:
        if old[0]!=ref:raise ValueError()
        financial(db,key,d['entry'],cents,original)
        return
    if db.execute('SELECT 1 FROM ledger WHERE event=?',(d['entry'],)).fetchone():raise ValueError()
    if not original and cents>bill['balance']:raise ValueError('Exceeds open amount')
    financial(db,key,d['entry'],cents,original)
    db.execute('INSERT INTO allocations VALUES(?,?)',(d['entry'],ref))
    event(db,key,'allocation',ref+' / '+d['entry'])


def change(db,key,d,learner=False,authorize=None):
    with transaction(db):
        if learner and (not authorize or authorize(db)!=key):raise PermissionError()
        row=case(db,key)
        op=d['op']
        enrolled=row['stage']=='enrolled'
        if learner and (op not in ('answer','help') or not enrolled):raise PermissionError()
        if op in ('create','help'):
            kind='support' if learner else d['kind']
            if kind not in (*EDUCATION,'follow-up','support'):raise ValueError()
            if kind in EDUCATION and not enrolled:raise ValueError()
            title=clean(d['title'],2,1000)
            due=today().isoformat() if learner else due_date(d['due'])
            owner='School' if learner else clean(d['owner'],2,80)
            num=db.execute('INSERT INTO work(case_id,kind,title,due,owner) VALUES(?,?,?,?,?)',
                           (key,kind,title,due,owner)).lastrowid
            seq=event(db,key,kind+' opened',str(num))
            if kind in EDUCATION:queue(db,key,seq,92 if kind=='assignment' else 22,{'next':title,'due':due})
            if learner:queue(db,key,seq,117)
        elif op in ('answer','close'):
            item=db.execute('SELECT * FROM work WHERE case_id=? AND id=? AND closed=0',(key,int(d['item']))).fetchone()
            if not item:raise ValueError()
            text=clean(d['text'],2,1500)
            if op=='answer':
                if not learner or item['kind'] not in EDUCATION or item['reply']:raise PermissionError()
                db.execute('UPDATE work SET reply=? WHERE id=?',(text,item['id']))
                event(db,key,'submitted',str(item['id']))
            else:
                if item['kind'] in EDUCATION and not item['reply']:raise ValueError('No answer yet')
                db.execute('UPDATE work SET review=?,closed=1 WHERE id=?',(text,item['id']))
                seq=event(db,key,'closed',str(item['id']))
                if item['kind']!='follow-up':
                    queue(db,key,seq,121 if item['kind']=='support' else 91,{'feedback':text})
        elif op in ('share','unshare'):
            doc=db.execute('SELECT * FROM documents WHERE id=? AND case_id=?',(int(d['item']),key)).fetchone()
            if not doc or doc['template'] not in SHAREABLE or row['stage'] not in ACTIVE:raise ValueError()
            if op=='share':
                db.execute('INSERT OR IGNORE INTO library VALUES(?,?)',(doc['id'],doc['digest']))
            else:db.execute('DELETE FROM library WHERE document_id=?',(doc['id'],))
            event(db,key,op,str(doc['id']))
        elif op=='revoke':
            db.execute('DELETE FROM access WHERE case_id=?',(key,))
            event(db,key,'access','Revoked')
        else:bill_action(db,key,row,op,d)


def overview(db,query):
    filters={k:query.get(k,[''])[0] for k in ('q','stage','school','open')}
    needle=filters['q'].strip().lower()
    sql="""SELECT c.*,p.email,json_extract(c.payload,'$.name') AS name,
            (SELECT min(due) FROM work WHERE case_id=c.id AND closed=0) AS next_due,
            (SELECT count(*) FROM cases WHERE person=c.person) AS related
            FROM cases c JOIN people p ON c.person=p.id
            WHERE (?='' OR c.school=?) AND (?='' OR c.stage=?)
            ORDER BY next_due IS NULL,next_due,c.created DESC"""
    rows=db.execute(sql,(filters['school'],)*2+(filters['stage'],)*2)
    return [dict(r) for r in rows if (not filters['open'] or r['next_due'])
            and needle in (' '.join([r['name'],r['email'],r['id']])).lower()]


def totals(db):
    rows=[b for r in db.execute('SELECT DISTINCT case_id FROM bills') for b in bills(db,r[0])]
    return {'open work':db.execute('SELECT count(*) FROM work WHERE closed=0').fetchone()[0],
            'awaiting feedback':db.execute('SELECT count(*) FROM work WHERE reply IS NOT NULL AND closed=0').fetchone()[0],
            'overdue work':db.execute('SELECT count(*) FROM work WHERE closed=0 AND due<?',(today().isoformat(),)).fetchone()[0],
            'test tuition outstanding':usd(sum(b['balance'] for b in rows)),
            'test payments':usd(db.execute('SELECT coalesce(sum(cents),0) FROM ledger WHERE cents>0').fetchone()[0]),
            'test refunds':usd(-db.execute('SELECT coalesce(sum(cents),0) FROM ledger WHERE cents<0').fetchone()[0])}
