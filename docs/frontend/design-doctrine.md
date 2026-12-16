# Margin — frontend design doctrine

**Concept:** Margin  
**Status:** clean-room concept, implemented on this branch against the preserved
published content library and surviving APIs  
**Version:** 1.0 (2026-12-16)

This doctrine is written from scratch for the Margin concept. It replaces no
historical record and copies no prior design doctrine; where product docs still
reference removed legacy design sections, that material is historical and not
binding here.

---

## 1. Thesis

> **The page is the lesson; the margin is where thinking happens.**

Margin is a reading-led study surface. The chapter is given the centre of the
screen and the full weight of the content; the surrounding margin holds the
things a student does while reading: progress, prompts to retrieve before
revealing, read-aloud, report, practice and a route into tutoring.

Three choices follow from the thesis:

1. **Reading first.** Typography, measure and hierarchy serve continuous
   reading before they serve navigation or ornament.
2. **Retrieval before explanation.** Checks hide feedback until an answer is
   committed. Worked steps and thought experiments stay folded until the
   student asks for them. Explanations are tied to the check that earned them.
3. **Honesty is part of the interface.** If audio is not published, the page
   says so. If the backend is not attached, account surfaces say that instead
   of showing fake progress. If a result is device-only, it carries that label.

The concept is deliberately calm: warm paper, ink, one marigold accent and one
deep teal action colour. It never uses invented social proof, urgency timers,
leaderboards, star ratings or predictive scores.

---

## 2. Users and reading contexts

- **Primary:** a Class 9–12 Physics student in India, often on a mid-range or
  weak Android phone, sometimes sharing it, sometimes on slow or intermittent
  data.
- **Reading modes:** a five-minute phone pass between classes; a longer desk
  session; a revision pass before a test.
- **Language reality:** English, Hindi (Devanagari) and Hinglish (Latin script)
  are all first-class lesson content. Code-mixed language and symbols such as
  `F = ma`, `N`, `Ω` must remain legible inside all three.
- **Access needs:** keyboard-only and switch/assistive-tech users, enlarged
  text, reduced motion, high-contrast/forced-colours, and students who need the
  simulation described in words rather than seen on a canvas.

---

## 3. Design principles

| # | Principle | What it means in the UI |
|---|---|---|
| P1 | Read before chrome | The lesson title and prose dominate; the header is quiet and sticky only for orientation. |
| P2 | Try, then tell | Checks require a committed answer before feedback; worked steps and reveals are user-opened. |
| P3 | Margin, not modal | Secondary tools live in a rail on wide screens and follow the lesson in normal flow on narrow screens. Nothing essential hides behind a floating action button. |
| P4 | One accent, one action | Marigold marks provenance, section numbers and alerts; teal marks actions, focus and success. No gradient buttons or battery-draining glow. |
| P5 | Plain language, no coercion | No streaks, loss-framed countdowns, confetti or “others are ahead” pressure. Quota messages explain the limit and the reset time. |
| P6 | Honest state over empty theatre | Loading, empty, error, unavailable, untranslated and device-only states are designed components, not blank space or shimmed demos. |
| P7 | Content is the source of truth | Titles, facts, counts, body text, diagrams, checks, simulations and audio paths come from published JSON/audio. The UI adds labels, not claims. |
| P8 | Motion is optional | Reading, checks and simulations never depend on animation. Every moving thing respects reduced motion and can be paused or used statically. |
| P9 | Works on a weak phone | Single-column base, system-light DOM, inline SVG, CSS-only decoration, local subset fonts, no framework/runtime dependency, no image decoding budget. |
| P10 | Show the boundary | Any surface that depends on the backend, login, microphone, account allowance or missing content states that boundary in the same view. |

---

## 4. Visual system

### 4.1 Colour tokens

All text/background pairs used for body copy, labels and actions meet or exceed
WCAG 2.2 AA. Ratios below were calculated with the WCAG relative-luminance
formula against the exact token values.

