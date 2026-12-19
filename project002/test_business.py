"""Exercise student isolation, case management and simulated finance over loopback."""
import json
import unittest
import uuid
from http.client import HTTPConnection
from urllib.parse import urlencode
from lxml import html
from business import today, totals
from operations import open_db
from hq_drafts import drafts
from test_commercial import Commercial as Base


class Business(Base):
    # Independent temporary state, reusing Phase C's real web server harness.
    test_connected_build=test_intake=test_hq_operator=test_registers=None

    def setUp(self):
        self.db=open_db(self.storage)
        self.addCleanup(self.db.close)
        self.a,self.b=str(uuid.uuid4()),str(uuid.uuid4())
        self.email=self.a+'@example.org'
        for key in (self.a,self.b):
            self.call('/api/english',dict(id=key,privacy=True,name='Test Example',email=self.email,goal='Study plan',
                       service='academic-writing',intent='application',accurate=True,locale='pt-BR'),202)
            for stage in ('reviewing','qualified','offered','enrolled'):
                self.staff(key,'stage',value=stage,extra='Internal evidence')
        self.due=today().isoformat()

    def staff(self,key,op,code=303,**fields):
        path='/desk/action' if op in ('stage','invite','note','plan') else '/desk/work'
        return self.call(path,dict(id=key,op=op,**fields),code,True)

    def invite(self,key):
        return html.fromstring(self.staff(key,'invite',200)).xpath('//code/text()')[0]

    def learner(self,token,path='/learn',data=None,code=200):
        conn=HTTPConnection('127.0.0.1',self.port)
        headers={'Origin':f'http://127.0.0.1:{self.port}','Cookie':'school='+token,
                 'Content-Type':'application/x-www-form-urlencoded'}
        conn.request('POST' if data else 'GET',path,urlencode(data) if data else None,headers)
        r=conn.getresponse()
        value=r.read().decode()
        conn.close()
        self.assertEqual(r.status,code,(path,value[:120]))
        return value

    def test_learning(self):
        a,b=self.a,self.b
        first=self.invite(a)
        token=self.invite(a)
        self.learner(first,code=403)
        other=self.invite(b)
        self.learner(token,'/desk',code=403)
        self.staff(a,'note',value='Never share this')
        self.staff(a,'plan',value='Study three examples')
        for kind in ('follow-up','assignment','assessment'):
            self.staff(a,'create',title='Learn '+kind,kind=kind,due=self.due,owner='Test owner')
        page=self.learner(token)
        self.assertNotIn('Never share this',page)
        self.assertNotIn('Learn follow-up',page)
        self.assertIn('Study three examples',page)
        self.assertIn('Avaliação',page)
        self.assertNotIn('Learn assignment',self.learner(other))
        item=self.db.execute("SELECT id FROM work WHERE case_id=? AND kind='assignment'",(a,)).fetchone()[0]
        answer=dict(op='answer',item=item,text='My response <script>bad</script>',id=a)
        self.learner(other,'/learn/work',answer,422)
        self.staff(a,'close',422,item=item,text='Too early')
        self.learner(token,'/learn/work',answer,303)
        self.learner(token,'/learn/work',answer,403)
        self.assertIn('&lt;script&gt;',self.call('/desk?id='+a,staff=True))
        self.staff(a,'close',item=item,text='Review sentence two')
        self.assertIn('Review sentence two',self.learner(token))
        self.learner(token,'/learn/work',dict(op='help',title='Need help'),303)
        self.learner(token,'/learn/work',dict(op='revoke'),403)
        self.assertIn('Need help',self.call('/desk?id='+a,staff=True))
        view=self.call('/desk?'+urlencode(dict(q=self.email,open=1)),staff=True)
        self.assertIn(a,view)
        self.assertNotIn(b,view)
        self.assertIn(b,self.call('/desk?id='+a,staff=True))
        self.staff(a,'stage',value='paused')
        self.learner(token,'/learn/work',dict(op='help',title='Cannot write'),403)
        self.staff(a,'revoke')
        self.learner(token,code=403)
        self.learner(other,'/logout',{'logout':'1'},303)
        self.learner(other,code=403)

    def test_original_layout(self):
        for key,source in [('contact','contact'),('apply','application'),('quote','contact'),('consultation','consultation')]:
            lead=dict(id=self.a,external_submission_id=self.b,email=self.email,source=source,status='new',consent_privacy=True,
                      data={'source':'original-'+key+'-form','privacy-consent':'Yes','accurate-information':'Yes'})
            self.assertEqual(len(drafts(lead)),2)
            lead['data'].pop('privacy-consent')
            with self.assertRaises(ValueError):drafts(lead)

    def test_documents(self):
        a=self.a
        token=self.invite(a)
        self.call('/desk/compose',dict(id=a,kind='doc',number=17,course='Test course',goal='Read',dates='Tomorrow',
                  materials='Shared workbook',method='Practice',next='Study'),303,True)
        item=self.db.execute('SELECT id FROM documents WHERE case_id=?',(a,)).fetchone()[0]
        self.assertNotIn('Shared workbook',self.learner(token))
        self.staff(self.b,'share',422,item=item)
        self.staff(a,'share',item=item)
        self.assertIn('Shared workbook',self.learner(token))
        self.assertNotIn('Shared workbook',self.learner(self.invite(self.b)))
        self.staff(a,'unshare',item=item)
        self.assertNotIn('Shared workbook',self.learner(token))

    def test_finance(self):
        a,b=self.a,self.b
        token=self.invite(a)
        for key,ref in [(a,'test-fee'),(b,'test-other')]:
            for _ in range(2):self.staff(key,'invoice',bill=ref,units=5,due=self.due)
        self.staff(a,'invoice',422,bill='test-fee',units=2,due=self.due)
        self.assertIn('USD 125.00',self.learner(token))
        payment=dict(bill='test-fee',amount=5000,entry='test-paid')
        self.learner(token,'/learn/work',payment|dict(op='settle'),403)
        self.staff(b,'settle',422,**payment)
        for _ in range(2):self.staff(a,'settle',**payment)
        self.assertIn('USD 75.00',self.learner(token))
        self.staff(a,'void',422,bill='test-fee')
        self.staff(a,'settle',422,bill='test-fee',entry='test-over',amount=7501)
        self.staff(a,'settle',422,bill='test-fee',entry='test-paid',amount=4999)
        reverse=dict(bill='test-fee',entry='test-back',original='test-paid',amount=2000)
        self.staff(b,'reverse',422,**(reverse|dict(bill='test-other')))
        for _ in range(2):self.staff(a,'reverse',**reverse)
        self.staff(a,'reverse',422,**(reverse|dict(entry='test-excess',amount=3001)))
        self.staff(a,'settle',bill='test-fee',entry='test-rest',amount=9500)
        self.assertIn('Pago',self.learner(token))
        self.staff(b,'void',bill='test-other')
        self.assertEqual(totals(self.db)['test tuition outstanding'],'USD 0.00')
        self.assertEqual(self.db.execute('SELECT count(*) FROM allocations').fetchone()[0],3)


if __name__=='__main__':
    unittest.main(defaultTest='Business')
