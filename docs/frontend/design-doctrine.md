# Circuit — frontend design doctrine

**Concept:** Circuit  
**Status:** clean-room concept, implemented on this branch against the preserved
published content library and surviving APIs  
**Version:** 1.0 (2026-12-16)

This doctrine is written from scratch for the Circuit concept. It replaces no
historical record and copies no removed legacy design doctrine. Where product
documents still mention removed legacy frontend sections, those references are
historical and not binding here.

---

## 1. Thesis

> **Physics is a live system. Don’t just read the graph — drive it.**

Circuit is an instrument-panel study surface. A chapter is not presented as a
page of prose with a sidebar; it is presented as a **channel** on a bench. The
student reads the channel, commits to a **probe** before seeing the explanation,
then moves the variables in a **bench** and watches the graph answer back.

Three choices follow from the thesis:

1. **The variable is the unit of understanding.** Simulations are not
   illustrations attached to a paragraph — they are first-class benches with
   labelled controls, live telemetry and authored “Operate / Watch for /
   Initial state” notes.
2. **Telemetry before decoration.** Real counts — chapters, blocks, checks,
   benches, audio availability, local check progress — sit where an instrument
   would put them. Nothing is animated or populated for show.
3. **Signal integrity.** The dark interface is calm about what it does not
   know. Missing audio, missing backend, device-only results, untranslated
   pages, quota limits and model-down states are written out plainly, never
   filled with invented activity.

Circuit is deliberately technical without being hostile: high-contrast ink on
graphite, acid-lime as the single live signal, cyan as the secondary read
channel, amber for cautions, and red only for genuine error or destructive
actions.

---

## 2. Users and contexts

- **Primary:** a Class 9–12 Physics student in India on a mid-range Android
  phone, sometimes studying in a short break on the move and sometimes at a
  desk. Lessons need to open fast, work offline/static, and remain legible
  with one hand.
- **Language:** English, Hindi (Devanagari) and Hinglish (Latin script) are
  equal lesson locales. Devanagari glyphs must not collide with the Latin
  display scale or lose weight.
- **Study modes:** first-pass reading; revision via checks and folded worked
  steps; playing with a simulation to test a relationship; speaking rehearsal;
  later, signed-in desk and personalized sessions when a backend is attached.
- **Access needs:** keyboard-only users, switch/assistive-tech users, enlarged
  text, reduced motion, forced-colours/high-contrast, and anyone who cannot use
  a canvas visually.

Circuit is not designed for passive video watching, streak pressure or social
competition. There are no leaderboards, predicted marks, star ratings,
testimonials or invented peer counts.

---

## 3. Design principles

| # | Principle | What it means in the interface |
|---|---|---|
| P1 | **Bench, then page** | Home opens with the live library feed and real counts; a lesson opens with a chapter signal header and telemetry, not a decorative hero. |
| P2 | **Probe before explanation** | A check requires a committed option or number before feedback. Correct answers unlock the explanation; two errors unlock “show explanation” without marking the check solved. |
| P3 | **Drive the variables** | Every published simulation block becomes an operable bench with sliders generated from the spec, a live canvas and a text telemetry readout. |
| P4 | **One live signal** | Acid-lime marks live state, selection and the primary action. Cyan is the read/secondary channel. Amber is caution. Red is reserved for errors and destructive actions. |
| P5 | **Instrument density, not clutter** | Small monospace labels carry real metadata; hairline rules and clipped corners separate zones without heavy shadows or card stacks. Nothing decorative competes with the reading column. |
| P6 | **Honest state over empty theatre** | Loading, error, empty, unavailable, permission-denied, quota, model-down and device-only states are designed panels. No fake data, shimmer skeletons with invented content, or dead buttons. |
| P7 | **Content is the source of truth** | Titles, lesson blocks, steps, checks, simulations, diagrams, sources, citation counts, audio paths and practice banks come from the preserved published files; the UI adds structure and labels only. |
| P8 | **Motion is opt-in** | Reading, checks and benches do not depend on animation. Lab animation starts only from the Run control, pauses off-screen or when hidden, and is removed under reduced motion. |
| P9 | **Works on a weak phone** | No framework, bundler, runtime dependency, external font CDN, image payload, analytics or WebSocket connection in the core path. One CSS file and nine plain ES modules. |
| P10 | **Show the boundary** | Anything requiring the backend, an account, microphone permission or a configured compliance contact says so in the same view. Static reading, probes, benches and local rehearsal work without an account. |

---

## 4. Visual system

### 4.1 Colour tokens and contrast

All text token pairs used for body copy, labels and actions clear WCAG 2.2 AA.
Ratios were calculated from the exact token values with the WCAG
relative-luminance formula against the darkest relevant surfaces.

