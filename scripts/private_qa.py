"""Capture intercepted fixture pages only. Never use a real account."""
from pathlib import Path
import os
import tempfile

WIDTHS = [320, 390, 430, 768, 820, 1024, 1280, 1440, 1920, 2560, 3440]
_output = None


def capture(page, scenario, width):
    global _output
    if _output is None:
        _output = Path(tempfile.mkdtemp(prefix='ashtra-private-', dir=os.getenv('PRIVATE_QA_DIR')))
        print('Synthetic evidence', _output, flush=True)
    lang = page.locator('html').get_attribute('lang')
    key = f'{scenario}-{lang}-{width}'
    page.evaluate('document.fonts.ready.then(() => true)')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), key
    assert page.locator('main').count() == 1, key
    page.screenshot(path=_output / (key+'.png'), full_page=True, animations='disabled')
    main = page.locator('main')
    if hasattr(main, 'aria_snapshot'):
        (_output / (key+'.txt')).write_text(main.aria_snapshot(), encoding='utf8')
