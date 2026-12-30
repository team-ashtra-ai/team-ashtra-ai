"""Synthetic browser checks for the bilingual, allowlist-gated school admin."""
from copy import deepcopy
from fnmatch import fnmatch
from pathlib import Path
from urllib.parse import urlsplit
import mimetypes
import os
import shutil

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
from private_qa import WIDTHS, capture
TEACHER_ID = "40000000-0000-4000-8000-000000000001"
EXCEPTION_ID = "50000000-0000-4000-8000-000000000001"
NEW_TEACHER_ID = "40000000-0000-4000-8000-000000000002"
INVITE_MESSAGE_ID = "60000000-0000-4000-8000-000000000001"

teacher = {
    "id": TEACHER_ID,
    "school": "english",
    "slug": "synthetic-teacher",
    "display_name": "Synthetic Teacher",
    "active": True,
    "rate_currency": "USD",
    "rate_cents": 2500,
    "programmes": ["english-conversation"],
    "weekly": [
        {"weekday": day, "opens": "07:00", "closes": "18:00"}
        for day in range(1, 6)
    ],
    "exceptions": [],
}
teachers = [deepcopy(teacher)]
calls = []
deny_admin = False
fail_next_activation = False
expected_activation_rejection = False


def copy_data(value):
    return deepcopy(value)


def check_no_overflow(page, width):
    metrics = page.evaluate("""() => ({
      viewport: window.innerWidth,
      root: document.documentElement.scrollWidth,
      body: document.body.scrollWidth
    })""")
    assert metrics["root"] <= metrics["viewport"] + 1, f"root overflow at {width}px: {metrics}"
    assert metrics["body"] <= metrics["viewport"] + 1, f"body overflow at {width}px: {metrics}"


def fulfil_local(route, url):
    path = url.path.lstrip("/") or "index.html"
    source = ROOT / path
    if source.is_dir():
        source /= "index.html"
    if not source.is_file():
        route.fulfill(status=404, body="Not found")
        return
    headers = {"Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff"}
    if source.name == "index.html":
        pattern = None
        policy = None
        for line in (ROOT / "_headers").read_text(encoding="utf-8").splitlines():
            if line.startswith("/"):
                pattern = line.strip()
                continue
            if not pattern or not fnmatch(url.path, pattern):
                continue
            directive = line.strip()
            if directive == "! Content-Security-Policy":
                policy = None
            elif directive.startswith("Content-Security-Policy:"):
                policy = directive.split(":", 1)[1].strip()
        if policy:
            headers["Content-Security-Policy"] = policy
    route.fulfill(
        path=source,
        content_type=mimetypes.guess_type(str(source))[0] or "application/octet-stream",
        headers=headers,
    )


