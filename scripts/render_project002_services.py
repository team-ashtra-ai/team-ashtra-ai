#!/usr/bin/env python3
"""Render static bilingual English-with-Ashlyn service route drafts."""
from __future__ import annotations

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "content/project002/english-services.json"
FACTS = ROOT / "content/project002/business-facts.json"


def esc(value: str) -> str:
    return html.escape(value, quote=True)


def with_parent_links(page: str, locale: str) -> str:
    if locale == "en":
        links = '<a href="/english/about-ashlyn/">About Ashlyn</a><a href="/resources/">Resources</a>'
    else:
        links = '<a href="/pt-br/english/about-ashlyn/">Sobre Ashlyn</a><a href="/pt-br/resources/">Recursos</a>'
    language_switch = '<a class="p2-language"'
    if page.count(language_switch) != 1:
        raise ValueError("Expected exactly one language switch in each generated page")
    return page.replace(language_switch, links + language_switch, 1)


def rate_note(locale: str, facts: dict) -> str:
    rate = facts["shared_rate"]
    amount = esc(str(rate["amount"]))
    minutes = esc(str(rate["duration_minutes"]))
    prefix = "" if locale == "en" else "/pt-br"
    pricing_href = f"{prefix}/english/pricing/"
    if locale == "en":
        label = "Lesson rate"
        detail = f"US${amount} per {minutes}-minute teaching hour."
        note = "An enquiry is not a confirmed lesson. Availability must be confirmed."
        pricing_link = "View pricing details"
    else:
        label = "Valor por aula"
        detail = f"US${amount} por hora-aula de {minutes} minutos."
        note = "O envio de um pedido não confirma uma aula. A disponibilidade depende de confirmação."
        pricing_link = "Ver detalhes de preço"
    return f'''    <aside class="p2-note p2-rate" aria-label="{esc(label)}">
      <strong>{esc(label)}:</strong> {detail} {esc(note)} <a href="{pricing_href}">{esc(pricing_link)}</a>
    </aside>'''