| Token | Value | Role | Verified pair / ratio |
|---|---|---|---|
| `--paper` | `#f4efe3` | Page background | ink on paper 12.96:1 |
| `--paper-deep` | `#ece4d3` | Quiet fills, disabled fields | ink-2 8.95:1 on paper; decorative uses |
| `--surface` | `#fbf8f0` | Cards, rails, reading containers | ink on surface 14.01:1 |
| `--surface-strong` | `#fffdf8` | Inputs, question options, dialogs | ink on surface-strong > 14:1 |
| `--ink` | `#1d2a27` | Primary text | 12.96:1 on paper |
| `--ink-2` | `#34443f` | Secondary text | 8.95:1 on paper |
| `--muted` | `#5b6862` | Hints, metadata, captions | 5.08:1 on paper; 5.49:1 on surface |
| `--line` | `#d9cfbd` | Hairlines, dividers | non-text |
| `--line-strong` | `#bdb099` | Input and control borders | non-text; 3:1 against surface for control boundaries |
| `--teal` | `#145a51` | Primary action, active states | surface-strong on teal 7.91:1; teal on surface 7.58:1 |
| `--teal-deep` | `#0d433d` | Links, hover, active text | teal-deep on teal-soft 9.40:1 |
| `--teal-soft` | `#e1efea` | Selected/positive surfaces | ink on teal-soft 12.55:1 |
| `--accent` | `#a84219` | Marigold-red accent, section marks | 5.29:1 on paper |
| `--accent-deep` | `#873313` | Eyebrows, small accent text | 7.28:1 on paper |
| `--accent-soft` | `#f5e3d8` | Answer/feedback fills | ink on accent-soft > 8:1 |
| `--gold` / `--gold-soft` | `#c18720` / `#f3e6c8` | Study-tool notes, warm callouts | `#5c3d09` on gold-soft 7.98:1 |
| `--correct` / `--correct-soft` | `#1d6b50` / `#e1f0e8` | Correct feedback | 5.45:1 |
| `--wrong` / `--wrong-deep` | `#97372a` / `#7a281e` | Wrong feedback, destructive actions | wrong on wrong-soft 5.91:1; white on wrong-deep 9.61:1 |
| `--focus` | `#0c6c61` | 3 px focus outline | ≥3:1 against paper and surfaces |
| Footer | `#143c36` bg, `#f2ecdf` text | Legal/global footer | 10.32:1; muted footer 6.94:1 |

Rules:

- Accent colour is never the only signal of state; feedback also uses text,
  icons and position.
- Focus outlines are always visible; the base outline is `3px solid` with a
  3 px offset.
- Body copy never uses pure white on a low-contrast highlight.
- The paper grain is a faint CSS dot pattern; it has no informational role and
  is pure decoration.

### 4.2 Type system

All fonts are bundled locally as WOFF2 with their OFL license files in
`frontend/assets/margin/fonts/`. No runtime request goes to a font CDN.

| Family | Use | Notes |
|---|---|---|
| **Newsreader** (variable 400–800) | Display headlines, reading prose, pull quotes, major numerals | Gives the page an editorial, book-like voice without turning labels into decoration. |
| **Manrope** (variable 400–800) | Navigation, buttons, labels, form controls, metadata, UI copy | Compact, high x-height, clear at 12–16 px. |
| **Noto Serif Devanagari** (400–700) | Devanagari fallback in prose/display | Loaded from a Devanagari subset. |
| **Noto Sans Devanagari** (400–700) | Devanagari fallback in UI labels | Loaded from a Devanagari subset. |

Scale (base 16 px, `data-text-size="large"` raises root to 112.5%):

| Role | Size | Weight / line-height |
|---|---|---|
| Hero display | `clamp(2.9rem, 13vw, 5.4rem)` | 650, 0.95 |
| Page title | `clamp(2.15rem, 8vw, 4rem)` | 650, 1.02 |
| Lesson title | `clamp(2.1rem, 7.5vw, 3.75rem)` | 650, 1.02 |
| Section heading | `clamp(1.65rem, 4.5vw, 2.25rem)` | 650, 1.08 |
| Reading prose | `1.15rem` | 400, 1.68 |
| UI body | `1rem` | 400, 1.6 |
| Small note | `0.86rem` | 400, 1.55 |
| Eyebrow / kicker | `0.73rem` | 800, 0.14em tracking, uppercase |
| Code / timer / block id | `var(--mono)` stack | 0.68–0.88rem |

Reading rules:

- Prose measure is capped at 68ch.
- Long Hindi and Hinglish passages use the same line-height and measure; the
  Devanagari fallback is chosen by glyph coverage, not by a separate layout.
- Unit symbols and formulas (`N`, `Ω`, `m s⁻¹`, `F = ma`) are never translated
  or split out of the reading line.
- English-only phrase content is shown with the bundle's own notice when a
  requested locale is unavailable. There is no silent mixing.
- A drop cap is applied only to the first English prose block; Devanagari
  initial-letter shaping is left to the script.

### 4.3 Layout

