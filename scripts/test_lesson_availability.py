"""Synthetic browser smoke test for the public bilingual live-slot pages."""
from __future__ import annotations

import json
import os
import re
import shutil
import socket
import subprocess
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WIDTHS = [320, 390, 768, 1024, 1440, 1920, 2560, 3440]


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def main() -> None:
    port = free_port()
    base = f"http://127.0.0.1:{port}"
    server = subprocess.Popen(
        ["node", "scripts/preview.mjs", "--port", str(port)],
        cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True,
    )
    try:
        for _ in range(80):
            try:
                import urllib.request
                urllib.request.urlopen(base + "/availability/", timeout=0.3).close()
                break
            except Exception:
                if server.poll() is not None:
                    raise RuntimeError(server.stderr.read())
                time.sleep(0.1)
        else:
            raise RuntimeError("Website preview did not start")

        start = (datetime.now(timezone.utc) + timedelta(days=4)).replace(
            hour=10, minute=0, second=0, microsecond=0,
        )
        while start.weekday() > 4:
            start += timedelta(days=1)
        second = start + timedelta(hours=1)
        starts = [start.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
                  second.isoformat(timespec="milliseconds").replace("+00:00", "Z")]
        programmes = ["ielts-preparation", "academic-english", "professional-english", "english-conversation"]
        rows = [
            {
                "teacher_id": "11111111-1111-4111-8111-111111111111",
                "teacher_name": "Ashlyn", "teacher_slug": "ashlyn", "school": "english",
                "programme_key": programme, "price_currency": "USD", "price_cents": 2500,
                "teacher_timezone": "America/Sao_Paulo", "starts_at": slot,
                "ends_at": (datetime.fromisoformat(slot.replace("Z", "+00:00")) + timedelta(hours=1)).isoformat(),
            }
            for slot in starts for programme in programmes
        ]

        with sync_playwright() as playwright:
            browser_path = os.environ.get("CHROMIUM_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
            browser = playwright.chromium.launch(
                executable_path=browser_path,
                headless=True,
                args=["--no-sandbox"],
            )
            page = browser.new_page(viewport={"width": 1440, "height": 1000})
            browser_errors = []
            expected_checkout_503 = {"pending": False, "observed": 0}
            page.on("pageerror", lambda error: browser_errors.append(str(error)))

            def capture_console(message):
                if message.type != "error":
                    return
                if expected_checkout_503["pending"] and "503" in message.text:
                    expected_checkout_503["pending"] = False
                    expected_checkout_503["observed"] += 1
                    return
                browser_errors.append("console: " + message.text)

            page.on("console", capture_console)

            header_text = (ROOT / "_headers").read_text(encoding="utf-8")
            public_policy = re.search(
                r"(?m)^\s+Content-Security-Policy:\s*(.+)$", header_text,
            )
            assert public_policy, "Default public CSP is missing"
            public_csp = public_policy.group(1).strip()

            def add_public_csp(route):
                response = route.fetch()
                headers = response.headers
                headers["content-security-policy"] = public_csp
                route.fulfill(response=response, headers=headers)

            page.route(
                re.compile(re.escape(base) + r"/(?:pt-br/)?(?:availability|calendar|schedules|book|(?:english|portuguese)/contact)/"),
                add_public_csp,
            )

            verified = True

            def availability(route):
                request = route.request
                query = parse_qs(urlsplit(request.url).query)
                assert request.method == "GET" and query["action"] == ["availability"]
                assert query["days"] == ["28"]
                headers = {"Access-Control-Allow-Origin": base, "Cache-Control": "no-store"}
                output = rows if query.get("school") == ["english"] else []
                route.fulfill(status=200, headers=headers, json={"slots": output, "calendar_checked": verified})

            page.route("**/functions/v1/google-calendar?*", availability)
            configured = False
            page.route("**/functions/v1/lesson-checkout?availability=1", lambda route:
                route.fulfill(json={"enabled":configured},headers={"Access-Control-Allow-Origin":base}))
            for prefix in ('/', '/pt-br/'):
                page.goto(base + prefix + "english/ielts/", wait_until="networkidle")
                assert page.locator('.at-head a[href*="book/?school=english&programme=ielts-preparation"]').count() >= 1
                page.locator('main .actions .invitation').first.click()
                page.locator(".lesson-slot").first.wait_for()
                assert page.locator("[data-lesson-programme]").input_value() == "ielts-preparation"
                page.locator("[data-lesson-zone]").select_option("Pacific/Kiritimati")
                page.locator('main .finish a.destination').first.click()
                page.locator(".lesson-slot").first.wait_for()
                assert urlsplit(page.url).path == prefix + 'availability/'
                assert page.locator("[data-lesson-zone]").input_value() == "Pacific/Kiritimati"
                assert page.locator("[data-lesson-programme]").input_value() == "ielts-preparation"
                page.goto(base + prefix + 'portuguese/celpe-bras/', wait_until="networkidle")
                destination = page.locator('.at-head a[href*="book/?school=portuguese&programme=celpe"]').first
                page.goto(base + destination.get_attribute('href'), wait_until="networkidle")
                assert page.locator('.lesson-slot').count() == 0
                ask = page.locator('[data-lesson-results] a.destination')
                assert ask.is_visible() and prefix + "portuguese/contact/" in ask.get_attribute("href")
                assert 'programme=celpe' in ask.get_attribute('href')
            page.goto(base + '/book/?school=english&programme=unlisted', wait_until="networkidle")
            assert page.locator('.lesson-slot').count() == 0
            assert page.locator('[data-lesson-results] a.destination').is_visible()
            page.goto(base + "/availability/", wait_until="networkidle")
            page.locator("[data-lesson-results] .lesson-slot").first.wait_for()
            assert page.locator("[data-lesson-results] .lesson-slot").count() == 2
            assert page.locator("[data-lesson-programme] option").count() == 5
            page.get_by_role("button", name="Day", exact=True).click()
            assert page.locator(".week-grid .lesson-day").count() == 1
            assert page.locator(".time-summary [role=status]").inner_text() == "2 times shown"
            assert page.locator(".time-measure").evaluate("el => el.value === el.max")
            page.get_by_role("button", name="Today", exact=True).click()
            assert page.locator(".time-summary [role=status]").inner_text() == "0 times shown"
            page.locator(".time-summary button").click()
            assert page.locator(".lesson-slot").first.evaluate("el => el === document.activeElement")
            assert not page.locator(".time-summary button").is_visible()
            page.get_by_role("button", name="Week", exact=True).click()
            assert page.locator(".week-grid .lesson-slot").count() == 2
            page.locator("[data-lesson-zone]").select_option("Pacific/Kiritimati")
            assert "00:" in page.locator("[data-lesson-results] .lesson-slot strong").first.inner_text()
            page.screenshot(path="/tmp/ashtra-availability-1440.png", full_page=True)

            page.locator("[data-lesson-school]").select_option("portuguese")
            page.get_by_text("No Portuguese teacher", exact=False).wait_for()
            page.locator("[data-lesson-school]").select_option("english")
            page.locator("[data-lesson-results] .lesson-slot").first.click()
            assert page.url.startswith(base + "/book/?school=english")
            page.locator("[data-lesson-selected] .lesson-selected-card").wait_for()
            page.wait_for_load_state("networkidle")
            assert page.locator('[data-lesson-selected] a[href^="mailto:"]').is_visible()
            assert page.locator("[data-lesson-selected] .planner").count()==0
            preferred = page.locator('[data-lesson-selected] a[href^="/campus/?view=credits"]').get_attribute('href')
            assert 'programme=ielts-preparation' in preferred and 'teacher=11111111-1111-4111-8111-111111111111' in preferred
            register = page.locator('[data-lesson-selected] a[href^="/portal/register/?"]').get_attribute('href')
            assert 'start=' in preferred and urlsplit(register).query == urlsplit(preferred).query
            for width in WIDTHS:
                page.set_viewport_size({"width": width, "height": 1000})
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
            booking_url = page.url
            request_link = page.get_by_role('link', name="Request this time")
            assert request_link.is_visible()
            assert 'teacher=ashlyn' in request_link.get_attribute("href")
            assert 'lesson-start=' not in request_link.get_attribute("href")
            lang = page.locator('[data-reading-switch]').first.get_attribute('href')
            assert '/pt-br/book/' in lang and 'zone=Pacific%2FKiritimati' in lang and 'start=' in lang
            configured = True
            page.reload(wait_until="networkidle")
            assert page.locator('[data-lesson-selected] .planner').count() == 0
            page.goto(booking_url + '&checkout=test', wait_until="networkidle")
            contact = page.locator("[data-lesson-selected] .planner")
            assert "intent=lesson" in contact.get_attribute("href")
            assert "teacher=ashlyn" in contact.get_attribute("href")
            assert "programme=ielts-preparation" in contact.get_attribute("href")
            assert "teacher-id=11111111-1111-4111-8111-111111111111" in contact.get_attribute("href")
            assert "lesson-start=" in contact.get_attribute("href")
            assert "checkout=test" in contact.get_attribute("href")
            request_href = contact.get_attribute("href")
            def turnstile(route):
                route.fulfill(content_type="application/javascript", body='window.turnstile={render:(el,c)=>{window.opts=c;c.callback("synthetic-test-token");return 1},reset:()=>setTimeout(()=>opts.callback("synthetic-test-token"),0)}')

            page.route("**/challenges.cloudflare.com/**", turnstile)
            page.goto(base + request_href, wait_until="domcontentloaded")
            assert page.locator("#test-checkout-note").is_visible()
            assert "synthetic details" in page.locator("#test-checkout-note").inner_text()
            assert page.locator('#study-request input[name="day"]').input_value() == start.strftime("%Y-%m-%d")
            assert page.locator('#study-request input[name="hour"]').input_value() == "07:00"

            received = {"intake": [], "checkout": []}

            def intake(route):
                if route.request.method == "OPTIONS":
                    route.fulfill(status=204, headers={"Access-Control-Allow-Origin": base, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS"}, body="")
                    return
                received["intake"].append(route.request.post_data_json)
                route.fulfill(status=202, headers={"Access-Control-Allow-Origin": base}, json={"ok": True, "checkout_handle": "8b67c972-28da-4b2c-9189-8d0c52bfdf56", "hold_expires_at": "2027-01-01T00:00:00.000Z"})

            def checkout(route):
                if route.request.method == "OPTIONS":
                    route.fulfill(status=204, headers={"Access-Control-Allow-Origin": base, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS"}, body="")
                    return
                payload = route.request.post_data_json
                received["checkout"].append(payload)
                if payload.get("action") == "status":
                    route.fulfill(status=200, headers={"Access-Control-Allow-Origin": base}, json={"ok": True, "status": "confirmed"})
                    return
                if sum(item.get("action") == "checkout" for item in received["checkout"]) == 1:
                    expected_checkout_503["pending"] = True
                    route.fulfill(status=503, headers={"Access-Control-Allow-Origin": base}, json={"ok": False})
                    return
                route.fulfill(status=200, headers={"Access-Control-Allow-Origin": base}, json={"ok": True, "url": "https://checkout.stripe.com/c/pay/cs_test_e2e", "session_id": "cs_test_e2e"})

            page.route("**/functions/v1/intake", intake)
            page.route("**/functions/v1/lesson-checkout", checkout)
            page.route("https://checkout.stripe.com/**", lambda route: route.fulfill(status=200, content_type="text/html", body="<title>Synthetic Checkout</title>"))
            page.fill('[name="goal"]', "IELTS speaking practice")
            page.locator("#study-request .form-next").click()
            page.locator("#study-request .form-next").click()
            page.fill('[name="full"]', "Synthetic Student")
            page.fill('[name="email"]', "student@example.invalid")
            page.locator("label.check").first.click()
            page.locator('#study-request [type="submit"]').click()
            page.locator("#confirm-request").wait_for()
            page.locator("#confirm-request").click()
            failure = page.locator('#request-result[data-status="error"]')
            failure.wait_for()
            page.wait_for_timeout(50)
            assert "Checkout did not open" in failure.inner_text()
            page.locator('#study-request [type="submit"]').click()
            page.locator("#confirm-request").wait_for()
            page.locator("#confirm-request").click()
            page.wait_for_url("https://checkout.stripe.com/**")
            request_payload = received["intake"][0]
            assert request_payload["source"] == "lesson"
            assert request_payload["fields"]["teacher-id"] == "11111111-1111-4111-8111-111111111111"
            assert request_payload["fields"]["programme-key"] == "ielts-preparation"
            assert request_payload["fields"]["lesson-start"] == starts[0]
            assert request_payload["fields"]["preferred-start"].endswith(" | tz=Pacific/Kiritimati")
            assert received["checkout"][0]["action"] == "checkout"
            assert received["checkout"][0]["checkout_handle"] == "8b67c972-28da-4b2c-9189-8d0c52bfdf56"
            assert received["checkout"][1]["checkout_handle"] == received["checkout"][0]["checkout_handle"]
            assert received["intake"][1]["submission_id"] == received["intake"][0]["submission_id"]
            page.goto(base + "/book/?payment=returned&session_id=cs_test_e2e", wait_until="networkidle")
            page.locator('[data-lesson-status][data-state="success"]').wait_for()
            assert page.locator("[data-lesson-status]").inner_text() == "Test payment confirmed. This is not a real lesson booking, and no real money was charged."

            # Even when test checkout is configured, unchecked preferences may only
            # create an ordinary protected enquiry. No order, hold or payment.
            verified = False
            page.goto(booking_url + '&checkout=test', wait_until="networkidle")
            assert page.locator('[data-lesson-status]').get_attribute("data-state") == "warning"
            assert page.locator('[data-lesson-selected] .planner').count() == 0
            page.get_by_role("link", name="Request this time").click()
            page.locator('#study-request').wait_for()
            page.fill('[name="goal"]', "IELTS speaking practice")
            page.locator("#study-request .form-next").click()
            assert page.input_value('[name="day"]') == start.strftime('%Y-%m-%d')
            assert page.input_value('[name="hour"]') == '07:00'
            page.locator("#study-request .form-next").click()
            page.fill('[name="full"]', "Synthetic Student")
            page.fill('[name="email"]', "student@example.invalid")
            page.locator("label.check").first.click()
            page.locator('#study-request [type="submit"]').click()
            page.locator("#confirm-request").click()
            page.locator(".intake-receipt").wait_for()
            enquiry = received["intake"][-1]
            assert enquiry["source"] == "contact" and enquiry["fields"]["topic"] == "lesson"
            assert "ielts-preparation" in enquiry["fields"]["programme"]
            assert "Ashlyn" in enquiry["fields"]["message"]
            assert enquiry["fields"]["preferred-start"].endswith(" | tz=Pacific/Kiritimati")
            assert [entry["action"] for entry in received["checkout"]] == ["checkout", "checkout", "status"]
            page.goto(base + "/pt-br/book/", wait_until="networkidle")
            assert 'preferência' in page.locator('[data-lesson-status]').inner_text()
            page.locator("[data-lesson-results] .lesson-slot").first.wait_for()
            assert "Preparação para o IELTS" in page.locator("[data-lesson-programme]").inner_text()
            assert page.locator("h1").inner_text() == "Agende uma aula particular"

            for path in ("/pricing/", "/pt-br/pricing/", "/availability/", "/book/", "/pt-br/availability/", "/pt-br/book/",
                         "/english/ielts/", "/pt-br/english/ielts/", "/packages/", "/pt-br/packages/",
                         "/book/?school=portuguese", "/pt-br/book/?school=portuguese"):
                page.goto(base + path, wait_until="networkidle")
                if 'school=portuguese' in path:
                    page.locator("[data-lesson-results] a.destination").wait_for()
                elif 'pricing/' in path:
                    assert page.locator('main a[href*="view=credits"]').is_visible()
                    assert page.locator('main a[href^="/portal/register/"]').is_visible()
                elif 'packages/' in path:
                    assert '/campus/' in page.locator('main .actions .destination').first.get_attribute('href')
                elif 'ielts/' not in path:
                    page.locator("[data-lesson-results] .lesson-slot").first.wait_for()
                for width in WIDTHS:
                    page.set_viewport_size({"width": width, "height": 1000})
                    page.wait_for_timeout(50)
                    dimensions = page.evaluate("""() => ({
                      viewport: document.documentElement.clientWidth,
                      page: document.documentElement.scrollWidth,
                      main: document.querySelector('main').scrollWidth,
                      mainClient: document.querySelector('main').clientWidth
                    })""")
                    assert dimensions["page"] <= dimensions["viewport"] + 1, f"{path} overflows at {width}px: {dimensions}"
                    assert dimensions["main"] <= dimensions["mainClient"] + 1, f"{path} main overflows at {width}px: {dimensions}"
                    if path == "/pt-br/availability/" and width == 320:
                        page.screenshot(path="/tmp/ashtra-availability-320.png", full_page=True)
            for prefix in ("/","/pt-br/"):
                for slug, count in (("calendar",7),("schedules",4)):
                    page.goto(base + prefix + slug + "/", wait_until="networkidle")
                    page.locator(".lesson-slot").first.wait_for()
                    assert page.locator(".lesson-day").count() == count
                    jump = page.locator(".week-nav input[type=date]")
                    jump.fill(jump.get_attribute("max"))
                    jump.dispatch_event("change")
                    assert page.locator(".lesson-day").count() == 1
                    assert page.locator(".lesson-slot").count() == 0
            assert expected_checkout_503["observed"] == 1, "Expected the mocked checkout 503"
            assert not browser_errors, "Browser errors: " + "; ".join(browser_errors)
            browser.close()
        print("Lesson availability browser smoke passed: timezone changes, selected lesson, no Portuguese fixtures, bilingual routes and 8 viewport widths.")
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


if __name__ == "__main__":
    main()
