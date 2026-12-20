"""English-first content. Each translation is optional and independently versioned."""
from pathlib import Path
from html import escape
import hashlib
import json
import re
from inventory228 import SPEC, path

HERE = Path(__file__).parent
SOURCE = json.loads((HERE / 'english.json').read_text())
TARGET = HERE / 'translations' / 'pt-BR.json'
TRANSLATED = json.loads(TARGET.read_text()) if TARGET.exists() else {}

def revision(entry):
    payload = json.dumps(entry, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(payload.encode()).hexdigest()

def pending():
    for key, entry in SOURCE.items():
        if not re.fullmatch(r'[a-z][a-z0-9.-]+', key) or entry['brief'] not in SPEC:
            raise ValueError(key)
        if TRANSLATED.get(key, {}).get('sourceHash') != revision(entry):
            yield dict(id=key, route=SPEC[entry['brief']]['requested'].replace('{teacher-slug}','ashlyn-merrigan'), sourceHash=revision(entry),
                       content={k:v for k,v in entry.items() if k in ('heading','paragraphs','checks')})

def render(number, pt):
    sections = []
    for key, source in SOURCE.items():
        if key.startswith('page.') or number != source['brief']:
            continue
        entry = source
        if pt:
            version = TRANSLATED.get(key)
            if not version:
                continue
            entry = version['content']
            if entry['checks'].keys() != source['checks'].keys() or len(entry['paragraphs']) != len(source['paragraphs']):
                raise ValueError(key)
        body = ''.join(f'<p>{escape(p)}</p>' for p in entry['paragraphs'])
        for question, answer in entry['checks'].values():
            body += f'<details><summary>{escape(question)}</summary><p>{escape(answer)}</p></details>'
        sections.append(f'<section class="lab" data-content-id="{escape(key)}"><h2>{escape(entry["heading"])}</h2>{body}</section>')
    return ''.join(sections)

if __name__ == '__main__':
    print(json.dumps(list(pending()), ensure_ascii=False, indent=2))