| Token | Value | Role | Verified pair / ratio |
|---|---|---|---|
| `--void` | `#050b0a` | Canvas and deepest field | ink on void > 18:1 |
| `--bg` | `#08110f` | Page background | ink 17.03:1 |
| `--floor` | `#07110f` | Inputs, inset panels, monitor bars | ink-2 12.21:1; dim 4.96:1 |
| `--surface` | `#0d1917` | Panels, cards, reading blocks | ink 15.99:1 |
| `--surface-2` | `#12231f` | Hover/active card field | ink-2 11.45:1 on surface family |
| `--ink` | `#eaf4ef` | Primary text | 17.03:1 on bg; 15.99:1 on surface |
| `--ink-2` | `#c2d2cc` | Secondary copy | 12.20:1 on bg; 11.45:1 on surface |
| `--muted` | `#93a89e` | Metadata, hints, captions | 7.60:1 on bg; 7.13:1 on surface; 7.60:1 on floor |
| `--dim` | `#6f877c` | Low-emphasis labels and rail codes | 4.95:1 on bg; 4.65:1 on surface; 4.96:1 on floor |
| `--line` | `#1e342d` | Decorative hairlines and separators | non-text |
| `--line-strong` | `#4b7060` | Input, button and control boundaries | 3.45:1 on bg; 3.24:1 on surface (non-text ≥ 3:1) |
| `--lime` | `#c7f465` | Live signal, selection, primary fill | 15.09:1 on bg; 14.17:1 on surface; `--void` text on lime 15.64:1 |
| `--lime-strong` | `#dfff8e` | Primary hover | void on lime-strong 17.79:1 |
| `--cyan` | `#63d8ee` | Secondary read channel, links, info | 11.47:1 on bg; 10.77:1 on surface; void on cyan 11.89:1 |
| `--amber` | `#ffb65c` | Caution, worked example, audio badge | 11.02:1 on bg; 10.35:1 on surface; void on amber 11.43:1 |
| `--red` | `#ff8377` | Wrong answer, destructive actions | 7.99:1 on bg; 7.50:1 on surface; void on red 8.28:1 |
| `--green` | `#7ce3a8` | Correct feedback | 11.48:1 on surface; 12.23:1 on floor |
| `--focus` | `#f0ff9c` | 3 px focus outline | 17.76:1 on bg; 16.68:1 on surface |
| Light schematic plate | `#f4efe4` field | Authored SVG diagrams | plate ink `#1d2a27` 12.96:1; caption `#3e4d46` 7.78:1 |
| Compliance callout | `#f2dfc2` on amber-tinted inset | Exact N-01/N-05 copy | amber inset on floor; callout ink measured at > 10:1 |

Rules:

- Colour is never the only carrier of state. Correct/wrong feedback includes a
  check/cross glyph, a text line and a left border; active nav also has
  `aria-current`; language chips use `aria-pressed`; status pills use words.
- Controls use `--line-strong` (≥ 3:1 boundary contrast) plus a text label or
  icon; decorative separators use `--line`.
- The diagram plate is intentionally light. Authored SVGs draw in dark ink;
  putting them directly on the dark page would erase their strokes. The plate
  also gives schematics a “paper blueprint on the bench” identity.
- Mobile browser theme colour is `#08110f`; `color-scheme: dark` is declared so
  native controls, selects, scrollbars and audio widgets stay dark.

### 4.2 Type system

All fonts are bundled locally as WOFF2 with their OFL license texts in
`frontend/assets/circuit/fonts/`. No font request leaves the origin.

| Family | Use | Notes |
|---|---|---|
| **Space Grotesk** (variable 400–700) | Display, headings, primary buttons, figures | Geometric grotesk gives the console its voice. |
| **IBM Plex Sans** (variable 400–700) | Reading prose, form copy, option text | High legibility for continuous reading and Devanagari-adjacent Latin. |
| **IBM Plex Mono** (400 and 600) | Kickers, IDs, controls, telemetry, timers, code | The instrument language; used only for short labels and numeric readouts. |
| **Noto Sans Devanagari** (variable 400–700, Devanagari subset) | Hindi glyphs in all three families | `unicode-range`-scoped so Latin text never waits on it. |

Font files: 6 WOFF2 files, **218,292 B raw** in this run (latin subsets for
Space Grotesk, IBM Plex Sans, IBM Plex Mono 400 and 600, plus the Devanagari
subset of Noto Sans Devanagari; the exact count of files measured is in the QA
budget). No serif reading face is used; Circuit is not an editorial paper.

Type scale (base 16 px; Large text size raises root to 112.5%):

| Role | Size | Weight / line-height |
|---|---|---|
| Home display | `clamp(2.8rem, 12vw, 6rem)` | 600, 0.92, `-0.055em` |
| Lesson title | `clamp(2.05rem, 6.5vw, 3.75rem)` | 600, 0.98, `-0.045em` |
| Section heading | `clamp(1.5rem, 4.2vw, 2.12rem)` | 600, 1.08, `-0.035em` |
| Card title | `1.16–1.55rem` | 600, 1.12–1.22 |
| Reading prose | `1.05rem` | IBM Plex Sans 400, 1.74; capped at 68ch |
| UI copy | `0.8–0.98rem` | IBM Plex Sans, 1.45–1.62 |
| Mono label | `0.58–0.72rem` | IBM Plex Mono 600, uppercase, letter spacing 0.06–0.16em |
| Telemetry figure | `1.5–2.25rem` | Space Grotesk 600, line-height 1 |
| Bench readout | `0.69rem` | IBM Plex Mono 400, 1.5, wraps anywhere |

Rules:

- Prose is capped at 68ch and 1.05rem; long reading sections keep normal
  sentence case. Only short instrument labels are uppercase monospace.
- Hindi headings use Space Grotesk first, with Noto Sans Devanagari fallback
  glyph-by-glyph; units and variables (`F = ma`, `N`, `Ω`, `m s⁻¹`) remain in
  the same line and are never translated out.
- All numerals in telemetry, timers and bench readouts use the mono face; they
  are tabular enough for control values to change without jitter.
- A lesson’s first prose block carries a small lime signal square, not a drop
  cap; this is the only typographic ornament on body text.

### 4.3 Layout

Base is mobile-first, designed from 360–430 px up. There is no horizontal page
scroll at any tested width.

- **App shell:** below 1100 px the chrome is a 58 px sticky topbar, a bottom
  dock and a full-screen navigation console. At ≥1100 px a 236 px left sidebar
  becomes the primary navigation; the topbar keeps the breadcrumb, API status
  and account control. The bottom dock is removed only at this breakpoint.
