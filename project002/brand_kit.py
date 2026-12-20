"""Export editable, bilingual brand assets locally; no publication or official issuance."""
import argparse
import json
from pathlib import Path
from html import escape
from catalog import LANGS, tr, PROVIDER
from communications_layout import BRAND, identity, layout, masthead, footer
from correspondence import render, DOCS

ROOT=Path(__file__).resolve().parents[1]
COPY={
    'parent':('A world of knowledge|Um mundo de conhecimento','Education, culture and discovery.|Educação, cultura e descoberta.'),
    'english':('Find your voice in English|Encontre sua voz em inglês','IELTS, academic English and confident communication.|IELTS, inglês acadêmico e comunicação com confiança.'),
    'portuguese':('Find your place in Brazil|Encontre seu lugar no Brasil','Learn Portuguese through language, culture and everyday life.|Aprenda português por meio da língua, da cultura e da vida cotidiana.')
}
def card(school,lang):
    b=identity(school,lang)
    return '\r\n'.join(['BEGIN:VCARD','VERSION:3.0','FN:'+b['name'],'ORG:'+b['name'],
        'EMAIL;TYPE=INTERNET:'+BRAND['email'],'TEL;TYPE=WORK,VOICE:'+BRAND['whatsapp'].replace(' ','').replace('-',''),
        'URL:'+BRAND['site']+b['route'],'END:VCARD',''])

def write_cards(path):
    path.mkdir(parents=True,exist_ok=True)
    for school in BRAND['schools']:
        for lang in LANGS:
            (path/f'{school}-{lang}.vcf').write_bytes(card(school,lang).encode())

