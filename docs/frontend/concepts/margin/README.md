# Margin — Zivon frontend concept

**Branch:** `frontend-concept/a-margin` (off `frontend-reset/a`, commit
`091de23dc3b3c4e0096bb168c861d319157daea4`)  
**Entry point:** `frontend/index.html`  
**Doctrine:** [`../../design-doctrine.md`](../../design-doctrine.md)

## Thesis

**The page is the lesson; the margin is where thinking happens.** Margin is a
calm, reading-led Physics study surface: full chapters keep the centre of the
page, checks ask for a committed answer before explaining, worked steps stay
folded until requested, simulations are real slider-driven canvas labs, and
the margin carries progress, study prompts and routes into practice, speaking
and tutoring. It pairs a warm paper/ink editorial palette with a marigold and
deep-teal accent system and locally bundled Newsreader, Manrope and Devanagari
fonts.

This is a clean-room concept built against the preserved content and APIs; it
does not reuse the removed legacy frontend or its design doctrine.

## Preview

From the repository root:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# open http://127.0.0.1:4173/frontend/
```

No installs, build step, external fonts or runtime network calls are needed for
reading, checks, simulations, practice or speaking rehearsal.

Useful routes:

```text
#/                                      Home
#/catalogue                             All 10 chapters, search/filter/language
#/lesson/class-10-physics/electricity   Class 10 lesson with narration + simulation
#/lesson/class-9-physics/how-forces-affect-motion
#/practice                              Reviewed chapter practice banks
#/speaking                              Local rehearsal + self-check
#/login  #/signup  #/dashboard  #/progress  #/settings
#/personalized  #/personalized/session/<id>
#/tests  #/swot  #/admin
#/about  #/method  #/privacy  #/terms  #/status
```

To attach the surviving backend in a deployment, inject before the app module:

```html
<script>window.ZIVON_CONFIG = { apiBase: "", complianceEmail: "…" };</script>
```

Without that config the concept makes no `/v1` requests and every
account-dependent screen shows an honest not-connected state.

## What is real in this build

### Preserved content rendered

- **10 published chapter lessons** across Classes 9 (2), 10 (4), 11 (4), from
  `frontend/catalogue.json`.
- **30 lesson/locale bundles** — English, Hindi and Hinglish for every chapter.
- **437 blocks per locale, 1,311 block instances** across the three languages:
  text 327, checks 528, worked examples 258, diagrams 81, reveals 87,
  simulations 30.
- All **528 checks** (447 multiple-choice + 81 numeric) are interactive with
  real options, answer indices/answers, explanations and expected-understanding
  text; all worked examples include steps and answers; all reveals include
  their steps; all **27 diagrams per locale** are sanitized inline SVG with
  captions.
- **10 distinct interactive simulations** (all ten published simulation
  blocks), with slider controls generated from the spec and canvas graphs
  drawn from the formulas stated in the chapter specs. Every lab has a live
  numeric readout and aria-labelled state.
- **Narration:** block-level Listen buttons appear only where the current
  locale has an available audio path. The QA run resolves **566** block-level
  audio buttons across the 30 pages; all referenced files exist. Chapters without
  published audio show a visible “not published” note.
- **Practice:** 4 mirrored reviewed banks (198 questions / 66 base items in
  EN/HI/Hinglish; 4 chapters) from `sources/assessment/packs/*/questions.json`.
- **Speaking:** 4 mirrored prompt banks (36 prompts, 9 per chapter across the
  three languages) with key ideas and model answers hidden until the learner
  chooses to reveal them.

The mirrored practice/speaking JSON files are byte-for-byte equal to their
`sources/assessment/packs` originals; tests enforce that equality.

### Product surfaces covered

| Surface | Status in this concept |
|---|---|
| Public home, catalogue, lesson pages, static pages (about, method, privacy, terms, status) | Real, static-preview ready |
| Lesson checks, worked examples, reveals, diagrams, glossary, recap, sources, read-aloud, report dialog | Real and interactive |
| Practice board with reviewed banks, commit-then-feedback, explanation/misconception, local history | Real, runs in browser; not adaptive server practice |
| Speaking rehearsal with local recording, playback, key-idea self-check, no upload/score | Real, browser-local; automated evaluation not connected |
| Auth (sign in, create account, forgot/reset password, verify email) | Real `/v1/auth/*` wiring; honest not-connected state in static preview |
| Study desk and progress | Real `/v1/progress/summary` when signed in + separate device-only card |
| Settings | Local display prefs + real account profile/password/personal instructions/export/delete wiring |
| Personalized hub and session | Real session create/list/open/continue/answer/message/end/resume/export/delete + quota; JSON turn path |
| Tests/series | Real `/v1/series` and `/v1/tests/history` list; sitting a generated test is not implemented |
| SWOT | Real `/v1/swot` and `/v1/swot/explain` |
| Admin | Token-gated `/v1/admin/summary` and open reports triage; trigger actions/log streaming not implemented |
| Voice tutor WebSocket | Not implemented; no fake dock |
| Generated interactive artifacts | Not rendered; surfaced as an explicit gap |

Backend-dependent surfaces are wired to the actual endpoints and error codes,
and show loading / empty / error / service-not-connected / session-expired
states without fabricated data.

## Verification and evidence

```bash
python3 -m unittest discover -s testing/frontend_concepts -t . -v   # key-free, stdlib
node scripts/frontend-qa-margin.mjs                                 # headless Chrome
```

Headless Chrome QA results are written to
[`qa-report.json`](qa-report.json). Current run:

- **DOM parity:** 30/30 lesson/locale pages, 1,311/1,311 block instances, all
  block types counted exactly; 0 missing blocks, 0 missing diagrams, 0 console
  or runtime errors; all 81 diagrams verified in the SVG namespace with
  rendered geometry and visible captions.
- **Interaction:** lesson check solved with explanation unlocked and immediate
  progress update (1/18); simulation readout changes after moving a slider;
  complete 5-question practice set yields feedback, explanation and local
  history; speaking key-idea reveal and self-check count work; catalogue search
  filters, empties and restores all 10 chapters.
- **Mobile audit (390 × 844, 17 routes):** 0 horizontal overflow, 0 controls
  without accessible names, 0 visible target-size issues (>= 24 px height/width
  for compact actions).
- **Soft budgets:** CSS 14,249 B gzip (soft cap 50 KB), all first-party JS
  modules 82,553 B gzip (soft cap 150 KB), shell HTML 1,030 B gzip, fonts 403,452 B
  raw in four local WOFF2 subsets.
- **Static tests:** content counts, all audio references resolve, practice and
  speaking mirrors equal source packs, compliance copy present, 10 simulation
  mappings present, evidence files present, no external runtime URLs/secrets.

Not claimed: manual screen-reader pass, physical weak-Android FPS/memory
measurement, real microphone recording test, backend end-to-end run (the local
environment lacks the Python backend dependencies).

## Screenshots

All captured by `scripts/frontend-qa-margin.mjs` with headless Chrome.

| Desktop (1440×900) | Mobile (390×844) |
|---|---|
| ![Home desktop](screenshots/home-desktop.png) | ![Home mobile](screenshots/home-mobile.png) |
| ![Catalogue desktop](screenshots/catalogue-desktop.png) | ![Login mobile](screenshots/login-mobile.png) |
| ![Lesson desktop](screenshots/lesson-desktop.png) | ![Lesson mobile](screenshots/lesson-mobile.png) |
| ![Lesson check state](screenshots/lesson-check-desktop.png) | ![Hindi lesson mobile](screenshots/lesson-hi-mobile.png) |
| ![Simulation state](screenshots/lesson-simulation-desktop.png) | |
| ![Schematic figure](screenshots/lesson-diagram-desktop.png) | |
| ![Practice setup](screenshots/practice-desktop.png) | |
| ![Speaking rehearsal](screenshots/speaking-desktop.png) | |

## Known gaps (explicit)

- Voice tutor (`/voice/ws`) is not implemented; there is no simulated voice
  dock or invented tutor answer.
- Progress is not posted to `/v1/progress/events`; lesson checks, practice and
  speaking results are labelled device-only. Server summaries show only real
  backend data.
- Practice is a client-side reviewed bank, not the server adaptive session
  engine; rules for weak-topic/daily/retry sessions and server scorekeeping are
  not wired.
- Speaking is local rehearsal/self-check only: no upload, no automatic
  evaluation, no attempt history API.
- Tests/series can list real series/history but cannot start or sit a test.
- Generated interactive artifacts are not rendered in sessions.
- Google OAuth is not exposed on the auth screens.
- Admin has no run/topic triggers or log streaming; token entry is in-tab only.
- Backend email links still target removed `/verify-email` / `/reset-password`
  paths; a deployment must point them at the frontend routes.
- Pipeline/deployment assets (Dockerfiles, compose/k8s web services,
  `scripts/publish-frontend.sh`, SEO generation and related evals) still assume
  the removed legacy shell; this concept is previewable now via the static
  command above and those pipeline changes are listed in the doctrine §11.
