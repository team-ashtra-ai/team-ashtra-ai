"""Publish matching public editions. Account and transaction screens stay private."""
from copy import deepcopy
from html import escape
import csv
import json
from pathlib import Path
from urllib.parse import quote, urlsplit, parse_qsl, urlencode
from xml.etree import ElementTree as ET
from lxml import html, etree
from PIL import Image
from functools import cache
from catalog import ORIGIN, RATE, INBOX
from identity_site import apply_identity
from illustrations import decorate, catalogue
from requests_ui import insert_request
from inventory228 import HERE

labels = dict(line.split('=',1) for line in (HERE/'labels-pt.txt').read_text().splitlines())
copy = {int(n):[s.replace('[rate]',str(RATE)) for s in parts] for n,*parts in
        (line.split('|') for line in (HERE/'pt-br.txt').read_text().splitlines())}
stories = json.loads((HERE/'cartas.json').read_text())
photos = json.loads((HERE/'photography.json').read_text())
story_art = json.loads((HERE/'story-art-direction.json').read_text())
if set(story_art) != set(stories):
    raise ValueError('Every bilingual story needs one reviewed art direction')
if any(row['photo'] is not None and row['photo'] not in photos for row in story_art.values()):
    raise ValueError('Story art direction references an unregistered photograph')
categories = {
    'nature-geography':('Natureza e geografia','Nature and geography'),
    'culture-identity':('Cultura e identidade','Culture and identity'),
    'practical-integration':('Adaptação à rotina','Finding your feet'),
    'language-immersion':('Convivência e idioma','Language in company'),
    'student-life':('Vida de estudante no Brasil','Student life in Brazil'),
    'food-everyday-life':('Comida e cotidiano','Food and everyday life'),
    'festivals-arts':('Festas, música e artes','Festivals, music and the arts'),
    'future-growth':('Mudanças e descobertas','Changes and discoveries'),
    'history-heritage':('História e patrimônio','History and heritage'),
    'cities-regions':('Cidades e regiões','Cities and regions')
}
category_art = json.loads((HERE/'category-art-direction.json').read_text())
if set(category_art) != set(categories):
    raise ValueError('Every reading category needs one reviewed art direction')
if any(row['photo'] is not None and row['photo'] not in photos for row in category_art.values()):
    raise ValueError('Category art direction references an unregistered photograph')
contact = {
    '/english/contact/':['Fale com a Ashlyn','Conte o que vem pela frente em inglês. Pode ser uma entrevista, uma candidatura ou uma etapa do IELTS.'],
    '/portuguese/contact/':['Fale com a escola de português','Onde você vai usar o português? Conte quando quer começar e se precisa de algum documento da escola.']
}

def settext(node, value):
    for child in list(node):
        node.remove(child)
    node.text=value

def drop(node, xpath):
    for child in node.xpath(xpath):
        child.drop_tree()

def translate(node):
    for leaf in node.iter():
        if leaf.tag not in ('script','bdi','blockquote') and leaf.text:
            word=leaf.text.strip()
            if word in labels:leaf.text=leaf.text.replace(word,labels[word])
        if leaf.tail and leaf.tail.strip() in labels:
            leaf.tail=leaf.tail.replace(leaf.tail.strip(),labels[leaf.tail.strip()])
        aria=leaf.get('aria-label')
        if aria:
            if aria not in labels and aria.endswith(' links'):aria=aria[:-6]
            leaf.set('aria-label',labels.get(aria,aria))

with (HERE/'page-art-direction.csv').open() as stream:
    page_art = {row['route']: row for row in csv.DictReader(stream)}

# Cropping is relative to each responsive source. No text is embedded in a photo.
@cache
def photo_source(name):
    folder = 'edition' if name in ('moher','mantiqueira','lencois') else 'features'
    base = f'/media/{folder}/{name}'
    with Image.open(HERE.parent / (base[1:]+'.webp')) as original:
        width, height = original.size
    return base, width, height

@cache
def mobile_image_width(name):
    base, _, _ = photo_source(name)
    with Image.open(HERE.parent / (base[1:]+'-m.webp')) as mobile:
        return mobile.width


def plate(name, *, chapter=False, narrow=False, pt_br=False):
    base, width, height = photo_source(name)
    mobile_width = mobile_image_width(name)
    sizes = '(min-width: 1010px) 42vw, 100vw' if narrow or chapter else '100vw'
    founder = name in ('ashlyn-about','ashlyn-teaching')
    alt = ('Ashlyn, fundadora da ASH-TRA' if name == 'ashlyn-about' else
           'Ashlyn dando aula de inglês' if name == 'ashlyn-teaching' else '')
    if not pt_br:
        alt = ('Ashlyn, founder of ASH-TRA' if name == 'ashlyn-about' else
               'Ashlyn teaching English' if name == 'ashlyn-teaching' else '')
    img = html.Element('img', {
        'class':'plate', 'src':base+'.webp', 'alt':alt, 'width':str(width), 'height':str(height),
        'srcset':f'{base}-m.webp {mobile_width}w, {base}.webp {width}w', 'sizes':sizes,
        'loading':'lazy' if chapter else 'eager', 'decoding':'async',
    })
    if founder:img.set('data-founder-portrait','')
    else:img.set('aria-hidden','true')
    if not chapter:
        img.set('fetchpriority','high')
    return img