- Mobile-first. Base layout targets 360–430 px and has no horizontal overflow.
- Page container: `min(100% - 2 × page pad, 1180px)`; page pad is 16 px at base,
  24 px at 600 px, 32 px at 760 px.
- Header: 62 px sticky bar on phones with brand + menu; the bottom tab bar
  holds Home, Lessons, Practice, Desk and More. At ≥1040 px the top nav and
  account utility replace the menu/tab bar.
- Footer: dark teal, four columns at ≥600 px, single column before that.
- Landing page: mobile stack of hero copy → hero “page” card → four facts → three
  method strips → featured chapters → margin note. At ≥960 px the hero splits
  1.1fr / 0.9fr; the hero page card is the only slightly rotated object and is
  unrotated under reduced motion.
- Lesson page:
  - under 960 px: single reading column; the table of contents is a disclosure
    in the lesson toolbar; the study-tools rail follows the article in normal
    flow;
  - 960–1239 px: 208 px sticky contents rail + reading column up to 760 px; the
    study-tools rail is omitted to protect measure;
  - ≥1240 px: 196 px contents rail + 760 px reading column + 232 px sticky
    study-tools rail.
- Forms use 48 px controls, stacked on phones and two/three columns from 600 px
  when fields are short. Buttons stay at least 44 px tall (40 px for compact
  row actions).
- No horizontal scrolling is permitted at 320–1440 px.

### 4.4 Shape, elevation and icons

- Cards are `--surface` with a 1 px warm hairline, 16 px radius and a very low
  soft shadow. Reading content is never inside a heavy shadow box.
- Paper cards use one straight edge (left rule or corner cut) to feel like a
  leaf rather than a generic dashboard tile.
- A single 20/24 px line-icon family is authored inline (no icon font or
  third-party icon set). Icons are always paired with text unless the control
  has an accessible name.
- Pills and chips are 999 px radii; status pills always carry words, not only a
  colour dot.

---

## 5. Components

### 5.1 Buttons and links

- `.btn-primary` = teal fill; `.btn-quiet` = hairline outline, transparent fill;
  `.btn-danger` = deep red fill. Hover raises 1 px; active removes lift.
- Inline `.text-link` includes an arrow icon that is decorative; the accessible
  name is the link text.
- Disabled buttons stay in the DOM with `disabled` and a visible opacity change;
  a status message explains why.
- Stretched-link lesson cards make the whole card clickable while preserving a
  single meaningful link in the accessibility tree.

### 5.2 Language chips

- A labelled group of `aria-pressed` buttons for English, हिंदी and Hinglish.
- The active chip is teal-filled with white text; selection is not colour-only
  because `aria-pressed` and bold text are present.
- Switching language performs a new content fetch for that locale and shows a
  loading state, then updates `lang` on the article and the document title.
- The chosen language is remembered on the device as a preference; a deployment
  may choose whether that preference is scoped to the lesson alone.

### 5.3 Lesson blocks

| Block | Surface and structure | Interaction rules |
|---|---|---|
| `text` | Plain prose on the page background, no card | Paragraphs rendered as text nodes; source-word integrity preserved. |
| `worked_example` | White leaf card with 4 px accent left rule | Problem visible; steps and answer inside a native `<details>` summary (“Show the worked steps”). |
| `reveal` | Card with gold left rule; title inside summary | All steps arrive together in a `<details>` disclosure. |
| `diagram` | Paper figure inside a card | Inline sanitized SVG (script/foreignObject/event/external href removed); caption is visible as `figcaption` and supplies the SVG accessible label when absent. |
| `simulation` | Instrument card with header, canvas, controls, live readout and three note columns | Sliders are keyboard-operable native ranges; readout is a polite live region; optional Play/Pause is explicit and stops when offscreen/hidden. |
| `check` | White card with teal left rule | MCQ and numeric formats. Options are native radios inside labels; numeric uses a text input with `inputmode="decimal"`. Feedback is hidden until submit; correct answer reveals the explanation; after two wrong attempts a “Show the explanation” button appears without marking it solved. |
| `section recap` | `details` after the section blocks | Paragraphs from `i18n.lesson.sections[].paragraphs` are preserved in a collapsible plain-words recap rather than repeated inline. |

A block header carries the type, block id, citation count (where the data has
one) and an optional Listen button. Citation counts are factual links to the
number of source claims in the bundle; no missing claim text is invented.

### 5.4 Audio

- A compact Listen button appears only when the **current locale** has an
  available audio path for that block.
