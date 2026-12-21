"""Final public projection. Preserve the historical bilingual sources, publish two reading languages."""
from pathlib import Path
import json,re,shutil
from html import escape
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from lxml import html
from inventory228 import HERE,ROOT,SPEC,ALIAS
from catalog import RATE,ORIGIN
import navigation
COPY=json.loads((HERE/'english.json').read_text())
STORIES=json.loads((HERE/'letters.json').read_text())
URL={i:v['requested'].replace('{teacher-slug}','ashlyn') for i,v in SPEC.items()}
def path(v):return URL[int(v)] if str(v).isdigit() else v
MOVED={'/booking/':'/book/','/english/pricing/':'/pricing/','/prices/':'/pricing/','/payments/':'/payment-information/',
       '/english/advanced-communication/':'/english/conversation/','/english/faq/':'/faq/',
       '/english/getting-started/':'/english/about/','/schools/':'/school/','/study/':'/portuguese/',
       '/process/':'/admissions/how-to-apply/','/questions/':'/faq/','/brazil/':'/blog/',
       '/english/resources/':'/english/','/english/study-guide/':'/english/',
       '/portuguese/resources/':'/portuguese/','/portuguese/learning-path/':'/portuguese/foreigners/',
       '/about/accreditation/':'/about/qualifications/','/about/awards/':'/reviews/',
       '/about/partners/':'/about/','/scholarships/':'/pricing/','/courses/classroom/':'/courses/online/',
       URL[74]:'/examinations/',URL[75]:'/examinations/',
       '/language/':'/','/status/':'/report/'}
URL[228]='/report/'
MOVED.update({URL[i]:'/resources/' for i in range(159,171)})
def file(out,u):return out/u[1:]/'index.html'
def remove(root,expr):
    for x in root.xpath(expr):x.drop_tree()
def fill(node,markup):
    for child in list(node):node.remove(child)
    node.text=None
    for item in html.fragments_fromstring(markup):node.append(item)
def replace(node,text):
    for n in list(node):node.remove(n)
    node.text=text
def anchor(url,title,cls=''):
    return f'<a class="{cls}" href="{escape(url)}">{escape(title)}</a>'
def normal(s):return s.replace('[rate]',str(RATE)).replace('Celpe-Bras','CELPE-Bras')
def entry(i,n):return COPY[f'page.{i:03}.'+n]
def details(u):
    if u in STORIES:return STORIES[u][:2]
    from about_pages import PAGES as ABOUT_PAGES
    translated=u.startswith('/pt-br/')
    base=u[6:] if translated else u
    if base in ABOUT_PAGES:
        title,lead=ABOUT_PAGES[base]['pt' if translated else 'en'][:2]
        return title,lead
    if u in ids:
        v=entry(ids[u],'opening')
        return normal(v['heading']),normal(v['paragraphs'][0])
    if u in ('/english/contact/','/portuguese/contact/'):
        return ('Write to Ashlyn','What’s coming up in English? Send a short note about the interview, application or IELTS paper you have in mind.') if u.startswith('/english/') else ('Ask about Brazilian Portuguese','Tell us where you’ll use Portuguese and when you’d like to begin. You can write in English or Portuguese.')
    return None
ids={u:i for i,u in URL.items()}
def story(doc,u):
    title,lead,p,q=STORIES[u]
    main=doc.xpath('//main')[0]
    category=main.xpath('.//p[@class="collection"]/a')[0]
    remove(main,'./div[@class="layout"]|./section[@class="reader-end"]')
    reader=html.fromstring('<div class="layout"><article class="copy" id="details"><p>'+escape(p)+'</p><p>'+escape(q)+'</p><nav class="sources" aria-label="More stories">'+anchor(category.get('href'),'More from '+category.text_content())+anchor('/blog/','Letters from Brazil')+'</nav></article></div>')
    main.append(reader)
    main.append(html.fromstring('<section class="reader-end"><h2>Making a life in Brazil?</h2><p>Tell us where you’d like to feel more at home speaking Portuguese.</p><a class="button" href="/portuguese/contact/">Ask about private Portuguese lessons</a></section>'))
