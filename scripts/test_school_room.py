"""Campus teacher and no-login guest on two browser contexts with synthetic media.
No real credentials, providers, external signalling or TURN usage. The optional
loopback adapter substitutes a disposable PostgreSQL fixture for the RPC doubles.
"""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib import request, error
from urllib.parse import urlsplit
import json
import mimetypes
import os
import time

from playwright.sync_api import sync_playwright

guest = '20000000-0000-4000-8000-000000000001'
lesson = '50000000-0011-4000-8000-000000000014'
peers = {}
closed = False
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
    raise AssertionError((expression, page.locator('dialog').inner_text(), errors))


def api(route):
    global closed
    url = urlsplit(route.request.url)
    if url.hostname == 'ash-tra.com':
        src = Path(url.path.strip('/'))
        if src.is_dir():
            src = src / 'index.html'
        route.fulfill(path=src, content_type=mimetypes.guess_type(str(src))[0],
                      headers={'Content-Security-Policy': csp, 'Permissions-Policy': policy})
        return
    assert url.hostname == 'girhytnjqizlklfpynkk.supabase.co'
    if route.request.method == 'OPTIONS':
        route.fulfill(status=204, headers=cors)
        return
    rpc = url.path.split('/')[-1]
    payload = route.request.post_data_json
    teacher = route.request.headers.get('authorization') == 'Bearer synthetic'
    role = 'staff' if teacher else 'guest'
    if rpc == 'token':
        data = {'access_token': 'synthetic', 'expires_in': 3600}
    elif rpc == 'ashtra_campus':
        assert teacher
        data = {'role': 'staff', 'people': []}
    elif os.environ.get('ASHTRA_TEST_ROOM_PG') == '1':
        body = json.dumps(dict(role=role, rpc=rpc, payload=payload)).encode()
        try:
            data = json.load(request.urlopen('http://127.0.0.1:8142/', body, timeout=3))
        except error.HTTPError as exc:
            route.fulfill(status=exc.code, json={}, headers=cors)
            return
    elif rpc == 'ashtra_school_desk':
        assert teacher
        data = dict(role=role, now=now.isoformat(), packages=[], lessons=[
            dict(id=lesson, open=True, teaching=True, test=True, status='confirmed',
                 start=now.isoformat(), end=end, teacher='Teacher 1', name='Student',
                 subject='ielts', revision=1)])
    else:
        assert rpc == 'ashtra_lesson_room'
        body = payload['p_input']
        assert body.get('lesson' if teacher else 'guest') == (lesson if teacher else guest)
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
        data = dict(teacher=teacher, remote=other.get('peer'), ends=end, closed=closed,
                    sdp=other.get('sdp') if other.get('to') == body['peer'] else None)
    route.fulfill(json=data, headers=cors)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'), args=[
        '--allow-loopback-in-peer-connection', '--disable-features=WebRtcHideLocalIpsWithMdns',
        '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
        '--enable-usermedia-screen-capturing', '--auto-select-desktop-capture-source=Entire screen',
    ])
    errors = []

    def open_page(path):
        p = browser.new_context(permissions=['camera', 'microphone']).new_page()
        p.on('pageerror', lambda e: errors.append(e.stack or str(e)))
        p.set_default_timeout(12000)
        p.route('**/*', api)
        # Force loopback-only ICE, even when the runner has external connectivity.
        p.add_init_script("""window.RTCPeerConnection=class extends RTCPeerConnection{
            constructor(){ super({iceServers:[]}) }
        };""")
        p.goto('https://ash-tra.com/campus/'+path)
        return p

    staff = open_page('')
    staff.fill('#email', 'staff@example.invalid')
    staff.fill('#password', 'synthetic')
    staff.click('#enter')
    staff.get_by_text('Enter classroom', exact=True).click()
    student = open_page('room/?lang=pt#join='+guest)
    student.get_by_text('Abrir sala', exact=True).click()
    assert guest not in student.url
    for page, preview, join in [(staff, 'Check devices', 'Join lesson'),
                                (student, 'Testar dispositivos', 'Entrar na aula')]:
        page.get_by_text(preview, exact=True).click()
        page.get_by_text(join, exact=True).click()
    for page in (student, staff):
        until(page, "document.querySelector('dialog video').videoWidth > 0")
        page.wait_for_selector('.sd-chat input,dialog form input')
        for width in (320, 390, 768, 1024, 1440, 1920, 2560, 3440):
            page.set_viewport_size(dict(width=width, height=900))
            assert page.evaluate("""() => {
              const d = document.querySelector('dialog');
              return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth;
            }"""), (page.url, width)
        page.set_viewport_size(dict(width=1024, height=900))

    staff.get_by_text('Mute', exact=True).click()
    staff.get_by_text('Camera off', exact=True).click()
    staff.get_by_text('Unmute', exact=True).click()
    staff.get_by_text('Camera on', exact=True).click()
    student.fill('dialog form input', '<b>test</b>')
    student.press('dialog form input', 'Enter')
    staff.get_by_text('Partner · <b>test</b>', exact=True).wait_for()
    staff.get_by_text('Shared writing', exact=True).click()
    staff.locator('dialog select').select_option(index=1)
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
    student.get_by_text('Reconectar', exact=True).click()
    student.wait_for_selector('dialog form input')
    student.fill('dialog form input', 'Reconnected')
    student.press('dialog form input', 'Enter')
    staff.get_by_text('Partner · Reconnected', exact=True).wait_for()
    staff.on('dialog', lambda d: d.accept())
    staff.get_by_text('End for everyone', exact=True).click()
    staff.wait_for_selector('dialog', state='detached')
    until(student, "!document.querySelector('dialog video+video').srcObject")
    assert not errors, errors
    print('Teacher and guest video, controls, chat, writing, board, sharing, reconnect and end passed at eight widths')
    browser.close()
