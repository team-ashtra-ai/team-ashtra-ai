"""Trace the founder inventory to review URLs and explicit non-public decisions."""
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit
from lxml import html
from build import ARTICLES, ROOT, PAGES, route, EN, PT

ARCH=ROOT/'docs/AT02-INFORMATION-ARCHITECTURE.md'
REGEX=r'^\| ([APE]\d+) \| (.+?) \| (.+?) \| (.+?) · (.+?) \|$'
TARGETS={}


def bind(prefix, numbers, target):
    for part in numbers.split():
        bounds=list(map(int,part.split('-')))
        for i in range(bounds[0],bounds[-1]+1):
            code=prefix+str(i).zfill(3 if prefix=='E' else 2)
            if code in TARGETS:raise ValueError(code)
            TARGETS[code]=target


def parent(numbers, target):bind('A',numbers,target)
def portuguese(numbers, target):bind('P',numbers,target)
def english(numbers, target):bind('E',numbers,'english/'+target if target is not None else None)


parent('1','')
parent('2','#schools')
parent('3','about/')
parent('4','english/about-ashlyn/')
parent('5 8','about/#part-1')
parent('6','values/')
parent('7','mission/')
parent('9','#student-reviews')
parent('10 14 15 27',None)
parent('11','#explore')
parent('12','schools/')
parent('13','#part-1')
parent('16','questions/')
parent('17','contact/')
parent('18','resources/')
parent('19','privacy/')
parent('20','terms/')
parent('21','cookies/')
parent('22','payments/')
parent('23','terms/#part-3')
parent('24','terms/#part-4')
parent('25','accessibility/')
parent('26','sitemap/')
parent('28','404.html')
portuguese('1 2 43','portuguese/')
portuguese('3 7 33-35 37 39 42','portuguese/#part-1')
portuguese('4 5','portuguese/#part-2')
portuguese('6 15 16 21 73-75',None)
portuguese('8 23','portuguese/learning-path/')
portuguese('9','study/')
for i in range(4):portuguese(str(10+i),'portuguese/learning-path/#part-'+str(i+1))
portuguese('14','portuguese/#part-3')
portuguese('17 18 19','study/#part-4')
portuguese('20','study/#part-3')
portuguese('22','study/#curriculum')
portuguese('24-28','study/#part-1')
portuguese('29','portuguese/resources/#part-3')
portuguese('30 53','study/#part-5')
portuguese('31','portuguese/learning-path/#part-5')
portuguese('32','process/#part-1')
portuguese('38','study/#week-43')
portuguese('44','support/')
portuguese('45','process/#part-2')
portuguese('46 47','portuguese/documents/#part-2')
portuguese('48','portuguese/documents/')
portuguese('49','process/')
portuguese('50','process/#part-1')
portuguese('51','support/#part-1')
portuguese('52','terms/#part-6')
portuguese('54','portuguese/documents/#part-3')
portuguese('55','brazil/')
portuguese('56','brazil/#part-4')
for i,j in {36:2,40:14,41:25,57:15,58:22,59:12,60:13,61:4,63:25,64:25,65:8,66:45}.items():
    portuguese(str(i),'blog/'+ARTICLES[j-1]['slug']+'/')
