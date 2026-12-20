"""Publish the bilingual expansion after validating the retained foundation."""
from localized_sections import render as additional_sections
import json,re
from html import escape as e
from xml.etree import ElementTree as ET
from lxml import html
from urllib.parse import urlsplit, urljoin
from inventory228 import HERE,ROOT,SPEC,ALIAS,local,path,public
from edition import FEATURES, PHOTOS
from build import ORIGIN
from workshops import widgets

GROUPS=[
 ('The school','A escola',2),('Courses','Cursos',36),('English School','Escola de inglês',62),
 ('Portuguese School','Escola de português',84),('Reading & events','Leituras e eventos',100),
 ('Exams & assessment','Exames e avaliação',112),('Admissions','Admissões',123),
 ('Student services','Serviços ao aluno',141),('Practice','Prática',159),
 ('Help & fees','Ajuda e valores',171),('Policies','Políticas',210),('Site Atlas','Atlas do site',221)]
PORTAL=['login','register','reset','schedule','profile','schedule','schedule','schedule','help','records','records','tasks','tasks','tasks','records','records','records','records','help','settings','records','records','records','schedule','help','schedule','help','verify','subscription','unsubscribe']
TEXT={}
for source in ('desk','studio'):
    for line in (HERE/(source+'.txt')).read_text().splitlines():
        i,*fields=line.split('|')
        assert int(i) not in TEXT and len(fields) in (7,9)
        TEXT[int(i)]=fields
IDS={path(i):i for i in SPEC}
MEDIA=PHOTOS|FEATURES
def file(out,url):return out/url.strip('/')/'index.html'
def group(u):
    i=IDS.get(u,0)
    if i:return max(j for j,(_,_,k) in enumerate(GROUPS) if k<=max(i,2))
    if u.startswith('/blog/'):return 4
    if u.startswith('/english/'):return 2
    if u.startswith('/portuguese/') or u in ('/study/','/brazil/','/prices/','/process/'):return 3
    return 9 if u=='/payments/' else 0

def campus(i,pt):
    return '/campus/?'+('lang=pt&' if pt else '')+'view='+PORTAL[i-180]

