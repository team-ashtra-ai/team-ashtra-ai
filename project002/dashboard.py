"""Server-rendered controls. All submitted identifiers are rechecked inside the transaction."""
import json
from html import escape
from business import bills, usd, SHAREABLE, EDUCATION, overview, totals
from catalog import tr
from operations import ACTIVE, TRANSITIONS, report


def e(value):
    return escape(str(value))


def options(values):
    return ''.join(f'<option value="{e(v)}">{e(v)}</option>' for v in values)


def desk(db,query):
    results=overview(db,query)
    stages=sorted(set(TRANSITIONS).union(*TRANSITIONS.values()))
    info=report(db)|totals(db)
    records=''.join(f"""<li><a href="/desk?id={r['id']}">{e(r['name'])} · {e(r['school'])}</a>
    <p>{e(r['email'])} · {e(r['stage'])} · {r['related']} request(s) · {e(r['next_due'] or 'No open tasks')}</p></li>""" for r in results)
    stats=''.join(f'<div><dt>{e(k.replace("_"," "))}</dt><dd>{e(v)}</dd></div>' for k,v in info.items()
                  if k not in ('project','environment','test_net_usd_cents') and not isinstance(v,dict))
    return f"""<dl class="metrics">{stats}</dl>
    <form method="get" action="/desk"><label>Find a person or request<input name="q" value="{e(query.get('q',[''])[0])}"></label>
    <label>School<select name="school"><option value="">Both schools</option>{options(['english','portuguese'])}</select></label>
    <label>Stage<select name="stage"><option value="">All stages</option>{options(stages)}</select></label>
    <label class="check"><input type="checkbox" name="open" value="1"> Open tasks only</label>
    <button>Filter</button> <a href="/desk">Clear filters</a></form>
    <h2>{len(results)} requests</h2><ul>{records}</ul>
    <form method="post" action="/logout"><button>Sign out</button></form>"""