def render_pricing(facts: dict, locale: str) -> str:
    prefix = "" if locale == "en" else "/pt-br"
    route = f"{prefix}/english/pricing/"
    alternate = "/pt-br/english/pricing/" if locale == "en" else "/english/pricing/"
    parent = "/" if locale == "en" else "/pt-br/"
    school = "/study/" if locale == "en" else "/pt-br/study/"
    hub = f"{prefix}/english/"
    lang_attr = "en" if locale == "en" else "pt-BR"
    if locale == "en":
        title = "English lesson pricing"
        description = "The hourly rate and simple arithmetic examples for English with Ashlyn. Lesson requests require confirmation."
        skip, nav, all_schools = "Skip to content", "School and language navigation", "All schools"
        portuguese, school_label = "Portuguese in Brazil", "Portuguese in Brazil"
        hub_label, switch = "English with Ashlyn", "Leia em português"
        rate_label, rate_text = "Lesson rate", "US$25 per 60-minute teaching hour."
        examples_label, duration_label, total_label = "Arithmetic examples", "Teaching hours", "Amount"
        table_caption = "Example calculations at the hourly rate."
        not_package = "These examples multiply the hourly rate. They do not create a package, discount, minimum purchase or expiry."
        booking = "An enquiry is not a booking. A lesson time is confirmed only after the school checks availability and replies."
        footer = "Footer navigation"
    else:
        title = "Preços das aulas de inglês"
        description = "Valor por hora e exemplos de cálculo para o Inglês com Ashlyn. Os pedidos de aula precisam de confirmação."
        skip, nav, all_schools = "Pular para o conteúdo", "Navegação entre escolas e idiomas", "Todas as escolas"
        portuguese, school_label = "Português no Brasil", "Português no Brasil"
        hub_label, switch = "Inglês com Ashlyn", "Read in English"
        rate_label, rate_text = "Valor por aula", "US$25 por hora-aula de 60 minutos."
        examples_label, duration_label, total_label = "Exemplos de cálculo", "Horas de aula", "Valor"
        table_caption = "Cálculos de exemplo com o valor por hora."
        not_package = "Estes exemplos multiplicam o valor por hora. Eles não criam pacote, desconto, compra mínima ou prazo de validade."
        booking = "O envio de um pedido não confirma uma aula. O horário só é confirmado depois que a escola verifica a disponibilidade e responde."
        footer = "Navegação do rodapé"
    amount = facts["shared_rate"]["amount"]
    minutes = facts["shared_rate"]["duration_minutes"]
    rows = "\n".join(
        f"        <tr><th scope=\"row\">{hours}</th><td>{minutes} min</td><td>US${amount * hours}</td></tr>"
        for hours in (1, 5, 10)
    )
    return f'''<!doctype html>
<html lang="{lang_attr}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{esc(title)} | {hub_label} | ASH-TRA</title>
  <meta name="description" content="{esc(description)}">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="https://ash-tra.com{route}">
  <link rel="alternate" hreflang="en" href="https://ash-tra.com/english/pricing/">
  <link rel="alternate" hreflang="pt-BR" href="https://ash-tra.com/pt-br/english/pricing/">
  <link rel="stylesheet" href="/assets/css/site.css?v=20261217-contact-v2">
  <link rel="stylesheet" href="/assets/css/project-002.css">
</head>
<body class="p2-page">
  <a class="p2-skip" href="#main">{esc(skip)}</a>
  <header class="p2-header">
    <a class="p2-brand" href="{parent}" aria-label="{'ASH-TRA home' if locale == 'en' else 'Página inicial da ASH-TRA'}"><img src="/assets/brand/ash-tra-logo.png" alt=""><span>ASH-TRA</span></a>
    <nav class="p2-nav" aria-label="{esc(nav)}">
      <a href="{parent}">{esc(all_schools)}</a><a href="{school}">{esc(portuguese)}</a><a href="{hub}">{esc(hub_label)}</a>
      <a class="p2-language" href="{alternate}" lang="{'pt-BR' if locale == 'en' else 'en'}" hreflang="{'pt-BR' if locale == 'en' else 'en'}">{esc(switch)}</a>
    </nav>
  </header>
  <main class="p2-main" id="main">
    <nav class="p2-breadcrumb" aria-label="{'Breadcrumb' if locale == 'en' else 'Caminho da página'}"><a href="{hub}">{esc(hub_label)}</a> / {esc(title)}</nav>
    <section class="p2-hero" aria-labelledby="page-title">
      <span class="p2-eyebrow">{esc(hub_label)} · {'Adult specialist tuition' if locale == 'en' else 'Aulas especializadas para adultos'}</span>
      <h1 id="page-title">{esc(title)}</h1>
      <p class="p2-lead">{esc(description)}</p>
    </section>
    <section class="p2-section" aria-labelledby="rate-title">
      <h2 id="rate-title">{esc(rate_label)}</h2>
      <p class="p2-intro">{esc(rate_text)}</p>
      <p class="p2-intro">{esc(booking)}</p>
    </section>
    <section class="p2-section" aria-labelledby="examples-title">
      <h2 id="examples-title">{esc(examples_label)}</h2>
      <div class="p2-table-wrap"><table class="p2-table"><caption>{esc(table_caption)}</caption><thead><tr><th scope="col">{esc(duration_label)}</th><th scope="col">{'Each hour' if locale == 'en' else 'Cada hora'}</th><th scope="col">{esc(total_label)}</th></tr></thead><tbody>
{rows}
      </tbody></table></div>
      <p class="p2-intro">{esc(not_package)}</p>
    </section>
    <section class="p2-section"><p><a href="{hub}">{'Back to English with Ashlyn' if locale == 'en' else 'Voltar ao Inglês com Ashlyn'}</a> · <a href="{school}">{esc(school_label)}</a></p></section>
  </main>
  <footer class="p2-footer"><span>{esc(hub_label)} · ASH-TRA</span><nav aria-label="{esc(footer)}"><a href="{parent}">{esc(all_schools)}</a><a href="{hub}">{esc(hub_label)}</a></nav></footer>
</body>
</html>
'''