def picture(doc,u,i,pt):
    main = doc.xpath('//main')[0]
    drop(main, './/img[@class="plate"]')
    drop(doc,'//footer//details[contains(@class,"credits")]')
    if u in page_art:
        row = page_art[u]
        layout = row['layout']
        main.set('data-layout', layout)
        front = main.xpath('./div[@class="front"]|./section[contains(@class,"hero")]')[0]
        if row['photo']:
            front.insert(0, plate(row['photo'], narrow=layout in ('portrait','street'), pt_br=pt))
        # Only use secondary pictures with a specific chapter subject.
        chapter_photo = {1:'paraty', 62:'longroom', 84:'mantiqueira'}.get(i)
        if chapter_photo:
            for section in main.xpath('./div[@class="chapters"]/section[2]/div[@class="prose"]'):
                section.append(plate(chapter_photo, chapter=True))
        return
    story = story_art.get(u)
    slug = u.removeprefix('/blog/category/').strip('/')
    direction = story or category_art.get(slug)
    if not direction:
        return  # Unindexed system pages use the plain recovery masthead.
    front = main.xpath('./section[contains(@class,"hero")]')[0]
    kind = 'story-cover' if story else 'category-cover'
    front.classes.update(['dispatch',kind,kind+'--'+direction['treatment']])
    if direction['photo']:
        front.insert(0,plate(direction['photo']))
    if story:
        front.set('data-story-number',str(story['number']))
        front.insert(0,html.fromstring(
            f'<span class="story-folio" aria-hidden="true">{story["number"]:02d} / 50</span>'))


