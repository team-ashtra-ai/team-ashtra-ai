"""Shared details for optional correspondence and stationery exports."""
import json
from pathlib import Path

BRAND = json.loads(Path(__file__).with_name('communications_brand.json').read_text())
INBOX = BRAND['email']
PROVIDER = f"{BRAND['name']} · CNPJ {BRAND['cnpj']} · Brasil"
ORIGIN = BRAND['site']
LANGS = ('en', 'pt-BR')


def tr(pair, lang):
    choices = pair.split('|')
    if len(choices) == 1:
        return pair
    if len(choices) != 2 or not all(choices):
        raise ValueError(pair)
    return choices[LANGS.index(lang)]
