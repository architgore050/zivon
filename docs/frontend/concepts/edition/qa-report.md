# Edition — QA report

**Run:** 2026-12-16, clean-room concept branch `frontend-concept/b-edition`.
**Environment:** Node 22.23, Python 3.14, Playwright 1.66 (`playwright-core`),
Google Chrome 159 headless, axe-core 4.14.1. Local static server. No backend, keys,
Docker or CI run was available in this environment.

This is concept-review evidence, not a formal accessibility conformance audit and not a
performance sign-off on a physical weak Android device.

## 1. Static build and key-free tests

```bash
python3 scripts/frontend/build.py
# Built 37 pages (30 localized lesson pages, 4 static pages)

python3 -m unittest discover -s testing/frontend -t . -v
# Ran 9 tests ... OK
```

The test is stdlib-only and builds into a temporary directory. It checks:

- 10 topics, each with `en`, `hi`, `hi-Latn` (30 localized pages);
- every block in every locale, including its text/check/explanation/answer (or answer
  index), worked steps/answer, reveal steps, diagram caption, simulation fields and
  controls;
- all 582 available narration paths in their matching localized page;
- language links, `aria-current`, `html lang`, one h1 per lesson, CSP and skip link;
- no third-party `src`/`href`, no inline `<script>`, no inline `style`.

`node --check` passed for `site.js`, `lesson.js`, `voice.js`, `app.js` and
`account-pages.js`.

## 2. Content and audio evidence

- Preserved content: 10 chapters, 30 localized lesson pages, 6 narration manifests, 30
  localized i18n bundles, 30 manifests.
- 623 `.opus` files remain under `frontend/audio/`; 582 are referenced by the current
  narration maps, 41 unreferenced (retained content assets, not hidden claims).
- All 20 translated locale bundles are `verified` and have no fallback blocks; English
  source bundles have no translation status (source language).
- Class 10 has no narration; the lesson header says so. Every available artifact is
  exposed only on its locale page.
- The builder reads the preserved content; it does not rewrite lesson text. The test
  compares against the source JSON.
- Section-level `i18n.lesson.sections[].paragraphs` is not rendered. The lead confirmed
  on 2026-12-16 that the old renderer also published only block prose inside section
  wrappers; those paragraphs are source/translation intermediates, not published website
  content. The 437 block specs per locale plus audio references are the parity bar.
  Rendering that prose would be a new product/content decision.

## 3. Browser QA

Headless Chrome at 1440×900, 390×844, and 320×800 for reflow. Public pages: home,
catalogue, Light EN, Light HI, Motion in a Plane (simulation) and Privacy.

| Check | Result |
|---|---|
| Horizontal page overflow at 320px | none; `documentElement.scrollWidth == innerWidth` on all six pages; no non-scroll-container element wider than the viewport |
| Mobile nav | first Tab lands on the visible skip link; menu toggle opens the nav |
| Check flow | before submit explanation is `hidden`, not visible; correct option + submit gives `✓ Correct.`; explanation becomes available |
| Audio | the lesson Listen button loads and plays the first Opus file; label becomes `Pause`; other block audio stays `preload="none"` |
| Reduced motion | UCM starts paused; toggle reads `Play` under `prefers-reduced-motion: reduce` |
| Voice consent | native modal takes focus; decline closes it and the panel shows the honest service-unavailable state with no `/v1` |
| Console/page errors | none on public pages; expected static-preview network 404s are ignored; no uncaught JS error |
| Mobile lesson | compact 44×44 class-colour voice control; no horizontal scroll; cover and contents collapse cleanly |

App screens:
- `/app/` at 1440×900 and 390×844 → redirects to `#/login`, renders "Sign in to Zivon."
  and the honest service-unavailable banner; no page errors, no horizontal overflow,
  **axe 0** at both widths.
- A local mocked API fixture rendered the authenticated dashboard at 1440×900 with no
  page errors and **axe 0**. That fixture is QA-only, not committed; no live backend or
  real account was available.
