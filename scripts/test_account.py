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
            assert data['p_consent'] and 'role' not in data
            result = 'learner'
        elif url.path.endswith('ashtra_campus_profile'):
            assert data['p_action']=='save' and data['p_input']['goals']=='Prepare for study'
            assert data['p_input']['exam']=='IELTS' and data['p_input']['level']=='intermediate'
        else:
            assert url.path == '/auth/v1/logout'
    route.fulfill(json=result,headers=cors)

with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
    page=browser.new_page()
    page.set_default_timeout(5000)
    page.route('**/*',intercept)
    page.on('pageerror',lambda error:errors.append(str(error)))
    for start,target in [('/school-admin/','/school-admin/'),('/pt-br/school-admin/','/pt-br/school-admin/'),
                         ('/portal/reset-password/','/campus/'),('/portal/register/','/campus/')]:
        calls.clear()
        page.goto(origin+start)
        page.wait_for_selector('#account-tools')
        for width in [320,390,768,1024,1440,1920,2560,3440]:
            page.set_viewport_size(dict(width=width,height=920))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(start,width)
        page.locator('.account-eye').click()
        assert page.locator('[autocomplete=current-password]').get_attribute('type')=='text'
        page.locator('input[autocomplete=username]').fill('example@example.invalid')
        registering='register' in start
        with page.expect_response('**/auth/v1/*'):
            page.click('#register-account' if registering else '#recover-account')
        page.goto(origin+target+'?code=synthetic')
        page.wait_for_selector('input[autocomplete=new-password]')
        assert 'code=' not in page.url
        if registering:
            page.fill('[name=fullName]','New Student')
            page.fill('[name=goals]','Prepare for study')
            page.select_option('[name=level]','intermediate')
            page.select_option('[name=exam]','IELTS')
            page.fill('[name=examGoal]','Academic IELTS next year')
            page.check('.account-setup input[type=checkbox]')
        page.fill('input[autocomplete=new-password]','only-synthetic-password')
        page.click('.account-setup button[type=submit]')
        page.wait_for_selector('#account-tools')
        assert ('/rest/v1/rpc/ashtra_join_campus' in calls)==registering
        assert ('/rest/v1/rpc/ashtra_campus_profile' in calls)==registering
        assert calls[-1]=='/auth/v1/logout'
        assert 'only-synthetic-password' not in page.evaluate('JSON.stringify(localStorage)')
        page.goto(origin+target+'?error=access_denied#error_code=otp_expired')
        page.wait_for_selector('[id$=notice]:not(:empty)')
        assert '#' not in page.url and '?' not in page.url
    assert not errors,errors
    print('Account setup, PKCE, expiry, password toggles and eight widths passed')