def portuguese(doc,u,i,info):
    doc.set('lang','pt-BR')
    m=doc.xpath('//main')[0]
    title,lead,*body=info[u]
    settext(m.xpath('.//h1')[0],title)
    if i in (1,62,84):
        a,b={1:('Aulas particulares de ','inglês e português brasileiro'),62:('Inglês ','com a Ashlyn'),84:('Português ','para viver no Brasil')}[i]
        h=m.xpath('.//h1')[0]
        h.text=a
        h.append(html.fromstring('<em>'+b+'</em>'))
    for p in m.xpath('.//div[@class="lead"]/p[1]|.//p[@class="intro"]'):settext(p,lead)
    for p in m.xpath('.//p[@class="rubric" or @class="eyebrow"]'):
        if i!=1:settext(p,'ASH-TRA · '+('Cartas do Brasil' if u.startswith('/blog/') else {'parent':'Idiomas','english':'Escola de inglês','portuguese':'Escola de português'}[doc.get('data-school')]))
    for p in m.xpath('.//nav/span[@aria-current]'):settext(p,title)
    for chapters in m.xpath('./div[@class="chapters"]'):
        fragments=chapters.xpath('.//*[@id]')
        chapters.clear()
        chapters.set('class','editorial-note')
        for el in fragments:chapters.append(html.fromstring(f'<span class="fragment" id="{el.get("id")}"></span>'))
        for para in body:chapters.append(html.fromstring('<p>'+escape(para)+'</p>'))
    for box in m.xpath('.//*[@id="options"]'):
        if i in (1,24):
            box.clear()
            box.set('id','options')
            box.set('class','reader')
            box.append(html.fromstring("""<section class="lab"><h2>Dúvidas sobre as aulas</h2>
<details><summary>Posso começar do zero?</summary><p>Sim, em português. Para o inglês, a Ashlyn trabalha com adultos que já usam o idioma.</p></details>
<details><summary>Quanto custa?</summary><p><a href="/pricing/">Consulte o valor e calcule o total de horas</a>.</p></details>
<details><summary>Como escolho o horário?</summary><p>Envie sua preferência de dia útil. A escola confere a disponibilidade antes de confirmar a aula on-line.</p></details>
<details><summary>Vou receber um certificado?</summary><p>Antes da matrícula, consulte a escola sobre o documento de que precisa e os critérios de emissão.</p></details></section>"""))
        elif i in (210,211,216):
            from catalog import PAGES,tr
            page=PAGES[{210:'privacy/',211:'terms/',216:'accessibility/'}[i]]
            box.clear()
            box.set('class','reader')
            box.set('id','options')
            article=html.fromstring('<article class="copy" id="policy-main"></article>')
            for label,paragraph in page.sections:
                sentence=tr(paragraph,'pt-BR')
                if i==211 and label.startswith('English lessons'):
                    sentence=sentence.split('. ')[0]+'.'
                if i==216:sentence=sentence.replace(' Os cronômetros só começam quando você quiser.','')
                article.append(html.fromstring('<h2>'+escape(tr(label,'pt-BR'))+'</h2>'))
                article.append(html.fromstring('<p>'+escape(sentence)+'</p>'))
            box.append(article)
        elif i==106:box.drop_tree()
    for desk in m.xpath('.//*[@id="request-desk"]'):
        key=desk.get('data-key')
        src=insert_request('<section class="contact-guide"></section>',u[1:],'/',lambda en,br:br)
        replacement=html.fromstring(src).xpath('//*[@id="request-desk"]')[0]
        replacement.set('data-key',key)
        replacement.xpath('.//a[@href="/privacy/"]')[0].set("href","/legal/privacy/")
        for option in desk.xpath('.//select[@name="service"]/option[@value="help"][position()>1]'):
            el=deepcopy(option)
            el.text={'Regular private lessons':'Aulas particulares regulares','Business English':'Inglês para negócios','Everyday Portuguese':'Português cotidiano','Professional Portuguese':'Português profissional','IELTS mock assessment':'Simulado IELTS'}.get(el.text,el.text)
            replacement.xpath('.//select[@name="service"]')[0].append(el)
        drop(replacement,'.//*[@id="manual-send"]/*')
        replacement.xpath('.//*[@id="manual-send"]')[0].text=''
        desk.getparent().replace(desk,replacement)
    if i in (1,62,84,33,14,63,19,21):
        supplement={
          1:[('Inglês com a Ashlyn','Se você sabe explicar um projeto por escrito, mas trava nas perguntas da entrevista, podemos trabalhar justamente essa conversa.'),('Português para o cotidiano','Mudar de país traz decisões pequenas e urgentes. Uma ligação para a imobiliária pode ser o assunto mais importante da semana.')],
          62:[('Sua próxima entrevista','Ouvindo sua resposta, consigo perceber qual foi sua contribuição ou só o que a equipe fez? É um bom ponto de partida para nossa conversa.'),('Uma data de prova','Se já tem uma meta para o IELTS, diga qual nota precisa em cada habilidade. Você pode pedir uma avaliação antes de decidir quantas aulas fazer.')],
          84:[('Seu primeiro mês no Brasil','Se o mais urgente é conversar com a escola dos filhos ou com a equipe do trabalho, comece por aí. Você pode explicar a situação em inglês.'),('Comprovantes de estudo','Se outra instituição pediu um documento, consulte a escola sobre o que pode ser comprovado antes de confirmar o curso.')],
          33:[('Antes de vir para o Brasil','Comecei a dar aulas de inglês na Irlanda em 2012. No atendimento a estudantes internacionais, conheci também as dificuldades fora da sala de aula.'),('Formação docente','Tenho o CELTA e o certificado TEFL de nível 5, com 168 horas. Também fiz a formação para professores de IELTS da IDP.')],
          14:[('Ensino de inglês','Ashlyn tem o CELTA e o certificado TEFL de nível 5, de 168 horas, da London Teacher Training Academy.'),('Preparação para o IELTS','Ashlyn concluiu a formação Preparation to Teach IELTS da IDP IELTS Australia. Só a organização do exame pode emitir o resultado oficial.')],
          63:[('Experiência','Ashlyn começou a ensinar na Irlanda em 2012. Sua formação inclui CELTA, TEFL de nível 5 e preparação de professores para o IELTS pela IDP.')],
          19:[('Comentários originais','Nas avaliações de inglês, você pode buscar por nome ou assunto e ler cada comentário no idioma em que foi enviado.')],
          21:[('Experiências individuais','Uma nota de prova mencionada por um aluno descreve a trajetória daquela pessoa. O tempo de preparação e o ponto de partida variam.')]
        }
        note=m.xpath('.//*[@class="editorial-note"]')[0]
        for title_pt,paragraph in supplement[i]:
            note.append(html.fromstring('<h2>'+escape(title_pt)+'</h2>'))
            note.append(html.fromstring('<p>'+escape(paragraph)+'</p>'))
    if u in contact:
        drop(m,'./section[contains(@class,"testimonial") or @class="student-reviews"]')
        for p in m.xpath('./p[@class="email"]'):settext(p,'E-mail da escola · '+INBOX)
    if u in stories:
        drop(m,".//article/p[3]")
        for el,para in zip(m.xpath('.//article/p'),body):settext(el,para)
        settext(m.xpath('.//section[@class="reader-end"]/h2')[0],'Vai morar no Brasil?')
        settext(m.xpath('.//section[@class="reader-end"]/p')[0],'Conte em que situação gostaria de falar português com mais autonomia.')
    translate(doc)
    for service in doc.xpath('//header/nav[@class="at-util"]//div[@class="at-utility-links"]/a'):
        path=service.get('href')
        label={'/help/':'Help','/verify/':'Verify','/search/':'Search'}.get(path)
        if label:
            text_node=service.xpath('./span')
            if text_node:settext(text_node[0],label)
    from navigation import announcement_bar
    for bar in doc.xpath('//header/div[@class="at-alert"]'):
        localized=html.fromstring(announcement_bar('pt'))
        translate(localized)
        bar.getparent().replace(bar,localized)
    settext(doc.xpath('//footer//div[@class="at-sign"]/h2/em')[0], "online")
    for el in m.xpath('.//a[@href=$mail]',mail='mailto:'+INBOX):settext(el,INBOX)
    for el in m.xpath('.//a[@href]'):
        url=urlsplit(el.get('href'))
        path=url.path
        if el.xpath('ancestor::*[@id="request-desk"]'):continue
        if path in info:
            name,intro=info[path][:2]
            if el.xpath('.//strong'):
                settext(el.xpath('.//strong')[0],name)
                for s in el.xpath('.//strong/following-sibling::span'):settext(s,intro if path!='/pricing/' else 'Consulte o valor por hora e faça uma estimativa.')
                for s in el.xpath('.//small'):settext(s,group(path,True))
            else:
                caption=short.get(path,name)
                if 'invitation' in el.classes or 'destination' in el.classes:caption=action.get(path,caption)
                if path=='/english/contact/':caption='Falar com a Ashlyn'
                if path=='/portuguese/contact/':caption='Falar com a escola de português'
                settext(el,caption)
        elif path.startswith('/portal/'):settext(el,'Acessar o Campus')
        elif path=='/blog/feed.xml':settext(el,'Acompanhar por RSS')
        elif url.fragment and not path:settext(el,{'options':'Ver opções','newsletter':'Acompanhar por RSS','request-desk':'Português brasileiro'}.get(url.fragment,'Continuar'))
        elif path.startswith('/media/handbook'):el.set('href','/media/handbook-pt.txt');settext(el,'Manual do aluno')
        elif url.netloc=='wa.me':
            for child in list(el):
                if child.tag!='img' or child.get('class')!='brand-icon':el.remove(child)
            label=etree.SubElement(el,'span')
            label.text='WhatsApp'
        elif url.scheme=='https':settext(el,{'ielts.org':'IELTS · '+('Academic' if 'academic' in path else 'General Training' if 'general' in path else 'Site oficial'),'www.gov.br':'Inep · CELPE-Bras' if 'inep' in path else 'Ministério da Justiça','www.coe.int':'Conselho da Europa'}.get(url.netloc,url.netloc))
    for el in doc.xpath('//a[@href]|//link[@type="application/rss+xml"]'):
        path=urlsplit(el.get('href')).path
        if path in info or path=='/blog/feed.xml':el.set('href','/pt-br'+el.get('href'))
    for node in doc.xpath('//title'):node.text=title+' · ASH-TRA'
    for node in doc.xpath('//link[@rel="canonical"]'):node.set('href',ORIGIN+'/pt-br'+u)
    for meta in doc.xpath('//meta[@content]'):
        key=meta.get('property') or meta.get('name') or ''
        if key.endswith('description'):meta.set('content',lead)
        if key.endswith(':title'):meta.set('content',title+' · ASH-TRA')
        if key=='og:url':meta.set('content',ORIGIN+'/pt-br'+u)
        if key=='og:locale':meta.set('content','pt_BR')
        if key.endswith(':image'):meta.set('content',meta.get('content').replace('-en.jpg','-pt.jpg'))
    for script in doc.xpath('//script[@type="application/ld+json"]'):
        # Keep the institutional IDs shared, but localise all page-level references.
        data=json.loads(script.text)
        for node in data.get('@graph',[data]):
            kind=node['@type']
            if kind=='EducationalOrganization':
                continue
            if kind=='WebSite':
                node['inLanguage']=['en','pt-BR']
                continue
            url=ORIGIN+'/pt-br'+u
            if '@id' in node:node['@id']=node['@id'].replace(ORIGIN+u,url,1)
            if kind=='BreadcrumbList':
                for crumb in node['itemListElement']:
                    route=crumb['item'].removeprefix(ORIGIN)
                    crumb['item']=ORIGIN+'/pt-br'+route
                    crumb['name']=title if route==u else short.get(route,info.get(route,['ASH-TRA'])[0])
                continue
            node.update(name=title,description=lead,inLanguage='pt-BR',url=url)
            if 'breadcrumb' in node:node['breadcrumb']={'@id':url+'#breadcrumb'}
            if 'image' in node:node['image']=doc.xpath('string(//meta[@property="og:image"]/@content)')
            if kind=='Article':
                node.update(headline=title,mainEntityOfPage={'@id':url})
            entity=node.get('mainEntity',{})
            if '@id' in entity:entity['@id']=entity['@id'].replace(ORIGIN+u,url,1)
            if entity.get('@type')=='Course':entity.update(name=title,description=lead)
            if entity.get('@type')=='Person':entity.update(jobTitle='Professora de inglês',url=url)
        script.text=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')

