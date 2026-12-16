# docs/frontend — clean-room frontend concepts

The legacy frontend and its design doctrine were removed in the 2026-12-16
clean-room reset (branch `frontend-reset/a`, commit `091de23`). This folder now
holds fresh concept directions built only against the preserved content data,
backend APIs, compliance notices, and product requirements.

## Current concept on this branch

- **Margin** — the page is the lesson; the margin is where thinking happens.
  Entry point: [`frontend/index.html`](../../frontend/index.html).
  Design doctrine: [`design-doctrine.md`](design-doctrine.md).
  Concept notes and screenshots: [`concepts/margin/`](concepts/margin/).

## What the concept consumes (unchanged data)

| Data | Location |
|---|---|
| Published catalogue | `frontend/catalogue.json` (10 topics, Classes 9–11, 3 languages each) |
| Lesson manifests and localized bundles | `frontend/courses/<course>/<topic>/manifest.json`, `i18n/<locale>.json` |
| Per-locale narration metadata | `frontend/courses/<course>/<topic>/<locale>/manifest.json` and base `manifest.narration.blocks` |
| Pre-generated audio | `frontend/audio/**` (`.opus`) |
| Reviewed practice and speaking banks (read-only mirrors) | `frontend/practice/packs/<chapter>/{questions,speaking}.json` copied byte-for-byte from `sources/assessment/packs/` |
| Source fonts (OFL) | `frontend/assets/margin/fonts/` with license files beside them |

The concept adds no lesson text of its own. Every lesson block, example, check,
diagram, simulation spec, recap and objective is read from the published JSON
at runtime.

## Preview locally

From the repository root:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# open http://127.0.0.1:4173/frontend/
```

No build step, package manager, external font call or network runtime is
needed. The public pages, lesson renderer, checks, simulations, practice and
speaking rehearsal all work from static files.

A deployment can attach the surviving Zivon backend by injecting, before the
app module:

```html
<script>window.ZIVON_CONFIG = { apiBase: "", complianceEmail: "…" };</script>
```

`apiBase: ""` means same-origin `/v1/*`; cookies and CSRF require same-origin
(or a proxy). Without `window.ZIVON_CONFIG`, account-dependent screens show an
explicit service-not-connected state instead of fabricated data. `complianceEmail`
is only rendered inside the compliant rights-holder notice when present.

## Checks

```bash
# key-free static parity + content-integrity tests (Python stdlib only)
python3 -m unittest discover -s testing/frontend_concepts -t . -v

# headless-Chrome interaction, accessibility, parity, budget and screenshot QA
node scripts/frontend-qa-margin.mjs
```

The Chrome QA writes its evidence to
`docs/frontend/concepts/margin/qa-report.json` and screenshots to
`docs/frontend/concepts/margin/screenshots/`. It needs `/usr/bin/google-chrome`
and Node 22+; it is not part of the key-free Python test path.

## Known integration gaps on this concept

- The voice WebSocket `/voice/ws` is not implemented in this frontend yet. The
  lesson margin links to personalized study (text) and the account surfaces;
  no fake voice dock is shown.
- Lesson checks, practice results and speaking self-checks are stored in this
  browser only and are not posted to `/v1/progress/events`; server progress is
  rendered only from real `/v1/progress/summary` responses.
- Generated interactive artifacts are not rendered in the personalized
  session view.
- Starting and sitting a generated test is not implemented; series/history
  list real backend data, with an always-visible gap note.
- Google OAuth is not exposed by the concept auth screens.
- Existing pipeline output, Dockerfiles and compose/k8s services still refer
  to the removed legacy shell; the concept is runnable with the static preview
  command above while those pipeline changes remain a follow-up for the
  founder-chosen concept.
