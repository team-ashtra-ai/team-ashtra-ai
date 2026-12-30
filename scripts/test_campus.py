"""Intercept all browser requests. Run from website root with Playwright."""
from private_qa import WIDTHS, capture
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import os,mimetypes
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
 p=b.new_page()
 p.set_default_timeout(3500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(e.stack or str(e)))
 def route(r):
  u=urlsplit(r.request.url)
  if u.hostname=='ash-tra.com':
   src=Path(u.path.strip('/'))
   if src.is_dir():src=src/'index.html'
   csp=Path('_headers').read_text().split('/campus/*',1)[1].split('Content-Security-Policy: ',1)[1].splitlines()[0]
   r.fulfill(path=src,content_type=mimetypes.guess_type(str(src))[0],headers={'Content-Security-Policy':csp})
   return
  assert u.hostname=='girhytnjqizlklfpynkk.supabase.co'
  cors={'Access-Control-Allow-Origin':'https://ash-tra.com','Access-Control-Allow-Headers':'apikey,authorization,content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}
  if r.request.method=='OPTIONS':r.fulfill(status=204,headers=cors);return
  if u.path=='/auth/v1/token':d={'access_token':'mock','expires_in':900}
  elif u.path=='/auth/v1/logout':d={}
  elif u.path=='/functions/v1/ashtra-stripe-test':
   assert role=='learner' and r.request.post_data_json=={'lead':'one','trial':'test'}
   d={'url':'https://checkout.stripe.com.example.invalid/blocked'}
  elif u.path=='/rest/v1/rpc/ashtra_school_desk':
   d={'role':role,'now':'2099-01-05T15:00:00Z','lessons':[],'packages':[]}
   if role=='learner':
    d['lessons']=[dict(id='one',status='confirmed',school='english',teacherId='one',teacher='Teacher One',subject='academic-english',start='2099-01-08T14:00:00Z',end='2099-01-08T15:00:00Z',own=True,pack=True,test=True)]
    d['packages']=[dict(test=True,teacherId='one',teacher='Teacher One',quantity=5,balance=4,reserved=1)]
  elif u.path=='/rest/v1/rpc/ashtra_campus_profile':
   assert role=='learner' and r.request.post_data_json=={'p_action':'read','p_input':{}}
   d={}
  elif u.path=='/rest/v1/rpc/ashtra_billing':
   j=r.request.post_data_json
   action=j['p_action']
   assert j['p_lead']=='one'
   if action=='create':
    assert role=='staff' and j['p_id']=='course' and j['p_cents']==5050 and j['p_request']
   if action=='cancel':assert role=='staff' and j['p_id']=='test'
   pending=action=='create' or role=='learner'
   trials=[{'id':'test','amount':5050,'paid':0,'refunded':0,'status':'pending'}] if pending else None
   d={'enabled':True,'courses':[{'id':'course','title':'Example','total':10000,'trials':trials}]} if width!=820 else {'enabled':False}
  else:
   assert u.path=='/rest/v1/rpc/ashtra_campus'
   j=r.request.post_data_json
   if j['p_action']=='list':d={'role':role,'people':[{'name':'Example','id':'one','programme':'english_with_ashlyn/help'}]}
   else:
    assert j['p_lead']=='one'
    d={'staff':role=='staff','contact':{'status':'new','email':'test@example.invalid','goal':'<script>bad</script>'},'appointments':[{'title':'private title','start':'2099-01-08T10:00:00-03:00','end':'2099-01-08T11:00:00-03:00'}],'courses':[{'name':'Example','status':'active','minutes':240,'id':'enrolment','tasks':[{'prompt':'Practice','id':'task'}]}]}
  r.fulfill(json=d,headers=cors)
 p.route('**/*',route)
 for role, language in [(r, lang) for r in ('learner','staff') for lang in ('en','pt')]:
  for width in WIDTHS:
   p.set_viewport_size(dict(width=width,height=900))
   p.goto('https://ash-tra.com/campus/'+('?lang=pt' if language=='pt' else ''))
   p.wait_for_selector('#enter:enabled')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),('sign in',width)
   p.fill('#email','test@example.invalid');p.fill('#password','synthetic');p.click('#enter')
   p.wait_for_selector('#school-workspace[data-section=lessons] .sd-pane')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),('lessons',role,width)
   def menu():
    if p.locator('.sd-menu-toggle').is_visible():
     p.locator('.sd-menu-toggle').click()
     assert p.locator('#workspace-navigation').is_visible()
   p.wait_for_selector('.sp-metrics')
   assert p.locator('html').get_attribute('lang').startswith(language)
   capture(p, role, width)
   if width<=768:
    toggle=p.locator('.sd-menu-toggle')
    toggle.press('Enter')
    toggle.press('Escape')
    assert toggle.get_attribute('aria-expanded')=='false'
    assert toggle.evaluate('button => button === document.activeElement')
   menu()
   p.locator('[data-view=security]').press('Enter')
   p.wait_for_selector('[data-section=security] .sd-card')
   capture(p, role+'-security', width)
   menu()
   p.locator('[data-view=lessons]').press('Enter')
   p.wait_for_selector('.sp-metrics')
   if role=='staff':
    p.wait_for_selector('input[name=teaching-date]')
    p.wait_for_selector('select[name=assigned]')
   if role=='learner':
    menu()
    p.locator('[data-view=schedule]').click()
    p.wait_for_selector('.sp-days')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),('calendar',width)
    p.locator('.sp-days button[data-events]').first.click()
    p.locator('.sp-planner .sd-stack button').first.click()
    p.wait_for_selector('.sd-card[data-lesson]')
    menu()
    p.locator('[data-view=packages]').click()
    p.wait_for_selector('.sd-credit')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),('credits',width)
    menu()
    p.locator('[data-view=lessons]').click()
    p.wait_for_selector('#school-workspace[data-section=lessons]')
   menu()
   p.locator('[data-view=materials]').click()
   p.wait_for_selector('#school-workspace[data-section=materials] input[name=search]')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),('materials',role,width)
   menu()
   p.locator('[data-view=lessons]').click()
   p.wait_for_selector('#school-workspace[data-section=lessons]')
   menu()
   p.locator('[data-view=office]').click()
   p.wait_for_selector('#school-workspace[data-section=office]')
   p.go_back()
   p.wait_for_selector('#school-workspace[data-section=lessons]')
   p.go_forward()
   p.wait_for_selector('#school-workspace[data-section=office]')
   p.wait_for_selector('#view h2')
   if not role=='staff' and width==390:
    with p.expect_download() as download:
     p.click('#calendar-download')
    payload=download.value.path().read_text()
    assert 'DTSTART:20990108T130000Z' in payload and 'DTEND:20990108T140000Z' in payload
    assert 'private title' not in payload and 'example.invalid' not in payload
   for _ in range(2):
    previous_language=p.locator('html').get_attribute('lang')
    p.click('#language')
    p.wait_for_selector('#school-workspace[data-section=office] .sd-pane #course-office')
    assert p.locator('html').get_attribute('lang')==('en' if previous_language=='pt-BR' else 'pt-BR')
    menu()
    assert p.locator('[data-view=office][aria-pressed=true][aria-current=page]').is_visible()
    if width<=768:
     p.locator('[data-view=office]').press('Escape')
     assert not p.locator('#workspace-navigation').is_visible()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),('course office',role,width)
    assert p.locator('#tabs button').count()==(11 if role=='staff' else 10)
    assert p.locator('#course-office').count()==1 and p.locator('#view h2').is_visible()
   for button in p.locator('#tabs button').all()[:-1]:
    button.click()
    if p.query_selector('#billing'):
     if width==820:
      p.wait_for_load_state('networkidle')
      assert not p.inner_text('#billing')
     elif role=='staff':
      p.fill('#billing input','50.50')
      p.click('#billing button')
      p.click('#billing form[data-action=cancel] button')
      p.wait_for_selector('#billing input')
     else:
      p.click('#billing button')
      p.wait_for_selector('#notice:not(:empty)')
      assert p.url.startswith('https://ash-tra.com/')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
   p.click('#logout')
   p.wait_for_selector('#gate',state='visible')
   assert not p.locator('#school-workspace').text_content().strip()
   assert not p.locator('#campus-identity').count()
   assert not p.inner_text('#view') and not errors,f'{role} at {width}px: {errors}'
 print('Both roles at eleven widths, in-memory logout and EN/PT passed')
