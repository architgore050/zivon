# Bench — a study instrument for Zivon

**Concept:** B-1 (Concept Set B, clean-room rebuild)
**Branch:** `frontend-concept/b-bench` (based on `frontend-reset/b`)

**One-line thesis:** Zivon should feel like a well-made physics study instrument:
quiet dark chrome, illuminated ivory working plates, and real readouts that respond to
the student.

**Companion direction:** the other concept in set B, **Edition**, lives on its own branch
and PR with a different thesis, type system and lesson layout. Bench is not a themed
version of Edition and does not reuse the old Field Notes design.

---

## What was built

Bench is a complete static public frontend plus the account app shell:

- **Home** — dark graphite, real physics figure on an ivory plate, real interactive
  check, real catalogue counts and the language editions. No fake proof or dashboard
  metrics.
- **Catalogue** — the 10 published chapters as lesson rows, grouped by class, with the
  real block/check/workbook/diagram counts and language links. No narration is claimed
  where none exists.
- **30 localized lesson pages** — English, Hindi and Hinglish, using the preserved
  manifests and `i18n/*.json`. All blocks, checks, worked examples, reveals, diagrams and
  the ten simulations render. Status/source badges, glossary, sources, report form and
  the voice dock are present.
- **New simulations** — all ten simulations in `frontend/assets/lesson.js` were written
  from the block specs (no old JS reused). They compute from the authored controls and
  defaults; the UCM animation is user-controllable and reduced-motion-aware.
- **Voice dock** — consent gate, guest session, `/voice/ws` client, PCM16 capture and
  playback, typed fallback, context snapshot, reconnection and barge-in/interrupt.
- **Account app shell** — sign-in/register, dashboard, personalized hub/session,
  practice, speaking prompts/attempts, tests/series, progress, SWOT, settings and local
  preferences.
- **Supporting pages** — how-it-works, about, accessibility, privacy, 404, login
  redirect, verify-email, reset-password; all self-contained, same-origin, no remote
  requests.
- **New design doctrine** — [`docs/frontend/design-doctrine.md`](../../design-doctrine.md)
  (Bench thesis, tokens, typography, layout, components, motion, states, accessibility,
  content rules, implementation, library basis).
- **Key-free parity test** — `testing/frontend/test_concept_b_site.py`.

The preserved content files, `factory/`, backend routes, data schema and audio files
were not edited by this concept.

---

## Library-informed direction

The concept was developed against the shared guidance in the external agent library
(`skills/frontend-design`, `skills/taste`, `skills/be-ambitious`, the interface-style
notes, technology selection, CSS/performance guidance, typeface selection, WCAG
fundamentals, UX/UI fundamentals, the AI-design failure catalogue, visual QA and the
use-case/pattern index). The library is a method reference, not a visual template.

