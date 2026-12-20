#!/usr/bin/env python3
"""Render the shared website header/footer from the reconciled navigation config."""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "content/project002/navigation.json").read_text(encoding="utf-8"))
UI = CONFIG["ui"]
ROUTES = {route["path"]: route for route in CONFIG["routes"]}


def esc(value: str) -> str:
    return html.escape(value, quote=True)


def valid(path: str) -> bool:
    return bool(ROUTES.get(path, {}).get("has_destination"))


def link(item: dict[str, str], css: str = "") -> str:
    path = item.get("path", item.get("href", ""))
    if not valid(path):
        raise ValueError(f"Navigation destination is not implemented: {path}")
    klass = f' class="{esc(css)}"' if css else ""
    return f'<a{klass} href="{esc(path)}">{esc(item["label"])}</a>'


def render_header() -> str:
    announcement = UI["announcement"]
    schools = "".join(link(item) for item in UI["utility"]["schools"])
    utility = "".join(link(item) for item in UI["utility"]["links"])
    primary = []
    for item in UI["primary"]:
        if item.get("groups"):
            rendered_groups = []
            for group in item["groups"]:
                children = "".join(link(child) for child in group["links"])
                if children:
                    rendered_groups.append(f'<section class="nav-menu__group"><h3>{esc(group["title"])}</h3>{children}</section>')
            panel = "".join(rendered_groups)
            primary.append(f'<details class="nav-menu"><summary>{esc(item["label"])}</summary><div class="nav-menu__panel">{panel}</div></details>')
        elif item.get("cta"):
            continue
        else:
            primary.append(link(item))
    cta = next(item for item in UI["primary"] if item.get("cta"))
    primary_html = "".join(primary)
    return f'''<div class="announcement-bar" data-announcement="site" data-announcement-id="{esc(str(announcement.get("id", "default")))}" data-start="{esc(str(announcement.get("starts_at") or ""))}" data-expiry="{esc(str(announcement.get("expires_at") or ""))}" style="--announcement-bg:{esc(announcement.get("background", "#172235"))};--announcement-fg:{esc(announcement.get("foreground", "#eef3fa"))}">
  <p>{esc(announcement["message"])}</p>{link(announcement, "announcement-link")}
  <button type="button" data-announcement-dismiss aria-label="Dismiss announcement">Dismiss</button>
</div>
<div class="utility-bar"><nav aria-label="Choose a school">{schools}</nav><nav aria-label="Utility navigation">{utility}</nav></div>
<header class="site-header"><div class="site-header__inner container">
  <a class="brand-lockup brand" href="/" aria-label="ASH-TRA home"><img class="brand-lockup__mark" src="/assets/brand/ash-tra-logo.png" alt=""><span class="brand-lockup__meta"><span class="brand-lockup__title">ASH-TRA</span><span class="brand-lockup__tag">Education. Culture. Discovery.</span></span></a>
  <button class="site-header__toggle menu-button" type="button" aria-expanded="false" aria-controls="main-navigation" aria-label="Open navigation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.9"/></svg></button>
  <nav class="site-nav nav" id="main-navigation" aria-label="Primary navigation"><div class="site-nav__links">{primary_html}</div><div class="site-nav__cta header-actions">{link(cta, "button button--primary")}</div></nav>
</div></header>'''


def render_footer() -> str:
    prelinks = "".join(link(item) for item in UI["prefooter"])
    groups = []
    for group in UI["footer_groups"]:
        children = "".join(link(item, "footer-directory__link") for item in group["links"])
        if children:
            groups.append(f'<details class="footer-directory-group"><summary>{esc(group["title"])}</summary><div>{children}</div></details>')
    directory = "".join(groups)
    return f'''<section class="pre-footer container" aria-label="Explore ASH-TRA"><h2>Education. Culture. Discovery.</h2><nav aria-label="Explore schools">{prelinks}</nav></section>
<footer class="site-footer footer"><div class="site-footer__inner container"><div class="site-footer__main surface footer-mega">
  <section class="footer-brand"><div class="footer-brand__lockup"><img src="/assets/brand/ash-tra-logo.png" alt=""><div><p class="footer-brand__title">ASH-TRA</p><p class="footer-brand__tag">Education. Culture. Discovery.</p></div></div>
    <p class="footer-brand__text">English and Brazilian Portuguese learning for people preparing for their next step.</p><div class="footer-brand__actions"><a class="button button--primary" href="/book/">Book a conversation</a><a class="button button--secondary" href="/prices/">View pricing</a></div>
    <p class="footer-brand__legal"><strong>ASHLYN A MERRIGAN CURSOS</strong><br>CNPJ 46.304.161/0001-70 · Londrina, Paraná<br><a href="mailto:ashtra.hq@gmail.com">ashtra.hq@gmail.com</a></p>
  </section><nav class="footer-sitemap" aria-label="Site directory"><div class="footer-sitemap__head"><strong>Explore</strong><p>Education. Culture. Discovery.</p></div><div class="footer-directory">{directory}</div></nav>
</div><div class="site-footer__lower"><span>© <span data-year></span> ASHLYN A MERRIGAN CURSOS.</span><span>English and Brazilian Portuguese education.</span></div></div></footer>'''


header, footer = render_header(), render_footer()
(ROOT / "partials/site-header/index.html").write_text(header + "\n", encoding="utf-8")
(ROOT / "partials/site-footer/index.html").write_text(footer + "\n", encoding="utf-8")

# Replace standalone Project 002 chrome with the same fetched partials and fallback.
converted = 0
for page_path in ROOT.rglob("*.html"):
    relative = page_path.relative_to(ROOT)
    if any(part in {".git", "node_modules", "docs", "screenshots"} for part in relative.parts):
        continue
    page = page_path.read_text(encoding="utf-8")
    if '<header class="p2-header">' not in page:
        continue
    page = re.sub(r'<header class="p2-header">.*?</header>', '<div data-site-header></div>', page, count=1, flags=re.S)
    page = re.sub(r'<footer class="p2-footer">.*?</footer>', '<div data-site-footer></div>', page, count=1, flags=re.S)
    if '/assets/js/site.js' not in page:
        page = page.replace('</body>', '  <script src="/assets/js/site-config.js"></script>\n  <script src="/assets/js/site.js" defer></script>\n</body>')
    page_path.write_text(page, encoding="utf-8")
    converted += 1
js_path = ROOT / "assets/js/site.js"
js = js_path.read_text(encoding="utf-8")
js, hcount = re.subn(r"const fallbackHeader=`.*?`;", "const fallbackHeader=`" + header + "`;", js, count=1, flags=re.S)
js, fcount = re.subn(r"const fallbackFooter=`.*?`;", "const fallbackFooter=`" + footer + "`;", js, count=1, flags=re.S)
if hcount != 1 or fcount != 1:
    raise SystemExit("Could not synchronize the JavaScript navigation fallback")
js_path.write_text(js, encoding="utf-8")
print(f"Rendered shared navigation for {sum(1 for route in ROUTES.values() if route.get('has_destination'))} validated destinations; unified {converted} school pages.")