- One shared native `<audio controls>` dock exists per lesson; choosing Listen
  loads that block's file, plays it after the user gesture, and marks the
  button with `aria-pressed`. Audio is never auto-played.
- Chapters without narration show a quiet, visible “not published” note in the
  toolbar rather than hidden/unusable buttons.
- The current build uses pre-generated files only; no synthesis happens in the
  browser.

### 5.5 Simulations

Ten published simulation blocks are mapped to ten authored canvas labs:

| Block | Lab | Formula / behaviour used |
|---|---|---|
| `how-forces-affect-motion:b-16` | Graphs with zero net force | `x = v·t`, constant `v`; zero-velocity still state |
| `describing-motion-around-us:b-19` | Position–time and velocity | `x = v·t` up to 6 s |
| `describing-motion-around-us:b-25` | Velocity–time slope and area | `v = v₀ + at`, `s = v₀t + ½at²`, 30 s window |
| `describing-motion-around-us:b-33` | Uniform circular motion | `v = 2πr/T`, tangent arrow rotates at constant speed |
| `units-and-measurement:b-23` | Pendulum period vs length | `T = 2π√(l/g)`, `g = 9.8 m s⁻²` |
| `motion-in-a-straight-line:b-05` | Position graph tangent | `x = 0.08t³`, tangent slope `0.24t²` |
| `motion-in-a-straight-line:b-09` | Velocity–time area | `v = v₀ + at`, signed area over 0–5 s |
| `motion-in-a-plane:b-24` | Projectile trajectory | `R`, `H`, `T` from constant-acceleration equations, `g = 10 m s⁻²` |
| `laws-of-motion:b-36` | Safe speed on a level turn | `v_max = √(μ_s R g)`, `g = 10 m s⁻²` |
| `electricity:b-12` | V–I graph for a nichrome wire | 1.5 V cells, `I = V/R`, line `V = RI`, four point markers |

Rules:

- Controls are generated from the spec's `min`, `max`, `step`, `initial` and
  localised label; values are not hard-coded into the controls.
- Each lab has a live numeric readout that is also the textual alternative for
  the canvas. The canvas carries an accessible label updated with the current
  state.
- Any unrecognised simulation falls back to a labelled slider mirror instead of
  crashing the page.
- Animation is opt-in per lab, stops when the canvas leaves the viewport or the
  tab is hidden, and respects reduced-motion preferences.
- Canvas drawing is pure 2D, DPR-capped at 2, with no external drawing library.

### 5.6 Practice and speaking

- Practice loads the mirrored reviewed packs for the four chapters that have
  them. Chapter, language and set size are explicit controls; no question is
  shown as a fake backend session.
- Answers are graded in the browser against the published bank, after
  submission. Feedback shows the correct answer, explanation, common trap and
  source reference when those fields exist.
- A summary shows counts, a review list, and an explicit line that this is not
  a CBSE score or a board prediction. Results are stored as device history
  only.
- The N-01 notice is rendered verbatim in English or Hindi (English for
  Hinglish UI) with class and subject placeholders resolved. N-05 is rendered
  only when the deployment supplies `complianceEmail`; unresolved `{{…}}` copy
  is never shown.
- Speaking uses the four mirrored speaking banks. Recording happens only in the
  current tab via `MediaRecorder`, is discarded on navigation, and is never
  uploaded. Key ideas and a model answer remain hidden until “Reveal key
  ideas”; the self-check count is a self-report, not a score.

### 5.7 Account-aware surfaces

- **Auth:** sign in, create account, forgot password, reset password and
  verify email are real forms wired to `/v1/auth/*`, with native validation,
  visible progress, specific API-error mapping and password toggles. When no API
  is attached, the form says so and does not simulate signing in.
- **Study desk and progress:** server data comes only from
  `/v1/progress/summary`; local activity is a separate, clearly labelled
  device-only card. The local card never impersonates server progress.
- **Settings:** local reading language, text size and motion are live device
  preferences. Account profile, password, personal instructions, export and
  hard-delete are wired to `/v1/me*` with CSRF headers. Destructive actions
  require an explicit confirmation (`DELETE` + password as the backend expects).
- **Personalized hub/session:** new-session form maps chapters/concepts from
  the published catalogue to `POST /v1/personalized/sessions`; saved sessions
  come from `GET /v1/personalized/sessions`. Session detail renders only stored
  messages and checks, posts `continue`/`answer`/`message` turns with the JSON
  fallback (`Accept: application/json`), and supports end, resume, export,
  delete and earlier-message loading. Quota and `E-PL-*` errors are displayed
  verbatim. No model reply is invented when the engine is down.
