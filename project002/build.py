"""Build an allowlisted, isolated preview. No network, release switch or publishing."""
import argparse
import json
import shutil
from pathlib import Path
from html import escape as esc
from xml.etree import ElementTree as ET
from lxml import html
from media import PRIMARY, CHOICES, export, picture
from urllib.parse import urlsplit, parse_qs
import lessons, portuguese, policies, pathways
import testimonials
from presentation import (icon, school_directory, quick_facts,
                          lesson_example, REVIEW_PATH, export_design)
from catalog import (PAGES, LANGS, SERVICES, INTENTS, INBOX, PROVIDER, RATE, WEEK,
                     MIN_WEEKS, MAX_WEEKS, DOCUMENTS, ORIGIN, page, tr)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
EN, PT = LANGS
HUBS = {'parent':'','english':'english/','portuguese':'portuguese/'}
NAV = {'parent': ['about/','mission/','values/','resources/','contact/'],
       'english':['english/','english/ielts/','english/getting-started/','english/about-ashlyn/',REVIEW_PATH,'english/pricing/','english/resources/','english/faq/','english/contact/'],
       'portuguese':['study/','brazil/','process/','prices/','support/','portuguese/resources/','faq/','apply/']}
NAMES = {'parent':'ASH-TRA','english':'ASH-TRA English School|Escola de Inglês ASH-TRA',
         'portuguese':'ASH-TRA Portuguese School|Escola de Português ASH-TRA'}
SHORT = {REVIEW_PATH:'Reviews|Depoimentos','':'Home|Início','english/':'English School|Escola de Inglês','portuguese/':'Portuguese School|Escola de Português',
         'english/getting-started/':'Start here|Como começar','english/pricing/':'Fees|Valores','english/resources/':'Resources|Recursos','english/faq/':'FAQ|Dúvidas','english/about-ashlyn/':'Ashlyn',
         'english/contact/':'Enquire|Fale conosco','portuguese/contact/':'Enquire|Fale conosco','english/ielts/':'IELTS',
         'study/':'Programme|Programa','process/':'Admissions|Admissão','prices/':'Fees|Valores','support/':'Support|Apoio',
         'portuguese/resources/':'Resources|Recursos','brazil/':'Brazil|Brasil','apply/':'Apply|Inscrição','faq/':'FAQ|Dúvidas',
         'about/':'About|Sobre','mission/':'Approach|Método','values/':'Values|Valores','resources/':'Resources|Recursos','contact/':'Contact|Contato'}
CATS = ['Imersão linguística','Vida estudantil','Cultura e identidade','Cidades e regiões','Alimentação e cotidiano',
        'História e patrimônio','Natureza e geografia','Integração no dia a dia','Festas e artes','Aprendizagem e futuro']
ARTICLES = json.loads((ROOT/'docs/BLOG_ARTICLE_MANIFEST.json').read_text())['articles']
EXERCISES = {}
for line in (HERE/'reading.txt').read_text().splitlines():
    slug, title, phrase, task, example, note = line.split('|')
    if slug in EXERCISES or not all((title,phrase,task,example,note)):
        raise ValueError('Invalid reading activity: '+slug)
    EXERCISES[slug]=(title,phrase,task,example,note)
if set(EXERCISES)!={a['slug'] for a in ARTICLES}:
    raise ValueError('Each article needs its own activity.')
NOTES={}
for line in (HERE/'fieldnotes.txt').read_text().splitlines():
    slug,title,lead,heading,lesson,task=line.split('|')
    if slug in NOTES or not all((title,lead,heading,lesson,task)):
        raise ValueError(slug)
    NOTES[slug]=title,lead,heading,lesson,task
if set(NOTES)!=set(EXERCISES):
    raise ValueError('Every reading must pair with one Portuguese activity.')
CATEGORIES = {}
for article in ARTICLES:
    exercise=EXERCISES[article['slug']]
    path = 'blog/'+article['slug']+'/'
    cat = 'blog/category/'+article['category_slug']+'/'
    CATEGORIES.setdefault(cat,[]).append(path)
    title,lead,*_=NOTES[article['slug']]
    page(path, 'portuguese', title+'|'+exercise[0], lead+'|'+exercise[2],
         ('A phrase to try|Experimente dizer',exercise[1]), links=(cat,'portuguese/resources/','study/'),
         audience='Readers of the Brazil blog and Portuguese learners',kind='article')
