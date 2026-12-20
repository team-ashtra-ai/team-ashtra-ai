"""Publish matching public editions. Account and transaction screens stay private."""
from copy import deepcopy
from html import escape
import json
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from lxml import html
from catalog import ORIGIN, RATE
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
            if aria.endswith(' links'):aria=aria[:-6]
            leaf.set('aria-label',labels.get(aria,aria))

def picture(doc,u,i,pt):
    school=doc.get('data-school')
    pool={'english':['moher','longroom','lake'],'portuguese':['paraty','mantiqueira','lencois','brasilia','gabinete'],
          'parent':['mantiqueira','lake','paraty','moher','lencois','longroom','gabinete']}[school]
    pick={1:'mantiqueira',62:'moher',84:'paraty',33:'lake',3:'longroom',28:'lencois',12:'lake'}
    story_direction=story_art.get(u)
    category_slug=u.removeprefix('/blog/category/').strip('/') if u.startswith('/blog/category/') else ''
    category_direction=category_art.get(category_slug)
    direction=story_direction or category_direction
    front=doc.xpath('//main/*[contains(@class,"hero")]')
    if front:
        front[0].classes.add('dispatch')
        if story_direction:
            front[0].classes.add('story-cover')
            front[0].classes.add('story-cover--'+direction['treatment'])
            front[0].set('data-story-number',str(direction['number']))
            if not front[0].xpath('.//span[@class="story-folio"]'):
                front[0].insert(0,html.fromstring(
                    f'<span class="story-folio" aria-hidden="true">{direction["number"]:02d} / 50</span>'))
            if direction['photo']:
                if not front[0].xpath('.//img[@class="plate"]'):
                    front[0].insert(0,html.fromstring('<img class="plate" alt="">'))
            else:
                drop(front[0],'.//img[@class="plate"]')
        elif category_direction:
            front[0].classes.add('category-cover')
            front[0].classes.add('category-cover--'+direction['treatment'])
            if direction['photo']:
                if not front[0].xpath('.//img[@class="plate"]'):
                    front[0].insert(0,html.fromstring('<img class="plate" alt="">'))
            else:
                drop(front[0],'.//img[@class="plate"]')
        elif not front[0].xpath('.//img[@class="plate"]'):
            front[0].insert(0,html.fromstring('<img class="plate" alt="">'))
    for k,img in enumerate(doc.xpath('//main//img[@class="plate"]')):
        if direction:
            name=direction['photo']
            if not name:
                continue
        else:
            name=pick.get(i,pool[(i or sum(map(ord,u)))%len(pool)])
        if k:name=pool[(pool.index(name)+1)%len(pool)]
        folder='edition' if name in ('moher','madeira','mantiqueira','lencois') else 'features'
        base=f'/media/{folder}/{name}'
        img.attrib.update({'src':base+'.webp','srcset':base+'-m.webp 720w, '+base+('.webp 1920w' if folder=='edition' else '.webp 1520w'),
                           'sizes':'100vw','loading':'lazy' if k else 'eager','decoding':'async'})
        if not k:img.set('fetchpriority','high')
    drop(doc,'//footer//details[contains(@class,"credits")]')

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
          33:[('Antes de vir para o Brasil','Comecei a dar aulas de inglês em Dublin em 2012. No atendimento a estudantes internacionais, conheci também as dificuldades fora da sala de aula.'),('Formação docente','Tenho o CELTA e o certificado TEFL de nível 5, com 168 horas. Também fiz a formação para professores de IELTS da IDP.')],
          14:[('Ensino de inglês','Ashlyn tem o CELTA e o certificado TEFL de nível 5, de 168 horas, da London Teacher Training Academy.'),('Preparação para o IELTS','Ashlyn concluiu a formação Preparation to Teach IELTS da IDP IELTS Australia. Só a organização do exame pode emitir o resultado oficial.')],
          63:[('Experiência','Ashlyn começou a ensinar em Dublin em 2012. Sua formação inclui CELTA, TEFL de nível 5 e preparação de professores para o IELTS pela IDP.')],
          19:[('Comentários originais','Nas avaliações de inglês, você pode buscar por nome ou assunto e ler cada comentário no idioma em que foi enviado.')],
          21:[('Experiências individuais','Uma nota de prova mencionada por um aluno descreve a trajetória daquela pessoa. O tempo de preparação e o ponto de partida variam.')]
        }
        note=m.xpath('.//*[@class="editorial-note"]')[0]
        for title_pt,paragraph in supplement[i]:
            note.append(html.fromstring('<h2>'+escape(title_pt)+'</h2>'))
            note.append(html.fromstring('<p>'+escape(paragraph)+'</p>'))
    if u in contact:
        drop(m,'./section[contains(@class,"testimonial") or @class="student-reviews"]')
        for p in m.xpath('./p[@class="email"]'):settext(p,'E-mail da escola · ashtra.hq@gmail.com')
    if u in stories:
        drop(m,".//article/p[3]")
        for el,para in zip(m.xpath('.//article/p'),body):settext(el,para)
        settext(m.xpath('.//section[@class="reader-end"]/h2')[0],'Vai morar no Brasil?')
        settext(m.xpath('.//section[@class="reader-end"]/p')[0],'Conte em que situação gostaria de falar português com mais autonomia.')
    translate(doc)
    for el in m.xpath('.//a[@href="mailto:ashtra.hq@gmail.com"]'):settext(el,'ashtra.hq@gmail.com')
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
        data={'@context':'https://schema.org','@type':'Article' if u in stories else 'WebPage','name':title,'description':lead,'inLanguage':'pt-BR','url':ORIGIN+'/pt-br'+u,'publisher':{'@type':'EducationalOrganization','name':'ASH-TRA','url':ORIGIN+'/pt-br/'}}
        if u in stories:data['headline']=title
        script.text=json.dumps(data,ensure_ascii=False).replace('<',r'\u003c')

