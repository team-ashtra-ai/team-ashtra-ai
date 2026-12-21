"""Page and section artwork shared by the public editions and the brand studio."""
import json
import re
from lxml import html
from inventory228 import HERE

PRINTS = '/assets/brand/illustrations/frames/'
ART = json.loads((HERE / 'illustrations.json').read_text())
COVERS = ART['covers']
TILES = {name:(sheet,index) for sheet,items in ART['sheets'].items()
         for index,name in enumerate(items)}
# Chapter subjects select an existing functional symbol and a related print.
# The section heading takes precedence over the supporting paragraph.
SUBJECTS = [
 ('cookie', 'laptop', r'cookies?|browser|storage|navegador'),
 ('accessibility','arch',r'accessib\w*|acessib\w*'),
 ('shield','lock',r'privacy|private data|password|security|safety|personal data|privacidade|dados|senha|segurança'),
 ('receipt','tuition',r'invoice|receipt|refund|recibo|reembolso|comprovante'),
 ('calculator','tuition',r'pric\w*|estimate|costs?|fees?|tuition|quotes?|preços?|valores?|orçamento|taxas?'),
 ('credit-card','tuition',r'payments?|pay|paid|pagamentos?|pagar'),
 ('clock','time',r'time|times?|hours?|weeks?|minutes?|timing|late|duração|horas?|horários?|semana|minutos?'),
 ('calendar','time',r'book\w*|schedul\w*|appointments?|dates?|reschedul\w*|cancel\w*|agenda\w*|datas?'),
 ('laptop','laptop',r'campus|online|video|technical|technology|connection|conexão'),
 ('file-text','folder',r'documents?|letters?|records?|certificat\w*|documentos?|declaração|certificados?|carta'),
 ('clipboard-check','exam',r'assess\w*|exams?|tests?|bands?|scores?|ielts|celpe|tasks?|mock|avalia\w*|prova|nota'),
 ('messages-square','tea',r'conversation\w*|speak\w*|interviews?|dialogue|speeches|spoken|convers\w*|entrevista|falar|fala'),
 ('message-circle','headphones',r'listen\w*|hear|sound|voice|audio|pronunciation|escuta|ouvir|voz|pronúncia'),
 ('message-square','letter',r'email|contact|reply|feedback|message|enquir\w*|contato|mensagem|resposta|pergunta'),
 ('file-text','pen',r'writ\w*|draft\w*|paragraph|essay\w*|edit\w*|text|statement|escrita|redação|escrever|texto'),
 ('book-open','college',r'university|college|academic|admission\w*|degree|universidade|acadêmic\w*|faculdade'),
 ('book-open','library',r'read\w*|library|books?|stories|vocabulary|resources|livros?|biblioteca|leitura|ler|recursos'),
 ('users','chairs',r'teachers?|ashlyn|groups?|team|together|staff|tutor|professor\w*|equipe|grupo'),
 ('map-pin','shutters',r'brazil|brazilian|brasil|brasileir\w*|português|portuguese|londrina'),
 ('map','beacon',r'irish|ireland|dublin|atlantic|irlanda|inglês|english'),
 ('home','keys',r'home|housing|flat|rent|casa|moradia'),
 ('life-buoy','lamp',r'support|help|advice|assistance|suporte|ajuda|apoio'),
 ('target','lens',r'aims?|goals?|outcomes?|focus|results?|metas?|objetivos?|resultados?'),
 ('compass','compass',r'options?|choose|where|possibilities|decid\w*|opções|escolh\w*|decid\w*'),
 ('route','arch',r'steps?|next|begin\w*|start\w*|progress|passos?|começ\w*|próxim\w*'),
]
TOPICS=[(icon,scene,re.compile(r'\b(?:'+words+r')\b',re.I)) for icon,scene,words in SUBJECTS]

def prose(node):
    return ' '.join(node.text_content().split())

def subject(title, text, fallback, used):
    for sample in (title,text):
        choices=[(match.start(),icon,scene) for icon,scene,pattern in TOPICS
                 if (match:=pattern.search(sample))]
        for _,icon,scene in sorted(choices):
            if icon not in used:return icon,scene
    return next(((key,scene) for key,scene in [
        ('compass',fallback),('book-open','lamp'),('route','arch'),('target','lens'),
        ('heart-handshake','chairs'),('languages','sphere')] if key not in used),('book-open',fallback))

def print_node(name, style, *, eager=False, small=False):
    if name not in TILES:
        raise ValueError(name)
    path=PRINTS+name
    frame=html.Element('span',{'class':f'print-frame {style}',
                               'aria-hidden':'true','data-print':name})
    image=html.Element('img',{
        'src':path+'-m.webp','width':'224','height':'224','alt':'','decoding':'async',
        'loading':'eager' if eager else 'lazy',
    })
    if not small:
        image.set('srcset',path+'-m.webp 224w, '+path+'.webp 496w')
        image.set('sizes','(max-width: 42rem) 52vw, 336px' if style=='frontispiece'
                  else '(max-width: 42rem) 75vw, 320px')
        if eager:image.set('fetchpriority','high')
    frame.append(image)
    return frame

