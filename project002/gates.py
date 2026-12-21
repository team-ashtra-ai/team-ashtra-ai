"""Render only the signed-out form. Account data is never a build input."""
import json
from html import escape
from string import Template
from lxml import html
from bilingual import plate
from illustrations import print_node
from navigation import HERE, BRAND, header, footer

def markup(node):
    return html.tostring(node, encoding='unicode')

def publish(out, routes):
    entries = json.loads((HERE/'gates.json').read_text())
    form = Template((HERE/'gate.html').read_text())
    campus = Template((HERE/'campus-photo.html').read_text())
    logout = '<button type="button" id="logout" hidden>Sign out</button>'
    language = '<button type="button" id="language" class="campus-language" lang="pt-BR">Português</button>'
    for key, row in entries.items():
        route = '/campus/' if key == 'campus' else routes[int(key)]
        title, description = escape(row['title']), escape(row['description'])
        page_title = 'Campus · ASH-TRA' if key == 'campus' else title+' · ASH-TRA Campus'
        attrs = '' if key == 'campus' else f' data-entry="{escape(row["entry"])}" data-brief="{key}"'
        styles = ['/campus/campus.css']
        scripts = ['/campus/campus.js']
        bottom = ''
        if row['entry'] in ('login','register','reset'):
            top = html.fromstring(header('parent'))
            accountbar = top.xpath('.//nav[@class="at-accountbar"]/div')
            if accountbar:
                accountbar[0].append(html.fromstring(logout))
            else:
                # The current masthead places student access inside the utility
                # bar. Keep the private Campus control attached to that menu.
                account = top.xpath('.//details[contains(concat(" ",normalize-space(@class)," ")," at-account ")]/div')
                if account:
                    account[0].append(html.fromstring(logout))
            picker = top.xpath('.//a[@data-reading-switch]')[0]
            picker.getparent().replace(picker, html.fromstring(language))
            top, bottom = markup(top), footer('')
            styles.extend(['/school.css','/prospectus.css','/navigation.css'])
            scripts.append('/navigation.js')
        else:
            top = (f'<header><a href="/" class="campus-home"><img src="{BRAND["masthead"]}" '
                   f'alt="" width="48" height="48">ASH-TRA</a><span>Campus</span>{language}{logout}</header>')
            if row['scene']:
                styles.append('/assets/brand/illustrations/prints.css')
        if row['scene']:
            frame = print_node(row['scene'], 'gate-print', eager=True)
            art = '<figure class="gate-art" aria-hidden="true">'+markup(frame)+'</figure>'
        else:
            art = campus.substitute(photo=markup(plate('longroom', narrow=True)))
        content = form.substitute(title=title, description=description, email=escape(BRAND['email']), art=art)
        links = ''.join(f'<link rel="stylesheet" href="{path}">' for path in styles)
        actions = ''.join(f'<script defer src="{path}"></script>' for path in scripts)
        page = out/route.strip('/')/'index.html'
        page.parent.mkdir(parents=True, exist_ok=True)
        page.write_text(f'''<!doctype html>
<html lang="en"{attrs}><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>{page_title}</title><meta name="description" content="{description}">
<link rel="canonical" href="{BRAND['site']}{route}">
<link rel="icon" href="/assets/brand/symbols/parent-tab.svg"><meta name="theme-color" content="#17141C">
{links}{actions}</head>
<body id="top"><a href="#main" id="skip-campus">Skip to content</a>
{top}{content}{bottom}</body></html>''')