- **Tests/series:** series cards and history come from `/v1/series` and
  `/v1/tests/history`; the screen openly says that sitting a generated test is
  not built in this concept.
- **SWOT:** `/v1/swot` and `/v1/swot/explain` render only backend-returned
  quadrants, unrated entries, ratings and method. Empty evidence shows an
  explanatory empty state, not placeholder charts.
- **Admin:** an admin token entered by the operator is kept in
  `sessionStorage` only and sent as `X-Admin-Token` to `/v1/admin/summary` and
  `/v1/admin/reports`. Summary, credit burn, guard state and open-report triage
  are real; run/trigger actions and log streaming are not implemented.

---

## 6. Motion

- Reading and layout never animate in. Navigation is an immediate scroll to the
  top of the new route (`behavior: 'instant'`), not a smooth-scroll show.
- Micro-interactions: 140–160 ms ease for hover lift, border colour, radio fill
  and summary arrow. `prefers-reduced-motion` removes transforms and collapses
  durations.
- The Settings motion preference (`Reduce motion here too`) sets
  `data-motion="reduce"` on the root; this suppresses hover lifts, page-card
  rotation and view transitions in addition to respecting the system setting.
- Simulation animation is opt-in, per-canvas, stopped on intersection loss,
  tab hidden, pause or route cleanup. No simulator starts in motion.
- No carousel, parallax, autoplay video, looping illustration or scroll-jacking.
- CSS animated spinner is the only repeating animation and it is frozen under
  reduced motion; the adjacent loading text carries the state.

---

## 7. State model

Every state below is a designed screen or inline state. “Local” means browser
storage in this concept; “server” means a real API response.

| State | Behaviour |
|---|---|
| Loading — catalogue | Boot page; then route content. If catalogue fetch fails: error page with Try again and a link to the library. |
| Loading — lesson | Loading page (“Opening the chapter…”); fetch failure shows a content-error screen, not a blank page. |
| Loading — blocks | Inline state cards with spinner + text on dashboard, settings account, personalized hub/session, tests, SWOT and admin. |
| Loading — bank | Practice/speaking bank info line; control disabled until ready. |
| Empty — search | Explicit “No chapter matches those filters” with Clear filters; result count announcement. |
| Empty — practice bank missing language | English fallback with visible notice; if none exist, the Start button stays disabled with a reason. |
| Empty — no local data | “Nothing is stored on this device yet” with a next-action link. |
| Empty — server progress / sessions / tests / SWOT / reports | Honest backend-empty copy; no demo data inserted. |
| Partial — missing block in a locale bundle | `block-unknown` notice card with the missing id, rest of the lesson continues; QA asserts this is zero across the 30 published bundles. |
| Error — API problem | Closed error codes mapped to plain-language copy; retry available where re-fetch is meaningful. |
| Error — session expired (401) | Session forgotten locally, sign-in prompt shown on that surface. |
| Service not connected | Static build with no `window.ZIVON_CONFIG`: explicit service card on each account-dependent surface; public reading/checks/practice/speaking remain usable. |
| Offline / network failure | API transport throws `E-NETWORK` → the same service/error cards explain that the service is unreachable; static pages already loaded remain usable. |
| Permission denied — microphone | Specific “permission was not granted” copy; reveal key ideas remains available; no automatic re-prompt. |
| Unsupported browser — recording | Inline explanation; typed/rehearsal route stays open. |
| Consent missing | This concept never records or opens a voice session. The speaking screen states that no audio is uploaded; the backend's `/voice/ws` consent gate is not implemented here. |
| Quota exhausted | `E-QUOTA-EXHAUSTED` message from quota mapping; personalized hub shows real remaining turns/cap and reset time. `E-PL-TURN-CAP` states that resuming cannot bypass the 60-turn cap. |
| Model down / disabled | `E-PL-MODEL-DOWN` and service-unavailable messages; session creation/turn buttons stay in the UI with status text, never a fake reply. |
| Untranslated content | Requested locale missing → English bundle + visible page notice; the `lang` attribute reflects the actual bundle. |
| Reduced motion | CSS and JS checks; simulations static until Play; no hover transforms; nav scroll instant. |
| Device-only result | Badge “Not server-synced”; local cards explain the distinction; no statement that progress was saved to an account. |

---

## 8. Accessibility conformance target

