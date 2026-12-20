"""Exercise public controls locally without transmitting student data."""
from playwright.sync_api import sync_playwright
from test_atlas import Local,ThreadingHTTPServer
from threading import Thread
import os
server=ThreadingHTTPServer(('127.0.0.1',0),Local)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as playwright:
    b=playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
    page=b.new_page(reduced_motion='reduce')
    page.set_default_timeout(4000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    for locale in ('','/pt-br'):
        def go(u):
            page.goto(base+locale+u)
        for width in (320,375,390,430,768,1024,1360,1920):
            page.set_viewport_size(dict(width=width,height=850))
            go('/')
            summary=page.locator('.edition-menu summary')
            summary.focus()
            page.keyboard.press('Enter')
            assert page.locator('.edition-menu nav').is_visible()
            page.keyboard.press('Shift+Tab')
            assert page.locator('.edition-menu nav a:last-child').evaluate('e=>document.activeElement===e')
            page.keyboard.press('Escape')
            assert summary.evaluate('e=>document.activeElement===e && !e.parentElement.open')
            page.locator('.directory > details > summary').first.click()
            assert page.locator('footer nav a:visible').count()>10
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if width>=1360:
                page.locator('.rail summary').first.click()
                page.keyboard.press('Tab')
                page.keyboard.press('Escape')
                assert page.locator('.rail details[open]').count()==0
        if not locale:
            go('/calendar/')
            page.click('#calendar .next')
            page.click('#calendar .calendar-view')
            page.locator('.month-days.listing button').first.click()
            assert page.input_value('input[type=date]') in page.locator('.planner').first.get_attribute('href')
            go('/testimonials/')
            page.select_option('[data-review-category] select','2')
            assert page.locator('.voice:visible').count()==1 and 'Hasan' in page.locator('.voice:visible').inner_text()
            go('/portal/attendance/')
            assert page.locator('h1').inner_text()=='Your attendance'
            page.click('#language')
            page.click('#language')
            assert page.locator('h1').inner_text()=='Your attendance'
            go('/english/ielts/reading/')
            assert page.locator('nav.sub').is_visible()
            assert page.locator('nav.sub a[href="/reviews/"]').is_visible()
        go('/courses/')
        page.select_option('[data-filter=lang]','en')
        page.fill('.filters input','IELTS')
        assert page.locator('.results a:visible').count()>=5
        page.select_option('[data-filter=lang]','pt')
        assert not page.locator('.results a:visible').count()
        page.click('.clear')
        page.click('.more')
        assert page.locator('.results a:visible').count()==24
        go('/search/?q=celpe')
        assert page.locator('.results a:visible').first.get_attribute('href')==locale+'/portuguese/celpe-bras/'
        go('/sitemap/')
        page.fill('#atlas-tools input','ZzZZZZzz')
        assert not page.locator('#atlas-list a:visible').count()
        page.click('#atlas-tools button')
        assert page.locator('#atlas-list a:visible').count()==270
        go('/faq/')
        page.fill('#questions-filter','zzzzzzzz')
        assert not page.locator('#faq-main details:visible').count()
        page.fill('#questions-filter','')
        page.select_option('#questions-topic','fees')
        assert page.locator('#faq-main details:visible').count()==3
        go('/resources/')
        page.select_option('[data-filter=level]','graded')
        assert page.locator('.results a:visible').count()==5
        go('/exam-resources/')
        page.select_option('[data-filter=exam]','ielts')
        page.select_option('[data-filter=skill]','listening')
        assert page.locator('.results a:visible').count()==1
        go('/resources/exercises/')
        assert page.locator('.exercises article').count()==21
        page.select_option('[data-key=target]','pt-BR')
        page.select_option('[data-key=skill]','160')
        page.select_option('[data-key=stage]','A2')
        assert page.locator('.exercises article:visible').count()==1
        item=page.locator('.exercises article:visible')
        item.locator('input').first.check()
        assert item.locator('.solution').is_visible()
        item.locator('input').nth(1).check()
        assert '1 / 1' in page.inner_text('.practice>output')
        page.click('.practice .filters button')
        assert page.locator('.exercises article:visible').count()==21
        go('/pricing/')
        page.fill('.lab input','8')
        assert page.inner_text('.lab output')=='US$200'
        go('/placement/')
        page.click('.lab button')
        assert page.locator('fieldset p:visible').count()==0
        for j in range(3):page.check(f'input[name=item{j}][value="{j}"]')
        page.click('.lab button')
        assert page.inner_text('.lab output').startswith('3 / 3')
        go('/enrolment/requirements/')
        page.locator('.lab input').first.check()
        assert page.inner_text('.lab output')=='1 / 4'
        go('/book/')
        page.fill('.lab input','2030-01-07')
        page.select_option('.lab select','11:00')
        page.locator('.planner').first.click()
        assert page.input_value('[name=hour]')=='11:00' and page.input_value('[name=day]')=='2030-01-07'
        assert page.input_value('[name=intent]')=='lesson'
        go('/language/')
        page.click('[data-save=en]')
        page.reload()
        assert page.locator('.lab [aria-current]').get_attribute('href')=='/sitemap/'
        page.click('[data-save=""]')
        assert page.evaluate('localStorage.getItem("ashtra-language")') is None
        assert not errors,errors
    b.close()
server.shutdown()
print('Navigation, focus, catalogue, search, FAQ, Atlas, pricing, diagnostic, checklist, date handoff and language preferences passed in both languages.')
