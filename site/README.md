# Bench — the Zivon instrument console

A static frontend for Zivon, built as a physics lab bench: a persistent
instrument rail, a dense measurement stage, and a readout column. Everything is
pre-rendered HTML with progressive enhancement; there is no framework, no CDN,
no network font and no runtime data fetch for core content.

The generator lives here in `site/` and reads the repository's published
content without modifying it.

## Run

From the repository root:

```bash
python3 site/build.py
python3 -m http.server 8000 --directory site/dist
# open http://localhost:8000/
```

Rebuild after any change:

```bash
python3 site/build.py --clean
```

Verify the build (stdlib only):

```bash
python3 site/check.py
```

`check.py` fails on missing pages, broken internal links or assets, external
asset references, lesson block-count mismatches against the i18n source,
missing landmarks / skip link / `lang` / `h1`, public-page text coverage below
99%, or a token pair below its WCAG threshold. It prints the coverage table
either way.

## Routes

| Surface | Route |
| --- | --- |
| Home | `/` |
| Catalogue | `/catalogue/` |
| Class hub × 4 | `/courses/class-{9..12}-physics/` |
| Docs | `/about/` `/method/` `/pricing/` `/privacy/` `/terms/` `/contact/` `/status/` |
| Locale hubs | `/hi/` `/hi-Latn/` |
| Lesson reader | `/lessons/<topic-slug>/<en|hi|hi-Latn>/` (30 pages) |
| 404 | `/404.html` |
| Sitemap | `/sitemap/` |
| Workbench | `/app/practice/` `/app/speaking/` `/app/tests/` `/app/tests/runner/` `/app/progress/` `/app/settings/` `/app/personalized/` `/app/admin/` |

## Design system

The material metaphor is an instrument, not a template. Tokens live in
`site/static/tokens.css`; every text/background pair used is verified by
`check.py`.

| Token | Value | Role |
| --- | --- | --- |
| `--bg` | `#0B0D0C` | graphite ground |
| `--panel` | `#151918` | lifted instrument panel |
| `--text` | `#E9EEEB` | paper white |
| `--text-dim` | `#A8B2AC` | secondary |
| `--text-faint` | `#7E8882` | micro labels |
| `--accent` | `#C3F53C` | phosphor-lime signal |
| `--cyan` | `#5AD8E6` | measurement / secondary |
| `--amber` | `#F0B54A` | warning |
| `--ok` / `--bad` | `#6FE39B` / `#FF7A6B` | correct / incorrect |
| `--line-control` | `#616B66` | interactive boundary (3.53:1 on bg) |

Measured AA pairs (body ≥ 4.5:1, UI ≥ 3:1): text/bg 16.61, dim/bg 8.94,
faint/bg 5.32, accent/bg 15.27, cyan/bg 11.51, amber/bg 10.60, ok/bg 12.20,
bad/bg 7.66, ink/accent 15.27, text/panel 15.11, faint/panel 4.84,
control-boundary/bg 3.53, paper ink/paper 14.68.

Typography: Inter for display and body, Ubuntu Mono for micro-labels, units,
tables and readouts, Noto Sans Devanagari as the Devanagari fallback.
Tabular numerals are set globally. No webfont is downloaded.

## Content

Built from the repository's published sources: `frontend/catalogue.json`,
`frontend/courses/*/*/manifest.json` and `i18n/{en,hi,hi-Latn}.json`,
`content/site/*.json`, and the audio manifests. Narration is linked from
`frontend/audio` through a relative symlink in `site/dist/audio`; audio files are
never copied or committed.

Coverage of a full build:

- 55 pages: 16 public + 30 lesson-locale + 8 workbench + sitemap.
- 10 topics × 3 locales; 415 blocks per locale (1,245 block instances), every
  block id present, matching the i18n JSON exactly.
- 10 simulations, 25 diagrams, 86 worked examples, 26 reveals, 158 checks per
  locale.
- 216 narration-bearing blocks per locale (648 audio players across the 30
  pages); the narration is English and is labelled as such on Hindi/Hinglish
  pages.
- All three locales on every lesson, with a visible switcher and the
  translation-status notice from the manifest.

## Verification

- `python3 site/check.py` → `PASS · all checks green`.
- Headless Chrome QA harness: any page with `?qa=1` reports overflow, contrast,
  small targets, unlabelled inputs, landmark counts and JS errors as JSON in the
  DOM (`<script id="qa-report">`); `?qa=2` also exercises a check, a simulation
  fader and the voice-dock key before reporting. Verified at 320, 390, 768 and
  1440 px on the home, catalogue, class hub, lesson (en + hi), progress, admin,
  runner, settings and speaking pages: no horizontal overflow, no console
  errors, no failing contrast pairs, no undersized primary targets.
- Screenshots are captured with
  `google-chrome --headless=new --disable-gpu --no-sandbox --hide-scrollbars --window-size=390,844 --screenshot=/tmp/shot.png <url>`
  and kept out of git.

## Known gaps

- The workbench surfaces are static previews. Practice and the test runner
  grade real published checks in the browser; progress, SWOT, admin tables and
  the personalised trajectory use clearly labelled demo fixtures because
  accounts, saved progress and the admin token are backend concerns.
- The voice tutor is a comms-console interface with real states and a scripted
  sample turn. It does not open the microphone, because STT/TTS need the voice
  backend.
- `hi/` and `hi-Latn/` are locale index hubs; the source pages carry no topic
  list of their own, so the hubs list every published lesson in that language.
- Practice and chapter tests are not wired to the API in a static build; the
  runner is local and saves nothing.
