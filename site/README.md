# Field Notes · `site/`

The static frontend for Track B concept **Field Notes** (slug `notebook`): a
paper-and-ink, reading-first Physics notebook for Zivon.

Material metaphor: a student's annotated physics notebook on a study desk.
Warm ivory paper, ink-dark text, a ruled index margin, a margin column for
hand-written annotations, index tabs and page numbers.

## Preview

```bash
python3 site/build.py
python3 -m http.server 8000 --directory site/dist
# open http://localhost:8000/
```

No dependencies beyond Python 3 and a browser. No npm, no pip, no CDN, no
web fonts: the type is set in system stacks (Inter/Ubuntu for UI, a serif
stack for reading, Noto Devanagari for Hindi, JetBrains/Ubuntu Mono for
numbers).

`site/dist/` is generated and git-ignored. `site/build.py` also symlinks
`frontend/audio` into `site/dist/audio` (relative symlink) so the real
narration files play; audio is never copied or committed.

## Check

```bash
python3 site/build.py && python3 site/check.py
```

`check.py` (stdlib only) verifies the built output and prints a coverage
table:

- page inventory: all 16 public source pages, the 4 class pages, the 10 topic
  indexes, the 30 lesson-locale pages and the 9 app surfaces
- every internal link, asset and narration path resolves; fragments exist;
  no external asset references
- per page: `<html lang>`, viewport meta, one `h1`, heading order, `<main>`,
  `<header>`, `<footer>`, a labelled `<nav>`, the skip link, control labels,
  button names, image `alt`
- per lesson-locale page: rendered block count and per-type counts (checks,
  simulations, diagrams, worked examples, reveals) against the source i18n
  JSON, and narration buttons against the manifest entries whose files exist
- contrast: every token pair the design uses, measured against WCAG AA
  (4.5:1 text, 3:1 large text / non-text)

Exit code 0 means no findings.

## Layout

```
site/
  build.py            entry point: clean dist, copy assets, render, write sitemap
  check.py            post-build verification (see above)
  gen/
    data.py           loaders: i18n JSON, manifests, catalogue, extracted site text
    chrome.py         page shell, masthead, footer, nav model, small HTML helpers
    pages.py          the public pages (cover, catalogue, class pages, hubs,
                      about/method/pricing/privacy/terms/contact/status/404)
    index_page.py     the cover composition
    lessons.py        lesson reader: every block type, audio, margin, voice dock
    app.py            practice, speaking, tests + runner, progress/SWOT,
                      settings, study plan, admin register
  assets/
    style.css         tokens + the whole Field Notes system
    site.js           nav, catalogue filter, voice dock, preference switches
    lesson.js         checks, narration, simulations (10 models)
    app.js            worksheet marking, exam runner, speaking card, preferences
```

## Content sources

The build reads, and never modifies:

- `frontend/courses/<course>/<topic>/i18n/<locale>.json` — lesson text and all
  block types (`text`, `diagram`, `check`, `simulation`, `worked_example`,
  `reveal`), UI strings and glossary
- `frontend/courses/<course>/<topic>/manifest.json` and the per-locale
  manifests — sections, block counts, sources, translation status, narration
- `frontend/catalogue.json` — published topics, titles by locale, class
- `content/site/<page>.json` — the 16 extracted public pages, re-typeset
- `content/diagrams/`, `content/lessons/` are available but the lesson i18n
  JSON already carries the inline SVGs and reading order

Lesson SVGs are trusted repository content, rendered inline with
`role="img"`, an `aria-label` and a numbered caption.

## Honest surfaces

Some things do not exist in the product yet: accounts, a live voice tutor,
practice sets, chapter tests, test series, payments. The site says so where
it matters, and the app surfaces are explicitly labelled **Demo** with
fixture data instead of pretending to be live. The voice dock shows real UI
states but a clearly labelled scripted sample turn, because there is no STT
backend in a static preview.

## Known gaps

- The voice dock and speaking card do not connect to a speech backend; they
  demonstrate the states and the scripted turn.
- App surfaces use fixture data (clearly labelled) because no student
  database is available to a static build.
- Narration exists in English only in the manifests, so non-English editions
  show no audio button and say why.
- Screenshots are not committed; QA is run with headless Chrome measurements
  (see the concept doc).
