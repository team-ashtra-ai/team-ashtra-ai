"""Check what a signed-out visitor can find, including shared markup and retired URLs."""
import json,re
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit,urljoin
from xml.etree import ElementTree as ET
from lxml import html
from student_release import ROOT,ORIGIN,URL,MOVED,RATE,STORIES,file
from navigation import WHATSAPP
from bilingual import category_art,story_art,page_art,photo_source
PHOTO_CREDITS={
    'ashlyn-about':None,
    'ashlyn-teaching':None,
    'brasilia':('https://commons.wikimedia.org/wiki/File:Catedral_Metropolitana_de_Brasilia.jpg','https://creativecommons.org/licenses/by-sa/4.0/'),
    'gabinete':('https://commons.wikimedia.org/wiki/File:Real_Gabinete_Portugu%C3%AAs_de_Leitura_07.jpg','https://creativecommons.org/licenses/by-sa/4.0/'),
    'lake':('https://commons.wikimedia.org/wiki/File:Glendalough_Upper_Lake,_Wicklow_Ireland.jpg','https://creativecommons.org/licenses/by-sa/4.0/'),
    'lencois':('https://commons.wikimedia.org/wiki/File:Len%C3%A7%C3%B3is_Maranhenses_2018.jpg','https://creativecommons.org/licenses/by-sa/4.0/'),
    'longroom':('https://commons.wikimedia.org/wiki/File:Long_Room_Interior,_Trinity_College_Dublin,_Ireland_-_Diliff.jpg','https://creativecommons.org/licenses/by-sa/4.0/'),
    'mantiqueira':('https://commons.wikimedia.org/wiki/File:Montanhas_da_Serra_da_mantiqueira.jpg','https://creativecommons.org/licenses/by-sa/4.0/'),
    'moher':('https://commons.wikimedia.org/wiki/File:Cliffs_of_Moher_seen_from_water.jpg','https://creativecommons.org/licenses/by/4.0/'),
    'paraty':('https://commons.wikimedia.org/wiki/File:Ruas_de_Paraty.jpg','https://creativecommons.org/licenses/by-sa/3.0/'),
}
def verify(root=ROOT):
    # Public pages and all private entry gates must be present in staging.
    def target_file(path):
        if path.endswith('/'):
            return file(ROOT if path.startswith('/assets/') else root, path)
        return (ROOT if path.startswith('/assets/') else root) / path.lstrip('/')
    paths=[n.text.removeprefix(ORIGIN) for n in ET.parse(root/'sitemap.xml').findall('.//{*}loc')]
    visible=set(paths)
    assert len(paths)==len(visible)==472==json.loads((root/'release.json').read_text())['routes']
    english={u for u in visible if not u.startswith('/pt-br/')}
    assert visible==english|{'/pt-br'+u for u in english}
    assert len(ET.parse(root/'pt-br/blog/feed.xml').findall('.//item'))==len(STORIES)
    assert set(STORIES)<=visible and len(STORIES)==50
    assert len(ET.parse(root/'blog/feed.xml').findall('.//item'))==len(STORIES)
    assert set(story_art)==set(STORIES) and {v['number'] for v in story_art.values()}==set(range(1,51))
    assert all(v['treatment'] in {'place','dialogue','essay'} and (v['photo'] is None or v['photo'] in PHOTO_CREDITS)
               for v in story_art.values())
    assert len(category_art)==10 and all(v['treatment'] in {'place','dialogue','essay'} and
                                           (v['photo'] is None or v['photo'] in PHOTO_CREDITS)
                                           for v in category_art.values())
    assert not any((root/'media'/f'worksheet-{loc}.txt').exists() for loc in ['en','pt'])
    redirects=(root/'_redirects').read_text().splitlines()
    assert '/language/' not in visible and '/pt-br/language/' not in visible
    assert '/report/' in visible and '/pt-br/report/' in visible
    assert '/status/' not in visible and '/pt-br/status/' not in visible
    for old,new in MOVED.items():
        assert not file(root,old).exists() and old not in visible,old
        assert f'{old} {new} 301' in redirects and new in visible,(old,new)
    for i,p in URL.items():
        assert (p in visible)==((i<224 and not 180<=i<=209 and p not in MOVED) or i==228),p
        if 180<=i<=209:
            gate=html.parse(file(root,p))
            assert gate.xpath('//form[@id="login"]') and gate.xpath('//html/@data-entry'),p
            assert gate.xpath('//*[@id="desk" and @hidden]') and gate.xpath('//button[@id="enter" and @disabled]'),p
            assert len(gate.xpath('//*[@id="language"]'))==len(gate.xpath('//*[@id="logout"]'))==1,p
            for image in gate.xpath('//img/@src'):
                assert target_file(image).is_file(),(p,image)
            assert gate.xpath('//link[@rel="canonical"]/@href')==[ORIGIN+p],p
            assert 'noindex' in gate.xpath('//meta[@name="robots"]/@content')[0],p
    policy = (root/'_headers').read_text().split('/media/*')[0]
    assert "connect-src 'self' https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake;" in policy
    assert len(page_art) == 176
    assert set(page_art) == english - set(STORIES) - {f'/blog/category/{slug}/' for slug in category_art}
    layouts = {'atlantic','street','horizon','passage','portrait','testimony','letter','studio','parent-home',
               'steps','dialogue','directory','record','desk'}
    assert all(item['layout'] in layouts and item['reason'] for item in page_art.values())
    photos=defaultdict(list)
    titles=set();descriptions=set();fragments={};links=set();menu_shape=None
    states = {URL[i] for i in range(224,229)}
    for u in sorted(visible | states | {'/pt-br' + p for p in states}):
        source=file(root,u).read_text()
        doc=html.fromstring(source)
        assert not doc.xpath('//img[not(@alt) or not(@height) or not(@width)]'),u
        assert not doc.xpath('//script[@src and not(@defer)]|//script[not(@src) and not(@type="application/ld+json")]'),u
        assert doc.xpath('//header//a[@class="at-mobile-whatsapp"]/@href')==[WHATSAPP],u
        assets=doc.xpath('//script/@src|//link[@rel="stylesheet"]/@href')
        assert doc.xpath('count(//link[@rel="stylesheet"])')==1,u
        assert len(assets)==len(set(assets)) and all('?v=' in a for a in assets),u
        if doc.xpath('//*[@id="booking-school"]'):
            assert any(a.startswith('/assets/js/site.js?') for a in assets),u
            assert not any(a.startswith('/prospectus.js?') for a in assets),u
        assert any(a.startswith('/requests.js?') for a in assets)==bool(doc.xpath('//form[@id="study-request"]')),u
        ids=doc.xpath('//@id')
        assert len(ids)==len(set(ids)),u
        fragments[u]=set(ids)
        assert doc.xpath('//link[@rel="canonical"]/@href')==[ORIGIN+u],u
        assert doc.xpath('//meta[@name="robots"]/@content')==(['index,follow'] if u in visible else ['noindex,nofollow']),u
        pt=u.startswith('/pt-br/')
        en=u[6:] if pt else u
        if en in page_art:
            plan = page_art[en]
            assert doc.xpath('//main/@data-layout') == [plan['layout']], u
            actual = doc.xpath('//main/*[contains(@class,"front") or contains(@class,"hero")]/picture/img/@src')
            expected = [photo_source(plan['photo'])[0]+'.webp'] if plan['photo'] else []
            assert actual == expected, (u,actual,expected)
        for plate in doc.xpath('//main//img[@class="plate"]'):
            name = Path(plate.get('src')).stem
            assert name in PHOTO_CREDITS, (u,name)
            _, width, height = photo_source(name)
            assert (plate.get('width'),plate.get('height')) == (str(width),str(height)),u
            assert plate.get('sizes') and plate.get('srcset'),u
        if en in story_art:
            direction=story_art[en]
            hero=doc.xpath('//main/*[contains(concat(" ",normalize-space(@class)," ")," story-cover ")]')
            assert len(hero)==1 and hero[0].get('data-story-number')==str(direction['number']),u
            assert hero[0].xpath('.//span[@class="story-folio"]'),u
            plates=hero[0].xpath('.//img[@class="plate"]/@src')
            if direction['photo']:
                assert len(plates)==1 and direction['photo'] in Path(plates[0]).stem,u
            else:assert not plates,u
        if en.startswith('/blog/category/'):
            direction=category_art[en.removeprefix('/blog/category/').strip('/')]
            hero=doc.xpath('//main/*[contains(concat(" ",normalize-space(@class)," ")," category-cover ")]')
            assert len(hero)==1 and 'category-cover--'+direction['treatment'] in hero[0].get('class',''),u
            plates=hero[0].xpath('.//img[@class="plate"]/@src')
            assert len(plates)==int(direction['photo'] is not None),u
            if direction['photo']:assert direction['photo'] in Path(plates[0]).stem,u
        assert doc.get('lang')==('pt-BR' if pt else 'en'),u
        assert doc.xpath('//link[@hreflang="pt-BR"]/@href')==[ORIGIN+'/pt-br'+en],u
        assert doc.xpath('//link[@hreflang="en"]/@href')==[ORIGIN+en],u
        expected_switch = en if pt else '/pt-br'+en
        assert doc.xpath('//header//a[@class="read-language"]/@href')==[expected_switch],u
        switches = doc.xpath('//header//a[@class="read-language"]')
        assert len(switches)==1 and all(s.get('aria-label') and s.xpath('./svg') for s in switches), u
        current = doc.xpath('//header//span[@class="current-language"]')
        assert not current, u
        assert len(doc.xpath('//header/nav[@class="at-util"]//a[@class="read-language"]'))==1, u
        quicklinks=doc.xpath('//header/nav[@class="at-util"]/div[@class="at-utility-links"]/a')
        assert len(quicklinks)==3,u
        assert [a.text_content().strip() for a in quicklinks]==['Help','Verify','Search'],u
        accountbar = doc.xpath('//header/nav[@class="at-accountbar"]//summary')
        utility_account = doc.xpath('//header/nav[@class="at-util"]//details[contains(concat(" ",normalize-space(@class)," ")," at-account ")]/summary')
        assert len(accountbar)+len(utility_account)==1,u
        assert not doc.xpath('//a[@class="at-logo"]//small[normalize-space()="Languages" or normalize-space()="Idiomas"]'), u
        assert doc.xpath('//a[@class="skip"][@href="#main"]'), u
        assert not doc.xpath('//main//img[contains(@src,"/assets/pages/")]'),u
        scope=visible-english if pt else english
        assert len(doc.xpath('//main//h1'))==1,u
        for lookup,collection in [('//title/text()',titles),('//meta[@name="description"]/@content',descriptions)]:
            value=doc.xpath(lookup)
            assert len(value)==1 and value[0] and value[0] not in collection,(u,value)
            collection.add(value[0])
        assert len(doc.xpath('//footer//nav[@class="at-dir"]/details'))==16,u
        menus=doc.xpath('//header//nav[@id="at-menu"]')
        assert len(menus)==1,u
        groups=menus[0].xpath('./div[@class="at-group"]')
        shape=tuple((len(group.xpath('./a')),len(group.xpath('./details/div[contains(concat(" ",normalize-space(@class)," ")," at-panel ")]/div'))) for group in groups)
        assert shape and all(primary==1 and columns for primary,columns in shape),u
        if menu_shape is None:menu_shape=shape
        assert shape==menu_shape,(u,shape,menu_shape)
        if accountbar:
            assert len(doc.xpath('//header/nav[@class="at-accountbar"]/following-sibling::nav[@class="at-util"]'))==1,u
        assert not doc.xpath('//header//nav[@id="at-menu"]//div[contains(concat(" ",normalize-space(@class)," ")," at-mobile-tools ")]'),u
        assert not doc.xpath('//header//nav[@id="at-menu"]//a[@class="at-mobile-contact"]'),u
        for footer_form in doc.xpath('//footer//form'):
            assert footer_form.xpath('.//input[@name="consent-marketing" and @required]'),u
        credit_paragraphs=html.parse(str(root/('pt-br' if pt else '')/'legal/copyright'/'index.html')).xpath('//main//section[contains(@class,"copy-photo-credits")]//p')
        if u in visible:
            assert not doc.xpath('//footer//details[contains(concat(" ",normalize-space(@class)," ")," credits ")]'),u
            credit_links={a.get('href') for p in credit_paragraphs for a in p.xpath('.//a[@href]')}
            assert any(x.startswith('https://commons.wikimedia.org/wiki/File:') for x in credit_links),u
            assert any(x.startswith('https://creativecommons.org/licenses/') for x in credit_links),u
            image_paths=[x for x in doc.xpath('//img/@src')]
            image_paths += [part.strip().split()[0] for srcset in doc.xpath('//@srcset') for part in srcset.split(',')]
            for image_path in image_paths:
                stem=Path(urlsplit(image_path).path).stem.removesuffix('-m')
                if stem not in PHOTO_CREDITS or PHOTO_CREDITS[stem] is None:continue
                source_link,license_link=PHOTO_CREDITS[stem]
                assert any(p.xpath('.//a[@href=$link]',link=source_link) for p in credit_paragraphs),(u,image_path,source_link)
                assert any(p.xpath('.//a[@href=$link]',link=license_link) for p in credit_paragraphs),(u,image_path,license_link)
        if en=='/sitemap/':assert set(doc.xpath('//*[@id="atlas-list"]/a/@href'))==scope,u
        if en=='/search/':assert set(doc.xpath('//div[@class="results"]/a/@href'))==scope-{u},u
        assert not re.search('cambridge|toefl|worksheet-|data-task="(?:quiz|audio)"|class="(?:practice|demonstration|phrase)"|Try it yourself|Check your answers',source,re.I),u
        if en!='/pricing/':assert not re.search(r'US\$|\bUSD\b|\$25|data-rate=|data-task="price"',source),u
        else:
            pricing=json.loads((ROOT/'assets/data/pricing.json').read_text())
            assert pricing=={'currency':'USD','hourlyRate':RATE,'lessonMinutes':60}
            assert doc.xpath('//*[@data-task="price"]/@data-rate-source')==['/assets/data/pricing.json']
            assert doc.xpath('//*[@data-hourly-rate]/text()') == [f'US${RATE}']
        for img in doc.xpath('//img'):
            assert 'alt' in img.attrib and target_file(img.get('src')).is_file(),(u,img.get('src'))
            photos[img.get('src')].append(u)
        for item in doc.xpath('//*[@srcset]/@srcset'):
            for part in item.split(','):assert target_file(part.strip().split()[0]).is_file(),item
        for target in doc.xpath('//a/@href|//script/@src|//link[@rel="stylesheet" or @rel="preload"]/@href'):
            if target.startswith(('/','#')):
                split=urlsplit(urljoin(u,target))
                dest=target_file(split.path)
                assert dest.is_file(),(u,target)
                if split.fragment:links.add((split.path,split.fragment))
        for schema in doc.xpath('//script[@type="application/ld+json"]/text()'):json.loads(schema)
    missing=[(u,k) for u,k in links if k and k not in fragments.get(u,set())]
    assert not missing,missing[:10]
    assert 'noindex' in (root/'campus/index.html').read_text()
    print(len(paths),'public URLs, unique metadata, navigation, fragments, assets, pricing, teaching and private exclusions passed')
    return photos
if __name__=='__main__':verify()
