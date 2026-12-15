# Preserved content from the legacy frontend

This directory holds content that existed only inside the legacy HTML pages
(and the static marketing/legal pages) before the presentation layer was
removed. The canonical lesson content, translations and audio are still where
they always were, under `frontend/`.

## What lives where

| What | Path | Count |
|---|---|---|
| Lesson audio (content asset) | `frontend/audio/**/*.opus` | 623 files (en 263, hi 194, hi-Latn 166) |
| Lesson manifests | `frontend/courses/*/*/manifest.json` | 10 |
| Localized manifests | `frontend/courses/*/*/{hi,hi-Latn}/manifest.json` | 20 |
| Narration manifests | `frontend/courses/*/*/narration-manifest.json` | 6 |
| i18n content JSON | `frontend/courses/*/*/i18n/{en,hi,hi-Latn}.json` | 30 |
| Catalogue metadata | `frontend/catalogue.json` | 10 topics |
| Rendered lesson payloads | `content/lessons/<course>/<topic>/<locale>.json` | 30 (10 lessons x 3 locales) |
| Inline SVG diagrams | `content/diagrams/<course>/<topic>/<locale>/*.svg` | 75 |
| Static site page text | `content/site/*.json` | 16 |
| Extraction/verification report | `content/extraction-report.json` | 30 lesson pages + 16 site pages |

## Extraction and verification

`content/tools/extract_legacy_frontend.py` parsed every course page (all three
locales) and every static page with lxml before deletion. Verification from
`content/extraction-report.json`:

- 30/30 course pages parsed; 1245 content blocks captured.
- 75/75 inline `<svg>` diagrams extracted and re-parsed as valid XML.
- 7644 rendered `data-i18n` keys captured, 0 missing from the en i18n pool.
- Every untagged text node is recorded; the 48 non-SVG ones are the course
  kicker (`class-XX-physics`) and simulation `<output>` defaults (numbers),
  all also present in the lesson JSON.

No content images existed: `frontend/assets/` held only UI fonts, the favicon,
an OG card and CSS/JS.

## What was removed

Legacy presentation: all `frontend/` HTML/CSS/JS (107 files), the
`frontend/_dock-examples/`, `docs/frontend/` and `docs/specs/frontend/`
doctrine, the two frontend skill bundles, `testing/frontend/`, the `testing/e2e/`
browser/HTML-flow suite, the `web/` server-rendered shell and the
`dashboard/` templates/static.
