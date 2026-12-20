#!/usr/bin/env python3
"""Convert the supplied master navigation into a route and section register."""
from __future__ import annotations

import csv
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/ASH-TRA-Master-Navigation.md"
source_text = SOURCE.read_text(encoding="utf-8")
sections: list[dict] = []
current = None
for line in source_text.splitlines():
    heading = re.match(r"^(#{2,4})\s+(.+?)\s*$", line)
    if heading:
        level, title = len(heading.group(1)), heading.group(2)
        if level == 2:
            current = {"title": title, "routes": [], "groups": []}
            sections.append(current)
        elif current is not None:
            current["groups"].append({"title": title, "routes": []})
        continue
    entry = re.search(r"\[([^\]]+)\]\s*(?:→|—)\s*`(/[^`]+)`", line)
    if not entry:
        entry = re.search(r"[-|]\s*([^—|]+?)\s*—\s*`(/[^`]+)`", line)
    if not entry or current is None:
        continue
    label, path = entry.groups()
    path = path.strip()
    if not path.endswith("/") and not re.search(r"\.[a-zA-Z0-9]+$", path):
        path += "/"
    item = {"label": label.strip(), "path": path}
    if current["groups"]:
        current["groups"][-1]["routes"].append(item)
    else:
        current["routes"].append(item)

by_path: dict[str, dict] = defaultdict(lambda: {"path": "", "labels": [], "sections": [], "groups": []})
for section in sections:
    for item in section["routes"]:
        route = by_path[item["path"]]
        route["path"] = item["path"]
        if item["label"] not in route["labels"]:
            route["labels"].append(item["label"])
        if section["title"] not in route["sections"]:
            route["sections"].append(section["title"])
        if "Primary" not in item.get("group", "") and section["title"] in ("04. About mega menu", "05. English mega menu", "06. Portuguese mega menu", "07. Courses mega menu", "08. Admissions mega menu", "09. Pricing dropdown", "10. Contact dropdown", "16. Footer directory"):
            for group in section["groups"]:
                if item in group["routes"] and group["title"] not in route["groups"]:
                    route["groups"].append(group["title"])

# Four inline utility/account links do not use the same bullet syntax as the other routes.
inline_labels = {"/english/cambridge/": "Cambridge", "/english/toefl/": "TOEFL", "/portal/reset-password/": "Recover", "/search/": "Search"}
for raw_path in re.findall(r"`(/[^`]+)`", source_text):
    path = raw_path if raw_path.endswith("/") or re.search(r"\.[a-zA-Z0-9]+$", raw_path) else raw_path + "/"
    if path not in by_path:
        label = inline_labels.get(path, path.strip("/").split("/")[-1].replace("-", " ").title())
        by_path[path] = {"path": path, "labels": [label], "sections": ["Architecture route"], "groups": []}
by_path["/"] = {"path": "/", "labels": ["ASH-TRA"], "sections": ["Primary navigation", "Footer directory"], "groups": []}

redirects: dict[str, str] = {}
for line in (ROOT / "_redirects").read_text(encoding="utf-8").splitlines():
    fields = line.split()
    if len(fields) >= 2 and not fields[0].startswith("#") and "*" not in fields[0]:
        redirects[fields[0]] = fields[1]
private_prefixes = ("/portal/", "/students/", "/checkout/", "/payment/", "/booking/", "/application/", "/enrolment/", "/submission/", "/email/")
retired = {"/english/cambridge/", "/english/toefl/"}
public_teaching = {"/resources/learning-guides/", "/resources/grammar/", "/resources/vocabulary/", "/resources/pronunciation/", "/resources/writing/", "/resources/speaking/", "/resources/listening/", "/resources/reading/", "/resources/free/", "/resources/exercises/", "/resources/sample-exams/", "/resources/videos/", "/exam-resources/", "/mock-exams/"}
hold_exact = {"/403/", "/404/", "/500/", "/maintenance/", "/newsletter/confirmation/", "/newsletter/unsubscribe/", "/exam-registration/", "/exam-results/", "/search/", "/status/", "/verify/", "/sitemap/"}
hold_fragments = (
    "/accreditation/", "/awards/", "/partners/", "/careers/", "/case-studies/", "/portfolio/", "/success-stories/", "/testimonials/", "/reviews/", "/qualifications/", "/school/teachers/", "/about/team/", "/about/leadership/",
    "/scholarships/", "/packages/", "/payment-plans/", "/courses/groups/", "/courses/classroom/", "/courses/corporate/", "/trial/", "/availability/", "/schedules/", "/calendar/", "/orientation/", "/events/", "/news/", "/newsletter/", "/workshops/", "/webinars/", "/downloads/", "/articles/", "/knowledge/", "/guides/", "/media/", "/english/ielts/mocks/", "/certificates/", "/portuguese/certificates/"
)
for path, route in by_path.items():
    file_path = ROOT / Path(path.strip("/")) / "index.html" if path != "/" else ROOT / "index.html"
    exists = file_path.is_file()
    redirect_target = redirects.get(path)
    alias_exists = bool(redirect_target and (ROOT / Path(redirect_target.strip("/")) / "index.html").is_file())
    if path in retired:
        disposition = "excluded_unsupported_exam"
    elif path.startswith(private_prefixes):
        disposition = "private_or_contextual"
    elif path in public_teaching:
        disposition = "remove_public_teaching_material"
    elif exists and '<meta name="robots" content="noindex,follow">' in file_path.read_text(encoding="utf-8", errors="ignore"):
        disposition = "generated_concise_draft"
    elif exists:
        disposition = "existing_route_review_copy"
    elif alias_exists:
        disposition = "implemented_redirect"
    elif path in hold_exact or any(fragment in path for fragment in hold_fragments):
        disposition = "held_unverified_or_contextual"
    else:
        disposition = "planned_route_missing"
    route.update(exists=exists, has_destination=exists or alias_exists, disposition=disposition)