def symbol(icon):
    return html.Element('img',{'class':'chapter-sign','width':'25','height':'25','alt':'',
                        'loading':'lazy','src':f'/assets/icons/{icon}.svg'})

def decorate(doc, route, pt, register):
    main=doc.xpath('//main')[0]
    front=main.xpath('./div[@class="front"]|./section[contains(@class,"hero")]')[0]
    cover=COVERS[route]
    school=doc.get('data-school')
    layout=main.get('data-layout')
    title=prose(main.xpath('.//h1')[0])
    is_blog=route.startswith('/blog/') and route!='/blog/'
    has_photo=bool(front.xpath('./img[@class="plate"]'))
    # Use one lead illustration. Preserve existing photographic openings.
    if has_photo:
        targets=main.xpath('./div[@class="chapters"]/section[1]/div[@class="prose"]|'
                           './div[@class="editorial-note"]|.//article[@class="copy"]')
        if targets:
            targets[0].insert(0,print_node(cover,'in-margin'))
        else:
            front.append(print_node(cover,'photo-print',small=True))
    elif is_blog:
        front.insert(0,print_node(cover,'story-print',eager=True))
    else:
        utility=layout in ('record','directory','desk')
        frame=print_node(cover,'ticket' if utility else 'frontispiece',eager=True,small=utility)
        front.insert(0,frame)
    row={'path':route,'title':title,'brand':school,'art':cover,'sections':[]}
    used=set()
    for chapter in main.xpath('.//section[@class="chapter"]'):
        heading=chapter.find('h2')
        if heading is None:continue
        label=prose(heading)
        icon,scene=subject(label,prose(chapter),cover,used)
        used.add(icon)
        for folio in chapter.xpath('./span[@class="folio"]'):
            folio.append(symbol(icon))
        row['sections'].append([label,scene,chapter.get('id','')])
    # Treat each genuine translated section separately. Hidden legacy anchors
    # in the shorter Portuguese edition are not additional teaching material.
    for heading in main.xpath('.//h2[not(ancestor::section[@class="chapter"])]|'
        './/section[@id="request-desk"]//legend|.//article[@class="copy"]/h3'):
        if not prose(heading):continue
        parent=heading.getparent()
        label=prose(heading)
        icon,scene=subject(label,'',cover,set())
        if parent.get('class') in ('lab','finder') or heading.tag=='legend':
            heading.append(symbol(icon))
        row['sections'].append([label,scene,heading.get('id') or parent.get('id','')])
    for link in main.xpath('.//*[@id="articles"]/a'):
        target=link.get('href','').removeprefix('/pt-br')
        if target not in COVERS:continue
        name=COVERS[target]
        row['sections'].append([prose(link.xpath('.//strong')[0]),name,''])
        link.insert(0,print_node(name,'story-stamp',small=True))
    for link in main.xpath('./div[@class="finish"]/a[1]|./section[@class="reader-end"]/a[1]'):
        dest=link.get('href','').split('?')[0].removeprefix('/pt-br')
        row['sections'].append([prose(link),COVERS.get(dest,cover),''])
    if route=='/legal/copyright/':
        credits=main.xpath('.//section[@class="copy-photo-credits"]')[0]
        note=html.Element('p')
        note.text=('As ilustrações das páginas e das crônicas foram criadas para a ASH-TRA com IA. São interpretações artísticas dos temas, sem retratos de alunos ou professores.' if pt else
                   'ASH-TRA’s page and journal illustrations were created with AI. They interpret the subjects of the writing and do not depict our students or teachers.')
        credits.append(note)
    # Some translated features are short letters rather than chapter grids.
    # Keep their subheads and FAQ topics selectable without exporting body copy.
    extra=main.xpath('.//summary[ancestor::*[@id="faq-main"]]|.//nav[@class="journal-index"]/a')
    for node in extra:
        label=prose(node)
        key=node.get('href','').removeprefix('/pt-br')
        row['sections'].append([label,COVERS.get(key,subject(label,'',cover,set())[1]),node.get('id','')])
    register[pt].append(row)

def catalogue(out, register):
    path=out/'assets/brand/studio'
    path.mkdir(parents=True,exist_ok=True)
    for rows,lang in zip(register,('en','pt')):
        assert set(row['path'] for row in rows)==set(COVERS)
        data={'sheets':ART['sheets'],'pages':sorted(rows,key=lambda r:r['path'])}
        (path/f'pages-{lang}.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
