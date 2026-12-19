"""Build and verify an isolated review package. Never publish or enable indexing."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
from PIL import Image
from build import ORIGIN, ROOT, build
from check import crawl, parse, require

LIMITS={'html':32000,'css':12000,'js':8000,'fonts':80000}
GATES=['local-worktree-reconciliation','editorial-and-rights-review','browser-and-assistive-technology',
       'field-performance','staging-intake-and-resend','identity-and-privacy','financial-approval',
       'backup-and-restore','founder-release-approval']


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compressed(file):
    return len(gzip.compress(file.read_bytes(),mtime=0))


def validate(site,routes):
    titles=set()
    descriptions=set()
    largest=0
    links=0
    by_url={ORIGIN+r['route']:r for r in routes}
    entries=ET.parse(site/'sitemap.xml').findall('./{*}url')
    sitemap={e.findtext('{*}loc'):e for e in entries}
    require(len(entries)==len(sitemap)==len(routes) and set(sitemap)==set(by_url),'Sitemap inventory')
    for url,r in by_url.items():
        f=site/r['route'][1:]/'index.html'
        largest=max(largest,compressed(f))
        doc=parse(f)
        def one(path):
            values=doc.xpath(path)
            require(len(values)==1 and values[0].strip(),(url,path))
            return values[0]
        title=one('/html/head/title/text()')
        desc=one('//meta[@name="description"]/@content')
        require(title not in titles and desc not in descriptions,(url,'Duplicate metadata'))
        titles.add(title)
        descriptions.add(desc)
        require(one('//meta[@name="robots"]/@content')=='noindex,nofollow',url)
        for prop,expected in [('og:url',url),('og:title',title),('og:description',desc),
                              ('og:locale','pt_BR' if r['language']=='pt-BR' else 'en_GB'),
                              ('og:image',ORIGIN+'/media/social-preview.png')]:
            require(one(f'//meta[@property="{prop}"]/@content')==expected,(url,prop))
        require(one('//meta[@name="twitter:image"]/@content')==ORIGIN+'/media/social-preview.png',url)
        alternates=sitemap[url].findall('{http://www.w3.org/1999/xhtml}link')
        expected={a.get('hreflang'):a.get('href') for a in doc.xpath('//link[@hreflang]')}
        require(len(alternates)==len(expected) and all(
            a.get('rel')=='alternate' and expected.get(a.get('hreflang'))==a.get('href') for a in alternates),url)
        if r['equivalent']:require(by_url[ORIGIN+r['equivalent']]['equivalent']==r['route'],url)
        schema=json.loads(one('//script[@type="application/ld+json"]/text()'))
        require(schema['name']==r['title'] and schema['description']==desc,url)
        if r['route'] not in ('/','/pt-br/'):
            crumbs=schema['breadcrumb']['itemListElement']
            destinations=doc.xpath('//nav[@class="crumb"]/a/@href')+[r['route']]
            require([x['item'] for x in crumbs]==[ORIGIN+p for p in destinations],url)
            require([x['position'] for x in crumbs]==list(range(1,len(crumbs)+1)),url)
            links+=1
        require(len(doc.xpath('//main[@id="main" and @tabindex="-1"]'))==1 and
                one('//a[@class="skip"]/@href')=='#main',url)
        for query in ['//nav[not(@aria-label)]','//table[not(caption)]','//th[not(@scope)]',
                      '//a[not(normalize-space()) and not(@aria-label)]',
                      '//button[not(normalize-space()) and not(@aria-label)]',
                      '//*[@tabindex and number(@tabindex)>0]','//script[@src and @src!="/school.js"]',
                      '//iframe|//embed|//object','//img[not(starts-with(@src,"/media/"))]']:
            require(not doc.xpath(query),(url,query))
        for control in doc.xpath('//input|//select|//textarea'):
            require(control.get('aria-label') or control.xpath('ancestor::label[normalize-space()]') or
                    doc.xpath('//label[@for=$id and normalize-space()]',id=control.get('id','')),(url,'Label'))
        ids=set(doc.xpath('//@id'))
        for ref in doc.xpath('//@aria-controls|//@aria-describedby|//@aria-labelledby'):
            require(set(ref.split())<=ids,(url,ref))
    feed=ET.parse(site/'blog/feed.xml').findall('.//item')
    slugs=set()
    for item in feed:
        url=item.findtext('link')
        row=by_url[url]
        require(url not in slugs and row['kind']=='article' and row['language']=='en' and
                row['title']==item.findtext('title') and row['purpose']==item.findtext('description'),url)
        slugs.add(url)
    require(len(slugs)==50,'RSS inventory')
    with Image.open(site/'media/social-preview.png') as image:
        require(image.size==(1200,630),'Social sharing dimensions')
    sizes={'html':largest,'css':compressed(site/'school.css'),'js':compressed(site/'school.js'),
           'fonts':sum(p.stat().st_size for p in (site/'media').glob('*.woff'))}
    for kind,size in sizes.items():require(0<size<=LIMITS[kind],(kind,size))
    headers=(site/'_headers').read_text()
    for directive in ["frame-ancestors 'none'","object-src 'none'","base-uri 'none'","form-action 'self'",
                      'nosniff','no-referrer','noindex','payment=()']:
        require(directive in headers,directive)
    require('Disallow: /' in (site/'robots.txt').read_text(),'Preview isolation')
    return dict(routes=len(routes),distinct_descriptions=len(descriptions),breadcrumbs=links,
                equivalent_pairs=sum(bool(r['equivalent']) for r in routes)//2,rss_entries=len(slugs),
                gzip_bytes_except_raw_fonts=sizes)


def snapshot(site):
    return {p.relative_to(site).as_posix():digest(p.read_bytes())
            for p in sorted(site.rglob('*')) if p.is_file()}


def package(site,output):
    # Do not expose internal planning metadata or any checkout files.
    (site/'routes.json').unlink()
    records=snapshot(site)
    archive=output/'review.zip'
    with ZipFile(archive,'x') as z:
        for name in records:
            z.writestr(ZipInfo(name), (site/name).read_bytes(),compress_type=ZIP_DEFLATED)
    (output/'manifest.json').write_text(json.dumps(dict(files=records,sha256=digest(archive.read_bytes())),indent=2))
    return digest(archive.read_bytes())


def restore(bundle,target):
    # Only accept a manifest matching the newly built and checked reference.
    manifest=json.loads((bundle/'manifest.json').read_text())
    with TemporaryDirectory() as tmp:
        ref=Path(tmp)/'reference'
        routes=build(ref)
        crawl(ref,routes)
        validate(ref,routes)
        (ref/'routes.json').unlink()
        expected=snapshot(ref)
    require(expected==manifest['files'],'Manifest differs from reference')
    blob=(bundle/'review.zip').read_bytes()
    require(digest(blob)==manifest['sha256'],'Archive digest mismatch')
    from io import BytesIO
    with ZipFile(BytesIO(blob)) as z:
        require(z.namelist()==list(expected),'Unexpected archive members')
        require(all(digest(z.read(p))==sha for p,sha in expected.items()),'Changed member')
        target.mkdir()
        for name in expected:
            path=target/name
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(z.read(name))
    require(snapshot(target)==expected,'Restore failed')


def create(output):
    require(not output.resolve().is_relative_to(ROOT),'Choose an output directory outside the checkout')
    output.mkdir()
    with TemporaryDirectory() as tmp:
        site=Path(tmp)/'review'
        routes=build(site)
        crawl(site,routes)
        result=validate(site,routes)
        result.update(review_sha256=package(site,output),production_approved=False,open_gates=GATES)
        restore(output,Path(tmp)/'recovered')
        result['fresh_directory_restore']='passed'
    (output/'acceptance.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--restore-from',type=Path)
    args=parser.parse_args()
    if args.restore_from:
        require(not args.output.resolve().is_relative_to(ROOT),'Restore outside the checkout')
        restore(args.restore_from,args.output)
    else:create(args.output)