CATEGORY_COPY=[
    'Practise ordering at a bakery, following fast speech and asking about local celebrations in Brazilian Portuguese.|Treine como fazer um pedido na padaria, acompanhar uma conversa rápida e perguntar sobre festas locais.',
    'Plan a study week, find a classmate to practise with and turn a Brazilian event poster into a language task.|Organize a semana de estudos, combine uma prática com colegas e use um cartaz de evento como atividade de português.',
    'Ask about regional expressions, accept an invitation and talk about customs without making assumptions.|Pergunte sobre expressões regionais, aceite um convite e converse sobre costumes sem generalizar.',
    'Ask for directions in Londrina, plan a trip through Paraná and compare life in a capital and a smaller town.|Peça informações em Londrina, planeje uma viagem pelo Paraná e compare a vida na capital e no interior.',
    'Read a lunch menu, order coffee in Paraná and check what is included in the rent.|Leia o cardápio do almoço, peça um café no Paraná e confirme o que está incluído no aluguel.',
    'Read museum labels, compare accounts of a tradition and describe how a Brazilian street has changed.|Leia legendas de museu, compare relatos sobre uma tradição e descreva as mudanças em uma rua brasileira.',
    'Describe a landscape, ask about a river crossing and read signs before a walk in the Atlantic Forest.|Descreva uma paisagem, pergunte sobre a travessia de um rio e leia placas antes de uma trilha na Mata Atlântica.',
    'Confirm an appointment by phone, give an address clearly and explain a mistake in an order.|Confirme um horário por telefone, informe um endereço com clareza e explique um erro no pedido.',
    'Read a Carnival announcement, explain a festa junina game and compare two versions of a Brazilian song.|Leia o anúncio de um bloco, explique uma brincadeira de festa junina e compare versões de uma música brasileira.',
    'Set a language goal for work, offer help in a community group and check an agreement with a school.|Defina uma meta de português para o trabalho, ofereça ajuda em um grupo e confirme o que foi combinado com a escola.'
]
for (cat,paths), title,copy in zip(CATEGORIES.items(),CATS,CATEGORY_COPY,strict=True):
    name = next(a['category'] for a in ARTICLES if cat.endswith('/'+a['category_slug']+'/'))
    page(cat,'portuguese',name+'|'+title,
         copy,
         links=tuple(paths)+('blog/',),kind='category')
page('blog/','portuguese','Portuguese in daily life|Português na prática',
     'Pick a situation you might encounter in Brazil. Each short reading explains a phrase you can try in the Portuguese activity.|Escolha uma situação do dia a dia no Brasil. Cada uma das 50 atividades traz uma expressão, um exemplo e uma explicação. Há também uma leitura em inglês sobre o tema.',
     links=tuple(CATEGORIES),kind='blog')


def route(path, lang):
    return ('/pt-br/' if lang==PT else '/')+path


def clean(node):
    return ' '.join(node.text_content().split())


