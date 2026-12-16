# Circuit — Zivon frontend concept

**Branch:** `frontend-concept/a-circuit` (off `frontend-reset/a`, commit
`091de23dc3b3c4e0096bb168c861d319157daea4`)  
**Entry point:** `frontend/index.html`  
**Doctrine:** [`../../design-doctrine.md`](../../design-doctrine.md)

## Thesis

**Physics is a live system. Don’t just read the graph — drive it.**

Circuit is an instrument-console study surface for the preserved Zivon Physics
library. Instead of an editorial paper page, a chapter opens as a **channel** on
a dark bench: a signal header with real chapter telemetry, a sticky channel rail
(horizontal strip on phones), reading blocks on graphite, light “schematic
plates” for authored SVG diagrams, commit-before-feedback **probes**, and ten
real slider-driven **benches** drawn as dark oscilloscopes with live text
telemetry.

It pairs Space Grotesk, IBM Plex Sans, IBM Plex Mono and a locally bundled
Noto Sans Devanagari fallback with a graphite/lime/cyan signal language. On
desktop it uses a fixed left instrument rail; on phones it uses a top status
bar, bottom dock and full-screen navigation console.

This is a clean-room concept designed from scratch against the preserved
content library and surviving APIs. It reuses no removed legacy frontend code
or design doctrine.

## Preview

