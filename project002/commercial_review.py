"""Portable founder review of the source registers. No network or personal records."""
import argparse
import csv
from html import escape
from pathlib import Path
from correspondence import MAIL, DOCS, FIELDS, VERSION
from catalog import tr, LANGS


def export(path):
    with Path(__file__).with_name('commercial-register.csv').open() as f:
        rows=list(csv.DictReader(f))
    pieces=[]
    for r in rows:
        key=r['id']
        library=MAIL if key.startswith('EM') else DOCS
        entry=library.get(int(key.split('-')[1]))
        contents=''
        if entry:
            for lang in LANGS:
                title,body=entry
                copy=('<p>'+escape(tr(body,lang))+'</p>' if library is MAIL else
                      '<ol>'+''.join('<li>'+escape(tr(FIELDS[k],lang))+'</li>' for k in body.split())+'</ol>')
                contents+=f'<section lang="{lang}"><h3>{escape(tr(title,lang))}</h3>{copy}</section>'
        else:
            contents='<p>Registered for later review · Redação pendente</p>'
        state='ready' if entry else 'later'
        pieces.append(f'''<details data-type="{key.split('-')[0]}" data-state="{state}">
<summary><small>{key} · {escape(r["category"])} · {"EN / PT-BR" if entry else "Pending"}</small>
<strong>{escape(r["event"])}</strong></summary>
<aside>{escape(r["workflow"])}</aside>{contents}</details>''')
    page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>ASH-TRA · Phase C</title><style>
body{margin:0;background:#faf8f2;color:#182f38;font:17px/1.55 system-ui}
main{max-width:52rem;margin:auto;padding:1rem}header{background:#123f35;color:white;padding:2rem 1.3rem}
h1,h3{font:2rem Georgia;margin:.4em 0}h3{font-size:1.4rem;color:#123f35}
nav{display:flex;gap:.4rem;flex-wrap:wrap;margin:1rem 0}input,select{padding:.7rem;font:inherit;color:inherit;border:1px solid #536369;background:white;max-width:100%;min-width:0;flex:1 1 12rem}
details{border-bottom:1px solid #bccbc6;padding:1rem .3rem}details[open]{background:white}
summary{cursor:pointer}small,aside{color:#894921}strong{display:block}section,aside{padding:.6rem 1rem}li{border-bottom:1px dotted #bccbc6}
</style><main><header>ASH-TRA　 /　 PROJECT 002<h1>School correspondence</h1>
Comunicação e documentos · v'''+VERSION+'''</header>
<p>Review drafts only. Open a title to compare the two languages. Documents list the evidence staff must provide before a review copy can be prepared.</p>
<p lang="pt-BR">Rascunhos para revisão. Abra um título para comparar os idiomas. Cada documento indica os dados necessários para preparar a minuta.</p>
<nav><input type="search" aria-label="Search" placeholder="Search / Buscar">
<select aria-label="Type"><option value="">All / Todos</option><option value="EM">191 emails</option><option value="DOC">63 documents</option></select>
<select aria-label="Status"><option value="">Status</option><option value="ready">EN / PT-BR</option><option value="later">Pending / Pendentes</option></select></nav>
<output aria-live="polite">254</output>'''+''.join(pieces)+'''
<script>
const [type,state]=document.querySelectorAll('select'),query=document.querySelector('input');
const simple=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function filter(){
 let count=0;
 for(const row of document.querySelectorAll('details')){
  row.hidden=!!((type.value&&type.value!==row.dataset.type)||(state.value&&state.value!==row.dataset.state)||!simple(row.textContent).includes(simple(query.value.trim())));
  if(!row.hidden)count++;
 }
 document.querySelector('output').textContent=count+' / 254';
}
document.querySelector('nav').addEventListener('input',filter);
</script></main></html>'''
    with path.open('x',encoding='utf-8') as f:f.write(page)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    export(parser.parse_args().output)
