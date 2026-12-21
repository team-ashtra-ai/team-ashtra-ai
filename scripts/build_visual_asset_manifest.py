"""Build a local inventory of image files and public-page references."""
import csv
import re
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from lxml import html
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'docs/visual-transformation/asset-manifest.csv'
EXTENSIONS = {'.svg', '.webp', '.avif', '.jpg', '.jpeg', '.png', '.gif'}
CREDIT_LABELS = {
    'lencois': 'Lençóis Maranhenses',
    'mantiqueira': 'Serra da Mantiqueira',
    'moher': 'Cliffs of Moher',
    'brasilia': 'Catedral Metropolitana de Brasília',
    'gabinete': 'Real Gabinete Português de Leitura, Rio de Janeiro',
    'lake': 'Glendalough, Wicklow',
    'longroom': 'Long Room, Trinity College Dublin',
    'paraty': 'Paraty, Rio de Janeiro',
    'ashlyn-about': 'Ashlyn · Founder portrait',
    'ashlyn-teaching': 'Ashlyn · Teaching portrait',
}


CROPS = {
    'mantiqueira':'Keep the ridge across the centre. Use the sky above the skyline for breathing room.',
    'lake':'Centred valley, retain the lake between slopes. Use beside the text or under the lower scrim.',
    'moher':'Atlantic cover at 43% 36% to hold the cliff edge. Centre the standalone inset.',
    'paraty':'Street cover at 45% 42% to retain flags and architecture. Centre shorter insets.',
    'lencois':'Keep the central curve between dune and water. Protect lower copy with the cover scrim.',
    'gabinete':'Centre the facade and arched windows. Use beside copy or under a story scrim.',
    'brasilia':'Keep the cathedral spires on the central axis. Preserve negative space near the roof.',
    'longroom':'Keep the aisle centred and the vaulted perspective visible in horizontal and vertical crops.',
    'ashlyn-about':'Preserve Ashlyn’s face in the upper third of the 4:5 crop; keep the full portrait shape at mobile widths.',
    'ashlyn-teaching':'Keep Ashlyn and the teaching desk in the 4:5 crop; no student is present.',
}


def local_path(value):
    if not value or value.startswith(('data:', 'http:', 'https:', '//')):
        return None
    path = urlsplit(value.strip()).path.lstrip('/')
    candidate = (ROOT / path).resolve()
    return candidate if candidate.is_relative_to(ROOT) and candidate.is_file() else None


def dimensions(path):
    try:
        with Image.open(path) as image:
            return f'{image.width}x{image.height}', image.format or ''
    except Exception:
        if path.suffix.lower() == '.svg':
            root = ET.parse(path).getroot()
            width, height = root.get('width', ''), root.get('height', '')
            if not width or not height:
                view = root.get('viewBox', '').replace(',', ' ').split()
                if len(view) == 4:
                    width, height = view[2:]
            return f'{width}x{height}' if width and height else '', 'SVG'
        return '', ''


