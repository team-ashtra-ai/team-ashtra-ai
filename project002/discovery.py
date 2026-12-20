"""Structured data and student pathways from the rendered English edition."""
import json
import re
from html import escape
from urllib.parse import urljoin
from lxml import html
from build import ORIGIN

ORG=ORIGIN+'/#school'
SITE=ORIGIN+'/#website'
SCHOOL={'@type':'EducationalOrganization','@id':ORG,'name':'ASH-TRA','url':ORIGIN+'/',
        'email':'ashtra.hq@gmail.com','address':{'@type':'PostalAddress','addressLocality':'Londrina','addressRegion':'PR','addressCountry':'BR'}}
WEBSITE={'@type':'WebSite','@id':SITE,'name':'ASH-TRA','url':ORIGIN+'/','publisher':{'@id':ORG},'inLanguage':['en','pt-BR']}
SPECIAL={2:'AboutPage',25:'ContactPage',33:'ProfilePage',36:'CollectionPage',100:'CollectionPage',
         102:'CollectionPage',103:'CollectionPage',118:'CollectionPage',148:'CollectionPage',221:'CollectionPage'}
COURSES={*range(37,42),*range(43,61),64,65,66,67,68,69,70,76,77,78,81,82,83,86,87,91,92,93,94,95,96,97}
def metadata(source,num=None):
    doc=html.fromstring(source)
    url=doc.xpath('//link[@rel="canonical"]/@href')[0]
    title=doc.xpath('//title/text()')[0]
    name=' '.join(doc.xpath('//main//h1')[0].text_content().split())
    description=doc.xpath('//meta[@name="description"]/@content')[0]
    image=doc.xpath('//meta[@property="og:image"]/@content')[0]
    article=doc.get('data-page')=='article'
    typ='Article' if article else SPECIAL.get(num,'WebPage')
    page={'@id':url+'#page','@type':typ,'url':url,'name':name,'description':description,
          'inLanguage':'en','isPartOf':{'@id':SITE},'publisher':{'@id':ORG},'image':image}
    if article:
        page.update(headline=name,author={'@id':ORG},mainEntityOfPage=url)
    if num in COURSES:
        page['mainEntity']={'@type':'Course','@id':url+'#course','name':name,'description':description,'provider':{'@id':ORG}}
    if num==33:
        page['mainEntity']={'@type':'Person','@id':url+'#teacher','name':'Ashlyn','jobTitle':'English teacher','worksFor':{'@id':ORG},'url':url}
    graph=[page,SCHOOL,WEBSITE]
    if url!=ORIGIN+'/':
        crumbs={ORIGIN+'/':'Home'}
        for a in doc.xpath('//main/nav[@class="trail" or @class="crumb"]/a'):
            crumbs[urljoin(url,a.get('href'))]=a.text_content().strip()
        crumbs[url]=name
        page['breadcrumb']={'@id':url+'#breadcrumb'}
        graph.append({'@type':'BreadcrumbList','@id':url+'#breadcrumb','itemListElement':[
            {'@type':'ListItem','position':n,'name':label,'item':address}
            for n,(address,label) in enumerate(crumbs.items(),1)]})
    schema=json.dumps({'@context':'https://schema.org','@graph':graph},separators=(',',':'),ensure_ascii=False).replace('<',r'\u003c')
    source=re.sub('<script type="application/ld\\+json">.*?</script>','',source,flags=re.S)
    tags='<script type="application/ld+json">'+schema+'</script>'
    for field,value in [('twitter:title',title),('twitter:description',description),('twitter:image',image),('og:locale','en_GB'),('og:site_name','ASH-TRA')]:
        if not doc.xpath('//meta[@property=$key or @name=$key]',key=field):
            attr='name' if field.startswith('twitter') else 'property'
            tags+=f'<meta {attr}="{field}" content="{escape(value)}">'
    return source.replace('</head>',tags+'</head>')

def pathway(num):
    from prospectus import anchor
    if num in (25,125,135,175,176) or num>=210:return ''
    if num in (19,20,21,33,62,63) or 64<=num<=83:
        if 64<=num<=73:
            links=[(64,'IELTS preparation'),(72,'Writing assessment'),(73,'Speaking assessment'),(71,'Mock exams')]
        else:
            links=[(33,'Meet Ashlyn'),(20,'Student reviews'),(12,'Tuition fees')]
        contact=('/english/contact/','Ask Ashlyn about English')
    elif 84<=num<=99:
        links=[(86,'Portuguese for foreigners'),(96,'Celpe-Bras'),(99,'Study records')]
        contact=('/portuguese/contact/','Ask about Portuguese')
    elif 141<=num<=158 or 171<=num<=174 or num in (177,178,179,121,122):
        links=[(143,'Student handbook'),(152,'Technical help')]
        contact=(141,'Student services') if num!=141 else (172,'Contact support')
    elif num in (1,9,11,28,32,123):return ''
    elif 36<=num<=61:
        links=[(12,'Tuition fees'),(130,'Teaching hours')]
        contact=(25,'Discuss your course')
    elif 100<=num<=120 or 159<=num<=170:
        links=[(103,'Resource library'),(115,'Check your level')]
        contact=(36,'Find a course')
    else:
        links=[(62,'English School'),(84,'Portuguese School')]
        contact=(25,'Contact the school')
    return '<nav class="quick-route" aria-label="Study options">'+''.join(anchor(k,t) for k,t in links+[contact] if k!=num)+'</nav>'

def archive(source):
    doc=html.fromstring(source)
    if doc.xpath('//main//form'):return metadata(source)
    school=doc.get('data-school')
    if doc.get('data-page')=='article':
        title='Talk about Brazil in Portuguese'
        body='Bring a detail from this reading to a private conversation with a teacher. Tell us what caught your attention and how much Portuguese you already use.'
        links=[('/portuguese/conversation/','Conversation in Portuguese'),('/portuguese/contact/?intent=lesson','Request a conversation class')]
    elif school=='english':
        title='An hour with Ashlyn'
        body='Tell Ashlyn what you’re preparing for and when you need to be ready. Individual English tuition costs US$25 an hour.'
        links=[('/school/teachers/ashlyn/','Meet Ashlyn'),('/english/contact/','Write to Ashlyn')]
    elif school=='portuguese':
        title='Plan your time in Brazil'
        body='Include your city, possible start date and the kind of Portuguese you need. If a course record matters, mention the recipient’s requirements before you enrol.'
        links=[('/portuguese/','Portuguese School'),('/portuguese/contact/','Discuss a course')]
    else:
        title='Speak to the school'
        body='Tell us which language you need and whether you have a date in mind.'
        links=[('/english/contact/','English with Ashlyn'),('/portuguese/contact/','Brazilian Portuguese')]
    end=f'<section class="reader-end"><h2>{title}</h2><p>{body}</p><div class="quick-route">'+''.join(f'<a href="{u}">{label}</a>' for u,label in links)+'</div></section>'
    return metadata(source.replace('</main>',end+'</main>'))
