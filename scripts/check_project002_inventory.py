#!/usr/bin/env python3
"""Validate the reconciliation and information-architecture registers.

This is a read-only planning regression, not a website crawl or release gate.
Run from any directory: python3 scripts/check_project002_inventory.py
"""
from collections import Counter
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ID = r"(?:A\d{2}|P\d{2}|E\d{3})"
CLASSIFICATIONS = {
    "Destination", "Section", "Link", "Verify", "Later",
    "Protect", "State", "Guide", "Action",
}
EXPECTED_IDS = {
    *(f"A{i:02}" for i in range(1, 29)),
    *(f"P{i:02}" for i in range(1, 85)),
    *(f"E{i:03}" for i in range(1, 124)),
}


def verify(xml, reconciliation, architecture):
    errors = []
    sitemap_urls = [
        el.text.strip() for el in ET.fromstring(xml).iter()
        if el.tag.rsplit("}", 1)[-1] == "loc" and el.text
    ]
    protected = re.findall(r"^- (https://ash-tra\.com/\S*)$", reconciliation, re.M)
    for label, urls in (("sitemap", sitemap_urls), ("protected URLs", protected)):
        if len(urls) != len(set(urls)):
            errors.append(f"Duplicate {label}")
        if len(urls) != 79:
            errors.append(f"Expected 79 baseline {label}, got {len(urls)}")
    if set(sitemap_urls) != set(protected):
        errors += [
            f"Unprotected sitemap URL: {url}" for url in sorted(set(sitemap_urls) - set(protected))
        ] + [
            f"Protected URL absent from sitemap: {url}" for url in sorted(set(protected) - set(sitemap_urls))
        ]

    pairs_text, sep, register_text = architecture.partition("## Complete classification register")
    if not sep:
        errors.append("Missing complete classification register")
    pattern = re.compile(r"^\| (" + ID + r") \| ([^|]+?) \| ([^|]+?) \| ([^|]+?) \|$", re.M)
    register = pattern.findall(register_text)
    ids = Counter(row[0] for row in register)
    counts = Counter()
    for entry_id, en, pt, disposition in register:
        kind, separator, owner = disposition.partition(" · ")
        if not en.strip() or not pt.strip() or kind not in CLASSIFICATIONS or not separator or not owner.strip():
            errors.append(f"Invalid classification or missing text: {entry_id}")
        counts[kind] += 1
    for entry_id in sorted(EXPECTED_IDS - ids.keys()):
        errors.append(f"Missing inventory ID: {entry_id}")
    for entry_id in sorted(ids.keys() - EXPECTED_IDS):
        errors.append(f"Unexpected inventory ID: {entry_id}")
    for entry_id, count in sorted(ids.items()):
        if count != 1:
            errors.append(f"Duplicate inventory ID: {entry_id} ({count})")
    declared = dict(re.findall(r"^- (\w+): (\d+)$", register_text, re.M))
    if {kind: int(n) for kind, n in declared.items()} != dict(counts):
        errors.append("Declared classification totals differ from register")

    pair_pattern = re.compile(r"^\| (" + ID + r") \| (/[^| ]*) \| (/[^| ]*) \|$", re.M)
    pairs = pair_pattern.findall(pairs_text)
    destination_ids = {row[0] for row in register if row[3].startswith("Destination · ")}
    if Counter(p[0] for p in pairs) != Counter(destination_ids):
        errors.append("Destination IDs do not match route-pair IDs exactly")
    routes = Counter(route for _, en, pt in pairs for route in (en, pt))
    for entry_id, en, pt in pairs:
        if not en.endswith("/") or not pt.endswith("/") or pt != "/pt-br" + en:
            errors.append(f"Invalid locale pair: {entry_id}: {en} / {pt}")
        for route in (en, pt):
            parsed = urlsplit(route)
            if parsed.netloc or parsed.query or parsed.fragment or "//" in route or ".." in route:
                errors.append(f"Invalid route: {route}")
    for route, count in sorted(routes.items()):
        if count != 1:
            errors.append(f"Duplicate proposed route: {route}")
    summary = {
        "protected_urls": len(set(protected)),
        "inventory_items": len(register),
        "destinations": len(pairs),
        "proposed_localized_routes": len(routes),
        "classification_counts": dict(sorted(counts.items())),
    }
    return errors, summary


def main():
    errors, summary = verify(
        (ROOT / "project002/original/sitemap.xml").read_text(encoding="utf-8"),
        (ROOT / "docs/AT01-RECONCILIATION.md").read_text(encoding="utf-8"),
        (ROOT / "docs/AT02-INFORMATION-ARCHITECTURE.md").read_text(encoding="utf-8"),
    )
    for key, value in summary.items():
        print(f"{key}: {value}")
    for error in errors:
        print(f"ERROR: {error}", file=sys.stderr)
    if not errors:
        print("Planning registers consistent. Actual routes, content, local candidate and deployment NOT verified.")
    return int(bool(errors))


if __name__ == "__main__":
    sys.exit(main())
