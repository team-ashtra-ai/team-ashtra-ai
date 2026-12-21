"""Static navigation for all three school identities. No runtime menu fetch."""
from pathlib import Path
from html import escape as e
import json,re,shutil
HERE=Path(__file__).parent
C=json.loads((HERE/'navigation.json').read_text())
from catalog import BRAND
C['slogan']=BRAND['tagline']['en']
EMAIL=e(BRAND['email'])
WHATSAPP='https://wa.me/'+re.sub(r'\D','',BRAND['whatsapp'])
P=C['primary']
def link(label,path):
    if path in C['hidden']:return ''
    return f'<a href="{e(path)}">{e(label)}</a>'
def links(items):
    return ''.join(link(k,v) for k,v in items.items())
SERVICE_ICONS={
    'Help':'M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-4h4v4',
    'Verify':'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5',
    'Search':'m20 20-4.2-4.2M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0'
}
def service_links(items):
    return ''.join(f'<a href="{e(path)}"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="{SERVICE_ICONS[label]}"/></svg><span>{e(label)}</span></a>' for label,path in items.items())
def menus():
    """Return the one public navigation tree for every school and language."""
    return P
def logo(school):
    title={'parent':'','english':'English School','portuguese':'Portuguese School'}[school]
    subtitle=f'<small>{title}</small>' if title else ''
    home='/' if school=='parent' else '/'+school+'/'
    return f'<a class="at-logo" href="{home}"><img src="{e(BRAND["masthead"])}" width="52" height="52" alt=""><span>ASH-TRA{subtitle}</span></a>'
NOTICE_ICONS = {
    'message':'M4 4h16v12H9l-5 4z M8 9h8 M8 12h5',
    'clock':'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2',
    'exam':'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16l2 2 4-4',
    'school':'M2 9l10-6 10 6H2z M5 12v6 M12 12v6 M19 12v6 M3 21h18',
    'person':'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0',
    'calculator':'M5 2h14v20H5z M8 6h8v3H8z M9 13h.5m5 0h.5 M9 17h.5m5 0h.5',
    'mail':'M2 5h20v14H2z M2 6l10 8 10-8',
    'quote':'M3 17v-5q0-6 6-6v3q-3 0-3 4h3v5H3z M14 17v-5q0-6 6-6v3q-3 0-3 4h3v5h-6z',
    'book':'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    'globe':'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h18 M12 3q-8 9 0 18 8-9 0-18',
    'prev':'M15 5l-7 7 7 7', 'next':'M9 5l7 7-7 7',
    'pause':'M9 6v12 M15 6v12', 'play':'M8 5l10 7-10 7z',
    'dismiss':'M6 6l12 12 M6 18 18 6'
}

def announcement_bar(lang='en'):
    notice=C.get('notice')
    if not notice or not notice['items']:return ''
    def icon(name):
        return f'<svg class="icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="{NOTICE_ICONS[name]}"/></svg>'
    items=sorted(notice['items'],key=lambda item:item.get('priority',0),reverse=True)
    slides=[]
    fallback=next((item for item in items if not item.get('start') and not item.get('expiry')),None)
    for item in items:
        text,cta=item[lang]
        dates=''.join(f' data-{key}="{e(item[key])}"' for key in ('start','expiry') if item.get(key))
        # Only an evergreen notice can be shown before the browser checks dates.
        active=item is fallback
        slides.append(f'<div class="at-story" aria-hidden="{str(not active).lower()}"{dates}><span>{icon(item["icon"])}<span>{e(text)}</span></span>{link(cta,item["url"])}</div>')
    return f'''<div class="at-alert" role="region" aria-label="Announcements" data-interval="{int(notice.get('intervalSeconds',12))}">
<div class="at-stories">{''.join(slides)}</div>
<button type="button" data-dismiss hidden aria-label="Dismiss announcement">{icon('dismiss')}</button>
<span class="at-feedback" role="status"></span></div>'''

def header(school):
    s='<header class="at at-head">'+announcement_bar()
    utility={'Help':C['tools']['Help'],'Verify':C['tools']['Verify'],'Search':C['tools']['Search']}
    s+='<nav class="at-util" aria-label="School services"><div class="at-utility-links">'+service_links(utility)+'</div><div class="at-language-switch" aria-label="Reading language"><a href="#reading-language" data-reading-switch aria-label="Switch reading language" title="Switch reading language"></a></div><details class="at-account"><summary><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0"/></svg><span>Student Area</span></summary><div>'+links(C['login'])+'</div></details></nav>'
    s+='<div class="at-base">'+logo('parent')+'<a class="at-fallback" href="#at-menu">Menu</a><button class="at-toggle" type="button" hidden aria-controls="at-menu" aria-expanded="false">Menu</button><nav id="at-menu" aria-label="Main">'+link('Home','/')
    for title,groups in menus().items():
        url=next(iter(next(iter(groups.values())).values()))
        s+='<div class="at-group">'+link(title,url)+f'<details><summary aria-label="{e(title)} links"></summary><div class="at-panel at-{min(4,len(groups))}">'
        for name,items in groups.items():
            s+=f'<div><b>{e(name)}</b>{links(items)}</div>'
        s+='</div></details></div>'
    cta='Book'
    return s+f'<a class="quick-contact" href="/contact/"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h18v14H3zM3 6l9 7 9-7"/></svg><span>Contact</span></a><a class="at-action" href="/{cta.lower()}/"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 3h14v18H5zM8 7h8M8 11h8M8 15h5"/></svg><span>{cta}</span></a><a class="at-mobile-whatsapp" href="{WHATSAPP}" target="_blank" rel="noopener">WhatsApp</a></nav></div></header>'
