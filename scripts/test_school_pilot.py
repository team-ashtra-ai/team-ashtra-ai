"""Two-browser rehearsal for the isolated localhost school pilot."""
from playwright.sync_api import sync_playwright
from urllib import request, error
import json
import os
import time

BASE = 'http://127.0.0.1:8391'


def remote_frame(page, timeout=15):
    deadline = time.monotonic() + timeout
    size = [0, 0]
    while time.monotonic() < deadline:
        size = page.locator('#peer').evaluate('(video) => [video.videoWidth, video.videoHeight]')
        if size[0] > 0:
            return size
        time.sleep(.25)
    raise AssertionError(f'No remote video frame arrived: {size}')


def wait_for_text(page, selector, expected, timeout=8):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if page.locator(selector).inner_text() == expected:
            return
        time.sleep(.2)
    raise AssertionError(f'{selector} did not show {expected!r}')


def assert_rejected(payload):
    req = request.Request(
        BASE + '/api',
        data=json.dumps(payload).encode(),
        headers={'Origin': BASE, 'Content-Type': 'application/json'},
        method='POST',
    )
    try:
        response = request.urlopen(req)
    except error.HTTPError as result:
        assert result.code == 409, result.code
        return
    raise AssertionError(f'Invalid classroom access returned {response.status}')


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('CHROMIUM_BIN'),
        args=[
            '--no-sandbox',
            # Two synthetic peers share one isolated loopback network.
            '--allow-loopback-in-peer-connection',
            '--disable-features=WebRtcHideLocalIpsWithMdns',
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
            '--enable-usermedia-screen-capturing',
            '--auto-select-desktop-capture-source=Entire screen',
        ],
    )
    student_context = browser.new_context(
        viewport={'width': 390, 'height': 900}, permissions=['camera', 'microphone']
    )
    teacher_context = browser.new_context(
        viewport={'width': 1024, 'height': 900}, permissions=['camera', 'microphone']
    )

    def allow_localhost(route):
        if route.request.url.startswith(BASE + '/'):
            route.continue_()
        else:
            route.abort()

    student_context.route('**/*', allow_localhost)
    teacher_context.route('**/*', allow_localhost)
    student = student_context.new_page()
    teacher = teacher_context.new_page()
    try:
        student.goto(BASE + '/', wait_until='networkidle')
        student.click('button[data-op="hold"][data-id="1"]')
        student.wait_for_selector('button[data-op="paid"]')
        student.click('button[data-op="paid"]')
        student.wait_for_selector('button[data-op="student"]')
        lesson = student.locator('button[data-op="student"]').first.get_attribute('data-id')

        teacher.goto(BASE + '/', wait_until='networkidle')
        teacher.click('button[data-op="tab"][data-id="teacher"]')
        teacher.wait_for_selector('a[href^="/teacher/#"]')
        teacher.click(f'button[data-op="jump"][data-id="{lesson}/10"]')

        with student.expect_popup() as student_popup:
            student.click(f'button[data-op="student"][data-id="{lesson}"]')
        student_room = student_popup.value
        with teacher.expect_popup() as teacher_popup:
            teacher.click(f'a[href="/teacher/#ashlyn/{lesson}"]')
        teacher_room = teacher_popup.value
        student_room.wait_for_load_state('domcontentloaded')
        teacher_room.wait_for_load_state('domcontentloaded')
        student_room.wait_for_selector('#start')
        teacher_room.wait_for_selector('#start')

        student_room.click('#start')
        teacher_room.click('#start')
        remote_frame(student_room)
        remote_frame(teacher_room)

        screen_sharing = teacher_room.evaluate(
            'Boolean(navigator.mediaDevices?.getDisplayMedia)'
        )
        if screen_sharing:
            teacher_room.click('#screen')
            deadline = time.monotonic() + 8
            shared_frame = [0, 0]
            while time.monotonic() < deadline:
                shared_frame = student_room.locator('#peer').evaluate(
                    '(video) => [video.videoWidth, video.videoHeight]'
                )
                if shared_frame != [640, 480] and shared_frame[0] > 0:
                    break
                time.sleep(.25)
            assert shared_frame != [640, 480] and shared_frame[0] > 0, shared_frame

        student_room.reload(wait_until='domcontentloaded')
        student_room.wait_for_selector('#start')
        student_room.click('#start')
        remote_frame(student_room)
        remote_frame(teacher_room)

        student_room.fill('#message', 'Synthetic reconnect chat')
        student_room.click('#send')
        deadline = time.monotonic() + 8
        while time.monotonic() < deadline:
            if 'Synthetic reconnect chat' in teacher_room.locator('#chat').inner_text():
                break
            time.sleep(.25)
        assert 'Synthetic reconnect chat' in teacher_room.locator('#chat').inner_text()

        student_room.click('#leave')
        wait_for_text(teacher_room, 'main', 'Classroom closed')
        assert_rejected({'op': 'join', 'token': 'invalid-test-token'})
        assert_rejected({'op': 'join', 'teacher': 'portuguese1', 'id': lesson})

        suffix = 'screen sharing, ' if screen_sharing else ''
        print(
            'Local pilot passed: synthetic checkout, two-browser audio/video, '
            + suffix
            + 'reconnect, chat, remote termination and access rejection.'
        )
    finally:
        browser.close()