- **Page width:** `min(100% − 2 × page-pad, 1280px)`. Page padding is 16 px
  base, 24 px ≥640, 30 px ≥760, 38 px ≥900. Reading decks are narrower than
  the page: 820 px at ≥1040 and 840 px at ≥1240 beside the channel rail.
- **Home:** single column; at ≥760 px two columns (hero copy ≥ 1.08fr, live
  library scope panel ≥ 0.92fr). A five-cell telemetry band sits below the hero
  (2 columns on phones, 5 from 640 px). Operating loop is 1 → 3 columns at 760
  px; chapter matrix is 1 → 2 (640 px) → 3 (760 px) columns.
- **Catalogue:** search/filter console card, then class groups. Cards are
  1 → 2 (640 px) → 3 (1240 px) columns.
- **Lesson:** header `lesson-signal` is one column below 900 px and two
  columns (copy + 320 px telemetry panel) at ≥900 px. The channel rail is a
  horizontal scroll strip on phones; at ≥1040 px it becomes a 190–200 px
  sticky left rail inside the content area (no right-hand tools rail exists).
  The reading deck holds objectives, sections, glossary, sources and pager.
- **Practice / speaking:** setup card above; active stage uses the full deck
  width. Speaking rehearsal places the prompt and controls in a stacked
  console; a blank line between attempts keeps the large prompt readable.
- **Auth:** one column; at ≥760 px two columns with the account card and an
  “about accounts” panel beside it.
- **Footer:** multi-column strip at ≥640 px with screen-reader-order links and
  a base line.
- No text column exceeds 68–70ch even on wide displays. Nothing important is
  placed in a hover-only or floating-element layer.

### 4.4 Shape, surface and iconography

- Cards are flat dark panels with hairline borders and a cut top-right corner
  (`clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0
  100%)`). Buttons and inputs are 2 px-radius rectangles; chips are small
  stamps. Nothing is pill-shaped except chart data points and status LEDs.
- There are no drop shadows. Hierarchy comes from value contrast, mono labels,
  hairline rules and spacing.
- The background is a fixed 38 px graph-paper grid with two faint radial
  glows (lime upper-right, cyan lower-left), implemented as CSS backgrounds.
  It never carries information.
- Icons are an inline 20/24 px line family owned by the app, rendered as SVG
  in text spans (never an icon font or external set). Every icon-only control
  has an accessible name; decorative icons are `aria-hidden`.
- The brand mark is a small lime waveform in a bordered square; it is repeated
  in the mobile topbar and navigation console.

---

## 5. Components

### 5.1 Shell and navigation

- Sidebar links: Home, Library, Practice, Speaking, Tests; account group:
  Study desk, Personalized, Progress, Settings; lesser links: About & method,
  Admin. Each has icon, label and mono index. The active link uses lime text,
  lime left rule and a tinted background; `aria-current="page"` is set.
- The sidebar bottom is a real status block: “API LINKED / SIGNED IN”,
  “API LINKED / GUEST”, or “STATIC / DEVICE ONLY”, plus chapter/locale/audio
  facts and the Privacy link.
- The topbar shows a breadcrumb (`SYS / ROUTE`), a live status pill, a
  personalized shortcut, an account/sign-in link, and the menu control on
  narrow screens. The mobile topbar shows the brand.
- The mobile bottom dock has five equally sized links (Home, Library,
  Practice, Desk, Menu). The Menu control opens a full-viewport
  `<dialog class="nav-console">` with a four-column grid of every route
  (including Tests, SWOT, About, Method, Privacy, Terms, Status, Admin and
  account). It is a native dialog, so focus trapping and Escape handling come
  from the browser. The console is regenerated on every route change; the
  background grid is repeated inside it.

### 5.2 Home, catalogue and static screens

- **Home** has a display headline with a lime closing line, real hero facts
  from `catalogue.json`, and a “Live library feed” scope panel showing a
  featured Class 10 chapter (Electricity when present), its real concepts and
  counts, and a decorative oscilloscope trace. Counts are computed from the
  catalogue totals and refreshed per build; there are no invented numbers.
- The five-cell telemetry band summarises published totals. The operating loop
  explains Read → Probe → Bench in three numbered cells. The chapter matrix
  lists seven real chapters with class/chapter, count facts and available
  locales. The “Signal integrity” section states what is not claimed.
- **Catalogue** loads all 10 topics from the published catalogue. Search
  matches title, chapter ID, localised titles and concept titles; class and
  title-language chips are keyboard buttons with `aria-pressed`; the current
  URL query is replaced without reload; a live status reports the result count
  (`NN / 10 CHANNELS SHOWN`). Empty state includes a real “Reset filters”
  button. Each chapter card is one link target via a stretched link, with
  factual block/check/example/sim counts and locale codes.
- **About / Method / Privacy / Terms / Status** reuse a dark static-panel
  layout. Copy is written for Circuit and honest about prototype boundaries.
  Status shows real catalogue integrity data and, only when an API base is
  configured, a live `/v1/health` check. Privacy includes a real
  clear-local-data control with an inline confirmation.
- **404** is a designed page with return actions. Unknown lesson paths render
  a 404 rather than a generic failure.

### 5.3 Lesson instrument

The lesson surface is a reading column wrapped in console instrumentation.