short={'/':'Início','/about/':'Sobre','/english/':'Inglês','/portuguese/':'Português','/school/':'Escolas','/pricing/':'Valores','/book/':'Solicitar horário','/apply/':'Inscrição','/courses/':'Cursos','/blog/':'Cartas do Brasil','/contact/':'Contato','/admissions/':'Admissão','/english/ielts/':'IELTS','/portuguese/celpe-bras/':'CELPE-Bras','/reviews/':'Avaliações','/school/teachers/ashlyn/':'Conheça a Ashlyn'}
action={**short,'/english/':'Conheça a escola de inglês','/portuguese/':'Conheça a escola de português','/pricing/':'Calcular o valor das aulas','/contact/':'Fale com a escola','/apply/':'Solicitar matrícula'}

def group(u,pt):
    name=u.strip('/').split('/')[0]
    pair={'english':('English School','Escola de inglês'),'portuguese':('Portuguese School','Escola de português'),'blog':('Letters from Brazil','Cartas do Brasil'),'students':('Student support','Atendimento ao aluno'),'courses':('Courses','Cursos'),'legal':('Policies','Políticas'),'policies':('Policies','Políticas'),'about':('About','Sobre'),'school':('Schools','Escolas')}.get(name,('ASH-TRA','ASH-TRA'))
    return pair[pt]

def language_flag(en):
    flag = ('<path fill="#fff" d="M0 0h24v16H0z"/><path fill="#169b62" d="M0 0h8v16H0z"/>'
            '<path fill="#ff883e" d="M16 0h8v16h-8z"/>' if en else
            '<path fill="#009b3a" d="M0 0h24v16H0z"/><path fill="#ffdf00" d="m12 1 10 7-10 7L2 8z"/>'
            '<circle cx="12" cy="8" r="4.2" fill="#002776"/>')
    return html.fromstring(f'<svg viewBox="0 0 24 16" aria-hidden="true" focusable="false">{flag}</svg>')


