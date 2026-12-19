"""Original, approved reviews of Ashlyn's English lessons. See docs/PHASE-A.md."""
import json
import re
from html import escape
from pathlib import Path
from presentation import icon

LANGUAGES = {
    'zh-Hans': 'Chinese|Chinês', 'en': 'English|Inglês', 'fr': 'French|Francês',
    'de': 'German|Alemão', 'it': 'Italian|Italiano', 'ja': 'Japanese|Japonês',
    'pt': 'Portuguese|Português', 'es': 'Spanish|Espanhol',
}
TOPICS={
    'ielts':('IELTS',r'\bielts\b|アイエルツ'),
    'interviews':('Interviews|Entrevistas',r'interview|entrevista|面接'),
    'writing':('Writing|Escrita',r'writ(ing|ten|e)|essay|redação'),
    'speaking':('Speaking|Conversação',r'speak|convers|pronuncia|diálogo|聊天'),
    'feedback':('Feedback|Correções',r'feedback|correct|correç|corri[g]|corriger|correzioni')
}
# Each selection is a complete review. No translation or truncation of quotes.
FEATURED = {
    '': {'en': 'ash-195', 'pt-BR': 'ash-030'},
    'english/': {'en': 'ash-118', 'pt-BR': 'ash-187'},
    'about/': {'en':'ash-208','pt-BR':'ash-201'},
    'english/ielts/': {'en':'ash-177','pt-BR':'ash-177'},
    'english/ielts-speaking/': {'en':'ash-251','pt-BR':'ash-251'},
    'english/ielts-writing/': {'en':'ash-263','pt-BR':'ash-263'},
    'english/academic-writing/': {'en':'ash-171','pt-BR':'ash-171'},
    'english/interview-preparation/': {'en':'ash-143','pt-BR':'ash-031'},
    'english/advanced-communication/': {'en':'ash-217','pt-BR':'ash-217'},
    'english/contact/': {'en':'ash-172','pt-BR':'ash-028'},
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
    topics=' '.join(key for key,(_,pattern) in TOPICS.items() if re.search(pattern,row['text'],re.I))
    rating = row['rating']
    stars = '★' * rating
    label = T(f'{rating} out of 5 stars|{rating} de 5 estrelas')
    return f'''<figure class="student-review" data-topics="{topics}" data-review="{row['id']}" tabindex="-1">
<blockquote lang="{row['language']}" dir="auto">{escape(row['text'])}</blockquote>
<figcaption><bdi>{escape(row['name'])}</bdi><span role="img" aria-label="{label}">{stars}</span></figcaption>
</figure>'''


def featured(path, lang, T, link):
    heading = T('What students say about English lessons with Ashlyn|O que os alunos dizem sobre as aulas de inglês com a Ashlyn')
    entry = quote(REVIEWS[FEATURED[path][lang]], T)
    more = link('english/reviews/', 'Read all English lesson reviews|Ver todas as avaliações das aulas de inglês')
    return f'<section id="student-reviews" class="testimonial"><h2>{heading}</h2><span class="quotation" aria-hidden="true">“</span>{entry}{more}</section>'


def collection(T):
    options = ''.join(f'<option value="{code}">{T(label)}</option>' for code, label in LANGUAGES.items())
    subjects=''.join(f'<option value="{key}">{T(label)}</option>' for key,(label,_) in TOPICS.items())
    entries = ''.join(quote(row, T) for row in REVIEWS.values())
    return f'''<div class="review-browser"><div class="review-filters" id="review-filters" role="search" aria-label="{T('Student reviews|Avaliações de alunos')}" hidden>
<label>{T('Search by name or keyword|Buscar por nome ou palavra-chave')}
<span class="search-field">{icon("Search",18)}<input type="search" autocomplete="off" aria-controls="review-list"></span></label>
<label>{T('Review language|Idioma da avaliação')}<select id="review-language" aria-controls="review-list">
<option value="">{T('All languages|Todos os idiomas')}</option>{options}</select></label>
<label>{T('Topic|Tema')}<select id="review-topic" aria-controls="review-list">
<option value="">{T('All topics|Todos os temas')}</option>{subjects}</select></label>
<button type="button" id="clear-reviews">{T('Clear filters|Limpar filtros')}</button>
<output id="review-count" aria-live="polite" aria-atomic="true"></output></div>
<div id="review-list">{entries}</div>
<button id="more-reviews" type="button" aria-controls="review-list" hidden>{T('Show more reviews|Ver mais avaliações')}</button></div>'''