| Zone | Behaviour |
|---|---|
| **Signal header** | Back link, class/physics/chapter kicker, display title, source-book/translation/audio badges, language chips, fallback notice if a locale was unavailable. |
| **Telemetry panel** | Real per-chapter counts (blocks, worked examples, checks, diagrams, benches) and a local `CHECKS // LOCAL` figure. It updates immediately after a check is solved. |
| **Monitor bar** | Hidden until a Listen control is used; holds one native `<audio controls>` element for the current locale’s clip, with a polite status line for errors. Audio never autoplays. |
| **Channel rail** | Section list with progress like `01/03`; horizontal scroller in normal flow on mobile, sticky left rail at ≥1040 px. Clicking a channel scrolls its section into view and focuses its heading (smooth only when motion is allowed). A small rail note explains device-only progress and links to Study tools. |
| **Objectives panel** | “Objectives // read me first” list with lime check marks; read from the published i18n lesson objectives. |
| **Section head** | Mono `CHANNEL NN`, display heading, section progress chip that turns lime when all checks in that section are solved. |
| **Reading block** | Plain prose on the dark page (not a card), capped at 68ch, with a small lime square before the first paragraph. |
| **Worked example** | Dark `SURFACE` card with amber left rule. Problem visible; steps, answer and the step count live inside a native `<details>` toggle labelled “Show the worked steps”. Each step has a mono number, title and body. |
| **Thought lab / reveal** | Lime left rule; the prompt and “Thought lab” label are the summary; steps stay folded until opened. |
| **Schematic** | Sanitised inline SVG on a light schematic plate; caption forms `figcaption` and a fallback label. Sanitisation removes scripts, foreignObject, embedded media, style element, event handlers and external hrefs before insertion; the SVG gets `role="img"`, `focusable="false"` and an accessible name. Missing or unsafe SVG shows an inline explanation, never an empty box. |
| **Bench** | Simulation card in the bench style; header `BENCH`/id; title; “Explore the simulation”; the bench widget (see §5.4). |
| **Probe** | Check card with cyan left rule. MCQ options are native radios inside `<label>` rows styled as selection bars with A–D letters; numeric uses a decimal input. Feedback area is empty/hidden until submit; after correct it shows “✓ Correct.” and reveals the explanation with expected understanding. After two wrong commits a “show explanation” button appears without marking solved. Solved state persists in local storage. |
| **Section recap** | Native folded disclosure after the section’s blocks; published recap paragraphs appear only when opened. |
| **Glossary** | Folded `details` built from `b-00-meta.glossary.N.term/definition` keys; definition terms use the display face. |
| **Sources and report** | Source list (title, license, id) is visible; a report button opens a native dialog asking for issue type, optional block and optional text (max 500), wired to `POST /v1/reports` only when an API is configured. |
| **Pager** | Previous/next chapter links with kicker and title; retains the current language. |
| **Reading progress** | A 2 px cyan line under the topbar scales with page scroll. |

Citation counts are shown as `N SRC` where the bundle carries `citations`;
the frontend never invents claim text. Block IDs (`b-03`) are visible mono
chips for debugging and reporting.

### 5.4 Benches (simulations)

Ten published simulation blocks map to ten authored canvas benches in
`sims.js`:

| Block key | Bench | Physics drawn |
|---|---|---|
| `how-forces-affect-motion:b-16` | Graphs with zero net force | `x = v·t`; `v` constant; zero speed = rest |
| `describing-motion-around-us:b-19` | Position–time track | `x = v·t` over 6 s; moving marker |
| `describing-motion-around-us:b-25` | Velocity–time area | `v = v₀ + at`, `s = v₀t + ½at²` |
| `describing-motion-around-us:b-33` | Uniform circular motion | `v = 2πr/T`, tangent arrow |
| `units-and-measurement:b-23` | Pendulum period | `T = 2π√(l/g)`, `g = 9.8 m s⁻²` |
| `motion-in-a-straight-line:b-05` | Position graph tangent | `x = 0.08t³`, slope `0.24t²` |
| `motion-in-a-straight-line:b-09` | Velocity–time area | `s = v₀t + ½at²` over 0–5 s |
| `motion-in-a-plane:b-24` | Projectile trajectory | `R`, `H`, `T` with `g = 10 m s⁻²` |
| `laws-of-motion:b-36` | Level-turn speed | `vmax = √(μs R g)`, `g = 10 m s⁻²` |
| `electricity:b-12` | V–I graph for a wire | 1.5 V cells, `I = V/R`, four cell points |

- The sliders are generated from each spec’s `controls` array (`min`, `max`,
  `step`, `initial`, localised `label`), with a mono value readout and a
  reset control. Unknown keys fall back to a labelled slider bench that echoes
  all current values rather than crashing.
- The canvas is drawn with pure 2D API at DPR capped at 2. Its palette is the
  dark oscilloscope set (`#07110f` field, grid, lime/cyan traces, amber
  accents).
- Each canvas has `role="img"` and an updated `aria-label` that includes the
  current telemetry line; the same line appears in `.bench-readout`,
  `aria-live="polite"`. This readout is the textual alternative for graphs.
- Animatable benches (circular motion, pendulum, projectile) offer an explicit
  Play/Pause. They never auto-start; under reduced motion the control is
  omitted and a short explanatory note appears. Loops are cancelled on Pause,
  when the canvas leaves the viewport (IntersectionObserver) or the tab hides.
- All ten benches are initialised by the QA run and render without console
  errors.

### 5.5 Practice and speaking

- **Practice setup** uses the reviewed chapter banks mirrored into
  `frontend/practice/packs/<chapter>/questions.json`. Controls choose chapter,
  question language and set size (Quick 5, Ten questions, Full bank);
  bank status states the actual loaded count and language. The exact N-01
  notice renders in English or Hindi (English for Hinglish UI) with class and
  subject; N-05 appears only if `window.ZIVON_CONFIG.complianceEmail` is set.
- Questions render as a stage with a session progress line, metadata pills,
  prompt and the same commit-before-feedback rules as probes. After each
  committed answer, feedback shows the verdict, your answer, correct answer,
  explanation, misconception and source reference when the bank provides
  them. Next button appears only after feedback. A completed set shows a
  summary with score, review list and save-to-history; server scoring is not
  implied.
