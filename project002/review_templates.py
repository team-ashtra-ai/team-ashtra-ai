"""Render controlled examples only. No delivery and no official documents."""
from correspondence import MAIL, DOCS, render
from lxml import html
for kind,items in [('doc',DOCS),('mail',MAIL)]:
    for number,(_,content) in items.items():
        facts={k:'Example <&>' for k in content.split()} if kind=='doc' else {}
        for locale in ('en','pt-BR'):
            for school in ('english','portuguese'):
                draft=render(kind,number,locale,'Example <&>', 'QA-002',facts,school)
                view=html.fromstring(draft['html'])
                assert view.get('lang')==locale
                assert 'ASH-TRA' in view.xpath('//header')[0].text_content()
                assert ('REVIEW ONLY' if locale=='en' else 'PARA REVISÃO') in view.text_content()
                assert '{brand}' not in draft['html'] and '{color}' not in draft['html']
                assert '<&>' not in draft['html']
    print(len(items),kind,'structures rendered in two languages and two schools')
