# Edition — every chapter, a cover story

**Concept:** B-2 (Concept Set B, clean-room rebuild)
**Branch:** `frontend-concept/b-edition` (based on `frontend-reset/b`)

**One-line thesis:** Every chapter is an edition — a bright, colour-coded cover, a real
reading sequence and a study magazine that is the chapter, not a wrapper around it.

**Companion direction:** the other concept in set B, **Bench**, lives on its own branch
and PR with a dark-instrument thesis. Edition is not a recolour of Bench; it has its own
composition, type, palette, lesson cover, double-page home rhythm and app skin.

---

## What was built

- **Home** — a full-bleed cobalt cover spread with the real Light chapter figure and
  real check in its first viewport; then a white reading spread, a cool-grey check
  spread, a highlighter-yellow ask spread, a white language index and a black class
  shelf. No fake proof or metric tile.
- **Catalogue** — a yellow "Editions" page head, class-colour section bands, and lesson
  index rows with real block/check/worked-example/diagram counts and language links.
  Class colour is wayfinding, not ranking.
- **30 localized lesson pages** — English, Hindi and Hinglish from the preserved
  manifests/i18n. A full-bleed class-colour **cover** replaces the dark bench header: back
  link, kicker, huge title, inverted language tabs, source/translation status, read-aloud
  status, real counts and source line. The inside has a **Contents disclosure instead of
  a sidebar**, oversized section numbers, white diagrams, white checks and simulations,
  worked-example and reveal panels, sources and the voice dock.
- **New simulations** — all ten in `frontend/assets/lesson.js`; white chart plates with
  Archivo labels, class-colour slider; UCM is user-controlled and reduced-motion aware.
- **Voice dock** — same product contract (consent, guest session, `/voice/ws`, PCM16
  capture/playback, typed fallback, snapshots, barge-in, reconnect) in an Edition skin.
- **Account app shell** — the app's shared logic with Edition strings and a light,
  black-framed app skin: sign-in/register, dashboard, personalized, practice, speaking
  prompts/attempts, tests/series, progress, SWOT, settings, static login/verify/reset
  pages.
- **Supporting pages** — how-it-works, about, accessibility, privacy, 404.
- **New design doctrine** — [`docs/frontend/design-doctrine.md`](../../design-doctrine.md)
  with Edition's thesis, tokens, Archivo type, cover/contents layout, components,
  motion, states, accessibility, content rules, implementation and library basis.
- **Key-free parity test** — `testing/frontend/test_concept_b_site.py`.

Preserved content, audio, backend routes, data model and `factory/` were not edited.

---

## Library-informed direction

