"""Rebuild the approved public pages locally. Never push or send a message."""
import argparse
import json
import re
import shutil
from tempfile import TemporaryDirectory
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET
from build import build, ROOT, ORIGIN, INBOX, PAGES, tr
from check import crawl, parse, require
from acceptance import validate

RELEASE='ashtra-english-20261220-2'
COPY={
 'english/contact/': 'Tell Ashlyn which skill you want to practise, your current level and two possible lesson times with your time zone. For an exam, include the test date if you know it.|Conte à Ashlyn o que deseja praticar, seu nível e dois horários possíveis com o fuso. Se for fazer uma prova, informe a data se já souber.',
 'portuguese/contact/': 'Include your current level, when you would like to start and how long you plan to study. Mention any school records you need.|Informe seu nível, quando gostaria de começar e por quanto tempo pretende estudar. Diga se precisa de documentação escolar.',
 'apply/': 'To start your application, email your name, study goals, proposed start date and number of weeks. The school will reply with the next steps. Admission requires a written offer.|Para iniciar a inscrição, envie seu nome, objetivos, data de início e número de semanas por e-mail. A escola explicará as próximas etapas. A admissão depende de uma proposta por escrito.',
 'consultation/': 'Send two possible times, your time zone, the language you prefer and your questions. Wait for the school to confirm the time and any fee before making arrangements.|Envie dois horários possíveis, seu fuso, o idioma de preferência e suas dúvidas. Aguarde a confirmação do horário e de eventual valor antes de se programar.'
}


def generate(out):
    rows=build(out)
    crawl(out,rows)
    validate(out,rows)
    (out/'routes.json').unlink()
    for r in rows:
        lang=r['language']
        path=r['route'].removeprefix('/pt-br/').lstrip('/')
        f=out/r['route'][1:]/'index.html'
        text=f.read_text().replace('content="noindex,nofollow"','content="index,follow"')
        T=lambda s:tr(s,lang)
        if path in COPY:
            block='<section class="contact-guide"><h2>'+T('What to include in your email|O que incluir no e-mail')+'</h2><p>'+T(COPY[path])+'</p>'
            block+='<p id="request-context" hidden></p><p>'+T('Leave out identity documents, medical information and payment details. Ask us for a secure channel if needed.|Não inclua documentos pessoais, informações de saúde ou dados de pagamento. Se necessário, peça um canal seguro.')+'</p>'
            block+=f'<p><a class="button" href="mailto:{INBOX}">'+T('Open email app|Abrir aplicativo de e-mail')+'</a></p></section>'
            text,n=re.subn('<form .*?</form>',lambda _:block,text,flags=re.S)
            require(n==1,path)
        if path=='privacy/':
            text=text.replace(T(PAGES[path].intro),T('When you email the school, we receive your email address and the information you choose to include. Only send what we need to answer your question.|Quando você escreve à escola, recebemos seu endereço de e-mail e as informações que você decidir incluir. Envie apenas o necessário para responder à sua dúvida.'))
        if path=='cookies/':
            for old,new in [(PAGES[path].intro,'This website uses no advertising cookies or audience tracking.|Este site não usa cookies de publicidade nem rastreamento de audiência.'),
                            (PAGES[path].sections[0][1],'The page address identifies your language and school. Calculations and review searches run on your device.|O endereço da página identifica o idioma e a escola. Os cálculos e a busca de avaliações são realizados no seu aparelho.'),
                            (PAGES[path].sections[1][1],'Your email application and external sites have their own privacy settings.|Seu aplicativo de e-mail e os sites externos têm suas próprias configurações de privacidade.')]:
                text=text.replace(T(old),T(new))
        if path in ('privacy/','cookies/'):
            from lxml import html
            doc=html.fromstring(text)
            description=doc.xpath('//meta[@name="description"]/@content')[0]
            schema=doc.xpath('//script[@type="application/ld+json"]')[0]
            data=json.loads(schema.text)
            data['description']=description
            schema.text=json.dumps(data).replace('<',r'\u003c')
            text=html.tostring(doc,encoding='unicode',doctype='<!doctype html>')
        f.write_text(text)
    js=out/'school.js'
    source=js.read_text()
    # This edition has no request form or remote transport. Display only validated calculator context.
    source=source[:source.index("const form=document.querySelector('form');")]+"""
const form=null;
const context=document.getElementById('request-context');
if (context) {
  const english=document.documentElement.dataset.school==='english';
  const units=query.get('units');
  const service=query.get('service');
  const allowed=['ielts-speaking','ielts-writing','academic-writing','university-applications','interview-preparation','advanced-communication'];
  const hints=[];
  if(english && allowed.includes(service)) hints.push(service.replaceAll('-',' ').replace('ielts','IELTS'));
  if(query.get('intent')==='quote' && /^[0-9]{1,3}$/.test(units) &&
     (english ? units>=1 && units<=100 : units>=12 && units<=50))
    hints.push(units+(english?t(' hours',' horas'):t(' weeks',' semanas')));
  if(hints.length){
    context.hidden=false;
    context.textContent=t('Mention in your email · ','Inclua no e-mail · ')+hints.join(' · ');
  }
  if(picker) picker.href=picker.pathname+location.search;
}
"""+source[source.index('// Filter the original wording'):]
    js.write_text(source)
    headers=out/'_headers'
    headers.write_text(headers.read_text().replace('  X-Robots-Tag: noindex, nofollow\n','').replace("form-action 'self'","form-action 'none'; connect-src 'none'"))
    (out/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+ORIGIN+'/sitemap.xml\n')
    (out/'release.json').write_text(json.dumps(dict(release=RELEASE,routes=len(rows),contact_email=INBOX))+'\n')
    (out/'llms.txt').write_text('# ASH-TRA\n\n> English and Brazilian Portuguese education.\n\n'+
        '\n'.join('- ['+r['title']+']('+ORIGIN+r['route']+')' for r in rows if r['kind'] not in ('article','category'))+'\n')
    with (out/'_redirects').open('a') as f:
        f.write('\n# Source and operations directories are outside the public website.\n')
        for pattern in ['project002/*','docs/*','scripts/*','partials/*','.tmp/*',
                        'AGENTS.md','README.md','ABOUT-PAGES-PLAN.md','FOUNDER-HOMEPAGE-REVIEW.md',
                        'package.json','package-lock.json','tmp2bu62pak.cjs','tmpiecjdfud.cjs','tmpirsmruu3.cjs']:
            f.write('/'+pattern+' / 302\n')
    from edition import edition
    for folder in ("edition","features"):
        shutil.copytree(ROOT/"media"/folder,out/"media"/folder,dirs_exist_ok=True)
    edition(out, rows)
    from campus import campus_headers
    campus_headers(out)
    verify(out,rows)
    from atlas import publication
    publication(out,rows,RELEASE)
    from prospectus import publish
    publish(out)
    from student_release import project
    retired=project(out)
    # Keep the bilingual institutional homepage in the same reproducible build
    # as the two school editions and all shared navigation.
    from homepage import render as render_homepage
    render_homepage(out)
    verify_homepage(out)
    from static_site import finish
    finish(out)
    from public_places import scrub as scrub_public_copy
    scrub_public_copy(out)
    verify_homepage_bundle(out)
    return retired


