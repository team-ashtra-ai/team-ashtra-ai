"""Campus teacher and guest or signed-in learner on two browser contexts with synthetic media.
No real credentials, providers or external signalling. The default run uses
direct loopback ICE; the optional loopback adapter substitutes a disposable
PostgreSQL fixture for RPC doubles. ASHTRA_TEST_COTURN_SECRET enables a
disposable loopback coturn run at 127.0.0.1:3478 with forced relay; it must
never point at production.
"""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib import request, error
from urllib.parse import urlsplit
import base64
import hashlib
import hmac
import json
import mimetypes
import secrets
import os
import time

from playwright.sync_api import sync_playwright

guest = '20000000-0000-4000-8000-000000000001'
lesson = '50000000-0011-4000-8000-000000000014'
signed_in = os.getenv('ASHTRA_ROOM_LEARNER') == '1'
room_entry = os.getenv('ASHTRA_ROOM_ENTRY', 'dashboard')
assert room_entry in ('dashboard', 'lesson', 'list')
coturn_secret = os.getenv('ASHTRA_TEST_COTURN_SECRET')
def access_token(role, sequence):
    data = base64.urlsafe_b64encode(json.dumps({'session_id':role+'-fixture'}).encode()).decode().rstrip('=')
    return 'fixture.'+data+'.'+str(sequence)
cookie_calls = []
memory_calls = []
peers = {}
closed = False
reported = False
desk_actions = []
material_entries = [dict(id='60000000-0011-4000-8000-000000000014', title='Class worksheet',
                        file='70000000-0011-4000-8000-000000000014.pdf', published='2026-12-30T12:00:00Z')]
headers = Path('_headers').read_text().split('/campus/*', 1)[1]
csp = headers.split('Content-Security-Policy: ', 1)[1].splitlines()[0]
policy = headers.split('Permissions-Policy: ', 1)[1].splitlines()[0]
cors = {'Access-Control-Allow-Origin': 'https://ash-tra.com',
        'Access-Control-Allow-Headers': 'apikey,content-type,authorization',
        'Access-Control-Allow-Methods': 'POST,OPTIONS'}
now = datetime.now(timezone.utc)
end = (now+timedelta(hours=1)).isoformat()


def until(page, expression):
    deadline = time.monotonic() + 18
    while time.monotonic() < deadline:
        if page.evaluate(expression):
            return
        page.wait_for_timeout(150)
    detail = page.locator('dialog').inner_text() if page.locator('dialog').count() else page.locator('#school-workspace').inner_text()
    raise AssertionError((expression, detail, errors))