def render_faq(data: dict, locale: str) -> str:
    prefix = "" if locale == "en" else "/pt-br"
    route = f"{prefix}/english/faq/"
    alternate = "/pt-br/english/faq/" if locale == "en" else "/english/faq/"
    parent = "/" if locale == "en" else "/pt-br/"
    school = "/study/" if locale == "en" else "/pt-br/study/"
    hub = f"{prefix}/english/"
    pricing = f"{prefix}/english/pricing/"
    lang_attr = "en" if locale == "en" else "pt-BR"
    faq = data["faq"]
    title = faq["title"][locale]
    summary = faq["summary"][locale]
    items = "\n".join(
        f'''      <details class="p2-faq-item"><summary>{esc(item["question"][locale])}</summary><p>{esc(item["answer"][locale])}</p></details>'''
        for item in faq["items"]
    )
    if locale == "en":
        skip, nav, all_schools = "Skip to content", "School and language navigation", "All schools"
        portuguese, hub_label, switch = "Portuguese in Brazil", "English with Ashlyn", "Leia em português"
        breadcrumb, footer, pricing_label = "Breadcrumb", "Footer navigation", "View English lesson pricing"
        school_label, back_label = "Portuguese in Brazil", "Back to English with Ashlyn"
    else:
        skip, nav, all_schools = "Pular para o conteúdo", "Navegação entre escolas e idiomas", "Todas as escolas"
        portuguese, hub_label, switch = "Português no Brasil", "Inglês com Ashlyn", "Read in English"
        breadcrumb, footer, pricing_label = "Caminho da página", "Navegação do rodapé", "Ver preços das aulas de inglês"
        school_label, back_label = "Português no Brasil", "Voltar ao Inglês com Ashlyn"
    return f'''<!doctype html>
<html lang="{lang_attr}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{esc(title)} | {hub_label} | ASH-TRA</title>
  <meta name="description" content="{esc(summary)}">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="https://ash-tra.com{route}">
  <link rel="alternate" hreflang="en" href="https://ash-tra.com/english/faq/">
  <link rel="alternate" hreflang="pt-BR" href="https://ash-tra.com/pt-br/english/faq/">
  <link rel="stylesheet" href="/assets/css/site.css?v=20261217-contact-v2">
  <link rel="stylesheet" href="/assets/css/project-002.css">
</head>
<body class="p2-page">
  <a class="p2-skip" href="#main">{esc(skip)}</a>
  <header class="p2-header">
    <a class="p2-brand" href="{parent}" aria-label="{'ASH-TRA home' if locale == 'en' else 'Página inicial da ASH-TRA'}"><img src="/assets/brand/ash-tra-logo.png" alt=""><span>ASH-TRA</span></a>
    <nav class="p2-nav" aria-label="{esc(nav)}"><a href="{parent}">{esc(all_schools)}</a><a href="{school}">{esc(portuguese)}</a><a href="{hub}">{esc(hub_label)}</a><a class="p2-language" href="{alternate}" lang="{'pt-BR' if locale == 'en' else 'en'}" hreflang="{'pt-BR' if locale == 'en' else 'en'}">{esc(switch)}</a></nav>
  </header>
  <main class="p2-main" id="main">
    <nav class="p2-breadcrumb" aria-label="{esc(breadcrumb)}"><a href="{hub}">{esc(hub_label)}</a> / {esc(title)}</nav>
    <section class="p2-hero" aria-labelledby="page-title"><span class="p2-eyebrow">{esc(hub_label)} · {'Adult specialist tuition' if locale == 'en' else 'Aulas especializadas para adultos'}</span><h1 id="page-title">{esc(title)}</h1><p class="p2-lead">{esc(summary)}</p></section>
    <section class="p2-section" aria-label="{esc(title)}">
{items}
    </section>
    <section class="p2-section"><p><a href="{pricing}">{esc(pricing_label)}</a> · <a href="{hub}">{esc(back_label)}</a> · <a href="{school}">{esc(school_label)}</a></p></section>
  </main>
  <footer class="p2-footer"><span>{esc(hub_label)} · ASH-TRA</span><nav aria-label="{esc(footer)}"><a href="{parent}">{esc(all_schools)}</a><a href="{hub}">{esc(hub_label)}</a></nav></footer>
</body>
</html>
'''