def panel(db,key,view,learner):
    lang=view['locale'] if learner else 'en'
    T=lambda s:e(tr(s,lang))
    active=view['stage']=='enrolled'
    def field(name,label,kind='text'):
        return f'<label>{e(label)}<input required name="{name}" type="{kind}"></label>'
    def form(op,fields,title,item=None):
        hidden=f'<input type="hidden" name="item" value="{item}">' if item else ''
        if not learner:hidden+=f'<input type="hidden" name="id" value="{key}">'
        return f"""<form method="post" action="/{'learn' if learner else 'desk'}/work">
        <input type="hidden" name="op" value="{op}">{hidden}{fields}<button>{T(title)}</button></form>"""
    def note(label):
        return f'<label>{T(label)}<textarea name="text" minlength="2" maxlength="1500" required></textarea></label>'
    content=''
    if not learner:
        content+='<h2>Other requests for this contact</h2>'
        for row in db.execute('SELECT * FROM cases WHERE person=(SELECT person FROM cases WHERE id=?) AND id!=?',(key,key)):
            content+=f'<p><a href="/desk?id={row["id"]}">{e(row["school"])} · {e(row["stage"])} · {e(row["created"])}</a></p>'
        content+='<details><summary>Assign work</summary>'+form('create',
            '<label>Type<select name="kind">'+options(['follow-up','support']+list(EDUCATION if active else ()))+'</select></label>'+
            field('owner','Staff owner')+field('due','Due date','date')+
            '<label>Instructions or question<textarea name="title" required maxlength="1000"></textarea></label><p>Only follow-up tasks are internal. Students can read their support and coursework records.</p>','Create task')+'</details>'
        if view['stage'] in ACTIVE:content+=form('revoke','','Revoke student access')
    if learner and active:
        content+=form('help','<label>'+T('Ask the school|Fale com a escola')+'<textarea name="title" required maxlength="1000"></textarea></label>','Request support|Pedir ajuda')
    labels={'assignment':'Assignment|Atividade','assessment':'Assessment|Avaliação','support':'Support|Atendimento','follow-up':'Internal follow-up'}
    tasks=''
    for task in db.execute('SELECT * FROM work WHERE case_id=? ORDER BY closed,due,id DESC',(key,)):
        kind=task['kind']
        if learner and kind=='follow-up':continue
        tasks+=f'<article><h3>{T(labels[kind])} · #{task["id"]}</h3><p>{e(task["title"])}</p>'
        if not learner:tasks+='<p>'+e(task['owner'])+'</p>'
        if kind!='support' or not learner:tasks+='<p>'+T('Due|Prazo')+' · '+e(task['due'])+'</p>'
        if task['reply']:tasks+='<p>'+T('Student response|Resposta do aluno')+' · '+e(task['reply'])+'</p>'
        if task['closed']:tasks+='<p>'+T('Completed|Concluído')+' · '+e(task['review'])+'</p>'
        elif learner and active and kind in EDUCATION and not task['reply']:
            tasks+=form('answer',note('Your answer|Sua resposta'),'Submit answer|Enviar resposta',task['id'])
        elif not learner and (kind not in EDUCATION or task['reply']):
            tasks+=form('close',note('Outcome or feedback'),'Complete',task['id'])
        tasks+='</article>'
    content+='<h2>'+T('Tasks and support|Atividades e atendimento')+'</h2>'+(tasks or T('No tasks yet.|Nenhuma atividade por enquanto.'))
    docs=''
    if view['stage'] in ACTIVE:
        for doc in db.execute('''SELECT d.*,l.document_id FROM documents d LEFT JOIN library l
               ON d.id=l.document_id AND d.digest=l.digest WHERE d.case_id=?''',(key,)):
            if doc['template'] not in SHAREABLE:continue
            shared=bool(doc['document_id'])
            if learner and not shared:continue
            draft=json.loads(doc['rendered'])
            docs+=f'<details><summary>#{doc["id"]} · {e(draft["subject"])}</summary><p>'+e(draft['text']).replace('\n','<br>')+'</p>'
            if not learner:docs+=form('unshare' if shared else 'share','','Withdraw access' if shared else 'Share review copy',doc['id'])
            docs+='</details>'
    if docs:content+='<h2>'+T('Study documents|Documentos de estudo')+'</h2>'+docs
    finance=''
    if not learner and view['stage'] in ('offered','enrolled'):
        finance+='<details><summary>Test payment request</summary>'+form('invoice',field('bill','Unique test- reference')+
            field('units','Teaching hours' if view['school']=='english' else 'Study weeks','number')+field('due','Due date','date'),'Calculate tuition and draft request')+'</details>'
    states={'partial':'Partial|Parcial','cancelled':'Cancelled|Cancelado','paid':'Paid|Pago','open':'Open|Pendente','overdue':'Overdue|Em atraso'}
    for bill in bills(db,key):
        ref=e(bill['reference'])
        finance+=f'<article><h3>{ref} · {T(states[bill["state"]])}</h3><p>{T("Due|Vencimento")} · {bill["due"]} · {usd(bill["cents"])}</p>'
        finance+='<p>'+T('Outstanding|Saldo a pagar')+' · '+usd(bill['balance'])+'</p>'
        entries=list(db.execute('SELECT l.* FROM ledger l JOIN allocations a ON l.event=a.entry WHERE a.bill=? AND l.case_id=?',(ref,key)))
        for entry in entries:
            finance+=f'<p>{e(entry["event"])} · {"−" if entry["cents"]<0 else "+"}{usd(abs(entry["cents"]))}</p>'
        if not learner and not bill['cancelled']:
            hidden=f'<input type="hidden" name="bill" value="{ref}">'
            money=field('entry','Unique test- transaction')+field('amount','USD cents','number')
            if bill['balance']:finance+=form('settle',hidden+money,'Record simulated payment')
            if bill['paid']:finance+=form('reverse',hidden+money+field('original','Original payment reference'),'Record simulated refund')
            else:finance+=form('void',hidden,'Cancel test request')
        finance+='</article>'
    if finance:content+='<h2>'+T('Test balance · Do not pay|Saldo de teste · Não pague')+'</h2>'+finance
    return content
