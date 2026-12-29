"""Intercept Auth and Campus calls. No real mail, passwords or accounts."""
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright
import mimetypes, os, base64, hashlib

origin = 'https://ash-tra.com'
sent = {}
calls = []
errors = []
def intercept(route):
    req = route.request
    url = urlsplit(req.url)
    if url.hostname == 'ash-tra.com':
        file = Path(url.path.lstrip('/'))
        if file.is_dir():
            file /= 'index.html'
        if not file.is_file():
            route.fulfill(status=404)
            return
        route.fulfill(path=file, content_type=mimetypes.guess_type(str(file))[0])
        return
    assert url.hostname == 'girhytnjqizlklfpynkk.supabase.co'
    cors = {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type,apikey,authorization',
            'Access-Control-Allow-Methods':'POST,PUT,OPTIONS'}
    if req.method == 'OPTIONS':
        route.fulfill(status=204, headers=cors)
        return
    data = req.post_data_json
    calls.append(url.path)
    result = {}
    if url.path in ['/auth/v1/recover','/auth/v1/otp']:
        assert parse_qs(url.query)['redirect_to'] == [origin+target]
        assert 'password' not in data
        sent.update(data)
    elif url.path == '/auth/v1/verify':
        assert not url.query and data['type']=='email' and data['email']=='learner@example.invalid'
        assert set(data)=={'email','type','token'} and 'authorization' not in req.headers
        if data['token']=='000000':
            route.fulfill(status=403, json={}, headers=cors)
            return
        assert data['token']=='00123456'
        result = {'user':{'email':data['email'],'email_confirmed_at':'2026-12-28T00:00:00Z'},'access_token':'mock'}
    elif url.path == '/auth/v1/token':
        assert url.query == 'grant_type=pkce'
        digest = hashlib.sha256(data['code_verifier'].encode()).digest()
        assert base64.urlsafe_b64encode(digest).decode().rstrip('=') == sent['code_challenge']
        result = {'user':{'email':'example@example.invalid'},'access_token':'mock'}
    else:
        assert req.headers['authorization'] == 'Bearer mock'
        if url.path == '/auth/v1/user':
            assert req.method == 'PUT' and list(data)==['password']
        elif url.path.endswith('ashtra_join_campus'):
            assert data['p_adult_eligible'] and data['p_consent'] and 'role' not in data
            result = role
        elif url.path.endswith('ashtra_campus_profile'):
            assert role=='learner'
            assert data['p_input']['timezone']=='America/Sao_Paulo'
            assert data['p_input']['language']=='pt-BR'
            assert data['p_action']=='save' and data['p_input']['goals']=='Prepare for study'
            assert data['p_input']['exam']=='IELTS' and data['p_input']['level']=='intermediate'
            if calls.count(url.path)==1:
                route.fulfill(status=503, json={}, headers=cors)
                return
        else:
            assert url.path == '/auth/v1/logout'
    route.fulfill(json=result,headers=cors)