def render_about_ashlyn(data: dict, locale: str) -> str:
    prefix = "" if locale == "en" else "/pt-br"
    route = f"{prefix}/english/about-ashlyn/"
    alternate = "/pt-br/english/about-ashlyn/" if locale == "en" else "/english/about-ashlyn/"
    parent = "/" if locale == "en" else "/pt-br/"
    school = "/study/" if locale == "en" else "/pt-br/study/"
    hub = f"{prefix}/english/"
    faq_href = f"{prefix}/english/faq/"
    resources_href = f"{prefix}/english/resources/"
    lang_attr = "en" if locale == "en" else "pt-BR"
    profile = data["about_ashlyn"]
    title = profile["title"][locale]
    summary = profile["summary"][locale]
    intro = profile["intro"][locale]
    note = profile["profile_note"][locale]
    areas_title = profile["areas_title"][locale]
    cards = []
    for service in data["services"]:
        service_title = esc(service["title"][locale])
        service_summary = esc(service["summary"][locale])
        href = f"{prefix}/english/{service['slug']}/"
        cards.append(f'''        <article class="p2-service"><h3><a href="{href}">{service_title}</a></h3><p>{service_summary}</p></article>''')
    card_markup = "\n".join(cards)
    if locale == "en":
        skip, nav, all_schools = "Skip to content", "School and language navigation", "All schools"
        portuguese, hub_label, switch = "Portuguese in Brazil", "English with Ashlyn", "Leia em português"
        breadcrumb, footer, faq_label, resources_label = "Breadcrumb", "Footer navigation", "Read the FAQ", "Browse learning resources"
        school_label, eyebrow = "Portuguese in Brazil", "Adult specialist English tuition"
    else:
        skip, nav, all_schools = "Pular para o conteúdo", "Navegação entre escolas e idiomas", "Todas as escolas"
        portuguese, hub_label, switch = "Português no Brasil", "Inglês com Ashlyn", "Read in English"
        breadcrumb, footer, faq_label, resources_label = "Caminho da página", "Navegação do rodapé", "Leia as perguntas frequentes", "Conheça os recursos de aprendizagem"
        school_label, eyebrow = "Português no Brasil", "Aulas especializadas de inglês para adultos"
    return f'''<!doctype html>
<html lang="{lang_attr}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{esc(title)} | {hub_label} | ASH-TRA</title>
  <meta name="description" content="{esc(summary)}">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="https://ash-tra.com{route}">
  <link rel="alternate" hreflang="en" href="https://ash-tra.com/english/about-ashlyn/">
  <link rel="alternate" hreflang="pt-BR" href="https://ash-tra.com/pt-br/english/about-ashlyn/">
  <link rel="stylesheet" href="/assets/css/site.css?v=20261217-contact-v2">
  <link rel="stylesheet" href="/assets/css/project-002.css">
</head>
<body class="p2-page">
  <a class="p2-skip" href="#main">{esc(skip)}</a>
  <header class="p2-header">
    <a class="p2-brand" href="{parent}" aria-label="{'ASH-TRA home' if locale == 'en' else 'Página inicial da ASH-TRA'}"><img src="/assets/brand/ash-tra-logo.png" alt=""><span>ASH-TRA</span></a>
    <nav class="p2-nav" aria-label="{esc(nav)}"><a href="{parent}">{esc(all_schools)}</a><a href="{school}">{esc(portuguese)}</a><a href="{hub}">{esc(hub_label)}</a><a class="p2-language" href="{alternate}" lang="{'pt-BR' if locale == 'en' else 'en'}" hreflang="{'pt-BR' if locale == 'en' else 'en'}">{esc(switch)}</a></nav>
  </header>
  <main class="p2-main" id="main">
    <nav class="p2-breadcrumb" aria-label="{esc(breadcrumb)}"><a href="{hub}">{esc(hub_label)}</a> / {esc(title)}</nav>
    <section class="p2-hero" aria-labelledby="page-title"><span class="p2-eyebrow">{esc(eyebrow)}</span><h1 id="page-title">{esc(title)}</h1><p class="p2-lead">{esc(summary)}</p><p class="p2-intro">{esc(intro)}</p></section>
    <aside class="p2-note" role="note">{esc(note)}</aside>
    <section class="p2-section" aria-labelledby="areas-title"><h2 id="areas-title">{esc(areas_title)}</h2><div class="p2-service-grid">
{card_markup}
    </div></section>
    <section class="p2-section"><p><a href="{faq_href}">{esc(faq_label)}</a> · <a href="{resources_href}">{esc(resources_label)}</a> · <a href="{hub}">{'Back to English with Ashlyn' if locale == 'en' else 'Voltar ao Inglês com Ashlyn'}</a></p></section>
  </main>
  <footer class="p2-footer"><span>{esc(hub_label)} · ASH-TRA</span><nav aria-label="{esc(footer)}"><a href="{parent}">{esc(all_schools)}</a><a href="{school}">{esc(school_label)}</a><a href="{hub}">{esc(hub_label)}</a></nav></footer>
</body>
</html>
'''