def export(out):
    out.mkdir(parents=True,exist_ok=True)
    write_cards(out/'cards')
    for school in BRAND['schools']:
        for lang in LANGS:
            b=identity(school,lang)
            d=out/school/lang
            d.mkdir(parents=True,exist_ok=True)
            title,description=map(lambda x:escape(tr(x,lang)),COPY[school])
            saved=f'{BRAND["site"]}/assets/brand/cards/{school}-{lang}.vcf'
            logo=BRAND['logo']
            site=BRAND['site']+('/pt-br' if lang=='pt-BR' else '')+b['route']
            def save(name,html):
                (d/(name+'.html')).write_text(html,encoding='utf-8')
            signature=f'''<table role="presentation" style="font:14px/1.5 Arial;color:{b['ink']};border-left:3px solid {b['accent']}"><tr><td style="padding:12px;background:{b['night']}"><img src="{logo}" width="64" alt="ASH-TRA"></td><td style="padding:12px"><strong style="font:20px Georgia">{escape(b['name'])}</strong><br>{escape(BRAND['tagline'][lang])}<br><a href="mailto:{BRAND['email']}">{BRAND['email']}</a> · <a href="{site}">ash-tra.com</a><br><a href="{saved}">{tr('Save contact|Salvar contato',lang)}</a></td></tr></table>'''
            save('email-signature',signature)
            save('newsletter',layout(tr('Notes from ASH-TRA|Notas da ASH-TRA',lang),lang,school,
                f'<p>{description}</p><h2 contenteditable="true">{tr("From the classroom|Da sala de aula",lang)}</h2><p contenteditable="true">{tr("Add the current edition’s learning tip and cultural story here.|Inclua aqui a dica de aprendizagem e a história cultural desta edição.",lang)}</p><p>{tr("Send only to opted-in readers. Insert the verified unsubscribe link before sending.|Envie apenas para leitores que autorizaram. Insira o link de descadastro validado antes de enviar.",lang)}</p>'))
            save('letterhead',layout(tr('Correspondence|Correspondência',lang),lang,school,
                f'<div contenteditable="true" style="min-height:550px"><p>{tr("Date · Recipient · Reference|Data · Destinatário · Referência",lang)}</p><p>{tr("Subject and letter text|Assunto e texto da carta",lang)}</p><p>{tr("Authorised signatory|Responsável autorizado",lang)}</p></div>',True))
            for num,name in [(25,'invoice-review'),(26,'receipt-review'),(45,'certificate-review'),(41,'lesson-summary')]:
                facts={k:tr('To be verified|A verificar',lang) for k in DOCS[num][1].split()}
                save(name,render('doc',num,lang,tr('Example only|Somente exemplo',lang),'DRAFT',facts,school)['html'])
            save('student-worksheet',layout(tr('My learning journal|Meu diário de aprendizagem',lang),lang,school,
                ''.join(f'<h2>{tr(label,lang)}</h2><div contenteditable="true" style="min-height:100px;border-bottom:1px solid {b["accent"]}"></div>' for label in ['Today’s goal|Objetivo de hoje','What I noticed|O que percebi','Practice for next time|Prática para o próximo encontro']),True))
            save('digital-card',layout(b['name'],lang,school,signature+f'<p><a download href="{saved}">{tr("Download contact card|Baixar cartão de contato",lang)}</a></p>'))
            photo_key={'parent':'madeira','english':'moher','portuguese':'lencois'}[school]
            photo=BRAND['site']+'/media/edition/'+photo_key+'.webp'
            meta=json.loads((ROOT/'project002/photography.json').read_text())[photo_key]
            credit=escape(meta['credit']+' · '+meta['rights'].replace('https://creativecommons.org/licenses/','CC '))
            for name,width,height in [('social-square',1080,1080),('social-story',1080,1920),('advertisement',1200,630)]:
                save(name,f'''<!doctype html><html lang="{lang}"><meta charset="utf-8"><title>{title}</title><style> *{{box-sizing:border-box}}body{{margin:0;background:{b['night']};color:{b['paper']};font:28px Arial}}article{{width:{width}px;height:{height}px;display:grid;grid-template-rows:1fr auto;overflow:hidden}}img{{width:100%;height:100%;min-height:0;object-fit:cover}}section{{padding:48px;border-top:5px solid {b['accent']}}}h1{{font:normal 60px/1.05 Georgia;margin:20px 0}}small{{color:{b['accent']}}}@media print{{@page{{size:{width}px {height}px;margin:0}}body{{print-color-adjust:exact;-webkit-print-color-adjust:exact}}}}</style><article><img src="{photo}" alt=""><section><small>{escape(b['name'])}</small><h1 contenteditable="true">{title}</h1><p contenteditable="true">{description}</p><small>ash-tra.com · {credit}</small></section></article></html>''')
            save('presentation',f'''<!doctype html><html lang="{lang}"><meta charset="utf-8"><title>{title}</title><style>*{{box-sizing:border-box}}body{{margin:0;background:{b['night']};color:{b['paper']};font:28px Arial}}section{{width:1280px;height:720px;padding:70px;break-after:page;display:flex;flex-direction:column;justify-content:center;border-bottom:4px solid {b['accent']}}}h1,h2{{font:normal 70px/1.1 Georgia;margin:.4em 0}}small{{color:{b['accent']}}}@page{{size:1280px 720px;margin:0}}@media print{{body{{print-color-adjust:exact;-webkit-print-color-adjust:exact}}}}</style><section style="background:linear-gradient(90deg,{b['night']} 30%,transparent),url({photo}) center/cover"><small>{escape(b['name'])}</small><h1 contenteditable="true">{title}</h1><p contenteditable="true">{description}</p><small>{credit}</small></section><section><small>{escape(b['name'])}</small><h2 contenteditable="true">{tr('Learning objectives|Objetivos de aprendizagem',lang)}</h2><p contenteditable="true">{tr('Add one clear learning objective.|Inclua um objetivo de aprendizagem claro.',lang)}</p></section><section><small>{escape(b['name'])}</small><h2 contenteditable="true">{tr('Next steps|Próximas etapas',lang)}</h2><p>ash-tra.com · {BRAND['email']}</p></section></html>''')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path)
    p.add_argument('--public-cards',action='store_true')
    args=p.parse_args()
    if args.public_cards:write_cards(args.output)
    else:
        if args.output.resolve().is_relative_to(ROOT):
            p.error('Export private templates outside the public repository.')
        export(args.output)
