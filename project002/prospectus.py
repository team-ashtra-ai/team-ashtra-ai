"""Render public English pages from the brief registry and the English-only source."""
from pathlib import Path
from html import escape as esc
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from lxml import html
import json
import re
from localized_sections import SOURCE, render as supplement
from inventory228 import HERE, ROOT, SPEC, ALIAS, path, local, public
from build import ORIGIN
from discovery import metadata, pathway, archive

def key(i):
    return f'page.{i:03d}.'

def route(i):
    return SPEC[i]['requested'].replace('{teacher-slug}', 'ashlyn')

def private(i):
    return 180 <= i <= 209

def brand(i):
    if 62 <= i <= 83 or i in (19,20,21,33):
        return 'english'
    if 84 <= i <= 99 or i in (125,135):
        return 'portuguese'
    return 'parent'

def info(i):
    intro=SOURCE[key(i)+'opening']
    return intro['heading'],intro['paragraphs'][0],brand(i)

MOVED={path(i):route(i) for i in ALIAS}
REVERSE={v:k for k,v in MOVED.items()}
LABELS={1:'Home',2:'About',6:'Values',28:'Our school',36:'All courses',62:'English School',84:'Portuguese School',100:'Journal',103:'Resources',123:'Admissions',141:'Student services',25:'Contact',221:'Site Atlas',222:'Search'}
DIRECT={'/english/contact/':'English enquiries','/portuguese/contact/':'Portuguese enquiries','/blog/feed.xml':'Article feed'}
MENU=[
    ('About',[2,3,6,28,29,33,20,25]),
    ('Schools',[62,84,32,35,14]),
    ('Courses',[36,39,64,76,86,96,12]),
    ('Resources',[103,100,112,115,118,168]),
    ('Admissions',[123,125,134,130,141,171,25])
]
def anchor(to,label=None,cls=''):
    to=str(to)
    if to.isdigit():
        num=int(to)
        to=route(num)
        label=label or LABELS.get(num) or info(num)[0]
    if not label:
        label=DIRECT[to] if to in DIRECT else info(next(k for k in SPEC if route(k)==to))[0]
    assert to.startswith('/') and not to.startswith('//')
    style=f' class="{cls}"' if cls else ''
    return f'<a{style} href="{esc(to)}">{esc(label)}</a>'

def header(source,school=None,current=None):
    head=re.search('<header>.*?</header>',source,re.S)[0]
    rail=''
    for title,items in MENU:
        rail+=f'<details name="navigation"><summary>{title}</summary><div>'+''.join(anchor(t) for t in items)+'</div></details>'
    rail='<nav class="rail" aria-label="Main">'+rail+'</nav>'
    head=re.sub('<nav class="rail".*?</nav>',lambda m:rail,head,flags=re.S)
    if school:
        # Use the same identity and local links on new and established school pages.
        label=school.title()+' School'
        head=re.sub(r'(<span class="signature">.*?<small>).*?</small>',lambda m:m[1]+label+'</small>',head,count=1,flags=re.S)
        entries=([(62,"English School"),(64,"IELTS"),(76,"Academic"),(78,"Business"),(82,"Interviews"),(33,"Ashlyn"),(20,"Reviews"),(12,"Fees"),('/english/contact/',"Enquire")] if school=='english' else
                 [(84,"Portuguese School"),(86,"Getting started"),(91,"Daily life"),(88,"Immigration"),(96,"Celpe-Bras"),(99,"Records"),(12,"Fees"),('/portuguese/contact/',"Enquire")])
        items=''.join(anchor(x,name).replace('<a ', '<a aria-current="page" ' if current==(route(x) if isinstance(x,int) else x) else '<a ') for x,name in entries)
        bar=f'<nav class="sub" aria-label="{label}"><div class="wrap">{items}</div></nav><details class="school-menu"><summary>{label}</summary><nav class="wrap" aria-label="{label}">{items}</nav></details>'
        head=re.sub(r'<nav class="sub".*?(?=<details class="edition-menu")','',head,flags=re.S)
        head=head.replace('<details class="edition-menu">',bar+'<details class="edition-menu">')
    else:
        head=re.sub(r'<nav class="sub".*?(?=<details class="edition-menu")','',head,flags=re.S)
        head=re.sub(r'(<span class="signature">.*?<small>).*?</small>',lambda m:m[1]+'Languages</small>',head,count=1,flags=re.S)
    panels=[('Quick links',[1,222,221,25,134,12,141]),('Schools and courses',[62,84,36,39,64,76,86,96]),('About ASH-TRA',[2,3,6,28,29,32,33,20]),('Reading and resources',[103,100,112,115,118,168]),('Admissions and support',[123,124,125,130,143,153,171,24])]
    overlay=''.join('<strong class="menu-label">'+name+'</strong>'+''.join(map(anchor,ids)) for name,ids in panels)
    head=re.sub('(<nav aria-label="Menu">).*?</nav>',lambda m:m[1]+overlay+'</nav>',head,flags=re.S)
    return head