def render_resources(data: dict, locale: str) -> str:
    prefix = "" if locale == "en" else "/pt-br"
    route = f"{prefix}/english/resources/"
    alternate = "/pt-br/english/resources/" if locale == "en" else "/english/resources/"
    parent = "/" if locale == "en" else "/pt-br/"
    school = "/study/" if locale == "en" else "/pt-br/study/"
    hub = f"{prefix}/english/"
    faq_href = f"{prefix}/english/faq/"
    pricing_href = f"{prefix}/english/pricing/"
    lang_attr = "en" if locale == "en" else "pt-BR"
    resources = data["resources"]
    title = resources["title"][locale]
    summary = resources["summary"][locale]
    intro = resources["intro"][locale]
    by_slug = {item["slug"]: item for item in data["services"]}
    sections = []
    for collection in resources["collections"]:
        cards = []
        for slug in collection["slugs"]:
            if slug == "ielts":
                item = data["ielts_overview"]
            else:
                item = by_slug[slug]
            item_title = esc(item["title"][locale])
            item_summary = esc(item["summary"][locale])
            href = f"{prefix}/english/{slug}/"
            cards.append(f'''        <article class="p2-service"><h3><a href="{href}">{item_title}</a></h3><p>{item_summary}</p></article>''')
        card_markup = "\n".join(cards)
        section_title = esc(collection["title"][locale])
        sections.append(f'''    <section class="p2-section" aria-labelledby="resource-{collection['slugs'][0]}">
      <h2 id="resource-{collection['slugs'][0]}">{section_title}</h2>
      <div class="p2-service-grid">
{card_markup}
      </div>
    </section>''')
    sections_markup = "\n".join(sections)
    if locale == "en":
        skip, nav, all_schools = "Skip to content", "School and language navigation", "All schools"
        portuguese, hub_label, switch = "Portuguese in Brazil", "English with Ashlyn", "Leia em português"
        breadcrumb, footer, faq_label, pricing_label = "Breadcrumb", "Footer navigation", "Read the English FAQ", "View lesson pricing"
        back_label, school_label = "Back to English with Ashlyn", "Portuguese in Brazil"
    else:
        skip, nav, all_schools = "Pular para o conteúdo", "Navegação entre escolas e idiomas", "Todas as escolas"
        portuguese, hub_label, switch = "Português no Brasil", "Inglês com Ashlyn", "Read in English"
        breadcrumb, footer, faq_label, pricing_label = "Caminho da página", "Navegação do rodapé", "Leia as perguntas frequentes", "Ver preços das aulas"
        back_label, school_label = "Voltar ao Inglês com Ashlyn", "Português no Brasil"
    return f'''<!doctype html>
<html lang="{lang_attr}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{esc(title)} | {hub_label} | ASH-TRA</title>
  <meta name="description" content="{esc(summary)}">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="https://ash-tra.com{route}">
  <link rel="alternate" hreflang="en" href="https://ash-tra.com/english/resources/">
  <link rel="alternate" hreflang="pt-BR" href="https://ash-tra.com/pt-br/english/resources/">
  <link rel="stylesheet" href="/assets/css/site.css?v=20261217-contact-v2">
  <link rel="stylesheet" href="/assets/css/project-002.css">
</head>
<body class="p2-page">
  <a class="p2-skip" href="#main">{esc(skip)}</a>
  <header class="p2-header">
    <a class="p2-brand" href="{parent}" aria-label="{'ASH-TRA home' if locale == 'en' else 'Página inicial da ASH-TRA'}"><img src="/assets/brand/ash-tra-logo.png" alt=""><span>ASH-TRA</span></a>
    <nav class="p2-nav" aria-label="{esc(nav)}"><a href="{parent}">{esc(all_schools)}</a><a href="{school}">{esc(portuguese)}</a><a href="{hub}">{esc(hub_label)}</a><a class="p2-language" href="{alternate}" lang="{'pt-BR' if locale == 'en' else 'en'}" hreflang="{'pt-BR' if locale == 'en' else 'en'}">{esc(switch)}</a></nav>
  </header>
  <main class="p2-main" id="main">
    <nav class="p2-breadcrumb" aria-label="{esc(breadcrumb)}"><a href="{hub}">{esc(hub_label)}</a> / {esc(title)}</nav>
    <section class="p2-hero" aria-labelledby="page-title"><span class="p2-eyebrow">{esc(hub_label)} · {'Adult specialist tuition' if locale == 'en' else 'Aulas especializadas para adultos'}</span><h1 id="page-title">{esc(title)}</h1><p class="p2-lead">{esc(summary)}</p><p class="p2-intro">{esc(intro)}</p></section>
{sections_markup}
    <section class="p2-section"><p><a href="{faq_href}">{esc(faq_label)}</a> · <a href="{pricing_href}">{esc(pricing_label)}</a> · <a href="{hub}">{esc(back_label)}</a> · <a href="{school}">{esc(school_label)}</a></p></section>
  </main>
  <footer class="p2-footer"><span>{esc(hub_label)} · ASH-TRA</span><nav aria-label="{esc(footer)}"><a href="{parent}">{esc(all_schools)}</a><a href="{hub}">{esc(hub_label)}</a></nav></footer>
</body>
</html>
'''