# Keep the visible menu on routes that exist or redirect to an existing canonical destination.
def available(items: list[dict]) -> list[dict]:
    return [item for item in items if by_path.get(item["path"], {}).get("has_destination")]

def section(title: str) -> dict:
    return next(item for item in sections if item["title"] == title)

def groups_for(title: str) -> list[dict]:
    output = []
    for group in section(title)["groups"]:
        links = available(group["routes"])
        if links:
            output.append({"title": group["title"], "links": links})
    return output

about_groups = groups_for("04. About mega menu")
english_groups = groups_for("05. English mega menu")
portuguese_groups = groups_for("06. Portuguese mega menu")
courses_groups = groups_for("07. Courses mega menu")
admissions_groups = groups_for("08. Admissions mega menu")
pricing_groups = groups_for("09. Pricing dropdown")
contact_groups = groups_for("10. Contact dropdown")
primary = [
    {"label": "About", "path": "/about/", "groups": about_groups},
    {"label": "English", "path": "/english/", "groups": english_groups},
    {"label": "Portuguese", "path": "/portuguese/", "groups": portuguese_groups},
    {"label": "Courses", "path": "/courses/", "groups": courses_groups},
    {"label": "Admissions", "path": "/admissions/", "groups": admissions_groups},
    {"label": "Pricing", "path": "/pricing/", "groups": pricing_groups},
    {"label": "Contact", "path": "/contact/", "groups": contact_groups},
    {"label": "Book", "path": "/book/", "cta": True},
]
footer_groups = groups_for("16. Footer directory")
ui = {
    "announcement": {"id": "master-navigation-v1", "message": "Two language schools, one place to begin.", "label": "Explore ASH-TRA", "href": "/", "starts_at": None, "expires_at": None, "foreground": "#eef3fa", "background": "#172235"},
    "utility": {"schools": available([{"label": "ASH-TRA", "path": "/"}, {"label": "English", "path": "/english/"}, {"label": "Portuguese", "path": "/portuguese/"}]), "links": available([{"label": "Help", "path": "/faq/"}, {"label": "Verify", "path": "/verify/"}, {"label": "Search", "path": "/search/"}, {"label": "Language", "path": "/language/"}])},
    "primary": primary,
    "prefooter": available([{"label": "English", "path": "/english/"}, {"label": "Portuguese", "path": "/portuguese/"}, {"label": "Explore courses", "path": "/courses/"}, {"label": "Book", "path": "/book/"}]),
    "footer_groups": footer_groups,
}

routes = sorted(by_path.values(), key=lambda item: item["path"])
out = {"schema_version": 1, "source": "docs/ASH-TRA-Master-Navigation.md", "route_count": len(routes), "sections": sections, "routes": routes, "ui": ui}
(ROOT / "content/project002/navigation.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
with (ROOT / "docs/project002-navigation-reconciliation.csv").open("w", newline="", encoding="utf-8") as handle:
    writer = csv.writer(handle, lineterminator="\n")
    writer.writerow(["path", "labels", "source sections", "source groups", "repository route exists", "disposition"])
    for route in routes:
        writer.writerow([route["path"], "; ".join(route["labels"]), "; ".join(route["sections"]), "; ".join(route["groups"]), "yes" if route["exists"] else "no", route["disposition"]])
from collections import Counter
print("routes", len(routes), "sections", len(sections), "groups", sum(len(item["groups"]) for item in sections))
print(Counter(route["disposition"] for route in routes))
