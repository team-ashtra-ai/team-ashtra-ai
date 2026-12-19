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
   received.append(r.request.post_data_json)
   return r.fulfill(status=503 if len(received)==1 else 202,headers={'Access-Control-Allow-Origin':'https://ash-tra.com'},json={'ok':True})
  assert url.startswith('https://ash-tra.com/'),url
  f=Path('.')/url.split('ash-tra.com/')[1].split('?')[0]
  if f.is_dir():f=f/'index.html'
  data=f.read_bytes()
  if mode:
   if f.name=='requests.js':data=Path('project002/intake.js').read_bytes()+b'\n'+data
   if f.name=='index.html':data=data.replace(b'data-key=""',b'data-key="0xsynthetic-test-key"')
  r.fulfill(body=data,content_type=mimetypes.guess_type(str(f))[0],headers={'Content-Security-Policy':"default-src 'self';form-action 'none';connect-src "+("https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake;script-src 'self' https://challenges.cloudflare.com" if mode else "'none'")})
 p.route('**/*',handle);p.on('pageerror',lambda e:errors.append(str(e)))
 for mode in [False,True]:
  for locale in ('','pt-br/'):
   for school in ('english','portuguese'):
    for intent in ('contact','lesson','consultation','application','quote','interest','support'):
     p.goto(f'https://ash-tra.com/{locale}{school}/contact/?intent={intent}&units=15')
     assert p.input_value('[name=intent]')==intent,errors
     p.fill('[name=full]','Sample Student');p.fill('[name=email]','example@example.invalid');p.fill('[name=goal]','Educational example')
     if intent in ('lesson','consultation'):
      p.fill('[name=day]','2030-01-07');p.fill('[name=hour]','11:00')
      assert p.inner_text('#local-time')
     if intent=='application':p.check('[name=accurate]')
     p.check('[name=privacy]')
     p.click('#study-request button')
     p.wait_for_selector('#confirm-request')
     if not mode:
      assert 'Sample Student' in p.inner_text('.draft')
      p.click('#edit-request');assert p.input_value('[name=full]')=='Sample Student'
     else:
      p.click('#confirm-request')
      if len(received)==1:
       p.wait_for_selector('#study-request button')
       assert p.input_value('[name=full]')=='Sample Student'
       p.click('#study-request button');p.click('#confirm-request')
       assert received[0]['submission_id']==received[1]['submission_id']
      p.wait_for_function("()=>document.querySelector('#request-result').textContent.includes('Refer')")
      assert received[-1]['fields']['topic']==intent
      assert received[-1]['fields']['meeting-language']==('pt-BR' if locale else 'en')
      assert not errors,errors
  print('28 passed',mode,errors)