def main():
    public_routes = {urlsplit(item.text).path for item in ET.parse(ROOT / 'sitemap.xml').findall('.//{*}loc')}
    founder_originals = (ROOT / 'assets' / 'profile-pictures').resolve()
    files = {p.resolve() for top in ('assets', 'media') for p in (ROOT / top).rglob('*')
             if p.is_file() and p.suffix.lower() in EXTENSIONS
             and not p.resolve().is_relative_to(founder_originals)}
    uses = {path: {'routes': set(), 'alts': set(), 'credits': {}} for path in files}
    script_asset_cache = {}
    copyright_doc = html.parse(str(ROOT / 'legal/copyright/index.html'))
    site_credits = {}
    for paragraph in copyright_doc.xpath('//section[contains(@class,"copy-photo-credits")]//p'):
        links = paragraph.xpath('.//a[@href]')
        if len(links) >= 2:
            label = ' '.join(links[0].itertext()).strip()
            site_credits[label] = {
                'text': ' '.join(' '.join(paragraph.itertext()).split()),
                'source': links[0].get('href'),
                'license': links[1].get('href'),
            }
    # The three dock icons are CSS masks rather than images injected by JS.
    masks = re.findall(r'--icon:url\("([^"]+)"\)', (ROOT/'project002/guide.css').read_text())
    for src in masks:
        use = uses[local_path(src)]
        use['routes'].update(public_routes)
        use['alts'].add('[decorative mask on a labelled control]')
    for page in ROOT.rglob('*.html'):
        if any(part in {'.git', 'node_modules'} for part in page.parts):
            continue
        try:
            doc = html.parse(str(page))
        except (OSError, ValueError):
            continue
        route = '/' + str(page.relative_to(ROOT).as_posix())
        if page.name == 'index.html':
            route = '/' + str(page.parent.relative_to(ROOT).as_posix()).strip('/') + '/'
            if route in ('//', '/./'):
                route = '/'
        if route not in public_routes:
            continue
        credits = site_credits
        for element in doc.xpath('//img[@src]'):
            path = local_path(element.get('src'))
            if path in uses:
                uses[path]['routes'].add(route)
                uses[path]['alts'].add(element.get('alt', '[missing alt]'))
                stem = path.stem[:-2] if path.stem.endswith('-m') else path.stem
                label = CREDIT_LABELS.get(stem)
                if label in credits:
                    uses[path]['credits'][label] = credits[label]
        for element in doc.xpath('//source[@srcset]|//img[@srcset]'):
            for item in element.get('srcset', '').split(','):
                path = local_path(item.strip().split(' ')[0])
                if path in uses:
                    uses[path]['routes'].add(route)
                    alt = element.getparent().xpath('string(./img/@alt)') if element.tag.lower() == 'source' else element.get('alt', '')
                    uses[path]['alts'].add(alt or '[responsive source]')
                    stem = path.stem[:-2] if path.stem.endswith('-m') else path.stem
                    label = CREDIT_LABELS.get(stem)
                    if label in credits:
                        uses[path]['credits'][label] = credits[label]
        for script in doc.xpath('//script[@src]'):
            script_path = local_path(script.get('src'))
            if script_path is None or script_path.suffix.lower() != '.js':
                continue
            if script_path not in script_asset_cache:
                source = script_path.read_text(encoding='utf-8', errors='replace')
                script_asset_cache[script_path] = {
                    local_path(value) for value in re.findall(r"['\"`](/(?:assets|media)/[^'\"`\s<>]+)", source)
                }
            for path in script_asset_cache[script_path] & uses.keys():
                uses[path]['routes'].add(route)
                uses[path]['alts'].add('[loaded by shared JavaScript]')
    rows = []
    for path in sorted(files):
        size, fmt = dimensions(path)
        use = uses[path]
        stem = path.stem[:-2] if path.stem.endswith('-m') else path.stem
        has_mobile = path.with_name(stem + '-m' + path.suffix).is_file()
        variant = 'mobile' if path.stem.endswith('-m') else 'wide' if has_mobile else 'single'
        relative = path.relative_to(ROOT)
        purpose = ('Founder portrait' if stem.startswith('ashlyn-') else
                   'Brand mark or icon' if relative.parts[:2] in {('assets', 'brand'), ('assets', 'icons')} else
                   'Local site media')
        credit = use['credits'].get(CREDIT_LABELS.get(stem), {})
        if relative.parts[:4] == ('assets', 'brand', 'illustrations', 'frames'):
            purpose = 'Responsive editorial illustration'
            rights_record = 'Derived from ASH-TRA generated print sheets by project002/web_images.mjs. No student imagery.'
        elif relative.parts[:4] == ('assets', 'brand', 'illustrations', 'prints'):
            purpose = 'Editorial print sheet'
            rights_record = 'Created with OpenAI image generation for ASH-TRA. Illustrative scenes only. No student imagery.'
        elif use['routes'] and relative.parts[:2] == ('assets', 'icons') and path.name not in {'whatsapp.svg', 'edbot.svg'}:
            rights_record = 'Lucide-derived icon with its local ISC/MIT license record at /assets/icons/LICENSE.txt.'
        elif use['routes'] and credit:
            rights_record = 'Public page includes linked attribution, source and Creative Commons license; image mapping is confirmed by the matching credit label.'
        elif use['routes'] and stem.startswith('ashlyn-'):
            rights_record = 'Founder-supplied image; founder approved website use on 2026-12-21. Published as responsive WebP with an AVIF mobile derivative.'
        elif use['routes']:
            rights_record = 'Existing brand asset. Ownership evidence remains to be confirmed before reuse.'
        else:
            rights_record = 'Not referenced by the public sitemap; do not reuse without provenance review.'
        rows.append({
            'path': '/' + path.relative_to(ROOT).as_posix(),
            'purpose': purpose,
            'format': fmt or path.suffix.lstrip('.').upper(),
            'dimensions': size,
            'variant_group': str(relative.parent / stem),
            'variant': variant,
            'bytes': path.stat().st_size,
            'public_reference_count': len(use['routes']),
            'public_routes': ' | '.join(sorted(use['routes'])),
            'alt_texts': ' | '.join(sorted(use['alts'])),
            'credit_subject': CREDIT_LABELS.get(stem, ''),
            'attribution': credit.get('text', ''),
            'source_url': credit.get('source', ''),
            'license_url': credit.get('license', ''),
            'rights_record': rights_record,
            'focal_point_and_crop': 'Not applicable to a vector UI icon' if relative.parts[:2] == ('assets', 'icons') else
                'Six square scenes, three columns by two rows. Select by name in project002/illustrations.json.' if purpose == 'Editorial print sheet' else
                CROPS.get(stem, 'Keep entire logo in frame' if use['routes'] else 'Unused in public layout'),
        })
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open('w', newline='', encoding='utf-8') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    print(f'Inventoried {len(rows)} image files at {OUTPUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