def fixlinks(source):
    def replacement(m):
        return m[1]+MOVED.get(m[2],m[2])
    return re.sub(r'(href="(?:https://ash-tra\.com)?)(/[^"?#]*)',replacement,source)

def asset(out,registry,i,part,w,h,subject):
    stem=route(i).strip('/').replace('/','-') or 'home'
    serial=len(registry)+1
    src=f'/assets/pages/{i:03d}-{stem}/{stem}-{part}-{serial:04d}.svg'
    f=out/src[1:]
    f.parent.mkdir(exist_ok=True,parents=True)
    f.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><rect width="100%" height="100%" fill="#000"/></svg>\n')
    registry.append(dict(number=serial,brief=i,page=route(i),section=part,url=src,width=w,height=h,alt='',futureSubject=subject))
    return f'<img class="plate" src="{src}" alt="" width="{w}" height="{h}" aria-hidden="true">'

def family(i):
    if i in (1,28,62,84):return 'coverstory'
    if i in (3,8,26,29,31,126,137,140):return 'chronology'
    if i in (20,24,36,100,102,103,104,118,143,148,171,221,222):return 'catalogue'
    if i in (12,25,106,115,125,127,128,129,130,131,134,135,136,153,157,158,168,169,213,223):return 'appointment'
    if i>=224:return 'recovery'
    if 37<=i<=99 and i not in (63,85,98,99):return 'course'
    if i in (2,5,7,10,19,21,22,33,63,85,101):return 'profile'
    if i>=123:return 'reference'
    return 'feature'

def chapter(i):
    if 64<=i<=73:return 'IELTS',64
    if 28<=i<=35 and i!=33:return 'Academic life',28
    if 123<=i<=140:return 'Admissions',123
    if 153<=i<=156:return 'Student records',141
    if 141<=i<=158:return 'Student services',141
    if i>=224:return 'School services',171
    if 210<=i<=220:return 'School policies',143
    if i in (12,131,132,133,176,177,178,179):return 'Tuition & fees',12
    if i in (19,20,21,33):return 'English School',62
    if 159<=i<=170:return 'Resources',103
    if i==1:return 'ASH-TRA · Ireland and Brazil',1
    if i in (2,3,4,5,6,7,8):return 'About ASH-TRA',2
    if i in (9,10,14,15,16,17,18):return 'People and credentials',2
    if i in (37,38,39,40,41,42):return 'Course formats',36
    if 43<=i<=52:return 'Study, travel and work',36
    if 53<=i<=59:return 'Individual language skills',36
    if 88<=i<=90:return 'Settling in Brazil',84
    if 93<=i<=95:return 'Work and study in Brazil',84
    if i in (98,99):return 'Portuguese School · Records',84
    if i in (112,113,114,115,116,117,118,119,120):return 'Exams and assessment',112
    if i in (121,122):return 'School records',141
    from atlas import group,GROUPS
    name,_,hub=GROUPS[group(path(i))]
    return name,hub

REVIEWS={r['id']:r for r in json.loads((HERE/'english-reviews.json').read_text())}
QUOTES={1:{4:'005'},4:{4:'005'},19:{1:'311',2:'162',3:'165'},21:{1:'162',2:'164'},33:{4:'005'},62:{4:'164'},68:{4:'162'},83:{2:'165'}}
def review(i,n):
    code=QUOTES.get(i,{}).get(n)
    if not code:return ''
    r=REVIEWS['ash-'+code]
    return f'<figure class="voice"><blockquote>{esc(r["text"])}</blockquote><figcaption>{esc(r["name"])} · {anchor(20,"English student reviews")}</figcaption></figure>'

