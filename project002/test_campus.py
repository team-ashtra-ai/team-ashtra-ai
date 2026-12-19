"""Intercept all browser requests. Run from website root with Playwright."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import os,mimetypes
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
 p=b.new_page()
 p.set_default_timeout(3500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  u=urlsplit(r.request.url)
  if u.hostname=='ash-tra.com':
   src=Path(u.path.strip('/'))
   if src.is_dir():src=src/'index.html'
   csp=Path('_headers').read_text().split('Content-Security-Policy: ')[-1].splitlines()[0]
   r.fulfill(path=src,content_type=mimetypes.guess_type(str(src))[0],headers={'Content-Security-Policy':csp})
   return
  assert u.hostname=='girhytnjqizlklfpynkk.supabase.co'
  cors={'Access-Control-Allow-Origin':'https://ash-tra.com','Access-Control-Allow-Headers':'apikey,authorization,content-type'}
  if r.request.method=='OPTIONS':r.fulfill(status=204,headers=cors);return
  if u.path=='/auth/v1/token':d={'access_token':'mock','expires_in':900}
  elif u.path=='/auth/v1/logout':d={}
  else:
   j=r.request.post_data_json
   if j['p_action']=='list':d={'role':role,'people':[{'name':'Example','id':'one','programme':'english_with_ashlyn/help'}]}
   else:
    assert j['p_lead']=='one'
    d={'staff':role=='staff','contact':{'status':'new','email':'test@example.invalid','goal':'<script>bad</script>'},'courses':[{'name':'Example','status':'active','minutes':240,'id':'enrolment','tasks':[{'prompt':'Practice','id':'task'}]}]}
  r.fulfill(json=d,headers=cors)
 p.route('**/*',route)
 for role in ['learner','staff']:
  for width in [320,390,820,1440]:
   p.set_viewport_size(dict(width=width,height=900))
   p.goto('https://ash-tra.com/campus/'+('?lang=pt' if width==390 else ''))
   p.fill('#email','test@example.invalid');p.fill('#password','synthetic');p.click('#enter')
   p.wait_for_selector('#view h2')
   assert p.locator('#tabs button').count()==(6 if role=='staff' else 5)
   for button in p.locator('#tabs button').all()[:-1]:
    button.click()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
   p.click('#logout')
   assert not p.inner_text('#view') and not errors,errors
 print('Both roles at four widths, in-memory logout and EN/PT passed')
