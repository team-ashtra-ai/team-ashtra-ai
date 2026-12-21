"""Project 002 public facts. Prices are integer USD, durations are teaching hours."""
from dataclasses import dataclass

import json
from pathlib import Path

PRICING = json.loads((Path(__file__).resolve().parents[1] / 'assets/data/pricing.json').read_text())
RATE = PRICING['hourlyRate']
if PRICING['currency'] != 'USD' or PRICING['lessonMinutes'] != 60 or type(RATE) is not int or RATE <= 0:
    raise ValueError('Expected a positive whole USD rate per teaching hour')
WEEK = 15
CORE = 40
MIN_WEEKS, MAX_WEEKS = 12, 50
DOCUMENTS = 250  # Illustrative, separately confirmed for the Portuguese document route.
BRAND = json.loads(Path(__file__).with_name('communications_brand.json').read_text())
INBOX = BRAND['email']
PROVIDER = f"{BRAND['name']} · CNPJ {BRAND['cnpj']} · Londrina, Paraná, Brasil"
ORIGIN = BRAND['site']
LANGS = ('en', 'pt-BR')
SCHOOLS = {'english': 'english_with_ashlyn', 'portuguese': 'ashtra_portuguese'}
SERVICES = ('ielts-speaking', 'ielts-writing', 'academic-writing', 'university-applications',
            'interview-preparation', 'advanced-communication')
INTENTS = ('contact', 'consultation', 'application', 'quote', 'lesson', 'interest', 'support')
PROGRAMMES = ('study', 'combined', 'help')
WINDOW = '07:00–17:00'
ZONE = 'America/Sao_Paulo'


def estimate(school, units):
    if school not in SCHOOLS or type(units) is not int:
        raise ValueError('Unknown school or quantity')
    pt = school == 'portuguese'
    if not ((MIN_WEEKS <= units <= MAX_WEEKS) if pt else 1 <= units <= 100):
        raise ValueError('Outside calculator range')
    hours = units * (WEEK if pt else 1)
    return dict(hours=hours, tuition=hours*RATE,
                with_documents=hours*RATE+DOCUMENTS if pt else None, currency='USD')


def tr(pair, lang):
    choices = pair.split('|')
    if len(choices) == 1:
        return pair
    if len(choices) != 2 or not all(choices):
        raise ValueError(pair)
    return choices[LANGS.index(lang)]


@dataclass(frozen=True)
class Page:
    path: str
    school: str
    title: str
    intro: str
    sections: tuple
    links: tuple
    audience: str
    kind: str = 'page'


PAGES = {}


def page(path, school, title, intro, *sections, links=(), audience='', kind='page'):
    if path in PAGES:
        raise ValueError(path)
    PAGES[path] = Page(path, school, title, intro, sections, links,
                       audience or {'parent':'Learners comparing schools', 'english':'Adults using English',
                                    'portuguese':'International Portuguese learners'}[school], kind)
