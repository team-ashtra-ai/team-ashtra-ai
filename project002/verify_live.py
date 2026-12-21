"""Read-only release crawl. Never sign in, submit forms or follow external links."""
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from lxml import html
from inventory228 import ROOT,local,path
import subprocess,json,sys
from prospectus import route,MOVED
BASE='https://ash-tra.com'
public=[n.text.removeprefix(BASE) for n in ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')]
private=[local(path(i),pt) for i in range(224,229) for pt in [False,True]]
gates=[route(i) for i in range(180,210)]
assets=['/'+str(f.relative_to(ROOT)) for f in (ROOT/'assets/brand/illustrations').glob('*/*.webp')]
assets+=['/'+str(f.relative_to(ROOT)) for f in (ROOT/'media').glob('*/*.avif')]
assets+=['/assets/brand/masthead.webp','/navigation.js']
redirects={s.split()[0]:s.split()[1:] for s in (ROOT/'_redirects').read_text().splitlines() if s.startswith('/') and len(s.split())==3 and not any(char in s.split()[0] for char in '*:') and (s.endswith(' 301') or '/campus/?' in s)}
other=['/prospectus.js','/release.json','/school.js','/school.css','/requests.js','/campus/campus.js','/sitemap.xml','/campus/','/ashtra-release-check-missing/']
def check(folder,subset):
    args=['curl','-sS','--parallel','--parallel-max','5','--max-time','35','--retry','1','--write-out','%{url_effective} %{http_code} %{redirect_url}\\n']
    for j,u in enumerate(subset):args.extend(['-o',str(folder/str(j)),BASE+u])
    result=subprocess.run(args,capture_output=True,text=True)
    statuses={s.split()[0][len(BASE):]:s.split()[1:] for s in result.stdout.strip().splitlines() if s.startswith(BASE)}
    checks={}
    for j,u in enumerate(subset):
        status=statuses.get(u,[])
        target=folder/str(j)
        if u in redirects:
            v,code=redirects[u]
            ok=status==[code,BASE+v]
        elif u==other[-1]:ok=status==['404']
        elif status!=['200'] or not target.is_file():ok=False
        elif u.endswith('/'):
            d=html.parse(target)
            if u=='/campus/':ok=bool(d.xpath('//form[@id="login"]')) and 'noindex' in d.xpath('//meta[@name="robots"]/@content')[0]
            elif u in gates:
                expected=html.parse(ROOT/u[1:]/'index.html')
                ok=bool(d.xpath('//form[@id="login"]')) and 'noindex' in d.xpath('//meta[@name="robots"]/@content')[0] and d.xpath('//h1/text()')==expected.xpath('//h1/text()') and d.xpath('//html/@data-entry')==expected.xpath('//html/@data-entry')
            else:
                canonical=d.xpath('//link[@rel="canonical"]/@href')
                expected=html.parse(ROOT/u[1:]/'index.html')
                def body(doc):
                    text=' '.join(doc.xpath('//main')[0].text_content().split())
                    return text.replace('[email protected]','ashtra.hq@gmail.com')
                ok=body(d)==body(expected) and canonical==[BASE+MOVED.get(u,u)] and d.xpath('//title/text()')==expected.xpath('//title/text()') and len(d.xpath('//footer//nav//a'))==len(public)//2
        else:ok=target.read_bytes()==(ROOT/u[1:]).read_bytes()
        checks[u]='pass' if ok else 'unexpected '+str(status)
    return checks
if __name__=='__main__':
    urls=other+list(redirects)+private+gates+list(MOVED)+public+assets
    with TemporaryDirectory() as tmp:
        checks={}
        for k in range(0,len(urls),100):
            checks.update(check(Path(tmp),urls[k:k+100]))
            print(len(checks),'checked',sum(s!='pass' for s in checks.values()),'unexpected',flush=True)
            Path(sys.argv[1]).write_text(json.dumps(checks,indent=1))
        failed=[u for u,s in checks.items() if s!='pass']
        if failed:print(failed[:15]);sys.exit(1)
