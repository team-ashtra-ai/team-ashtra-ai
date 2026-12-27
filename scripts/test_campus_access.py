"""Browser coverage for activation, preferences, scoped file uploads and downloads."""
import os
import mimetypes
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

proof = '10000000-0000-4000-8000-000000000001'
file_id = '20000000-0000-4000-8000-000000000002'
lesson = '30000000-0000-4000-8000-000000000003'
calls, errors, shared = [], [], []
role = 'learner'
csp = Path('_headers').read_text().split('/campus/*', 1)[1].split('Content-Security-Policy: ', 1)[1].splitlines()[0]
cors = {'Access-Control-Allow-Origin': 'https://ash-tra.com',
        'Access-Control-Allow-Headers': 'apikey,content-type,authorization',
        'Access-Control-Allow-Methods': 'POST,GET,OPTIONS'}


def route(r):
    url = urlsplit(r.request.url)
    if url.hostname == 'ash-tra.com':
        src = Path(url.path.strip('/'))
        if src.is_dir():
            src = src / 'index.html'
        r.fulfill(path=src, content_type=mimetypes.guess_type(str(src))[0], headers={'Content-Security-Policy': csp})
        return
    assert url.hostname == 'girhytnjqizlklfpynkk.supabase.co'
    if r.request.method == 'OPTIONS':
        r.fulfill(status=204, headers=cors)
        return
    rpc = url.path.split('/')[-1]
    if url.path.startswith('/storage/v1/object/'):
        assert rpc == file_id+'.txt' and r.request.headers['authorization'] == 'Bearer '+role
        if r.request.method == 'GET':
            assert shared and '/authenticated/school-materials/' in url.path
            r.fulfill(body=b'Notes', headers=cors)
        else:
            assert role == 'staff' and r.request.post_data_buffer == b'Notes'
            r.fulfill(json={}, headers=cors)
        return
    payload = r.request.post_data_json
    action = payload.get('p_action') or payload.get('action')
    calls.append((rpc, action))
    data = {}
    if rpc == 'ashtra_preference':
        assert payload['p_token'] == proof
        data = True
    elif rpc == 'campus-access':
        assert payload['claim'] == proof and action == 'activate'
        data = {'ok': True}
    elif rpc == 'token':
        data = {'access_token': role, 'expires_in': 1800}
    elif rpc == 'ashtra_campus':
        data = {'role': role, 'people': []}
    elif rpc == 'ashtra_school_desk':
        if action == 'claim':
            assert payload['p_input']['id'] == proof and role == 'learner'
        else:
            data = dict(role=role, now='2027-01-19T00:00Z', packages=[], lessons=[
                dict(id=lesson, own=role == 'learner', teaching=role == 'staff',
                     teacher='Teacher 1', name='Student', subject='english-conversation',
                     status='confirmed', start='2027-01-18T12:00Z', end='2027-01-18T13:00Z',
                     test=True, packPrices=[dict(quantity=n,total=total) for n,total in
                         [(5,12500),(10,24000),(15,36000),(20,48000)]] if role == 'learner' else None, amount=2500, currency='USD',
                     paid='2027-01-11T11:00Z')])
    elif rpc == 'ashtra_material':
        entry = dict(file=file_id+'.txt', id=file_id, title='Vocabulary', published='2027-01-19T12:00Z')
        assert payload['p_input']['lesson'] == lesson
        if action == 'prepare':
            assert role == 'staff' and payload['p_input']['ext'] == 'txt'
            data = entry
        elif action == 'publish':
            assert role == 'staff'
            shared.append(entry)
        elif action == 'list':
            data = shared
        else:
            raise AssertionError(action)
    else:
        assert rpc == 'logout'
    r.fulfill(json=data, headers=cors)


with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
    p = b.new_page()
    p.set_default_timeout(5000)
    p.on('pageerror', lambda e: errors.append(e.stack or str(e)))
    p.route('**/*', route)
    for act, lang in [('confirm', ''), ('unsubscribe', '?lang=pt')]:
        p.goto('https://ash-tra.com/campus/preferences/'+lang+'#'+act+'='+proof)
        p.wait_for_selector('#guest button')
        assert proof not in p.url and ('ashtra_preference', act) not in calls
        p.click('#guest button')
        p.wait_for_selector('#guest button', state='hidden')
        assert ('ashtra_preference', act) in calls
    for role in ['staff', 'learner']:
        p.goto('https://ash-tra.com/campus/'+('#claim='+proof if role == 'learner' else ''))
        p.fill('#email', 'test@example.invalid')
        p.fill('#password', 'synthetic account')
        if role == 'learner':
            p.check('#login [type=checkbox]')
            assert proof not in p.url
        p.click('#enter')
        p.get_by_text('Lesson materials', exact=True).click()
        if role == 'staff':
            p.fill('#school-workspace [name=title]', 'Vocabulary')
            p.locator('input[type=file]').set_input_files(dict(name='terms.txt', mimeType='text/plain', buffer=b'Notes'))
            p.get_by_text('Share with student', exact=True).click()
            p.get_by_text('Withdraw', exact=True).wait_for()
        else:
            assert calls.index(('campus-access', 'activate')) < calls.index(('ashtra_school_desk', 'claim'))
            assert p.locator('input[type=file]').count() == 0
            p.get_by_text('Show files', exact=True).click()
            with p.expect_download() as saved:
                p.get_by_text('Vocabulary · TXT', exact=True).click()
            assert saved.value.path().read_bytes() == b'Notes'
            p.get_by_text('Test lesson packages', exact=True).click()
            for amount in ('125.00', '240.00', '360.00', '480.00'):
                assert amount in p.inner_text('#school-workspace')
            p.locator('#school-workspace').get_by_role('button', name='Credits', exact=True).click()
            assert p.locator('#school-workspace a[href="/request-quote/"]').is_visible()
            assert p.locator('#school-workspace a[href="/availability/"]').is_visible()
        for w in (320,390,768,1024,1440,1920,2560,3440):
            p.set_viewport_size({'width': w, 'height': 930})
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), w
        p.click('#logout')
        assert not p.inner_text('#school-workspace')
    assert not errors, errors
    print('Opt-in/out, verified activation, teacher upload, learner download, prices and eight widths passed')