def dispatch(route):
    global teachers, fail_next_activation
    request = route.request
    url = urlsplit(request.url)
    if url.hostname == "ash-tra.com":
        fulfil_local(route, url)
        return
    assert url.hostname == "girhytnjqizlklfpynkk.supabase.co", request.url
    cors = {
        "Access-Control-Allow-Origin": "https://ash-tra.com",
        "Access-Control-Allow-Headers": "apikey,authorization,content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Max-Age": "600",
    }
    if request.method == "OPTIONS":
        route.fulfill(status=204, headers=cors)
        return
    if url.path == "/functions/v1/google-calendar":
        assert url.query == "action=status"
        assert request.headers.get("authorization") == "Bearer synthetic-admin-token"
        route.fulfill(json={"connected": False}, headers=cors)
        return
    if url.path == "/auth/v1/token":
        route.fulfill(json={"access_token": "synthetic-admin-token", "expires_in": 900}, headers=cors)
        return
    if url.path == "/auth/v1/logout":
        route.fulfill(status=204, headers=cors)
        return
    if url.path == "/rest/v1/rpc/ashtra_purchase_check":
        assert request.headers.get("authorization") == "Bearer synthetic-admin-token"
        assert request.post_data_json["p_order"]==INVITE_MESSAGE_ID
        route.fulfill(json={"state":"pending"} if request.post_data_json["p_refresh"] else {
            "state":"done","payment":"matched","calendar":"matched","checked":"2027-01-18T10:01Z"
        },headers=cors)
        return
    if url.path == "/rest/v1/rpc/ashtra_school_desk":
        route.fulfill(json={"role":"admin","lessons":[],"packages":[{
            "purchase":INVITE_MESSAGE_ID,"teacher":"Teacher","name":"Student","test":True,"quantity":1,
            "currency":"USD","total":2500,"paid":"2027-01-18T10:00Z","balance":0,"reserved":1
        }],"teachers":[
            {"id": TEACHER_ID, "name": "Synthetic Teacher", "assigned": any(k=="linked" for k,_ in calls)}
        ]},headers=cors)
        return
    if url.path == "/rest/v1/rpc/ashtra_link_invited_teacher":
        assert request.headers.get("authorization") == "Bearer synthetic-admin-token"
        data = request.post_data_json
        assert set(data) == {"p_teacher_id", "p_email"} and data["p_teacher_id"] == TEACHER_ID
        ok = data["p_email"] == "ashlyn@example.invalid"
        calls.append(("linked" if ok else "link_denied", copy_data(data)))
        route.fulfill(json=ok, headers=cors)
        return
    if url.path == "/rest/v1/rpc/ashtra_invite_teacher":
        assert request.headers.get("authorization") == "Bearer synthetic-admin-token"
        assert request.post_data_json == {
            "p_teacher_id": TEACHER_ID,
            "p_email": "ashlyn@example.invalid",
            "p_locale": "en",
        }
        calls.append(("teacher_invite", copy_data(request.post_data_json)))
        route.fulfill(json={"message_id": INVITE_MESSAGE_ID, "expires_at": "2099-01-08T12:00:00Z"}, headers=cors)
        return
    if url.path == "/functions/v1/send-approved-email":
        assert request.headers.get("authorization") == "Bearer synthetic-admin-token"
        if request.post_data_json == {"message_id": INVITE_MESSAGE_ID, "action": "delivery"}:
            route.fulfill(json={"ok": True, "message_id": INVITE_MESSAGE_ID, "event": "delivered"}, headers=cors)
            return
        assert request.post_data_json == {"message_id": INVITE_MESSAGE_ID, "action": "send"}
        calls.append(("invite_delivery", copy_data(request.post_data_json)))
        route.fulfill(json={"ok": True, "message_id": INVITE_MESSAGE_ID, "status": "sent"}, headers=cors)
        return
    if url.path == "/rest/v1/rpc/ashtra_notice_settings":
        assert request.headers.get("authorization") == "Bearer synthetic-admin-token"
        data = request.post_data_json
        assert data in ({}, {"p_kind":"welcome","p_enabled":True})
        route.fulfill(json={"rules":{"welcome":bool(data)},"recent":[
            {"kind":"welcome","id":INVITE_MESSAGE_ID,"status":"sent","created_at":"2026-12-26T12:00:00Z"}
        ]}, headers=cors)
        return
    if url.path == "/rest/v1/rpc/ashtra_school_metrics":
        data = ({"eligible":3} if request.post_data_json["p_action"] == "audience" else
                {"paymentExceptions":[{"recorded":"2026-12-24T12:00:00Z","event_id":"evt_example","kind":"partial_refund","amount":2500,"refunded":400}],"delivery":[],"subscriptions":{"confirmed":3},"schedules":[],"lateJobs":0,"unspent":10})
        route.fulfill(json=data, headers=cors)
        return
    if url.path == "/functions/v1/campus-access":
        assert request.post_data_json["action"] == "health"
        route.fulfill(json={"testKey":False,"sender":True}, headers=cors)
        return
    if url.path == "/rest/v1/rpc/ashtra_school_is_admin":
        route.fulfill(json=not deny_admin, headers=cors)
        return
    if url.path == "/rest/v1/rpc/ashtra_school_admin":
        payload = request.post_data_json
        action = payload["p_action"]
        data = payload["p_input"]
        calls.append((action, copy_data(data)))
        if action == "list":
            route.fulfill(json={"teachers": copy_data(teachers)}, headers=cors)
            return
        if action == "save_teacher":
            if fail_next_activation and data.get("active"):
                fail_next_activation = False
                route.fulfill(
                    status=400,
                    json={"code": "22023", "message": "Teacher activation prerequisites are not met"},
                    headers=cors,
                )
                return
            saved = copy_data(data)
            saved["exceptions"] = []
            if saved.get("id"):
                saved["id"] = TEACHER_ID
                for index, item in enumerate(teachers):
                    if item["id"] == TEACHER_ID:
                        teachers[index] = saved
                        break
            else:
                saved["id"] = NEW_TEACHER_ID
                teachers.append(saved)
            route.fulfill(json={"id": saved["id"], "saved": True}, headers=cors)
            return
        if action == "add_exception":
            exception = {"id": EXCEPTION_ID, **copy_data(data)}
            for item in teachers:
                if item["id"] == data["teacher_id"]:
                    item["exceptions"].append(exception)
            route.fulfill(json={"id": EXCEPTION_ID, "saved": True}, headers=cors)
            return
        if action == "delete_exception":
            for item in teachers:
                item["exceptions"] = [x for x in item["exceptions"] if x["id"] != data["id"]]
            route.fulfill(json={"id": data["id"], "deleted": True}, headers=cors)
            return
    raise AssertionError(f"Unexpected request: {request.method} {request.url}")