with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
    page=browser.new_page()
    page.set_default_timeout(5000)
    page.route('**/*',intercept)
    page.on('pageerror',lambda error:errors.append(str(error)))
    for start,target,role in [('/school-admin/','/school-admin/',None),
                              ('/pt-br/school-admin/','/pt-br/school-admin/',None),
                              ('/portal/reset-password/','/campus/',None),
                              ('/portal/register/','/campus/','learner'),
                              ('/portal/register/?lang=pt','/campus/','staff')]:

        calls.clear()
        choice='view=credits&teacher=11111111-1111-4111-8111-111111111111&programme=celpe&start=2099-01-01T12%3A00%3A00.000Z'
        page.goto(origin+start+('?'+choice if role=='learner' else ''))
        page.wait_for_selector('#account-tools')
        for width in [320,390,768,1024,1440,1920,2560,3440]:
            page.set_viewport_size(dict(width=width,height=920))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(start,width)
        if 'portal/' in start:
            assert not page.is_visible('.account-eye') and page.is_disabled('[autocomplete=current-password]')
            assert not page.is_visible('#enter')
        else:
            page.locator('.account-eye').click()
            assert page.locator('[autocomplete=current-password]').get_attribute('type')=='text'
        page.locator('input[autocomplete=username]').fill('example@example.invalid')
        registering='register' in start
        with page.expect_response('**/auth/v1/*'):
            if 'portal/' in start:
                page.press('input[autocomplete=username]', 'Enter')
            else:
                page.click('#recover-account')
        page.goto(origin+target+'?code=synthetic')
        page.wait_for_selector('input[autocomplete=new-password]')
        assert 'code=' not in page.url
        if registering:
            page.fill('[name=fullName]','Invited Teacher' if role=='staff' else 'New Student')
            assert not page.locator('[name=goals]').count()
            for box in page.locator('.account-setup input[type=checkbox]').all(): box.check()
        page.fill('input[autocomplete=new-password]','only-synthetic-password')
        page.click('.account-setup button[type=submit]')
        if role=='learner':
            page.wait_for_selector('[name=goals]')
            for width in [320,390,768,1024,1440,1920,2560,3440]:
                page.set_viewport_size(dict(width=width,height=920))
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(start,width)
            page.fill('[name=goals]','Prepare for study')
            page.select_option('[name=level]','intermediate')
            page.select_option('[name=language]','pt-BR')
            page.select_option('[name=timezone]','America/Sao_Paulo')
            assert not page.is_visible('[name=exam_goal]')
            page.select_option('[name=exam]','IELTS')
            assert not page.locator('.account-setup').evaluate('form=>form.checkValidity()')
            page.fill('[name=exam_goal]','Academic IELTS next year')
            page.click('.account-setup button[type=submit]')
            page.get_by_text('Retry saving profile', exact=True).wait_for()
            assert page.input_value('[name=goals]')=='Prepare for study'
            page.click('.account-setup button[type=submit]')
        page.wait_for_selector('#account-tools')
        if role=='learner': assert urlsplit(page.url).query==choice
        assert calls.count('/auth/v1/user')==1
        assert calls.count('/rest/v1/rpc/ashtra_join_campus')==int(registering)
        assert calls.count('/rest/v1/rpc/ashtra_campus_profile')==(2 if role=='learner' else 0)
        if role=='staff':
            assert 'Conta de professor vinculada' in page.inner_text('#notice')
        assert calls[-1]=='/auth/v1/logout'
        assert 'only-synthetic-password' not in page.evaluate('JSON.stringify(localStorage)')
        page.goto(origin+target+'?error=access_denied#error_code=otp_expired')
        page.wait_for_selector('[id$=notice]:not(:empty)')
        assert '#' not in page.url and '?' not in page.url
    for lang in ['', '&lang=pt']:
        calls.clear()
        role='learner'
        page.goto(origin+'/campus/?setup=code'+lang)
        code_field=page.locator('[autocomplete=one-time-code]')
        code_field.wait_for()
        assert not page.is_visible('#login')
        assert not page.is_visible('#account-tools')
        assert page.inner_text('#code-label')==('Código de uso único' if lang else 'One-time code')
        for width in [320,390,768,1024,1440,1920,2560,3440]:
            page.set_viewport_size(dict(width=width,height=920))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        page.fill('[name=address]','learner@example.invalid')
        code_field.fill('000000')
        code_field.press('Enter')
        page.wait_for_selector('#notice:not(:empty)')
        assert code_field.input_value()==''
        assert not page.locator('[autocomplete=new-password]').count()
        code_field.fill('00123456')
        code_field.press('Enter')
        page.wait_for_selector('[autocomplete=new-password]')
        assert 'setup=code' not in page.url and '00123456' not in page.url
        assert '00123456' not in page.evaluate('JSON.stringify([localStorage,sessionStorage])')
        assert calls==['/auth/v1/verify','/auth/v1/verify']
        page.fill('[name=fullName]','Controlled learner')
        for box in page.locator('.account-setup input[type=checkbox]').all(): box.check()
        page.fill('[autocomplete=new-password]','only-synthetic-password')
        page.click('.account-setup button[type=submit]')
        page.wait_for_selector('[name=goals]')
        assert calls[-1]=='/rest/v1/rpc/ashtra_join_campus'
    page.goto(origin+'/school-admin/?setup=code')
    page.wait_for_selector('#account-tools')
    assert not page.locator('[autocomplete=one-time-code]').count()
    assert not errors,errors
    print('Learner retry, invited staff, PKCE, email code, expiry, toggles and eight widths passed')
