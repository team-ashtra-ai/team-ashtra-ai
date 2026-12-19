"""Apply the editorial edition to the public export only."""
import re
from html import escape
from pathlib import Path
from lxml import html
from requests_ui import insert_request,export_request_assets
from editorial import polish

HERE=Path(__file__).parent
PHOTOS={
 'madeira':('Madeira','Ximonic (Simo Räsänen)','Nogueira_valley_view_from_Balcões,_São_Roque_do_Faial,_Santana,_Madeira,_2023_May.jpg','by-sa'),
 'moher':('Cliffs of Moher','Michael Candelori','Cliffs_of_Moher_seen_from_water.jpg','by'),
 'lencois':('Lençóis Maranhenses','Julius Dadalti','Lençóis_Maranhenses_2018.jpg','by-sa'),
 'mantiqueira':('Serra da Mantiqueira','Silvio serrano','Montanhas_da_Serra_da_mantiqueira.jpg','by-sa')}

def scene(name,lazy=False):
    load='loading="lazy"' if lazy else 'fetchpriority="high"'
    return f'<picture><source media="(max-width: 700px)" srcset="/media/edition/{name}-m.webp"><img {load} class="photo" src="/media/edition/{name}.webp" alt=""></picture>'

# Each pair is a full-size photograph and an independently cropped small view.
FEATURES={
 'lake':('Glendalough, Wicklow','Britishfinance','Glendalough_Upper_Lake,_Wicklow_Ireland.jpg','by-sa'),
 'longroom':('Long Room, Trinity College Dublin','Diliff','Long_Room_Interior,_Trinity_College_Dublin,_Ireland_-_Diliff.jpg','by-sa'),
 'gabinete':('Real Gabinete Português de Leitura, Rio de Janeiro','Donatas Dabravolskas','Real_Gabinete_Português_de_Leitura_07.jpg','by-sa'),
 'rio':('Real Gabinete Português de Leitura, Rio de Janeiro','Donatas Dabravolskas','Real_Gabinete_Português_de_Leitura_10.jpg','by-sa'),
 'brasilia':('Catedral Metropolitana de Brasília','Tissiana de A. de Souza','Catedral_Metropolitana_de_Brasilia.jpg','by-sa'),
 'paraty':('Paraty, Rio de Janeiro','Kamila Penha Pereira de Novaes','Ruas_de_Paraty.jpg','by-sa')}
SPREADS={
 'about/':('rio','split'), 'values/':('lake','wide'), 'mission/':('gabinete','reverse'),
 'resources/':('rio','wide'), 'english/about-ashlyn/':('longroom','split'),
 'english/ielts/':('lake','wide'), 'english/resources/':('longroom','reverse'),
 'english/academic-writing/':('longroom','split'), 'english/university-applications/':('longroom','wide'),
 'english/advanced-communication/':('lake','reverse'), 'english/getting-started/':('lake','split'),
 'study/':('gabinete','split'), 'brazil/':('brasilia','reverse'), 'blog/':('paraty','wide'),
 'portuguese/resources/':('rio','reverse'), 'portuguese/learning-path/':('paraty','split')}
def spread(s,photo,layout):
    location,author,*_=FEATURES[photo]
    caption=f'<figcaption>{location} · © {author}</figcaption>'
    figure=f'<figure>{scene(photo).replace("/media/edition/","/media/features/")}{caption}</figure>'
    hero=re.compile(r'<section class="hero [^"]*">(<div>.*?</div>).*?</section>',re.S)
    result,count=hero.subn(lambda m:f'<section class="spread {layout}">{m[1]}{figure}</section>',s,count=1)
    if count!=1:raise ValueError(photo)
    return result

