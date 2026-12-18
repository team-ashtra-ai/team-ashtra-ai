"""Original, approved reviews of Ashlyn's English lessons. See docs/PHASE-A.md."""
import json
import re
from html import escape
from pathlib import Path

LANGUAGES = {
    'zh-Hans': 'Chinese|Chinês', 'en': 'English|Inglês', 'fr': 'French|Francês',
    'de': 'German|Alemão', 'it': 'Italian|Italiano', 'ja': 'Japanese|Japonês',
    'pt': 'Portuguese|Português', 'es': 'Spanish|Espanhol',
}
# Each selection is a complete review. No translation or truncation of quotes.
FEATURED = {
    '': {'en': 'ash-195', 'pt-BR': 'ash-030'},
    'english/': {'en': 'ash-118', 'pt-BR': 'ash-187'},
    'english/about-ashlyn/': {'en': 'ash-206', 'pt-BR': 'ash-294'},
}


def load_reviews():
    source = Path(__file__).with_name('english-reviews.json')
    seen, ids, reviews = set(), set(), {}
    for row in json.loads(source.read_text(encoding='utf-8')):
        key = row['id']
        if (set(row) != {'id', 'name', 'language', 'rating', 'text'}
                or not re.fullmatch(r'ash-\d{3}', key) or key in ids
                or row['language'] not in LANGUAGES
                or type(row['rating']) is not int or not 1 <= row['rating'] <= 5
                or not row['name'].strip() or not row['text'].strip()):
            raise ValueError(f'Invalid English review record {key}')
        ids.add(key)
        # Repeated lessons by the same person are common. Collapse exact repeats only.
        identity = (row['name'], row['language'], row['rating'], row['text'])
        if identity not in seen:
            reviews[key] = row
            seen.add(identity)
    return reviews


REVIEWS = load_reviews()


def quote(row, T):
    rating = row['rating']
    stars = '★' * rating
    label = T(f'{rating} out of 5 stars|{rating} de 5 estrelas')
    return f'''<figure class="student-review" data-review="{row['id']}" tabindex="-1">
<blockquote lang="{row['language']}" dir="auto">{escape(row['text'])}</blockquote>
<figcaption><bdi>{escape(row['name'])}</bdi><span role="img" aria-label="{label}">{stars}</span></figcaption>
</figure>'''


def featured(path, lang, T, link):
    heading = T('What students say about English lessons with Ashlyn|O que os alunos dizem sobre as aulas de inglês com a Ashlyn')
    entry = quote(REVIEWS[FEATURED[path][lang]], T)
    more = link('english/reviews/', 'Read all English lesson reviews|Ver todas as avaliações das aulas de inglês')
    return f'<section id="student-reviews"><h2>{heading}</h2>{entry}{more}</section>'


def collection(T):
    options = ''.join(f'<option value="{code}">{T(label)}</option>' for code, label in LANGUAGES.items())
    entries = ''.join(quote(row, T) for row in REVIEWS.values())
    return f'''<div id="review-filters" role="search" aria-label="{T('Student reviews|Avaliações de alunos')}" hidden>
<label>{T('Search by name or keyword|Buscar por nome ou palavra-chave')}
<input type="search" autocomplete="off" aria-controls="review-list"></label>
<label>{T('Review language|Idioma da avaliação')}<select aria-controls="review-list">
<option value="">{T('All languages|Todos os idiomas')}</option>{options}</select></label>
<button type="button">{T('Clear filters|Limpar filtros')}</button>
<output aria-live="polite" aria-atomic="true"></output></div>
<div id="review-list">{entries}</div>
<button id="more-reviews" type="button" aria-controls="review-list" hidden>{T('Show more reviews|Ver mais avaliações')}</button>'''
