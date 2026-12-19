"""Portable design reference for the website and four related channels. No provider code."""
import argparse
import re
from base64 import b64encode
from html import escape
from pathlib import Path
from tempfile import TemporaryDirectory
from build import build, ROOT, NAMES, PAGES, NOTES, EXERCISES
from catalog import LANGS, tr
from presentation import icon, lesson_example
from offline import embedded_styles


def palette(css):
    colors=dict(re.findall(r'--([a-z-]+):(#\w{6})',css.split('[data-school=english]')[0]))
    return {k:colors[k] for k in ('ink','pine','sea','accent','paper','foil')}


def email(brand,title,body,ink,lang):
    # Inline styles and system alternatives are deliberate in the email renderer.
    return f'''<table class="letter" lang="{lang}" role="presentation" width="100%" style="max-width:600px;margin:auto;border-collapse:collapse;background:white;text-align:left">
<tr><td style="background:{ink};color:white;text-align:left;padding:20px 28px;font:bold 17px Arial,sans-serif">{escape(brand)}</td></tr>
<tr><td style="padding:26px 28px;text-align:left;color:{ink};font:16px/1.6 Arial,sans-serif">
<h3 style="font:bold 26px/1.16 Georgia,serif;color:{ink};margin:0 0 14px">{escape(title)}</h3>
<p style="margin:0">{escape(body)}</p></td></tr></table>'''


def study(brand,title,body,lang):
    heading='Notes for your next lesson' if lang=='en' else 'Anotações para a próxima aula'
    return f'''<article class="worksheet" lang="{lang}"><strong>{escape(brand)}</strong>
    <h3>{escape(title)}</h3><p>{escape(body)}</p><h4>{heading}</h4><div class="rules"></div></article>'''


def social(brand,title,logo):
    return f'''<div class="social"><div>{logo}<strong>{escape(brand)}</strong></div><h3>{escape(title)}</h3>
    <span>ash-tra.com</span></div>'''


def learning(school,T):
    if school=='english':return lesson_example('interview-preparation',T)
    if school=='parent':
        heading,copy=PAGES['values/'].sections[0]
        return '<section class="example"><h3>'+T(heading)+'</h3><p>'+T(copy)+'</p></section>'
    slug='ask-for-help-solve-problems-portuguese'
    _,phrase,task,example,note=EXERCISES[slug]
    return ('<section class="example"><h3 lang="pt-BR">'+escape(phrase)+'</h3><p>'+T(NOTES[slug][-1]+'|'+task)+'</p>'
            '<details><summary>'+T('Compare an example|Compare com um exemplo')+'</summary><blockquote lang="pt-BR">'+escape(example)+
            '</blockquote><p>'+T(NOTES[slug][-2]+'|'+note)+'</p></details></section>')


STYLE="""
main{padding-block:45px}
h1{font-size:clamp(2.9rem,6vw,5rem)}
.brand-nav{display:flex;flex-wrap:wrap;gap:10px 28px;margin-block:24px}
.palette{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;margin-block:24px}
.palette span{display:block;min-height:80px;border:1px solid var(--line)}
.palette b{display:block;margin-top:8px;font-size:.92rem}
.spec{padding-block:40px;border-top:1px solid var(--line)}
.spec>h2{margin-bottom:20px}
.spec h4{font-size:.85rem;letter-spacing:.05em;margin:1.5em 0 .8em}
.samples{display:grid;grid-template-columns:1fr 1fr;gap:1.4rem 2.2rem}
.samples>div{min-width:0;container-type:inline-size}
.samples h4 .icon{margin-right:7px}
.social{background:var(--ink);aspect-ratio:1200/630;display:flex;flex-direction:column;justify-content:space-between;color:white;padding:6cqw}
.social img{height:8cqw;width:auto}
.social>div{display:flex;align-items:center;gap:2cqw;font-size:3cqw}
.social h3{font-size:6.4cqw;color:white;max-width:24ch;text-wrap:balance}
.social span{font-size:2.7cqw;color:var(--foil);letter-spacing:.1em}
.worksheet{border-top:6px solid var(--ink);background:white;padding:clamp(18px,5cqw,38px);color:var(--ink)}
.worksheet h3{margin:22px 0 10px}
.rules{height:32px;border-block:1px solid var(--line)}
.samples .example{padding:20px;background:var(--soft);margin:0}
.samples .example h2,.samples .example h3{font-size:1.65rem;margin-bottom:12px}
.samples .example blockquote{background:white}
@media(max-width:800px){.samples{grid-template-columns:1fr}.palette{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media print{.spec{break-before:page}.samples{display:block}.samples>div{break-inside:avoid}.brand-nav{display:none}}
"""


def guide(out):
    css=embedded_styles(out)
    colors=palette(css)
    mark=b64encode((out/'media/brand.webp').read_bytes()).decode()
    logo=f'<img alt="" width="50" height="50" src="data:image/webp;base64,{mark}">'
    lines=['''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:">
    <title>ASH-TRA · Design reference</title><style>''',css,STYLE,'</style></head><body><main class="wrap">',
    '<p class="logo">'+logo+'ASH-TRA</p><h1>Visual identity</h1>',
    '<p class="intro">Phase B · Review draft</p><p>One wordmark, three colours for navigation. Cormorant Garamond sets the headings. Manrope carries the text. Email uses Georgia and Arial for compatibility.</p>',
    '<div class="palette">']
    for name,c in colors.items():
        lines.append(f'<div><span style="background:{c}"></span><b>{name.title()}</b><code>{c.upper()}</code></div>')
    lines.append('</div><nav class="brand-nav" aria-label="Editions">')
    pages={'parent':'resources/','english':'english/interview-preparation/','portuguese':'portuguese/resources/'}
    for lang in LANGS:
        for school in pages:
            lines.append(f'<a href="#{school}-{lang}" lang="{lang}">{tr(NAMES[school],lang)} · {lang}</a>')
    lines.append('</nav>')
    for lang in LANGS:
        T=lambda pair:escape(tr(pair,lang))
        for school,key in pages.items():
            title,copy=tr(PAGES[key].title,lang),tr(PAGES[key].intro,lang)
            name=tr(NAMES[school],lang)
            ink=colors[{'parent':'ink','english':'pine','portuguese':'sea'}[school]]
            lines.append(f'<section id="{school}-{lang}" class="spec" data-school="{school}" lang="{lang}">'
                         f'<h2>{escape(name)} · {lang}</h2><div class="samples">')
            for glyph,label,sample in (
                ('Mail','Email|E-mail',email(name,title,copy,ink,lang)),
                ('Globe','Social sharing · 1200 × 630|Compartilhamento · 1200 × 630',social(name,title,logo)),
                ('NotebookPen','Printed study sheet|Folha de estudo',study(name,title,copy,lang)),
                ('BookOpen','Digital lesson|Aula digital',learning(school,T))):
                lines.append('<div><h4>'+icon(glyph,19)+T(label)+'</h4>'+sample+'</div>')
            lines.append('</div></section>')
    return ''.join(lines)+'</main></body></html>'


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    dest=parser.parse_args().output.resolve()
    if dest.suffix!='.html' or dest.is_relative_to(ROOT):
        parser.error('Choose a new HTML file outside the repository')
    with TemporaryDirectory() as tmp:
        out=Path(tmp)/'site'
        build(out)
        with dest.open('x',encoding='utf-8') as file:
            file.write(guide(out))
