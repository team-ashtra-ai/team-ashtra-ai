"""Static navigation for all three school identities. No runtime menu fetch."""
from pathlib import Path
from html import escape as e
import json,re,shutil
HERE=Path(__file__).parent
C=json.loads((HERE/'navigation.json').read_text())
P=C['primary']
def link(label,path):
    if path in C['hidden']:return ''
    return f'<a href="{e(path)}">{e(label)}</a>'
def links(items):
    return ''.join(link(k,v) for k,v in items.items())
def menus(school):
    if school=='parent':return P
    prices={'Pricing':{'Rates':'/pricing/','Packages':'/packages/','Availability':'/availability/','Payments':'/payment-information/'}}
    if school=='english':
        a=P['English']
        return {'About':{'School':dict(a['School'],Qualifications='/about/qualifications/')},
                'IELTS':{'IELTS':a['IELTS'],'Assessment':a['Assessment']},
                'Academic':{'Academic':a['Academic']},'Professional':{'Professional':a['Professional']},
                'Conversation':{'Communication':a['Communication']},'Pricing':prices}
    a=P['Portuguese']
    return {'About':{'School':a['School']},'Immigration':{'Immigration':a['Immigration']},
            'Courses':{k:a[k] for k in ('Language','Professional')},
            'CELPE-Bras':{'Assessment':a['Assessment']},
            'Documents':{'Documentation':dict(a['Documentation'],Requests='/students/request-documents/')},'Pricing':prices}
def logo(school):
    title={'parent':'Languages','english':'English School','portuguese':'Portuguese School'}[school]
    home='/' if school=='parent' else '/'+school+'/'
    return f'<a class="at-logo" href="{home}"><img src="/assets/brand/ash-tra-logo.png" width="52" height="52" alt=""><span>ASH-TRA<small>{title}</small></span></a>'
def header(school):
    notice=C.get('notice')
    s='<header class="at at-head">'
    if notice:
        attrs=' '.join(f'data-{k}="{e(notice[k])}"' for k in ('id','start','expiry','theme'))
        s+=f'<div class="at-alert" {attrs} hidden><span>{e(notice["text"])}</span>{link(notice["cta"],notice["url"])}<button type="button" aria-label="Dismiss announcement">×</button></div>'
    s+=f'<nav class="at-util" aria-label="School and account"><div>{links(C["utility"])}</div><div>{links(C["tools"])}<details class="at-account"><summary>Login</summary><div>{links(C["login"])}</div></details></div></nav>'
    s+='<div class="at-base">'+logo(school)+'<a class="quick-contact" href="/contact/">Contact</a>'+'<button class="at-toggle" type="button" hidden aria-controls="at-menu" aria-expanded="false">Menu</button><nav id="at-menu" aria-label="Main"><a class="at-mobile" href="/">Home</a>'
    for title,groups in menus(school).items():
        url=next(iter(next(iter(groups.values())).values()))
        if school=='english' and title=='IELTS':url='/english/ielts/'
        if title=='About' and school!='parent':url='/'+school+'/about/'
        s+='<div class="at-group">'+link(title,url)+f'<details><summary aria-label="{e(title)} links"></summary><div class="at-panel at-{min(4,len(groups))}">'
        for name,items in groups.items():
            s+=f'<div><b>{e(name)}</b>{links(items)}</div>'
        s+='</div></details></div>'
    s+='<div class="at-mobile">'+links(C['tools'])+links(C['login'])+'</div>'
    cta='Apply' if school=='portuguese' else 'Book'
    return s+f'<a class="at-action" href="/{cta.lower()}/">{cta}</a></nav></div></header>'
def footer(credits):
    s='<footer class="at at-foot"><div class="at-inner"><div class="at-sign">'+logo('parent')+'<em>'+e(C['slogan'])+'</em>'+links({'English':'/english/','Portuguese':'/portuguese/','Explore':'/courses/','Book':'/book/'})+'</div>'
    sitekey=json.loads((HERE/'requests.json').read_text())['turnstileSiteKey']
    s+=f"""<div class="at-news" id="newsletter"><div><a href="/newsletter/">Newsletter</a><p>Occasional news from our schools and stories from Brazil.</p><a href="/blog/">Read Letters from Brazil</a></div>
<form method="post" data-key="{e(sitekey)}"><label>Email address<input type="email" name="email" autocomplete="email" maxlength="200" required></label>
<input type="hidden" name="source" value="School newsletter">
<label><input type="checkbox" name="consent" value="Yes" required>I agree to the <a href="/legal/privacy/">privacy notice</a>.</label>
<label><input type="checkbox" name="consent-marketing" value="Yes" required>Email me school updates. I can unsubscribe at any time.</label>
<div class="at-check"></div><button type="submit" class="at-action" disabled>Subscribe</button><output role="status"></output></form></div>"""
    s+='<nav class="at-dir" aria-label="Site directory">'
    for group,items in C['directory'].items():
        s+=f'<details><summary>{e(group)}</summary>{links(items)}</details>'
    s+='</nav><div class="at-social"><a href="mailto:ashtra.hq@gmail.com">ashtra.hq@gmail.com</a><a href="#top">Back to top ↑</a></div>'
    return s+'<div class="at-bottom"><span>© ASH-TRA · Londrina, Brazil · CNPJ 46.304.161/0001-70</span>'+links(C['bottom'])+'</div>'+credits+'</div></footer>'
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
    app=HERE.parent/'campus/campus.js'
    dest=out/'campus/campus.js'
    dest.parent.mkdir(exist_ok=True)
    marker='// ASH-TRA student directory'
    source=app.read_text().split(marker)[0].rstrip()
    widget=(HERE/'campus-directory.js').read_text().replace('__GROUPS__',json.dumps(directory,ensure_ascii=False))
    dest.write_text(source+chr(10)+marker+chr(10)+widget)
    for ext in ('js','css'):
        shutil.copyfile(HERE/('navigation.'+ext),out/('navigation.'+ext))
    paths=re.findall('<loc>https://ash-tra.com(/.*?)</loc>',(out/'sitemap.xml').read_text())
    for path in paths+['/403/','/404/','/500/','/status/','/maintenance/']:
        if path.startswith('/pt-br/'):continue
        file=out/path[1:]/'index.html'
        src=file.read_text()
        school='english' if path.startswith(('/english/','/reviews/','/school/teachers/ashlyn/','/testimonials/','/success-stories/')) else 'portuguese' if path.startswith('/portuguese/') else 'parent'
        credit=re.search(r'<details class="wrap credits">.*?</details>',src,re.S)
        src=re.sub('<header[^>]*>.*?</header>',lambda _:header(school),src,count=1,flags=re.S)
        src=re.sub('<footer[^>]*>.*?</footer>',lambda _:footer(credit[0] if credit else ''),src,count=1,flags=re.S)
        src=src.replace('<body>','<body id="top">')
        if '/navigation.js' not in src:src=src.replace('</head>','<link rel="stylesheet" href="/navigation.css"><script defer src="/navigation.js"></script></head>')
        if 'id="calculator"' in src and 'id="language"' not in src:src=src.replace('href="/language/"','id="language" href="/language/"',1)
        file.write_text(src)
if __name__=='__main__':apply(HERE.parent)