def footer(credits):
    def icon(path):
        return f'<svg class="icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="{path}"/></svg>'

    book=icon('M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21')
    tag=icon('M2 13L13 2H22V11L11 22ZM17 7h.1')
    mail=icon('M2 5H22V19H2ZM2 6L12 14L22 6M2 19L9 12M22 19L15 12')
    chat=icon('M6 18L4 22L11 20C25 21 26 3 12 3C1 3 -1 13 6 18ZM8 12h.2M12 12h.2M16 12h.2')
    send=icon('M2 10L22 2L14 22L11 13ZM11 13L22 2')
    globe=icon('M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M2 12H22M12 2Q3 12 12 22Q21 12 12 2')
    s=f"""<footer class="at at-foot"><div class="at-inner">
<div class="at-sign">{logo('parent')}
<h2>Online Language <em>Schools</em></h2>
<p>Personalised English and Brazilian Portuguese lessons for adults worldwide, including IELTS and CELPE-Bras preparation.</p>
<div class="at-shortcuts">
<a href="/reviews/">{book}<span>Read student reviews</span></a>
<a href="/pricing/">{tag}<span>View pricing</span></a>
</div>
<p class="at-proof"><span aria-hidden="true">★★★★★</span> <strong>Hundreds of student reviews</strong><br>Discover what students have shared about learning with Ashlyn.</p>
</div>
<div class="at-columns">
<div class="at-contact">
<div><h2>Get <em>in touch</em></h2>
<p>Preparing for an exam, moving abroad or looking to speak with more confidence? Let’s talk about your goals.</p></div>
<div class="at-contacts">
<a href="mailto:{EMAIL}">{mail}<span>Email us</span><span>{EMAIL}</span></a>
<a href="{WHATSAPP}" target="_blank" rel="noopener">{chat}<span>WhatsApp</span><span>Start a conversation</span></a>
<a href="/contact/">{send}<span>Enquiries</span><span>Send us a message</span></a>
<div>{globe}<span>Based in Ireland and Brazil</span><span>Teaching online worldwide</span></div>
</div></div>
<div><h2><em>Explore</em> ASH-TRA</h2>
<nav class="at-dir" aria-label="Site directory">"""
    for group,items in C['directory'].items():
        s+=f'<details><summary>{e(group)}</summary>{links(items)}</details>'
    return s+f"""</nav></div></div>
<div class="at-bottom"><div>© 2012–<span data-copyright-year>2026</span> ASH-TRA<br><span>Registered business in Brazil</span> · CNPJ {e(BRAND["cnpj"])}</div>
{links(C['bottom'])}</div>{credits}</div></footer>"""

def apply(out):
    directory={}
    for name,group in C['campus'].items():
        directory[name]={}
        for label,url in group.items():
            pane=None
            if url.startswith('/portal/'):
                page=(out/url[1:]/'index.html').read_text()
                pane=re.search('data-entry="(.*?)"',page)[1]
                if pane in ('profile','settings'):pane='help'
            directory[name][label]=[url,pane]
    app=HERE/'campus-app.js'
    dest=out/'campus/campus.js'
    dest.parent.mkdir(exist_ok=True)
    marker='// ASH-TRA student directory'
    source=app.read_text().rstrip()
    widget=(HERE/'campus-directory.js').read_text().replace('__GROUPS__',json.dumps(directory,ensure_ascii=False))
    from bilingual import labels
    labels=labels.copy()
    for item in C.get('notice',{}).get('items',[]):
        labels.update(zip(item['en'],item['pt']))
    widget=widget.replace('__CAMPUS_LABELS__',json.dumps(labels,ensure_ascii=False,separators=(',',':')))
    dest.write_text(source+chr(10)+marker+chr(10)+widget)
    shutil.copyfile(HERE/'navigation.js',out/'navigation.js')
    css=(HERE/'navigation.css').read_text().replace('__MASTHEAD__', BRAND['masthead'])
    (out/'navigation.css').write_text(css)
    paths=re.findall('<loc>https://ash-tra.com(/.*?)</loc>',(out/'sitemap.xml').read_text())
    for path in paths+['/403/','/404/','/500/','/report/','/maintenance/']:
        if path.startswith('/pt-br/'):continue
        file=out/path[1:]/'index.html'
        src=file.read_text()
        school='english' if path.startswith(('/english/','/reviews/','/school/teachers/ashlyn/','/testimonials/','/success-stories/')) else 'portuguese' if path.startswith('/portuguese/') else 'parent'
        credit=re.search(r'<details class="wrap credits">.*?</details>',src,re.S)
        src=re.sub('<header[^>]*>.*?</header>',lambda _:header(school),src,count=1,flags=re.S)
        src=re.sub('<footer[^>]*>.*?</footer>',lambda _:footer(credit[0] if credit else ''),src,count=1,flags=re.S)
        src=src.replace('<body>','<body id="top">')
        if '/navigation.js' not in src:src=src.replace('</head>','<link rel="stylesheet" href="/navigation.css"><script defer src="/navigation.js"></script></head>')
        if 'id="calculator"' in src and 'id="language"' not in src:src=src.replace('href="#reading-language" data-reading-switch','id="language" href="#reading-language" data-reading-switch',1)
        file.write_text(src)
if __name__=='__main__':apply(HERE.parent)
