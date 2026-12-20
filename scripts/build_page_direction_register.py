"""Index current page composition and evidence for the visual review."""
import csv
import json
import re
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from lxml import html

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'docs/visual-transformation/page-direction-register.csv'
SAMPLED = {
    '/', '/about/', '/english/', '/portuguese/', '/pricing/', '/blog/',
    '/pt-br/pricing/', '/pt-br/blog/', '/pt-br/portuguese/',
}
STORY_ART = json.loads((ROOT / 'project002/story-art-direction.json').read_text())
CATEGORY_ART = json.loads((ROOT / 'project002/category-art-direction.json').read_text())


def text(node):
    return ' '.join(' '.join(node.itertext()).split()) if node is not None else ''


def route_file(route):
    path = route.lstrip('/')
    if not path:
        return ROOT / 'index.html'
    candidate = ROOT / path
    return candidate / 'index.html' if candidate.is_dir() or route.endswith('/') else candidate


def first_text(doc, xpath):
    nodes = doc.xpath(xpath)
    return text(nodes[0]) if nodes else ''


def main():
    routes = [item.text.removeprefix('https://ash-tra.com') for item in
              ET.parse(ROOT / 'sitemap.xml').findall('.//{*}loc')]
    rows = []
    for route in sorted(routes):
        page = route_file(route)
        doc = html.parse(str(page))
        main = doc.xpath('//main')[0]
        hero = main.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," front ") or contains(concat(" ",normalize-space(@class)," ")," hero ")]')
        hero = hero[0] if hero else None
        hero_images = hero.xpath('.//img[@src]') if hero is not None else []
        hero_image = hero_images[0] if hero_images else None
        front_ctas = hero.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," invitation ")]') if hero is not None else []
        finish = main.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," finish ")]')
        finish = finish[0] if finish else None
        final_action = finish.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," destination ")]') if finish is not None else []
        if not final_action:
            final_action = main.xpath('.//*[contains(concat(" ",normalize-space(@class)," ")," destination ")]')
        if not final_action:
            final_action = main.xpath('.//a[contains(concat(" ",normalize-space(@class)," ")," button ")]')
        credits = doc.xpath('//footer//details[contains(concat(" ",normalize-space(@class)," ")," credits ")]/p')
        source_links = sorted({a.get('href') for p in credits for a in p.xpath('.//a[@href]')
                               if 'wikimedia.org/wiki/File:' in a.get('href', '')})
        h2 = [text(el) for el in main.xpath('.//h2') if text(el)]
        paragraph = doc.xpath('//meta[@name="description"]/@content')
        logo = doc.xpath('//header//img[contains(@src,"logo")]/@src')
        root = doc.getroot()
        classes = [v for v in main.get('class', '').split() if v != 'wrap']
        story_route = route.removeprefix('/pt-br')
        story = STORY_ART.get(story_route)
        category_slug = story_route.removeprefix('/blog/category/').strip('/') if story_route.startswith('/blog/category/') else ''
        category = CATEGORY_ART.get(category_slug)
        art_direction = ''
        if story:
            image = story['photo'] or 'text-led'
            art_direction = f"{story['number']:02d}/50 · {story['treatment']} · {image} · {story['reason']}"
        elif category:
            image = category['photo'] or 'text-led'
            art_direction = f"Topic · {category['treatment']} · {image} · {category['reason']}"
        sections = main.xpath('.//section')
        class_summary = sorted({v for section in sections for v in section.get('class', '').split() if v})
        srcset = hero_image.get('srcset', '') if hero_image is not None else ''
        mobile = next((item.split()[0] for item in srcset.split(',') if re.search(r'\s(?:480|720)w$', item.strip())), '')
        rows.append({
            'route': route,
            'language': root.get('lang', ''),
            'brand': root.get('data-school', ''),
            'brief_label_title': first_text(doc, '//title'),
            'brief_label_h1': first_text(doc, '//main//h1'),
            'search_description': paragraph[0] if paragraph else '',
            'composition_classes': ' | '.join(classes),
            'hero_composition': ' | '.join(hero.get('class', '').split()) if hero is not None else '',
            'hero_art_direction': art_direction,
            'section_classes': ' | '.join(class_summary),
            'hero_image': hero_image.get('src', '') if hero_image is not None else '',
            'hero_mobile_crop': mobile,
            'hero_ctas': ' | '.join(text(node) for node in front_ctas),
            'section_heading_sequence': ' | '.join(h2),
            'final_action': text(final_action[0]) if final_action else '',
            'photo_source_records': ' | '.join(source_links),
            'section_count': len(sections),
            'content_section_count': len(main.xpath('.//*[@data-content-id]')),
            'logo_asset': logo[0] if logo else '',
            'visual_evidence': ('Story and topic family samples captured and reviewed at desktop/mobile; individual route critique pending'
                                if story or category else 'Sample route captured and reviewed at desktop/mobile'
                                if route in SAMPLED else 'Pending route-specific screenshot and critique'),
            'completion': ('Story art direction implemented; individual route critique pending'
                           if story else 'Topic cover direction implemented; individual route critique pending'
                           if category else 'Partial: structure indexed; page-specific creative review required'),
        })
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open('w', newline='', encoding='utf-8') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    print(f'Indexed {len(rows)} public routes at {OUTPUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
