"""Exercise the actual loopback server, private desk and rendering boundaries."""
import csv
import io
import hq_drafts
import json
import tempfile
import threading
import unittest
import uuid
from datetime import date,timedelta
from http.client import HTTPConnection
from pathlib import Path
from urllib.parse import urlencode
from lxml import html
from commercial import prepare
from correspondence import MAIL, DOCS, render
from catalog import INTENTS, LANGS, SCHOOLS
from operations import open_db, snapshot
from preview import handler, ThreadingHTTPServer


class Commercial(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp=tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        site=Path(tmp.name)/'site'
        prepare(site)
        cls.site=site
        cls.storage=site.parent/'case.sqlite'
        server=ThreadingHTTPServer(('127.0.0.1',0),handler(site,cls.storage,'local-test'))
        cls.port=server.server_port
        cls.addClassCleanup(server.server_close)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        cls.addClassCleanup(server.shutdown)

    def call(self,path,data=None,status=200,staff=False,foreign=False):
        conn=HTTPConnection('127.0.0.1',self.port,timeout=5)
        headers={'Origin':'https://example.org' if foreign else f'http://127.0.0.1:{self.port}'}
        if staff:headers['Cookie']='school=local-test'
        body=None
        if data is not None:
            api=path.startswith('/api/')
            headers['Content-Type']='application/json' if api else 'application/x-www-form-urlencoded'
            body=json.dumps(data) if api else urlencode(data)
        conn.request('POST' if data is not None else 'GET',path,body,headers)
        reply=conn.getresponse()
        value=reply.read().decode()
        conn.close()
        self.assertEqual(reply.status,status,(path,value[:150]))
        return value

    def test_connected_build(self):
        target=self.site.parent/'connected'
        prepare(target,'public-test-key-12345')
        pages=[p.read_text() for p in target.rglob('index.html') if '<form ' in p.read_text()]
        self.assertEqual(len(pages),8)
        for body in pages:
            self.assertIn('data-transport="hq"',body)
            self.assertEqual(body.count('class="cf-turnstile"'),1)
            self.assertNotIn('fictional details in this preview',body)
        for path in ('privacy','pt-br/privacy'):
            self.assertIn('Supabase',(target/path/'index.html').read_text())
        self.assertIn('connect-src',(target/'_headers').read_text())

    def test_intake(self):
        self.call('/desk',status=403)
        self.call('/login',{'token':'local-test'},303)
        for page in self.site.rglob('index.html'):
            if '<form ' in page.read_text():
                self.assertIn('data-transport="synthetic"',self.call('/'+str(page.relative_to(self.site))))
        db=open_db(self.storage)
        self.addCleanup(db.close)
        for school in SCHOOLS:
            path='/api/'+school
            for locale in LANGS:
                for intent in INTENTS:
                    key=str(uuid.uuid4())
                    d=dict(name='Alex Example',email='test@example.org',locale=locale,service='help',
                           intent=intent,goal='Test goal',id=key,privacy=True,accurate=intent=='application')
                    if school=='portuguese':d['documents']='unsure'
                    self.call(path,d,403,foreign=True)
                    for bad in [dict(privacy=False),dict(email='test@example.com'),dict(unknown=True),
                                dict(service='invalid'),dict(goal='  ')]:
                        self.call(path,d|bad,422)
                    if intent=='application':self.call(path,d|dict(accurate=False),422)
                    for _ in range(2):
                        self.assertEqual(json.loads(self.call(path,d,202)),dict(id=key,stored=True))
                    self.call(path,d|dict(goal='Changed'),422)
                    view=snapshot(db,key)
                    self.assertEqual([m['audience'] for m in view['outbox']],['learner','staff'])
        self.assertEqual(db.execute('SELECT count(*) FROM people').fetchone()[0],1)
        self.assertEqual(db.execute('SELECT count(*) FROM cases').fetchone()[0],28)
        self.assertIn('Template',self.call('/desk?id='+key,staff=True))
        def act(op,value,extra='',status=303):
            self.call('/desk/action',dict(id=key,op=op,value=value,extra=extra),status,True)
        act('quote',11,'basic',422)
        act('quote',40,'Tuition only')
        doc=snapshot(db,key)['documents'][0]
        link=f'/desk/print?id={key}&table=documents&number={doc["id"]}'
        self.call(link,status=403)
        self.assertIn('15000',self.call(link,staff=True))
        self.assertIn('PARA REVISÃO',self.call(link,staff=True))
        form=dict(id=key,kind='doc',number=38)
        self.call('/desk/compose?'+urlencode(form),staff=True)
        self.call('/desk/compose',form,422,True)
        self.call('/desk/compose',form|dict.fromkeys(DOCS[38][1].split(),'Test'),303,True)
        self.call('/desk/compose',dict(id=key,kind='mail',number=138,next='test'),422,True)
        act('stage','reviewing')
        monday=date.today()+timedelta(days=14-date.today().weekday())
        start=str(monday)+'T09:00-03:00'
        act('schedule',start,60)
        act('schedule',str(monday)+'T12:30+00:00',30,422)
        act('schedule',str(monday)+'T16:30-03:00',60,422)
        act('schedule','2020-01-06T09:00-03:00',60,422)
        act('remind',1)
        act('remind',1,status=422)
        act('move',1,str(monday)+'T18:00-03:00',422)
        self.assertEqual(snapshot(db,key)['sessions'][0]['progress'],'planned')
        act('move',1,str(monday)+'T10:00-03:00')
        act('cancel',2)
        self.assertEqual([x['progress'] for x in snapshot(db,key)['sessions']],['cancelled']*2)
        act('schedule',start,60)

    def test_hq_operator(self):
        lead=dict(id=str(uuid.uuid4()),external_submission_id=str(uuid.uuid4()),
                  data={'privacy-consent':'Yes','topic':'quote','meeting-language':'pt-BR',
                        'programme':'ashtra_portuguese/study'},email='alex@example.org',
                  consent_privacy=True,status='new',source='contact')
        inserted={}
        def request(req,timeout):
            self.assertTrue(req.full_url.startswith(hq_drafts.BASE))
            if req.get_method()=='GET':return io.BytesIO(json.dumps([lead]).encode())
            self.assertIn('ignore-duplicates',req.get_header('Prefer'))
            rows=json.loads(req.data)
            new=[r for r in rows if r['id'] not in inserted]
            for row in new:
                self.assertEqual(row['status'],'draft')
                inserted[row['id']]=row
            return io.BytesIO(json.dumps(new).encode())
        def prepare(**kw):return hq_drafts.prepare(lead['id'],'example',request,**kw)
        self.assertEqual(prepare(),2)
        self.assertFalse(inserted)
        self.assertIn('USD 15000',prepare(units=40)['text'])
        self.assertEqual(prepare(write=True),2)
        self.assertEqual(prepare(write=True),0)
        lead['data']['programme']='english_with_ashlyn/ielts-writing'
        self.assertIn('USD 125',prepare(units=5)['text'])
        lead['consent_privacy']=False
        with self.assertRaises(ValueError):prepare(write=True)

    def test_registers(self):
        with Path(__file__).with_name('commercial-register.csv').open() as stream:
            rows=list(csv.DictReader(stream))
        self.assertEqual(len({r['id'] for r in rows}),254)
        for kind,items,prefix in [('mail',MAIL,'EM'),('doc',DOCS,'DOC')]:
            self.assertEqual({int(r['id'].split('-')[1]) for r in rows if r['id'].startswith(prefix) and r['template']=='bilingual'},set(items))
            for number,(_,content) in items.items():
                for lang in LANGS:
                    facts={} if kind=='mail' else dict.fromkeys(content.split(),'Evidence')
                    sample=render(kind,number,lang,'<img>','reference',facts)
                    self.assertFalse(html.fromstring(sample['html']).xpath('//img'))
                    if facts:
                        facts.popitem()
                        with self.assertRaises(ValueError):render(kind,number,lang,'A','B',facts)


if __name__=='__main__':unittest.main()