From the repository root:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# open http://127.0.0.1:4173/frontend/
```

No installs, build step, external fonts or network calls are required to read
lessons, answer probes, drive benches, run practice or rehearse speaking.

Routes:

```text
#/                                      Home (live library feed, telemetry, matrix)
#/catalogue                             All 10 chapters with search/class/title-language filters
#/lesson/class-10-physics/electricity   Lesson with narration availability + bench
#/lesson/class-9-physics/how-forces-affect-motion
#/practice                              Reviewed chapter practice banks
#/speaking                              Local rehearsal + key-idea self-check
#/login  #/signup  #/forgot-password  #/reset-password  #/verify-email
#/dashboard  #/progress  #/settings
#/personalized  #/personalized/session/<id>
#/tests  #/swot  #/admin
#/about  #/method  #/privacy  #/terms  #/status
```

To attach the surviving backend, inject configuration before the app module
and serve the frontend and `/v1` on one origin (cookie session, CSRF token):

```html
<script>window.ZIVON_CONFIG = { apiBase: "", complianceEmail: "…" };</script>
```

Without that configuration the concept makes no `/v1` requests and every
account-dependent surface shows an honest not-connected state.

## What is real in this build

### Preserved content rendered

- **10 published chapters** — Class 9 (2), Class 10 (4), Class 11 (4) — from
  `frontend/catalogue.json`.
- **30 lesson/locale bundles** — English, Hindi and Hinglish for every chapter.
- **437 blocks per locale, 1,311 block instances** across the three languages:
  text 327, checks 528 (447 multiple-choice + 81 numeric), worked examples
  258, diagrams 81, reveals 87, simulations 30.
- All **528 checks** are interactive with commit-before-feedback, feedback,
  explanation, expected understanding and local persistence; after two wrong
  attempts the explanation can be shown without marking the check solved.
- All **81 diagrams across the three locales** are rendered inline from sanitized SVG on
  light schematic plates; every one has an accessible name and visible caption.
- **10 distinct interactive benches** cover every published simulation block:
  zero-net-force graphs, position–time, velocity–time slope/area, uniform
  circular motion, pendulum period, tangent slope, V–T area, projectile
  trajectory, safe level-turn speed and Ohm’s-law V–I graph. Sliders are
  generated from the published controls; every bench has a live text telemetry
  readout used as its accessible mirror.
- **Narration:** Listen controls are generated only from available localized
  paths. Headless QA resolves **566** block-level Listen buttons across the 30
  pages; every referenced path exists. Chapters without published audio show a
  visible no-audio note.
- **Practice:** four reviewed banks mirrored byte-for-byte into
  `frontend/practice/packs/` (198 localized questions / 66 base items across
  four chapters) with exact N-01 copy, conditional N-05 copy, explanation,
  misconception, source and local history.
- **Speaking:** four mirrored prompt banks (36 prompts, 9 per chapter) with
  key ideas and model answers hidden until “Reveal key ideas”; local-only
  recording via `MediaRecorder`, no upload and no automated score.

The mirrored practice/speaking JSON files are byte-for-byte equal to their
`sources/assessment/packs` originals; Python tests enforce that.

### Product surfaces covered

| Surface | Status in this concept |
|---|---|
| Home, catalogue, lesson pages, About/Method/Privacy/Terms/Status, 404 | Real, static-preview ready |
| Lesson text, worked examples, reveals, schematics, objectives, recaps, glossary, sources, read-aloud, report dialog, pager | Real and interactive |
| Practice board and speaking rehearsal | Real browser-local flows over mirrored reviewed banks; no server scoring or upload |
| Auth (sign in, create account, forgot/reset password, verify email) | Wired to real `/v1/auth/*`; honest not-connected state without config |
| Study desk, progress, settings | Real server reads/writes when configured plus separate device-only panels |
| Personalized hub and session | Real `/v1/personalized` create/list/open/continue/answer/message/end/resume/export/delete with JSON turn path and quota/error states |
| Tests/series | Real series cards + history list; sitting a generated test is not implemented |
| SWOT | Real `/v1/swot` and `/v1/swot/explain` |
| Admin | Token-gated `/v1/admin/summary` and open-report triage; no trigger buttons or log streaming |
| Voice tutor WebSocket | Not implemented; no fake voice dock |
| Generated interactive artifacts | Not rendered; recorded gap |

Backend-dependent surfaces are wired against the surviving API contracts and
display loading / empty / error / service-not-connected / session-expired
states without fabricated data.

## Verification and evidence

```bash
python3 -m unittest discover -s testing/frontend_concepts -t . -v   # key-free stdlib
node scripts/frontend-qa-circuit.mjs                                # headless Chrome
```

The current run is recorded in [`qa-report.json`](qa-report.json):

- **DOM parity:** 30/30 lesson/locale pages and 1,311/1,311 block instances,
  every block type counted exactly, zero missing blocks, zero missing
  schematics, zero console/runtime errors; **81/81 diagrams** are in the SVG
  namespace with rendered child geometry (not flattened text; the report
  records the geometry-node count).
- **Interactions:** lesson probe `b-03` solves with explanation visible and
  immediate local progress `1/18`; bench `b-16` redraws its telemetry after
  moving the speed slider; worked example and thought-lab steps open; a
  five-question practice set commits answers, shows feedback/explanation,
  completes and writes local history; speaking reveals four key ideas and
  updates the self-check count; catalogue search, empty state and reset work.
- **Mobile audit (390 × 844, 17 routes):** 0 horizontal overflow, 0 visible
  controls lacking accessible names, 0 audited targets under 24 × 24 px.
- **Budgets:** CSS ~14.4 KB gzip (soft cap 50 KB), nine first-party JS modules
  ~82.6 KB gzip (soft cap 150 KB), HTML shell ~1.1 KB gzip, six local WOFF2
  fonts 218,292 B raw.
- **Static tests:** catalogue/content parity, audio references, practice and
  speaking mirrors equal to source packs, compliance copy, ten bench mappings
  and evidence files; no external runtime URLs or secrets.

Not claimed: manual screen-reader audit, physical weak-Android performance,
real microphone capture in headless QA, automated contrast audit (ratios are
computed from tokens in the doctrine), or a live backend end-to-end run (the
backend's Python dependencies are absent in this environment).

## Screenshots

All captured by `scripts/frontend-qa-circuit.mjs` in headless Chrome.

| Desktop (1440×900) | Mobile (390×844) |
|---|---|
| ![Home desktop](screenshots/home-desktop.png) | ![Home mobile](screenshots/home-mobile.png) |
| ![Catalogue desktop](screenshots/catalogue-desktop.png) | ![Login mobile](screenshots/login-mobile.png) |
| ![Lesson desktop](screenshots/lesson-desktop.png) | ![Lesson mobile](screenshots/lesson-mobile.png) |
| ![Probe solved state](screenshots/lesson-check-desktop.png) | ![Hindi lesson mobile](screenshots/lesson-hi-mobile.png) |
| ![Bench after slider change](screenshots/lesson-simulation-desktop.png) | |
| ![Schematic plate](screenshots/lesson-diagram-desktop.png) | |
| ![Practice setup](screenshots/practice-desktop.png) | |
| ![Speaking rehearsal](screenshots/speaking-desktop.png) | |

## Known gaps (explicit)

- Voice tutor `/voice/ws` is not implemented; there is no simulated voice dock
  or invented tutor answer.
- Lesson checks, practice and speaking self-checks are device-local
  (`zivon.circuit.v1`) and are not posted to `/v1/progress/events`.
- Practice is a client-side reviewed bank, not the server adaptive sessions
  engine; speaking is local rehearsal with no upload/evaluation/attempt
  history.
- Tests/series can list real series/history but cannot start or sit a test.
- Generated artifacts are not rendered in personalized sessions.
- Google OAuth is not exposed on auth screens.
- Admin has token-gated summary/open-report triage only; no trigger actions
  or log streaming.
- Backend auth email links still target removed `/verify-email` and
  `/reset-password` paths and need deployment updates.
- Dockerfiles, compose/k8s web assets, `scripts/publish-frontend.sh`, SEO
  generation and frontend-related evals still expect the removed legacy
  frontend and need rework; preview with the static command above works now.
- The connected backend flows were implemented from the surviving contracts
  but not runtime-tested against a live backend here.

Pipeline and deployment changes needed if this concept is chosen are listed in
[`../../design-doctrine.md`](../../design-doctrine.md) §12.