def render(service: dict, locale: str, facts: dict) -> str:
    other = "pt-BR" if locale == "en" else "en"
    prefix = "" if locale == "en" else "/pt-br"
    route = f"{prefix}/english/{service['slug']}/"
    alternate = f"/pt-br/english/{service['slug']}/" if locale == "en" else f"/english/{service['slug']}/"
    title = service["title"][locale]
    summary = service["summary"][locale]
    lang_attr = "en" if locale == "en" else "pt-BR"
    page_home = f"{prefix}/english/"
    parent = "/" if locale == "en" else "/pt-br/"
    portuguese_school = "/study/" if locale == "en" else "/pt-br/study/"
    language_label = "Leia em português" if locale == "en" else "Read in English"
    schema_title = f"{title} | English with Ashlyn | ASH-TRA"
    items = "\n".join(f"          <li>{esc(item)}</li>" for item in service["areas"][locale])
    pricing = rate_note(locale, facts)
    return f'''<!doctype html>
<html lang="{lang_attr}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{esc(schema_title)}</title>
  <meta name="description" content="{esc(summary)}">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="https://ash-tra.com{route}">
  <link rel="alternate" hreflang="en" href="https://ash-tra.com/english/{service['slug']}/">
  <link rel="alternate" hreflang="pt-BR" href="https://ash-tra.com/pt-br/english/{service['slug']}/">
  <link rel="stylesheet" href="/assets/css/site.css?v=20261217-contact-v2">
  <link rel="stylesheet" href="/assets/css/project-002.css">
</head>
<body class="p2-page">
  <a class="p2-skip" href="#main">{'Skip to content' if locale == 'en' else 'Pular para o conteúdo'}</a>
  <header class="p2-header">
    <a class="p2-brand" href="{parent}" aria-label="{'ASH-TRA home' if locale == 'en' else 'Página inicial da ASH-TRA'}"><img src="/assets/brand/ash-tra-logo.png" alt=""><span>ASH-TRA</span></a>
    <nav class="p2-nav" aria-label="{'School and language navigation' if locale == 'en' else 'Navegação entre escolas e idiomas'}">
      <a href="{parent}">{'All schools' if locale == 'en' else 'Todas as escolas'}</a>
      <a href="{portuguese_school}">{'Português no Brasil' if locale == 'en' else 'Português no Brasil'}</a>
      <a href="{page_home}">{'English with Ashlyn' if locale == 'en' else 'Inglês com Ashlyn'}</a>
      <a class="p2-language" href="{alternate}" lang="{other}" hreflang="{other}">{language_label}</a>
    </nav>
  </header>
  <main class="p2-main" id="main">
    <nav class="p2-breadcrumb" aria-label="{'Breadcrumb' if locale == 'en' else 'Caminho da página'}"><a href="{page_home}">{'English with Ashlyn' if locale == 'en' else 'Inglês com Ashlyn'}</a> / {esc(title)}</nav>
    <section class="p2-hero" aria-labelledby="page-title">
      <span class="p2-eyebrow">{'English with Ashlyn · Adult specialist tuition' if locale == 'en' else 'Inglês com Ashlyn · Aulas especializadas para adultos'}</span>
      <h1 id="page-title">{esc(title)}</h1>
      <p class="p2-lead">{esc(summary)}</p>
    </section>
    <section class="p2-section" aria-labelledby="scope-title">
      <h2 id="scope-title">{'Areas to explore' if locale == 'en' else 'Temas para explorar'}</h2>
      <p class="p2-intro">{'The focus depends on your learning goal and the specific task or context.' if locale == 'en' else 'O foco depende do seu objetivo de aprendizagem e da tarefa ou do contexto específico.'}</p>
      <ul class="check-list">\n{items}\n      </ul>
    </section>
{pricing}
    <section class="p2-section" aria-labelledby="schools-title">
      <h2 id="schools-title">{'Explore both ASH-TRA schools' if locale == 'en' else 'Conheça as duas escolas ASH-TRA'}</h2>
      <p class="p2-intro">{'This page is part of English with Ashlyn. The Brazilian Portuguese school has its own programme and routes.' if locale == 'en' else 'Esta página faz parte do Inglês com Ashlyn. A escola de português brasileiro tem seu próprio programa e suas próprias páginas.'}</p>
      <p><a href="{page_home}">{'Back to English with Ashlyn' if locale == 'en' else 'Voltar ao Inglês com Ashlyn'}</a> · <a href="{portuguese_school}">{'Portuguese in Brazil' if locale == 'en' else 'Português no Brasil'}</a></p>
    </section>
  </main>
  <footer class="p2-footer"><span>English with Ashlyn · ASH-TRA</span><nav aria-label="{'Footer navigation' if locale == 'en' else 'Navegação do rodapé'}"><a href="{parent}">{'All schools' if locale == 'en' else 'Todas as escolas'}</a><a href="{page_home}">{'English with Ashlyn' if locale == 'en' else 'Inglês com Ashlyn'}</a></nav></footer>
</body>
</html>
'''