def verify_homepage(out):
    """Check the two parent landing pages before the final shared-site pass."""
    from lxml import html
    for path,language in (('index.html','en'),('pt-br/index.html','pt-BR')):
        doc=parse(out/path)
        main=doc.xpath('//main[@data-layout="parent-home"]')
        require(len(main)==1,path)
        sections=main[0].xpath('./section')
        require(len(sections)==8,(path,'expected eight editorial sections'))
        require(len(doc.xpath('//main//h1'))==1,(path,'expected one page heading'))
        require(doc.xpath('//html/@lang')==[language],(path,'language mismatch'))
        require(doc.xpath('//meta[@property="og:image"]/@content')==['https://ash-tra.com/media/features/longroom.webp'],(path,'social image mismatch'))
        require(doc.xpath('//meta[@name="twitter:image"]/@content')==['https://ash-tra.com/media/features/longroom.webp'],(path,'social image mismatch'))
        require(doc.xpath('//script[@type="application/ld+json"]'),(path,'missing structured data'))
        credits=main[0].xpath('.//p[@class="home-school-credit"]')
        require(len(credits)==2,(path,'missing school-photo credits'))
        for caption in credits:
            links=caption.xpath('./a')
            require(len(links)==2 and links[0].get('href','').startswith('https://commons.wikimedia.org/wiki/File:') and 'license' in links[1].get('rel','').split() and links[1].get('href','').startswith('https://creativecommons.org/licenses/'),(path,'incomplete image credit'))
        for img in main[0].xpath('.//img[@src]'):
            image=img.get('src').lstrip('/')
            require((out/image).is_file() or (ROOT/image).is_file(),(path,'missing image',img.get('src')))


