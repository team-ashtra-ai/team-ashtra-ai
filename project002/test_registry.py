"""Check what a signed-out visitor can find, including shared markup and retired URLs."""
import json,re
from collections import defaultdict
from urllib.parse import urlsplit,urljoin
from xml.etree import ElementTree as ET
from lxml import html
from student_release import ROOT,ORIGIN,URL,MOVED,RATE,STORIES,file
def verify():
    paths=[n.text.removeprefix(ORIGIN) for n in ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')]
    visible=set(paths)
    assert len(paths)==len(visible)==json.loads((ROOT/'release.json').read_text())['routes']
    assert not any(p.startswith('/pt-br/') for p in paths)
    assert set(STORIES)<=visible and len(STORIES)==50
    assert len(ET.parse(ROOT/'blog/feed.xml').findall('.//item'))==len(STORIES)
    assert not any((ROOT/'media'/f'worksheet-{loc}.txt').exists() for loc in ['en','pt'])
    redirects=(ROOT/'_redirects').read_text().splitlines()
    for old,new in MOVED.items():
        assert not file(ROOT,old).exists() and old not in visible,old
        assert f'{old} {new} 301' in redirects and new in visible,(old,new)
    for i,p in URL.items():
        assert (p in visible)==(i<224 and not 180<=i<=209 and p not in MOVED),p
        if 180<=i<=209:
            gate=html.parse(file(ROOT,p))
            assert gate.xpath('//form[@id="login"]') and gate.xpath('//html/@data-entry'),p
            assert gate.xpath('//link[@rel="canonical"]/@href')==[ORIGIN+p],p
            assert 'noindex' in gate.xpath('//meta[@name="robots"]/@content')[0],p
    photos=defaultdict(list)
    titles=set();descriptions=set();fragments={};links=set()
    for u in sorted(visible|{URL[i] for i in range(224,229)}):
        source=file(ROOT,u).read_text()
        doc=html.fromstring(source)
        ids=doc.xpath('//@id')
        assert len(ids)==len(set(ids)),u
        fragments[u]=set(ids)
        assert doc.xpath('//link[@rel="canonical"]/@href')==[ORIGIN+u],u
        assert doc.xpath('//meta[@name="robots"]/@content')==(['index,follow'] if u in visible else ['noindex,nofollow']),u
        assert not doc.xpath('//link[@hreflang="pt-BR"]')
        assert len(doc.xpath('//main//h1'))==1,u
        for lookup,collection in [('//title/text()',titles),('//meta[@name="description"]/@content',descriptions)]:
            value=doc.xpath(lookup)
            assert len(value)==1 and value[0] and value[0] not in collection,(u,value)
            collection.add(value[0])
        assert len(doc.xpath('//footer//nav[@class="at-dir"]/details'))==16,u
        assert len(doc.xpath('//header//nav[@id="at-menu"]'))==1,u
        assert doc.xpath('//footer//form//input[@name="consent-marketing" and @required]'),u
        if u=='/sitemap/':assert set(doc.xpath('//*[@id="atlas-list"]/a/@href'))==visible,u
        if u=='/search/':assert set(doc.xpath('//div[@class="results"]/a/@href'))==visible-{u},u
        assert not re.search('cambridge|toefl|worksheet-|data-task="(?:quiz|audio)"|class="(?:practice|demonstration|phrase)"|Try it yourself|Check your answers',source,re.I),u
        if u!='/pricing/':assert not re.search(r'US\$|\bUSD\b|\$25|data-rate=|data-task="price"',source),u
        else:assert f'US${RATE}' in source and doc.xpath('//*[@data-task="price"]/@data-rate')==[str(RATE)]
        for img in doc.xpath('//img'):
            assert 'alt' in img.attrib and (ROOT/img.get('src').lstrip('/')).is_file(),(u,img.get('src'))
            photos[img.get('src')].append(u)
        for item in doc.xpath('//source/@srcset'):
            for part in item.split(','):assert (ROOT/part.strip().split()[0].lstrip('/')).is_file(),item
        for target in doc.xpath('//a/@href|//script/@src|//link[@rel="stylesheet"]/@href'):
            if target.startswith(('/','#')):
                split=urlsplit(urljoin(u,target))
                dest=file(ROOT,split.path) if split.path.endswith('/') else ROOT/split.path.lstrip('/')
                assert dest.is_file(),(u,target)
                if split.fragment:links.add((split.path,split.fragment))
        for schema in doc.xpath('//script[@type="application/ld+json"]/text()'):json.loads(schema)
    missing=[(u,k) for u,k in links if k and k not in fragments.get(u,set())]
    assert not missing,missing[:10]
    assert 'noindex' in (ROOT/'campus/index.html').read_text()
    print(len(paths),'public URLs, unique metadata, navigation, fragments, assets, pricing, teaching and private exclusions passed')
    return photos
if __name__=='__main__':verify()