short={'/':'Início','/about/':'Sobre','/english/':'Inglês','/portuguese/':'Português','/school/':'Escolas','/pricing/':'Valores','/book/':'Solicitar horário','/apply/':'Inscrição','/courses/':'Cursos','/blog/':'Cartas do Brasil','/contact/':'Contato','/admissions/':'Admissão','/english/ielts/':'IELTS','/portuguese/celpe-bras/':'CELPE-Bras','/reviews/':'Avaliações','/school/teachers/ashlyn/':'Conheça a Ashlyn'}
action={**short,'/english/':'Conheça a escola de inglês','/portuguese/':'Conheça a escola de português','/pricing/':'Calcular o valor das aulas','/contact/':'Fale com a escola','/apply/':'Solicitar matrícula'}

def group(u,pt):
    name=u.strip('/').split('/')[0]
    pair={'english':('English School','Escola de inglês'),'portuguese':('Portuguese School','Escola de português'),'blog':('Letters from Brazil','Cartas do Brasil'),'students':('Student support','Atendimento ao aluno'),'courses':('Courses','Cursos'),'legal':('Policies','Políticas'),'policies':('Policies','Políticas'),'about':('About','Sobre'),'school':('Schools','Escolas')}.get(name,('ASH-TRA','ASH-TRA'))
    return pair[pt]

def release(out,visible,ids,urls):
    from student_release import file
    info={urls[i]:v for i,v in copy.items()}
    info.update(contact)
    info.update({u:v[:4] for u,v in stories.items()})
    for slug,(pt,en) in categories.items():
        info['/blog/category/'+slug+'/']=[pt,'Crônicas de Cartas do Brasil sobre '+pt[0].lower()+pt[1:]+'.']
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
    for u in visible+states:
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
            if i==223 and pt:
                a=doc.xpath('//main/nav[@class="pathways"]/a')[0]
                a.set('href','/');settext(a,'English')
            for link in doc.xpath('//header//a[@href="/language/" or @href="/pt-br/language/"]'):
                link.set('href',u if pt else '/pt-br'+u)
                link.set('hreflang','en' if pt else 'pt-BR')
                link.set('class','read-language')
                settext(link,'English' if pt else 'Português')
            for lang,target in [('en',u),('pt-BR','/pt-br'+u),('x-default',u)]:
                doc.xpath('//head')[0].append(html.fromstring(f'<link rel="alternate" hreflang="{lang}" href="{ORIGIN+target}">',parser=html.HTMLParser()).xpath('//link')[0])
            if i==221:organise_atlas(doc,pt,ids)
            if i==100:
                menu=html.fromstring('<nav class="journal-index" aria-label="'+('Temas' if pt else 'Topics')+'"></nav>')
                for slug,(br,en_label) in categories.items():
                    href=('/pt-br' if pt else '')+'/blog/category/'+slug+'/'
                    menu.append(html.fromstring(f'<a href="{href}">{br if pt else en_label}</a>'))
                doc.xpath('//*[@id="options"]')[0].addprevious(menu)
            for crumb in doc.xpath('//nav[@class="trail"]'):
                crumb.append(html.fromstring('<span aria-current="page">'+escape(doc.xpath('string(//h1)'))+'</span>'))
            picture(doc,u,i,pt)
            dest=file(out,addr)
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_text(html.tostring(doc,encoding='unicode',doctype='<!doctype html>'))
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