def verify_homepage_bundle(out):
    """Keep the public parent homepages on the shared one-CSS, one-JS setup."""
    rules=(out/'_redirects').read_text().splitlines()
    blocked={line.split()[0] for line in rules if line.split()}
    for bundle in ('/assets/css/site.css','/assets/js/site.js'):
        require((out/bundle.lstrip('/')).is_file(),('missing public bundle',bundle))
        require(not any(pattern.endswith('/*') and bundle.startswith(pattern[:-1]) for pattern in blocked),
                ('public bundle shadowed by redirect',bundle))
    logos=[]
    for path in ('index.html','pt-br/index.html'):
        doc=parse(out/path)
        styles=doc.xpath('//link[@rel="stylesheet"]/@href')
        scripts=doc.xpath('//script[@src]/@src')
        require(len(styles)==1 and styles[0].startswith('/assets/css/site.css?'),(path,'expected one shared stylesheet',styles))
        require(len(scripts)==1 and scripts[0].startswith('/assets/js/site.js?'),(path,'expected one shared script',scripts))
        logos.extend(doc.xpath('//header//a[contains(concat(" ",normalize-space(@class)," ")," at-logo ")]/img/@src'))
    require(len(logos)==2 and logos[0]==logos[1],('parent masthead changes between languages',logos))


def verify(out,rows):
    paths={r['route'] for r in rows}
    require({e.text for e in ET.parse(out/'sitemap.xml').findall('.//{*}loc')}=={ORIGIN+p for p in paths},'Sitemap drift')
    require('noindex' not in (out/'_headers').read_text() and 'Disallow: /' not in (out/'robots.txt').read_text(),'Indexing blocked')
    require('fetch(' not in (out/'school.js').read_text(),'Unexpected form transport')
    for path in paths:
        doc=parse(out/path[1:]/'index.html')
        from PIL import Image
        root=doc.getroot() if hasattr(doc,'getroot') else doc
        locale='pt' if path.startswith('/pt-br/') else 'en'
        share='/media/features/'+root.get('data-school')+'-'+locale+'.jpg'
        for key in ['og:image','twitter:image']:
            require(doc.xpath('//meta[@name=$key or @property=$key]/@content',key=key)==[ORIGIN+share],path)
        with Image.open(out/share[1:]) as image:
            require(image.size==(1200,630),share)
        for img in doc.xpath('//picture/img/@src | //picture/source/@srcset'):
            require(img.startswith('/media/') and (out/img[1:]).is_file(),img)
        if path in ('/sitemap/','/pt-br/sitemap/'):
            expected={p for p in paths if p.startswith('/pt-br/')==(locale=='pt')}
            listed=doc.xpath('//*[@id="atlas-list"]/a/@href')
            require(set(listed)==expected and len(listed)==len(expected),path)
        require(doc.xpath('//meta[@name="robots"]/@content')==['index,follow'],path)
        require(doc.xpath('//link[@rel="canonical"]/@href')==[ORIGIN+path],path)
        from requests_ui import PATHS,active_key
        has_request=path.removeprefix('/pt-br/').lstrip('/') in PATHS
        require(len(doc.xpath('//form'))==int(has_request),path)
        require(not doc.xpath('//form[@action or @id!="study-request" or @method!="post"]'),path)
        require(doc.xpath('//script/@src')==(['/school.js','/requests.js'] if has_request else ['/school.js']),path)
        if has_request:
            require(doc.xpath('//*[@id="request-desk"]/@data-key')==[active_key()],path)
            require(('fetch(' in (out/'requests.js').read_text())==bool(active_key()),'Unexpected intake mode')
        require(doc.xpath('//a[@href=$address]',address='mailto:'+INBOX),path)
        require(not re.search(r'\b(this preview|this draft|fictional details in this preview|nesta prévia|neste rascunho)\b',doc.text_content(),re.I),path)
        for href in doc.xpath('//a/@href'):
            url=urlsplit(urljoin(ORIGIN+path,href))
            require(href.startswith(('https://commons.wikimedia.org/wiki/File:', 'https://creativecommons.org/licenses/')) or href=='mailto:'+INBOX or (url.netloc=='ash-tra.com' and url.path in paths|{'/blog/feed.xml','/campus/'}),href)
    print('Verified intermediate pages',RELEASE,len(paths),'pages')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true',help='Refresh generated files in this checkout')
    args=parser.parse_args()
    with TemporaryDirectory() as tmp:
        out=Path(tmp)/'site'
        retired=generate(out)
        from test_registry import verify as verify_release
        verify_release(out)
        if args.write:
            from static_site import LAYERS
            for name in LAYERS:
                (ROOT/name).unlink(missing_ok=True)
            for u in retired:(ROOT/u[1:]/"index.html").unlink(missing_ok=True)
            for lang in ("en","pt"):(ROOT/"media"/f"worksheet-{lang}.txt").unlink(missing_ok=True)
        for path in out.rglob('*'):
            if path.is_file():
                dest=ROOT/path.relative_to(out)
                require(dest.resolve()==dest,'Unexpected symlink')
                if args.write:
                    dest.parent.mkdir(exist_ok=True,parents=True)
                    shutil.copyfile(path,dest)
                else:
                    require(dest.is_file() and dest.read_bytes()==path.read_bytes(),('Generated file drift',str(dest)))