Target: **WCAG 2.2 AA** for semantic, keyboard, focus, contrast, text resize,
motion, and target-size criteria; colour is never the sole carrier of meaning.

Implemented:

- Skip link as first focusable control; `<header>`, `<main>`, `<footer>`,
  labelled `<nav>` landmarks; one `<h1>` per screen with ordered headings.
- Visible 3 px focus indicator on every interactive element; radio options use
  `:focus-visible` on the visual ring; native details/summary for disclosure.
- Native labels on every input, select and textarea; options are radios inside
  labels with fieldset/legend; numeric answer input has `inputmode="decimal"`,
  hint and label; timers use `role="timer"`; live feedback uses
  `role="status"` / `aria-live="polite"`.
- Touch/click targets: primary buttons 44 px, large actions 52 px, chips and
  secondary controls 40 px, inputs 48 px, toc links 40 px; the automated audit
  checks that no visible button, select, text input, textarea, summary or
  compact action is below 24 × 24 px on 17 routes at 390 × 844.
- Diagrams: sanitized SVG gets `role="img"`, `focusable="false"` and a
  caption-derived accessible name when it has none; caption remains visible.
- Simulations: canvas has `role="img"` and an updated accessible label; the
  live readout repeats current values; all controls are labelled sliders;
  motion is optional.
- Responsive text: root size increases 12.5% in the Large reading setting;
  `lang` on lesson articles is `en`, `hi` or `hi-Latn`.
- Forced-colours support adds CanvasText borders and keeps key fills.
- Contrast ratios in §4.1 were calculated from the token values with the WCAG
  relative-luminance formula; automated QA checks accessible names, target
  sizes and overflow across 17 mobile routes. A DOM-level automated contrast
  audit is not wired yet.

Known limits (not claimed as verified):

- No manual screen-reader walk-through (VoiceOver/TalkBack/NVDA) has been
  recorded yet.
- The canvas math is not a substitute for a tactile or sonified graph; the
  readout is the accessible mirror.
- Native `<audio controls>` appearance varies by OS/browser.
- The microphone recording flow has been code-reviewed and exercised for
  absence of upload/storage, but a real microphone recording has not been
  run in the automated QA (it clicks only the key-idea reveal path).
- No physical weak-Android measurement was taken; performance evidence is
  static byte budgets and headless Chromium timings only.

---

## 9. Content and honesty rules

1. **All published blocks render.** The renderer iterates the manifest's
   section order and the localized block list; there is no truncation,
   summarising or sampling of lesson content. Section recaps use the bundle's
   own recap paragraphs inside a disclosure.
2. **No duplicated invented content.** All prose, examples, checks, diagrams,
   simulations, titles and objectives come from the JSON bundles. Lesson
   examples/figures are not generated in the frontend.
3. **Sanitise inline SVG.** Only SVG elements/attributes are admitted; scripts,
   foreignObject, embedded media, event handlers and external hrefs are
   stripped before adoption. The sanitized markup is then parsed through the
   HTML parser so the figure lives in the real SVG namespace (QA asserts
   namespace and child geometry for all 81 diagrams), and diagrams render
   inline so captions and labels remain text-selectable.
4. **Source attribution is real.** Lesson-level sources come from
   `manifest.sources` (title, id, license). Per-block citation counts come from
   the number of linked claims; claim text is not available in published data
   and is not invented. No "official CBSE" or "NCERT-approved" claims appear.
5. **Translation status is visible.** Non-English locale bundles carry the
   bundle's own translation badge; fallback to English is announced. Every
   chapter in the preserved library has verified EN/HI/HI-Latn bundles.
6. **Audio is only claimed where a file exists.** English narration is
   available for six chapters; class-10 chapters and non-English locales in
   this data set generally have no published paths and show the honest no-audio
   state. Playback is user-initiated.
7. **Practice/speaking banks are mirrored unchanged.** The four practice and
   speaking banks are copied byte-for-byte from `sources/assessment/packs/` into
   the static deployment root so the frontend works when only `frontend/` is
   served. Tests assert equality with the source files.
8. **Exam-pattern compliance copy is exact.** N-01 is rendered in EN and HI
   (English for Hinglish) with the class and subject resolved. N-05 renders
   only with a configured `complianceEmail`. The personalized surfaces carry
   the approved line: “Practice questions are AI-generated in the board-exam
   style. They are not official CBSE questions.”
9. **No fake social proof.** There are no invented users, testimonials, school
   logos, scores, rankings, counts of learners or evaluation claims. Numeric
   claims come from the catalogue and from server responses in the signed-in
   context.