- The shared app implementation (same `app.js` logic, Edition strings/skin) had an
  earlier mocked-API walkthrough of all 11 screens on the companion Bench branch. This
  branch independently re-checked the static shell, sign-in and dashboard fixture only.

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
| App sign-in, desktop | 0 |
| App sign-in, mobile | 0 |
| Mocked dashboard fixture (not committed) | 0 |

Notes:
- axe was injected with CSP bypass in the QA browser context. The pages keep the strict
  CSP.
- Manual browser checks: skip-link focus, visible focus on paper and colour fields, native
  details/summary keyboard operation, fieldset/legend radio groups, audio button
  `aria-pressed`, canvas accessible names, consent dialog focus, form error live regions,
  class-cover text/background contrast.
- Not done here: a screen-reader pass (NVDA/VoiceOver/TalkBack), 400% zoom/reflow,
  forced-colors emulation, a full WCAG 2.2 AA audit, or an axe matrix of every app screen.
- The app's local preference labels and the privacy page were aligned for the four stored
  preferences; the reduced-motion preference is the OS query, not stored.

## 5. Performance measurements

Raw size / gzip -6 for text assets; WOFF2 sizes for fonts:

| Asset | Raw | gzip |
|---|---:|---:|
| `site.css` | 89.2 KB | 14.9 KB |
| `site.js` + `lesson.js` + `voice.js` | 87.1 KB | 20.9 KB |
| `app.css` | 24.6 KB | 4.5 KB |
| `app.js` | 172.1 KB | 38.0 KB |
| `account-pages.js` | 8.8 KB | 2.6 KB |
| Archivo Latin | 69.0 KB | — |
| Noto Sans Devanagari (Hindi) | 123.3 KB | — |
| Light lesson HTML (largest measured) | 109.7 KB | 17.5 KB |
| `index.html` | 17.7 KB | 4.9 KB |

The JS/CSS are within the repository soft budgets (JS ≤150 KB gzip, CSS ≤50 KB gzip).
The Edition CSS is larger than Bench's because it carries the shared accessible
component skeleton plus the Edition system; it is still well under the CSS soft budget.
The Hindi font total exceeds the earlier 100 KB guideline due to the self-hosted
Devanagari shaper — a recorded tradeoff. No framework, remote request or load-time
simulation loop. The hard weak-Android interaction/long-task target was not measured on a
physical device.

## 6. CI and deployment

- No Docker run was available locally; the PR triggers GitHub Actions. The current
  `frontend-image` job and `Dockerfile.frontend` / `docker/nginx.conf` still describe the
  removed Field Notes shell (old COPY paths and smoke strings such as `/method/`,
  `/class-9-physics/`, `assets/product.css`, `assets/zivon.css`). That job is expected to
  fail until the deployment work in the concept README lands.
- The `.github/workflows/ci.yml` tests job path-guarded loop does not currently include
  `frontend`; the new key-free suite is not run by CI until that wiring lands (workflow
  edits were outside this concept's remit).
- The key-free `testing/frontend` suite needs no Docker, network, browser or Playwright.
- **Additional CI failures observed on the PR run, from the base reset commit
  `a29c941` (not concept code):**
  - `Lint + type check`: after this concept's own ruff errors were fixed (`ruff check .`
    and `ruff format --check .` pass locally, and the Edition CI run confirms the ruff
    steps pass with "All checks passed!" / "710 files already formatted"), the job fails
    at `scripts/check_skills.py --strict --bundle skills/zivon-landing-page-skills`
    because the reset removed that bundle directory.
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
- Production must be same-origin with `/v1` and `/voice` proxied for cookies/CSRF and the
  voice WebSocket. Edition uses `/assets/fonts/archivo-latin.woff2` and
  `/assets/fonts/noto-sans-devanagari.woff2`.

## 7. Captures

`screenshots/`:

- `01-home-desktop.png`
- `02-home-spreads.png`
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