def edition(out,rows):
    index={}
    for row in rows:
        url=row['route']
        doc=html.fromstring((out/url[1:]/'index.html').read_text())
        index[url]=(doc.get('data-school'),doc.get('data-page'),escape(doc.xpath('//h1')[0].text_content()),escape(doc.xpath('//meta[@name="description"]/@content')[0]))
    for url,(brand,kind,title,desc) in index.items():
        file=out/url[1:]/'index.html'
        s=file.read_text()
        pt=url.startswith('/pt-br/')
        root='/pt-br/' if pt else '/'
        path=url[len(root):]
        def T(en,br):return br if pt else en
        name={'english':'moher','parent':'madeira','portuguese':'lencois'}[brand]
        s=re.sub('<link rel="preload" href="/media/display.woff"[^>]*>','',s)
        s=s.replace('stroke-width="1.65"','stroke-width="1.75"')
        s=re.sub('<img src="/media/brand.webp"[^>]*>','',s)
        s=s.replace('Site directory','Site Atlas').replace('Mapa do site','Atlas do site')
        atlas=T('Site Atlas','Atlas do site')
        icon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m16 8-2 6-6 2 2-6z"/></svg>'
        s=s.replace('<a id="language"',f'<a class="atlas-link" href="{root}sitemap/">{icon}{atlas}</a><a id="language"')
        switch=T('PT-BR · Português do Brasil','EN · English')
        if kind=='article':
            switch=T('PT-BR · Atividade em português','EN · Article in English')
        s=re.sub(r'(<a id="language" [^>]+)>.*?</a>',
                 lambda m:f'{m[1]} aria-label="{switch}" title="{switch}">{switch.split()[0]}</a>',s,count=1)
        s=s.replace('</header>' ,f'<details class="edition-menu"><summary>{T("Menu","Menu")}</summary><nav aria-label="Menu">'+''.join(f'<a href="{root}{dest}">{label}</a>' for dest,label in [('',T('Home','Início')),('english/',T('English School','Escola de Inglês')),('english/pricing/',T('English fees','Valores de inglês')),('portuguese/',T('Portuguese School','Escola de Português')),('prices/',T('Portuguese tuition','Valores de português')),('resources/',T('Resources','Recursos')),('sitemap/',atlas),('contact/',T('Contact','Contato'))])+'</nav></details></header>')
        if path in ('','english/','portuguese/'):
            s=re.sub('<nav class="crumb".*?</nav>','',s,flags=re.S)
            if not path:
                h=T('Two languages.<br><em>A wider world.</em>','Duas línguas.<br><em>Um mundo maior.</em>')
                sub=T('Independent English and Brazilian Portuguese education.','Ensino independente de inglês e português brasileiro.')
                intro=f'<div><p class="eyebrow">{T("Education · Culture · Discovery","Educação · Cultura · Descoberta")}</p><h1>{h}</h1><p class="intro">{sub}</p><a class="button" href="#schools">{T("Discover our schools","Conheça nossas escolas")}</a></div>'
                s=re.sub('<section class="home">.*?(?=<div class="choices")',f'<section class="cover">{scene(name)}{intro}</section><section class="home"><h2>{T("Our schools","Nossas escolas")}</h2>',s,flags=re.S)
            else:
                h=(T('English <em>with Ashlyn</em>','Inglês <em>com Ashlyn</em>') if brand=='english' else T('Brazilian <em>Portuguese</em>','Português <em>brasileiro</em>'))
                s=s.replace('<section class="hero illustrated">','<section class="cover">'+scene(name),1)
                s=re.sub('<h1>.*?</h1>','<h1>'+h+'</h1>',s,count=1)
                s=re.sub('<div class="scene">.*?</div></section>',f'<a class="further" href="#services">{T("Explore courses","Conheça os cursos")} ↓</a></section>',s,count=1)
            label,author,_,_=PHOTOS[name]
            s=s.replace('</section>',f'<small class="place">{label} · © {author}</small></section>',1)
            if not path:
                head=T('Who are you asking?','Com quem você está falando?')
                example='<span lang="en">Could you tell me when the library closes?</span><br><span lang="pt-BR">Você sabe que horas a biblioteca fecha?</span>'
                note=T('With a friend, you might ask “What time do they close?” or “Fecha que horas?” You can leave out the place when you both know which library you mean.','Entre amigos, dá para perguntar “Fecha que horas?” ou “What time do they close?”. Quando os dois sabem de qual biblioteca estão falando, não é preciso repetir o nome do lugar.')
            elif brand=='english':
                head=T('What does the evidence show?','O que os dados mostram?')
                example='<span lang="en">The survey proves that evening classes are better.</span> '+T('How would you narrow this claim?','Como você tornaria essa afirmação mais precisa?')
                note='<span lang="en">In this survey, more respondents preferred evening classes.</span> '+T('A preference tells us what people like. To claim that classes are better, we would need a measure of quality.','Uma preferência revela o que as pessoas gostam de fazer. Para afirmar que as aulas são melhores, precisaríamos de um critério de qualidade.')
            else:
                head=T('Could we move the meeting?','Podemos remarcar?')
                example='<span lang="pt-BR">Dá pra passar a reunião pra amanhã?</span><br>'+T('How would you write that to a new client?','Como você escreveria isso para um cliente novo?')
                note='<span lang="pt-BR">Podemos remarcar a reunião para amanhã?</span> '+T('“Pra” is common in conversation. The second version uses the full “para” and a verb that tells the reader exactly what needs to change.','“Pra” é comum na conversa. A segunda versão usa “para” por extenso e um verbo que deixa claro o que você quer mudar.')
            lesson=f'<section class="study-note"><div><small>{T("Language in context","Língua em contexto")}</small><h2>{head}</h2></div><div><p>{example}</p><details><summary>{T("Compare the wording","Compare as versões")}</summary><p>{note}</p></details></div></section>'
            s=s.replace('<div class="layout">',lesson+'<div class="layout">',1)
        images=iter(['moher','lencois'] if not path else ['mantiqueira' if brand=='portuguese' else name]*10)
        s=re.sub('<img (?![^>]*edition)[^>]*class="photo"[^>]*>',lambda m:scene(next(images),True),s)
        if path=='sitemap/':
            s=s.replace('<h1>Site directory</h1>',f'<h1>{atlas}</h1>')
            controls=f'<div id="atlas-tools" hidden><label>{T("Search pages","Buscar páginas")}<input type="search"></label>'
            for key,label,options in [('school',T('School','Escola'),{'parent':'ASH-TRA','english':T('English','Inglês'),'portuguese':T('Portuguese','Português')}),('topic',T('Section','Seção'),{'read':T('Reading','Leitura'),'study':T('Courses and information','Cursos e informações'),'help':T('Contact and costs','Contato e valores')})]:
                controls+=f'<label>{label}<select id="atlas-{key}"><option value="">{T("All","Todas")}</option>'+''.join(f'<option value="{k}">{v}</option>' for k,v in options.items())+'</select></label>'
            controls+=f'<button type="button">{T("Clear","Limpar")}</button><output aria-live="polite"></output></div>'
            items=''
            for dest,(b,k,n,d) in sorted(index.items()):
                if dest.startswith('/pt-br/')!=pt:continue
                topic='read' if '/blog/' in dest else 'help' if re.search('/(contact|apply|prices|pricing|consultation)/',dest) else 'study'
                label={'parent':'ASH-TRA','english':T('English School','Escola de Inglês'),'portuguese':T('Portuguese School','Escola de Português')}[b]
                items+=f'<a data-school-id="{b}" data-topic="{topic}" href="{dest}"><small>{label}</small> <strong>{n}</strong> <span>{d}</span></a>'
            s=re.sub('(<div class="copy" id="details">).*?(?=</div></div></main>)',lambda m:m[1]+controls+'<div id="atlas-list">'+items+'</div>',s,flags=re.S)
            assert 'atlas-list' in s
        share=f'/media/features/{brand}-{"pt" if pt else "en"}.jpg'
        alt={'english':T('English with Ashlyn, Cliffs of Moher','Inglês com Ashlyn, falésias de Moher'),
             'parent':T('ASH-TRA, mountains of Madeira','ASH-TRA, montanhas da Madeira'),
             'portuguese':T('Brazilian Portuguese, Lençóis Maranhenses','Português brasileiro, Lençóis Maranhenses')}[brand]
        s=s.replace('/media/social-preview.png',share)
        s=re.sub('((?:og|twitter):image:alt" content=")[^"]*"',lambda m:m[1]+alt+'"',s)
        sources={name:PHOTOS[name]}
        if path in SPREADS:
            photo,layout=SPREADS[path]
            s=spread(s,photo,layout)
            sources[photo]=FEATURES[photo]
        for key,record in PHOTOS.items():
            if '/media/edition/'+key+'.webp' in s:sources[key]=record
        if kind=='article':
            s=s.replace('<main ', '<progress id="reading-progress" hidden max="100" aria-label="'+T('Reading progress','Progresso da leitura')+'"></progress><main ',1)
        s=polish(s,brand,path,T,scene,sources,FEATURES)
        s=insert_request(s,path,root,T)
        if path=='privacy/':
            notice=T('The request planner prepares a draft on your device. If you send it by email, your email provider handles delivery. The school uses the information to review your request, plan appointments and respond. Course interest does not subscribe you to marketing.', 'O planejador prepara um rascunho no seu dispositivo. Se você enviar a mensagem por e-mail, seu provedor fará a entrega. A escola usa os dados para analisar a solicitação, planejar horários e responder. Demonstrar interesse não inscreve você em campanhas de marketing.')
            s=s.replace('<div class="copy" id="policy-main">','<div class="copy" id="policy-main"><p>'+notice+'</p>',1)
        def credit(place,author,src,lic):
            version='3.0' if src=='Ruas_de_Paraty.jpg' else '4.0'
            source=T('Source','Fonte')
            return (f'<p>{place} · © {author} · '
                    f'<a href="https://commons.wikimedia.org/wiki/File:{src}" aria-label="{source} · {place}">{source}</a> · '
                    f'<a href="https://creativecommons.org/licenses/{lic}/{version}/">CC {lic.upper()} {version}</a></p>')
        credits=''.join(credit(*record) for record in sources.values())
        s=s.replace('</footer>',f'<details class="wrap credits"><summary>{T("Photography credits","Créditos das fotografias")}</summary>{T("Cropped and compressed under the licences below.","Recortes e compressão sob as licenças abaixo.")}{credits}</details></footer>')
        campus='/campus/?lang=pt' if pt else '/campus/'
        s=s.replace('<div class="wrap end">',f'<div class="wrap end"><a href="{campus}">{T("Campus sign in","Acessar o campus")}</a>',1)
        file.write_text(s)
    export_request_assets(out)
    for ext in ('css','js'):
        dest=out/('school.'+ext)
        dest.write_text(dest.read_text()+'\n'+(HERE/('edition.'+ext)).read_text())