def render_ielts_overview(data: dict, locale: str, facts: dict) -> str:
    other = "pt-BR" if locale == "en" else "en"
    prefix = "" if locale == "en" else "/pt-br"
    route = f"{prefix}/english/ielts/"
    alternate = f"/pt-br/english/ielts/" if locale == "en" else "/english/ielts/"
    page_home = f"{prefix}/english/"
    parent = "/" if locale == "en" else "/pt-br/"
    portuguese_school = "/study/" if locale == "en" else "/pt-br/study/"
    overview = data["ielts_overview"]
    title = overview["title"][locale]
    summary = overview["summary"][locale]
    lang_attr = "en" if locale == "en" else "pt-BR"
    language_label = "Leia em português" if locale == "en" else "Read in English"
    skip = "Skip to content" if locale == "en" else "Pular para o conteúdo"
    parent_label = "All schools" if locale == "en" else "Todas as escolas"
    school_label = "Portuguese in Brazil" if locale == "en" else "Português no Brasil"
    hub_label = "English with Ashlyn" if locale == "en" else "Inglês com Ashlyn"
    nav_label = "School and language navigation" if locale == "en" else "Navegação entre escolas e idiomas"
    breadcrumb_label = "Breadcrumb" if locale == "en" else "Caminho da página"
    scope_title = "Choose a preparation area" if locale == "en" else "Escolha uma área de preparação"
    area_intro = "Explore preparation areas for IELTS Speaking and IELTS Writing." if locale == "en" else "Conheça as áreas de preparação para IELTS Speaking e IELTS Writing."
    back_label = "Back to English with Ashlyn" if locale == "en" else "Voltar ao Inglês com Ashlyn"
    school_link_label = "Portuguese in Brazil" if locale == "en" else "Português no Brasil"
    footer_label = "Footer navigation" if locale == "en" else "Navegação do rodapé"
    cards = []
    for slug in ("ielts-speaking", "ielts-writing"):
        service = next(item for item in data["services"] if item["slug"] == slug)
        title_text = esc(service["title"][locale])
        summary_text = esc(service["summary"][locale])
        href = f"{prefix}/english/{slug}/"
        cards.append(f'''        <article class="p2-service"><h3><a href="{href}">{title_text}</a></h3><p>{summary_text}</p></article>''')
    card_markup = "\n".join(cards)
    pricing = rate_note(locale, facts)
    return f'''<!doctype html>
<html lang="{lang_attr}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{esc(title)} | {hub_label} | ASH-TRA</title>
  <meta name="description" content="{esc(summary)}">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="https://ash-tra.com{route}">
  <link rel="alternate" hreflang="en" href="https://ash-tra.com/english/ielts/">
  <link rel="alternate" hreflang="pt-BR" href="https://ash-tra.com/pt-br/english/ielts/">
  <link rel="stylesheet" href="/assets/css/site.css?v=20261217-contact-v2">
  <link rel="stylesheet" href="/assets/css/project-002.css">
</head>
<body class="p2-page">
  <a class="p2-skip" href="#main">{skip}</a>
  <header class="p2-header">
    <a class="p2-brand" href="{parent}" aria-label="{'ASH-TRA home' if locale == 'en' else 'Página inicial da ASH-TRA'}"><img src="/assets/brand/ash-tra-logo.png" alt=""><span>ASH-TRA</span></a>
    <nav class="p2-nav" aria-label="{nav_label}">
      <a href="{parent}">{parent_label}</a><a href="{portuguese_school}">{school_label}</a><a href="{page_home}">{hub_label}</a>
      <a class="p2-language" href="{alternate}" lang="{other}" hreflang="{other}">{language_label}</a>
    </nav>
  </header>
  <main class="p2-main" id="main">
    <nav class="p2-breadcrumb" aria-label="{breadcrumb_label}"><a href="{page_home}">{hub_label}</a> / {esc(title)}</nav>
    <section class="p2-hero" aria-labelledby="page-title">
      <span class="p2-eyebrow">{'English with Ashlyn · Adult specialist tuition' if locale == 'en' else 'Inglês com Ashlyn · Aulas especializadas para adultos'}</span>
      <h1 id="page-title">{esc(title)}</h1>
      <p class="p2-lead">{esc(summary)}</p>
    </section>
    <section class="p2-section" aria-labelledby="scope-title">
      <h2 id="scope-title">{scope_title}</h2>
      <p class="p2-intro">{area_intro}</p>
      <div class="p2-service-grid">
{card_markup}
      </div>
    </section>
{pricing}
    <section class="p2-section" aria-labelledby="schools-title">
      <h2 id="schools-title">{'Explore both ASH-TRA schools' if locale == 'en' else 'Conheça as duas escolas ASH-TRA'}</h2>
      <p class="p2-intro">{'IELTS preparation is part of English with Ashlyn. The Brazilian Portuguese school has its own programme and routes.' if locale == 'en' else 'A preparação para IELTS faz parte do Inglês com Ashlyn. A escola de português brasileiro tem seu próprio programa e suas próprias páginas.'}</p>
      <p><a href="{page_home}">{back_label}</a> · <a href="{portuguese_school}">{school_link_label}</a></p>
    </section>
  </main>
  <footer class="p2-footer"><span>{hub_label} · ASH-TRA</span><nav aria-label="{footer_label}"><a href="{parent}">{parent_label}</a><a href="{page_home}">{hub_label}</a></nav></footer>
</body>
</html>
'''