- **Speaking rehearsal** uses the four reviewed prompt banks. Chapter and
  language choose prompts; a prompt card shows the prompt and key-idea count.
  “Reveal key ideas” opens a panel of checkable key ideas and a model answer
  disclosure. Recording uses `navigator.mediaDevices.getUserMedia` and
  `MediaRecorder` in the current tab only; recordings stay in memory, are
  revoked on navigation, and are never uploaded. No automated score is shown.
  Permission denial, unsupported recording, and insecure-context failures
  each get specific inline copy. Self-check counts are saved as device-local
  history, not called a score.

### 5.6 Account-aware surfaces

These reuse the same honest API client and error mapping as the rest of the
frontend; Circuit applies its dark control styling.

- **Auth:** sign in, sign-up, forgot password, reset password and verify
  email are wired to `/v1/auth/*`; session state is fetched from
  `/v1/auth/session`; mutating requests send `X-CSRF-Token`. No Google OAuth
  entry is exposed. With no `window.ZIVON_CONFIG.apiBase`, forms show the
  service-not-connected state and do not simulate login.
- **Study desk:** signed-in server data from `/v1/progress/summary` (weekly
  strip, continue card, counts, per-chapter progress) beside a clearly
  separated device-only card. Device history never pretends to be server
  progress.
- **Settings:** local display controls (text size, reduced motion, language),
  account profile update, password change, personal instructions GET/PUT/
  DELETE, export and password-confirmed hard delete are wired to the API that
  exists. Local clear-data is a separate control.
- **Personalized:** hub lists/creates sessions with chapter and concept
  selections mapped from the catalogue; session view loads stored messages and
  checks, allows continue/answer/message turns using the JSON path
  (`Accept: application/json`), handles quota and `E-PL-*` errors, and allows
  end/resume/export/delete and loading earlier messages. No model reply is
  fabricated when the engine is down; artifacts are not rendered in this
  concept.
- **Tests/series:** lists real `/v1/series` cards and `/v1/tests/history`; the
  screen plainly says sitting a generated test is not built in this concept.
- **SWOT:** renders `/v1/swot` quadrants, unrated entries and
  `/v1/swot/explain`; empty evidence shows explanatory copy rather than
  invented charts.
- **Admin:** operator token entry stored only in
  `sessionStorage['zivon.circuit.adminToken']`, sent as `X-Admin-Token` to
  `/v1/admin/summary` and `/v1/admin/reports`; shows credit/guard summary and
  open-report triage. Trigger runs and log streaming are not implemented.

---

## 6. Motion

- Interaction transitions are 120–140 ms for hover lift, border colour, radio
  fill and summary arrow rotation. No page-load animation, parallax, carousel
  or looping illustration exists.
- Bench animation is opt-in (Run). It pauses on offscreen/hidden, resets to
  null loop on route cleanup, and is omitted under reduced motion. Sim draw
  is driven by a single `requestAnimationFrame` per playing bench.
- Reading progress and the channel rail use the browser’s scroll position;
  route changes call `window.scrollTo({top: 0, behavior: 'instant'})` before
  rendering to avoid a previous smooth scroll bleeding into the next screen.
- CSS respects both `@media (prefers-reduced-motion: reduce)` and
  `html[data-motion="reduce"]`. Both collapse animation/transition durations;
  spinners are frozen while the loading text remains.
- Settings’ “Reduce motion here too” writes `ui.reduceMotion = 'reduce'`
  (local storage key `zivon.circuit.v1`), which sets `html[data-motion]` in
  `applyDisplayPreferences()`. The simulation module also checks the OS
  media query and the stored preference before offering Play.
- In-page channel jumps use `behavior: 'auto'` when motion is reduced; the
  only smooth scrolling is a user-initiated jump in normal motion.

---

## 7. State model

Every state is a designed panel or inline notice. “Local” means browser
storage in this concept; “server” means a real API response.

| State | Circuit behaviour |
|---|---|
| Loading — catalogue/route | Boot/lab loading panel (`LOADING THE BENCH`); if catalogue fetch fails, an error page with Retry and a library link. |
| Loading — lesson | The same boot panel while the four content JSON files load. Errors render an error page with Retry. |
| Loading — blocks | Server-backed screens render inline `state-card` panels with spinner and explanatory text; they never show made-up placeholders. |
| Loading — bank | Practice/speaking setup disables Start until the mirrored bank loads; status line reads the loaded count or fallback. |
| Empty — search | `NO MATCHING CHANNEL` panel with a “Reset filters” button; live result count announces `00 / 10`. |
| Empty — bank/language missing | English bank fallback with visible notice; if no bank exists for a chapter, Start stays disabled with “not published” copy. |
| Empty — no local data | Explanatory text (“nothing is stored on this device yet”) in local panels; local history lists show what exists only. |
| Empty — server | Server progress, sessions, tests, SWOT and reports show honest empty copy; no demo entries. |
| Partial — missing block | Inline `block-unknown` notice naming the block id; the rest of the lesson still renders. QA asserts zero occurrences on all 30 bundles. |
| Missing/unsafe schematic | Inline light-plate panel explaining the schematic could not be drawn; caption remains. |
| Untranslated bundle fallback | If a requested locale is not available, the app loads English with a visible page notice; the `lang` attribute reflects the actual English bundle. QA asserts zero fallbacks across published bundles. |
| Untranslated block copy | Visible font/fallback notice when a translated phrase is missing; no silent mixing. |
| Error — API | `describeApiProblem` maps `E-*` codes to plain language. Retry controls are shown where re-fetch is meaningful. |
| Error — session expired | 401 clears the client session and prompts sign-in on that surface. |
| Offline / network failure | Transport maps to `E-NETWORK`; service-unavailable state renders in the current surface; already-loaded static pages continue to work. |
| Service not connected | With no `window.ZIVON_CONFIG.apiBase`, account, personalised, test, SWOT and admin panels state the service is not attached. Reading, probes, benches, practice and speaking remain usable. |
| Permission denied — mic | Specific inline copy; key-idea reveal still works; recording stops cleanly. |
| Unsupported recorder | Specific inline copy; rehearsal as typed/text self-check remains available. |
| Quota exhausted | Displayed from real quota counts or `E-QUOTA-EXHAUSTED`; no fake reset time. |
| Model down / disabled | `E-PL-MODEL-DOWN` and related `E-PL-*` messages display; controls stay honest rather than showing a generated reply. |
| No audio published | Chapters without a published localized narration path show a mono notice in the toolbar; no Listen button is rendered for unavailable blocks. |
| Reduced motion | Play omitted; transitions suppressed; smooth jump becomes instant; spinner frozen. |
| Device-only result | Cards are explicitly labelled “Saved in this browser only” / device-local; no statement claims server sync. |
| Large text | `html[data-text-size="large"]` sets root 112.5% and slightly increases prose/check title sizes. |