10. **Local device storage is described exactly.** `localStorage` holds a
    single key `zivon.margin.v1`: language, display settings, last lesson,
    correct check marks, practice history and speaking self-check history.
    There are no secrets, no audio blobs and no passwords in it. A clear-local-
    data control exists on Privacy and Settings.

---

## 10. Implementation notes

### 10.1 Files

| File | Role |
|---|---|
| `frontend/index.html` | Shell, meta, font preloads, skip link, root landmarks, module entry |
| `frontend/assets/margin/margin.css` | Tokens, type, mobile-first layout, every component/state |
| `frontend/assets/margin/core.js` | DOM helper, trusted icons, local state, hash-route helpers, API transport |
| `frontend/assets/margin/sims.js` | Ten canvas simulation labs + fallback |
| `frontend/assets/margin/lesson.js` | Lesson loader and renderer for all six block types, audio, progress, report dialog |
| `frontend/assets/margin/public-screens.js` | Home, catalogue, static pages, status, 404 |
| `frontend/assets/margin/practice-screens.js` | Reviewed practice bank and speaking rehearsal |
| `frontend/assets/margin/auth-screens.js` | Sign-in, sign-up, recovery, reset, verify |
| `frontend/assets/margin/study-screens.js` | Study desk, progress, settings |
| `frontend/assets/margin/learning-screens.js` | Personalized hub/session, tests, SWOT, admin |
| `frontend/assets/margin/app.js` | Shell, header/mobile menu/bottom tabs, footer, hash router, error boundaries |

No build tool, bundler, package.json, framework or runtime dependency is
required. Modules are plain ES modules loaded relative to `frontend/`.

### 10.2 Routing

Hash routing keeps static hosting (including subpaths) working with no server
rewrites:

| Route | Surface |
|---|---|
| `#/` | Home |
| `#/catalogue` | Library with search, class and title language |
| `#/lesson/<course>/<slug>?lang=<locale>` | Lesson |
| `#/practice`, `#/speaking` | Reviewed practice and local speaking rehearsal |
| `#/login`, `#/signup`, `#/forgot-password`, `#/reset-password`, `#/verify-email` | Account entry/recovery |
| `#/dashboard`, `#/progress`, `#/settings` | Account-aware study surfaces |
| `#/personalized`, `#/personalized/session/<id>` | Personalized hub/session |
| `#/tests`, `#/swot`, `#/admin` | Tests/series, SWOT, operator view |
| `#/about`, `#/method`, `#/privacy`, `#/terms`, `#/status` | Static pages |
| any other | 404 |

On each route change the old view's cleanup runs (audio stops, simulation
loops cancel, media streams stop, object URLs revoke), then the new view is
mounted, the document title updates, and the route is announced via a polite
live region. Focus returns to `<main>` with `preventScroll`.

### 10.3 Data loading

- Base URL is `new URL('./', document.baseURI)` so the concept works under
  `/frontend/` or any prefix. Content is fetched with `cache: 'no-cache'`.
- Lesson loads happen in parallel for the base manifest, the locale bundle and
  (only where applicable) the localized narration metadata or the English
  narration file.
- The catalogue is fetched once per app session; content-parity failures
  surface in the visible error state and are asserted by QA.
- `window.ZIVON_CONFIG = { apiBase, complianceEmail }` is the only deployment
  config. `apiBase` must be a string to enable API transport; omitting the
  config keeps the static preview fully offline and removes all `/v1` requests.

### 10.4 API behaviour

- Cookie sessions are resolved with `GET /v1/auth/session`; writes send
  `X-CSRF-Token` from the grant/session payload; exports use the backend's
  attachment response and are downloaded client-side as a JSON blob.
- Error envelopes `{code, message_key, trace_id, retryable}` are mapped to user
  copy in `describeApiProblem`. `E-BACKEND-UNAVAILABLE` and `E-NETWORK` are
  distinct from server HTTP failures.
- Personalized turns use `Accept: application/json` so the screen works with a
  single accessible update and without streaming-parser edge cases; the
  contract returns the same assembled `events` payload as the SSE variant.
  Message and check payloads are rendered as text with no HTML injection.
- Admin tokens stay in `sessionStorage` and never in `localStorage`.

### 10.5 Performance

Measured by `scripts/frontend-qa-margin.mjs` (gzip, first-party files):

