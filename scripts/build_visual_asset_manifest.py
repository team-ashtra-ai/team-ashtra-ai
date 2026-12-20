"""Build a local inventory of image files and public-page references."""
import csv
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from lxml import html
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'docs/visual-transformation/asset-manifest.csv'
EXTENSIONS = {'.svg', '.webp', '.jpg', '.jpeg', '.png', '.gif'}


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
    files = {p.resolve() for top in ('assets', 'media') for p in (ROOT / top).rglob('*')
             if p.is_file() and p.suffix.lower() in EXTENSIONS}
    uses = {path: {'routes': set(), 'alts': set()} for path in files}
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
            if route == '//':
                route = '/'
        if route not in public_routes:
            continue
        for element in doc.xpath('//img[@src]'):
            path = local_path(element.get('src'))
            if path in uses:
                uses[path]['routes'].add(route)
                uses[path]['alts'].add(element.get('alt', '[missing alt]'))
        for element in doc.xpath('//source[@srcset]|//img[@srcset]'):
            for item in element.get('srcset', '').split(','):
                path = local_path(item.strip().split(' ')[0])
                if path in uses:
                    uses[path]['routes'].add(route)
                    alt = element.getparent().xpath('string(./img/@alt)') if element.tag.lower() == 'source' else element.get('alt', '')
                    uses[path]['alts'].add(alt or '[responsive source]')
    rows = []
    for path in sorted(files):
        size, fmt = dimensions(path)
        use = uses[path]
        stem = path.stem[:-2] if path.stem.endswith('-m') else path.stem
        has_mobile = path.with_name(stem + '-m' + path.suffix).is_file()
        variant = 'mobile' if path.stem.endswith('-m') else 'wide' if has_mobile else 'single'
        relative = path.relative_to(ROOT)
        purpose = 'Brand mark or icon' if relative.parts[:2] == ('assets', 'brand') else 'Local site media'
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
            'rights_record': 'Source, permission and attribution require reconciliation; see docs/phase-a/media.md',
            'focal_point_and_crop': 'Not yet recorded',
        })
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open('w', newline='', encoding='utf-8') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f'Inventoried {len(rows)} image files at {OUTPUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
