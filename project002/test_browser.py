"""Optional cross-engine pass. Requires Playwright and the selected browsers."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from build import build
from review import server
from check import require


def browser_check(browser,origin,routes,full):
    page=browser.new_page()
    failures=[]
    def allow_local(req):
        if req.request.url.startswith(origin+'/') and req.request.method=='GET':
            req.continue_()
        else:
            failures.append((req.request.method,'unexpected network request'))
            req.abort()
    page.route('**/*',allow_local)
    page.on('pageerror',lambda error:failures.append(str(error)))
    page.on('response',lambda res:failures.append(res.url) if res.status>=400 else None)
    seen=set()
    paths=[]
    for r in routes:
        key=(r['language'],r['school'],r['kind'])
        if full or key not in seen:
            paths.append(r['route'])
        seen.add(key)
    for width,height in ((320,568),(390,844),(768,1024),(1440,900)):
        page.set_viewport_size({'width':width,'height':height})
        for path in paths:
            page.goto(origin+path)
            expect(page.locator('main h1')).to_be_visible()
            page.evaluate('document.fonts.ready')
            for img in page.locator('img[loading=lazy]').all():
                img.scroll_into_view_if_needed()
                img.evaluate('node => node.decode()')
            page.evaluate('window.scrollTo(0,0)')
            require(page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,path,'horizontal overflow'))
            require(page.evaluate('Array.from(document.images).every(h=>h.complete && h.naturalWidth>0)'),(width,path,'image'))
            if path in ('/','/pt-br/'):
                for choice in page.locator('nav.schools a').all():
                    box=choice.bounding_box()
                    require(box and box['y']+box['height']<=height,(width,path,'school navigation'))
        page.goto(origin+'/english/academic-writing/')
        page.locator('aside a[href*="pricing"]').click()
        expect(page.locator('#calculator select')).to_have_value('academic-writing')
        page.locator('#units').fill('5')
        expect(page.locator('#calculator output')).to_contain_text('US$125')
        page.locator('#calculator a').click()
        expect(page.locator('[name="service"]')).to_have_value('academic-writing')
        page.locator('[name="name"]').fill('Example Learner')
        page.locator('[name="email"]').fill('learner@example.org')
        page.locator('[name="privacy"]').check()
        page.locator('#language').click()
        expect(page.locator('[name="name"]')).to_have_value('Example Learner')
        expect(page.locator('[name="privacy"]')).not_to_be_checked()
        page.locator('[name="privacy"]').check()
        page.locator('button[type="submit"]').click()
        expect(page.locator('#draft-review')).to_contain_text('Example Learner')
        page.locator('button[type="reset"]').click()
        expect(page.locator('#draft-review')).to_be_hidden()
        page.goto(origin+'/study/#week-25')
        expect(page.locator('#week-25')).to_be_visible()
        page.locator('#language').click()
        expect(page.locator('#week-25')).to_be_visible()
        page.goto(origin+'/pt-br/prices/')
        page.locator('#units').fill('40')
        expect(page.locator('#calculator output')).to_contain_text('US$15.250')
        page.locator('main details').first.locator('summary').click()
        require(page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,'tuition table overflow'))
        page.goto(origin+'/english/reviews/')
        expect(page.locator('#review-list figure:visible')).to_have_count(12)
        page.locator('#more-reviews').click()
        expect(page.locator('#review-list figure:visible')).to_have_count(24)
        page.locator('#review-language').select_option('pt')
        expect(page.locator('#review-list figure:visible')).to_have_count(7)
        page.locator('#review-topic').select_option('interviews')
        expect(page.locator('#review-list figure:visible')).to_have_count(1)
        page.locator('#clear-reviews').click()
        expect(page.locator('#review-list figure:visible')).to_have_count(12)
        if width<976:
            page.locator('.school-menu summary').click()
            expect(page.locator('.school-menu nav')).to_be_visible()
        page.goto(origin+'/')
        page.keyboard.press('Tab')
        expect(page.locator('.skip')).to_be_focused()
        page.keyboard.press('Enter')
        expect(page).to_have_url(origin+'/#main')
        require(not failures,failures)
        print(f'{width}px passed for {len(paths)} pages and the interactive journeys.')
    page.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--all',action='store_true',help='Visit every route at each size.')
    parser.add_argument('--engine',choices=('chromium','firefox','webkit','all'),default='chromium')
    args=parser.parse_args()
    with TemporaryDirectory() as temp:
        out=Path(temp)/'site'
        routes=build(out)
        with server(out) as httpd, sync_playwright() as pw:
            worker=Thread(target=httpd.serve_forever,daemon=True)
            worker.start()
            try:
                for engine in (('chromium','firefox','webkit') if args.engine=='all' else (args.engine,)):
                    print('Running',engine)
                    with getattr(pw,engine).launch() as browser:
                        browser_check(browser,'http://127.0.0.1:'+str(httpd.server_port),routes,args.all)
            finally:
                httpd.shutdown()
                worker.join()