def check_overview(page):
    page.locator('.hq-metrics').wait_for()
    for width in WIDTHS:
        page.set_viewport_size({"width": width, "height": 960})
        check_no_overflow(page, width)
        capture(page, 'hq', width)
    page.locator('[data-view="launch"]').press('Enter')
    page.locator('.hq-review').first.wait_for()
    assert page.locator('.hq-review').count() == 7
    assert page.locator('#sd-heading').evaluate('el => el === document.activeElement')
    assert page.url.endswith('/admin/launch/')
    language_href=page.locator('.school-admin-language').get_attribute('href')
    target = '/admin/launch/' if page.locator('html').get_attribute('lang') == 'pt-BR' else '/pt-br/admin/launch/'
    assert language_href.endswith(target), language_href
    for width in WIDTHS:
        page.set_viewport_size({"width": width, "height": 960})
        capture(page, 'launch', width)
    page.go_back()
    page.locator('.hq-metrics').wait_for()
    page.locator('#directory-query').fill('absent-fixture-xyz')
    assert not page.locator('#teacher-list article').count()
    page.locator('#directory-clear').click()
    assert page.locator('#teacher-list article').count()
    assert page.locator('#directory-school').evaluate('el => el === document.activeElement')


def sign_in(page, language="en"):
    page.locator("#admin-email").fill("school-admin@example.invalid")
    page.locator("#admin-password").fill("synthetic-password")
    page.locator("#admin-sign-in").click()
    page.wait_for_function(
        "() => !document.querySelector('#admin-desk').hidden || !document.querySelector('#admin-sign-in').disabled"
    )
    assert page.locator("#admin-desk").is_visible(), page.locator("#admin-notice").inner_text()
    assert page.locator("#admin-gate").is_hidden()
    page.get_by_text("A agenda ainda não está conectada." if language == "pt" else
                     "Calendar is not connected yet.", exact=True).wait_for()
    assert page.locator("#teacher-list .school-admin-teacher-card").count() >= 1
    if language == "pt":
        assert page.locator("#desk-title").inner_text() == "Gestão da escola"