| Asset set | Application budget | Margin measurement |
|---|---|---|
| CSS (`margin.css`) | ≤ 50 KB gzip (soft) | ~14 KB gzip |
| First-party shell/app JS (all modules) | ≤ 150 KB gzip (soft) | 82,553 B gzip |
| HTML shell | — | ~1 KB gzip |
| Local font files (4 WOFF2) | — | ~403 KB raw, preloaded selectively |

Actual values live in `docs/frontend/concepts/margin/qa-report.json`; this table
is a snapshot and the JSON is authoritative for a given run.

Headless QA passes 30 lesson/locale renders (1311 block instances) and the
17-route mobile audit with zero console/runtime errors. Those are deterministic
checks, not a claim of measured 60 fps on a specific weak Android device.

---

## 11. Pipeline and deployment adaptation needed if chosen

The concept already runs against preserved data. To ship it through the
factory/deployment path, the founder/next pipeline PR must:

1. **Publish data-only content.** Keep `catalogue.json`, per-topic
   `manifest.json`, `i18n/*.json`, localized manifests, and audio. Stop
   rendering the removed HTML/JS/CSS lesson pages. Map `catalogue.json` `href`
   fields (currently `courses/.../index.html`) to a stable lesson identifier or
   update the frontend reader to ignore the file suffix (the concept already
   derives `course_id` + slug and does not request `index.html`).
2. **Provide page HTML or hosting rewrites for public routes (optional).**
   Hash routes work with plain static hosting. If pretty URLs or SEO are
   wanted, add server rewrites for `/`, `/catalogue`, `/lesson/...` to
   `index.html`; the static build itself needs no server renderer.
3. **Publish practice and speaking banks.** Copy the approved assessment packs
   (questions/speaking) into `frontend/practice/packs/<chapter>/` as part of
   the publish step so the concept does not depend on a copied snapshot.
4. **Expose narration by locale consistently.** The UI reads localized
   narration from `<locale>/manifest.json` and base narration from the base
   manifest. Keep those paths accurate and continue publishing audio files
   only when present; the static builder should fail/warn if a manifest points
   at a missing file.
5. **Keep the simulation block keys stable or publish a renderer hint.** Ten
   simulation blocks are mapped by `topic:b-id` in `sims.js`. Add an explicit
   simulation kind to the block spec in the pipeline so new topics do not rely
   on a frontend id map; the fallback slider mirror remains for unknown kinds.
6. **Backend account links and CORS/proxy.** Serve the frontend and `/v1` on
   one origin (reverse proxy) or configure CORS/cookies accordingly. Update
   backend auth email links from removed `/verify-email` and `/reset-password`
   paths to routes served by the chosen frontend (the concept uses
   `#/verify-email?token=…` and `#/reset-password?token=…`).
7. **Wire progress events.** Lesson block/complete, practice answers and
   speaking self-checks are device-only in this concept. If server progress is
   required, emit the allowlisted `/v1/progress/events` payloads (≤40 events
   per batch) from the relevant interactions; do not send free text.
8. **Voice tutor and artifacts.** The `/voice/ws` client and generated-artifact
   iframe are not part of this concept. Add them behind explicit feature flags
   with the existing consent ledger checks and sandbox origin rules.
9. **Fix deployment assets.** `Dockerfile.frontend`, `Dockerfile.dashboard`,
   `Dockerfile.backend` (`COPY web`), compose services, k8s frontend/admin
   definitions, `scripts/publish-frontend.sh`, SEO/sitemap generation and
   frontend-related evals still assume the removed legacy shell. Rebuild these
   for the chosen concept before treating the merge as deployment-ready; the
   Docker/CI frontend job is expected to fail until then.
10. **Update docs and skill indexes** that still name removed implementation
    specs (`docs/specs/frontend/*`) or old frontend skill bundles; keep
    historical status blocks as history.

---

## 12. Evidence and review notes

See:

- `docs/frontend/concepts/margin/README.md` for preview commands, file map,
  parity counts and known gaps.
- `docs/frontend/concepts/margin/qa-report.json` for the latest machine-run
  DOM parity, mobile audit, interaction tests, budgets and console-error list.
- `docs/frontend/concepts/margin/screenshots/` for desktop 1440×900 and mobile
  390×844 captures including the committed check and simulation states.

When reviewing a later change to this concept, check that: all 30 lesson/locale
renders still produce every non-meta block (437 per locale / 1311 instances),
all 566 block-level audio buttons match available paths, no console errors
appear in the Chrome run, mobile overflow and accessible-name checks stay
clean, the static Python tests pass, and any new backend-dependent screen has
loading/empty/error/unconnected states with no invented data.
