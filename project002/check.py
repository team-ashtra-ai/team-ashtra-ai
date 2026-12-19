"""Build in a clean directory and check the generated site and committed registers."""
import argparse
import json
import hashlib
from presentation import DESIGN
from build import NOTES, EXERCISES
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urljoin, urlsplit, parse_qs
from xml.etree import ElementTree as ET
from lxml import html
from build import ROOT, LANGS, ORIGIN, PAGES, SERVICES, EN, PT, build, route
from catalog import estimate, INTENTS, INBOX
from inventory import registers, media_register
from testimonials import REVIEWS, FEATURED


def require(condition, context):
    if not condition:
        raise ValueError(context)


def parse(path):
    return html.parse(str(path), html.HTMLParser(encoding='utf-8')).getroot()


def check_reviews(doc, url, lang):
    collection = route('english/reviews/', lang)
    figures = doc.xpath('//figure[@data-review]')
    path = url.removeprefix(route('', lang))
    if url == collection:
        expected = list(REVIEWS)
        languages = doc.xpath('//*[@id="review-language"]/option[@value!=""]/@value')
        require(set(languages) == {r['language'] for r in REVIEWS.values()}, (url, 'languages'))
        require(len(doc.xpath('//*[@id="review-list"]/figure[not(@hidden)]')) == len(expected),
                (url, 'all reviews should be available without scripts'))
    elif path in FEATURED:
        expected = [FEATURED[path][lang]]
        require(doc.xpath('//*[@id="student-reviews"]/a/@href') == [collection], (url, 'review link'))
    else:
        expected = []
    require([node.get('data-review') for node in figures] == expected, (url, 'review selection'))
    for node in figures:
        record = REVIEWS[node.get('data-review')]
        quote = node.find('blockquote')
        require(quote.get('lang') == record['language'] and quote.text_content() == record['text']
                and node.findtext('figcaption/bdi') == record['name']
                and node.findtext('figcaption/span') == '★' * record['rating']
                and not node.xpath('.//img | .//script | .//a'), (url, record['id']))