def language_link(link, pt, english_url):
    target = english_url if pt else '/pt-br' + english_url
    code = 'en' if pt else 'pt-BR'
    label = 'English · Mudar para inglês' if pt else 'Português · Switch to Portuguese'
    link.attrib.update({'href':target, 'hreflang':code,
                        'class':'read-language', 'aria-label':label, 'title':label})
    settext(link, '')
    link.append(language_flag(pt))


def pricing(doc, pt):
    # Keep the rate readable before JS and share the same data with the calculator.
    lead = doc.xpath('//main//div[@class="lead"]/p')[0]
    before, after = lead.text.split(f'US${RATE}')
    lead.text = before
    rate = etree.SubElement(lead, 'strong', {'data-hourly-rate':''})
    rate.text, rate.tail = f'US${RATE}', after
    description = ('Consulte a tarifa horária de aulas individuais de inglês ou português e estime o valor para o total de horas desejado.'
                   if pt else 'See the hourly rate for English or Brazilian Portuguese and estimate the total for any number of teaching hours.')
    for node in doc.xpath('//meta[@name="description" or @property="og:description" or @name="twitter:description"]'):
        node.set('content', description)
    for script in doc.xpath('//script[@type="application/ld+json"]'):
        schema = json.loads(script.text)
        for item in schema.get('@graph', [schema]):
            if item.get('@type') == 'WebPage':
                item['description'] = description
        script.text = json.dumps(schema, ensure_ascii=False, separators=(',',':')).replace('<',r'\u003c')


def acknowledgements(doc, pt):
    section = etree.SubElement(doc.xpath('//main')[0], 'section', {'class':'copy-photo-credits'})
    etree.SubElement(section, 'h2').text = 'Créditos das fotografias' if pt else 'Photo acknowledgements'
    listing = etree.SubElement(section, 'ul')
    for name in ('mantiqueira','lake','lencois','longroom','gabinete','moher','paraty','brasilia',
                 'ashlyn-about','ashlyn-teaching'):
        photo = photos[name]
        credit = etree.SubElement(etree.SubElement(listing, 'li'), 'p')
        if name.startswith('ashlyn-'):
            credit.text = ('Ashlyn · Foto fornecida pela fundadora e aprovada para uso no site em 21 de dezembro de 2026.'
                           if pt else 'Ashlyn · Photo supplied by the founder and approved for website use on 21 December 2026.')
            continue
        source = etree.SubElement(credit, 'a', href=quote(photo['provenance'], safe=':/,_'))
        source.text = photo['alt']
        source.tail = ' · © ' + photo['credit'] + ' · '
        licence = etree.SubElement(credit, 'a', href=photo['rights'])
        kind, version = photo['rights'].strip('/').split('/')[-2:]
        licence.text = f'{kind.upper()} {version} · Creative Commons'
        licence.tail = ' · Recorte e compressão' if pt else ' · Cropped and compressed'


def apply_policy(doc,key,pt,policies):
    content=policies[key]['pt' if pt else 'en']
    main=doc.xpath('//main')[0]
    heading=main.xpath('.//h1')[0]
    settext(heading,content['title'])
    doc.xpath('//title')[0].text=content['title']+' · ASH-TRA'
    for meta in doc.xpath('//meta[@property="og:title" or @name="twitter:title"]'):
        meta.set('content',content['title']+' · ASH-TRA')
    for meta in doc.xpath('//meta[@name="description" or @property="og:description" or @name="twitter:description"]'):
        meta.set('content',content['lead'])
    for script in doc.xpath('//script[@type="application/ld+json"]'):
        data=json.loads(script.text)
        for node in data.get('@graph',[data]):
            if node.get('@type')=='WebPage':node.update(name=content['title'],description=content['lead'])
        script.text=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
    lead=main.xpath('.//div[contains(@class,"lead")]/p[1] | .//p[@class="intro"]')
    if lead:settext(lead[0],content['lead'])
    options=main.xpath('.//*[@id="options"]')
    box=options[0] if options else etree.SubElement(main,'section',id='options')
    for child in list(box):box.remove(child)
    box.set('class','reader')
    box.set('aria-labelledby','policy-details')
    article=html.Element('article',{'class':'copy','id':'policy-details'})
    for title,paragraph in content['sections']:
        article.append(html.fromstring('<section><h2>'+escape(title)+'</h2><p>'+escape(paragraph)+'</p></section>'))
    box.append(article)
    if key=='preferences':
        label='Restaurar avisos' if pt else 'Restore announcements'
        box.append(html.fromstring('<button type="button" data-reset-notice>'+escape(label)+'</button>'))


