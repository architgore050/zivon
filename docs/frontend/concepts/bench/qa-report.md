# Bench — QA report

**Run:** 2026-12-16, clean-room concept branch `frontend-concept/b-bench`.
**Environment:** Node 22.23, Python 3.14, Playwright 1.66 (`playwright-core`),
Google Chrome 159 headless, axe-core 4.14.1. Local static server
(`python3 -m http.server`). No backend, keys, Docker or CI run was available in this
environment.

This is concept-review evidence, not a formal accessibility conformance audit and not a
performance sign-off on a physical weak Android device.

## 1. Static build and key-free tests

```bash
python3 scripts/frontend/build.py
# Built 37 pages (30 localized lesson pages, 4 static pages)

python3 -m unittest testing.frontend.test_concept_b_site -v
# Ran 9 tests ... OK
```

The test is stdlib-only and runs the builder into a temporary directory. It checks:

- the catalogue is 10 topics, each with `en`, `hi`, `hi-Latn` (30 localized pages);
- every block in every locale is on its page, with its text/check/explanation/answer,
  worked steps, reveal steps, diagram caption, simulation fields and controls;
- the catalogue totals exactly 109 text / 176 check / 86 worked-example / 29 reveal /
  27 diagram / 10 simulation blocks per locale (1311 blocks over the 30 pages);
- all 582 available narration paths appear on the matching localized page;
- language links, `aria-current`, `html lang`, one `h1` per lesson, CSP and skip link;
- no third-party `src`/`href`, no inline `<script>`, no inline `style`.

`node --check` passed for `site.js`, `lesson.js`, `voice.js`, `app.js` and
`account-pages.js`.

## 2. Content and audio evidence

- Preserved content: 10 chapters, 30 localized lesson pages, 6 narration manifests,
  30 localized i18n bundles, 30 manifests.
- 623 `.opus` files remain under `frontend/audio/`; 582 are referenced by the current
  narration maps, 41 are unreferenced (retained content assets, not hidden claims).
- Translation statuses: all 20 translated locale bundles are `verified` with no fallback
  blocks; the English source bundles have no translation status (source language).
- Every available narration artifact is exposed only on its locale page. Class 10 has
  no narration; the lesson header says so rather than inventing a player.
- The builder reads the preserved content; it does not rewrite or normalize any lesson
  text. The test compares against the source JSON.
- Section-level `i18n.lesson.sections[].paragraphs` is not rendered. The lead confirmed
  on 2026-12-16 that the old renderer also published only block prose inside section
  wrappers; the section prose is a source/translation intermediate, not published
  website content. The 437 block specs per locale plus audio references are the parity
  bar for this concept. See the concept README for the separate content-decision note.

## 3. Browser QA

Headless Chrome at 1440×900, 390×844 and for reflow at 320×800. Public pages: home,
catalogue, Light (EN), Light (HI), Motion in a Plane (simulation) and Privacy.

| Check | Result |
|---|---|
| Horizontal page overflow at 320px | none; `documentElement.scrollWidth == innerWidth` on all six pages; no non-scroll-container element wider than the viewport |
| Mobile nav | first Tab lands on the visible skip link; menu toggle opens the nav |
| Check flow | before submit: explanation `hidden`, not rendered/visible; selecting the correct option and submitting gives `✓ Correct.`; explanation becomes available |
| Audio | pressing the lesson Listen button loads and plays the first Opus file; button label becomes `Pause`; other block audio remains `preload="none"` |
| Reduced motion | UCM simulation starts paused; Play/Pause toggle says `Play` under `prefers-reduced-motion: reduce` |
| Voice consent | opens as a native modal dialog, focus moves inside it, declining closes it and the panel shows the honest service-unavailable state when no `/v1` backend is present |
| Console/page errors | none on the public pages; expected network 404s from static-preview voice/report calls are ignored, no uncaught JS error |
| Mobile lesson screenshot | voice launcher stays a compact 44×44 mic control below 34rem; it does not cover a primary action |

The app shell was loaded at `/app/` at 1440×900 and 390×844. The static preview
redirects to `#/login`, shows the sign-in form and the service-unavailable banner, with
no page errors and no horizontal overflow. An uncommitted local fixture run rendered the
authenticated dashboard with empty/fixture API responses; that was a UI check, not a
live account test. The app builder separately reported a mocked-API walkthrough of all
11 app screens and key interactions (see the concept README for coverage and gaps);
that report has not been re-run here against a real backend.

## 4. Accessibility checks

`axe-core` 4.14.1, tags `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`:

| Page | Violations |
|---|---:|
| Home | 0 |
| Catalogue | 0 |
| Light — EN | 0 |
| Light — HI | 0 |
| Motion in a Plane (simulation) | 0 |
| Privacy | 0 |
| App sign-in (desktop) | 0 |
| App sign-in (mobile) | 0 |