---

## 8. Accessibility

Target: **WCAG 2.2 AA** for semantics, keyboard operation, focus visibility,
contrast, text resize, motion, target size and non-colour status cues.

Implemented:

- Skip link as first focusable element; `<header>`, `<main>`, `<nav>`,
  `<aside>`, `<footer>` landmarks; single `<h1>` per screen with ordered
  headings; page title updates on every route; polite route announcer.
- 3 px lime focus outline with offset on every focusable element; native
  dialog for the navigation console (browser focus trap + Escape); native
  `details`/`summary`; native form labels; radio options are inputs inside
  labels; numeric input uses `inputmode="decimal"` with hint and label.
- Live regions: check feedback (`role="status"`, `aria-live="polite"`), bench
  readout (`aria-live="polite"`), audio monitor status, catalogue result
  count, practice/speaking status.
- Targets: primary buttons ≥44 px (large 52 px), inputs ≥46 px, icon buttons
  44 px, chip controls 36–38 px, channel links 38 px, dock items 52 px,
  bench buttons 36 px. The automated 390 × 844 audit checks a defined set of
  controls (buttons, selects, text inputs, textareas, summary, primary links,
  dock/console/matrix/card controls, channel links, bench/listen buttons) and
  reports zero under 24 × 24 px. Inline prose links are exempt as inline text
  and are not part of that target check.
- Canvas benches: `role="img"` + live accessible label with telemetry; sliders
  labelled and keyboard reachable; live text readout mirrors every value.
- Diagram SVG: sanitized; `role="img"`; caption-derived accessible name when
  the SVG has none; `focusable="false"`.
- `aria-pressed` on language, filter and listen controls; `aria-current` on
  active navigation; disabled buttons use the native `disabled` attribute and
  never disappear without explanation.
- Forced-colours media query adds CanvasText borders to key cards/controls
  and preserves status fills; reduced motion and large text are first-class.

Known limits (not claimed as verified):

- No manual screen-reader audit (NVDA/VoiceOver/TalkBack) has been performed.
- Contrast ratios are calculated from tokens (§4.1); no automated contrast
  audit is wired into QA yet.
- Canvas graphs are visual; the telemetry readout is the textual mirror, not
  a tactile/sonified graph.
- Chrome QA ran on Linux desktop only; no physical weak-Android frame-rate or
  memory measurement was taken.
- The microphone recording path is implemented and its reveal/self-check path
  is automated, but a real microphone capture/waveform was not exercised in
  headless QA.
- Native audio control appearance varies by browser/OS.

---

## 9. Content and honesty rules

1. **Render every block.** Each lesson iterates the manifest section order and
   the selected locale bundle and renders all blocks. No truncation, sampling
   or summarising of lesson text.
2. **No invented prose or data.** Titles, objectives, paragraphs, steps,
   answers, explanations, recap paragraphs, diagrams, simulation specs and
   sources come from published JSON. The UI adds labels, counts and state
   copy.
3. **Sanitise diagrams.** Inline SVG strips scripts, `foreignObject`, embedded
   media, style elements, event handlers and external hrefs before adoption.
   The sanitized markup is then parsed through the HTML parser so the figure
   lives in the real SVG namespace (QA verifies all 81 diagrams by namespace
   and geometry count). Every drawn diagram gets `role="img"` and an
   accessible label; captions stay visible.
4. **Attribution is real.** Lesson-level sources come from `manifest.sources`;
   per-block `N SRC` counts are the number of citations in the bundle. Claim
   text is not published in the data and is not fabricated.
5. **Translation status is visible.** Language switching fetches the selected
   locale; a bundle’s own translation badge appears; a missing bundle falls
   back to English with a visible notice. Every one of the 10 preserved
   chapters has en/hi/hi-Latn bundles.
6. **Audio only when published.** Listen buttons are generated only for
   blocks whose current-locale narration path is `available` and present. The
   six chapters with English narration show Listen where applicable; other
   chapters display a factual no-audio note. Audio never autoplays.
7. **Practice and speaking banks are mirrored byte-for-byte.** The four
   chapter banks (questions + speaking) are copied from
   `sources/assessment/packs/` into `frontend/practice/packs/`; tests enforce
   equality. The UI states that answers/history are device-only.