def apply_report(doc,pt):
    main=doc.xpath('//main')[0]
    data=(
      ('Report a website issue','Tell us what went wrong on the ASH-TRA website. Reports help us review technical problems, broken links, access barriers, inaccurate content and privacy concerns.',
       [('What you can report','Use this page for a page that will not load, a broken link or control, an accessibility barrier, incorrect or outdated website information, a possible privacy issue, or another problem with the public website.'),
        ('What to include','Give the page address, what you expected to happen, what happened instead, the device and browser or assistive technology involved, and the approximate time. For a privacy concern, describe the location and issue without forwarding another person’s information.'),
        ('Send your report','Use the school contact form and begin your message with “Website report”. Choose the closest topic and include only information needed to understand the issue. Do not send passwords, payment-card data, identity documents or private student records through a general enquiry.'),
        ('What happens next','A report is an enquiry for review. It does not create an account, confirm a booking, guarantee a response time or replace an urgent safeguarding or legal reporting route. If the issue concerns an active lesson, contact the school directly through your usual student support channel.')],
       'Send a website report','Reportar um problema no site','Conte o que aconteceu no site da ASH-TRA. Os relatos ajudam a analisar problemas técnicos, links quebrados, barreiras de acesso, informações incorretas e dúvidas de privacidade.',
       [('O que você pode relatar','Use esta página para informar que uma página não abre, um link ou controle não funciona, existe uma barreira de acessibilidade, uma informação do site está incorreta ou desatualizada, há uma possível questão de privacidade ou ocorreu outro problema no site público.'),
        ('O que incluir','Informe o endereço da página, o que esperava que acontecesse, o que ocorreu, o aparelho e navegador ou tecnologia assistiva usados e o horário aproximado. Em uma questão de privacidade, descreva o local e o problema sem encaminhar dados de outra pessoa.'),
        ('Como enviar','Use o formulário de contato da escola e comece a mensagem com “Relato sobre o site”. Escolha o assunto mais próximo e inclua apenas o necessário para entendermos o problema. Não envie senhas, dados de cartão, documentos de identidade ou registros privados de alunos em uma consulta geral.'),
        ('Próximos passos','O relato é uma consulta para análise. Ele não cria uma conta, não confirma horário, não garante prazo de resposta e não substitui um canal urgente de proteção ou denúncia legal. Se o problema afetar uma aula em andamento, fale com a escola pelo canal habitual de atendimento ao aluno.')],
       'Enviar relato sobre o site')
    )
    if pt:
        title,lead,sections,_,pt_title,pt_lead,pt_sections,action=data
        title,lead,sections=pt_title,pt_lead,pt_sections
    else:
        title,lead,sections=data[:3]
        action=data[3]
    settext(main.xpath('.//h1')[0],title)
    doc.xpath('//title')[0].text=title+' · ASH-TRA'
    for meta in doc.xpath('//meta[@property="og:title" or @name="twitter:title"]'):
        meta.set('content',title+' · ASH-TRA')
    for meta in doc.xpath('//meta[@name="robots"]'):
        meta.set('content','index,follow')
    for meta in doc.xpath('//meta[@name="description" or @property="og:description" or @name="twitter:description"]'):
        meta.set('content',lead)
    options=main.xpath('.//*[@id="options"]')
    box=options[0] if options else etree.SubElement(main,'section',id='options')
    for child in list(box):box.remove(child)
    box.set('class','reader')
    article=html.Element('article',{'class':'copy','id':'report-details'})
    for heading,paragraph in sections:
        article.append(html.fromstring('<section><h2>'+escape(heading)+'</h2><p>'+escape(paragraph)+'</p></section>'))
    box.append(article)
    link='/pt-br/contact/?intent=support' if pt else '/contact/?intent=support'
    box.append(html.fromstring('<a class="button" href="'+link+'">'+escape(action)+'</a>'))


def apply_sitemap(doc,pt):
    from navigation import C
    main=doc.xpath('//main')[0]
    title='Mapa do site' if pt else 'Sitemap'
    settext(main.xpath('.//h1')[0],title)
    options=main.xpath('.//*[@id="options"]')
    if not options:return
    box=options[0]
    for child in list(box):box.remove(child)
    box.set('class','reader')
    box.set('aria-label',title)
    article=html.Element('article',{'class':'copy','id':'sitemap-navigation'})
    def path(url):return ('/pt-br'+url) if pt and url.startswith('/') else url
    def name(text):return labels.get(text,text)
    def add_list(parent,items):
        ul=etree.SubElement(parent,'ul')
        for label,url in items.items():
            etree.SubElement(ul,'li').append(html.fromstring('<a href="'+escape(path(url))+'">'+escape(name(label))+'</a>'))
    for section,groups in C['primary'].items():
        block=etree.SubElement(article,'section')
        etree.SubElement(block,'h2').text=name(section)
        for group,items in groups.items():
            subsection=etree.SubElement(block,'section')
            etree.SubElement(subsection,'h3').text=name(group)
            add_list(subsection,items)
    utilities={'Useful pages':{'Help':'/help/','Search':'/search/','Verify':'/verify/','Sitemap':'/sitemap/','Report':'/report/'},
               'Policies':{'Privacy':'/legal/privacy/','Terms':'/legal/terms/','Cookies':'/legal/cookies/','Cookie preferences':'/legal/cookie-preferences/','Accessibility':'/legal/accessibility/'}}
    utilities={name(k):{name(label):url for label,url in items.items()} for k,items in utilities.items()}
    for section,items in utilities.items():
        block=etree.SubElement(article,'section')
        etree.SubElement(block,'h2').text=section
        add_list(block,items)
    box.append(article)


