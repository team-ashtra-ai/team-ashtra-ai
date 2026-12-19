"""Release invariants for final HTML, including pages outside the historical export."""
from collections import defaultdict
from urllib.parse import urlsplit,urljoin
from xml.etree import ElementTree as ET
import json,re
from lxml import html
from atlas import file,MEDIA
from inventory228 import ROOT,SPEC,HERE,public,path,local

ORIGIN='https://ash-tra.com'
def verify():
    paths=[n.text.removeprefix(ORIGIN) for n in ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')]
    assert len(paths)==len(set(paths))==json.loads((ROOT/'release.json').read_text())['routes']
    redirects=(ROOT/'_redirects').read_text()
    photos=defaultdict(list)
    titles=set();descriptions=set()
    fragments={};links=set()
    for pt in [False,True]:
        visible={p for p in paths if p.startswith('/pt-br/')==pt}
        for i in SPEC:
            p=local(path(i),pt)
            assert (p in visible)==public(i),p
            if 180<=i<=209:
                assert p+' /campus/?' in redirects,p
        for u in sorted(visible|{local(path(i),pt) for i in range(224,229)}):
            doc=html.parse(file(ROOT,u))
            ids=doc.xpath('//@id')
            assert len(ids)==len(set(ids)),u
            fragments[u]=set(ids)
            assert doc.xpath('//link[@rel="canonical"]/@href')==[ORIGIN+u],u
            assert doc.xpath('//meta[@name="robots"]/@content')==(['index,follow'] if u in visible else ['noindex,nofollow']),u
            other=u[6:] if pt else '/pt-br'+u
            assert doc.xpath('//a[@id="language"]/@href')==[other],u
            assert len(doc.xpath('//main//h1'))==1,u
            for lookup,collection in [('//title/text()',titles),('//meta[@name="description"]/@content',descriptions)]:
                value=doc.xpath(lookup)
                assert len(value)==1 and value[0] and value[0] not in collection,(u,value)
                collection.add(value[0])
            navigation=doc.xpath('//footer//nav//a/@href')
            assert len(navigation)==len(visible) and set(navigation)==visible,u
            if u==local('/sitemap/',pt):assert set(doc.xpath('//*[@id="atlas-list"]/a/@href'))==visible,u
            for img in doc.xpath('//img'):
                assert 'alt' in img.attrib and (ROOT/img.get('src').lstrip('/')).is_file(),u
                key=img.get('src').split('/')[-1].split('.')[0]
                if key in MEDIA:photos[key].append(u)
            for item in doc.xpath('//source/@srcset'):
                for part in item.split(','):assert (ROOT/part.strip().split()[0].lstrip('/')).is_file(),item
            for target in doc.xpath('//a/@href'):
                if target.startswith('#'):links.add((u,target[1:]))
                elif '#' in target and target.startswith('/'):
                    split=urlsplit(target)
                    links.add((split.path,split.fragment))
            for schema in doc.xpath('//script[@type="application/ld+json"]/text()'):json.loads(schema)
    missing=[(u,k) for u,k in links if k and k not in fragments.get(u,set())]
    assert not missing,missing[:10]
    assert 'noindex' in (ROOT/'campus/index.html').read_text()
    print(len(paths),'public URLs, reciprocal languages, unique metadata, navigation, fragments, images and private exclusions passed')
    return photos
if __name__=='__main__':verify()
