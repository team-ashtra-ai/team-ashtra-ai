#!/usr/bin/env python3
"""Publish only the approved rate fields used by the browser calculator."""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
facts = json.loads((ROOT / "content/project002/business-facts.json").read_text(encoding="utf-8"))
rate = facts["shared_rate"]
if rate.get("status") != "founder_decision" or int(rate["amount"]) <= 0 or int(rate["duration_minutes"]) != 60:
    raise SystemExit("Shared rate is not an approved 60-minute teaching rate")
public = {"amount": int(rate["amount"]), "currency": str(rate["currency"]), "duration_minutes": int(rate["duration_minutes"])}
(ROOT / "assets/data/pricing.json").write_text(json.dumps(public, indent=2) + "\n", encoding="utf-8")
print("Rendered public pricing data from the approved shared rate.")
