"""Run the synthetic Project 002 site and private areas on loopback only."""
import argparse
import hashlib
import hmac
import json
import mimetypes
import os
import secrets
import sqlite3
import tempfile
import time
from datetime import datetime
from html import escape
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo
from business import change
from dashboard import panel as case_panel, desk
from commercial import prepare as build
from catalog import ZONE, tr
from correspondence import DOCS, MAIL, FIELDS
from operations import compose
from operations import (ACTIVE, TRANSITIONS, action, case, clean, event, intake,
                        open_db, report, snapshot, transaction)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def student_key(db,token):
    row=db.execute('SELECT case_id FROM access WHERE digest=? AND expires>unixepoch()',(digest(token),)).fetchone()
    if not row or case(db,row[0])['stage'] not in ACTIVE:raise PermissionError()
    return row[0]


def issue(db,key):
    token=secrets.token_urlsafe(30)
    with transaction(db):
        if case(db,key)['stage'] not in ACTIVE:raise ValueError('Enrol first')
        db.execute('INSERT OR REPLACE INTO access VALUES(?,?,?)',(digest(token),key,int(time.time())+3600))
        event(db,key,'access','Test access renewed')
    return token


def e(value):
    return escape(str(value))


def shell(title,content,lang='en'):
    return f'''<!doctype html><html lang="{lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} · ASH-TRA</title><link rel="stylesheet" href="/school.css"><body><main class="wrap private">
<p class="notice">ASH-TRA · {'Somente dados fictícios' if lang=='pt-BR' else 'Synthetic data only'}</p>
<h1>{e(title)}</h1>{content}<p><a href="/">ASH-TRA</a></p></main></body></html>'''


def private_page(db,key,student):
    view=snapshot(db,key,student)
    lang=view['locale'] if student else 'en'
    T=lambda x:e(tr(x,lang))
    labels={'english':'English|Inglês','portuguese':'Portuguese|Português','enrolled':'Enrolled|Matriculado',
            'paused':'Paused|Em pausa','completed':'Completed|Concluído','planned':'Planned|Agendada',
            'cancelled':'Cancelled|Cancelada','present':'Present|Presente','absent':'Absent|Ausente',
            'excused':'Excused|Falta justificada','plan':'Plan|Plano','material':'Material','response':'Response|Resposta',
            'feedback':'Feedback|Devolutiva','progress':'Progress|Progresso','study':'Course|Curso','help':'Course selection|Escolha do curso'}
    label=lambda code:T(labels[code]) if code in labels else e(code.replace('-',' '))
    data=f'<p>{label(view["school"])} · {label(view["service"])} · {label(view["stage"])}</p>'
    if not student:
        data+='<p><a href="/desk">All requests</a></p>'+fields(view['request'])
    data+=case_panel(db,key,view,student)
    data+=f'<h2>{T("Schedule|Agenda")} · São Paulo</h2>'
    for item in view['sessions']:
        moment=datetime.fromtimestamp(item['at'],ZoneInfo(ZONE)).strftime('%d/%m/%Y %H:%M')
        data+=f'<p>#{item["id"]} · {moment} · {item["minutes"]} min · {label(item["progress"])}</p>'
    data+=f'<h2>{T("Learning record|Acompanhamento")}</h2>'
    for item in view['events']:
        data+=f'<p><strong>{label(item["kind"])}</strong> · {e(item["value"])}</p>'
    if student and view['stage']=='enrolled':
        data+=f'''<form method="post" action="/learn/response"><label>{T("Answer or question for the teacher|Resposta ou dúvida para o professor")}
<textarea name="answer" maxlength="1000" required></textarea></label><button>{T("Save answer|Salvar resposta")}</button></form>'''
    elif not student:
        def control(op,body,button):
            return f'''<form action="/desk/action" method="post"><input type="hidden" name="id" value="{key}">
<input type="hidden" name="op" value="{op}">{body}<button>{button}</button></form>'''
        def pick(name,items):
            return '<label>Choose<select name="'+name+'">'+''.join(f'<option>{e(x)}</option>' for x in items)+'</select></label>'
        def field(name,caption):
            return '<label>'+e(caption)+'<input required name="'+name+'"></label>'
        def group(title,contents):
            return '<details><summary>'+title+'</summary>'+contents+'</details>'
        stage=view['stage']
        if stage in TRANSITIONS:
            data+=group('Review and admission',control('stage',pick('value',TRANSITIONS[stage])+field('extra','Internal review evidence'),'Record decision'))
        data+=group('Notes and student work','<form method="post" action="/desk/action"><input type="hidden" name="id" value="'+key+'">'+
                    pick('op',['note','plan','feedback','progress','material'])+
                    '<p>Plan, feedback, progress and material are visible to the enrolled student.</p><label>Text<textarea name="value" required maxlength="1200"></textarea></label><button>Save</button></form>')
        data+=group('Estimate tuition',control('quote',field('value','Weeks (Portuguese) or hours (English)')+field('extra','Conditions and exclusions'),'Create review draft'))
        data+=group('Schedule and attendance',control('schedule',field('value','Start with time zone, e.g. 2027-02-01T09:00-03:00')+pick('extra',[60,30,90,120,180]),'Reserve test time')+
                    control('attendance',field('value','Session number')+pick('extra',['present','absent','excused']),'Record outcome'))
        data+=group('Manage appointments',
                    control('move',field('value','Session number')+field('extra','New start with UTC offset'),'Reschedule')+
                    control('cancel',field('value','Session number'),'Cancel reservation')+
                    control('remind',field('value','Session number'),'Draft one reminder'))
        for kind,items in [('doc',DOCS),('mail',MAIL)]:
            options=''.join(f'<option value="{i}">{i} · {e(tr(items[i][0],lang))}</option>' for i in sorted(items)
                            if not (kind=='doc' and i==1 or kind=='mail' and (126<=i<=154 and i!=128)))
            data+=group('Document library' if kind=='doc' else 'Transactional messages',
                f'<form action="/desk/compose" method="get"><input type="hidden" name="id" value="{key}"><input type="hidden" name="kind" value="{kind}"><label>Template<select name="number">{options}</select></label><button>Prepare draft</button></form>')
        for name in ('documents','outbox'):
            panel=''
            for item in view[name]:
                rendition=json.loads(item.pop('rendered'))
                panel+=f'<a href="/desk/print?id={key}&amp;table={name}&amp;number={item["id"]}">Print review copy #{item["id"]}</a>'
                panel+=fields(item)+'<p>'+e(rendition['text']).replace(chr(10),'<br>')+'</p>'
            if name=='outbox':
                panel+=control('review',field('value','Draft number')+pick('extra',['reviewed','cancelled','failed','draft']),'Change review status')
            data+=group(name.title()+' · drafts only',panel or '<p>No drafts.</p>')
        if stage in ACTIVE:data+=control('invite','','Generate a one-hour test login')
    data+='<form method="post" action="/logout"><button>'+T('Sign out|Sair')+'</button></form>'
    return shell(tr('My studies|Meus estudos',lang) if student else 'Request details',data,lang)