def run():
    global deny_admin, fail_next_activation, expected_activation_rejection
    chrome = os.environ.get("CHROMIUM_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
    if not chrome:
        raise RuntimeError("Set CHROMIUM_BIN to an installed Chromium or Chrome executable")
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=chrome, headless=True, args=["--no-sandbox"])
        context = browser.new_context(viewport={"width": 1280, "height": 960})
        context.route("**/*", dispatch)
        page = context.new_page()
        page.set_default_timeout(5000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on(
            "console",
            lambda message: errors.append("console: " + message.text)
            if message.type == "error"
            and not (expected_activation_rejection and "400 (Bad Request)" in message.text)
            else None,
        )
        page.on(
            "requestfailed",
            lambda request: errors.append("request: " + request.url)
            if "/auth/v1/logout" not in request.url
            and not (
                expected_activation_rejection
                and "/rest/v1/rpc/ashtra_school_admin" in request.url
            )
            else None,
        )
        page.goto("https://ash-tra.com/school-admin/?section=launch&pane=invalid", wait_until="networkidle")
        assert page.locator(".school-admin-language").get_attribute("href").endswith("/pt-br/school-admin/?section=launch")
        page.goto("https://ash-tra.com/pt-br/school-admin/?section=operations", wait_until="networkidle")
        assert page.locator(".school-admin-language").get_attribute("href").endswith("/school-admin/?section=operations")
        page.goto("https://ash-tra.com/school-admin/", wait_until="networkidle")
        assert page.locator("#admin-gate").is_visible()
        assert page.locator(".school-admin-campus").get_attribute("href") == "/campus/"
        for width in WIDTHS:
            page.set_viewport_size({"width": width, "height": 960})
            check_no_overflow(page, width)
        try:
            sign_in(page)
        except AssertionError as error:
            raise AssertionError(f"{error}; browser errors: {errors}") from error
        check_overview(page)
        page.locator('[data-view="staff"]').click()
        page.get_by_text("Synthetic Teacher · Unlinked", exact=True).click()
        page.get_by_label("Teacher email").fill("ashlyn@example.invalid")
        with page.expect_response("**/functions/v1/send-approved-email"):
            page.get_by_role("button", name="Send private invitation").click()
        assert any(action == "teacher_invite" for action, _ in calls), calls
        assert any(action == "invite_delivery" for action, _ in calls), calls
        page.locator("#admin-desk").get_by_role("button",name="Credits",exact=True).click()
        page.get_by_text("Check payment and booking",exact=True).click()
        page.get_by_text("Run check",exact=True).click()
        page.get_by_text("Checking the payment",exact=False).wait_for()
        page.get_by_text("Refresh result",exact=True).click()
        page.get_by_text("Stripe · Verified / Google Calendar · Verified",exact=False).wait_for()
        for width in WIDTHS:
            page.set_viewport_size({"width":width,"height":960})
            check_no_overflow(page,width)
        page.get_by_text("Reports", exact=True).click()
        page.get_by_text("Count recipients", exact=True).click()
        page.get_by_text("3 eligible addresses", exact=True).wait_for()
        page.get_by_text("Partial refund", exact=True).wait_for()
        page.get_by_text("Welcome after profile setup · Off", exact=True).click()
        page.get_by_role("button", name="Enable automatic email", exact=True).click()
        page.locator("summary",has_text="Welcome after profile setup · Enabled").wait_for()
        page.get_by_role("button",name="Check delivery",exact=True).click()
        page.get_by_text("Resend · delivered",exact=True).wait_for()
        page.get_by_text("Check provider settings", exact=True).click()
        page.get_by_text("Set", exact=True).wait_for()
        for width in WIDTHS:
            page.set_viewport_size({"width": width, "height": 1000})
            check_no_overflow(page, width)

        page.get_by_role("button", name="Edit teacher").click()
        page.wait_for_timeout(100)
        assert page.locator("#teacher-editor").is_visible(), f"editor did not open: {errors}"
        for width in WIDTHS:
            page.set_viewport_size({"width": width, "height": 1100})
            check_no_overflow(page, width)
        page.locator("#teacher-rate").fill("2700")
        page.locator("#teacher-programmes").fill("english-conversation, ielts-preparation")
        page.locator('.school-admin-day[data-weekday="2"] .school-admin-day-add').click()
        extra = page.locator('.school-admin-day[data-weekday="2"] .school-admin-window-row').last
        extra.locator('[data-window-time="opens"]').fill("18:00")
        extra.locator('[data-window-time="closes"]').fill("19:00")
        page.locator("#teacher-form").get_by_role("button", name="Save changes").click()
        page.get_by_text("Teacher settings saved.").wait_for()
        saved = [data for action, data in calls if action == "save_teacher" and data.get("id")]
        assert saved and saved[-1]["rate_cents"] == 2700
        assert len([window for window in saved[-1]["weekly"] if window["weekday"] == 2]) == 2

        page.locator("#exception-kind").select_option("unavailable")
        page.locator("#exception-start").fill("2099-01-08T10:00")
        page.locator("#exception-end").fill("2099-01-08T11:00")
        page.locator("#exception-reason").fill("Synthetic browser test")
        page.locator("#exception-form").get_by_role("button", name="Add date change").click()
        page.get_by_text("Date change saved.").wait_for()
        added = [data for action, data in calls if action == "add_exception"]
        assert added and added[-1]["starts_at"].startswith("2099-01-08T13:00:00")
        page.once("dialog", lambda dialog: dialog.accept())
        page.locator(".school-admin-exception-row button").click()
        page.get_by_text("Date change removed.").wait_for()
        assert any(action == "delete_exception" for action, _ in calls)

        page.get_by_role("button", name="Add teacher").click()
        page.locator("#teacher-name").fill("Synthetic Second Teacher")
        assert page.locator("#teacher-slug").input_value() == "synthetic-second-teacher"
        page.locator("#teacher-programmes").fill("english-conversation")
        page.locator("#teacher-form").get_by_role("button", name="Save teacher").click()
        page.get_by_text("Teacher settings saved.").wait_for()
        created = [data for action, data in calls if action == "save_teacher" and not data.get("id")]
        assert created and created[-1]["active"] is False
        assert page.locator("#teacher-list .school-admin-teacher-card").count() == 2
        page.locator("#teacher-list .school-admin-teacher-card").nth(1).get_by_role(
            "button", name="Edit teacher"
        ).click()
        page.locator("#teacher-active").check()
        fail_next_activation = True
        expected_activation_rejection = True
        page.locator("#teacher-form").get_by_role("button", name="Save changes").click()
        page.get_by_text(
            "Could not publish this teacher. Link an enabled, verified staff account and ask the teacher to sign in to Campus after linking. Confirm their real teaching coverage before trying again.",
            exact=True,
        ).wait_for()
        page.wait_for_timeout(100)
        expected_activation_rejection = False
        assert page.locator("#admin-desk").is_visible()
        assert page.evaluate("localStorage.length") == 0

        page.get_by_role("button", name="Sign out").click()
        assert page.locator("#admin-gate").is_visible()
        assert page.locator("#admin-desk").is_hidden()

        deny_admin = True
        page.goto("https://ash-tra.com/pt-br/school-admin/", wait_until="networkidle")
        page.locator("#admin-email").fill("school-admin@example.invalid")
        page.locator("#admin-password").fill("synthetic-password")
        page.locator("#admin-sign-in").click()
        page.locator("#admin-notice",has_text="Seu login funcionou").wait_for()
        assert page.locator(".school-admin-campus").get_attribute("href") == "/campus/?lang=pt"
        assert page.locator("#admin-desk").is_hidden()
        assert not page.locator("#admin-password").input_value()

        deny_admin = False
        page.goto("https://ash-tra.com/pt-br/school-admin/", wait_until="networkidle")
        sign_in(page, "pt")
        check_overview(page)
        page.locator('[data-view="staff"]').click()
        page.get_by_text("Synthetic Teacher · Sem vínculo", exact=True).click()
        assert not any(k=="linked" for k,_ in calls)
        verified = page.get_by_label("E-mail confirmado do convite",exact=True)
        verified.fill("another@example.invalid")
        page.get_by_role("button", name="Vincular professor verificado").click()
        page.get_by_text("Nenhuma conta foi vinculada.",exact=False).wait_for()
        for width in WIDTHS:
            page.set_viewport_size({"width": width, "height": 1000})
            check_no_overflow(page, width)
        verified.fill("ashlyn@example.invalid")
        page.get_by_role("button", name="Vincular professor verificado").click()
        page.get_by_text("Synthetic Teacher · Vinculado",exact=True).wait_for()
        assert sum(k=="linked" for k,_ in calls)==1
        assert sum(k=="invite_delivery" for k,_ in calls)==1
        assert not errors, errors
        browser.close()
    print("School admin EN/PT, allowlist denial, teacher edits, exception management and eleven viewport widths passed")


if __name__ == "__main__":
    run()
