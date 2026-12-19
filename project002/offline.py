"""Create a single-file, network-free edition of the review for a phone."""
import argparse
from base64 import b64encode
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urljoin, urlsplit
from lxml import html
from build import build, ROOT, ORIGIN
from check import crawl, parse, require


def embedded_styles(out):
    css=(out/'school.css').read_text()
    for variant in ['body','strong','display']:
        filename=variant+'.woff'
        encoded=b64encode((out/'media'/filename).read_bytes()).decode()
        css=css.replace('/media/'+filename,'data:font/woff;base64,'+encoded)
    licenses='\n'.join((out/'media'/f).read_text() for f in ('lucide-LICENSE.txt','manrope-OFL.txt','cormorant-garamond-OFL.txt'))
    css='/* '+licenses.replace('*/','* /')+' */\n'+css
    return css


def pack(out,routes):
    pages={}
    images={}
    for route in routes:
        key=route['route']
        doc=parse(out/key.lstrip('/')/'index.html')
        body=doc.find('body')
        for img in body.xpath('.//img'):
            src=img.attrib.pop('src').lstrip('/')
            img.attrib.pop('sizes',None)
            img.attrib.pop('srcset',None)
            if src not in images:
                images[src]='data:image/webp;base64,'+b64encode((out/src).read_bytes()).decode()
            img.set('data-photo',src)
        for link in body.xpath('.//a[@href]'):
            href=link.get('href')
            if href.startswith('mailto:'):
                link.attrib.pop('href')
                link.tag='span'
                continue
            if href.endswith('feed.xml'):
                link.drop_tree()
                continue
            dest=urlsplit(urljoin(ORIGIN+key,href))
            require(dest.netloc=='ash-tra.com',href)
            link.set('href','#'+dest.path+('?' + dest.query if dest.query else '')+('#'+dest.fragment if dest.fragment else ''))
        for form in body.xpath('.//form'):
            form.attrib.pop('action',None)
            form.set('autocomplete','off')
        pages[key]=[route['language'],route['school'],doc.findtext('head/title'),doc.get('data-page'),
                    ''.join(html.tostring(node,encoding='unicode') for node in body)]
    def data(value):
        return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    css=embedded_styles(out)
    js=(out/'school.js').read_text()
    require('</script' not in js and '</style' not in css,'Unexpected embedded markup')
    return ('''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
<title>ASH-TRA · Offline review</title><style>'''+css+'''
.review-strip{background:#142c38;color:white;display:flex;flex-wrap:wrap;justify-content:center;gap:5px 20px;padding:6px 12px;font:.8rem/1.5 system-ui}
.review-strip a{color:white}</style></head><body><noscript>Open this file in a browser with JavaScript enabled. Abra este arquivo em um navegador com JavaScript ativado.</noscript>
<script>
const pages='''+data(pages)+''';
const photos='''+data(images)+''';
const drafts=new Map();
const memory={
  getItem:key=>drafts.get(key),removeItem:key=>drafts.delete(key),
  setItem:(key,value)=>drafts.set(key,value)
};
let dispose=()=>{};
function navigate(){
  dispose();
  const virtual=new URL(location.hash.slice(1)||'/','https://offline.invalid/');
  const key=Object.hasOwn(pages,virtual.pathname)?virtual.pathname:'/';
  const [lang,school,title,kind,content]=pages[key];
  document.documentElement.lang=lang;
  document.documentElement.dataset.school=school;
  document.documentElement.dataset.page=kind;
  document.title=title;
  const pt=lang==='pt-BR';
  document.body.innerHTML='<div class="review-strip"><span>ASH-TRA · '+(pt?'Prévia offline':'Offline review')+
    '</span><a href="#'+(pt?'/pt-br/sitemap/':'/sitemap/')+'">'+(pt?'Mapa do site':'Site directory')+'</a></div>'+content;
  for(const img of document.images)img.src=photos[img.dataset.photo];
  // The normal school script expects path links. Expose virtual URL properties
  // on the two dynamic links while keeping their native targets inside this file.
  for(const link of document.querySelectorAll('#language,#calculator a')){
    const read=()=>new URL(link.getAttribute('href').slice(1),'https://offline.invalid/');
    const write=url=>link.setAttribute('href','#'+url.pathname+url.search+url.hash);
    Object.defineProperties(link,{
      href:{get:()=>read().href,set:v=>write(new URL(v,'https://offline.invalid/'))},
      pathname:{get:()=>read().pathname},
      hash:{get:()=>read().hash,set:v=>{const url=read();url.hash=v;write(url);}}
    });
  }
  const intervals=[];
  const localEvents=new EventTarget();
  const schedule=(fn,delay)=>{const id=setInterval(fn,delay);intervals.push(id);return id;};
  dispose=()=>intervals.forEach(clearInterval);
  window.scrollTo(0,0);
  init(virtual,localEvents,memory,schedule);
  if(virtual.hash) {
    const section=document.getElementById(virtual.hash.slice(1));
    if(section){section.tabIndex=-1;section.focus();section.scrollIntoView();}
  }
}
function init(location,window,sessionStorage,setInterval){
'''+js+'''
}
window.addEventListener('hashchange',navigate);
navigate();
</script></body></html>''')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',required=True,type=Path)
    dest=parser.parse_args().output.resolve()
    if dest.suffix!='.html' or dest.is_relative_to(ROOT):
        parser.error('Choose a new .html file outside this repository.')
    with TemporaryDirectory() as tmp:
        out=Path(tmp)/'site'
        routes=build(out)
        crawl(out,routes)
        edition=pack(out,routes)
        with dest.open('x',encoding='utf-8') as stream:
            stream.write(edition)
        print(f'Created {dest.name}, {dest.stat().st_size:,} bytes.')