def fields(mapping):
    return '<dl>'+''.join(f'<dt><strong>{e(k)}</strong></dt><dd>{e(v)}</dd>' for k,v in mapping.items())+'</dl>'


def handler(site,dbpath,staff):
    site=Path(site).resolve()
    static={str(p.relative_to(site)) for p in site.rglob('*') if p.is_file() and not p.is_symlink()
            and p.resolve().is_relative_to(site) and p.suffix in ('.html','.js','.css','.webp','.woff','.jpg','.png','.xml','.txt','.json')}
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):
            pass

        def reply(self,status,body='',mime='text/html; charset=utf-8',headers=None):
            raw=body if isinstance(body,bytes) else body.encode()
            self.send_response(status)
            self.send_header('Content-Type',mime)
            self.send_header('Content-Length',str(len(raw)))
            self.send_header('Cache-Control','no-store')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('X-Robots-Tag','noindex, nofollow')
            self.send_header('Referrer-Policy','no-referrer')
            if 'Content-Security-Policy' not in (headers or {}):self.send_header('Content-Security-Policy',"default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'")
            for key,value in (headers or {}).items():self.send_header(key,value)
            self.end_headers()
            if self.command!='HEAD':self.wfile.write(raw)

        def redirect(self,path,token=None):
            headers={'Location':path}
            if token is not None:
                headers['Set-Cookie']=f'school={token}; Path=/; Max-Age={3600 if token else 0}; HttpOnly; SameSite=Strict'
            self.reply(303,headers=headers)

        def run(self):
            host=f'127.0.0.1:{self.server.server_port}'
            if self.headers.get('Host')!=host:return self.reply(403)
            url=urlsplit(self.path)
            if url.netloc or url.scheme:return self.reply(400)
            path=url.path
            if self.command in ('GET','HEAD') and path not in ('/desk','/learn','/login','/desk/compose','/desk/print'):
                asset=path.lstrip('/')+('index.html' if path.endswith('/') else '')
                if asset not in static:return self.reply(404,(site/'404.html').read_bytes())
                return self.reply(200,(site/asset).read_bytes(),mimetypes.guess_type(asset)[0] or 'application/octet-stream')
            db=open_db(dbpath)
            try:
                cookie=SimpleCookie(self.headers.get('Cookie','')).get('school')
                token=cookie.value if cookie else ''
                is_staff=hmac.compare_digest(staff,token) if token.isascii() else False
                if self.command=='POST':
                    if self.headers.get('Origin')!='http://'+host:return self.reply(403)
                    size=int(self.headers.get('Content-Length','0'))
                    if not 0<size<=9000:return self.reply(413)
                    raw=self.rfile.read(size).decode()
                    if path in ('/api/english','/api/portuguese'):
                        if self.headers.get_content_type()!='application/json':return self.reply(415)
                        key=intake(db,path.split('/')[-1],json.loads(raw))
                        return self.reply(202,json.dumps(dict(stored=True,id=key)),'application/json')
                    if self.headers.get_content_type()!='application/x-www-form-urlencoded':return self.reply(415)
                    data={k:v[0] for k,v in parse_qs(raw,max_num_fields=18).items()}
                    if path=='/login':
                        value=data['token']
                        if value.isascii() and hmac.compare_digest(staff,value):return self.redirect('/desk',value)
                        student_key(db,value)
                        return self.redirect('/learn',value)
                    if path=='/logout':
                        if token and not is_staff:db.execute('DELETE FROM access WHERE digest=?',(digest(token),))
                        return self.redirect('/login','')
                    if path=='/desk/work' and is_staff:
                        change(db,data['id'],data)
                        return self.redirect('/desk?id='+data['id'])
                    if path=='/learn/work':
                        change(db,student_key(db,token),data,learner=True,authorize=lambda db: student_key(db,token))
                        return self.redirect('/learn')
                    if path=='/desk/compose' and is_staff:
                        key=data.pop('id')
                        compose(db,key,data.pop('kind'),int(data.pop('number')),data)
                        return self.redirect('/desk?id='+key)
                    if path=='/desk/action' and is_staff:
                        key=data['id']
                        if data['op']=='invite':
                            return self.reply(200,shell('Test learner login','<p>Use in another browser profile at /login. Replaces previous access.</p><code>'+issue(db,key)+'</code><p><a href="/desk">All requests</a></p>'))
                        action(db,key,data['op'],data.get('value',''),data.get('extra',''),data.get('reference',''))
                        return self.redirect('/desk?id='+key)
                    if path=='/learn/response':
                        with transaction(db):
                            key=student_key(db,token)
                            if case(db,key)['stage']!='enrolled':raise PermissionError()
                            event(db,key,'response',clean(data['answer'],2,1000))
                        return self.redirect('/learn')
                    return self.reply(403)
                if path=='/login':
                    return self.reply(200,shell('Sign in · Entrar','<form method="post" action="/login"><label>Local access code · Código local<input type="password" name="token" required></label><button>Enter · Entrar</button></form>'))
                if path in ('/desk/compose','/desk/print') and is_staff:
                    q=parse_qs(url.query)
                    key=q['id'][0]
                    number=int(q['number'][0])
                    lang=json.loads(case(db,key)['payload'])['locale']
                    if path=='/desk/print':
                        table=q['table'][0]
                        if table not in ('documents','outbox'):raise ValueError()
                        item=db.execute(f'SELECT rendered FROM {table} WHERE case_id=? AND id=?',(key,number)).fetchone()
                        if not item:raise ValueError()
                        return self.reply(200,json.loads(item[0])['html'],headers={'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
                    kind=q['kind'][0]
                    title,content={'doc':DOCS,'mail':MAIL}[kind][number]
                    names=content.split() if kind=='doc' else ['next','dates','conditions','reference','amount','due','feedback','materials','reason']
                    inputs=''.join(f'<label>{e(tr(FIELDS[n],lang))}<textarea name="{n}" maxlength="500" {"required" if kind=="doc" else ""}></textarea></label>' for n in names)
                    return self.reply(200,shell(tr(title,lang),f'<form method="post" action="/desk/compose"><input type="hidden" name="id" value="{key}"><input type="hidden" name="kind" value="{kind}"><input type="hidden" name="number" value="{number}">{inputs}<button>Save review draft</button></form>',lang))
                if path=='/desk' and is_staff:
                    query=parse_qs(url.query)
                    if 'id' in query:return self.reply(200,private_page(db,query['id'][0],False))
                    return self.reply(200,shell('School desk',desk(db,query)))
                if path=='/learn':
                    return self.reply(200,private_page(db,student_key(db,token),True))
                self.reply(403)
            finally:db.close()

        def do_GET(self):
            try:self.run()
            except PermissionError:self.reply(403,'Access denied')
            except (KeyError,TypeError,ValueError,OverflowError,RecursionError):
                self.reply(422,'Check the fields, record status and time. No change was accepted.')
            except sqlite3.Error:self.reply(503,'Storage unavailable')
        do_POST=do_HEAD=do_GET
    return Handler


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',default=8090,type=int)
    parser.add_argument('--state',type=Path,help='New or existing private test directory outside the repo')
    args=parser.parse_args()
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)
        state=(args.state or folder).resolve()
        if state.is_relative_to(Path(__file__).resolve().parents[1]):
            raise SystemExit('Keep state outside the website checkout')
        state.mkdir(mode=0o700,parents=True,exist_ok=True)
        if state.stat().st_mode & 0o077:raise SystemExit('Use a private mode 700 directory')
        site=folder/'public'
        build(site)
        secret=secrets.token_urlsafe(30)
        with ThreadingHTTPServer(('127.0.0.1',args.port),handler(site,state/'test.sqlite3',secret)) as server:
            print(f'http://127.0.0.1:{server.server_port}/ · /login · staff code for this process: {secret}',flush=True)
            try:server.serve_forever()
            except KeyboardInterrupt:pass
