"""Offline bilingual signup, retry, records and policy UI. All provider calls are intercepted."""
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import json
import mimetypes
import os

from playwright.sync_api import expect, sync_playwright

origin = 'https://ash-tra.com'
output = Path(os.getenv('CHECK_OUTPUT', '.'))
policy = (output/'_headers').read_text().split('Content-Security-Policy: ', 1)[1].splitlines()[0]
calls, errors = [], []


def intercept(route):
    req = route.request
    url = urlsplit(req.url)
    if url.hostname == 'ash-tra.com':
        if url.path == '/api/clarity-config':
            return route.fulfill(json={'enabled': False})
        file = output/url.path.lstrip('/')
        if file.is_dir():
            file /= 'index.html'
        if not file.is_file() or req.method != 'GET':
            return route.fulfill(status=404)
        headers = {'Content-Security-Policy': policy} if file.suffix == '.html' else {}
        return route.fulfill(path=file, content_type=mimetypes.guess_type(str(file))[0], headers=headers)
    if url.hostname != 'girhytnjqizlklfpynkk.supabase.co' or url.path != '/auth/v1/otp':
        return route.abort()
    cors = {'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type,apikey',
            'Access-Control-Allow-Methods': 'POST,OPTIONS'}
    if req.method == 'OPTIONS':
        return route.fulfill(status=204, headers=cors)
    calls.append((parse_qs(url.query), req.post_data_json))
    route.fulfill(json={}, headers=cors, status=429 if len(calls) > 1 else 200)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
    for lang, prefix in [('en', '/'), ('pt-BR', '/pt-br/')]:
        calls.clear()
        page = browser.new_page(viewport={'width': 390, 'height': 850}, reduced_motion='reduce')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', intercept)
        page.add_init_script('window.print = () => { window.printCalled = true }')
        page.goto(origin + prefix + 'get-started/?school=english')
        forms = page.locator('form[data-enrol]')
        expect(forms).to_have_count(2)
        expect(forms.first.locator('button')).to_be_enabled()
        expect(page.locator('[data-enrol-fallback]:visible')).to_have_count(0)
        expect(forms.last.locator('[value=english]')).to_be_checked()
        forms.first.locator('[value=portuguese]').check()
        expect(forms.last.locator('[value=portuguese]')).to_be_checked()
        forms.first.locator('[name=email]').fill('learner@example.invalid')
        expect(forms.last.locator('[name=email]')).to_have_value('learner@example.invalid')
        forms.last.locator('button').click()
        assert not calls
        forms.last.locator('[name=terms]').check()
        expect(forms.first.locator('[name=terms]')).to_be_checked()
        forms.last.locator('button').click()
        expect(forms.first.locator('[role=status]')).to_contain_text('spam')
        assert len(calls) == 1
        query, body = calls[0]
        assert query['redirect_to'] == [origin + '/campus/']
        assert body['data']['locale'] == lang and body['create_user']
        assert body['code_challenge_method'] == 's256' and 'password' not in body
        attempt = page.evaluate("localStorage.getItem('ashtra.setup.campus')")
        assert json.loads(attempt)['school'] == 'portuguese'
        assert 'learner@' not in attempt and 'learner' not in page.url
        forms.first.locator('button').click()
        expect(forms.last.locator('[role=status]')).to_contain_text('Aguarde' if prefix != '/' else 'Please wait')
        assert len(calls) == 2 and page.evaluate("localStorage.getItem('ashtra.setup.campus')") == attempt
        page.goto(origin + prefix + 'documents/')
        field = page.locator('[data-ed-filter]').first
        field.fill('zZzz0000')
        result = field.locator('xpath=ancestor::div[contains(@class,"ed-box")][1]')
        expect(result.locator('li:visible')).to_have_count(0)
        expect(result.locator('[role=status]')).to_be_visible()
        for en, pt, route in [('receipt','recibo','proof-of-payment'),
                              ('attendance','frequência','request-certificate'),
                              ('enrollment','matricula','proof-of-enrolment')]:
            field.fill(en if lang == 'en' else pt)
            expect(result.locator('li:visible')).to_have_count(1)
            assert result.locator('li:visible a').first.get_attribute('href').endswith('/'+route+'/')
        field.fill('')
        expect(result.locator('li').first).to_be_visible()
        page.goto(origin + prefix + 'legal/privacy/')
        page.locator('.ed-print').first.click()
        assert page.evaluate('window.printCalled')
        page.close()
        print(lang, 'passed')
    browser.close()
assert not errors, errors
