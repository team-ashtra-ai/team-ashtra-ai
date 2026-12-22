"""Export editable, bilingual brand assets locally; no publication or official issuance."""
import argparse
import json
from pathlib import Path
from html import escape
from catalog import LANGS, tr, PROVIDER
from communications_layout import BRAND, identity, layout, masthead, footer
from correspondence import render, DOCS

ROOT=Path(__file__).resolve().parents[2]
from press import social, stationery
def site_url(school,lang):
    return BRAND['site']+('/pt-br' if lang=='pt-BR' else '')+BRAND['schools'][school]['route']

def card(school,lang):
    b=identity(school,lang)
    return '\r\n'.join(['BEGIN:VCARD','VERSION:3.0','FN:'+b['name'],'ORG:'+b['name'],
        'EMAIL;TYPE=INTERNET:'+BRAND['email'],'TEL;TYPE=WORK,VOICE:'+BRAND['whatsapp'].replace(' ','').replace('-',''),
        'URL:'+site_url(school,lang),'END:VCARD',''])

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
            title,description=escape(b['theme'][lang]),escape(b['description'][lang])
            saved=f'{BRAND["site"]}/assets/brand/cards/{school}-{lang}.vcf'
            logo=BRAND['site']+'/assets/brand/email/'+school+'.png'
            site=site_url(school,lang)
            def save(name,html):
                (d/(name+'.html')).write_text(html,encoding='utf-8')
            signature=f'''<table role="presentation" style="font:14px/1.5 Arial;color:{b['ink']};border-left:3px solid {b['accent']}"><tr><td style="padding:12px;background:{b['night']}"><img src="{logo}" width="64" alt="ASH-TRA"></td><td style="padding:12px;background:#fff"><strong style="font:20px Georgia">{escape(b['name'])}</strong><br>{escape(BRAND['tagline'][lang])}<br><a href="mailto:{BRAND['email']}">{BRAND['email']}</a> · <a href="{site}">ash-tra.com</a><br><a href="{saved}">{tr('Save contact|Salvar contato',lang)}</a></td></tr></table>'''
            save('email-signature',f'<!doctype html><html lang="{lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{b["name"]}</title><body>{signature}</body></html>')
            save('newsletter',layout(tr('Notes from ASH-TRA|Notas da ASH-TRA',lang),lang,school,
                f'<p>{description}</p><h2 contenteditable="true">{tr("From the classroom|Da sala de aula",lang)}</h2><p contenteditable="true">{tr("Choose a place you know well. Describe it to someone who has never been there, starting with a sound. Which word was hardest to find?|Escolha um lugar que você conhece bem. Descreva-o para alguém que nunca esteve lá, começando por um som. Que palavra foi mais difícil encontrar?",lang)}</p><p>{tr("Send only to opted-in readers. Insert the verified unsubscribe link before sending.|Envie apenas para leitores que autorizaram. Insira o link de descadastro validado antes de enviar.",lang)}</p>'))
            for kind,name in [('letterhead','letterhead'),('certificate','certificate-review'),('journal','student-worksheet')]:
                save(name,stationery(school,lang,kind).replace('<meta charset',f'<base href="{BRAND["site"]}/"><meta charset'))
            for num,name in [(25,'invoice-review'),(26,'receipt-review'),(41,'lesson-summary')]:
                facts={k:tr('To be verified|A verificar',lang) for k in DOCS[num][1].split()}
                save(name,render('doc',num,lang,tr('Example only|Somente exemplo',lang),'DRAFT',facts,school)['html'])
            save('digital-card',layout(b['name'],lang,school,signature+f'<p><a download href="{saved}">{tr("Download contact card|Baixar cartão de contato",lang)}</a></p>'))
            photo_key={'parent':'madeira','english':'moher','portuguese':'lencois'}[school]
            photo=BRAND['site']+'/media/edition/'+photo_key+'.webp'
            meta=json.loads((ROOT/'scripts/brand/photography.json').read_text())[photo_key]
            credit=escape(meta['credit']+' · '+meta['rights'].replace('https://creativecommons.org/licenses/','CC '))
            for name,fmt in [('social-square','square'),('social-story','story'),('advertisement','banner')]:
                save(name,social(school,lang,fmt).replace('<meta charset',f'<base href="{BRAND["site"]}/"><meta charset'))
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
