#!/usr/bin/env python3
"""AT03 isolated static preview generator. Standard library only; no network."""
import argparse
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCALES = ("en", "pt-BR")
BRANDS = {
    "parent": ("ASH-TRA", "ASH-TRA"),
    "english": ("English with Ashlyn", "English with Ashlyn"),
    "portuguese": ("Brazilian Portuguese", "Português brasileiro"),
}
LABELS = {
    "en": ("Skip to content", "Schools", "Language", "Architecture preview", "Development preview — not a published school page."),
    "pt-BR": ("Ir para o conteúdo", "Escolas", "Idioma", "Prévia da arquitetura", "Prévia de desenvolvimento — não é uma página publicada da escola."),
}
ROUTES = {"parent": "/", "english": "/english/", "portuguese": "/portuguese/"}
CSS = """*{box-sizing:border-box}body{margin:0;font:1rem/1.6 system-ui,sans-serif;color:#222;background:#fff}header,main,footer{max-width:72rem;margin:auto;padding:1.25rem}header,footer{border-block-end:1px solid #ddd}nav{display:flex;flex-wrap:wrap;gap:1rem}a{color:inherit;text-underline-offset:.2em}a:focus-visible{outline:3px solid #555;outline-offset:4px}.skip{position:absolute;left:-10000px}.skip:focus{position:static}main{min-height:50vh}h1{line-height:1.2}"""
def route(brand, locale):
    if brand not in BRANDS or locale not in LOCALES:
        raise ValueError("Unknown brand or locale")
    return ("/pt-br" if locale == "pt-BR" else "") + ROUTES[brand]

def render(brand, locale, page=None):
    page = page or {}
    slug = page.get("slug", "")
    sections = "".join("<section><h2>"+html.escape(s["heading"])+"</h2><p>"+html.escape(s["body"])+"</p></section>" for s in page.get("sections", []))
    heading = html.escape(page.get("title", BRANDS[brand][LOCALES.index(locale)]))
    i = LOCALES.index(locale)
    skip, schools, language, title, notice = LABELS[locale]
    name = BRANDS[brand][i]
    nav = "".join(f'<a href="{route(b, locale)}"'+(' aria-current="page"' if b == brand else '')+f'>{html.escape(names[i])}</a>' for b,names in BRANDS.items())
    langs = "".join(f'<a href="{route(brand, l)+slug}" lang="{l}"'+(' aria-current="page"' if l == locale else '')+f'>{label}</a>' for l,label in zip(LOCALES, ("English","Português")) )
    return f"""<!doctype html>
<html lang="{locale}" data-brand="{brand}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>{html.escape(name)} | {title}</title><link rel="stylesheet" href="/foundation.css"></head>
<body><a class="skip" href="#main">{skip}</a><header><strong>{html.escape(name)}</strong><nav aria-label="{schools}">{nav}</nav><nav aria-label="{language}">{langs}</nav></header><main id="main"><h1>{heading}</h1><p>{notice}</p>{sections}</main><footer>ASH-TRA</footer></body></html>
"""

def build(out, pages=()):
    pages = list(pages)
    seen = {route(b,l) for b in BRANDS for l in LOCALES}
    for page in pages:
        brand, slug = page["brand"], page["slug"]
        if brand not in BRANDS or not slug or not slug.endswith("/") or any(not part or not part.isascii() or not all(ch in "abcdefghijklmnopqrstuvwxyz0123456789-" for ch in part) for part in slug[:-1].split("/")):
            raise ValueError("Invalid page route")
        for locale in LOCALES:
            localized = page["locales"][locale]
            if not localized["title"].strip() or not localized["sections"]:
                raise ValueError("Missing localized content")
            path = route(brand, locale) + slug
            if path in seen:
                raise ValueError("Duplicate page route")
            seen.add(path)
    out = Path(out).resolve()
    if out == ROOT or ROOT in out.parents or out in ROOT.parents:
        raise ValueError("Preview output must be outside repository and its ancestors")
    if out.exists():
        raise FileExistsError("Use a new output directory")
    out.mkdir(parents=True)
    manifest = []
    for brand in BRANDS:
        for locale in LOCALES:
            path = route(brand, locale)
            file = out / path.strip("/") / "index.html"
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(render(brand, locale), encoding="utf-8")
            manifest.append({"brand":brand,"locale":locale,"route":path})
    for page in pages:
        for locale in LOCALES:
            path = route(page["brand"], locale) + page["slug"]
            file = out / path.strip("/") / "index.html"
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(render(page["brand"], locale, dict(page["locales"][locale], slug=page["slug"])), encoding="utf-8")
            manifest.append({"brand":page["brand"],"locale":locale,"route":path})
    (out/"foundation.css").write_text(CSS, encoding="utf-8")
    (out/"robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")
    (out/"routes.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--pages", type=Path, help="Optional bilingual page registry JSON")
    args = parser.parse_args()
    print(json.dumps(build(args.output, json.loads(args.pages.read_text(encoding="utf-8")) if args.pages else ()), indent=2))
