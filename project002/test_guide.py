"""Exercise the public masthead, floating controls and local EdBot in both languages."""
import os
from playwright.sync_api import expect, sync_playwright
from test_public_layout import BASE, WIDTHS


def verify(browser, prefix):
    page = browser.new_page(has_touch=True, reduced_motion='reduce')
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://**/*', lambda route: route.abort())
    pt = bool(prefix)
    page.goto(BASE + prefix + '/')
    launch = page.locator('.astra-edbot')
    panel = page.locator('#edbot')
    menu = page.locator('#at-menu')
    toggle = page.locator('.at-toggle')
    expect(page.locator('.at-head [aria-controls="edbot"], .at-mobile-guide, .edbot-launch')).to_have_count(0)
    expect(page.locator('.astra-whatsapp')).to_have_attribute('href', 'https://wa.me/5543991324028')
    actions = page.locator('.ashtra-tools .ashtra-tool')
    expect(actions).to_have_count(3)
    for width in (*WIDTHS, 1184, 1185, 740):
        page.set_viewport_size({'width':width,'height':360 if width == 740 else 740})
        compact = width <= 1184
        for tool in actions.all():
            expect(tool).to_be_visible()
            bounds = tool.bounding_box()
            assert min(bounds['width'], bounds['height']) >= 44, bounds
            assert tool.evaluate('el => parseFloat(getComputedStyle(el,":before").width) >= 20')
            tool.tap(trial=True)
        assert actions.first.evaluate('el => getComputedStyle(el.parentElement).flexDirection') == 'column'
        assert actions.first.evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(37, 211, 102)'
        assert page.locator('.read-language').inner_text().strip() == ''
        expect(page.locator('.current-language')).to_have_count(0)
        expect(page.locator('.read-language')).to_have_count(1)
        assert page.locator('.skip').evaluate('el => getComputedStyle(el).clipPath') != 'none'
        if compact:
            toggle.tap()
            expect(menu).to_be_visible()
            expect(page.locator('#at-menu a[href="/portal/login/"]')).to_be_visible()
            assert menu.evaluate('el => getComputedStyle(el).overflowY === "visible" && getComputedStyle(el).maxHeight === "none"')
            if page.viewport_size['height'] >= 600:
                assert menu.evaluate('el => el.getBoundingClientRect().bottom <= innerHeight')
            for region in page.locator('#at-menu details').all():
                region.locator('summary').tap()
                expect(region).to_have_attribute('open', '')
                grid = region.locator('.at-panel')
                assert len(grid.evaluate('el => getComputedStyle(el).gridTemplateColumns').split()) == 2
                assert grid.evaluate('el => el.scrollWidth <= el.clientWidth + 2')
                for key in ['help','verify','search']:
                    expect(page.locator(f'.at-head a[href$="/{key}/"]:visible')).to_have_count(1)
                page.keyboard.press('Escape')
            assert menu.locator('.at-mobile-whatsapp').evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(37, 211, 102)'
            page.keyboard.press('Escape')
            expect(toggle).to_be_focused()
        else:
            for key in ['help','verify','search']:
                expect(page.locator(f'.at-util a[href$="/{key}/"]')).to_be_visible()
        expect(page.locator('.read-language').first).to_be_visible()
        launch.tap()
        expect(panel).to_be_visible()
        expect(launch).to_have_attribute('aria-expanded','true')
        expect(panel.locator('.edbot-close')).to_be_focused()
        assert panel.evaluate('d => d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().top >= 0')
        panel.locator('[data-topic=book]').tap()
        expect(panel.locator('.edbot-answer a')).to_have_attribute('href',prefix+'/book/')
        question = panel.locator('input')
        question.fill('Qual o preço da aula?' if pt else 'How much is a lesson?')
        question.press('Enter')
        expect(panel.locator('.edbot-answer a')).to_have_attribute('href',prefix+'/pricing/')
        expect(panel.locator('.edbot-close')).to_be_in_viewport(ratio=1)
        if compact:
            page.keyboard.press('Escape')
        else:
            panel.locator('.edbot-close').click()
        expect(panel).to_be_hidden()
        expect(launch).to_be_focused()
        expect(launch).to_have_attribute('aria-expanded','false')
        page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
        page.locator('.astra-top').tap()
        page.wait_for_function('scrollY === 0')
        assert not errors, errors
        print(prefix or '/en', width, 'passed', flush=True)
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        for prefix in ('','/pt-br'):
            verify(browser, prefix)
        browser.close()
