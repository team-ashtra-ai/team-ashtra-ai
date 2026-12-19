"""Prepare a separate, no-index form build. No deployment or external calls."""
import argparse
import re
from pathlib import Path
from build import build, HERE
from catalog import tr

HOST = 'https://girhytnjqizlklfpynkk.supabase.co'
CHALLENGE = 'https://challenges.cloudflare.com'


def prepare(out, public_key=None):
    if public_key is not None and not re.fullmatch(r'[0-9A-Za-z_-]{16,64}',public_key):
        raise ValueError('Expected a public Turnstile site key')
    build(out)
    connected=bool(public_key)
    mode='hq' if connected else 'synthetic'
    count=0
    for path in out.rglob('index.html'):
        body=path.read_text()
        lang='pt-BR' if path.relative_to(out).parts[0]=='pt-br' else 'en'
        T=lambda pair:tr(pair,lang)
        if '<form method="post" action="/api/' in body:
            count+=1
            body=body.replace('<form method="post"',f'<form data-transport="{mode}" method="post"')
            message=T('Use fictional data and an @example.org address. Requests are stored on this computer for staff testing only.|Use dados fictícios e um e-mail @example.org. Os pedidos ficam neste computador apenas para testes da equipe.')
            if connected:
                for name in ('name','email'):
                    body,n=re.subn(f'(<input name="{name}" [^>]*autocomplete=")off"',lambda m:m[1]+name+'"',body)
                    if n!=1:raise ValueError('Unexpected autofill control')
                message=T('Send your request to ASH-TRA for review. We use Cloudflare Turnstile to prevent spam and Supabase to store requests. A reply is needed to confirm any time or place.|Envie o pedido para análise da ASH-TRA. Usamos o Cloudflare Turnstile para evitar spam e o Supabase para guardar as solicitações. Aguarde a confirmação de horário ou vaga.')
                body=body.replace('<button type="submit"',f'<div class="cf-turnstile" data-size="flexible" data-sitekey="{public_key}"></div><button type="submit"')
                body=body.replace('</head>',f'<script src="{CHALLENGE}/turnstile/v0/api.js" defer></script></head>')
            body,n=re.subn(r'(<form [^>]+>\s*<p class="notice">)[^<]+',lambda m:m[1]+message,body)
            if n!=1:raise ValueError('Missing form notice')
            body=body.replace(T('Enable JavaScript to review your draft.|Ative o JavaScript para conferir seu rascunho.'),T('Enable JavaScript to continue.|Ative o JavaScript para continuar.'))
        if connected and path.parent.name=='privacy':
            body=body.replace(T('Use fictional details in this preview. You can review a draft on your device without sending it to the school.|Nesta prévia, use dados fictícios. Você pode conferir o rascunho no próprio aparelho sem enviá-lo à escola.'),T('Cloudflare Turnstile checks requests for spam. When you submit a form, Supabase stores your request for ASH-TRA. We use Resend for school email.|O Cloudflare Turnstile verifica se há spam. Ao enviar o formulário, seu pedido é registrado no Supabase para a ASH-TRA. Usamos o Resend para e-mails da escola.'))
        path.write_text(body)
    if count!=8:raise ValueError('Check the form inventory')
    if connected:
        headers=out/'_headers'
        headers.write_text(headers.read_text().replace("default-src 'self';",f"default-src 'self'; script-src 'self' {CHALLENGE}; frame-src {CHALLENGE}; connect-src 'self' {HOST} {CHALLENGE};"))
        js=out/'school.js'
        js.write_text((HERE/'intake.js').read_text()+'\n'+js.read_text())


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--public-site-key',required=True)
    args=parser.parse_args()
    prepare(args.output,args.public_site_key)