The usable principles and the deliberate departures are recorded in
[`design-doctrine.md` §12](../../design-doctrine.md#12-library-basis-and-intentional-departures).
Short version:

- **Commit to one direction, let real content carry it.** The hero's brightest object is
  a real refraction figure and a real check, not an illustration or a feature card.
- **Instrument, not dashboard or game.** Mono readouts, hairline rules, flat planes,
  one signal colour. No fake streaks, no scores, no "98% mastered" claims.
- **Static-first and small.** Vanilla JS, local subsetted fonts, no framework, no CDN,
  no analytics, no stock imagery.
- **All states have words.** Unavailable voice, no narration, blocked microphone,
  no backend, logout, new account and empty lists all explain themselves.
- **Accessibility is a build rule.** Semantic headings, 44px primary targets, visible
  focus, native details/dialogs, reduced motion, real labels on canvas/simulation
  controls, no colour-only feedback.

Intentional library departures are recorded in the doctrine: captions on educational
figures, a long-form lesson rather than one-section-per-screen, a desktop outline, and
a larger-than-100KB Devanagari font total on Hindi pages.

---

## Preview

```bash
cd /tmp/zivon-frontend-rebuild-b
python3 scripts/frontend/build.py
cd frontend
python3 -m http.server 8080
# http://127.0.0.1:8080/
```

- Lesson audio is fetched from `/audio/`; it plays in the static preview.
- Voice, reports and the account app need the backend through a **same-origin** `/v1`
  and `/voice` proxy. Without one, those parts show honest unavailable states and no
  fake answer. No CORS mode is assumed.
- App routes: `/app/` (hash routes), `/login/`, `/verify-email/`,
  `/reset-password/`.
- Key-free test: `python3 -m unittest testing.frontend.test_concept_b_site -v`.

---

## Content-preservation evidence

The builder reads the preserved content tree without editing it.

| Fact | Count |
|---|---:|
| Published topics | 10 (Class 9: 2; Class 10: 4; Class 11: 4; Class 12: 0) |
| Localized lesson pages | 30 (10 × en/hi/hi-Latn) |
| Blocks per locale | 437 (109 text, 176 check, 86 worked example, 29 reveal, 27 diagram, 10 simulation) |
| Blocks across all three locales | 1,311 |
| Available narration references | 582 unique `.opus` paths across 6 narration manifests |
| `.opus` files retained | 623 (41 are not referenced by current narration maps) |
| Translated locale bundles verified | 20; no fallback blocks in any topic |
| Manifest / i18n files | 30 manifests, 30 i18n bundles |
| Site pages written by the builder | 37 (30 lessons + 7 static) plus robots.txt |

`testing/frontend/test_concept_b_site.py` runs the builder and checks every block in
every locale against the source JSON: text, options, answers/explanations, worked steps
and answers, reveal steps, captions, simulation fields and every audio path. It also
checks language links, `html lang`, one `h1` per page, no inline scripts/styles, no
third-party URLs and the presence of CSP. **9 tests, 0 failures** on the final run.

Known content-model note (confirmed by the lead, 2026-12-16):
`i18n.lesson.sections[].paragraphs` carries section-level source/translation prose that
is not the same text as the text blocks, and a small number of sections have no blocks
at all. The old published renderer also rendered only the block prose inside section
wrappers; those orphan section paragraphs were never in the published HTML. They are
source/translation intermediates, not visible website content. Bench therefore treats
the block specs as the authoritative published lesson and does not render that prose.
If it is ever wanted as visible content, that is a new product/content decision and
pipeline change, not parity work — see [Known gaps](#known-gaps-and-tradeoffs).

---

## Design and UX highlights

- **Hero with real content.** The home page's first viewport shows the thesis, a real
  refraction diagram on an ivory plate with its caption, the actual counts (10 lessons,
  3 languages, 176 checks per language), and an honest language fact line.
- **Real check, real answer behaviour.** The home and lesson checks are usable: radio
  options, a numeric input, a Check action, a polite live feedback region and a native
  `<details>` explanation that is unavailable before commit. No score, no lock, retry
  allowed. The explanation is not auto-opened.
- **Reading surface, not card grid.** A desktop sticky outline, mobile contents
  disclosure, reading progress, section numbers, 68ch measure, and block-specific
  layouts for text, diagrams, checks, worked examples, disclosures, simulations and
  narration.
- **Instrument plates.** Authored SVGs sit on warm ivory plates, not recoloured; check
  and simulation controls are flat, sharp and labelled. All ten simulations use real
  formulas typed from the specs and show derived measurements.
- **Localized by structure.** All three locale pages are generated from preserved
  bundles; the language tabs keep the reader on the same chapter. Hindi typography
  disables tracking and increases line-height so matras have room. Locale/shell strings
  are concept-authored in `ui_strings.py` and need native-speaker review.
- **Voice dock.** The dock is anchored to the page, asks for consent first, never opens
  a microphone before consent, supports hold-to-talk with pointer and keyboard,
  interrupts playback, has a typed fallback, and speaks/reports its real state. It does
  not store transcripts or audio in browser storage.
- **Application screens.** The app is a quieter extension of the same system: sign in,
  real dashboard counts, a personalized teaching hub/session view, a working chapter
  practice loop, real reading prompt/attempt lists, series/papers read-only, progress,
  SWOT, settings and account controls. See below for the exact coverage and gaps.

---

## Account app coverage

**Files:** `frontend/app/index.html`, `frontend/assets/app.js`,
`frontend/assets/app.css`, `frontend/assets/account-pages.js`, plus the static
account pages in `frontend/login/`, `frontend/verify-email/` and
`frontend/reset-password/`.

**Implemented routes/screens:** `#/login`, `#/register`, `#/dashboard`,
`#/personalized`, `#/personalized/<id>`, `#/practice`, `#/practice/<id>`,
`#/speaking`, `#/tests`, `#/tests/<slug>`, `#/progress`, `#/swot`, `#/settings`.

**Real API surface used:**

- Auth: `GET /v1/auth/session`, `POST /v1/auth/login`, `POST /v1/auth/register`,
  `POST /v1/auth/logout`; Google browser link `/v1/auth/google/start`; static
  verify/reset pages call `POST /v1/auth/verify-email`,
  `POST /v1/auth/request-password-reset`, `POST /v1/auth/reset-password`.
- Progress: `GET /v1/progress/summary`.
- Personalized: `GET /v1/personalized/catalog`, `GET /v1/personalized/usage`,
  `GET /v1/personalized/sessions`, `POST /v1/personalized/sessions`,
  `GET /v1/personalized/sessions/{id}`, `POST /v1/personalized/sessions/{id}/turns`,
  `POST {id}/resume`, `POST {id}/end`; `GET/PUT/DELETE /v1/me/preferences` for personal
  instructions; `GET /v1/me/export`.
- Practice: `GET /v1/practice/history`, `POST /v1/practice/sessions`,
  `GET /v1/practice/sessions/{id}`, `POST {id}/answers`, `POST {id}/complete`.
- Speaking: `GET /v1/speaking/prompts`, `GET /v1/speaking/attempts`.
- Tests/series: `GET /v1/series`, `GET /v1/series/{slug}`.
- SWOT: `GET /v1/swot`, `GET /v1/swot/explain`.
- Settings/profile: `GET/PATCH /v1/me`, `GET/PUT/DELETE /v1/me/preferences`,
  `GET /v1/me/export`, account delete.
- Titles/fallbacks: `GET /v1/catalog` (the backend's published catalogue; the static
  catalogue remains the public source for lesson titles).

**App behaviour:** cookies are HttpOnly and same-origin; the CSRF token from
`/v1/auth/session` is kept in memory and sent as `X-CSRF-Token` on non-GET requests.
API data enters the DOM only via text nodes/`textContent` (no `innerHTML`); URL paths are
built with `encodeURIComponent`. The app has a strict CSP and a `<noscript>` fallback.
It uses the JSON event fallback for personalized turns (`Accept: application/json`), not
SSE.

**App local preferences:** four browser-only UI preferences are stored under
`zivon.app.uiPrefs.v1` (content language, read-aloud pace, tutor depth, data saver) and
are explicitly labelled local. This is the storage the privacy page describes. It does
not change the public static lesson's behaviour in this build. The public site stores
only `zivon.deviceId` and `zivon.voiceConsent`.

**App verification:** the implementation was exercised at 1440×900 and 390×844 against
a local mocked API for all 11 screens, login/register, a personalized message/check
turn, the practice flow, settings PATCH/PUT and sign-out; the mocked run reported no
page errors, no horizontal overflow and an `h1` on each screen. This QA pass separately
loaded `/app/` at both widths: it redirected to `#/login`, showed the sign-in form and
honest service-unavailable banner, had no console/page errors, no horizontal overflow
and **0 axe violations**. The static sign-in capture is in the gallery. No live backend
or real user account was available.

**Known app gaps (do not read as done):**

- Personalized turns use the JSON fallback, not SSE streaming. No artifact viewer; the
  session delete and loading messages older than the last 50 are not wired.
- Speaking shows real prompts and saved attempts but does **not** record/upload audio,
  submit evaluation, or let the student delete an attempt.
- Tests/series are read-only: no test-taking, autosave, submit, review, or chapter/custom/
  retry builders.
- No admin screens; no password-change form in settings.
- The local preferences are persistence only for some controls in this build; they do
  not all affect behaviour yet and are not server settings.
- No live-backend verification of the authenticated screens in this pass.

---

## Accessibility and performance

**Accessibility:** axe-core reported **0 violations** (WCAG 2.0/2.1/2.2 A+AA tags) on
home, catalogue, Light EN, Light HI, Motion in a Plane, Privacy, and the app sign-in at
desktop and mobile. 320px reflow passed on six representative pages; no horizontal
overflow. The skip link is first focus and visible; mobile nav opens; the check
explanation is hidden until commit; the audio control plays a real Opus file; reduced
motion starts the UCM simulation paused; the consent dialog traps focus and closes on
decline. The tests and exact results are in [`qa-report.md`](qa-report.md).

This is not a formal WCAG audit and no screen reader or real Android device was used.
The app's authenticated screens were not axe-audited, only exercised in the mocked
walkthrough.

**Performance (measured, local):**

| Asset | Raw | gzip |
|---|---:|---:|
| site.css | 58.4 KB | 9.8 KB |
| site.js + lesson.js + voice.js | 87.1 KB | 20.9 KB |
| app.css | 22.3 KB | 4.1 KB |
| app.js | 172.1 KB | 38.0 KB |
| IBM Plex Sans + Mono (Latin) | 71.4 KB | — |
| Noto Sans Devanagari | 123.3 KB | — |
| largest lesson HTML (Light) | 109.7 KB | 17.5 KB |

The public and app JS/CSS are within the repository's soft budgets (JS ≤150 KB gzip,
CSS ≤50 KB gzip). Hindi pages exceed the earlier 100 KB font-total guideline because
the Devanagari face is self-hosted; this is a recorded tradeoff (no remote font).
There is no framework, no remote request and no page-load simulation loop. The hard
weak-Android interaction/long-task budget was not measured on a physical device.

**Deployment dependencies:** the voice client assumes the documented server→client
PCM16 48 kHz downlink and the current consent/notice version (`zivon-voice-notice-v1`
default; `CONSENT_VERSION = "v1"`). If deployment changes those, align the client. The
app and voice need same-origin `/v1`/`/voice`; the static server alone cannot exercise
them. The consent copy is a concept draft and requires legal/counsel review before
provisioning to children.

---

## Known gaps and tradeoffs

1. **No live voice WebSocket test.** The protocol client is implemented from the
   `docs/specs/voice-agent/ws-contract.md` and the `voice/ws_api.py` contract, but no
   voice backend or vendor keys were available in this environment. The static-preview
   decline path and the no-service state are tested; real STT/TTS, interruption and
   resume are not. The audio sample rate, consent version and WS subprotocol assumptions
   must be aligned at deployment.
2. **No live account/API test.** The app is built against the backend routes and its
   mocked walkthrough, but no backend was running. Real auth cookies/CSRF, real quota
   responses, and live speaking/practice/personalized data are not verified here.
3. **Section-level source prose is not rendered (confirmed parity).**
   `i18n.lesson.sections[].paragraphs` can differ from the text blocks, and a few
   sections have no blocks. The lead confirmed the old renderer also published only block
   prose inside section wrappers, so these paragraphs were never in the published HTML;
   they are source/translation intermediates. Bench treats the 437 block specs per locale
   (plus the audio references) as authoritative. Rendering this prose would be a new
   product/content decision and would need a separate pipeline/component change, not a
   parity fix.
4. **App feature gaps** as listed above: no SSE, no speaking recording/submission, no
   test-taking, no admin, no artifact viewer, no session delete, no password change.
5. **No real device performance run.** No service worker/offline page cache; the offline
   chip covers the already-loaded page and client-side checks, not reloading/navigation
   offline. No analytics (intentional). No search (not in this concept).
6. **No native-speaker review of concept-authored chrome.** Hindi/Hinglish labels in
   `ui_strings.py` are drafted for this concept; the lesson blocks are preserved
   translations. Translation status shown in the UI is the preserved verification data.
7. **Stale deployment pipeline.** `factory/render.py`, `factory/catalogue.py`,
   `factory/link.py`, `scripts/gen-seo-files.py`, `scripts/publish-frontend.sh`,
   `Dockerfile.frontend`, `docker/nginx.conf` and the CI frontend-image smoke test still
   contain the old generated HTML / `courses.js` / removed-path assumptions. The
   concept's local build and tests pass; the deployment path is deliberately left for
   the chosen concept's integration work and is listed exactly below.
8. **No full-site accessibility audit or test on a physical low-end Android phone**;
   no screen-reader pass yet. The app authenticated screens have not been axe-audited.
9. **No sitemap/canonical** in the default local build; the builder accepts
   `--site-origin` and can add them once the production origin is known. Robots.txt is
   emitted.
10. **Model/pipeline:** no factory changes were made; content generation, translation,
    narration and assessment pipelines are untouched. The builder consumes their
    preserved outputs.

---

## Pipeline and output changes needed

The concept is intentionally self-contained: it runs by serving `frontend/`, and the
content factory is untouched. A chosen concept needs the following in the deployment /
publish pipeline (not done here):

1. **Replace the old page-generation path with the new build.**
   - The current factory still emits the old `courses/` HTML and `courses.js`
     (`factory/render.py`, `factory/catalogue.py`, `factory/link.py`,
     `scripts/gen-seo-files.py`; the publish script requires both).
   - Wire `python3 scripts/frontend/build.py --content <content-root> --out <site-root>`
     into the factory's publish stage (or run it as a post-generation step) and stop
     emitting the old HTML/`courses.js`/`courses.js` checks. The preserved
     `manifest.json` and `i18n/*.json` stay the content source. The factory content
     stages are not changed by this concept.
2. **Rewrite `scripts/publish-frontend.sh`.** It currently copies `courses/`,
   `courses.js`, `catalogue.json` and locale hubs and runs old version/hook/SEO gates.
   Mirror the new generated pages and the hand-maintained app/auth assets instead; no
   `courses.js`; keep the audio mirroring and integrity gates adapted to the new output.
3. **Update `Dockerfile.frontend`.** Its `COPY` list still names removed directories
   (`catalogue`, `class-9-physics`, `method`, `pricing`, `terms`, `contact`, `status`,
   etc.). Copy the new shell/output paths: `index.html`, `404.html`, `robots.txt`,
   `courses/`, `assets/`, `about/`, `accessibility/`, `how-it-works/`, `privacy/`,
   `app/`, `login/`, `verify-email/`, `reset-password/`. Decide whether the generated
   lesson HTML is baked (current snapshot) or regenerated at deploy time on the
   volume/PVC; the current hand-maintained-shell/volume model must be made explicit.
4. **Update `docker/nginx.conf` route map.**
   - Remove the backend SSR proxy for `/app`, `/login`, `/signup`, `/verify-email`,
     `/forgot-password`, `/reset-password`, `/onboarding`, `/logout`; serve the static
     app/auth pages instead (keep `/v1` auth/API, `/api` and `/voice` proxies with the
     WS upgrade headers).
   - Remove the `/courses` → removed catalogue rewrite; serve the generated
     `/courses/index.html` catalogue and the localized lesson routes, with directory
     redirects/slash handling.
   - Keep `/v1` and `/voice` same-origin. Update the edge CSP for the generated pages and
     the app (the pages also emit meta CSP); review `connect-src 'self'` and any WS
     allowances.
   - If auth email links/redirects are `/verify-email`, `/reset-password`, `/login`,
     make sure those static routes resolve (our app/login pages preserve query strings).
5. **Update the CI frontend-image smoke test.** It asserts removed copy/assets:
   `Find your chapter`, `/method/`, `/class-9-physics/`, `/assets/product.css`,
   `/assets/zivon.css`, `/assets/product.js`, `/assets/zivon.js`. Rewrite it for the
   new home/catalogue/lesson/app strings and assets. Until then that job is expected to
   fail even though the key-free test suite and local build pass.
6. **Update the no-longer-true legacy checks/config.** `scripts/gen-seo-files.py` reads
   `courses.js`; `factory/catalogue.py`/`factory/link.py` require `courses.js` and old
   asset paths; any CI/eval tests referencing the removed `frontend/assets/product.*` or
   `zivon.*` shell should be retired or retargeted. Do not change content stages to make
   design fit.
7. **Wire the new key-free test into CI.** The `.github/workflows/ci.yml` tests job has
   a path-guarded loop for `docs`, `deployment`, `backend`, `voice`, `translation`,
   `narration`, `observability`, `logging_manager`, `evals`, `skills` and `e2e`; it does
   not currently list `frontend` (that suite was removed in the reset). Add `frontend`
   to that loop or add an explicit `python -m unittest discover -s testing/frontend -t .
   -v` step. The suite is stdlib-only, offline and key-free. Workflow changes were
   outside this concept branch's remit, so this is listed rather than applied.
8. **No backend changes are needed for the static site or voice contract.** The app is
   same-origin and uses the existing endpoints. If an edge CSP exists, it must allow the
   static auth pages and the API/WS calls.

---

## Screenshot gallery

All captures are of the built static site in this branch. Viewports are 1440×900 unless
noted. The app sign-in capture is the honest static-preview state (no `/v1` backend).

| | |
|---|---|
| ![Home desktop](screenshots/01-home-desktop.png) Home desktop | ![Home sections](screenshots/02-home-bands.png) Home sections |
| ![Home mobile](screenshots/03-home-mobile.png) Home mobile (390×844) | ![Catalogue](screenshots/04-catalogue-desktop.png) Catalogue |
| ![Lesson desktop](screenshots/05-lesson-desktop.png) Light lesson | ![Check](screenshots/06-check-correct.png) Real check, correct state |
| ![Lesson Hindi](screenshots/07-lesson-hindi.png) Light lesson, Hindi | ![Simulation](screenshots/08-simulation.png) Projectile simulation |
| ![Lesson mobile](screenshots/09-lesson-mobile.png) Lesson mobile (390×844) | ![Consent](screenshots/10-voice-consent.png) Voice consent gate |
| ![App sign-in](screenshots/11-app-sign-in.png) App sign-in (static preview) | |

---

## Review notes

- The public pages have no third-party requests, no inline scripts/styles and no
  fake data. The counts come from the preserved content; the app hides or denotes empty
  states when there is no data.
- The section-prose question in gap 3 is settled for this concept: block specs are
  authoritative and the old renderer did not publish the orphan prose. The most important
  remaining integration work is the deployment/pipeline list above.
- CI status and the frontend-image job caveat are recorded in
  [`qa-report.md`](qa-report.md) and in the PR.