Edition was developed against the shared guidance in the external agent library
(`skills/frontend-design`, `skills/taste`, `skills/be-ambitious`, interface-style notes,
typeface selection, CSS/performance guidance, WCAG fundamentals, UX/UI fundamentals,
the AI-design failure catalogue, visual QA, and the use-case/pattern index). The full
principle-by-principle basis and departures are in
[`design-doctrine.md` §12](../../design-doctrine.md#12-library-basis-and-intentional-departures).

The useful direction was **an editorial/print idea, not "a magazine website"**: a
colour-coded cover for every chapter, a strong variable type family doing all the work,
a highlighter accent, and a white reading interior. The library's warnings against fake
social proof and invented editorial furniture were treated as hard rules: there is no
invented publication name, issue date, byline, cover line, quote or audience metric.

Intentional departures: full-bleed saturated covers and very large type (kept within
measured contrast), educational captions and source lines, a continuous reading lesson
rather than one section per screen, Hindi typography with no tracking and extra leading,
a self-hosted Devanagari font that pushes Hindi page font totals over the old 100 KB
guideline, and shared behaviour primitives with Bench without sharing its visual system.

---

## Preview

```bash
cd /tmp/zivon-frontend-rebuild-b
python3 scripts/frontend/build.py
cd frontend
python3 -m http.server 8080
# http://127.0.0.1:8080/
```

- Lesson audio is served from `/audio/` and plays in the static preview.
- Voice, reports and the account app need the same-origin `/v1` and `/voice` proxies;
  without them they show honest unavailable states. No CORS mode is assumed.
- App routes: `/app/` hash routes, `/login/`, `/verify-email/`, `/reset-password/`.
- Tests: `python3 -m unittest discover -s testing/frontend -t . -v`.

---

## Content-preservation evidence

The builder reads the preserved content tree without editing it.

| Fact | Count |
|---|---:|
| Published topics | 10 (Class 9: 2; Class 10: 4; Class 11: 4; Class 12: 0) |
| Localized lesson pages | 30 (10 × en / hi / hi-Latn) |
| Blocks per locale | 437 (109 text, 176 check, 86 worked example, 29 reveal, 27 diagram, 10 simulation) |
| Blocks across all three locales | 1,311 |
| Available narration references | 582 unique `.opus` paths across 6 narration manifests |
| `.opus` files retained | 623 (41 not referenced by current narration maps) |
| Translated locale bundles verified | 20; no fallback blocks in any topic |
| Manifest / i18n files | 30 manifests, 30 i18n bundles |
| Site pages written by the builder | 37 (30 lessons + 7 static) plus robots.txt |

`testing/frontend/test_concept_b_site.py` runs the builder and checks every block in
every locale against the source JSON: text, question/options/answer/explanation, worked
steps/answer, reveal steps, diagram captions, simulation fields/controls, all audio
references, language links, `html lang`, one h1, skip link, CSP, no inline script/style,
no third-party URLs. **9 tests, 0 failures** on the final run.

**Section-prose decision (confirmed by lead, 2026-12-16):**
`i18n.lesson.sections[].paragraphs` holds source/translation intermediate prose that
differs from the block text and, for a few sections, has no corresponding blocks. The
lead confirmed the old published renderer also published only block prose inside section
wrappers; those orphan paragraphs were never published site content. Edition treats the
**437 block specs per locale plus audio references** as authoritative and does not render
that prose. Rendering it would be a new product/content decision and pipeline change, not
parity work. This is documented as a known gap.

---

## Design and UX highlights

- **A real cover per class.** Class 9 is orange with ink text, Class 10 cobalt with white
  text, Class 11 emerald with white text (Class 12's yellow is reserved; no content yet).
  The cover is a real page header with the chapter, languages and actual counts. It is
  not a decorative banner.
- **A different home composition.** The home opens with a cover spread: a huge
  high-waisted headline across a full-bleed cobalt field, standfirst/actions on the left
  and a white, black-framed diagram panel with a hard yellow offset on the right. The page
  then changes colour and temperature spread by spread (white, cool grey, highlighter
  yellow, white, black). This is not Bench's dark split hero.
- **Reading by contents, not sidebars.** Lessons use a visible "Contents" disclosure at
  the head of the reading column on every viewport. The absent sidebar is the point: the
  chapter opens like an issue, not a documentation site.
- **Magazine section rhythm.** Section numbers are large, dark-accent numerals; the
  objectives/glossary symbols intentionally do not become huge; check cards are white with
  2px black frames; selected choices are highlighter yellow; worked examples carry a
  class-colour spine; diagrams are white plates.
- **Real controls, real behaviour.** Checks commit client-side, hide explanations until
  commit, allow retry and show no score. Audio plays real Opus files. The UCM simulation
  starts paused under reduced motion. The ten simulations compute from their specs.
- **Language and typography.** All three locales are real pages. Hindi removes tracking
  and increases leading; Archivo carries the Latin editorial voice while Noto Sans
  Devanagari shapes Hindi. English/Hindi/Hinglish language labels are autonyms.
- **Voice dock and consent.** Consent is requested before the microphone, the dock shows
  its state in words, supports hold-to-talk by pointer/keyboard and the typed fallback,
  and never stores transcripts/audio in browser storage. The Edition skin uses white,
  black and the class accent.
- **App continuity.** Sign-in and the authenticated app are light paper with black framed
  panels, a highlighter service banner and a black footer. The static sign-in capture is
  the honest no-backend state. App logic is shared with the companion concept; the skin
  and strings are Edition's.

---

## Account app coverage

**Files:** `frontend/app/index.html`, `frontend/assets/app.js`,
`frontend/assets/app.css`, `frontend/assets/account-pages.js`, and the static
`frontend/login/`, `frontend/verify-email/`, `frontend/reset-password/` pages.

**Routes/screens:** `#/login`, `#/register`, `#/dashboard`, `#/personalized`,
`#/personalized/<id>`, `#/practice`, `#/practice/<id>`, `#/speaking`, `#/tests`,
`#/tests/<slug>`, `#/progress`, `#/swot`, `#/settings`.

**API surface used (same as the shared app implementation):**

- Auth `GET /v1/auth/session`, `POST /v1/auth/login`, `POST /v1/auth/register`,
  `POST /v1/auth/logout`; Google browser link `/v1/auth/google/start`; static
  verify/reset pages call `POST /v1/auth/verify-email`,
  `POST /v1/auth/request-password-reset`, `POST /v1/auth/reset-password`.
- Progress: `GET /v1/progress/summary`.
- Personalized: `GET /v1/personalized/catalog`, `/v1/personalized/usage`,
  `/v1/personalized/sessions`, `POST /v1/personalized/sessions`,
  `GET /v1/personalized/sessions/{id}`, `POST .../{id}/turns`, `POST .../{id}/resume`,
  `POST .../{id}/end`; `GET/PUT/DELETE /v1/me/preferences`; `GET /v1/me/export`.
- Practice: `GET /v1/practice/history`, `POST /v1/practice/sessions`,
  `GET /v1/practice/sessions/{id}`, `POST .../{id}/answers`, `POST .../{id}/complete`.
- Speaking: `GET /v1/speaking/prompts`, `GET /v1/speaking/attempts`.
- Tests/series: `GET /v1/series`, `GET /v1/series/{slug}`.
- SWOT: `GET /v1/swot`, `GET /v1/swot/explain`.
- Settings/profile: `GET/PATCH /v1/me`, `GET/PUT/DELETE /v1/me/preferences`,
  `GET /v1/me/export`, account delete.
- Titles/fallbacks: `GET /v1/catalog`.

**Behaviour:** same-origin cookies, CSRF token held in memory and sent as `X-CSRF-Token`
on non-GET, API data only through text nodes/`textContent` (no `innerHTML`), no inline
styles/scripts, strict CSP and `<noscript>`. Personalized turns use the supported JSON
event fallback (`Accept: application/json`), not SSE.

**Local preferences:** four browser-only UI prefs under `zivon.app.uiPrefs.v1` (content
language, read-aloud pace, tutor depth, data saver), labelled local; they are not sent to
the server. The privacy page describes exactly those four and the OS-level
reduced-motion query. The public site stores only `zivon.deviceId` and
`zivon.voiceConsent`.

**Verification:** the app logic was exercised in a local mocked-API walkthrough of all 11
screens, login/register, personalized message/check, practice flow, settings and sign-out
on the companion Bench branch; the Edition branch carries the same `app.js` behaviour
with Edition strings/skin. On this branch we loaded `/app/` at 1440×900 and 390×844 (it
redirects to `#/login`, shows the sign-in form and honest service-unavailable banner, no
page errors, no horizontal overflow, axe **0**), and rendered a mocked-dashboard fixture
without page errors or axe violations. That fixture was QA-only and is not committed. No
live backend or real account was available.

**Known app gaps (not done):** no SSE streaming; no artifact viewer; no session delete or
loading older than the last 50 messages; speaking records no audio, does no
upload/evaluation submit and no attempt delete; tests/series are read-only (no taking,
autosave, submit, review or builders); no admin; no password-change form in Settings; some
local preferences do not affect behaviour yet; no live-backend verification of
authenticated screens in this pass.

---

## Accessibility and performance

- `axe-core` WCAG 2.0/2.1/2.2 A+AA tags: **0 violations** on home, catalogue, Light EN,
  Light HI, Motion in a Plane, Privacy, and Edition app sign-in at desktop/mobile. The
  mocked dashboard fixture also returned 0.
- 320px reflow passed on home, catalogue, both Light locales, simulation lesson and
  privacy; no horizontal page scroll. Skip link first with visible focus; mobile nav
  opens; check explanation hidden until commit; audio plays a real Opus file;
  reduced-motion UCM starts paused; consent dialog contains focus and closes on decline.
- Measured sizes (raw / gzip): Edition `site.css` 89.2/14.9 KB (includes the shared
  accessible component skeleton plus the Edition layer); `site.js` + `lesson.js` +
  `voice.js` 87.1/20.9 KB; `app.css` 24.6/4.5 KB; `app.js` 172.1/38.0 KB; Archivo Latin
  69.0 KB; Noto Sans Devanagari 123.3 KB; largest lesson HTML 109.7/17.5 KB. JS/CSS are
  within the repository soft budgets; Hindi font totals exceed the old 100 KB guideline
  because the shaper is self-hosted.
- Not done: formal WCAG audit, screen-reader pass, physical low-end Android performance
  run, iOS/browser matrix, or axe audit of all authenticated app screens.

Full results are in [`qa-report.md`](qa-report.md).

---

## Known gaps and tradeoffs

1. **Voice is not live-tested.** The WebSocket client follows the documented contract
   (PCM16 48 kHz downlink, 16 kHz LE uplink, consent, typed fallback, snapshots, barge-in,
   reconnect) and static no-service/consent states are tested; no backend or vendor keys
   were available. Consent copy is concept draft and needs counsel review. Deployment
   must align TTS sample rate/consent version.
2. **No live account/API test.** Shared app logic was verified against mocked APIs; this
   branch independently checked static sign-in and a dashboard fixture only.
3. **Section-level source prose is not rendered** (confirmed by the lead as not part of
   the old published output). Blocks + audio are the parity bar; rendering that prose
   would be a new product/content decision.
4. **Deployment pipeline still old:** factory/publish/Docker/nginx/CI still describe the
   removed Field Notes HTML/`courses.js`/asset paths. Not modified here. Exact changes
   are below.
5. **No service worker/offline page cache**; the offline chip covers the already-loaded
   page and client checks, not reload/navigation offline. No analytics (intentional);
   no search in this concept.
6. **No native-speaker review** of concept-authored Hindi/Hinglish chrome in
   `ui_strings.py`; lesson blocks are preserved translations.
7. **No full accessibility or physical-device performance sign-off**; app authenticated
   screens are not axe-audited; no sitemap/canonical in the default local build
   (`--site-origin` can add them).
8. **No admin screens**; no speaking recording/test-taking; see app gaps.
9. **Edition reuses the shared clean-room component/behaviour skeleton** with Bench for
   consistency and lower duplication; its visual system, page compositions, type, tokens
   and app skin are distinct. It loads no Bench stylesheet.

---

## Pipeline and output changes needed

No factory/backend/pipeline files were modified. A chosen concept needs:

1. **Replace the old page-generation path.** `factory/render.py`, `factory/catalogue.py`,
   `factory/link.py` and `scripts/gen-seo-files.py` still emit/check old `courses/` HTML
   and `courses.js`. Wire
   `python3 scripts/frontend/build.py --content <content-root> --out <site-root>` into the
   publish stage (or run it after content generation) and retire the old HTML/courses.js
   output/asset checks. The existing manifests/i18n remain the content source; content
   stages stay unchanged.
2. **Rewrite `scripts/publish-frontend.sh`** for the new generated pages and app/auth
   assets; no `courses.js`; keep audio mirroring and adapt the integrity gates.
3. **Update `Dockerfile.frontend`** COPY paths (old `catalogue`, `class-9-physics`,
   `method`, `pricing`, `terms`, `contact`, `status` etc. are gone). Copy the new shell
   (`index.html`, `404.html`, `robots.txt`, `assets/`, `about/`, `accessibility/`,
   `how-it-works/`, `privacy/`, `app/`, `login/`, `verify-email/`, `reset-password/`,
   generated `courses/`) and decide whether generated lessons are baked or regenerated on
   the volume/PVC.
4. **Update `docker/nginx.conf`:** remove backend SSR proxy for `/app`, `/login`, `/signup`,
   `/verify-email`, `/forgot-password`, `/reset-password`, `/onboarding`, `/logout` and
   the removed `/courses` → catalogue rewrite; serve the static app/auth pages and
   generated `/courses/index.html`/lessons with directory redirects; keep same-origin
   `/v1`, `/api` and `/voice` (WS upgrade) proxies; align CSP. Auth email/redirect paths
   (`/verify-email`, `/reset-password`, `/login`) must resolve as static routes.
5. **Rewrite the `frontend-image` CI smoke test** (it asserts removed strings/assets such
   as `Find your chapter`, `/method/`, `/class-9-physics/`, `assets/product.css`,
   `assets/zivon.css`, `assets/product.js`, `assets/zivon.js`). Until then that job is
   expected to fail.
6. **Add `testing/frontend` to the CI test loop** in `.github/workflows/ci.yml` (the
   current path-guarded loop lacks `frontend`). Workflow edits were outside this concept's
   remit.
7. **Keep backend/data/content stages unchanged.** Align app/WS assumptions only if
   deployment changes consent/WS sample-rate config. If an edge CSP exists, allow the
   static auth pages and API/WS.
8. **Font/preload names for deployment:** Edition uses
   `/assets/fonts/archivo-latin.woff2` and `/assets/fonts/noto-sans-devanagari.woff2`;
   any image/asset copy or CSP/preload config must use those names (not IBM Plex).

---

## Screenshot gallery

Real captures of the built static site (1440×900 unless noted). The app sign-in is the
honest static-preview state without a backend.

| | |
|---|---|
| ![Home desktop](screenshots/01-home-desktop.png) Home desktop | ![Home spreads](screenshots/02-home-spreads.png) Home spreads |
| ![Home mobile](screenshots/03-home-mobile.png) Home mobile (390×844) | ![Catalogue](screenshots/04-catalogue-desktop.png) Catalogue |
| ![Lesson](screenshots/05-lesson-desktop.png) Light lesson | ![Check](screenshots/06-check-correct.png) Real check, correct state |
| ![Hindi lesson](screenshots/07-lesson-hindi.png) Light lesson, Hindi | ![Simulation](screenshots/08-simulation.png) Projectile simulation |
| ![Lesson mobile](screenshots/09-lesson-mobile.png) Lesson mobile (390×844) | ![Voice consent](screenshots/10-voice-consent.png) Voice consent gate |
| ![App sign-in](screenshots/11-app-sign-in.png) Edition app sign-in (static preview) | |

More captures in `docs/frontend/concepts/edition/screenshots/`.

---

## Review notes

- The main public surfaces carry the Edition thesis: a colour-coded chapter cover, white
  reading interior, contents disclosure instead of a sidebar, Archivo display type,
  highlighter yellow and black spreads. Bench shares no visual assets and loads no
  Edition stylesheet (and vice versa).
- The section-prose question is settled for this concept: blocks + audio are authoritative.
- The biggest remaining work is not the visual concept; it is the stale deployment/pipeline
  path and the live API/voice verification.
