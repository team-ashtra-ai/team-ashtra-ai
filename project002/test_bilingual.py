"""Browser smoke test. Run with a static server on port 8091. No outbound messages."""
import os
from playwright.sync_api import sync_playwright

ROOT='http://127.0.0.1:8091'
def verify(browser, prefix, width):
    page=browser.new_page(viewport={'width':width,'height':844})
    errors=[]
    sent=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    def intercept(route):
        url=route.request.url
        if url.startswith(ROOT+'/'):return route.continue_()
        if url.startswith('https://challenges.cloudflare.com/'):
            route.fulfill(content_type='application/javascript',body="""
              window.turnstile={render(node,opts){this.options=opts;opts.callback('test');return 1},
              reset(){this.options.callback('retry')}};""")
        elif url=='https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake':
            sent.append(route.request.post_data_json)
            route.fulfill(status=503 if len(sent)==1 else 202,json={'ok':len(sent)>1},headers={'Access-Control-Allow-Origin':'*'})
        else:route.abort()
    page.route('**/*',intercept)
    page.set_default_timeout(3500)
    def visit(path):
        page.goto(ROOT+prefix+path)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    visit('/')
    if width<1184:
        assert page.evaluate('''() => [...document.querySelectorAll('.front .actions a')].every(a=>
            a.getBoundingClientRect().right <= document.querySelector('.ashtra-tools').getBoundingClientRect().left)''')
        page.click('.at-toggle')
    first=page.locator('.at-group summary').first
    first.focus()
    first.press('ArrowDown')
    assert page.locator('.at-group details[open]').count()==1
    page.keyboard.press('Escape')
    assert not page.locator('.at-group details[open]').count()
    page.click('.at-util .read-language')
    assert page.url==ROOT+('/' if prefix else '/pt-br/')
    visit('/pricing/')
    page.fill('[data-task=price] input','4')
    assert page.inner_text('[data-task=price] output')=='US$100'
    visit('/search/')
    page.fill('.finder input','CELPE-Bras')
    assert page.locator('.results a:visible').count()
    visit('/sitemap/')
    page.fill('#atlas-tools input','IELTS')
    assert page.locator('#atlas-list a:visible').count()
    visit('/book/')
    page.select_option('#booking-school','portuguese')
    page.select_option('#booking-focus',label='CELPE-Bras')
    page.fill('[data-task=date] input','2099-01-05')
    page.select_option('[data-task=date] select:not([id])','09:00')
    page.click('.planner')
    page.wait_for_load_state('load')
    assert page.url.startswith(ROOT+prefix+'/portuguese/contact/?')
    assert page.input_value('[name=day]')=='2099-01-05'
    assert page.input_value('[name=hour]')=='09:00'
    assert 'CELPE-Bras' in page.input_value('[name=goal]')
    assert page.inner_text('[name=service] option:checked')=='CELPE-Bras'
    page.click('#study-request button')
    assert page.is_visible('#study-request') and not sent
    page.fill('[name=full]','Test Student')
    page.fill('#study-request [name=email]','test@example.invalid')
    page.check('[name=privacy]')
    page.click('#study-request button')
    page.click('#confirm-request')
    page.wait_for_selector('#study-request:visible')
    assert page.input_value('[name=full]')=='Test Student'
    page.click('#study-request button')
    page.click('#confirm-request')
    page.wait_for_selector('#review-request',state='hidden')
    assert sent[0]['submission_id']==sent[1]['submission_id']
    assert sent[1]['submission_id'] in page.inner_text('#request-result')
    assert sent[1]['fields']['programme'].startswith('ashtra_portuguese/')
    assert sent[1]['fields']['meeting-language']==('pt-BR' if prefix else 'en')
    assert '09:00' in sent[1]['fields']['preferred-start']
    visit('/english/contact/?intent=contact&service=ielts-writing')
    assert page.input_value('[name=service]')=='ielts-writing'
    visit('/portuguese/contact/?intent=quote&units=4')
    assert 'US$100' in page.inner_text('#estimate')
    page.select_option('[name=service]','study')
    assert not page.input_value('[name=units]') and 'US$' not in page.inner_text('#estimate')
    assert not errors,errors
    page.close()
    print(prefix or '/en',width,'passed')
if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        for prefix in ('','/pt-br'):
            for width in (390,1366):verify(browser,prefix,width)
        browser.close()
