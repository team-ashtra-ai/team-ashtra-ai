#!/usr/bin/env python3
"""Create concise, noindex draft pages for supported routes described by the master navigation."""
from __future__ import annotations

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "content/project002/navigation.json").read_text(encoding="utf-8"))


def esc(value: str) -> str:
    return html.escape(value, quote=True)


def page_copy(route: dict) -> tuple[str, str, str, str]:
    path = route["path"]
    label = route["labels"][-1]
    group = route["groups"][0] if route["groups"] else route["sections"][0]
    if path.startswith("/english/"):
        school, parent, eyebrow = "English with Ashlyn", "/english/", "English school"
        intro = f"Explore {label.lower()} as a focused English learning goal. A first conversation helps clarify your context and what kind of support may fit."
        detail = "The school reviews your goals and confirms current availability and written terms before any lesson or programme is booked."
    elif path.startswith("/portuguese/"):
        school, parent, eyebrow = "Brazilian Portuguese", "/study/", "Portuguese school"
        intro = f"Explore {label.lower()} in the context of Brazilian Portuguese learning. Start with your goals, current level and the situations you want to handle."
        detail = "A person reviews your request and discusses suitable next steps. Current availability and programme terms are confirmed in writing before enrolment."
    elif path.startswith("/about/") or path.startswith("/school/"):
        school, parent, eyebrow = "ASH-TRA", "/about/", "Organisation and education"
        intro = f"Learn how ASH-TRA approaches {label.lower()} across its English and Brazilian Portuguese schools."
        detail = "This overview connects the organisation's educational purpose with the learner experience. School-specific information is available from the English and Portuguese school pages."
    elif path.startswith("/admissions/") or path.startswith("/enrolment/"):
        school, parent, eyebrow = "ASH-TRA", "/process/", "Admissions"
        intro = f"Understand the {label.lower()} step and the questions to resolve before you make a study decision."
        detail = "A person reviews each request. Requirements, availability, programme details and any applicable charges are confirmed in writing; an enquiry does not reserve a place."
    elif path.startswith("/courses/") or path.startswith("/examinations/") or path in {"/assessment/", "/placement/", "/proficiency/", "/cefr/"}:
        school, parent, eyebrow = "ASH-TRA", "/courses/", "Learning goals"
        intro = f"Explore {label.lower()} as a learning goal and discuss how it relates to your current level and plans."
        detail = "The school can explain current options after learning about your needs. This page does not publish lesson plans, exercises, quizzes or public teaching materials."
        if "ielts" in path.lower() or "celpe-bras" in path.lower():
            detail = "ASH-TRA offers preparation support only. It does not administer official examinations, issue official results or guarantee an outcome."
    elif path.startswith("/policies/"):
        school, parent, eyebrow = "ASH-TRA", "/terms/", "Policies"
        intro = f"Review the {label.lower()} topic and check the written terms that apply to your own arrangement."
        detail = "The signed written agreement and applicable law control individual commitments. Contact the school if you need clarification before deciding."
    else:
        school, parent, eyebrow = "ASH-TRA", "/", "Information"
        intro = f"Find information about {label.lower()} at ASH-TRA and identify the right next step for your question."
        detail = "A person can review your request and explain current options. Availability and any programme details are confirmed in writing."
    if "immigration" in path.lower() or "residen" in path.lower() or "naturalisation" in path.lower():
        detail += " ASH-TRA provides language education, not immigration legal advice or representation."
    return school, parent, eyebrow, intro + " " + detail


def render(route: dict) -> str:
    path = route["path"]
    title = route["labels"][-1]
    school, parent, eyebrow, copy = page_copy(route)
    group = route["groups"][0] if route["groups"] else "Information"
    description = f"{title} information from ASH-TRA. Discuss your goals and confirm current details in writing."
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)} | ASH-TRA</title><meta name="description" content="{esc(description)}"><meta name="robots" content="noindex,follow">
<link rel="canonical" href="https://ash-tra.com{esc(path)}"><link rel="stylesheet" href="/assets/css/site.css"><link rel="stylesheet" href="/assets/css/project-002.css"></head>
<body class="p2-page"><a class="p2-skip" href="#main">Skip to content</a><div data-site-header></div>
<main class="p2-main" id="main"><nav class="p2-breadcrumb" aria-label="Breadcrumb"><a href="{esc(parent)}">{esc(school)}</a> / {esc(title)}</nav>
<section class="p2-hero" aria-labelledby="page-title"><span class="p2-eyebrow">{esc(eyebrow)} · {esc(group)}</span><h1 id="page-title">{esc(title)}</h1><p class="p2-lead">{esc(copy)}</p></section>
<section class="p2-section"><h2>About {esc(title.lower())}</h2><p class="p2-intro">This page gives a concise introduction to {esc(title.lower())} within ASH-TRA's navigation. It helps you find related school information and prepare questions for a person.</p></section>
<section class="p2-section"><h2>Discuss your next step</h2><p class="p2-intro">Tell us your goal and any important context. We will explain current options, confirm availability and share the relevant details in writing.</p><p><a class="button button--primary" href="/contact/">Contact ASH-TRA</a> <a class="button button--secondary" href="/prices/">View pricing</a></p></section>
<section class="p2-section"><p><a href="{esc(parent)}">Explore {esc(school)}</a> · <a href="/english/">English with Ashlyn</a> · <a href="/study/">Brazilian Portuguese</a></p></section>
</main><div data-site-footer></div><script src="/assets/js/site-config.js"></script><script src="/assets/js/site.js" defer></script></body></html>
'''

created = 0
for route in CONFIG["routes"]:
    if route["disposition"] != "planned_route_missing":
        continue
    output = ROOT / Path(route["path"].strip("/")) / "index.html"
    if output.exists():
        continue
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(render(route), encoding="utf-8")
    created += 1
print(f"Created {created} concise noindex route drafts from the master navigation labels.")
