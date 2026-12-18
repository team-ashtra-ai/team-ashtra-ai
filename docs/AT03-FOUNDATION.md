# AT03 — shared foundation

Status: partial implementation; isolated prototype, not production integration.

The standard-library generator scripts/build_foundation_preview.py creates six brand/locale entry pages, shared CSS, route manifest and robots exclusions outside the repository. It refuses existing output directories. It does not copy legacy pages, change production routes, configure providers or submit forms. Noindex and robots are not access control; serve only on loopback until preview access is reviewed.

```bash
python3 scripts/test_foundation_preview.py
preview=$(mktemp -d)/site
python3 scripts/build_foundation_preview.py --output "$preview"
python3 -m http.server 8090 --bind 127.0.0.1 --directory "$preview"
```

Open http://127.0.0.1:8090/. Neutral styling is intentional; final design tokens are pending. Existing site CSS, JS, forms and deployment settings are untouched.

Remaining: reconcile local Project 002 candidate, extend registry to all accepted routes, shared page content schema and reusable section components, legacy asset and policy integration, complete school navigation, locale parity, deployment allowlist, accessibility/browser checks and existing site regression tests. Do not merge or deploy this prototype. Tests are authored but execution is not evidenced by this commit.