8. **Exact exam-pattern copy.** N-01 is rendered verbatim in English and
   Hindi (English for Hinglish UI) with the class and subject resolved
   (`Science (Physics section)` / `विज्ञान (भौतिकी खंड)`). N-05 appears only
   when `window.ZIVON_CONFIG.complianceEmail` is configured. Personalized
   surfaces carry “Practice questions are AI-generated in the board-exam
   style. They are not official CBSE questions.”
9. **No social proof or pressure.** No testimonials, star ratings, learner
   counts, rank/percentile claims, boiling timers, streak loss messaging or
   “others are ahead” prompts appear.
10. **Local storage is stated exactly.** Circuit keeps one localStorage key,
    `zivon.circuit.v1`: language, UI text-size/motion preferences, last
    lesson, lesson-open counts, check answers (selected/correct/attempts),
    practice history, speaking self-check history. No audio blobs, passwords
    or recordings are stored. A Clear local data control exists in Privacy
    and Settings. The admin token lives only in sessionStorage for the tab.

---

## 10. Implementation notes

### 10.1 Files

| File | Role |
|---|---|
| `frontend/index.html` | Shell: meta, favicon, font preloads, grid field, skip link, `#side-rail`, `#topbar`, `#main`, `#site-footer`, `#nav-console-root`, module entry |
| `frontend/assets/circuit/circuit.css` | Every token, type, layout, component, state and media rule |
| `frontend/assets/circuit/core.js` | DOM helper, trusted icon set, i18n chrome strings, local store, hash routing helpers, API client/error mapping |
| `frontend/assets/circuit/sims.js` | Ten canvas benches, fallback bench, telemetry, optional Play/Pause |
| `frontend/assets/circuit/lesson.js` | Lesson loader/renderer for text, worked examples, reveals, schematics, benches, probes, audio, progress, report dialog |
| `frontend/assets/circuit/public-screens.js` | Home, catalogue, About/Method/Privacy/Terms/Status, 404, loading |
| `frontend/assets/circuit/practice-screens.js` | Reviewed practice bank runner and local speaking rehearsal |
| `frontend/assets/circuit/auth-screens.js` | Sign in, sign up, forgot/reset password, verify email |
| `frontend/assets/circuit/study-screens.js` | Study desk, progress, settings |
| `frontend/assets/circuit/learning-screens.js` | Personalized hub/session, tests/series, SWOT, admin |
| `frontend/assets/circuit/app.js` | Shell chrome (sidebar/topbar/dock/nav console/footer) and hash router |
| `frontend/assets/circuit/fonts/` | 6 WOFF2 font subsets + 4 OFL license texts |
| `frontend/practice/packs/<chapter>/` | Byte-identical mirrors of the four reviewed question/speaking banks |

No package manager, bundler, framework or runtime dependency is required.
Modules are loaded as native ES modules and resolve assets relative to
`document.baseURI`, so the static preview works at `/frontend/` or under a
prefix.

### 10.2 Routing

Hash routes are used so any static host works without rewrite rules:

| Hash | Surface |
|---|---|
| `#/` | Home |
| `#/catalogue?class=&q=` | Library |
| `#/lesson/<course>/<slug>?lang=en|hi|hi-Latn` | Lesson |
| `#/practice`, `#/speaking` | Reviewed practice / local speaking rehearsal |
| `#/login`, `#/signup`, `#/forgot-password`, `#/reset-password`, `#/verify-email` | Account entry and recovery |
| `#/dashboard`, `#/progress`, `#/settings` | Study desk, progress, settings |
| `#/personalized`, `#/personalized/session/<id>` | Personalized study |
| `#/tests`, `#/swot`, `#/admin` | Tests/series, SWOT, operator console |
| `#/about`, `#/method`, `#/privacy`, `#/terms`, `#/status` | Public static pages |
| anything else | 404 |

On each navigation the previous view’s cleanup runs (simulation loops,
observers, audio, media tracks/object URLs), the new view mounts, focus moves
to `<main>`, the document title is set and `__ZIVON_READY__` is updated for
QA with `{path, hash, at}`.

### 10.3 Data loading and backend

- Catalogue, manifests, i18n bundles, localized manifests and audio are
  fetched relative to the page with `cache: 'no-cache'`.
- The lesson loader fetches, in parallel, the base manifest, the chosen
  locale bundle and, when relevant, the localized narration manifest or base
  narration map. It returns a fallback flag if the requested locale bundle is
  absent and English is used.
- `window.ZIVON_CONFIG = { apiBase, complianceEmail }` is the sole
  deployment switch. `apiEnabled()` is true only when `apiBase` is a string;
  otherwise no `/v1` request is made and API-dependent UI shows its static
  state. `complianceEmail` controls N-05 rendering.
- Auth sessions use same-origin cookies with `credentials: 'include'`; the
  session endpoint supplies `csrf_token`, sent as `X-CSRF-Token` on mutating
  calls. Error envelopes (`code`, `message_key`, `trace_id`, `retryable`) map
  via `describeApiProblem`. Exports download a JSON blob client-side.
- Personalized turns use the JSON fallback (`Accept: application/json`) for a
  single accessible update; no SSE parser is bundled. Check/turn payloads are
  rendered as text only.
- Admin calls send the session-only operator token as `X-Admin-Token`.

### 10.4 Performance

Measured in this run by `scripts/frontend-qa-circuit.mjs` (first-party gzip,
soft budgets):

| Asset | Soft cap | Circuit measurement |
|---|---|---|
| CSS (`circuit.css`) | ≤ 50 KB gzip | ~14.4 KB gzip |
| All app JS modules (9 files) | ≤ 150 KB gzip | ~82.6 KB gzip |
| HTML shell | — | ~1.1 KB gzip |
| Local font files (6 WOFF2) | — | 218,292 B raw |