def get_weeks():
    source = html.parse(str(ROOT/'project002/original/study/index.html'),html.HTMLParser(encoding='utf-8'))
    rows = source.xpath('//article[@class="week"]')
    local = [line.split('|') for line in (HERE/'curriculum.txt').read_text().splitlines()]
    assert len(local)==30 and len(rows)==50
    weeks = []
    for i,row in enumerate(rows):
        assert clean(row.find('div')) == f'Week {i+1}'
        title = clean(row.find('div[2]/strong'))
        activity = clean(row.find('div[2]/p')).split('Main outcome: ')[-1].split('Unit project: ')[-1]
        if i<40:
            pt_title, pt_activity, project, culture = local[i//2]
            if i%2: pt_activity = project
            activity += ' '+clean(row.find('div[3]/p'))
            pt_activity += ' Cultura · '+culture+'.'
        else:
            pt_title, pt_activity = local[i-20]
        weeks.append((title+'|'+pt_title,activity+'|'+pt_activity))
    return weeks


WEEKS = get_weeks()


def article_copy(path):
    slug=path.split('/')[1]
    _,_,heading,lesson,task=NOTES[slug]
    example=EXERCISES[slug][3]
    return (f'<article><h2>{esc(heading)}</h2><p>{esc(lesson)}</p>'
            f'<blockquote lang="pt-BR">{esc(example)}</blockquote><h2>Try it yourself</h2>'
            f'<p>{esc(task)}</p><a class="text-link" lang="pt-BR" href="/pt-br/{path}">'
            'Fazer a atividade em português'+icon('ArrowRight',18)+'</a></article>')


def render(p,lang,media_names):
    T=lambda pair:esc(tr(pair,lang))
    local=lambda path:route(path,lang)
    other=EN if lang==PT else PT
    title=T(p.title)
    school=p.school
    path=p.path
    url=local(path)
    def link(dest,label=None,css='',short=False):
        parts=urlsplit(dest)
        target=parts.path
        params=parse_qs(parts.query)
        action={'quote':'Request a quotation|Pedir orçamento',
                'lesson':'Request a lesson|Solicitar uma aula',
                'application':'Apply for English lessons|Solicitar inscrição nas aulas de inglês',
                'consultation':'Discuss English lessons|Conversar sobre aulas de inglês',
                'support':'Ask for student support|Pedir apoio ao estudante'}
        intent=action.get(params.get('intent',[''])[0])
        if 'service' in params and target.endswith('/contact/'):
            names=PAGES['english/'+params['service'][0]+'/'].title
            intent='Ask about '+tr(names,EN)+'|Consultar aulas de '+tr(names,PT)
        text=label or intent or (SHORT.get(target) if short else None) or PAGES[target].title
        active=' aria-current="page"' if dest==path else ''
        arrow=icon('ArrowRight',20) if css=='button' else ''
        return f'<a class="{css}" href="{esc(local(dest))}"{active}>{T(text)}{arrow}</a>'
    def items(paths):
        return ''.join(link(item,short=True) for item in paths)
    def school_choices():
        options=[
            ('english','Individual lessons with Ashlyn for IELTS, academic writing and interviews.|Aulas individuais com Ashlyn para o IELTS, escrita acadêmica e entrevistas.'),
            ('portuguese','Brazilian Portuguese for everyday conversations, work and study in Brazil.|Português brasileiro para conversar, trabalhar e estudar no Brasil.')]
        result=''
        for key,copy in options:
            label=T(SHORT[HUBS[key]])
            result+=(f'<a class="choice {key}" href="{local(HUBS[key])}">'
                     f'<div class="scene">{picture(CHOICES[key][0],media_names,priority=key=="english")}</div>'
                     f'<div class="caption"><h2>{label}</h2><p>{T(copy)}</p>'
                     f'<span class="round">{icon("ArrowRight",24)}</span></div></a>')
        return '<div class="choices" id="schools">'+result+'</div>'
    def tree():
        s=''
        for key,dests in [('english',['english/'+x+'/' for x in SERVICES]+['english/resources/','english/contact/']),
                          ('portuguese',['study/','brazil/','portuguese/resources/','blog/','prices/','process/','apply/','portuguese/contact/'])]:
            s+=f'<details><summary>{T(NAMES[key])}</summary><div class="linklist">'+''.join(link(a) for a in dests)+'</div></details>'
        return '<section id="explore"><h2>'+T('Explore by goal|Explore por objetivo')+'</h2>'+s+'</section>'
    is_article = p.kind=='article'
    desc=T(p.intro)
    label=T(NAMES[school])
    switch=T('Português|English')
    # A practice activity accompanies an article but is not a translation.
    if is_article:
        switch='Atividade em português' if lang==EN else 'Article in English'
    heads='' if is_article else ''.join(f'<link rel="alternate" hreflang="{l}" href="{ORIGIN}{route(path,l)}">' for l in LANGS)
    if not is_article:
        heads+=f'<link rel="alternate" hreflang="x-default" href="{ORIGIN}/{path}">'
    if path.startswith('blog/') and lang==EN:
        heads+='<link rel="alternate" type="application/rss+xml" title="Brazil study blog" href="/blog/feed.xml">'
    trail=[]
    if path:
        trail.append('')
        if path!=HUBS[school] and school!='parent':trail.append(HUBS[school])
        if path.startswith('blog/') and path!='blog/':trail.append('blog/')
        if is_article:trail.append(p.links[0])
    schema={'@context':'https://schema.org','@type':'WebPage','name':tr(p.title,lang),
            'description':tr(p.intro,lang),'url':ORIGIN+url,'inLanguage':lang,
            'isPartOf':{'@type':'WebSite','name':'ASH-TRA','url':ORIGIN+'/'},
            'publisher':{'@type':'EducationalOrganization','name':'ASH-TRA','url':ORIGIN+'/'}}
    if trail:
        schema['breadcrumb']={'@type':'BreadcrumbList','itemListElement':[
            {'@type':'ListItem','position':n,'name':tr(SHORT[''] if not dest else PAGES[dest].title,lang),
             'item':ORIGIN+local(dest)} for n,dest in enumerate(trail+[path],1)]}
    if is_article and lang==EN:
        schema.update({'@type':'Article','headline':schema['name'],'mainEntityOfPage':ORIGIN+url})
    elif is_article:
        schema.update({'@type':'LearningResource','learningResourceType':'Atividade de português'})
    elif p.kind in ('blog','category','directory'):schema['@type']='CollectionPage'
    elif p.kind=='lesson' or path=='study/':
        schema['mainEntity']={'@type':'Course','name':schema['name'],'description':schema['description'],
            'provider':{'@type':'EducationalOrganization','name':tr(NAMES[school],lang),'url':ORIGIN+local(HUBS[school])}}
    locale='pt_BR' if lang==PT else 'en_GB'
    social_alt=T('ASH-TRA emblem with a profile, stars and golden circuits|Símbolo da ASH-TRA com um rosto de perfil, estrelas e circuitos dourados')
    safe_schema=json.dumps(schema).replace("<",r"\u003c")
    meta_title=title+' · '+label
    if p.kind=='home': meta_title=T('English and Brazilian Portuguese courses|Aulas de inglês e português brasileiro')+' · ASH-TRA'
    body=f'''<!doctype html><html lang="{lang}" data-school="{school}" data-page="{p.kind}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>{meta_title}</title><meta name="description" content="{desc}"><link rel="canonical" href="{ORIGIN}{url}">
{heads}<meta property="og:title" content="{meta_title}"><meta property="og:description" content="{desc}">
<meta property="og:image" content="{ORIGIN}/media/social-preview.png"><meta property="og:url" content="{ORIGIN}{url}"><meta property="og:type" content="{'article' if is_article and lang==EN else 'website'}">
<meta property="og:site_name" content="ASH-TRA"><meta property="og:locale" content="{locale}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="{social_alt}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{meta_title}"><meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{ORIGIN}/media/social-preview.png"><meta name="twitter:image:alt" content="{social_alt}">
<link rel="icon" href="/media/favicon-32.png"><link rel="apple-touch-icon" href="/media/apple-touch-icon.png">
<link rel="preload" href="/media/display.woff" as="font" type="font/woff" crossorigin><link rel="stylesheet" href="/school.css"><script type="application/ld+json">{safe_schema}</script><script defer src="/school.js"></script></head>
<body><a class="skip" href="#main">{T('Skip to content|Pular para o conteúdo')}</a>
<header><div class="wrap top"><a class="logo" href="{local('')}"><img src="/media/brand.webp" alt="" height="54" width="54"><span>ASH-TRA</span></a>
<nav aria-label="{T('Schools|Escolas')}" class="schools">{items(['english/','portuguese/'])}</nav>
<nav aria-label="{T('Organisation|Institucional')}" class="org">{items(['about/','resources/','contact/'])}</nav>
<a id="language" lang="{other}" href="{route(path,other)}">{icon("Globe",17)}{switch}</a></div>'''
    if school!='parent':
        body+=f'<nav class="sub" aria-label="{label}"><div class="wrap">{items(NAV[school])}</div></nav>'
    if school!='parent':
        body+='<details class="school-menu"><summary>'+icon('Menu',18)+label+'</summary><nav class="wrap" aria-label="'+label+'">'+items(NAV[school])+'</nav></details>'
    body+='</header><main tabindex="-1" id="main" class="wrap">'
    if path:
        crumbs=' / '.join(link(dest,short=dest in SHORT) for dest in trail)
        body+=f'<nav class="crumb" aria-label="{T("Breadcrumb|Caminho")}">{crumbs} / <span aria-current="page">{title}</span></nav>'
    if is_article:
        body+=f'<p class="collection">{link(p.links[0])}</p>'
    if p.kind=='home':
        strap=T('International language education|Ensino internacional de idiomas')
        body+=f'<section class="home"><p class="eyebrow">{strap}</p><h1>{title}</h1><p class="intro">{desc}</p>{school_choices()}</section>'
    else:
        photo=PRIMARY[path][0] if path in PRIMARY else None
        hero=f'<div><p class="eyebrow">{label}</p><h1>{title}</h1><p class="intro">{desc}</p>'
        if p.kind in ('lesson','english','portuguese'):
            cta= p.links[0] if p.kind=='lesson' else HUBS[school]+'contact/'
            hero+=link(cta,'Enquire about lessons|Fale com a escola','button')
        art='<div class="scene">'+picture(photo,media_names,priority=True)+'</div>' if photo else ''
        if p.kind=='reviews':art='<div class="arch" aria-hidden="true">“</div>'
        body+='<section class="hero '+('illustrated' if photo else '')+'">'+hero+'</div>'+art+'</section>'
    if p.kind in ('english','portuguese'):
        body+=quick_facts(school,T,link)+school_directory(school,local,T)
    if p.kind=='reviews':
        body+=testimonials.collection(T)
    if p.kind=='contact':body+='<div id="contact-form" class="services">'+link('english/contact/',css='service')+link('portuguese/contact/',css='service')+'</div>'
    if p.kind in ('contact','form','directory') or path in ('privacy/','accessibility/'):
        body+=f'<p class="email">{icon("Mail",18)}{T("Email the school|E-mail da escola")} · <a href="mailto:{INBOX}">{INBOX}</a></p>'
    if p.kind in ('category','blog'):
        body+='<section id="articles" class="services">'
        for index,dest in enumerate(p.links,1):
            if dest=='blog/':continue
            sub=T(PAGES[dest].intro) if p.kind=='category' else T('5 readings|5 atividades')
            body+=(f'<a class="service" href="{local(dest)}"><span class="index">{index:02}</span>'
                   f'<span><strong>{T(PAGES[dest].title)}</strong><span>{sub}</span></span>{icon("ArrowUpRight",19)}</a>')
        body+='</section>'
    if p.kind=='blog':
        body+='<p>'+link('portuguese/resources/')+'</p>'
        if lang==EN:body+='<a href="/blog/feed.xml">RSS</a>'
    legacy={'about/':'about-main','values/':'values-main','mission/':'mission-main','faq/':'faq-main',
            'process/':'process-main','payments/':'payments-main','study/':'programme','brazil/':'brazil-main',
            'support/':'support-main','privacy/':'policy-main','terms/':'policy-main','accessibility/':'policy-main',
            'cookies/':'policy-main','apply/':'application-form','consultation/':'consultation-form','':'content'}
    body+=f'<div class="layout"><div class="copy" id="{legacy.get(path,"details")}">'
    if path=='cookies/':body+='<div id="cookie-settings"></div>'
    if path=='prices/':body+='<div id="quote-form"></div>'
    if path=='apply/':body+='<div id="apply-form"></div>'
    if p.kind=='calculator':
        body+=calculator(school,T,link)
        if school=='portuguese':
            body+=price_table(lang,T)
    if p.kind=='form':
        body+=form(path,school,T,link)

    if p.kind=='directory':
        for identity in HUBS:
            body+='<h2>'+T(NAMES[identity])+'</h2><div class="linklist">'+''.join(link(k) for k,v in PAGES.items() if k!=path and v.school==identity and v.kind!='article')+'</div>'
    for n,(heading,text) in enumerate(p.sections,1):
        aliases={('study/',4):'formats',('study/',6):'culture',('brazil/',3):'londrina'}
        if (path,n) in aliases:body+=f'<div id="{aliases[path,n]}"></div>'
        if is_article:
            body+=f'<section class="phrase" id="part-{n}"><h2>{T(heading)}</h2><p lang="pt-BR">{T(text)}</p></section>'
        elif p.kind in ('faq','practice'):
            body+=f'<details id="part-{n}"><summary>{T(heading)}</summary><p>{T(text)}</p></details>'
        else:
            body+=f'<section id="part-{n}"><h2>{T(heading)}</h2><p>{T(text)}</p></section>'
    if p.kind=='lesson':
        body+=lesson_example(path.split('/')[1],T)
    if is_article and lang==PT:
        _,_,_,example,note=EXERCISES[path.split('/')[1]]
        body+='<section id="worked-example"><h2>Um exemplo na prática</h2><blockquote>'+esc(example)+'</blockquote><h3>Repare na língua</h3><p>'+esc(note)+'</p><a class="text-link" href="/'+path+'" lang="en">Read the article in English'+icon("ArrowRight",18)+'</a></section>'
    if is_article and lang==EN:
        body+='<article>'+article_copy(path)+'</article>'
    if p.kind in ('tree','home'):body+=tree()
    if p.kind=='curriculum':
        body+='<section id="curriculum"><h2 id="weeks">'+T('Week by week|Semana a semana')+'</h2>'
        themes=['Foundations and survival|Fundamentos e primeiras conversas',
                'City life and independence|Vida na cidade e autonomia',
                'Work, stories, travel and services|Trabalho, histórias, viagens e serviços',
                'B1 participation and integration|Participação e integração no nível B1',
                'Consolidation and individual projects|Revisão e projetos individuais']
        for start in range(0,50,10):
            term=T('Extension|Extensão') if start==40 else T('Weeks|Semanas')
            body+=f'<details id="term-{start//10+1}"><summary id="term-tab-{start//10+1}">{term} {start+1}–{start+10} · {T(themes[start//10])}</summary>'
            for j,(topic,task) in enumerate(WEEKS[start:start+10],start+1):
                body+=f'<div id="week-{j}"><h3>{T("Week|Semana")} {j} · {T(topic)}</h3><p>{T(task)}</p></div>'
            body+='</details>'
        body+='</section>'
    if path in ('english/ielts-speaking/','english/interview-preparation/','english/resources/'):
        body+=f'''<section class="timer" hidden><h2>{T('Speaking timer|Cronômetro de fala')}</h2>
<select aria-label="{T('Duration|Duração')}"><option value="60">1 min</option><option value="120">2 min</option></select>
<output role="timer" aria-live="off">01:00</output><span class="visually-hidden" role="status"></span><button type="button" id="start">{T('Start|Iniciar')}</button><button id="reset" type="button">{T('Reset|Zerar')}</button></section>'''
    body+='</div>'
    if p.links and p.kind not in ('category','blog'):
        body+=f'<aside><h2>{T("Explore further|Veja também")}</h2><div class="linklist">'+''.join(link(k) for k in p.links)+'</div></aside>'
    body+='</div>'
    if path in testimonials.FEATURED:
        body+=testimonials.featured(path,lang,T,link)
    body+='</main>'
    body+=f'''<footer><div class="wrap footer-grid"><div><a class="logo" href="{local('')}"><img src="/media/brand.webp" alt="" width="48" height="48">ASH-TRA</a><p>{T("International language education|Ensino internacional de idiomas")}</p><a class="inbox" href="mailto:{INBOX}">{INBOX}</a></div>
<nav aria-label="{T('Organisation links|Links institucionais')}"><strong>ASH-TRA</strong>{items(['about/','mission/','values/','schools/','questions/','contact/'])}</nav>
<nav aria-label="{T('Study links|Links de estudo')}"><strong>{T('Study|Estude')}</strong>{items(['english/','portuguese/','resources/',REVIEW_PATH,'blog/'])}</nav>
<nav aria-label="{T('Site information|Informações do site')}"><strong>{T('Information|Informações')}</strong>{items(['sitemap/','privacy/','terms/','cookies/','accessibility/'])}</nav></div>
<div class="wrap end"><span>{PROVIDER}</span><a href="#main">{T('Back to content|Voltar ao conteúdo')}{icon('ArrowUp',16)}</a></div></footer></body></html>'''
    return body


def calculator(school,T,link):
    pt=school=='portuguese'
    low,high=(MIN_WEEKS,MAX_WEEKS) if pt else (1,100)
    dest=school+'/contact/?intent=quote'
    focus=''
    if not pt:
        choices=''.join(f'<option value="{slug}">{T(PAGES["english/"+slug+"/"].title)}</option>' for slug in SERVICES)
        focus=f'<label>{T("Lesson focus|Objetivo da aula")}<select name="service"><option value="">{T("Help me choose|Quero ajuda para escolher")}</option>{choices}</select></label>'
    return f'''<section id="calculator" data-rate="{RATE}" data-week="{WEEK if pt else 1}" data-fee="{DOCUMENTS if pt else 0}">
<h2>{T("Estimate tuition|Simule o valor")}</h2>
{focus}<label for="units">{T("Weeks|Semanas" if pt else "Hours of tuition|Horas de aula")} ({low}–{high})</label>
<input type="number" id="units" min="{low}" max="{high}" step="1" value="{low}" required>
<output for="units" aria-live="polite"></output>
<p>{T("Your written offer confirms the total. This estimate reserves no place.|O valor final consta na proposta escrita. A simulação não reserva vaga.")}</p>
{link(dest,"Request a quote|Pedir orçamento","button")}</section>'''


def price_table(lang,T):
    from catalog import estimate
    def money(amount):
        text=f'{amount:,}'
        return 'US$'+(text.replace(',','.') if lang==PT else text)
    labels=['Weeks|Semanas','Hours|Horas','Tuition|Aulas','With fee|Com taxa']
    table='<details><summary>'+T('All study lengths|Todos os períodos')+'</summary>'
    table+='<table><caption>'+T('Tuition and a separate scenario including the possible document fee|Aulas e simulação com a possível taxa de documentação')+'</caption>'
    table+='<thead><tr>'+''.join('<th scope="col">'+T(k)+'</th>' for k in labels)+'</tr></thead><tbody>'
    for weeks in range(MIN_WEEKS,MAX_WEEKS+1):
        result=estimate('portuguese',weeks)
        table+=f'<tr><th scope="row">{weeks}</th><td>{result["hours"]}</td><td>{money(result["tuition"])}</td><td>{money(result["with_documents"])}</td></tr>'
    return table+'</tbody></table></details>'


def form(path,school,T,link):
    pt=school=='portuguese'
    intent={'apply/':'application','consultation/':'consultation'}.get(path,'contact')
    options=['Course question|Dúvida sobre aulas','Consultation|Conversa com a escola','Application|Inscrição',
             'Quotation|Orçamento','Lesson request|Pedido de aula','Expression of interest|Manifestação de interesse','Student support|Apoio ao aluno']
    def select(name,label,entries):
        return '<label>'+T(label)+f'<select name="{name}">'+''.join(f'<option value="{v}">{T(txt)}</option>' for v,txt in entries)+'</select></label>'
    def field(name,label,limit,extra=''):
        return f'<label>{T(label)}<input name="{name}" maxlength="{limit}" {extra}></label>'
    services=[('help','Help me choose|Quero ajuda para escolher')]
    if pt:services+=[('study','Brazilian Portuguese|Português brasileiro'),('combined','Ask about both languages|Consultar os dois idiomas')]
    else:services+=[(s,PAGES['english/'+s+'/'].title) for s in SERVICES]
    markup=f'''<form method="post" action="/api/{school}" data-intent="{intent}">
<p class="notice">{T("Review a sample request using fictional details. This preview does not contact the school.|Confira uma solicitação de exemplo com dados fictícios. Esta prévia não envia dados à escola.")}</p>
{field("name","Name|Nome",100,'autocomplete="off" required minlength="2"')}
{field("email","Email|E-mail",200,'type="email" required autocomplete="off" placeholder="alex@example.org"')}
{select("intent","Request|Solicitação",zip(INTENTS,options))}
{select("service","Focus|Objetivo",services)}'''
    if pt:
        markup+=select('documents','Will you need school documents?|Vai precisar de documentos escolares?',
                       [('unsure','Unsure|Não sei'),('no','No|Não'),('yes','Yes|Sim')])
    markup+=field('detail','Details|Detalhes',200,'disabled')
    markup+=field('window','Preferred dates, time and time zone (optional)|Datas, horário e fuso de preferência (opcional)',100)
    markup+=f'''<label>{T("Tell us about your goal or question|Conte qual é o seu objetivo ou a sua dúvida")}<textarea name="goal" required minlength="3" maxlength="1000" rows="4"></textarea></label>
<p>{T("Do not include identification numbers, payment data, health information or private documents.|Não inclua números de documentos, dados de pagamento, informações de saúde ou documentos pessoais.")}</p>
{link("privacy/")}
<label class="check"><input type="checkbox" name="privacy" required>{T("I agree to the use of these details to handle this request.|Concordo com o uso desses dados para tratar desta solicitação.")}</label>
<label class="check" id="accuracy" hidden><input type="checkbox" name="accurate" disabled>{T("I confirm the application details are accurate.|Confirmo que os dados da inscrição estão corretos.")}</label>
<div class="actions"><button type="submit" disabled>{T("Review request|Conferir solicitação")}</button>
<button type="reset">{T("Clear|Limpar")}</button></div><p role="status">{T("Enable JavaScript to review your draft.|Ative o JavaScript para conferir seu rascunho.")}</p></form>'''
    return markup.replace('</form>', '<section id="draft-review" hidden><h2>'+T('Your draft|Seu rascunho')+'</h2><dl></dl></section></form>')


def build(out):
    out=Path(out).resolve()
    if out==ROOT or out in ROOT.parents or (ROOT in out.parents and '.pages-dist' not in out.relative_to(ROOT).parts):
        raise ValueError('Use a new folder outside the repository or inside .pages-dist')
    out.mkdir(parents=True,exist_ok=False)
    media_names=export(out/'media')
    export_design(out/'media')
    for file in ['school.css','school.js']:
        shutil.copyfile(HERE/file,out/file)
    shutil.copyfile(ROOT/'project002/original/_redirects',out/'_redirects')
    (out/'blog').mkdir()
    feed=ET.parse(ROOT/'project002/original/blog/feed.xml')
    for stale in feed.findall('./channel/lastBuildDate'):feed.getroot().find('channel').remove(stale)
    for item in feed.findall('.//item'):
        slug=item.findtext('link').rstrip('/').split('/')[-1]
        # The old publication date belongs to the previous article at this URL.
        for date in item.findall('pubDate'):item.remove(date)
        item.find('title').text=NOTES[slug][0]
        summary=item.find('description')
        if summary is not None:summary.text=NOTES[slug][1]
    feed.write(out/'blog/feed.xml',encoding='utf-8',xml_declaration=True)
    (out/'_headers').write_text("""/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  X-Frame-Options: DENY
  Cache-Control: no-cache
  Content-Security-Policy: default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'
/media/*
  ! Cache-Control
  Cache-Control: public, max-age=86400, must-revalidate
""")
    (out/'robots.txt').write_text('User-agent: *\nDisallow: /\n')
    routes=[]
    for p in PAGES.values():
        for lang in LANGS:
            url=route(p.path,lang)
            dest=out/url.strip('/')/'index.html'
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_text(render(p,lang,media_names),encoding='utf-8')
            routes.append(dict(route=url, school=p.school, language=lang, title=tr(p.title,lang),
                               equivalent=None if p.kind=='article' else route(p.path,PT if lang==EN else EN),
                               companion=route(p.path,PT if lang==EN else EN) if p.kind=='article' else None,
                               audience=p.audience,
                               purpose=tr(p.intro,lang), parent=route(p.links[0] if p.kind=='article' else 'blog/' if p.kind=='category' else '' if p.path==HUBS[p.school] else HUBS[p.school],lang),kind=p.kind,
                               status='localized exercise' if p.kind=='article' and lang==PT else 'candidate'))
    (out/'404.html').write_text('''<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>404 · ASH-TRA</title><link rel="stylesheet" href="/school.css"></head><body><main id="main" class="wrap"><h1>Page not found</h1><a href="/sitemap/">Find a page</a><p lang="pt-BR">Página não encontrada. <a href="/pt-br/sitemap/">Ver mapa do site</a></p></main></body></html>''')
    (out/'routes.json').write_text(json.dumps(routes,ensure_ascii=False,indent=2))
    original={e.text for e in ET.parse(ROOT/'project002/original/sitemap.xml').findall('.//{*}loc')}
    urls={ORIGIN+r['route'] for r in routes}
    if len(original)!=79 or not original<=urls:raise ValueError(original-urls)
    sitemap=ET.Element('urlset',xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    ET.register_namespace('xhtml','http://www.w3.org/1999/xhtml')
    for record in sorted(routes,key=lambda r:r['route']):
        node=ET.SubElement(sitemap,'url')
        ET.SubElement(node,'loc').text=ORIGIN+record['route']
        if record['equivalent']:
            variants={record['language']:record['route'],(EN if record['language']==PT else PT):record['equivalent']}
            variants['x-default']=variants[EN]
            for language,target in variants.items():
                ET.SubElement(node,'{http://www.w3.org/1999/xhtml}link',rel='alternate',hreflang=language,href=ORIGIN+target)
    ET.ElementTree(sitemap).write(out/'sitemap.xml',encoding='utf-8',xml_declaration=True)
    print(f'{len(routes)} review routes including all {len(original)} protected URLs. No indexing or deployment.')
    return routes


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',required=True,type=Path)
    build(parser.parse_args().output)