def api(route):
    global closed, reported
    url = urlsplit(route.request.url)
    if url.hostname == 'ash-tra.com' and url.path == '/api/class-relay':
        assert len(route.request.post_data_json['ticket'])==64
        if coturn_secret:
            username=str(int(time.time())+1800)+':'+secrets.token_hex(8)
            credential=base64.b64encode(hmac.new(coturn_secret.encode(),username.encode(),hashlib.sha1).digest()).decode()
            route.fulfill(json={'servers':[{'urls':['turn:127.0.0.1:3478?transport=udp'],
                'username':username,'credential':credential}]})
        else:
            route.fulfill(status=503,json={})
        return
    if url.hostname == 'ash-tra.com' and url.path == '/api/session':
        assert route.request.post_data_json == {'action':'resume','area':'campus'}
        cookie_calls.append(True)
        route.fulfill(json={'access_token':access_token('staff',len(cookie_calls)), 'expires_in':3600})
        return
    if url.hostname == 'ash-tra.com':
        src = Path(url.path.strip('/'))
        if src.is_dir():
            src = src / 'index.html'
        route.fulfill(path=src, content_type=mimetypes.guess_type(str(src))[0],
                      headers={'Content-Security-Policy': csp, 'Permissions-Policy': policy})
        return
    assert url.hostname == 'girhytnjqizlklfpynkk.supabase.co'
    if url.path.startswith('/storage/v1/object/') and '/school-materials/' in url.path:
        assert route.request.headers.get('authorization', '').startswith('Bearer fixture.')
        if route.request.method == 'POST':
            route.fulfill(status=200, json={'Key': url.path}, headers=cors)
        else:
            route.fulfill(body=b'%PDF-1.4 synthetic classroom material', content_type='application/pdf', headers=cors)
        return
    if route.request.method == 'OPTIONS':
        route.fulfill(status=204, headers=cors)
        return
    rpc = url.path.split('/')[-1]
    payload = route.request.post_data_json
    bearer = route.request.headers.get('authorization')
    teacher = bearer == 'Bearer '+access_token('staff',len(cookie_calls))
    learner = bearer == 'Bearer '+access_token('learner',len(memory_calls))
    role = 'staff' if teacher else 'learner' if learner else 'guest'
    if rpc == 'token':
        assert signed_in
        if url.query == 'grant_type=refresh_token':
            assert payload == {'refresh_token':'memory-fixture'}
            memory_calls.append(True)
        else:
            assert payload['email']=='learner@example.invalid'
        data = {'access_token':access_token('learner',len(memory_calls)),'expires_in':3600,'refresh_token':'memory-fixture'}
    elif rpc == 'ashtra_campus':
        assert teacher or learner
        data = {'role':role, 'people': []}
    elif rpc == 'ashtra_campus_profile':
        assert learner and payload['p_action']=='read'
        data = {}
    elif rpc == 'ashtra_material':
        assert teacher or learner
        assert payload['p_input']['lesson'] == lesson
        if payload['p_action'] == 'list':
            data = material_entries
        elif payload['p_action'] == 'prepare':
            assert teacher
            data = dict(id='60000000-0011-4000-8000-000000000015',
                        file='70000000-0011-4000-8000-000000000015.pdf')
        elif payload['p_action'] == 'publish':
            assert teacher and payload['p_input']['id'] == '60000000-0011-4000-8000-000000000015'
            material_entries.append(dict(id='60000000-0011-4000-8000-000000000015', title='Shared notes',
                                         file='70000000-0011-4000-8000-000000000015.pdf', published=now.isoformat()))
            data = {'published': True}
        else:
            raise AssertionError(payload)
    elif os.environ.get('ASHTRA_TEST_ROOM_PG') == '1':
        body = json.dumps(dict(role=role, rpc=rpc, payload=payload)).encode()
        try:
            data = json.load(request.urlopen('http://127.0.0.1:8142/', body, timeout=3))
        except error.HTTPError as exc:
            route.fulfill(status=exc.code, json={}, headers=cors)
            return
    elif rpc == 'ashtra_school_desk':
        assert teacher or learner
        desk_actions.append((role, payload.get('p_action')))
        if payload.get('p_action') == 'report':
            assert teacher and closed and payload['p_input']['id'] == lesson
            assert payload['p_input']['outcome'] == 'completed'
            reported = True
            data = {'saved': True}
        else:
            data = dict(role=role, now=(now+timedelta(hours=2) if closed else now).isoformat(), packages=[], lessons=[
                dict(id=lesson, open=not closed, teaching=teacher, own=learner, test=True, status='confirmed',
                     reported=reported, outcome='completed' if reported else None,
                     start=now.isoformat(), end=end, teacher='Teacher 1', name='Student',
                     subject='ielts', revision=1)])
    else:
        assert rpc == 'ashtra_lesson_room'
        body = payload['p_input']
        assert body.get('lesson' if teacher or learner else 'guest') == (lesson if teacher or learner else guest)
        if closed:
            route.fulfill(status=403, json={}, headers=cors)
            return
        action = body['action']
        if action == 'start':
            peers[teacher] = dict(peer=body['peer'])
        assert body['peer'] == peers[teacher]['peer']
        if action == 'signal':
            peers[teacher].update(body)
        if action in ('leave', 'end'):
            del peers[teacher]
            if action == 'end':
                assert teacher
                closed = True
        other = peers.get(not teacher, {})
        data = dict(teacher=teacher, relayTicket='a'*64 if body['action']=='start' else None, remote=other.get('peer'), ends=end, closed=closed,
                    sdp=other.get('sdp') if other.get('to') == body['peer'] else None)
    route.fulfill(json=data, headers=cors)


