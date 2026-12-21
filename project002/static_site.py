"""Final pass over both editions, system pages and the signed-out Campus."""
from hashlib import sha256
import json
import subprocess
from lxml import html
from inventory228 import ROOT, HERE
from gates import publish
from student_release import URL

LAYERS = ('prospectus.css', 'navigation.css')
BUNDLES = ('school.css','navigation.js',
           'requests.js','school.js','prospectus.js','campus/campus.js')
TOOLS = '//*[string-length(@data-task)>0 or @id="reading-progress" or @id="review-filters" or @id="atlas-tools" or @id="questions-filter" or @class="finder"]'

def optimise(out, classes):
    # Preserve the cascade but ship one blocking stylesheet across public routes.
    with (out/'school.css').open('a') as sheet:
        for layer in LAYERS:
            sheet.write('\n'+(out/layer).read_text())
            (out/layer).unlink()
    redirects = out/'_redirects'
    aliases = ''.join(f'/{name} /school.css 301\n' for name in LAYERS)
    redirects.write_text(aliases+redirects.read_text())
    data = dict(root=str(out), bundles=BUNDLES, classes=sorted(classes))
    subprocess.run(['node',str(HERE/'optimise.mjs')], input=json.dumps(data),
                   text=True, check=True)
    versions = {}
    for path in (*BUNDLES, 'campus/campus.css','assets/brand/illustrations/prints.css'):
        source = out/path if path in BUNDLES else ROOT/path
        versions['/'+path] = sha256(source.read_bytes()).hexdigest()[:12]
    return versions

def prepare(doc):
    head = doc.find('head')
    head.find('meta[@name="viewport"]').set('content','width=device-width, initial-scale=1, viewport-fit=cover')
    # Public UI tools are part of the shared site bundle. Do not fetch the
    # historical per-feature files on pages that use them.
    for script in head.xpath('script[@src="/school.js" or @src="/prospectus.js"]'):
        script.drop_tree()
    for node in head.xpath('link[@href="/media/favicon-32.png"]'):
        node.drop_tree()
    if head.xpath('meta[@property="og:locale"]'):
        other = 'en_GB' if doc.get('lang') == 'pt-BR' else 'pt_BR'
        head.append(html.Element('meta',property='og:locale:alternate',content=other))
    if not doc.xpath(TOOLS):
        for script in head.xpath('script[@src="/school.js"]'):
            script.drop_tree()
    # Keep the parser's first fetches focused on the CSS and actual LCP candidate.
    marker = head.find('title')
    for resource in head.xpath('link[@rel="stylesheet"]'):
        if resource.get('href').lstrip('/') in LAYERS:
            resource.drop_tree()
            continue
        marker.addnext(resource)
        marker = resource
    for node in doc.xpath('//*[@id="manual-send"]'):
        node.drop_tree()
    for image in doc.xpath('//img[@class="plate"]'):
        mobile = image.get('src').removesuffix('.webp')+'-m.avif'
        picture = html.Element('picture', {'class':'responsive-plate'})
        image.addprevious(picture)
        picture.append(html.Element('source', type='image/avif', media='(max-width: 42rem)', srcset=mobile))
        picture.append(image)
    for image in doc.xpath('//main//img[@fetchpriority="high" and @srcset]')[:1]:
        preload = {'rel':'preload','as':'image','fetchpriority':'high'}
        if image.getparent().tag == 'picture':
            source = image.getparent().find('source')
            preload.update(type=source.get('type'), href=source.get('srcset'), media=source.get('media'))
        else:
            preload.update(imagesrcset=image.get('srcset'), imagesizes=image.get('sizes'))
        marker.addnext(html.Element('link', preload))
    for node in doc.xpath('//main[@id="main"]'):
        node.set('tabindex','-1')
    for img in doc.xpath('//footer//img'):
        img.set('loading','lazy')
    for script in doc.xpath('//script[@src]'):
        script.set('defer','')
    return html.tostring(doc,encoding='unicode',doctype='<!doctype html>')

def finish(out):
    publish(out,URL)
    pages = {}
    classes = set()
    for page in out.rglob('index.html'):
        doc = html.fromstring(page.read_text())
        for names in doc.xpath('//@class'):
            classes.update(names.split())
        pages[page] = prepare(doc)
    versions = optimise(out,classes)
    # Publish the shared, optimised site bundles from the conventional asset tree.
    asset_bundles={'school.css':'assets/css/site.css','navigation.js':'assets/js/site.js'}
    for source,target in asset_bundles.items():
        destination=out/target
        destination.parent.mkdir(parents=True,exist_ok=True)
        (out/source).replace(destination)
        versions['/'+target]=versions.pop('/'+source)
        for page in pages:
            pages[page]=pages[page].replace(f'"/{source}"',f'"/{target}"')
    for page, source in pages.items():
        for path, version in versions.items():
            source = source.replace(f'"{path}"', f'"{path}?v={version}"')
        page.write_text(source)
    (out/'404.html').write_bytes((out/'404/index.html').read_bytes())
    headers = out/'_headers'
    policy = headers.read_text().replace("object-src 'none'", "object-src 'none'; upgrade-insecure-requests")
    for prefix in (*('/'+p for p in BUNDLES if not p.startswith('campus/')),
                   '/assets/brand/illustrations/frames/*','/assets/icons/*',
                   '/assets/brand/masthead.webp', '/assets/brand/symbols/*'):
        policy += f'\n{prefix}\n  ! Cache-Control\n  Cache-Control: public, max-age=86400, must-revalidate\n'
    headers.write_text(policy)