def crawl(out, routes):
    records={r['route']:r for r in routes}
    reviews = json.loads((ROOT/'project002/english-reviews.json').read_text(encoding='utf-8'))
    raw=(ROOT/'project002/english-reviews.json').read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='9a989b4f854b99badca689ede4ebca85256f6cb1d557671ced64cd18c33fb007','Reconcile updated reviews against the approved source')
    require(len(records)==208,'Route count changed')
    require(all(len(set(row[i] for row in NOTES.values()))==50 for i in range(5)),'Repeated reading material')
    for name in ('body','display','strong'):
        require((out/'media'/(name+'.woff')).read_bytes().startswith(b'wOFF'),name)
    require(len(reviews) == 309 and len(REVIEWS) == 306, 'Review the approved collection size')
    require(all(route('english/reviews/', lang) in records for lang in LANGS), 'Missing review page')
    require(len(records)==len(routes)==len(PAGES)*2, 'Route collision')
    docs={key:parse(out/key.lstrip('/')/'index.html') for key in records}
    docs['/404.html']=parse(out/'404.html')
    graph={key:set() for key in docs}
    ids={url:doc.xpath('//@id') for url,doc in docs.items()}
    files={'/'+str(p.relative_to(out)) for p in out.rglob('*') if p.is_file()}
    counts=Counter()

    def visit(url, href):
        dest=urlsplit(urljoin(ORIGIN+url,href))
        if dest.scheme=='mailto':
            require(href=='mailto:'+INBOX,href)
            return
        require(dest.scheme+'://'+dest.netloc==ORIGIN,(url,href))
        require(dest.path in docs or dest.path in files,(url,href))
        if dest.fragment:
            require(dest.fragment in ids[dest.path],(url,href,'fragment'))
        if dest.query:
            qs=parse_qs(dest.query,strict_parsing=True)
            require(set(qs)<={'intent','service'} and dest.path in docs,(url,href))
            for field,values in qs.items():
                options=docs[dest.path].xpath('//select[@name=$field]/option/@value',field=field)
                require(len(values)==1 and values[0] in options,(url,href))
        counts['links and assets']+=1
        if dest.path in docs:
            return dest.path

    for url,doc in docs.items():
        require(len(ids[url])==len(set(ids[url])),(url,'Duplicate ID'))
        require(len(doc.xpath('//main//h1'))==1 and doc.xpath('//title/text()'),url)
        require('noindex' in doc.xpath('string(//meta[@name="robots"]/@content)'),url)
        for ref in doc.xpath('//a/@href'):
            target=visit(url,ref)
            if target:graph[url].add(target)
        for src in doc.xpath('//@src | //link/@href | //meta[@property="og:image"]/@content'):
            visit(url,src)
        for srcset in doc.xpath('//@srcset'):
            for src in srcset.split(','):
                visit(url,src.split()[0])
        require(not doc.xpath('//img[not(@alt) or not(@width) or not(@height)]'),url)
        if url=='/404.html':continue
        r=records[url]
        lang=r['language']
        partner=r['equivalent'] or r['companion']
        require(doc.get('lang')==lang and doc.get('data-school')==r['school'],url)
        require(doc.xpath('//a[@id="language"]/@href')==[partner] and
                records[partner]['school']==r['school'] and records[partner]['language']!=lang,url)
        require(doc.xpath('//nav[@class="schools"]/a/@href')==
                [route(s+'/',lang) for s in ('english','portuguese')],url)
        require(doc.xpath('//link[@rel="canonical"]/@href')==[ORIGIN+url],url)
        require(doc.xpath('//meta[@name="description"]/@content')==[r['purpose']],url)
        require(r['parent'] in records and all(r[k] for k in ('purpose','audience','status')),url)
        require(doc.xpath('//script[@src]/@src')==['/school.js'],url)
        schema=json.loads(doc.xpath('string(//script[@type="application/ld+json"])'))
        require(schema['url']==ORIGIN+url and schema['inLanguage']==lang,url)
        alts={a.get('hreflang'):a.get('href') for a in doc.xpath('//link[@hreflang]')}
        expected={lang:ORIGIN+url,records[partner]['language']:ORIGIN+partner,
                  'x-default':ORIGIN+(url if lang==EN else partner)}
        require(alts==(expected if r['equivalent'] else {}),(url,alts))
        check_reviews(doc, url, lang)
        if r['kind']=='reviews':
            counts['original-language reviews']+=len(REVIEWS)
            require(not doc.xpath('//main//img | //main//form'),url)
        if doc.xpath('//*[@id="student-reviews"]'):counts['featured placements']+=1
        if r['kind']=='lesson':require(doc.xpath('//section[@class="example"]/details/blockquote[@lang="en"]'),url)
        if r['kind']=='lesson':
            slug=url.strip('/').split('/')[-1]
            require(route('english/contact/?service='+slug,lang) in doc.xpath('//main//a/@href'),url)
        if r['kind']=='form':
            form,=doc.xpath('//form')
            require(form.get('action')=='/api/'+r['school'] and not form.get('data-transport'),url)
            require(form.xpath('.//button[@type="submit" and @disabled]') and
                    form.xpath('.//input[@name="privacy" and @required]'),url)
            require(form.xpath('.//select[@name="intent"]/option/@value')==list(INTENTS),url)
            if r['school']=='english':
                require(form.xpath('.//select[@name="service"]/option/@value')==['help',*SERVICES],url)
            require(not form.xpath('.//input[not(parent::label)] | .//select[not(parent::label)] | .//textarea[not(parent::label)]'),url)
            counts['draft forms']+=1
        if r['kind']=='curriculum':
            require(all('week-'+str(i) in ids[url] for i in range(1,51)),url)
            counts['weeks']+=50
        if r['kind']=='article':
            if lang==EN:
                slug=url.split("/")[-2]
                # The revised edition replaces the legacy generic passages. Retain the original source.
                original=parse(ROOT/'project002/original'/url.lstrip('/')/'index.html')
                require(original.xpath('//div[@class="article-copy"]'),(url,'Source lost'))
                title,lead,heading,lesson,task=NOTES[slug]
                require(doc.xpath('//h1/text()')==[title] and r['purpose']==lead,url)
                require(doc.xpath('//article/h2/text()')==[heading,'Try it yourself'],url)
                require(doc.xpath('//article/p/text()')==[lesson,task],url)
                require(doc.xpath('//article/blockquote[@lang="pt-BR"]/text()')==[EXERCISES[slug][3]],url)
                require(doc.xpath('//main//a[@lang="pt-BR"]/@href')==[partner],url)
            else:
                require(doc.xpath('//main//a[@lang="en"]/@href')==[partner],url)
                require(doc.xpath('//*[@id="worked-example"]/blockquote/text()') and
                        doc.xpath('//*[@id="worked-example"]/p/text()'),url)
            counts['readings' if lang==EN else 'companion activities']+=1
        if url==route('prices/',lang):
            rows=doc.xpath('//tbody/tr')
            require(len(rows)==39,url)
            for n,row in enumerate(rows,12):
                result=estimate('portuguese',n)
                require([int(''.join(filter(str.isdigit,c.text_content()))) for c in row]==
                        [n,n*15,n*375,n*375+250]==[n,*[result[k] for k in ('hours','tuition','with_documents')]],url)
                counts['tuition rows']+=1

    for lang in LANGS:
        reached=set()
        pending=[route('',lang)]
        while pending:
            url=pending.pop()
            if url in reached:continue
            reached.add(url)
            pending.extend(v for v in graph[url] if v in records and records[v]['language']==lang)
        require(reached=={u for u,r in records.items() if r['language']==lang},set(records)-reached)
    sitemap={n.text for n in ET.parse(out/'sitemap.xml').findall('.//{*}loc')}
    require(sitemap=={ORIGIN+url for url in records},'Sitemap mismatch')
    for item in ET.parse(out/'blog/feed.xml').findall('.//item/link'):
        visit('/',item.text)
    for rule in (out/'_redirects').read_text().splitlines():
        if not rule.strip() or rule.startswith('#'):continue
        source,target,status=rule.split()
        require(status=='301' and target in records and source not in records,rule)
        counts['redirect rules']+=1
    # Check links used by the legacy site, not just those generated by this build.
    for loc in ET.parse(ROOT/'project002/original/sitemap.xml').findall('.//{*}loc'):
        url=urlsplit(loc.text).path
        for ref in parse(ROOT/'project002/original'/url.lstrip('/')/'index.html').xpath('//a[contains(@href,"#")]/@href'):
            dest=urlsplit(urljoin(ORIGIN+url,ref))
            if dest.fragment and dest.netloc==urlsplit(ORIGIN).netloc:
                visit(url,ref)
                counts['legacy fragment links']+=1
    allowed={'/school.css','/school.js','/robots.txt','/routes.json','/404.html','/_headers','/_redirects','/sitemap.xml','/blog/feed.xml'}
    allowed.update(u+'index.html' for u in records)
    for asset in ('body.woff','strong.woff','display.woff','manrope-OFL.txt','cormorant-garamond-OFL.txt','lucide-LICENSE.txt'):
        allowed.add('/media/'+asset)
        require((out/'media'/asset).read_bytes()==(DESIGN/asset).read_bytes(),asset)
    extra={p for p in files-allowed if not (p.startswith('/media/') and Path(p).suffix in ('.webp','.png'))}
    require(not extra,extra)
    require('Disallow: /' in (out/'robots.txt').read_text() and 'noindex' in (out/'_headers').read_text(),'Missing isolation')
    print('Reachable in own language:',dict(Counter(r['language'] for r in routes)))
    print('Crawl:',dict(counts))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--update-reports',action='store_true')
    args=parser.parse_args()
    with TemporaryDirectory() as temp:
        out=Path(temp)/'review'
        routes=build(out)
        crawl(out,routes)
        reports=dict([*registers(out,routes),*media_register()])
        for name,data in reports.items():
            file=ROOT/'docs/phase-a'/name
            if args.update_reports:
                file.parent.mkdir(parents=True,exist_ok=True)
                file.write_text(data,encoding='utf-8')
            require(file.read_text(encoding='utf-8')==data,'Stale register: '+name)
    print('Website route, copy, media, review and inventory checks passed.')


if __name__=='__main__':
    main()
