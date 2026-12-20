"""Local browser verification, no submissions or provider calls."""
import argparse, asyncio,os,json,threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from xml.etree import ElementTree as ET
from playwright.async_api import async_playwright
from inventory228 import SPEC,path,local
from prospectus import route,MOVED
GATES={route(i) for i in range(180,210)}
WIDTHS=[320,375,390,430,768,1024,1360,1920]
class Local(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def end_headers(self):
        policy=Path('_headers').read_text().split('Content-Security-Policy: ')[-1 if self.path.startswith('/campus/') or self.path in GATES else 1].splitlines()[0]
        self.send_header('Content-Security-Policy',policy)
        super().end_headers()
async def test(args):
    server=ThreadingHTTPServer(('127.0.0.1',0),Local)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base='http://127.0.0.1:'+str(server.server_port)
    urls=[n.text.split('.com')[1] for n in ET.parse('sitemap.xml').findall('.//{*}loc')]
    urls.extend(local(path(i),pt) for i in range(224,229) for pt in [False,True])
    urls+=sorted(GATES)+list(MOVED)+['/campus/','/campus/?lang=pt']
    if args.smoke:urls=[urls[0],'/courses/','/english/ielts/reading/','/pt-br/portuguese/','/campus/','/placement/','/search/','/sitemap/','/pt-br/contact/','/english/contact/','/students/handbook/']
    errors=[];passed={};axe=[]
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
        async def worker(number):
            page=await browser.new_page(reduced_motion='reduce')
            page.on('pageerror',lambda err:errors.append([page.url,str(err)]))
            page.on('response',lambda r:errors.append([r.url,r.status]) if r.status>=400 else None)
            for url in urls[number::args.jobs]:
                await page.goto(base+url)
                await page.evaluate('document.fonts.ready')
                passed[url]=[]
                for width in WIDTHS:
                    await page.set_viewport_size({'width':width,'height':840})
                    issues=await page.evaluate("""() => {
                      const issues=[];
                      if(document.documentElement.scrollWidth>innerWidth+1)issues.push('overflow '+document.documentElement.scrollWidth);
                      if(document.querySelectorAll('h1').length!==1)issues.push('h1');
                      if(document.querySelector('img:not([alt])'))issues.push('image');
                      for(const el of document.querySelectorAll('header .top > a, .edition-menu>summary')){
                        const r=el.getBoundingClientRect();
                        if(!r.width||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push(el.className||el.id||el.tagName)
                      }
                      return issues;
                    }""")
                    if issues:errors.append([url,width,issues])
                    else:passed[url].append(width)
                if args.axe:
                    # Chromium isolated test evaluation, no website dependency.
                    await page.evaluate(Path(args.axe).read_text()+'\n;void 0')
                    violations=await page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])])""")
                    if violations:axe.append([url,violations])
                if len(passed)%50==0:print(len(passed),'routes',len(errors),'errors',flush=True)
        await asyncio.gather(*[worker(k) for k in range(args.jobs)])
        await browser.close()
    server.shutdown()
    report=dict(widths=WIDTHS,passed=passed,errors=errors,axe=axe)
    Path(args.output).write_text(json.dumps(report,indent=1))
    print(len(passed),len(errors),len(axe),errors[:6])
    if errors or axe:raise SystemExit(1)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--smoke',action='store_true')
    parser.add_argument('--jobs',type=int,default=4)
    parser.add_argument('--axe')
    parser.add_argument('--output',default='/tmp/atlas-browser.json')
    asyncio.run(test(parser.parse_args()))
