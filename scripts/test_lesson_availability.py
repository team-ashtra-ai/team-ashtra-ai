"""Synthetic browser smoke test for the public bilingual live-slot pages."""
from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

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

            def availability(route):
                request = route.request
                headers = {
                    "Access-Control-Allow-Origin": base,
                    "Access-Control-Allow-Headers": "apikey, content-type",
                    "Access-Control-Allow-Methods": "POST, OPTIONS",
                    "Cache-Control": "no-store",
                }
                if request.method == "OPTIONS":
                    route.fulfill(status=204, headers=headers, body="")
                    return
                body = json.loads(request.post_data or "{}")
                output = rows if body.get("p_school") == "english" else []
                route.fulfill(status=200, headers=headers, json=output)

            page.route("**/rest/v1/rpc/ashtra_lesson_availability", availability)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(base + "/availability/", wait_until="networkidle")
            page.locator("[data-lesson-results] .lesson-slot").first.wait_for()
            assert page.locator("[data-lesson-results] .lesson-slot").count() == 2
            assert page.locator("[data-lesson-programme] option").count() == 5
            page.locator("[data-lesson-zone]").select_option("Pacific/Kiritimati")
            assert "00:" in page.locator("[data-lesson-results] .lesson-slot strong").first.inner_text()
            page.screenshot(path="/tmp/ashtra-availability-1440.png", full_page=True)

            page.locator("[data-lesson-school]").select_option("portuguese")
            page.get_by_text("No Portuguese teacher", exact=False).wait_for()
            page.locator("[data-lesson-school]").select_option("english")
            page.locator("[data-lesson-results] .lesson-slot").first.click()
            assert page.url.startswith(base + "/book/?school=english")
            page.locator("[data-lesson-selected] .lesson-selected-card").wait_for()
            contact = page.locator("[data-lesson-selected] .planner")
            assert "intent=lesson" in contact.get_attribute("href")
            assert "teacher=ashlyn" in contact.get_attribute("href")
            assert "programme=ielts-preparation" in contact.get_attribute("href")
            request_href = contact.get_attribute("href")
            page.goto(base + request_href, wait_until="domcontentloaded")
            assert page.locator('#study-request input[name="day"]').input_value() == start.strftime("%Y-%m-%d")
            assert page.locator('#study-request input[name="hour"]').input_value() == "07:00"

            page.goto(base + "/pt-br/book/", wait_until="networkidle")
            page.locator("[data-lesson-results] .lesson-slot").first.wait_for()
            assert "Preparação para o IELTS" in page.locator("[data-lesson-programme]").inner_text()
            assert page.locator("h1").inner_text() == "Agende uma aula particular"

            for path in ("/availability/", "/book/", "/pt-br/availability/", "/pt-br/book/"):
                page.goto(base + path, wait_until="networkidle")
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
            assert not errors, "Browser errors: " + "; ".join(errors)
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