def contents(doc,i):
    """Reuse working form, pricing, assessment, library, review and support components."""
    parts=[]
    def collect(expr):
        for node in doc.xpath('//main/'+expr):
            parts.append(html.tostring(node,encoding='unicode',method='html',with_tail=False))
    collect('*[@class="finder" or @class="review-browser" or @class="practice"]')
    if i==128:
        parts.append("""<section class="calendar" id="calendar" hidden><h2>Propose a weekday</h2>
<p>Choose a date in Brasília time. The calendar shows weekdays only for requests. Staff check holidays and existing bookings before agreeing a time.</p>
<div class="calendar-actions"><button type="button" class="previous" aria-label="Previous month">Previous</button>
<button type="button" class="next" aria-label="Next month">Next</button>
<button type="button" class="calendar-view" aria-pressed="false">List view</button></div>
<h3 aria-live="polite"></h3><div class="month-days"></div></section>""")
    collect('*[@class="lab" and string-length(@data-task)>0]')
    collect('a[@download]')
    if i in (128,129,130,134,136):
        collect('div[@class="tool-links" and a[@class="planner"]]')
    if i in (125,135):
        intent='application' if i==125 else 'consultation'
        parts.append('<nav class="pathways" aria-label="Choose the school">'+anchor('/english/contact/?intent='+intent,'English with Ashlyn')+'<a href="#request-desk">Brazilian Portuguese</a></nav>')

    if i in (210,211,212,216):
        collect('/*[@id="policy-main"]')
        collect('*[@class="lab" and @data-task=""]')
    if i in (125,135):
        collect('/div[@id="application-form" or @id="consultation-form"]')
    if i==221:collect('/div[@id="details"]')
    if i==24:
        collect('*[@class="filters"]')
        collect('/div[@id="faq-main"]')
    if i in (1,24):
        for node in doc.xpath('//main/section[@class="lab" and .//details]'):
            parts.append(html.tostring(node,encoding='unicode',method='html',with_tail=False))
    if i in (160,163,164,168):
        if i==160:parts.append(supplement(i,False))
        if i in (163,164):
            from atlas import TEXT
            parts.append('<details><summary>From the study collection</summary><p>'+esc(TEXT[i][2])+'</p><p>'+esc(TEXT[i][-3])+'</p></details>')
        if i==168:
            parts.append('<details><summary>From the IELTS practice archive</summary>'+supplement(69,False)+supplement(70,False)+'</details>')
    if i==24:parts.append('<p>'+anchor('/english/faq/','English School questions and answers')+'</p>')
    if i==19:parts.append('<nav class="sources" aria-label="Choose a programme">'+anchor(136,'First lesson')+anchor(68,'IELTS Speaking')+anchor(83,'Conversation')+'</nav>')
    if i==64:parts.append('<nav class="pathways" aria-label="IELTS papers">'+''.join(anchor(x,s) for x,s in zip(range(67,71),['Writing','Speaking','Reading','Listening']))+'</nav>')

    return ''.join(parts)

def references(doc,i):
    links={a.get('href'):a.text_content().strip() for a in doc.xpath('//main//a[starts-with(@href,"https://")]') if not any(x in a.get('href') for x in ('wikimedia','creativecommons','wikipedia'))}
    if i in (112,119):
        links.update({'https://ielts.org/take-a-test':'IELTS','https://www.cambridgeenglish.org/exams-and-tests/':'Cambridge English','https://www.ets.org/toefl.html':'TOEFL · ETS','https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/celpe-bras':'Celpe-Bras · Inep'})
    if i==114:links['https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions']='Council of Europe · CEFR'
    if i in (14,33):links['https://www.cambridgeenglish.org/teaching-english/teaching-qualifications/celta/']='Cambridge English · CELTA'
    if 64<=i<=73:
        links['https://ielts.org/take-a-test/test-types/ielts-academic-test']='IELTS Academic · official format'
        links['https://ielts.org/take-a-test/test-types/ielts-general-training-test']='IELTS General Training · official format'
    if i in (88,89,90,98,99):
        links['https://www.gov.br/mj/pt-br/assuntos/seus-direitos/migracoes/naturalizacao/o-que-e-naturalizacao/naturalizacao-ordinaria/ter-capacidade-de-se-comunicar-em-lingua-portuguesa']='Ministry of Justice · language evidence for naturalisation'
    if not links:return ''
    return '<nav class="sources" aria-label="External references"><strong>Official guidance</strong>'+''.join(f'<a href="{esc(url)}">{esc(title)}</a>' for url,title in links.items())+'</nav>'

