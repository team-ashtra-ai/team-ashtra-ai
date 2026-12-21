"""Bind the maintained brand sources to the two static editions."""
from html import escape
from lxml import html
from pathlib import Path
import json
from communications_layout import BRAND

BASE=Path(__file__).resolve().parents[1]/'assets/brand'
FILMS=json.loads((BASE/'films/credits.json').read_text())
def apply_identity(doc,i,pt):
    key=doc.get('data-school')
    b=BRAND['schools'][key]
    lang='pt-BR' if pt else 'en'
    slug=key+('-pt' if pt else '')
    head=doc.find('head')
    # Shared ASH-TRA branding uses the parent manifest and favicon in both editions.
    manifest='/site.webmanifest'
    for old in head.xpath('link[@rel="icon"]|link[@rel="apple-touch-icon"]|link[@rel="manifest"]'):
        old.drop_tree()
    for tag,attrs in [
        ('link',dict(rel='manifest',href=manifest)),
        ('link',dict(rel='apple-touch-icon',href='/assets/brand/apple-touch-icon.png')),
        ('link',dict(rel='icon',type='image/svg+xml',href='/assets/brand/symbols/parent-tab.svg')),
        ('link',dict(rel='icon',type='image/png',sizes='32x32',href='/assets/brand/favicon-32.png')),
        ('meta',dict(name='theme-color',content=BRAND['schools']['parent']['night'])),
        ('meta',dict(name='application-name',content=b['name'][lang])),
        ('meta',dict(property='og:image:width',content='1200')),
        ('meta',dict(property='og:image:height',content='630')),
        ('meta',dict(property='og:image:alt',content=b['name'][lang]+' · '+b['description'][lang])),
        ('meta',dict(name='twitter:image:alt',content=b['name'][lang]+' · '+b['description'][lang]))]:
        head.append(html.Element(tag,attrs))
    # The shared site header always uses the parent ASH-TRA masthead mark.
    if i==218:
        dest='/assets/brand/studio/'+('?lang=pt' if pt else '')
        label='Acervo de marcas e créditos' if pt else 'Brand library and credits'
        doc.xpath('//main')[0].append(html.fromstring(f'<p class="brand-resources"><a href="{dest}">{label}</a></p>'))
    if i not in (1,62,84):return
    f=FILMS[key]
    alt=escape(f['alt'][pt])
    lang_title=['',' lang="en"',' lang="pt-BR"'][[1,62,84].index(i)]
    credit=('Trecho sem áudio, com corte e compressão' if pt else 'Silent excerpt, cropped and compressed')
    if key=='parent':credit+=', '+('rotação de 180°' if pt else 'rotated 180°')
    label='Vídeo sem áudio' if pt else 'Silent film'
    node=html.fromstring(f'''<section class="place-film" aria-labelledby="place-title">
      <div class="place-caption"><p class="rubric">{escape(f["place"][pt])}</p>
      <h2 id="place-title"{lang_title}>{escape(f["title"][pt])}</h2>
      <p>{escape(f["text"][pt])}</p></div>
      <figure><video controls="" playsinline="" muted="" loading="lazy" preload="none" width="{608 if key=='portuguese' else 1088}" height="{912 if key=='portuguese' else 544}" aria-label="{label} · {alt}" poster="/assets/brand/films/{key}.webp"><source src="/assets/brand/films/{key}.webm" type="video/webm"><source src="/assets/brand/films/{key}.mp4" type="video/mp4">{alt}</video>
      <figcaption><a href="{f['source']}">{escape(f['credit'])}</a> · <a href="{f['rights']}">{escape(f['licence'])}</a> · {credit}</figcaption></figure>
    </section>''')
    doc.xpath('//main/div[@class="finish"]')[0].addprevious(node)