def apply_search(doc,pt,visible,info):
    listing=doc.xpath('//div[@class="results"]')
    if not listing:return
    box=listing[0]
    for child in list(box):box.remove(child)
    current='/search/'
    for url in visible:
        if url==current:continue
        local='/pt-br'+url if pt else url
        title=info.get(url,[''])[0]
        link=html.Element('a',href=local)
        link.text=title
        box.append(link)


def apply_route_index(doc,pt,visible,info):
    listing=doc.xpath('//*[@id="atlas-list"]')
    box=listing[0] if listing else etree.SubElement(doc.xpath('//main')[0],'div',id='atlas-list')
    for child in list(box):box.remove(child)
    for url in visible:
        local='/pt-br'+url if pt else url
        link=html.Element('a',href=local)
        etree.SubElement(link,'strong').text=info.get(url,[''])[0]
        box.append(link)


def release(out,visible,ids,urls):
    from student_release import file
    from about_pages import apply as apply_about_page
    register=[[],[]]
    info={urls[i]:v for i,v in copy.items()}
    info.pop('/language/',None)
    info.update(contact)
    info.update({u:v[:4] for u,v in stories.items()})
    for slug,(pt,en) in categories.items():
        info['/blog/category/'+slug+'/']=[pt,'Crônicas de Cartas do Brasil sobre '+pt[0].lower()+pt[1:]+'.']
    policies=json.loads((HERE/'policy-copy.json').read_text())
    for key,number in [('privacy',210),('terms',211),('cookies',212),('preferences',213),('accessibility',216)]:
        info[urls[number]]=[policies[key]['pt']['title'],policies[key]['pt']['lead']]
    info['/report/']=['Reportar um problema no site','Conte à ASH-TRA sobre um problema técnico, link quebrado, barreira de acessibilidade, informação incorreta, questão de privacidade ou outro problema no site público.']
    expected = set(visible) - story_art.keys() - {'/blog/category/'+k+'/' for k in categories}
    if expected != page_art.keys():
        raise ValueError(f'Missing or obsolete page art directions: {expected ^ page_art.keys()}')
    states=[urls[i] for i in range(224,229)]
    assert set(info)==set(visible+states),set(visible+states)^set(info)
    feed=ET.parse(out/'blog/feed.xml')
    channel=feed.find('channel')
    channel.find('language').text='pt-BR'
    channel.find('title').text='Cartas do Brasil · ASH-TRA'
    channel.find('link').text=ORIGIN+'/pt-br/blog/'
    channel.find('description').text=info['/blog/'][1]
    for item in channel.findall('item'):
        addr=item.findtext('link').removeprefix(ORIGIN)
        for k,value in zip(['title','description'],info[addr]):item.find(k).text=value
        for k in ('link','guid'):
            if item.find(k) is not None:item.find(k).text=ORIGIN+'/pt-br'+addr
    (out/'pt-br/blog').mkdir(exist_ok=True,parents=True)
    feed.write(out/'pt-br/blog/feed.xml',encoding='utf-8',xml_declaration=True)
    for u in dict.fromkeys(visible+states):
        en=html.fromstring(file(out,u).read_text())
        i=ids.get(u)
        if u in stories:
            nav=en.xpath('//article/nav')[0]
            nav.addprevious(html.fromstring('<p>'+escape(stories[u][-1])+'</p>'))
            category=nav[0].get('href')
            siblings=html.fromstring(file(out,category).read_text()).xpath('//*[@id="articles"]/a/@href')
            cousin=siblings[(siblings.index(u)+1)%len(siblings)]
            nav[1].set('href',cousin)
            settext(nav[1],'Read next · '+html.fromstring(file(out,cousin).read_text()).xpath('string(//h1)'))
        if i==223:
            en.xpath('//main/div[@class="front"]')[0].addnext(html.fromstring('<nav class="pathways"><a href="/">English</a><a href="/pt-br/">Português</a></nav>'))
        if i in (125,135):
            for link in en.xpath('//*[@id="options"]/nav/a[2]'):settext(link,'Brazilian Portuguese · form below')
        if i==211:
            for paragraph in en.xpath('//*[@id="options"]//p'):
                if 'document fee and minimum' in paragraph.text_content():
                    settext(paragraph,paragraph.text_content().split('. ')[0]+'.')
        if i==216:
            for paragraph in en.xpath('//*[@id="options"]//p'):
                if 'Timers only' in paragraph.text_content():
                    settext(paragraph,paragraph.text_content().split(' Timers')[0])
        if i==106:
            en.xpath('//*[@id="options"]')[0].append(html.fromstring('<a href="/students/handbook/">Read the student handbook</a>'))
        for pt,doc in enumerate([en,deepcopy(en)]):
            addr=('/pt-br' if pt else '')+u
            if pt:portuguese(doc,u,i,info)
            if i in (210,211,212,213,216):
                apply_policy(doc,{210:'privacy',211:'terms',212:'cookies',213:'preferences',216:'accessibility'}[i],pt,policies)
            # Organisation, teacher, school and experience pages share a complete
            # editorial structure in both languages. The older Portuguese intro
            # records remain in use for other routes only.
            apply_about_page(doc,u,pt)
            if i==223 and pt:
                a=doc.xpath('//main/nav[@class="pathways"]/a')[0]
                a.set('href','/');settext(a,'English')
            for link in doc.xpath('//header//a[@data-reading-switch]'):
                language_link(link, pt, u)
            if i == 12:
                pricing(doc, pt)
            if i == 218:
                acknowledgements(doc, pt)
            for lang,target in [('en',u),('pt-BR','/pt-br'+u),('x-default',u)]:
                doc.xpath('//head')[0].append(html.fromstring(f'<link rel="alternate" hreflang="{lang}" href="{ORIGIN+target}">',parser=html.HTMLParser()).xpath('//link')[0])
            if i==221:
                apply_sitemap(doc,pt)
                apply_route_index(doc,pt,visible,info)
            if i==222:apply_search(doc,pt,visible,info)
            if i==228:apply_report(doc,pt)
            if i==100:
                menu=html.fromstring('<nav class="journal-index" aria-label="'+('Temas' if pt else 'Topics')+'"></nav>')
                for slug,(br,en_label) in categories.items():
                    href=('/pt-br' if pt else '')+'/blog/category/'+slug+'/'
                    menu.append(html.fromstring(f'<a href="{href}">{br if pt else en_label}</a>'))
                doc.xpath('//*[@id="options"]')[0].addprevious(menu)
            for crumb in doc.xpath('//nav[@class="trail"]'):
                crumb.append(html.fromstring('<span aria-current="page">'+escape(doc.xpath('string(//h1)'))+'</span>'))
            picture(doc,u,i,pt)
            fonts = ['source-sans-3-latin-400-normal','bodoni-moda-latin-400-normal']
            if i in (1,62,84):
                fonts.append('bodoni-moda-latin-400-italic')
            style = doc.xpath('//link[@rel="stylesheet"]')[0]
            for font in fonts:
                style.addprevious(html.Element('link', {
                    'rel':'preload', 'as':'font', 'type':'font/woff2', 'crossorigin':'anonymous',
                    'href':f'/media/edition/{font}.woff2'
                }))
            for form in doc.xpath('//*[@id="study-request"]'):
                form.set('data-tuition-rate',str(RATE))
                # Service codes are fixed by the existing intake contract. Separate
                # programme IDs distinguish the choices sharing the "help" code.
                english=doc.get('data-school')=='english'
                options=form.xpath('.//select[@name="service"]/option')
                fallback=(['choose','reading','listening','mock','business'] if english else
                          ['choose','private','everyday','professional','celpe'])
                for opt,key in zip([o for o in options if o.get('value')=='help'],fallback,strict=True):
                    opt.set('data-programme',key)
                if english:
                    options[0].addnext(html.fromstring('<option value="help" data-programme="ielts">IELTS</option>'))
                for output in form.xpath('.//output[@id="estimate"]'):
                    output.set('aria-live','polite')
                if form.xpath('.//*[@id="verification"]'):
                    form.addnext(html.fromstring('<button type="button" id="retry-verification" hidden="">'+('Tentar verificar novamente' if pt else 'Retry verification')+'</button>'))
            if pt:
                for link in doc.xpath('//a[starts-with(@href,"/portal/") or starts-with(@href,"/campus/")]'):
                    parsed=urlsplit(link.get('href'))
                    params=dict(parse_qsl(parsed.query))
                    params['lang']='pt'
                    link.set('href',parsed._replace(query=urlencode(params)).geturl())
            apply_identity(doc,i,pt)
            if u in visible:decorate(doc,u,pt,register)
            dest=file(out,addr)
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_text(html.tostring(doc,encoding='unicode',doctype='<!doctype html>'))
    catalogue(out,register)
    (out/'404.html').write_text(file(out,'/404/').read_text())