Notes:
- axe was injected with CSP bypass in the QA browser context. The pages themselves keep
  the strict CSP.
- Checked manually in the browser: skip link focus, visible outline, native
  details/summary keyboard operation, fieldset/legend radio groups, audio button
  `aria-pressed`, canvas accessible names, consent dialog focus, form error live regions.
- Not done here: a screen-reader pass (NVDA/VoiceOver/TalkBack), zoom/reflow at 400%,
  forced-colors emulation, or a formal WCAG 2.2 AA audit. Those remain release gates.
- The app has not been audited across all authenticated screens by this run; its
  builder's mocked walkthrough is the current evidence for those states.

## 5. Performance measurements

Raw size / gzip -6 for text assets; WOFF2 sizes for fonts:

| Asset | Raw | gzip |
|---|---:|---:|
| `site.css` | 58.4 KB | 9.8 KB |
| `site.js` + `lesson.js` + `voice.js` | 87.1 KB | 20.9 KB |
| `app.css` | 22.3 KB | 4.1 KB |
| `app.js` | 172.1 KB | 38.0 KB |
| IBM Plex Sans + IBM Plex Mono (Latin subset) | 71.4 KB | — |
| Noto Sans Devanagari (Hindi subset) | 123.3 KB | — |
| Light lesson HTML (largest measured page) | 109.7 KB | 17.5 KB |
| `index.html` | 17.7 KB | 4.9 KB |

Soft budgets: CSS ≤50 KB gzip, first-party shell/app JS ≤150 KB gzip. The public pages
and the app are inside those; the Devanagari face pushes the **font total** on Hindi
pages above the earlier ≤100 KB guideline. This is an explicit tradeoff for on-device
Hindi shaping, not a remote font. The hard weak-Android interaction/long-task target was
not measured on a physical device; no load-time simulation/render loop runs on the page,
and the only continuous animation (UCM) is user-controllable and respects reduced motion.

## 6. CI and deployment

- This branch did not run Docker or the GitHub Actions pipeline locally. The existing
  `frontend-image` job and `Dockerfile.frontend` / `docker/nginx.conf` still describe the
  removed Field Notes shell (old `COPY` paths and old smoke assertions such as
  `/method/`, `/class-9-physics/`, `assets/product.css`, `assets/zivon.css`). That job is
  expected to fail until the deployment work listed in
  [`docs/frontend/concepts/bench/README.md`](README.md#pipeline-and-output-changes-needed)
  lands.
- The key-free `testing/frontend` suite does not need Docker, network, Playwright or a
  browser. It was added for this concept. The CI tests job's path-guarded loop does not
  yet include `frontend`; wiring that step is listed in the concept README's pipeline
  changes (workflow edits were outside this concept's remit).
- **Additional CI failures observed on the PR run, from the base reset commit
  `a29c941` (not concept code):**
  - `Lint + type check`: after this concept's own ruff errors were fixed (`ruff check .`
    and `ruff format --check .` pass locally, and the Edition CI run confirms the ruff
    steps pass), the job fails at
    `scripts/check_skills.py --strict --bundle skills/zivon-landing-page-skills` because
    the reset removed that bundle directory.
  - `Evals deterministic smoke`: fails with
    `factory.errors.ConfigError: no design doctrine examples match
    'docs/frontend/design-doctrine-lesson*.html'`; the reset removed those example HTML
    files while the evals checker still references them.
  - `Dashboard image`: fails with
    `Error loading ASGI app. Could not import module "dashboard.app"` because the reset
    deleted `dashboard/app.py` and the dashboard templates.
  - `Frontend image build + smoke`: fails on the stale `Dockerfile.frontend` COPY paths
    listed above (expected for this concept).
  These are base-branch/reset gaps outside the concept's remit; no factory, CI,
  dashboard or pipeline files were changed and no removed dashboard/skill/doctrine files
  were restored here. The new concept code passes `ruff check`, `ruff format --check`
  and `mypy --ignore-missing-imports` (checked with mypy 2.4.1). A base/CI follow-up is
  needed before those non-frontend jobs can go green.
- Production must be served same-origin with `/v1` and `/voice` proxied so the app's
  cookies/CSRF and the voice WebSocket work; see the README.

## 7. Captures

`screenshots/`:

- `01-home-desktop.png`
- `02-home-bands.png`
- `03-home-mobile.png`
- `04-catalogue-desktop.png`
- `05-lesson-desktop.png`
- `06-check-correct.png`
- `07-lesson-hindi.png`
- `08-simulation.png`
- `09-lesson-mobile.png`
- `10-voice-consent.png`
- `11-app-sign-in.png` (honest static-preview state; no backend attached)

All captures are real browser captures of the built static site at the listed viewports.
