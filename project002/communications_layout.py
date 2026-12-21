"""Shared ASH-TRA communications styling, including printable review documents."""
import json
from pathlib import Path
from html import escape
from catalog import PROVIDER

BRAND = json.loads(Path(__file__).with_name("communications_brand.json").read_text())
def identity(school, lang):
    b=BRAND["schools"][school].copy()
    b["name"]=b["name"][lang]
    b["email_logo"]=BRAND["site"]+"/assets/brand/email/"+school+".png"
    return b

def masthead(b,lang):
    return (f'<header style="background:{b["night"]};color:{b["paper"]};padding:24px 28px;border-bottom:4px solid {b["accent"]}">'
            f'<img src="{b["email_logo"]}" alt="" width="48" height="48" style="vertical-align:middle;object-fit:contain"> '
            f'<strong style="font:normal 25px Georgia,serif">{escape(b["name"])}</strong>'
            f'<p style="font:14px Arial,sans-serif;color:{b["paper"]};margin:12px 0 0">{BRAND["tagline"][lang]}</p></header>')

def footer(b,lang):
    return (f'<footer style="border-top:1px solid {b["accent"]};padding:20px 28px;font:13px/1.6 Arial,sans-serif;color:{b["ink"]}">'
            f'{escape(PROVIDER)}<br><a style="color:inherit" href="mailto:{BRAND["email"]}">{BRAND["email"]}</a>'
            f' · <a style="color:inherit" href="{BRAND["site"]}">ash-tra.com</a></footer>')

def layout(title,lang,school,body,document=False):
    b=identity(school,lang)
    print_css=('''<style>@page{size:A4;margin:16mm} @media print{body{background:white!important;margin:0!important}main{max-width:none!important;border:none!important}header,footer{print-color-adjust:exact;-webkit-print-color-adjust:exact}tr{break-inside:avoid}h1{break-after:avoid}}</style>''' if document else '')
    return (f'<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)}</title>{print_css}</head>'
            f'<body style="margin:0;background:{b["paper"]};color:{b["ink"]};font:16px/1.65 Arial,sans-serif">'
            f'<main style="max-width:{"760" if document else "620"}px;margin:0 auto;background:#fff">'
            +masthead(b,lang)+f'<section style="padding:28px"><h1 style="font:normal 32px/1.2 Georgia,serif;margin:0 0 24px;color:{b["ink"]}">{escape(title)}</h1>'
            +body+'</section>'+footer(b,lang)+'</main></body></html>')

def review_body(lines,pairs,document):
    body=''.join(f'<p style="margin:0 0 16px;overflow-wrap:anywhere">{escape(line)}</p>' for line in lines)
    if pairs:
        body+='<table style="width:100%;border-collapse:collapse;font-size:15px">'
        for label,value in pairs:
            body+=f'<tr><th scope="row" style="text-align:left;vertical-align:top;padding:10px 12px 10px 0;border-bottom:1px solid #ccc">{escape(label)}</th><td style="padding:10px 0;border-bottom:1px solid #ccc;white-space:pre-wrap;overflow-wrap:anywhere">{escape(value)}</td></tr>'
        body+='</table>'
    return body
