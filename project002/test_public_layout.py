"""Offline responsive regression. Serve the checkout on loopback port 8091 first."""
import argparse
import csv
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8091'
WIDTHS = (320, 375, 390, 430, 768, 1024, 1280, 1440, 1920)
CHECK = """async () => {
  const problems = [];
  await document.fonts.ready;
  const visible = selector => [...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length);
  if (document.documentElement.scrollWidth > innerWidth) problems.push('document overflow');
  for (const el of visible('main h1, main h2, main p, main label, main a, .at-dir summary, .at-head a')) {
    if (el.clientWidth && el.scrollWidth > el.clientWidth + 2)
      problems.push(el.tagName+' overflow '+el.textContent.trim().slice(0,30));
  }
  for (const img of visible('main img[loading=eager]')) {
    // A resize can cancel the pending decode when srcset selects a new file.
    try { await img.decode() } catch {
      await new Promise(requestAnimationFrame);
      try { await img.decode() } catch { problems.push(img.currentSrc || img.src) }
    }
  }
  if (visible('.ashtra-tool').length !== 3) problems.push('tool count');
  for (const tool of visible('.ashtra-tool')){
    const {width,height,left,top,right,bottom} = tool.getBoundingClientRect();
    if (width<44 || height<44 || left<0 || top<0 || bottom>innerHeight || right>innerWidth ||
        parseFloat(getComputedStyle(tool,':before').width)<20) problems.push(tool.className);
  }
  if (matchMedia('(max-width:74rem)').matches &&
      visible('.at-head a:is([href$="/help/"],[href$="/verify/"],[href$="/search/"])').length)
    problems.push('mobile tools');
  return problems;
}"""


def sweep(browser, routes, widths, captures):
    page = browser.new_page(reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://**/*', lambda route: route.abort())
    failures = []
    if captures:
        captures.mkdir(parents=True, exist_ok=True)
    for index, route in enumerate(routes, 1):
        errors.clear()
        for pos, width in enumerate(widths):
            page.set_viewport_size({'width':width, 'height':844 if width < 768 else 960})
            if pos == 0:
                page.goto(BASE+route)
            problems = page.evaluate(CHECK)
            if problems or errors:
                failures.append((route, width, problems + errors))
                print(failures[-1], flush=True)
                errors.clear()
            if captures and width in (390, 1440):
                slug = route.strip('/').replace('/','_') or 'home'
                page.screenshot(path=captures/f'{slug}-{width}.jpg', quality=76)
        if index % 25 == 0:
            print(f'{index} routes, {len(failures)} failures', flush=True)
    page.close()
    print(f'{len(routes)*len(widths)} layouts, {len(failures)} failures')
    return failures


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--captures', type=Path)
    parser.add_argument('--engine', choices=['chromium','firefox','webkit'], default='chromium')
    parser.add_argument('routes', nargs='*')
    args = parser.parse_args()
    with Path(__file__).with_name('public-routes.csv').open() as stream:
        paths = args.routes or [row['path'] for row in csv.DictReader(stream)]
    with sync_playwright() as pw:
        exe = os.environ.get('CHROMIUM') if args.engine == 'chromium' else None
        browser = getattr(pw,args.engine).launch(executable_path=exe)
        failures = sweep(browser, paths, WIDTHS, args.captures)
        browser.close()
    raise SystemExit(bool(failures))