portuguese('62','brazil/#part-5')
portuguese('67','prices/')
portuguese('68','prices/#calculator')
portuguese('69','payments/')
portuguese('70','faq/')
portuguese('71','apply/')
portuguese('72','portuguese/contact/')
portuguese('76 77 81 84','portuguese/resources/')
portuguese('78','portuguese/resources/#part-1')
portuguese('79','portuguese/resources/#part-2')
portuguese('80','portuguese/resources/#part-3')
portuguese('82','blog/category/culture-identity/')
portuguese('83','blog/')
english('1 2','')
english('3','about-ashlyn/')
english('4','about-ashlyn/#part-5')
english('5 10','#part-1')
english('6','reviews/')
english('94-99 101 107 108',None)
english('7','#part-2')
english('8 86 93','getting-started/')
english('9 104','#services')
english('11','ielts/')
english('12 13 28','ielts/#part-1')
english('14','ielts-speaking/')
english('15 24 113','ielts-speaking/#part-2')
english('16-18 111','study-guide/#part-1')
english('19','ielts-writing/')
english('20 21 23','ielts-writing/#part-1')
english('22','ielts-writing/#part-2')
english('25-27','study-guide/#part-2')
english('29 31','ielts/#part-2')
english('30','ielts-writing/#part-3')
english('32','ielts/')
english('33 34 43-45','academic-writing/')
english('35 37 36','academic-writing/#part-2')
english('38','academic-writing/#part-1')
english('39-42','study-guide/#part-4')
english('46','academic-writing/#part-3')
english('47','contact/?service=academic-writing')
english('48 55-57','university-applications/')
english('49','university-applications/#part-1')
english('50-53','university-applications/#part-2')
english('54','interview-preparation/')
english('58 62 72','study-guide/#part-5')
english('59','faq/#part-4')
english('60','contact/?service=university-applications')
english('61 66 67 69 75 82 83','advanced-communication/')
english('63','interview-preparation/')
english('64 65','interview-preparation/#part-1')
english('68 76 79 80','advanced-communication/#part-2')
english('70 73','faq/#part-2')
english('71 81 84 120','study-guide/#part-6')
english('74','contact/?service=interview-preparation')
english('77','advanced-communication/#part-3')
english('78','advanced-communication/#part-1')
english('85','contact/?service=advanced-communication')
english('87','getting-started/#part-2')
english('88 91','getting-started/#part-1')
english('89 90','getting-started/#part-4')
english('92','getting-started/#part-3')
english('100','pricing/')
english('102','pricing/#part-1')
english('103','faq/')
english('105','contact/?intent=lesson')
english('106','contact/')
english('109 122 123','resources/')
english('110','ielts/')
english('112','study-guide/#part-3')
english('114 115','resources/#part-3')
english('116 117','resources/#part-4')
english('118','resources/#part-5')
english('119 121','resources/#part-6')


def inventory(out):
    text=ARCH.read_text()
    rows=re.findall(REGEX,text.partition('## Complete classification register')[2],re.M)
    if len(rows)!=235 or set(TARGETS)!={x[0] for x in rows}:raise ValueError(set(TARGETS)^{x[0] for x in rows})
    for code,source,localized in re.findall(r'^\| ([APE]\d+) \| (/\S*) \| (/\S*) \|$',text,re.M):
        if (route(TARGETS[code],EN),route(TARGETS[code],PT))!=(source,localized):raise ValueError(code)
    for code,title,pt,kind,reason in rows:
        target=TARGETS[code]
        status='Candidate'
        if code in ('A09','E006'):status='Approved · Ashlyn’s English lessons'
        elif code in ('A10','P06'):status='Withheld · consent required'
        elif kind=='Later':status='Future scope'
        elif kind=='State':status='Bilingual recovery' if code=='A28' else 'Private or transactional state'
        elif target is None:status='Unconfirmed · no public claim'
        elif kind=='Guide':status='Related reading or exercise'
        elif code=='E032':status='Choice of two IELTS requests'
        elif kind=='Action':status='Request preview'
        elif code in ('A26','P84','E123'):status='Candidate'
        elif kind=='Verify':status='Context only · confirm scope'
        if target is None:
            yield (code,title,kind,'—','—',status)
            continue
        if target=='404.html':
            yield (code,title,kind,'/404.html','/404.html',status)
            continue
        parts=urlsplit(target)
        if parts.path not in PAGES:raise ValueError((code,target))
        for lang in (EN,PT):
            doc=html.parse(str(out/route(parts.path,lang).lstrip('/')/'index.html'))
            if parts.fragment and not doc.xpath('//*[@id=$fragment]',fragment=parts.fragment):
                raise ValueError((code,target))
            if parts.query and not doc.xpath('//form'):raise ValueError((code,target))
        yield (code,title,kind,route(target,EN),route(target,PT),status)


def table(title, intro, headers, rows):
    def row(parts):
        return '| '+' | '.join(str(v).replace('|','&#124;').replace('\n',' ') for v in parts)+' |'
    lines=['# '+title,'',intro,'',row(headers),row(['---']*len(headers))]
    return '\n'.join(lines+[row(r) for r in rows])+'\n'


def registers(out,routes):
    rows=list(inventory(out))
    print('Inventory:',dict(Counter(r[-1] for r in rows)))
    yield 'inventory.md',table('Website inventory',
        'Original IDs retain their planning categories. A related exercise covers part of a topic. A context link explains limits or the enquiry path for an unconfirmed offer. See AT02 for the Portuguese working titles. The article paths pair English readings with Portuguese activities.',
        ['ID','Original subject','Type','EN','PT-BR','Disposition'],rows)
    yield 'routes.md',table('Website route register',
        'Each path belongs to the private candidate. The parent column identifies the navigation hierarchy. The root is its own parent. Language pairs share a purpose except where the partner is marked as a study companion. The machine-readable routes.json also includes the full introduction.',
        ['Path','School','Language','Purpose','Audience','Parent','Other language','Review status'],
        [(r['route'],r['school'],r['language'],r['title'],r['audience'],r['parent'],r['equivalent'] or r['companion'],r['status'] if r['equivalent'] else 'Companion exercise' if r['language']==PT else 'Original reading') for r in sorted(routes,key=lambda r:r['route'])])