def related(i):
    links=SOURCE[key(i)+'action']['related']
    return '<nav class="connections" aria-label="Related information">'+''.join(anchor(num) for num in links)+'</nav>'

def hero(out,registry,i,cta,tools):
    title,lead,b=info(i)
    kind=family(i)
    name,hub=chapter(i)
    crumb=''
    if i>1:
        items=[anchor(1)]
        if 65<=i<=73:items.append(anchor(62))
        if hub!=i and hub!=1:items.append(anchor(hub))
        crumb='<nav class="trail" aria-label="Breadcrumb">'+''.join(items)+'</nav>'
    scene={'parent':'Library interiors and architectural detail','english':'Ireland · Atlantic coast in evening light','portuguese':'Brazil · mountain scenery and native forest'}[b]
    if i==33:scene='Approved professional portrait of Ashlyn only'
    if i in (12,25,123,125,134,135):scene='Study desk and appointment book'
    image=asset(out,registry,i,'hero',1920,1000 if kind in ('coverstory','profile','course') else 640,scene)
    primary=anchor(cta['target'],cta['heading'],'invitation')
    if i==1:primary=anchor(62,'English School','invitation')+anchor(84,'Portuguese School','invitation')
    if i in (25,175,176):primary=''
    if tools and kind in ('catalogue','appointment'):
        primary=''
    opening=esc(title)
    if i in (1,62,84):
        first,last={1:('Language for the','life you’re building'),62:('English','with Ashlyn'),84:('Portuguese','for life in Brazil')}[i]
        opening=first+' <em>'+last+'</em>'
    return f'''{crumb}<div class="front" data-content-id="{key(i)}opening">{image}
<div class="mast"><p class="rubric">{esc(name)}</p><h1>{opening}</h1></div>
<div class="lead"><p>{esc(lead)}</p><div class="actions">{primary}</div></div></div>'''

