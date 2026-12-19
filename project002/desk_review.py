"""Export read-only mobile snapshots from an isolated, invented school record."""
import argparse
from pathlib import Path
from datetime import timedelta
from lxml import html
from operations import action, intake, open_db, compose
from business import change,today
from dashboard import desk
from preview import private_page, shell

def export(output):
    db=open_db(':memory:')
    key=intake(db,'english',dict(name='Alex Example',email='alex@example.org',locale='pt-BR',
        intent='application',service='ielts-writing',goal='IELTS Writing',privacy=True,accurate=True,
        id='77777777-7777-4777-8777-777777777777'))
    for stage in ['reviewing','qualified','offered','enrolled']:
        action(db,key,'stage',stage,'Fictional training example')
    due=(today()+timedelta(days=7)).isoformat()
    change(db,key,dict(op='create',kind='assignment',title='Escreva um parágrafo defendendo sua opinião sobre o transporte público.',owner='Teacher',due=due))
    change(db,key,dict(op='create',kind='follow-up',title='Check next lesson time',owner='School',due=due))
    action(db,key,'plan','Organizar as ideias antes de escrever. Revisar o texto com atenção aos exemplos.')
    compose(db,key,'doc',17,dict(course='IELTS Writing',dates=due,goal='Organização textual',materials='Redação de prática',
                               method='Revisão individual',next='Reescrever a conclusão'))
    change(db,key,dict(op='share',item=1))
    change(db,key,dict(op='invoice',bill='test-tuition',units=5,due=due))
    change(db,key,dict(op='settle',bill='test-tuition',amount=5000,entry='test-first'))
    css=(Path(__file__).parent/'school.css').read_text()
    css=css[css.index(':root'):]
    sections=[]
    for slug,page in [('desk',shell('School desk',desk(db,{}))),('student',private_page(db,key,True)),
                      ('staff',private_page(db,key,False))]:
        main=html.fromstring(page).xpath('//main')[0]
        main.tag='section'
        main.set('id',slug)
        main.set('lang','pt-BR' if slug=='student' else 'en')
        for form in main.xpath('.//form'):form.drop_tree()
        for a in main.xpath('.//a'):
            if a.get('href','').startswith('/desk?id='):a.set('href','#staff')
            else:a.drop_tree()
        for details in main.xpath('.//details[not(p)]'):
            if not details.xpath('.//p|.//dd'):details.drop_tree()
        sections.append(html.tostring(main,encoding='unicode'))
    db.close()
    page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'">
<title>ASH-TRA · Phase D</title><style>'''+css+'''
nav{position:sticky;top:0;z-index:4;background:#123f35;display:flex;gap:1rem;justify-content:center;padding:1rem;font-size:.9rem}
nav a{color:white}section{scroll-margin-top:5rem}</style>
<nav><a href="#desk">School desk</a><a href="#student">Área do aluno</a><a href="#staff">Case file</a></nav>
<main><p class="wrap notice">ASH-TRA · Phase D · Read-only examples with fictional records. No payment is due.</p>'''+''.join(sections)+'</main></html>'
    assert not html.fromstring(page).xpath('//form|//script|//@src|//a[not(starts-with(@href,"#"))]')
    with output.open('x',encoding='utf-8') as f:f.write(page)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    export(parser.parse_args().output)
