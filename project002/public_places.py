"""Keep city and state names out of the rendered public page copy."""
import json
import re
from pathlib import Path
from lxml import html

WORDS = re.compile(r'\b(?:Londrina|Paran[aá]|Dublin|Wicklow)\b', re.I)
SKIP_JSON_KEYS = {'@id', 'url', 'sameAs', 'image', 'contentUrl', 'logo'}
SKIP_ATTRIBUTES = {'href', 'src', 'srcset', 'action', 'id', 'class', 'rel', 'type'}


def replace_words(value, pt):
    if not value or not WORDS.search(value):
        return value
    substitutions = {
        'Londrina': 'Brasil' if pt else 'Brazil',
        'Paraná': 'Brasil' if pt else 'Brazil',
        'Dublin': 'Irlanda' if pt else 'Ireland',
        'Wicklow': 'Irlanda' if pt else 'Ireland',
    }
    pattern = re.compile(r'\b(Londrina|Paran[aá]|Dublin|Wicklow)\b', re.I)
    return pattern.sub(lambda match: substitutions[match.group(0).capitalize()], value)


def clean_schema(value, pt, key=''):
    if isinstance(value, dict):
        return {name: (item if name in SKIP_JSON_KEYS else clean_schema(item, pt, name))
                for name, item in value.items()}
    if isinstance(value, list):
        return [clean_schema(item, pt, key) for item in value]
    if isinstance(value, str):
        return value if key in SKIP_JSON_KEYS or value.startswith(('http://', 'https://')) else replace_words(value, pt)
    return value


def scrub(out):
    """Apply a final copy pass to generated HTML, leaving published URLs intact."""
    out = Path(out)
    changed = 0
    for path in out.rglob('*.html'):
        if {'project002', 'partials', 'docs'} & set(path.relative_to(out).parts):
            continue
        source = path.read_text()
        if not WORDS.search(source):
            continue
        doc = html.fromstring(source)
        pt = doc.get('lang') == 'pt-BR'
        edited = False
        for node in doc.iter():
            if node.tag in ('script', 'style'):
                if node.tag == 'script' and node.get('type') == 'application/ld+json':
                    try:
                        original = json.loads(node.text or '{}')
                        revised = clean_schema(original, pt)
                        if revised != original:
                            node.text = json.dumps(revised, ensure_ascii=False, separators=(',', ':'))
                            edited = True
                    except json.JSONDecodeError:
                        pass
                continue
            if node.text:
                value = replace_words(node.text, pt)
                if value != node.text:
                    node.text = value
                    edited = True
            if node.tail:
                value = replace_words(node.tail, pt)
                if value != node.tail:
                    node.tail = value
                    edited = True
            for name, value in list(node.attrib.items()):
                if name in SKIP_ATTRIBUTES or 'url' in name.casefold():
                    continue
                revised = replace_words(value, pt)
                if revised != value:
                    node.set(name, revised)
                    edited = True
        if edited:
            path.write_text(html.tostring(doc, encoding='unicode', doctype='<!doctype html>'))
            changed += 1
    return changed
