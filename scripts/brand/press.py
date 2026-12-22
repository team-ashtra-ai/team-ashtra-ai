"""Reusable social art, print stationery and private certificate review layouts."""
from html import escape
from pathlib import Path
import json
from communications_layout import BRAND,identity
from catalog import PROVIDER
ROOT=Path(__file__).resolve().parents[2]
PHOTOS=json.loads((ROOT/'scripts/brand/photography.json').read_text())
def mark(k,lang,tone='gold',stacked=False):
    slug=k+('-pt' if k!='parent' and lang=='pt-BR' else '')
    return '/assets/brand/logos/'+slug+('-stacked' if stacked else '')+'-'+tone+'.svg'
def photo(k,format):
    choice={'parent':['mantiqueira','longroom','madeira'],'english':['moher','lake','longroom'],'portuguese':['paraty','lencois','gabinete']}[k][['square','story','banner'].index(format)]
    folder='edition' if choice in ('moher','lencois','madeira','mantiqueira') else 'features'
    return f'/media/{folder}/{choice}.webp',PHOTOS[choice]

FONTS='''@font-face{font-family:Bodoni;src:url(/media/edition/bodoni-moda-latin-400-normal.woff2)}
@font-face{font-family:Bodoni;src:url(/media/edition/bodoni-moda-latin-400-italic.woff2);font-style:italic}
@font-face{font-family:Source;src:url(/media/edition/source-sans-3-latin-400-normal.woff2)}
@font-face{font-family:Source;src:url(/media/edition/source-sans-3-latin-600-normal.woff2);font-weight:600}
*{box-sizing:border-box}body,h1,h2,p{margin:0}body{font-family:Source,sans-serif;print-color-adjust:exact;-webkit-print-color-adjust:exact}'''
def social(k,lang,format):
    b=identity(k,lang)
    src,record=photo(k,format)
    title,em=b['headline'][lang]
    licence=record['rights'].split('/licenses/')[-1].strip('/').replace('/',' ').upper()
    credit=f'{record["credit"]} · CC {licence} · '+('recorte' if lang=='pt-BR' else 'crop')
    w,h={'square':(1080,1080),'story':(1080,1920),'banner':(1200,630)}[format]
    css=FONTS+f'''
    body{{width:{w}px;height:{h}px;overflow:hidden;background:{b['night']};color:{b['paper']};position:relative}}
    .scenery{{position:absolute;width:100%;height:100%;object-fit:cover}}
    main{{position:absolute;inset:0;display:flex;flex-direction:column;padding:66px 72px;background:linear-gradient(180deg,{b['night']}ac,transparent 33%,{b['night']}e5 78%,{b['night']})}}
    .mark{{width:326px;align-self:flex-start}}h1{{font:400 88px/1.07 Bodoni;letter-spacing:-.043em;margin:auto 0 28px;text-wrap:balance}}em{{display:block;color:{b['paper']}}}
    .body{{font:36px/1.23 Source;max-width:815px;text-wrap:balance}}
    footer{{margin-top:44px;display:flex;gap:25px;align-items:center;justify-content:space-between;border-top:2px solid {b['accent']};padding-top:24px;font-size:24px}}
    footer small{{font-size:18px;max-width:66%;text-align:right}}
    .story main{{padding:205px 76px 245px}}.story h1{{font-size:108px}}
    .story .body{{font-size:45px}}.story footer{{margin-top:70px}}
    .banner main{{padding:42px 60px;background:linear-gradient(90deg,{b['night']},{b['night']}d4 51%,transparent 94%)}}
    .banner h1{{font-size:66px;margin:28px 0 18px}}.banner .body{{font-size:28px;max-width:550px}}
    .banner footer{{margin-top:auto;font-size:21px;padding-top:12px}}.banner small{{background:{b['night']};padding:4px 8px;font-size:16px}}.banner .mark{{width:270px}}
    .english.square main{{text-align:right;align-items:flex-end}}.english.square footer{{width:100%}}
    .portuguese.square .scenery{{height:58%;object-position:50% 60%}}.portuguese.square main{{background:linear-gradient(180deg,{b['night']}c7,transparent 24%,{b['night']} 58%)}}
    '''
    return f'''<!doctype html><html lang="{lang}"><meta charset="utf-8"><title>{b["name"]}</title><style>{css}</style><body class="{k} {format}"><img class="scenery" src="{src}" alt=""><main><img class="mark" src="{mark(k,lang,'reverse')}" alt="{b['name']}"><h1 contenteditable="true">{escape(title)}<em>{escape(em)}</em></h1><p class="body" contenteditable="true">{escape(b["description"][lang])}</p><footer><span>ash-tra.com{b["route"].rstrip("/")}</span><small>{escape(credit)}</small></footer></main></body></html>'''

