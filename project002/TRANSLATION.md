# English-first publishing

Existing bilingual pages keep their current sources. Add new exercises and text sections to [english.json](english.json). Each ID must stay stable when editing the English wording. The brief number assigns it to an existing page. Do not put HTML in translatable text. This layer does not automatically extract legacy text or translate navigation, scripts or new route definitions.

Run from the repository root to export outstanding sections for the later translation script.

```sh
python3 project002/localized_sections.py > /tmp/ashtra-pending.json
```

Each row contains an ID, canonical route, sourceHash and content. Translate only the string values under content. Preserve IDs, question keys, order, language examples as appropriate and the supplied sourceHash. Merge reviewed rows into project002/translations/pt-BR.json as an object keyed by ID. Each value contains the original sourceHash and translated content object. Never replace the entire catalogue with only the latest batch.

An absent translation leaves that section out of the Portuguese edition. A changed source returns to the queue while its last approved translation remains published. Run npm run public:build and inspect the diff. Then run npm run public:check and python3 project002/test_registry.py.

## Current English additions

Brief 069 has a timed museum notice exercise. Brief 070 adds listening notes and arrival-time practice. Brief 160 adds tense correction. These supplements are English-only and do not alter the earlier bilingual sign-off totals.