`docs/frontend/concepts/circuit/qa-report.json` is authoritative for the
committed run. QA passes 30 lesson/locale renders (1,311 block instances),
the 17-route mobile audit and interaction checks with zero console/runtime
errors. These are deterministic browser checks, not a claim of measured
60 fps on a specific weak Android device.

### 10.5 Review checklist for later changes

- All 30 lesson/locale pages still render every non-meta block (437 per
  locale / 1,311 instances) and every audio button matches an available path.
- Each new simulation key has a fallback; the ten published benches still
  initialise and update their text telemetry.
- No new hard-coded chapter content, invented claim, score, testimonial or
  hidden backend requirement enters the UI.
- Loading/empty/error/partial/unavailable states remain present for every
  new API-backed screen.
- Focus outlines, accessible names, target sizes, reduced-motion handling
  and the contrast of any new colour pair are checked and recorded.
- `python3 -m unittest discover -s testing/frontend_concepts -t . -v` and
  `node scripts/frontend-qa-circuit.mjs` pass on the final commit.

---

## 11. Tradeoffs and known gaps

- **Dark console for long reading.** Circuit’s identity is a dark bench.
  Students who prefer light paper or read in bright sunlight may prefer a
  light concept; a production build should test both directions. Body tokens
  still clear AA against the dark surfaces and the reading measure is capped.
- **No server progress sync for checks, practice or speaking.** These stay in
  `localStorage` and are labelled device-only; `/v1/progress/summary` is shown
  only with real backend data.
- **Voice tutor `/voice/ws` is not implemented** in this concept. No fake
  voice dock or invented reply exists; personalized study is linked instead.
- **Practice is the reviewed static bank**, not the adaptive server session
  engine; **speaking** is rehearsal/self-check only (no upload, no automated
  evaluation or attempt history).
- **Tests/series** list real series and history but cannot sit a generated
  test. **Generated artifacts** are not rendered in personalized sessions.
- **Google OAuth** is not exposed. **Admin** has no trigger buttons or log
  streaming.
- **Backend email links** still point at removed `/verify-email` and
  `/reset-password` paths and must be updated by a deployment.
- **Pipeline/deployment assets** still expect the removed legacy frontend:
  `Dockerfile.frontend`, `Dockerfile.dashboard`, `Dockerfile.backend`
  (`COPY web`), compose/k8s web services, `scripts/publish-frontend.sh`, SEO
  generation and frontend evals are expected to need rework. The concept
  itself previews with a plain static server.
- **No backend end-to-end run** was possible in the local environment
  (Python backend dependencies absent); account/personalized/tests/SWOT/admin
  API calls are implemented against the surviving specs, not verified against
  a live server here.
- **Manual accessibility and physical-device testing** remain open as listed
  in §8.

---

## 12. Pipeline and deployment changes needed if Circuit is chosen

1. **Publish data-only content.** Keep `frontend/catalogue.json`, per-topic
   `manifest.json`, `i18n/*.json`, localized manifests and audio. Stop
   emitting legacy HTML/CSS/JS lesson pages. Map `catalogue.json` `href`
   fields (currently `courses/.../index.html`) to a stable lesson id or keep
   the frontend’s `course_id + slug` derivation.
2. **Copy the concept shell in the publish step.** The static host must serve
   `frontend/index.html`, `frontend/assets/circuit/**` and
   `frontend/catalogue.json` beside `frontend/courses/**` and audio. The
   concept is byte-static; no server renderer is needed for hash routes. Add
   optional rewrites only if pretty URLs/SEO are wanted.
3. **Publish the practice and speaking banks** into
   `frontend/practice/packs/<chapter>/` from the reviewed assessment packs so
   the deployed build does not rely on the snapshot committed in this branch.
4. **Localize narration consistently** in `<locale>/manifest.json` and the
   base manifest; make the publish job fail or warn if an `available: true`
   path is missing. Keep Listen buttons derived from actual paths.
5. **Add a simulation renderer hint to block specs.** The ten published
   simulations are mapped by `topicSlug:blockId` in `sims.js`. Future topics
   should not depend on an ID map; include a stable simulation kind in the
   block handoff while keeping the fallback slider bench.
6. **Serve frontend and `/v1` same-origin** (reverse proxy or CORS/cookie
   configuration) and update backend auth email links to
   `#/verify-email?token=…` and `#/reset-password?token=…`.
7. **Wire progress events if server progress is required.** Emit
   allowlisted `/v1/progress/events` payloads (≤ 40 per batch) for lesson
   block/complete, practice answers and speaking self-checks; do not send free
   text.
8. **Add voice and artifact clients later** behind explicit flags, reusing
   the consent ledger and sandbox-origin rules. Do not fake them in the public
   UI in the meantime.
9. **Rebuild deployment assets** for the chosen frontend: Dockerfiles,
   compose/k8s web and admin services, `scripts/publish-frontend.sh`, SEO
   generation, CI jobs and frontend-related evals that reference legacy
   paths. Docker/CI frontend builds are expected to fail until then.
10. **Update documentation indexes** that still name removed
    `docs/specs/frontend/*` or legacy frontend skill bundles when convenient;
    preserve historical records.

---

## 13. Evidence and review notes

- Machine report: `docs/frontend/concepts/circuit/qa-report.json`
- Screenshots: `docs/frontend/concepts/circuit/screenshots/` (desktop
  1440 × 900, mobile 390 × 844; 12 captures including home, catalogue, lesson,
  solved check, bench after slider change, schematic plate, practice, speaking
  and login).
- Concept README and preview commands:
  `docs/frontend/concepts/circuit/README.md`.
- Static tests: `testing/frontend_concepts/test_circuit_concept.py`.