def media_register():
    """Only enumerate original repository assets. Never inspect reviews or other private content."""
    import hashlib
    from PIL import Image
    import json
    from media import PRIMARY,CHOICES,SOURCES,BRAND,COPIES,resolve
    from catalog import SERVICES
    from build import CATEGORIES
    pinned=json.loads((Path(__file__).parent/'media-sources.json').read_text())
    active={str(resolve(slot,fallback).relative_to(ROOT)) for slot,fallback in [*PRIMARY.values(),*CHOICES.values()]}
    active.update([BRAND,*COPIES])
    seen={}
    assets=[]
    for path in sorted(set(pinned)|active):
        file=ROOT/path
        if not path.startswith('assets/') or not file.resolve().is_relative_to(ROOT/'assets') or file.is_symlink():
            raise ValueError(path)
        blob=file.read_bytes()
        digest=hashlib.sha256(blob).hexdigest()
        git_id=hashlib.sha1(b'blob '+str(len(blob)).encode()+b'\0'+blob).hexdigest()
        if path in pinned and git_id!=pinned[path]:
            raise ValueError('Source changed. Review before updating media register: '+path)
        dims='—'
        if file.suffix in ('.png','.webp'):
            with Image.open(file) as im:
                dims=f'{im.width}×{im.height}'
                im.verify()
        duplicate=seen.setdefault(digest,path)
        role='Review only' if path in active else 'Original retained'
        if path in SOURCES:role+=' · '+SOURCES[path]
        if duplicate!=path:role+=' · identical to '+duplicate
        assets.append((path,dims,len(blob),git_id,role))
    print(f'{len(assets)} pinned assets, {len(seen)} distinct by bytes, {len(active)} active sources')
    yield 'media.md',table('Original asset register',
      'All 198 tracked assets from the review baseline, including legacy scripts and CSS. SHA values are Git blob identifiers. Each active asset is for internal review. The historical SVG register does not establish licensing for these PNGs. Confirm the copyright holder, source licence, attribution and any model release before public use. Unused assets stay in source only.',
      ['Path','Pixel size','Bytes','Git blob','Disposition'],assets)
    slots=[]
    for key,(slot,src) in [*PRIMARY.items(),*CHOICES.items()]:
        placement=('/'+key+' hero' if key in PRIMARY else '/ '+key+' choice')
        slots.append((placement,'assets/'+slot+'.webp',SOURCES[src],'Review fallback · '+src))
    slots.extend([
        ('/ parent introduction','assets/shared/home/home-hero-01.webp','Two equally prominent study paths','Typographic hero, no additional photograph needed'),
        ('/about/ and /english/about-ashlyn/','assets/shared/founder/founder-portrait-01.webp','Founder-approved portrait, face centred, warm daylight, neutral background','Hold for original and release, 1200×1500, 4:5, 160 KB'),
        ('/english/','assets/english/home/home-portrait-01.webp','Founder teaching at desk, no student visible','Hold for permission, 1200×1500, 4:5, 160 KB'),
        ('/english/resources/','assets/english/resources/resources-hero-01.webp','Workbook with an original annotated example','Typography until approved'),
        ('/portuguese/resources/','assets/portuguese/resources/resources-hero-01.webp','Study materials and city map with fictitious labels','Typography until approved'),
        ('All pages · header',BRAND,'Supplied mark and live wordmark','Internal reuse, 160×160 WebP under 60 KB, decorative beside text'),
        ('All pages · browser icon','assets/brand/favicon-32.png','Shared mark','Existing 32×32 PNG'),
        ('All pages · touch icon','assets/brand/apple-touch-icon.png','Shared mark','Existing 180×180 PNG'),
        ('All pages · sharing','assets/brand/social-preview.png','Shared dark mark','Existing 1200×630 PNG, verify attribution'),
        ('English school identity','assets/english/home/home-mark-01.webp','Wordmark in green, no national flags','Shared mark until artwork approved, 512×512'),
        ('Portuguese school identity','assets/portuguese/home/home-mark-01.webp','Wordmark in blue, no national flags','Shared mark until artwork approved, 512×512'),
        ('All pages · controls and wayfinding','project002/design/icons.json','Lucide, decorative beside text','Local SVG paths with licence. Legacy icons excluded'),
        ('Parent and schools · email','assets/shared/communications/communications-mark-01.webp','Shared mark on white','Later template integration, 320×100, 30 KB'),
        ('Parent and schools · documents','assets/shared/documents/documents-mark-01.webp','Shared mark for print','Later document integration, approved vector master required')])
    for school in ('english','portuguese'):
        slots.append((school+' share card','assets/'+school+'/home/home-share-01.webp','School title and approved mark','Shared fallback until approved, 1200×630, 180 KB'))
    for slug,subject in zip(SERVICES,['Speaking turn and self-check','First paragraph and revision','Evidence and interpretation','Prompt and applicant outline','Question and concrete reply','Meeting language and emphasis'],strict=True):
        slots.append(('/english/'+slug+'/ worked example','assets/english/'+slug+'/'+slug+'-practice-01.webp',subject,'Live text example, optional diagram after design approval'))
    # Original visual brief, adapted to the actual page hierarchy. Keep proposed media out of output.
    art={
        'english-home':['International adult learning spaces','Learner preparing a task'],
        'about-ashlyn':['Editorial portrait','Candid biography photograph','Teaching materials in use','Portrait for invitation'],
        'ielts':['Adult preparing for a timed exam','Speaking and writing practice','Study plan detail'],
        'ielts-writing':['Timed writing task','Annotated essay detail','Revising a paragraph'],
        'ielts-speaking':['Online speaking practice','Listening and responding','Cue card practice'],
        'academic-writing':['Research desk in a university library','Source notes and revision','Discussing a draft'],
        'university-applications':['Postgraduate campus','Organising a statement','Preparing an application'],
        'interview-preparation':['Remote interview','Preparing examples','Professional rehearsal'],
        'advanced-communication':['Adult discussion','Presentation to colleagues','Conversation detail'],
        'resources':['International reading room','Topic-specific covers','Learning desk detail'],
        'pricing':['Optional teacher portrait'],
        'contact':['Friendly teacher portrait'],
        'faq':['Compact teacher detail','Contact invitation'],
        'reviews':['Teacher portrait','Compact invitation']
    }
    for slug,briefs in art.items():
        dest='/english/' if slug=='english-home' else '/english/'+slug+'/'
        for i,brief in enumerate(briefs,1):
            kind='portrait' if 'portrait' in brief.lower() or 'teacher' in brief.lower() or slug=='about-ashlyn' else 'context'
            spec='4:5, 1200×1500, 160 KB, approved original' if kind=='portrait' else '3:2, 1600×1067, 230 KB, verify licence and releases'
            if slug=='reviews':spec='Text reviews approved. Hold imagery for separate approval.'
            slots.append((dest+' '+str(i),f'assets/english/{slug}/{slug}-{kind}-{i:02}.webp',brief,spec))
    for i,slug in enumerate(SERVICES,1):
        slots.append(('/english/#services','assets/english/lessons/lessons-thumbnail-'+str(i).zfill(2)+'.webp',slug,'16:9, 640×360, 60 KB, optional after approval'))
    slots.append(('English footer','assets/english/shared/shared-footer-01.webp','International classroom context','4:1, 1920×480, 180 KB, optional after approval'))
    for cat in CATEGORIES:
        name=cat.strip('/').split('/')[-1]
        for position in ['cover','thumbnail']:
            slots.append(('/'+cat+' '+position,f'assets/portuguese/{name}/{name}-{position}-01.webp',name.replace('-',' ').title(),'Text directory until approved'))
    for a in ARTICLES:
        slots.append(('/blog/'+a['slug']+'/ reading and activity',a['image'].lstrip('/'),a['title'],'Historical association only. Verify visual match and rights before use'))
    yield 'placements.md',table('Media placements and production list',
        'Both languages share each slot. The founder clears rights and likenesses. The editor checks the depicted subject and records attribution. Engineering owns responsive output. Active hero and choice paths override their preview fallback on rebuild. Other slots remain inactive until approval and integration.\n\nFor new photography supply a horizontal master at least 1600×900 with natural light, a central subject and no embedded text. Keep the middle 60% usable at mobile widths. The build exports centred 16:9 variants at 480, 960 and 1280 pixels with 80, 230 and 370 KB limits. Hero and choice photos are decorative, load with the page and sit next to live text. Future below-fold illustrations should load lazily and have bilingual alternatives when they add information. The English library interior is illustrative, with no claim it depicts an ASH-TRA campus. Use a verified Ireland-related replacement for that slot if approved. Do not infer location from historical filenames.',
        ['Page and placement','Source or proposed path','Subject or brief','Status and exceptions'],slots)