def render(out,registry,i,source):
    doc=html.fromstring(source)
    title,lead,b=info(i)
    original=path(i)
    u=route(i)
    url=ORIGIN+u
    cta=SOURCE[key(i)+'action']
    kind=family(i)
    search_titles={1:'Online English and Brazilian Portuguese for adults',33:'Meet Ashlyn, English teacher and IELTS tutor',62:'Online English lessons with Ashlyn',84:'Online Brazilian Portuguese lessons for adults',125:'Apply for English or Brazilian Portuguese tuition',12:'English and Portuguese tuition fees in US dollars',20:'Student reviews of English lessons with Ashlyn',25:'Contact our English and Portuguese schools'}
    display=search_titles.get(i,title)+' · ASH-TRA'
    lang=local(original,True)
    alternates='' if not public(i) else ''.join(f'<link rel="alternate" hreflang="{l}" href="{v}">' for l,v in [('en',url),('pt-BR',ORIGIN+lang),('x-default',url)])
    status='index,follow' if public(i) else 'noindex,nofollow'
    request='<script defer src="/requests.js"></script>' if i in (125,135) else ''
    if i in (19,128,129,130,134):request+='<script defer src="/prospectus.js"></script>'
    share=ORIGIN+'/media/features/'+b+'-en.jpg'
    s=f'''<!doctype html><html lang="en" data-school="{b}" data-page="edition" data-brief="{i}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(display)}</title><meta name="description" content="{esc(lead)}"><meta name="robots" content="{status}">
<link rel="canonical" href="{url}">{alternates}
<meta property="og:type" content="website"><meta property="og:site_name" content="ASH-TRA"><meta property="og:title" content="{esc(display)}"><meta property="og:description" content="{esc(lead)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{share}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/school.css"><link rel="stylesheet" href="/prospectus.css"><link rel="icon" href="/media/favicon-32.png">
<script defer src="/school.js"></script>{request}</head>
<body><a class="skip" href="#main">Skip to content</a>{header(source,b if b!="parent" else None,u)}
<main class="wrap prospect {kind}" id="main" tabindex="-1">'''
    tools=contents(doc,i)
    s+=hero(out,registry,i,cta,tools)
    if 65<=i<=73:
        s+='<nav class="pathways" aria-label="Related IELTS services">'+''.join(anchor(x,n) for x,n in [(67,'Writing'),(68,'Speaking'),(69,'Reading'),(70,'Listening'),(71,'Mock assessment')] if x!=i)+'</nav>'

    early=kind in ('catalogue','appointment') and bool(tools)
    if tools:
        tools='<div class="reader" id="options">'+tools+'</div>'
    if early:s+=tools
    if i in (1,28,62,84,11,25,123,175,176,172,173,174,32,9):
        match={1:[64,86,33,12],28:[62,84,29,32],62:[64,76,82,83],84:[86,88,96,99],11:[39,116,61,153],32:[33,130,84],9:[33,84,141]}.get(i)
        if match:s+='<nav class="pathways" aria-label="Popular destinations">'+''.join(anchor(x) for x in match)+'</nav>'
        else:
            intent={123:'application',176:'quote',172:'support',173:'support',174:'support'}.get(i,'contact')
            s+='<nav class="pathways" aria-label="Enquire by school">'+anchor('/english/contact/?intent='+intent,'Write to Ashlyn · English')+anchor('/portuguese/contact/?intent='+intent,'Portuguese enquiry')+'</nav>'
    sections=[(k,v) for k,v in SOURCE.items() if k.startswith(key(i)+'section.')]
    if i==19:
        s+='<label data-review-category hidden>Choose an experience<select><option value="">All comments</option><option value="1">First appointment</option><option value="2">IELTS</option><option value="3">Conversation</option></select></label>'
    s+='<div class="chapters">'
    sections.sort(key=lambda pair:int(pair[0].split('.')[-1]))
    for n,(k,v) in enumerate(sections,1):
        side=review(i,n)
        if kind in ('coverstory','profile','feature') and n==2:
            side+=asset(out,registry,i,'section-02',1000,1240,'Study materials · '+v['heading'])
        counter=f'<span class="folio" aria-hidden="true">{n:02}</span>'
        text=''.join('<p>'+esc(p)+'</p>' for p in v['paragraphs'])
        s+=f'<section class="chapter" id="chapter-{n}" data-content-id="{k}">{counter}<h2>{esc(v["heading"])}</h2><div class="prose">{text}{side}</div></section>'
    s+='</div>'+references(doc,i)
    if not early:s+=tools
    s+=pathway(i)
    s+=f'<div class="finish" data-content-id="{key(i)}action">'+anchor(cta['target'],cta['heading'],'destination')+related(i)+'</div></main>'
    s+=source[source.index('<footer>'):]
    # Keep existing fragment links usable after replacing old article layouts.
    ids=set(html.fromstring(s).xpath('//@id'))
    for target in doc.xpath('//main//*[@id]/@id'):
        if target in ids:continue
        n=1
        if re.fullmatch('part-[0-9]+',target):
            n=max(1,min(int(target[5:]),len(sections)))
        elif target not in ('student-reviews','content','about-main','articles','schools','contact-form','services','details','explore','support-main'):
            continue
        token=f'id="chapter-{n}" data-content-id="{key(i)}section.{n}">'
        if target=='student-reviews' and 'class="voice"' in s:token='<figure class="voice">'
        if target in ('articles','contact-form') and tools:token='<div class="reader" id="options">'
        s=s.replace(token,token+f'<span class="fragment" id="{target}"></span>',1)
    return s


