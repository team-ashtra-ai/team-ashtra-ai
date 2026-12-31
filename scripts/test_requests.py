from pathlib import Path
import mimetypes
from playwright.sync_api import sync_playwright
import os
# Local Chromium, mocked network only. Run from the website root.
with sync_playwright() as browser:
 b=browser.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
 p=b.new_page(viewport={'width':390,'height':880})
 p.set_default_timeout(2500)
 errors=[];received=[];mode=False
 def handle(r):
  url=r.request.url
  if url.startswith('https://challenges.cloudflare.com/'):
   return r.fulfill(content_type='application/javascript',body='window.turnstile={render:(el,c)=>{window.opts=c;c.callback("synthetic-test-token");return 1},reset:()=>opts.callback("synthetic-test-token")}')
  if url.endswith('/functions/v1/intake'):
   if r.request.method=='OPTIONS':
    return r.fulfill(status=204,headers={'Access-Control-Allow-Origin':'https://ash-tra.com','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'})
   received.append(r.request.post_data_json)
   return r.fulfill(status=503 if len(received)==1 else 202,headers={'Access-Control-Allow-Origin':'https://ash-tra.com'},json={'ok':True})
  assert url.startswith('https://ash-tra.com/'),url
  f=Path('.')/url.split('ash-tra.com/')[1].split('?')[0]
  if f.is_dir():f=f/'index.html'
  data=f.read_bytes()
  csp=Path('_headers').read_text().split('Content-Security-Policy: ')[1].splitlines()[0]
  r.fulfill(body=data,content_type=mimetypes.guess_type(str(f))[0],headers={'Content-Security-Policy':csp})
 p.route('**/*',handle);p.on('pageerror',lambda e:errors.append(str(e)))
 for prefix in ('/','/pt-br/'):
  for slug,programme in (('celpe-bras','celpe'),('everyday','everyday'),('professional','professional')):
   p.goto(f'https://ash-tra.com{prefix}portuguese/{slug}/')
   links=p.locator('main a[href*="portuguese/contact/"]')
   assert links.count()==2
   for width in (320,390,768,1024,1440,1920,2560,3440):
    p.set_viewport_size({'width':width,'height':880})
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(slug,width)
    assert links.evaluate_all('nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1 || !n.clientWidth)'),(slug,width)
   assert links.first.get_attribute('href')==links.last.get_attribute('href')
   links.first.click()
   p.wait_for_selector('#request-desk')
   assert p.input_value('[name=intent]')=='contact'
   assert p.locator('[name=service] :checked').get_attribute('data-programme')==programme
   assert p.input_value('[name=goal]').startswith(p.inner_text('[name=service] :checked'))
 assert not errors,errors
 p.set_viewport_size({'width':390,'height':880})
 print('Bilingual Portuguese programme enquiries and eight widths passed')
 for mode in [False,True]:
  for locale in ('','pt-br/'):
   for school in ('english','portuguese'):
    for intent in ('contact','lesson','application','quote','interest','support'):
     p.goto(f'https://ash-tra.com/{locale}{school}/contact/?intent={intent}&units=15')
     p.wait_for_selector('#request-desk')
     assert p.input_value('[name=intent]')==intent,errors
     p.fill('[name=goal]','Educational example')
     p.click('#study-request .form-next')
     if intent == 'lesson':
      p.fill('[name=day]','2030-01-07');p.fill('[name=hour]','11:00')
      assert p.inner_text('#local-time')
      p.click('#study-request .form-next')
     p.fill('[name=full]','Sample Student');p.fill('[name=email]','example@example.invalid')
     if intent=='application':
      p.locator('label.check').nth(1).click()
      assert p.is_checked('[name=accurate]')
     p.locator('label.check').first.click()
     assert p.is_checked('[name=privacy]')
     assert not p.is_checked('[name=school-news]')
     if intent=='interest':p.locator('[name=school-news]').locator('..').click()
     p.click('#study-request [type=submit]')
     p.wait_for_selector('#confirm-request')
     if not mode:
      assert 'Sample Student' in p.inner_text('.draft')
      p.click('#edit-request');assert p.input_value('[name=full]')=='Sample Student'
     else:
      p.click('#confirm-request')
      if len(received)==1:
       p.wait_for_selector('#study-request [type=submit]')
       assert p.input_value('[name=full]')=='Sample Student'
       p.click('#study-request [type=submit]');p.click('#confirm-request')
       assert received[0]['submission_id']==received[1]['submission_id']
      p.wait_for_selector('#request-result[data-status="success"]')
      assert received[-1]['fields'].get('consent-marketing')==('Yes' if intent=='interest' else None)
      assert received[-1]['fields']['topic']==intent
      assert received[-1]['fields']['meeting-language']==('pt-BR' if locale else 'en')
      assert not errors,errors
  print('24 passed',mode,errors)
 for locale in ('','pt-br/'):
  for school in ('english','portuguese'):
   for width in (320,390,768,1024,1440,1920,2560,3440):
    p.set_viewport_size({'width':width,'height':880})
    p.goto(f'https://ash-tra.com/{locale}{school}/contact/?intent=lesson')
    assert p.locator('#request-desk').count()==1,(locale,school,width)
    p.fill('[name=goal]','Educational example')
    p.click('#study-request .form-next')
    p.fill('[name=day]','2030-01-07');p.fill('[name=hour]','11:00')
    p.click('#study-request .form-next')
    dims=p.evaluate('''() => ({doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,form:document.querySelector('#study-request').getBoundingClientRect().width,vw:innerWidth})''')
    assert dims['doc']<=width and dims['body']<=width,(locale,school,width,dims)
    fields=p.locator('#study-request input:visible').evaluate_all('xs=>xs.map(x=>{const r=x.getBoundingClientRect();return {left:r.left,right:r.right}})')
    assert all(x['left']>=0 and x['right']<=width for x in fields),(locale,school,width,fields)
 print('32 responsive staged-form layouts passed across eight widths',errors)
 p.set_viewport_size({'width':390,'height':880})
 for locale in ('','pt-br/'):
  for route in ('report','feedback','complaints','support'):
   p.goto(f'https://ash-tra.com/{locale}{route}/?category=accessibility')
   p.wait_for_selector('#study-request')
   p.click('#study-request .form-next')
   assert p.locator('[name=school]:invalid').count()==1
   p.select_option('[name=school]','general' if route=='report' else 'portuguese')
   if route=='report':
    assert p.input_value('[name=service]')=='report-accessibility'
   else:
    p.select_option('[name=service]',index=1)
   p.fill('[name=goal]','Synthetic support message')
   p.click('#study-request .form-next')
   p.fill('[name=full]','Sample Student')
   p.fill('[name=email]','sample@example.org')
   p.check('[name=privacy]')
   assert not p.locator('[name=school-news]').is_visible()
   p.click('#study-request [type=submit]')
   p.click('#confirm-request')
   p.wait_for_selector('.intake-receipt')
   item=received[-1]
   assert item['source']=='contact' and item['fields']['topic']=='support'
   assert item['fields']['programme'].startswith(('ashtra/' if route=='report' else 'ashtra_portuguese/')+route+'-')
   assert 'consent-marketing' not in item['fields']
 assert not errors,errors
 print('Bilingual protected support, reporting, complaints and feedback passed')
