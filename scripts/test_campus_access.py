"""Browser coverage for activation, preferences, scoped file uploads and downloads."""
import os
import mimetypes
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from datetime import datetime, timezone, timedelta
from playwright.sync_api import sync_playwright

proof = '10000000-0000-4000-8000-000000000001'
file_id = '20000000-0000-4000-8000-000000000002'
lesson = '30000000-0000-4000-8000-000000000003'
calls, errors, shared = [], [], []
teacher_id = '40000000-0000-4000-8000-000000000004'
purchase_id = '50000000-0000-4000-8000-000000000005'
fixture_now = datetime.now(timezone.utc).replace(microsecond=0)
start = (fixture_now + timedelta(days=3)).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
used, schedules = [], []
live = False
calendar_checked = True
order_state = 'pending'
weekly_hours = [dict(id='90000000-0000-4000-8000-000000000001', weekday=1, opens='07:00', closes='18:00')]
profile = dict(goals='Prepare for conversation', level='intermediate', exam='IELTS',
               exam_goal='Academic IELTS', language='en', timezone='America/Sao_Paulo')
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
    if rpc == 'google-calendar':
        query = parse_qs(url.query)
        if query['action']==['check-slot']:
            assert live and r.request.method=='POST' and r.request.headers['authorization']=='Bearer learner'
            assert r.request.post_data_json==dict(school='english',teacher=teacher_id,programme='ielts-preparation',start=start)
            r.fulfill(json={'proof':'fixture-only'}, headers=cors)
            return
        assert r.request.method == 'GET' and query['action'] == ['availability']
        assert 'authorization' not in r.request.headers
        school = query['school'][0]
        schedules.append(school)
        slots = [dict(teacher_id=teacher_id, starts_at=start, programme_key='ielts-preparation'),
                 dict(teacher_id='other', starts_at=start, programme_key='academic-english')]
        r.fulfill(json=dict(slots=slots if school == 'english' else [], calendar_checked=calendar_checked), headers=cors)
        return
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
    elif rpc == 'lesson-checkout':
        assert 'apikey' in r.request.headers
        if parse_qs(url.query).get('availability') == ['1']:
            assert parse_qs(url.query).get('scope') == ['package']
            assert r.request.headers.get('authorization') == 'Bearer ' + role
            data = {'enabled': not live}
            if parse_qs(url.query).get('mode')==['live']:
                data = {'enabled':live,'live':True}
        else:
            assert r.request.headers['authorization'] == 'Bearer learner'
            assert (parse_qs(url.query).get('mode')==['live'])==live
            assert payload == dict(action='package', order=purchase_id, language='en-GB')
            # Fail safely without opening a third-party checkout.
            data = {'url':'https://other.invalid/checkout'}
    elif rpc == 'ashtra_school_desk':
        if action == 'claim':
            assert payload['p_input']['id'] == proof and role == 'learner'
        elif action == ('live_catalogue' if live else 'catalogue'):
            assert role == 'learner'
            data = dict(test=not live, currency='USD', teachers=[dict(teacherId=teacher_id, school='english',
                teacher='Teacher 2', programmes=['ielts-preparation'],prices=[dict(quantity=1,total=2500,terms="fixture-v1")])])
        elif action == ('live_order' if live else 'campus_order'):
            item=payload['p_input']
            assert role=='learner' and item['key'] and item['teacher']==teacher_id
            assert item['quantity']==1 and item['total']==2500 and calendar_checked
            if live:
                assert item['terms']=='fixture-v1' and item['accepted'] is True
            data=dict(order=purchase_id,total=2500,test=not live)
        elif action == 'order_status':
            assert role=='learner' and payload['p_input']==dict(id=purchase_id)
            data=dict(test=True,order=purchase_id,state=order_state,total=12500)
        elif action == 'redeem':
            request = payload['p_input']
            assert role == 'learner' and request['id'] == purchase_id
            assert request['programme'] == 'ielts-preparation' and request['start'] == start
            if live:
                assert request['proof']=='fixture-only'
            assert not used and request['key']
            used.append(request['key'])
            data = dict(ok=True)
        else:
            # No qualifying lesson for the package teacher on this page.
            package = dict(purchase=purchase_id, teacherId=teacher_id, teacher='Teacher 2',
                           name='Student', test=not live, quantity=5, balance=1-len(used), reserved=len(used),
                           total=12500, currency='USD', paid=(fixture_now-timedelta(days=7)).isoformat().replace('+00:00','Z'))
            if live: package['school']='english'
            data = dict(role=role, now=fixture_now.isoformat().replace('+00:00','Z'), packages=[package] if role == 'learner' else [], lessons=[
                dict(id=lesson, own=role == 'learner', teaching=role == 'staff',
                     teacher='Teacher 1', name='Student', subject='english-conversation',
                     status='confirmed', start=(fixture_now-timedelta(days=1)).isoformat().replace('+00:00','Z'), end=(fixture_now-timedelta(days=1)+timedelta(hours=1)).isoformat().replace('+00:00','Z'),
                     test=True, packPrices=[dict(quantity=n,total=total) for n,total in
                         [(5,12500),(10,25000),(15,37500),(20,50000)]] if role == 'learner' else None, amount=2500, currency='USD',
                     paid='2027-01-11T11:00Z')])
    elif rpc == 'ashtra_material':
        entry = dict(file=file_id+'.txt', id=file_id, title='Vocabulary', published=fixture_now.isoformat().replace('+00:00','Z'))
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
    elif rpc == 'ashtra_teacher_hours':
        assert role == 'staff'
        request = payload['p_input']
        if action == 'list':
            data = [dict(id='40000000-0000-4000-8000-000000000004', name='Teacher 1', active=True,
                         zone='America/Sao_Paulo', weekly=list(weekly_hours))]
        elif action == 'add':
            assert request['teacher'] == '40000000-0000-4000-8000-000000000004'
            assert request['weekday'] == 3 and request['opens'] == '09:00' and request['closes'] == '12:00'
            weekly_hours.append(dict(id='90000000-0000-4000-8000-000000000002', **request))
            data = [dict(id=request['teacher'], name='Teacher 1', active=True, zone='America/Sao_Paulo', weekly=list(weekly_hours))]
        elif action == 'remove':
            weekly_hours[:] = [item for item in weekly_hours if item['id'] != request['id']]
            data = [dict(id=request['teacher'], name='Teacher 1', active=True, zone='America/Sao_Paulo', weekly=list(weekly_hours))]
        else:
            raise AssertionError(action)
    elif rpc == 'ashtra_campus_profile':
        if action == 'read':
            if 'lesson' in payload['p_input']:
                assert role == 'staff' and payload['p_input']['lesson'] == lesson
            else:
                assert role == 'learner'
            data = dict(profile)
        elif action == 'save':
            assert role == 'learner'
            profile.update(payload['p_input'])
            data = dict(profile)
        else:
            raise AssertionError(action)
    elif rpc == 'ashtra_campus_progress':
        assert payload == {'p_input': {}}
        recent = dict(id=lesson, start=(fixture_now-timedelta(days=1)).isoformat().replace('+00:00','Z'), programme='ielts-preparation',
                      feedback='Focused correction', homework='Write five sentences',
                      homeworkSubmitted=True)
        if role == 'staff':
            recent['teacherNotes'] = dict(assessment='Teacher-only coaching note',
                                          recommendation='continue')
        data = dict(role=role, students=[dict(
            id='one', name='Synthetic student', goals='Prepare for study', level='intermediate',
            exam='IELTS', examGoal='Academic IELTS', completedLessons=3, homeworkAssigned=2,
            homeworkSubmitted=1, feedbackCount=2, lastCompletedAt=recent['start'],
            achievements=[dict(threshold=1, earned=True), dict(threshold=5, earned=False),
                          dict(threshold=10, earned=False), dict(threshold=20, earned=False)],
            recent=[recent])])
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
        if role == 'staff':
            p.get_by_text('Student learning profile', exact=True).click()
            p.get_by_role('button', name='View profile').click()
            p.get_by_text('Goals: Prepare for conversation', exact=True).wait_for()
        p.get_by_text('Lesson materials', exact=True).click()
        if role == 'staff':
            p.fill('#school-workspace [name=title]', 'Vocabulary')
            p.locator('input[type=file]').set_input_files(dict(name='terms.txt', mimeType='text/plain', buffer=b'Notes'))
            p.get_by_text('Share with student', exact=True).click()
            p.get_by_text('Withdraw', exact=True).wait_for()
            p.locator('#school-workspace').get_by_role('button', name='My hours', exact=True).click()
            p.get_by_text('My weekly hours', exact=True).wait_for()
            p.locator('#school-workspace select[name=weekday]').select_option('3')
            p.locator('#school-workspace input[name=opens]').fill('09:00')
            p.locator('#school-workspace input[name=closes]').fill('12:00')
            p.locator('#school-workspace').get_by_role('button', name='Add weekly hours', exact=True).click()
            p.get_by_text('Wednesday · 09:00–12:00', exact=True).wait_for()
            p.locator('#school-workspace').get_by_role('button', name='Remove hours', exact=True).last.click()
            p.get_by_text('Wednesday · 09:00–12:00', exact=True).wait_for(state='hidden')
        else:
            assert calls.index(('campus-access', 'activate')) < calls.index(('ashtra_school_desk', 'claim'))
            assert p.locator('input[type=file]').count() == 0
            p.locator('[data-view=profile]').click()
            profile_panel = p.locator('#school-workspace details.sd-disclosure').filter(has_text='Learning profile')
            if not profile_panel.evaluate('(el) => el.open'):
                profile_panel.locator('summary').click()
            p.fill('#school-workspace textarea[name=goals]', 'Prepare for study')
            p.select_option('#school-workspace select[name=level]', 'intermediate')
            p.select_option('#school-workspace select[name=exam]', 'IELTS')
            p.fill('#school-workspace input[name=exam_goal]', 'Academic IELTS next year')
            p.get_by_role('button', name='Save learning profile').click()
            p.locator('#school-workspace .sd-status').get_by_text('Learning profile saved.', exact=True).wait_for()
            assert profile['exam_goal'] == 'Academic IELTS next year'
            p.locator('[data-view=lessons]').click()
            p.get_by_text('Lesson materials', exact=True).click()
            p.get_by_text('Show files', exact=True).click()
            with p.expect_download() as saved:
                p.get_by_text('Vocabulary · TXT', exact=True).click()
            assert saved.value.path().read_bytes() == b'Notes'
            p.get_by_text('Test lesson packages', exact=True).click()
            for amount in ('125.00', '250.00', '375.00', '500.00'):
                assert amount in p.inner_text('#school-workspace')
            p.locator('#school-workspace').get_by_role('button', name='Credits', exact=True).click()
            p.get_by_text('Credits left with this teacher · 1', exact=False).wait_for()
            assert p.locator('#school-workspace a[href="/request-quote/"]').is_visible()
            assert p.get_by_role('button', name='Check lesson times').is_visible()
            calendar_checked=False
            p.get_by_role('button',name='View lesson options').click()
            p.get_by_text('Prices are estimates.',exact=False).wait_for()
            assert not p.get_by_role('button',name='1 lesson ·',exact=False).count()
            p.get_by_role('button', name='Book with a credit').click()
            p.get_by_text('Calendar checks are unavailable.',exact=False).wait_for()
            assert not used and not p.locator('select[name=slot]').count()
            calendar_checked=True
            p.get_by_role('button',name='View lesson options').click()
            direct=p.get_by_role('button',name='1 lesson ·',exact=False)
            direct.wait_for()
            for w in (320,390,768,1024,1440,1920,2560,3440):
                p.set_viewport_size(dict(width=w,height=930))
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),w
            direct.click()
            p.locator('#school-workspace .sd-status').get_by_text('We couldn’t complete',exact=False).wait_for()
            assert ('lesson-checkout','package') in calls and p.url.startswith('https://ash-tra.com/')
            schedules.clear()
            p.get_by_role('button', name='Book with a credit').click()
            slot = p.locator('#school-workspace select[name=slot]')
            slot.wait_for()
            assert sorted(schedules) == ['english', 'portuguese']
            assert slot.locator('option').count() == 1 and 'IELTS' in slot.inner_text()
            p.get_by_role('button', name='Use one test credit').click()
            p.get_by_text('5 purchased · 0 available · 1 reserved', exact=True).wait_for()
            assert len(used) == 1 and p.get_by_role('button', name='Book with a credit').count() == 0
            assert p.locator('#school-workspace a[href="/request-quote/"]').is_visible()
        p.locator('#school-workspace').get_by_role('button', name='Progress', exact=True).click()
        p.get_by_text('Learning objectives: Prepare for study', exact=True).wait_for()
        p.get_by_text('3 lessons completed', exact=True).wait_for()
        if role == 'staff':
            p.get_by_text('Private teacher notes', exact=True).click()
            p.get_by_text('Teacher-only coaching note', exact=True).wait_for()
        else:
            assert p.get_by_text('Teacher-only coaching note', exact=False).count() == 0
        for w in (320,390,768,1024,1440,1920,2560,3440):
            p.set_viewport_size({'width': w, 'height': 930})
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), w
        with p.expect_response(lambda res: '/auth/v1/logout' in res.url and res.request.method=='POST') as logout:
            p.click('#logout')
        logout.value.finished()
        assert not p.inner_text('#school-workspace')
    role='learner'
    p.goto('https://ash-tra.com/campus/?lang=pt')
    p.fill('#email', 'test@example.invalid')
    p.fill('#password', 'synthetic account')
    p.click('#enter')
    p.locator('#school-workspace').get_by_role('button', name='Progresso', exact=True).click()
    p.get_by_text('Objetivos de aprendizagem: Prepare for study', exact=True).wait_for()
    p.get_by_text('3 aulas concluídas', exact=True).wait_for()
    assert p.get_by_text('Teacher-only coaching note', exact=False).count() == 0
    for w in (320,390,768,1024,1440,1920,2560,3440):
        p.set_viewport_size({'width': w, 'height': 930})
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), w
    with p.expect_response(lambda res: '/auth/v1/logout' in res.url and res.request.method=='POST') as logout:
        p.click('#logout')
    logout.value.finished()
    role='learner'
    for order_state, expected in [('pending','Waiting for payment verification'),('credited','Payment verified.'),
                                  ('review','This payment is under review')]:
        p.goto('https://ash-tra.com/campus/?pack=returned&order='+purchase_id)
        p.fill('#email','test@example.invalid')
        p.fill('#password','synthetic account')
        p.click('#enter')
        p.locator('#school-workspace .sd-status').get_by_text(expected,exact=False).wait_for()
        assert 'order=' not in p.url and 'pack=' not in p.url
        assert p.evaluate('Boolean(history.state?.campusReturn)') == (order_state == 'pending')
        if order_state in ('pending','review'):
            assert not p.get_by_role('button',name='View lesson options').count()
        with p.expect_response(lambda res: '/auth/v1/logout' in res.url and res.request.method=='POST') as logout:
            p.click('#logout')
        logout.value.finished()
    # Simulated live-mode responses only. All network requests stay intercepted.
    live=True
    used.clear()
    from urllib.parse import urlencode
    p.goto('https://ash-tra.com/campus/?'+urlencode(dict(view='credits',teacher=teacher_id,programme='ielts-preparation',start=start)))
    p.fill('#email','test@example.invalid')
    p.fill('#password','synthetic account')
    p.click('#enter')
    p.get_by_text('Preferred time ·',exact=False).wait_for()
    p.get_by_role('button',name='View lesson options').click()
    buy=p.get_by_role('button',name='1 lesson ·',exact=False)
    buy.wait_for()
    assert buy.is_disabled()
    assert p.get_by_role('link',name='Read the terms',exact=False).get_attribute('href')=='/legal/terms/'
    for w in (320,390,768,1024,1440,1920,2560,3440):
        p.set_viewport_size({'width': w, 'height': 930})
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), w
    p.get_by_role('checkbox',name='I accept the terms for',exact=False).check()
    buy.click()
    p.locator('#school-workspace .sd-status').get_by_text('We couldn’t complete',exact=False).wait_for()
    assert ('ashtra_school_desk','live_order') in calls
    p.get_by_role('button', name='Book with a credit').click()
    p.get_by_text('Your preferred time is first.',exact=False).wait_for()
    p.get_by_role('button', name='Use one credit',exact=True).click()
    p.get_by_text('5 purchased · 0 available · 1 reserved',exact=True).wait_for()
    assert len(used)==1
    p.unroute_all(behavior='wait')
    assert not errors, errors
    print('Opt-in/out, profile and homework privacy, teacher uploads and weekly hours, package quote paths, role-scoped progress in EN/PT and eight widths passed')