with sync_playwright() as playwright:
    args=[
        '--allow-loopback-in-peer-connection', '--disable-features=WebRtcHideLocalIpsWithMdns',
        '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
        '--enable-usermedia-screen-capturing', '--auto-select-desktop-capture-source=Entire screen',
    ]
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'), args=args)
    errors = []

    def open_page(path,remember=False):
        p = browser.new_context(permissions=['camera', 'microphone']).new_page()
        p.on('pageerror', lambda e: errors.append(e.stack or str(e)))
        p.set_default_timeout(12000)
        p.route('**/*', api)
        # Force loopback-only ICE, even when the runner has external connectivity.
        if remember:
            p.add_init_script("localStorage.setItem('ashtra.remember.campus','1')")
        p.add_init_script("""const forceRelay = """ + ('true' if coturn_secret else 'false') + """;
          const originalTimeout = window.setTimeout.bind(window);
          window.setTimeout=(fn,delay,...args)=>{
            if(delay===1800000) window.renewLesson=fn;
            return originalTimeout(fn,delay,...args);
          };
          window.RTCPeerConnection=class extends RTCPeerConnection{
            constructor(config){ super({...config, ...(forceRelay ? {iceTransportPolicy:'relay'} : {})}); window.testPeer=this; }
        };""")
        p.goto('https://ash-tra.com/campus/'+path)
        return p

    staff = open_page('',remember=True)
    if room_entry == 'lesson':
        staff.get_by_text('View lesson', exact=True).click()
        staff.get_by_text('Enter ASH-TRA classroom', exact=True).click()
    elif room_entry == 'list':
        staff.get_by_role('button', name='Lessons').click()
        staff.get_by_text('Enter ASH-TRA classroom', exact=True).click()
    else:
        staff.get_by_text('Enter classroom now', exact=True).click()
    if signed_in:
        student = open_page('?lang=pt')
        student.fill('#email','learner@example.invalid')
        student.fill('#password','synthetic')
        student.click('#enter')
        if room_entry == 'lesson':
            student.get_by_text('Ver aula', exact=True).click()
            student.get_by_text('Entrar na sala ASH-TRA', exact=True).click()
        elif room_entry == 'list':
            student.get_by_role('button', name='Aulas').click()
            student.get_by_text('Entrar na sala ASH-TRA', exact=True).click()
        else:
            student.get_by_text('Entrar na sala agora',exact=True).click()
    else:
        student = open_page('room/?lang=pt#join='+guest)
        student.get_by_text('Abrir sala', exact=True).click()
        assert guest not in student.url
    for page, preview, join in [(staff, 'Check devices', 'Join lesson'),
                                (student, 'Testar dispositivos', 'Entrar na aula')]:
        page.get_by_text(preview, exact=True).click()
        page.get_by_text(join, exact=True).click()
        if page is student and not signed_in:
            assert page.locator('dialog').get_by_text('Lesson materials', exact=True).count() == 0
    for page in (staff, student):
        until(page, "document.querySelector('dialog video').videoWidth > 0")
        page.wait_for_selector('.sd-chat input,dialog form input')
        for width in (320, 390, 768, 1024, 1440, 1920, 2560, 3440):
            page.set_viewport_size(dict(width=width, height=900))
            assert page.evaluate("""() => {
              const d = document.querySelector('dialog');
              return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth;
            }"""), (page.url, width)
        page.set_viewport_size(dict(width=1024, height=900))

        until(page, """async () => {
          const stats = Array.from((await testPeer.getStats()).values());
          return ['audio','video'].every(kind=>stats.some(r=>r.type==='inbound-rtp' &&
            r.kind===kind && r.bytesReceived>0 && (kind==='audio' ? r.totalSamplesReceived>0 : r.framesDecoded>0)));
        }""")
        if signed_in or page is staff:
            page.locator('dialog .lr-tools').wait_for(state='visible')
            show_label = 'Show files' if page is staff else 'Mostrar arquivos'
            show_files = page.locator('dialog').get_by_text(show_label, exact=True)
            assert show_files.count() == 1, page.locator('dialog').inner_text()
            show_files.click()
            page.locator('dialog').get_by_text('Class worksheet · PDF', exact=True).wait_for()
            if page is staff:
                page.locator('dialog').get_by_label('Title', exact=True).fill('Shared notes')
                page.locator('dialog input[type=file]').set_input_files({
                    'name':'notes.pdf', 'mimeType':'application/pdf', 'buffer':b'%PDF-1.4 synthetic teacher notes',
                })
                page.locator('dialog').get_by_text('Share with student', exact=True).click()
                page.locator('dialog').get_by_text('Shared notes · PDF', exact=True).wait_for()
            else:
                page.locator('dialog').get_by_text('Shared notes · PDF', exact=True).wait_for()
            with page.expect_response(lambda response: '/storage/v1/object/authenticated/school-materials/' in response.url) as material:
                page.locator('dialog').get_by_text('Class worksheet · PDF', exact=True).click()
            assert material.value.ok
            for width in (320, 390, 768, 1024, 1440, 1920, 2560, 3440):
                page.set_viewport_size(dict(width=width, height=900))
                assert page.evaluate("""() => {
                  const d = document.querySelector('dialog');
                  return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth;
                }"""), (page.url, width)
            page.set_viewport_size(dict(width=1024, height=900))
    staff.get_by_text('Audio received · Video received',exact=False).wait_for(timeout=14000)
    student.get_by_text('Áudio recebido · Vídeo recebido',exact=False).wait_for(timeout=14000)
    staff.locator('dialog .lr-tools').get_by_text('Shared writing', exact=True).click()
    staff.locator('dialog .lr-tools').get_by_text('20 min', exact=True).click()
    until(staff, "(() => { const [m,s]=document.querySelector('dialog .lr-tools strong').textContent.split(':').map(Number); return m*60+s>1180; })()")
    until(student, "(() => { const [m,s]=document.querySelector('dialog .lr-tools strong').textContent.split(':').map(Number); return m*60+s>1180; })()")
    staff.locator('dialog .lr-tools').get_by_text('Reset', exact=True).click()
    until(student, "document.querySelector('dialog .lr-tools strong').textContent === ''")
    staff.evaluate('() => window.renewLesson()')
    assert len(cookie_calls)==2 and staff.locator('dialog[open]').count()==1
    if signed_in:
        student.evaluate('() => window.renewLesson()')
        assert len(memory_calls)==1 and student.locator('dialog[open]').count()==1
    staff.get_by_text('Mute', exact=True).click()
    staff.get_by_text('Camera off', exact=True).click()
    staff.get_by_text('Unmute', exact=True).click()
    staff.get_by_text('Camera on', exact=True).click()
    student.fill('dialog form input', '<b>test</b>')
    student.press('dialog form input', 'Enter')
    staff.get_by_text('Partner · <b>test</b>', exact=True).wait_for()
    staff.get_by_label('Practice').select_option(index=1)
    student.wait_for_selector('dialog textarea')
    student.fill('dialog textarea', 'A shared paragraph')
    until(staff, "document.querySelector('dialog textarea').value === 'A shared paragraph'")
    staff.get_by_text('Whiteboard', exact=True).click()
    box = staff.locator('dialog canvas')
    box.scroll_into_view_if_needed()
    pos = box.bounding_box()
    staff.mouse.move(pos['x'] + 10, pos['y'] + 10)
    staff.mouse.down()
    staff.mouse.move(pos['x'] + 40, pos['y'] + 40)
    staff.mouse.up()
    until(student, """document.querySelector('canvas').getContext('2d')
        .getImageData(0,0,180,180).data.some(x => x !== 0)""")
    staff.get_by_text('Share screen', exact=True).click()
    staff.get_by_text('Stop sharing', exact=True).click()
    if not coturn_secret:
        student.get_by_text('Reconectar', exact=True).click()
        student.wait_for_selector('dialog form input')
        student.fill('dialog form input', 'Reconnected')
        student.press('dialog form input', 'Enter')
        staff.get_by_text('Partner · Reconnected', exact=True).wait_for()
    staff.on('dialog', lambda d: d.accept())
    staff.get_by_text('End for everyone', exact=True).click()
    staff.get_by_text('Room closed. Leave to record attendance and feedback.', exact=False).wait_for()
    staff.get_by_text('Leave', exact=True).click()
    staff.wait_for_selector('dialog', state='detached')
    until(student, "!document.querySelector('dialog video+video').srcObject")
    assessment = staff.get_by_text('Private assessment', exact=True)
    assert assessment.count() == 1, staff.locator('#school-workspace').inner_text()
    if not assessment.evaluate('(el) => el.closest("details").open'):
        assessment.click()
    attendance = staff.locator('#school-workspace select[name="outcome"]')
    assert attendance.count() == 1, staff.locator('#school-workspace').inner_text()
    attendance.select_option('completed')
    staff.locator('#school-workspace textarea[name="assessment"]').fill('Synthetic attendance test.')
    staff.get_by_text('Save privately', exact=True).click()
    until(staff, "['Assessment saved', 'We couldn’t complete that action. Refresh to check the current record, or contact the school.'].includes(document.querySelector('#school-workspace .sd-status').textContent)")
    assert reported, (staff.locator('#school-workspace .sd-status').inner_text(), desk_actions)
    assert not errors, errors
    material_result = ('teacher upload and learner list/download' if signed_in
                       else 'teacher upload/download and no material access for the guest')
    print('Synthetic', room_entry, 'entry for teacher and', 'learner' if signed_in else 'guest',
          'audio/video, device controls,', material_result,
          'synchronized timer, chat, writing, board, sharing, post-lesson attendance and responsive layouts passed' +
          (' through local coturn' if coturn_secret else ', including reconnect'))
    browser.close()