def organise_atlas(doc,pt,ids):
    groups=[
        ('Schools and teachers','Escolas e professores'),('English and IELTS','Inglês e IELTS'),
        ('Portuguese and CELPE-Bras','Português e CELPE-Bras'),('Course options','Opções de curso'),
        ('Fees and admissions','Valores e matrícula'),('Student support','Atendimento ao aluno'),
        ('Letters from Brazil','Cartas do Brasil'),('Policies and privacy','Políticas e privacidade'),
        ('Contact and help','Contato e ajuda')]
    def topic(url):
        n=ids.get(url,0)
        if url.startswith('/blog/'):return 6
        if n in (25,171,172,173,174,175,221,222,223) or url in contact:return 8
        if n in (12,176,177) or 123<=n<=140:return 4
        if 141<=n<=158 or n in (121,122):return 5
        if 210<=n<=220 or n in (178,179):return 7
        if 62<=n<=83 or n in (19,20,21,33):return 1
        if 84<=n<=99:return 2
        if 36<=n<=61 or 112<=n<=120:return 3
        return 0
    select=doc.xpath('//*[@id="atlas-topic"]')[0]
    drop(select,'./option[position()>1]')
    for index,pair in enumerate(groups):
        select.append(html.fromstring(f'<option value="area-{index}">{pair[pt]}</option>'))
    listing=doc.xpath('//*[@id="atlas-list"]')[0]
    for item in listing.xpath('./a'):
        index=topic(item.get('href').removeprefix('/pt-br'))
        item.set('data-topic','area-'+str(index))
        if index in (1,2):item.set('data-school-id','english' if index==1 else 'portuguese')
        for small in item.xpath('./small'):settext(small,groups[index][pt])
    for item in sorted(listing.xpath('./a'),key=lambda a:a.get('data-topic')):listing.append(item)