def revise(doc,u,i):
    m=doc.xpath('//main')[0]
    if u in STORIES:story(doc,u)
    if '/blog/category/' in u:
        remove(m,'./section[@class="reader-end"]|./div[@class="layout"]')
        title=m.xpath('string(.//h1)')
        intro='From Letters from Brazil, a selection of stories about '+title.lower()+'.'
        pair=title,intro
    else:pair=details(u)
    if not pair:return
    title,intro=pair
    h=m.xpath('.//h1')[0]
    replace(h,title)
    if i in (1,62,84):
        start,end={1:('Private English and ','Brazilian Portuguese lessons'),62:('English ','with Ashlyn'),84:('Portuguese ','for life in Brazil')}[i]
        h.text=start
        h.append(html.fromstring('<em>'+end+'</em>'))
    for el in m.xpath('.//div[@class="lead"]/p[1]|.//p[@class="intro"]'):replace(el,intro)
    for el in m.xpath('.//nav[@class="crumb"]/span[@aria-current]'):replace(el,title)
    for el in m.xpath('.//p[@class="rubric"]'):
        section=el.text_content().replace('About ASH-TRA','Our school')
        if i==1:
            el.drop_tree()
        else:
            el.text='ASH-TRA · '+('English School' if i==62 else 'Portuguese School' if i==84 else section.removeprefix('ASH-TRA · '))
    for el in m.xpath('.//p[@class="eyebrow"]'):
        if '/blog/' in u:el.text='ASH-TRA · Letters from Brazil'
    for node in doc.xpath('//meta[@name="description" or @property="og:description" or @name="twitter:description"]'):node.set('content',intro)
    if i not in (1,33,62,84,125,12,20,25) or not i:
        doc.xpath('//title')[0].text=title+' · ASH-TRA'
        for node in doc.xpath('//meta[@property="og:title" or @name="twitter:title"]'):node.set('content',title+' · ASH-TRA')
    for node in doc.xpath('//script[@type="application/ld+json"]'):
        graph=json.loads(node.text)
        for obj in graph.get('@graph',[graph]):
            if obj.get('@id')==ORIGIN+u+'#page' or obj.get('@type')=='Article':
                obj.update(name=title,description=intro)
                if 'headline' in obj:obj['headline']=title
            if obj.get('@type')=='BreadcrumbList' and obj.get('itemListElement'):
                obj['itemListElement'][-1]['name']=title
        node.text=json.dumps(graph,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
    for el in m.xpath('.//section[@data-content-id]'):
        key=el.get('data-content-id')
        if key not in COPY:continue
        v=COPY[key]
        replace(el.xpath('./h2')[0],normal(v['heading']))
        box=el.xpath('./div[@class="prose"]')[0]
        remove(box,'./p')
        for paragraph in reversed(v['paragraphs']):
            box.insert(0,html.fromstring('<p>'+escape(normal(paragraph))+'</p>'))
    if i:
        act=entry(i,'action')
        target=path(act['target'])
        for el in m.xpath('.//a[@class="destination"]|.//a[@class="invitation"]'):
            if i==1 and el.get('class')=='invitation':continue
            el.set('href',target)
            replace(el,act['heading'])
        for links in m.xpath('.//nav[@class="connections"]'):
            items=[]
            for number in act['related']:
                addr=path(number)
                if addr in MOVED or addr in [target,u]:continue
                info=details(addr)
                if info:items.append(anchor(addr,info[0]))
            fill(links,''.join(items))
    if i==134:
        lab=m.xpath('.//*[@data-task="date"]')[0]
        lab.insert(0,html.fromstring('<div><h2>Who would you like to study with?</h2><label>Language<select id="booking-school"><option value="english">English</option><option value="portuguese">Brazilian Portuguese</option></select></label><label>Programme<select id="booking-focus"></select></label><p id="booking-teacher"></p></div>'))
        fill(m.xpath('.//div[@class="tool-links"]')[0],'<a class="planner" href="/english/contact/?intent=lesson">Continue with Ashlyn</a>')
        fill(m.xpath('.//div[@class="finish"]')[0],anchor('#options','Choose a school and time','destination')+anchor('/pricing/','Check pricing'))
    if i in (125,135):
        for el in m.xpath('.//a[@class="destination"]'):
            el.set('href','#options');el.text='Choose your school'
    if i==109:
        for el in m.xpath('.//a[@class="invitation"]'):el.set('href','/blog/feed.xml');el.text='Open the reading feed'
    if i==12:
        lab=m.xpath('.//*[@data-task="price"]')[0]
        lab.attrib.pop('data-rate',None)
        lab.set('data-rate-source','/assets/data/pricing.json')
        for a in lab.xpath('./a'):a.drop_tree()
        lab.xpath('./output')[0].tail=''
        lab.append(html.fromstring('<a href="/book/">Ask for a time</a>'))
    if i==213:
        fill(m.xpath('.//*[@id="options"]')[0],'<button type="button" data-reset-notice="">Restore announcement</button>')
    if i in (103,148,212,223,115,53,70,131):remove(m,'.//*[@id="options"]')
    if i==24:
        faq=m.xpath('.//*[@id="faq-main"]//details/p[1]')
        for pos,text in {0:'You can start Brazilian Portuguese as a beginner. Ashlyn’s English lessons suit adults who already use some English.',1:'Discuss your schedule with the school. Regular appointments and intensive study involve different weekly commitments.',3:'Ask which documents the school can provide and whether a separate charge applies before you agree to the work.',5:'Our individual lessons are online. We’ll send meeting details when your appointment is confirmed.',6:'You can enquire about either language. Tell us which you’d like to start with.',7:'Individual tuition covers the agreed teaching time. Check the pricing page for the hourly rate and ask separately about work outside class.'}.items():replace(faq[pos],text)
    if i==210:
        for p in m.xpath('.//p[contains(.,"request planner")]'):
            replace(p,'When you send a request, Cloudflare Turnstile checks the submission. Our school intake uses Supabase to receive the details for staff review. The school uses Resend for approved outgoing email. Newsletter requests require separate permission.')
    if i in (1,24):
        for p in m.xpath('.//details/p[contains(.,"US$")]'):fill(p,'<a href="/pricing/">See the rate and calculate tuition</a>')
    if i==106:remove(m,'.//a[@download]')
    for desk in m.xpath('.//*[@id="request-desk"]'):
        desk.set('data-key',json.loads((HERE/'requests.json').read_text())['turnstileSiteKey'])
        replace(desk.xpath('./p')[0],'Review your details, then select “Send my request”. A receipt confirms that we received your enquiry. We’ll check availability before confirming a time.')
        remove(m,'.//section[@class="contact-guide"]')
        for el in desk.xpath('.//*[@id="manual-send"]'):el.text=''
        for sel in desk.xpath('.//select[@name="service"]'):
            if u.startswith('/english/'):
                for label in ['IELTS Reading','IELTS Listening','IELTS mock assessment','Business English']:
                    sel.append(html.fromstring('<option value="help">'+label+'</option>'))
            else:
                for label in ['Regular private lessons','Everyday Portuguese','Professional Portuguese','CELPE-Bras']:
                    sel.append(html.fromstring('<option value="help">'+label+'</option>'))
    for el in m.xpath('.//nav[@class="quick-route"]'):
        if m.xpath('.//div[@class="finish"]'):el.drop_tree()
def clean(doc,u):
    m=doc.xpath('//main')[0]
    remove(m,'.//*[@data-task="quiz" or @data-task="audio" or @class="practice" or @class="demonstration"]|.//a[contains(@href,"worksheet-")]|.//select[@data-filter="rate"]/parent::label')
    for el in m.xpath('.//option'):
        if re.search('Classroom enquiry|cambridge|toefl|US\\$',el.text_content(),re.I):el.drop_tree()
    for a in m.xpath('.//a[@href]'):
        href=a.get('href')
        addr=urlsplit(href).path
        if re.search('cambridge|toefl|ets.org/|^/pt-br/',href,re.I):
            a.drop_tree();continue
        if addr in MOVED:
            if a.xpath('ancestor::div[@class="results" or @id="atlas-list"]') or addr.startswith('/resources/') or addr in navigation.C['hidden']:
                a.drop_tree();continue
            addr=MOVED[addr]
            if addr==u:a.drop_tree();continue
            a.set('href',addr)
            replace(a,details(addr)[0]);continue
        info=details(addr)
        if '/blog/category/' in addr and a.xpath('.//strong'):
            category=a.xpath('.//strong')[0].text_content()
            for span in a.xpath('.//strong/following-sibling::span'):replace(span,'Stories about '+category.lower()+' from Letters from Brazil.')
        if info and a.xpath('.//strong') and not a.xpath('ancestor::blockquote'):
            replace(a.xpath('.//strong')[0],info[0])
            for s in a.xpath('.//strong/following-sibling::span'):replace(s,info[1] if addr!='/pricing/' else 'See the hourly rate and calculate tuition for your schedule.')
        if addr=='/blog/' and a.text_content()=='Portuguese in daily life':replace(a,'Letters from Brazil')
        if addr=='/students/library/' and 'reading room' in a.text_content().lower():replace(a,'Student materials')
        a.attrib.pop('data-rate',None)
    remove(doc,'//link[@hreflang]|//nav[@class="sources" and not(a)]|//nav[not(*) and not(normalize-space())]')
    for node in doc.xpath('//link[@rel="canonical"]'):
        node.set('href',ORIGIN+u)
    for script in doc.xpath('//script[@type="application/ld+json"]'):
        data=json.loads(script.text)
        for item in data.get('@graph',[]):
            if isinstance(item.get('inLanguage'),list):item['inLanguage']='en'
        script.text=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
    for node in m.xpath('.//a[@href="/pricing/"]'):
        if 'US$' in node.text_content():replace(node,'Pricing and calculator')
    if u.startswith('/blog/'):
        for el in m.xpath('.//a[contains(@href,"/portuguese/resources/")]'):el.drop_tree()
    return normal(html.tostring(doc,encoding='unicode',method='html',doctype='<!doctype html>'))
def project(out):
    original=re.findall('<loc>https://ash-tra.com(/.*?)</loc>',(out/'sitemap.xml').read_text())
    visible=[u for u in original if not u.startswith('/pt-br/') and u not in MOVED]
    visible.append('/report/')
    report=file(out,'/report/')
    report.parent.mkdir(parents=True,exist_ok=True)
    if not report.exists():raise RuntimeError('The bilingual Report page must exist before redirect generation.')
    aliases={'/'+v+'/':URL[i] for i,v in ALIAS.items()}
    redirects={**MOVED,**aliases}
    redirects.update({'/pt-br'+k:'/pt-br'+v for k,v in list(redirects.items())})
    redirects['/pt-br/school/teachers/ashlyn-merrigan/']='/pt-br/school/teachers/ashlyn/'
    for addr in redirects:file(out,addr).unlink(missing_ok=True)
    for locale in ['en','pt']:(out/'media'/f'worksheet-{locale}.txt').unlink(missing_ok=True)
    rules=out/'_redirects'
    lines=[line for line in rules.read_text().splitlines() if line.strip() and not line.startswith('/pt-br/') and line.split()[0] not in redirects]
    rules.write_text('\n'.join(line.replace(' /prices/ ',' /pricing/ ').replace(' /study/ ',' /portuguese/ ') for line in lines)+'\n'+''.join(f'{k} {v} 301\n' for k,v in redirects.items()))
    domain='http://www.sitemaps.org/schemas/sitemap/0.9'
    root=ET.Element('urlset',xmlns=domain)
    published=visible
    for addr in sorted(published+["/pt-br"+u for u in published]):ET.SubElement(ET.SubElement(root,'url'),'loc').text=ORIGIN+addr
    ET.ElementTree(root).write(out/'sitemap.xml',encoding='utf-8',xml_declaration=True)
    navigation.apply(out)
    directory=['# ASH-TRA','', '> '+navigation.C['slogan'],'']
    for addr in visible+[URL[i] for i in range(224,229)]:
        page=file(out,addr)
        doc=html.fromstring(page.read_text())
        revise(doc,addr,ids.get(addr))
        source=clean(doc,addr)
        page.write_text(source)
        if addr in visible:directory.append(f'- [{doc.xpath("string(//title)")} ]({ORIGIN+addr})')
    (out/'llms.txt').write_text('\n'.join(directory)+'\n')
    feed=ET.parse(out/'blog/feed.xml')
    for item in feed.findall('.//item'):
        story=STORIES[item.findtext('link').removeprefix(ORIGIN)]
        item.find('title').text=story[0]
        item.find('description').text=story[1]
    feed.find('./channel/title').text='Letters from Brazil · ASH-TRA'
    feed.write(out/'blog/feed.xml',encoding='utf-8',xml_declaration=True)
    from bilingual import release as publish_languages
    publish_languages(out,visible,ids,URL)
    from homepage import render as render_homepage
    render_homepage(out)
    (out/'school.js').write_text((HERE/'page-tools.js').read_text())
    navigation_js=out/'navigation.js'
    navigation_source=navigation_js.read_text()
    student_ui=(HERE/'student-site.js').read_text().replace('__WHATSAPP__',navigation.WHATSAPP).replace('__MASTHEAD__',navigation.BRAND['masthead'])
    # Keep review filters and public-page interactions inside the shared site
    # script so those pages do not need their own JavaScript requests.
    public_tools='\n\n'.join((HERE/name).read_text() for name in ('page-tools.js','prospectus.js'))
    navigation_js.write_text(navigation_source.rstrip()+'\n\n'+student_ui+'\n\n'+public_tools)
    with (out/'navigation.css').open('a') as style:
        style.write('\n'+(HERE/'guide.css').read_text())
    (out/'requests.js').write_text((HERE/'intake.js').read_text()+'\n'+(HERE/'requests.js').read_text().replace('__INBOX__',navigation.BRAND['email']))
    with (out/'prospectus.css').open('a') as css:
        for source in (ROOT/'assets/brand/identity.css', ROOT/'assets/brand/illustrations/prints.css', HERE/'illustrations.css', HERE/'about-redesign.css'):
            css.write('\n'+source.read_text())
    headers=out/'_headers'
    headers.write_text(headers.read_text().replace("connect-src 'none'","connect-src 'self' https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com"))
    release=json.loads((out/'release.json').read_text())
    release.update(routes=2*len(visible),release='ashtra-static-20261221-1',articles=2*len(STORIES),languages=['en','pt-BR'])
    (out/'release.json').write_text(json.dumps(release)+'\n')
    # Keep legacy image addresses ahead of Pages' wildcard routing.
    rules.write_text(''.join(f'/assets/brand/{name}.svg /assets/brand/ashtra-mark.svg 301\n'
                             for name in ('logo','mark')) + rules.read_text())
    # Cloudflare recognises exact redirects before wildcard/parameter rules.
    # Otherwise the tail of the Portuguese alias list exceeds the dynamic limit.
    exact=[]; dynamic=[]
    for line in rules.read_text().splitlines(True):
        source=line.split()[0]
        (dynamic if '*' in source or ':' in source else exact).append(line)
    rules.write_text(''.join(exact+dynamic))
    return redirects
if __name__=='__main__':project(ROOT)