def stationery(k,lang,kind):
    b=identity(k,lang)
    pt=lang=='pt-BR'
    t=lambda en,br:br if pt else en
    css=FONTS+f'''
    @page{{size:A4;margin:0}}body{{width:210mm;height:296mm;background:#fff;color:{b['ink']};position:relative;padding:19mm 20mm;font:12pt/1.45 Source}}
    header{{display:flex;align-items:center;justify-content:space-between;padding-bottom:7mm;border-bottom:1.5pt solid {b['accent']}}}header img{{width:73mm}}header span{{font:italic 12pt Bodoni}}
    footer{{position:absolute;bottom:14mm;left:20mm;right:20mm;border-top:1pt solid {b['accent']};padding-top:5mm;font-size:10pt;display:flex;justify-content:space-between}}
    .seal{{position:absolute;width:42mm;right:20mm;bottom:36mm;opacity:.18}}
    main{{margin-top:14mm}}h1{{font:26pt/1.16 Bodoni;margin-bottom:8mm}}
    h2{{font:600 12pt Source;margin-top:9mm}}.lines{{background:repeating-linear-gradient(transparent 0 9.75mm,#c9c5bf 9.75mm 10mm);height:40mm}}
    .cert{{border:1pt solid {b['accent']};text-align:center;padding:10mm;min-height:172mm}}
    .cert .emblem{{width:30mm;margin:4mm auto 10mm}}.cert p{{margin:5mm auto;max-width:135mm}}
    .cert .field{{font:italic 17pt Bodoni;border-bottom:1px solid {b['accent']};padding:3mm 0}}
    .draft{{font:600 10pt Source;letter-spacing:.09em;text-transform:uppercase}}
    '''
    content='<div contenteditable="true" style="min-height:150mm"></div>'+f'<img src="/assets/brand/symbols/{k}-seal-ink.svg" class="seal" alt="">'
    if kind=='certificate':
        content=f'''<div class="cert"><p class="draft">{t("Review copy · no official validity","Para revisão · sem validade oficial")}</p><img class="emblem" src="/assets/brand/symbols/{k}-seal-gold.svg" alt=""><h1>{t("Certificate of completion","Certificado de conclusão")}</h1><p>{t("Student name","Nome do aluno")}</p><p class="field" contenteditable="true">________________________________</p><p>{t("Programme · dates · verified hours","Curso · período · carga horária comprovada")}</p><p class="field" contenteditable="true">________________________________</p><p>{t("Record reference and authorised review","Referência do registro e revisão autorizada")}</p></div>'''
    if kind=='journal':
        content='<h1>'+t('Learning journal','Diário de aprendizagem')+'</h1>'+''.join('<h2>'+x+'</h2><div contenteditable="true" class="lines"></div>' for x in [t('What I want to say','O que quero dizer'),t('An expression worth keeping','Uma expressão para guardar'),t('Where I can use it this week','Onde posso usá-la nesta semana')])
    return f'''<!doctype html><html lang="{lang}"><meta charset="utf-8"><title>{b["name"]}</title><style>{css}</style><body><header><img src="{mark(k,lang,'ink')}" alt="{b['name']}"><span>{b['theme'][lang]}</span></header><main>{content}</main><footer><div>{PROVIDER}<br>{BRAND['email']}</div><div>ash-tra.com</div></footer></body></html>'''

if __name__=='__main__':
    import argparse
    from playwright.sync_api import sync_playwright
    import shutil, os
    args=argparse.ArgumentParser(description='Run against a local server for this checkout')
    args.add_argument('origin')
    origin=args.parse_args().origin.rstrip('/')
    if not origin.startswith(('http://127.0.0.1:','http://localhost:')):raise SystemExit('Use a local server')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox','--no-proxy-server'])
        page=browser.new_page()
        page.goto(origin+'/assets/brand/')
        out=ROOT/'assets/brand'
        for k in BRAND['schools']:
            for lang in ('en','pt-BR'):
                slug=k+'-'+lang
                for kind in ['square','story','banner','letterhead','certificate','journal']:
                    image=kind in ['square','story','banner']
                    markup=(social if image else stationery)(k,lang,kind)
                    page.set_content(markup.replace('<meta charset',f'<base href="{origin}/"><meta charset'),wait_until='load')
                    page.evaluate('document.fonts.ready')
                    if page.evaluate('Array.from(document.images).some(i=>!i.naturalWidth)'):raise ValueError(slug)
                    dst=out/('social' if image else 'print')
                    dst.mkdir(exist_ok=True)
                    if image:
                        page.locator('body').screenshot(path=dst/f'{slug}-{kind}.jpg',type='jpeg',quality=88)
                    else:page.pdf(path=dst/f'{slug}-{kind}.pdf',print_background=True,prefer_css_page_size=True)
        browser.close()