def main() -> None:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    facts = json.loads(FACTS.read_text(encoding="utf-8"))
    for service in data["services"]:
        for locale in ("en", "pt-BR"):
            prefix = "" if locale == "en" else "pt-br/"
            output = ROOT / prefix / "english" / service["slug"] / "index.html"
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_text(with_parent_links(render(service, locale, facts), locale), encoding="utf-8")
    for locale in ("en", "pt-BR"):
        prefix = "" if locale == "en" else "pt-br/"
        output = ROOT / prefix / "english" / "about-ashlyn" / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(with_parent_links(render_about_ashlyn(data, locale), locale), encoding="utf-8")
        output = ROOT / prefix / "english" / "ielts" / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(with_parent_links(render_ielts_overview(data, locale, facts), locale), encoding="utf-8")
        output = ROOT / prefix / "english" / "pricing" / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(with_parent_links(render_pricing(facts, locale), locale), encoding="utf-8")
        output = ROOT / prefix / "english" / "faq" / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(with_parent_links(render_faq(data, locale), locale), encoding="utf-8")
        output = ROOT / prefix / "english" / "resources" / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(with_parent_links(render_resources(data, locale), locale), encoding="utf-8")
    print(f"Rendered {len(data['services']) * 2 + 10} pages from Project 002 service, profile, pricing, FAQ and resource sources")


if __name__ == "__main__":
    main()