def campus_page(out,registry,i,view):
    title,lead,_=info(i)
    source=(ROOT/'campus/index.html').read_text()
    source=source.replace('<html lang="en">',f'<html lang="en" data-entry="{esc(view)}" data-brief="{i}">')
    source=re.sub('<title>.*?</title>',lambda m:f'<title>{esc(title)} · ASH-TRA Campus</title><meta name="description" content="{esc(lead)}"><link rel="canonical" href="{ORIGIN+route(i)}">',source)
    source=re.sub('<h1 id="title">.*?</h1>',lambda m:f'<h1 id="title">{esc(title)}</h1>',source)
    source=re.sub('<p id="intro">.*?</p>',lambda m:f'<p id="intro">{esc(lead)}</p>',source)
    image=asset(out,registry,i,'access',900,1200,'Library shelves · private Campus')
    source=re.sub('<figure>.*?</figure>',lambda m:'<figure>'+image+'</figure>',source,count=1,flags=re.S)
    return source

def publish(out):
    from atlas import PORTAL,file
    import shutil
    registry=[]
    shutil.copyfile(HERE/'prospectus.js',out/'prospectus.js')
    shutil.copyfile(HERE/'prospectus.css',out/'prospectus.css')
    urls=ET.parse(out/'sitemap.xml')
    en=[n.text.removeprefix(ORIGIN) for n in urls.findall('.//{*}loc') if not n.text.startswith(ORIGIN+'/pt-br/')]
    for element in urls.iter():
        if element.tag.endswith('loc'):
            old=element.text.removeprefix(ORIGIN)
            element.text=ORIGIN+MOVED.get(old,old)
        if 'href' in element.attrib:
            old=element.get('href').removeprefix(ORIGIN)
            element.set('href',ORIGIN+MOVED.get(old,old))
    urls.write(out/'sitemap.xml',encoding='utf-8',xml_declaration=True)
    for i in SPEC:
        dest=file(out,route(i))
        dest.parent.mkdir(exist_ok=True,parents=True)
        if private(i):
            dest.write_text(campus_page(out,registry,i,PORTAL[i-180]))
            continue
        old=file(out,path(i))
        source=fixlinks(render(out,registry,i,old.read_text()))
        if public(i):source=metadata(source,i)
        dest.write_text(source)
        if route(i)!=path(i):
            old.write_text(source.replace('content="index,follow"','content="noindex,follow"'))
            other=file(out,local(path(i),True))
            other.write_text(fixlinks(other.read_text()))
        if i==224:(out/'404.html').write_text(source)
    for u in set(en)-set(map(path,SPEC)):
        old=file(out,u)
        s=old.read_text()
        s=re.sub('<header>.*?</header>',lambda m:header(s,u.split("/")[1] if u.startswith(("/english/","/portuguese/")) else None,u),s,count=1,flags=re.S)
        old.write_text(archive(fixlinks(s.replace('</head>','<link rel="stylesheet" href="/prospectus.css"></head>'))))
    directory=['# ASH-TRA','','> English and Brazilian Portuguese tuition for adults.','']
    for address in sorted(en):
        canonical=MOVED.get(address,address)
        for u in (canonical,local(address,True)):
            title=html.parse(file(out,u)).xpath('//title/text()')[0].split(' · ASH-TRA')[0]
            directory.append(f'- [{title}]({ORIGIN+u})')
    (out/'llms.txt').write_text('\n'.join(directory)+'\n')
    rules=out/'_redirects'
    protected={route(i) for i in SPEC if private(i)}
    skip=protected|set(REVERSE)
    rules.write_text('/school/teachers/ashlyn-merrigan/ /school/teachers/ashlyn/ 301\n'+''.join(line for line in rules.read_text().splitlines(True) if line.split()[0] not in skip))
    headers=out/'_headers'
    h=headers.read_text()
    policy=h.split('/campus/*')[1]
    prefixes=sorted({'/'+u.split('/')[1]+'/*' if u.startswith(('/portal/','/payment/')) else u+'*' for u in protected})
    headers.write_text(h+''.join(p+policy for p in prefixes))
    index={'rights':'Black SVG layout placeholders created for ASH-TRA. Decorative only. No external photography. Future subjects require separate selection and licensing.','slots':registry}
    (out/'project002').mkdir(exist_ok=True)
    (out/'project002/asset-slots.json').write_text(json.dumps(index,ensure_ascii=False,indent=2)+'\n')