def publication(out,rows,release):
    archive={}
    from workshops import download
    for i,base in [(106,"worksheet"),(143,"handbook")]:
        for pt in (False,True):
            (out/"media"/(base+("-pt" if pt else "-en")+".txt")).write_text(download(i,pt))
    for r in rows:
        pt=r['language']=='pt-BR'
        u=r['route'][6:] if pt else r['route']
        s=file(out,r['route']).read_text()
        s=s.replace('Compare the schools','Our schools').replace('Compare as escolas','Nossas escolas')
        archive[u,pt]=s
    rd=lambda name:(HERE/name).read_text()
    for ext in ('js','css'):
        with (out/('school.'+ext)).open('a') as f:f.write('\n'+rd('atlas.'+ext))
    rules=(out/'_redirects').read_text().replace('/services/* /study/ 301','/services/:item /study/ 301')
    # Exact legacy links redirect to the established canonical pages.
    for pt in [False,True]:
        for i in ALIAS:
            if i!=33:rules+=f"{local(SPEC[i]['requested'],pt)} {local(path(i),pt)} 301\n"
        for i in range(180,210):
            rules+=f'{local(path(i),pt)} {campus(i,pt)} 302\n'
    # Cloudflare treats rules after the first wildcard as dynamic. Put exact
    # redirects first so private handoffs never exhaust the dynamic quota.
    lines=[row for row in rules.splitlines() if row.startswith('/')]
    static=[row for row in lines if not re.search(r'[:*]',row.split()[0])]
    dynamic=[row for row in lines if row not in static]
    assert len(static)<=2000 and len(dynamic)<=100
    (out/'_redirects').write_text('\n'.join(static+dynamic)+'\n')
    (out/'_headers').write_text((out/'_headers').read_text().replace('  ! Content-Security-Policy','  X-Robots-Tag: noindex, nofollow\n  ! Content-Security-Policy'))
    urls=set()
    for pt in [False,True]:
        def L(en,br):return br if pt else en
        def link(u):return local(path(u) if isinstance(u,int) else u,pt)
        def anchor(u,label=None,extra=''):
            if isinstance(u,int):u=path(u)
            return f'<a href="{link(u)}"{extra}>{e(label or index[u][0])}</a>'
        def name(u):return GROUPS[group(u)][int(pt)]
        index={}
        for (u,b),s in archive.items():
            if b!=pt:continue
            d=html.fromstring(s)
            title=' '.join(d.xpath('//h1')[0].text_content().split())
            index[u]=(title,d.xpath('//meta[@name="description"]/@content')[0],d.get('data-school'))
        for i,f in TEXT.items():
            index[path(i)]=(f[int(pt)],f[2+int(pt)],'english' if 62<=i<=83 else 'portuguese' if 84<=i<=99 or i==38 else 'parent')
        assert set(path(i) for i in SPEC if public(i))<=index.keys()
        if not pt:
            from prospectus import info,private as protected
            for number in SPEC:
                if not protected(number):
                    index[path(number)]=info(number)
        visible=sorted((u for u in index if public(IDS.get(u,1))),key=lambda u:(group(u),IDS.get(u,999),index[u][0]))
        urls.update(link(u) for u in visible)
        footer=''
        for g,(en,br,hub) in enumerate(GROUPS):
            items=[u for u in visible if group(u)==g]
            part=''.join(anchor(u) for u in items if not u.startswith('/blog/') or u=='/blog/')
            if not pt:
                # Keep the top-level directory scannable while exposing every destination.
                subgroups={
                    0:[('The school and its people',range(7,19)),('Student perspectives',range(19,24)),('Academic life',range(28,36))],
                    1:[('Formats',range(37,43)),('Work, travel and university',range(43,53)),('Individual skills',range(53,60))],
                    2:[('IELTS preparation',range(64,74)),('University and work',range(76,84))],
                    3:[('Moving to Brazil',range(88,91)),('Life and work',range(91,96)),('Exams and records',range(96,100))],
                    6:[('Joining the school',range(124,128)),('Planning and fees',range(128,134)),('New students',range(135,141))],
                    7:[('Study and participation',range(142,153)),('Records and changes',range(153,159))],
                }
                if g in subgroups:
                    children={k for _,ids in subgroups[g] for k in ids}
                    part=''.join(anchor(u) for u in items if IDS.get(u) not in children)
                    for label,ids in subgroups[g]:
                        part+='<details><summary>'+label+'</summary>'+''.join(anchor(u) for u in items if IDS.get(u) in ids)+'</details>'
            if g==4:
                for prefix,label in [(True,L('Subjects','Assuntos')),(False,L('Reading collection','Acervo de leituras'))]:
                    part+='<details><summary>'+label+'</summary>'+''.join(anchor(u) for u in items if u.startswith('/blog/') and u!='/blog/' and ('/category/' in u)==prefix)+'</details>'
            footer+=f'<details><summary>{L(en,br)}</summary>{part}</details>'
        footer='<nav class="wrap directory" aria-label="'+L('All public pages','Páginas públicas')+'">'+footer+'</nav>'
        principal=[('/',L('Home','Início')),(2,L('About','Sobre')),(6,L('Values','Valores')),('/schools/',L('Schools','Escolas')),(62,None),(84,None),(36,None),(103,L('Resources','Recursos')),(123,None),(141,None),(25,L('Contact','Contato')),(222,None),(221,None)]
        menu=''.join(anchor(u,label or (name(path(u)) if u in (62,84) else None)) for u,label in principal)
        campuslink='<a class="portal" href="'+L('/campus/','/campus/?lang=pt')+'">Campus</a>'
        rail=''
        for g,children in [(0,[2,6,9,25]),(1,[36,62,84,12]),(8,[103,100,115,168]),(6,[123,125,134,141])]:
            rail+='<details name="navigation"><summary>'+L(*GROUPS[g][:2])+'</summary><div>'+''.join(anchor(x,name(path(x)) if x in (62,84) else None) for x in children)+'</div></details>'
        rail='<nav class="rail" aria-label="'+L('Main','Principal')+'">'+rail+'</nav>'
        def cards(items,mode='pages'):
            result=''
            for u in items:
                n,d,b=index[u]
                if mode=='atlas':
                    topic='read' if u.startswith('/blog/') else 'help' if group(u) in (7,9) else 'study'
                    result+=f'<a data-school-id="{b}" data-topic="{topic}" href="{link(u)}"><small>{e(name(u))}</small> <strong>{e(n)}</strong> <span>{e(d)}</span></a>'
                else:
                    i=IDS.get(u)
                    flags=''
                    if mode=='library':
                        kind='reading' if u.startswith('/blog/') else 'worksheet' if i in (106,167) else 'practice' if i in range(160,170) or i==115 else 'guide'
                        target=('pt' if pt else 'en') if u.startswith('/blog/') else 'both' if i in (160,161,165,166,168) else 'en' if i in (115,162,163,169) else 'guide'
                        level='graded' if i in (160,161,165,166,168) else 'mixed'
                        flags=f' data-kind="{kind}" data-target="{target}" data-level="{level}"'
                    if mode=='exam':
                        exam='ielts' if 64<=i<=73 else 'cambridge' if i==74 else 'toefl' if i==75 else 'celpe'
                        skill={67:'writing',72:'writing',68:'speaking',73:'speaking',69:'reading',70:'listening'}.get(i,'mixed')
                        flags=f' data-exam="{exam}" data-skill="{skill}"'
                    if mode=='courses':
                        lang='en' if b=='english' else 'pt' if b=='portuguese' else 'ask'
                        level='entry' if i in (37,38,48,86,87,91) else 'advanced' if i in (44,50,63,65,74,75,76,77,80,81,95,96) else 'ask'
                        form='group' if i in (40,61) else 'class' if i==42 else 'online' if i in (39,41,64,67,68,77,79,82,83) else 'ask'
                        rate='25' if form=='online' or i==38 else 'ask'
                        flags=f' data-lang="{lang}" data-stage="{level}" data-format="{form}" data-rate="{rate}"'
                    result+=f'<a href="{link(u)}"{flags}><small>{e(name(u))}</small><strong>{e(n)}</strong><span>{e(d)}</span></a>'
            return result
        def listing(i):
            types={36:[1,2,3],100:[4],102:[4],103:[4,5,8],104:[6,7,9,10],118:[2,3,5],143:[7,9,10],148:[4],171:[6,7,9,10],222:list(range(12))}
            items=[u for u in visible if group(u) in types[i] and IDS.get(u)!=i]
            if i==36:items=[u for u in items if IDS.get(u) in range(37,98) and IDS[u] not in (62,63,84,85)]
            if i in (100,102,148):items=[u for u in items if u.startswith('/blog/') and u!='/blog/']
            filters=''
            def choices(key,title,values):
                return f'<label>{title}<select data-filter="{key}"><option value="">{L("All","Todos")}</option>'+''.join(f'<option value="{v}">{x}</option>' for v,x in values.items())+'</select></label>'
            if i==103:
                filters+=choices('kind',L('Type','Tipo'),dict(reading=L('Reading','Leitura'),practice=L('Exercise','Exercício'),worksheet=L('Download','Material para baixar'),guide=L('Guide','Guia')))
                filters+=choices('target',L('Material language','Idioma do material'),dict(en='English',pt='Português',both=L('Bilingual','Bilíngue'),guide=L('Localised guide','Guia no seu idioma')))
                filters+=choices('level',L('Level','Nível'),dict(graded=L('Graded tasks A1–C1','Atividades A1–C1'),mixed=L('General collection','Acervo geral')))
            if i==118:
                items=[u for u in items if IDS.get(u) in (*range(64,76),96)]
                filters+=choices('exam',L('Exam','Exame'),dict(ielts='IELTS',cambridge='Cambridge English',toefl='TOEFL',celpe='Celpe-Bras'))
                filters+=choices('skill',L('Skill','Habilidade'),dict(reading=L('Reading','Leitura'),listening=L('Listening','Escuta'),speaking=L('Speaking','Fala'),writing=L('Writing','Escrita'),mixed=L('Integrated','Integradas')))
            if i==36:
                for key,label,values in [('lang',L('Language','Idioma'),[('en',L('English','Inglês')),('pt',L('Portuguese','Português'))]),('stage',L('Level','Nível'),[('entry',L('Starting out','Inicial')),('advanced',L('Advanced task','Tarefa avançada'))]),('format',L('Format','Modalidade'),[('online','Online'),('class',L('Classroom enquiry','Consulta presencial')),('group',L('Group enquiry','Consulta em grupo'))]),('rate',L('Rate','Valor'),[('25','US$25/h')])]:
                    filters+=f'<label>{label}<select data-filter="{key}"><option value="">{L("All","Todos")}</option>'+''.join(f'<option value="{v}">{x}</option>' for v,x in values+[('ask',L('Check with school','Sob consulta'))])+'</select></label>'
            return '<section class="finder"><div hidden class="filters"><label>'+L('Search','Buscar')+'<input type="search"></label>'+filters+'<button type="button" class="clear">'+L('Clear','Limpar')+'</button><output aria-live="polite"></output></div><div class="results">'+cards(items,{36:'courses',103:'library',118:'exam'}.get(i,'pages'))+'</div><button class="more" hidden>'+L('More results','Mais resultados')+'</button></section>'
        for u,(title,desc,brand) in index.items():
            i=IDS.get(u)
            private=u not in visible
            dest=link(u)
            lang=L('en','pt-BR')
            other=local(u,not pt)
            extra=''
            if i in (36,100,102,103,104,118,143,148,171,222):extra+=listing(i)
            extra+=widgets(i,L,anchor,link,pt)
            extra+=additional_sections(i,pt)
            if i in TEXT:
                f=TEXT[i]
                cta=int(f[-1])
                lang2=L('pt-BR','en')
                head=e(title+' · ASH-TRA')
                schema={'@context':'https://schema.org','@type':'WebPage','url':ORIGIN+dest,'name':title,'description':desc,'inLanguage':lang}
                alternates='' if private else ''.join(f'<link rel="alternate" hreflang="{c}" href="{ORIGIN+v}">' for c,v in [('en',u),('pt-BR',local(u,True)),('x-default',u)])
                share=ORIGIN+'/media/features/'+brand+'-'+L('en','pt')+'.jpg'
                s=f"""<!doctype html><html lang="{lang}" data-school="{brand}" data-page="folio"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{head}</title><meta name="description" content="{e(desc)}"><meta name="robots" content="{'noindex,nofollow' if private else 'index,follow'}"><link rel="canonical" href="{ORIGIN+dest}">{alternates}
<meta property="og:type" content="website"><meta property="og:title" content="{head}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{ORIGIN+dest}"><meta property="og:image" content="{share}">
<link rel="stylesheet" href="/school.css"><link rel="icon" href="/media/favicon-32.png"><script type="application/ld+json">{json.dumps(schema)}</script><script defer src="/school.js"></script></head><body><a class="skip" href="#main">{L('Skip to content','Ir ao conteúdo')}</a>"""
                header=re.search('<header>.*?</header>',archive['/',pt],re.S)[0]
                s+=header.replace(f'id="language" lang="{lang2}" href="{local("/",not pt)}"',f'id="language" lang="{lang2}" href="{other}"')
                hub=GROUPS[group(u)][2]
                crumbs=anchor('/',L('Home','Início'))+(' / '+anchor(hub) if hub!=i and not private else '')
                s+=f'<main class="wrap" tabindex="-1" id="main"><nav class="crumb" aria-label="{L("Breadcrumb","Caminho")}">{crumbs}</nav>'
                intro=f'<div><p class="eyebrow">{e(name(u))}</p><h1>{e(title)}</h1><p class="intro">{e(desc)}</p></div>'
                credit=''
                if i<113 and i not in (12,36,102,104,106,108,109):
                    pool={'parent':['madeira','rio','brasilia','lake','gabinete','mantiqueira','longroom','paraty'],'english':['lake','moher','longroom'],'portuguese':['lencois','paraty','brasilia','gabinete','mantiqueira']}[brand]
                    photo=pool[i%len(pool)]
                    place,author,src,lic=MEDIA[photo]
                    url='/media/'+('edition' if photo in PHOTOS else 'features')+'/'+photo
                    version='3.0' if photo=='paraty' else '4.0'
                    credit=f'<details class="wrap credits"><summary>{L("Photograph","Fotografia")} · {place}</summary>© {author} · <a href="https://commons.wikimedia.org/wiki/File:{src}">{L("Source","Fonte")}</a> · <a href="https://creativecommons.org/licenses/{lic}/{version}/">CC {lic.upper()} {version}</a> · {L("Cropped and compressed","Recorte e compressão")}</details>'
                    layout=['wide','split','reverse','split'][(i//3)%4]
                    s+=f'<section class="spread {layout}">{intro}<figure><picture><source media="(max-width:700px)" srcset="{url}-m.webp"><img fetchpriority="high" src="{url}.webp" alt="{place}"></picture><figcaption>{place} · © {author}</figcaption></figure></section>'
                else:s+='<section class="desk-intro">'+intro+'</section>'
                body=e(f[-3+int(pt)])
                if len(f)==9:
                    examplelang='pt-BR' if i in (38,42,49) or 85<=i<=97 else 'en'
                    s+=f'<section class="demonstration"><div lang="{examplelang}"><p>{e(f[4])}</p><p>{e(f[5])}</p></div><div><h2>{L("In practice","Na prática")}</h2><p>{body}</p></div></section>'
                else:s+=f'<p class="desk-body">{body}</p>'
                s+=extra+'<div class="door">'+anchor(cta,None,' class="button"')
                if len(f)==9:
                    enquiry='/english/contact/' if brand=='english' else '/portuguese/contact/' if brand=='portuguese' else '/contact/'
                    s+=anchor(enquiry,L('Ask about this lesson','Consultar esta aula'))
                s+='</div></main><footer>'+re.search('<div class="wrap end">.*?</div>',archive['/',pt],re.S)[0]+credit+'</footer></body></html>'
            else:
                s=archive[u,pt]
                if i==221:s=re.sub('(<div id="atlas-list">).*?(?=</div></div></div></main>)',lambda m:m[1]+cards(visible,'atlas'),s,flags=re.S)
                s=s.replace('</main>',extra+'</main>')
            s=re.sub(r'<nav [^>]*class="schools".*?</nav>\s*<nav [^>]*class="org".*?</nav>',lambda m:rail,s,count=1,flags=re.S)
            s=s.replace('<a id="language"',campuslink+'<a id="language"',1)
            s=re.sub('(<details class="edition-menu">.*?<nav aria-label="Menu">).*?</nav>',lambda m:m[1]+menu+'</nav>',s,count=1,flags=re.S)
            s=re.sub('<div class="wrap footer-grid">.*?(?=<div class="wrap end">)','',s,flags=re.S)
            s=s.replace('<footer>','<footer><div class="wrap signature-line">'+anchor('/','ASH-TRA')+'<a href="mailto:ashtra.hq@gmail.com">ashtra.hq@gmail.com</a></div>'+footer)
            for key,(place,author,source,lic) in MEDIA.items():
                s=s.replace(f'/{key}.webp" alt=""',f'/{key}.webp" alt="{place}"')
            target=file(out,dest)
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_text(s)
            if i==224 and not pt:(out/'404.html').write_text(s)
    site=ET.parse(out/'sitemap.xml')
    tree=site.getroot()
    existing={n.text for n in tree.findall('.//{*}loc')}
    ET.register_namespace('', 'http://www.sitemaps.org/schemas/sitemap/0.9')
    for url in sorted(urls):
        if ORIGIN+url in existing:continue
        node=ET.SubElement(tree,'url')
        ET.SubElement(node,'loc').text=ORIGIN+url
        u=url[6:] if url.startswith('/pt-br/') else url
        for code,v in [('en',u),('pt-BR',local(u,True)),('x-default',u)]:
            ET.SubElement(node,'{http://www.w3.org/1999/xhtml}link',rel='alternate',hreflang=code,href=ORIGIN+v)
    site.write(out/'sitemap.xml',encoding='utf-8',xml_declaration=True)
    (out/'release.json').write_text(json.dumps(dict(release=release,routes=len(urls),briefs=len(SPEC),contact_email='ashtra.hq@gmail.com'))+'\n')
    print(len(urls),'public URLs plus system states and the protected Campus')
    return urls
