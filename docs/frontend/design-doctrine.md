# Zivon frontend design doctrine — Concept B: Bench

**Status:** clean-room concept for founder review, 2026-12-16.
**Scope:** the public site, catalogue, localized lesson pages, shared lesson components,
the voice dock, and the account app shell in this branch.
**Not in scope:** regeneration of lesson content, changes to `factory/`, model routing,
or replacement of the backend APIs.

This document is a fresh design doctrine for the Bench concept. It is not a revision of
the removed Field Notes doctrine, and it does not assume the old frontend's tokens,
components, copy, or assets.

---

## 1. Thesis

**Zivon is a physics study instrument.**

The lesson is the work surface. The chrome is the instrument body. A student should feel
that they are looking at a real diagram, a real question and a real answer, with controls
that behave exactly as labelled. The interface should be quiet enough to let the physics
be the brightest thing on the screen.

Bench leans into the productive meaning of "instrument": a well-made bench in a physics
lab, not a screen full of sci-fi chrome. It is dark, exact and legible; its working
surfaces are warm ivory plates because the page is where the thinking happens. It is not
a game, a dashboard, a pitch deck, or a dark-mode SaaS template.

The product promises (from `docs/product/features.md` and the preserved content):
- a complete reading sequence for each chapter, with checks that explain their answers;
- real diagrams, worked examples, simulations and pre-generated narration;
- English, Hindi and Hinglish pages for the same chapter, with no silent fallback;
- a voice tutor anchored to the part of the page the student is reading;
- a static-first site that also works on a weak connection and does not depend on a
  third-party font, CDN or analytics host.

The Bench direction serves those promises by making the lesson a visible artifact and
the tutor a tool attached to it, not a chat window that swallows it.

---

## 2. Direction and boundaries

### What Bench is

- **Dark instrument chrome, ivory work surfaces.** The page background is graphite; the
  diagrams and simulation canvases are warm ivory plates with dark ink. The contrast
  between the two is the concept's primary visual event.
- **Readout typography.** Small, tracked monospace labels identify checks, figures,
  simulations, sources and state. These are readouts, not decoration.
- **Hairlines and flat planes.** Depth comes from surface colour and 1px rules, not from
  shadows, gradients or blur. Radius is 2px nearly everywhere.
- **Real controls.** The check, the simulation sliders, the playback controls and the
  voice hold-to-talk control are the product. They are not illustrations.
- **Functional colour.** Lime is a signal colour for the active action and live state;
  beam blue is the link/selection colour; coral and plate-blue appear only inside authored
  diagrams and simulation plots. Colour never carries meaning alone.
- **One content sequence per page.** The lesson is a long, ordered reading surface with a
  sticky section outline and real in-page sections. Nothing is hidden behind a tab just to
  make the page look shorter.

### What Bench is not

- Not a dark-mode restyle of a marketing page: the home page's loudest element is a real
  physics figure on a plate.
- Not a dashboard with metric cards, rings or progress badges. There are no streaks,
  scores, leaderboards or "98% mastered" claims.
- Not glassmorphism: no translucent panels, backdrop filters, floating cards or large
  rounded tiles.
- Not "neon on black": lime is a high-contrast ink substitute on one or two actions, not
  an ambient glow. No gradients, no radio-like glow, no chromatic text.
- Not icon-heavy. Icons are limited to functional controls (audio, microphone, close,
  menu, submit). Copy does the rest.
- Not the old Field Notes direction. It does not reuse that doctrine's paper, editorial
  type pairing, card designs, class pages or injected shell.

The direction is intentionally **one opinionated system**, not a theme. It should be
recognisable in a screenshot without a logo: graphite, ivory plates, mono readouts, lime
signal.

---

## 3. Colour and contrast

Tokens live at the top of `frontend/assets/site.css` in the `tokens` layer.

| Token | Value | Purpose |
|---|---|---|
| `--bg` | `#0c1216` | page background; near-black but not pure black |
| `--bg-2` | `#10181d` | alternating band / secondary background |
| `--surface` | `#131d23` | check cards, worked-example panels, voice panel |
| `--surface-2` | `#19252c` | hover/selected surfaces, inputs |
| `--surface-3` | `#1f2d35` | raised control state |
| `--rule` | `#26343d` | hairline dividers |
| `--rule-strong` | `#3f505b` | section boundaries and focus-adjacent rules |
| `--text` | `#eef2f2` | body copy |
| `--muted` | `#a8b5bb` | secondary copy and labels |
| `--faint` | `#84939a` | tertiary readouts |
| `--signal` | `#d6f76b` | primary action, active state, live indicator |
| `--beam` | `#8cb7ff` | links, selected option, simulation line |
| `--focus` | `#ffffff` | visible keyboard focus |
| `--ok` | `#8ee3b2` | correct answer / healthy state |
| `--err` | `#ff9f8e` | error / unavailable state |
| `--warn` | `#ffd166` | caution / need-user-action state |
| `--plate` | `#f2ecdc` | the ivory figure/simulation work surface |
| `--plate-ink` | `#1c1b18` | diagram ink and canvas labels |
| `--plate-muted` | `#565245` | secondary diagram annotation |
| `--plate-rule` | `#cbc3b1` | diagram grid and axes |
| `--plate-blue` | `#1f3a9e` | diagram beams/trajectories |
| `--plate-coral` | `#a7381c` | diagram points/hot marks |

Key contrast ratios (calculated from the tokens):

| Pair | Ratio |
|---|---:|
| text on `--bg` | 16.72:1 |
| text on `--surface` | 15.17:1 |
| muted on `--bg` | 8.97:1 |
| muted on `--surface` | 8.14:1 |
| signal on `--bg` | 15.60:1 |
| ink on signal | 15.60:1 |
| beam on `--bg` | 9.28:1 |
| plate ink on plate | 14.60:1 |
| plate muted on plate | 6.62:1 |
| focus white on `--bg` | 18.86:1 |

Rules:
- Body copy uses `--text`, never `--faint`. `--faint` is reserved for non-essential
  metadata such as counts and labels that are duplicated by surrounding structure.
- Lime is the action colour. It is not used for body copy, large heading text, or a
  decoration. The primary action is the only large lime fill in a viewport.
- Correct/incorrect states use the word "Correct"/"not yet" (localized) and an icon/mark
  in addition to colour. The selected radio option has a visible ring and label; its
  background is not the only signal.
- Diagrams keep their own light-plate palette. We do not recolour authored SVG content to
  fit the dark chrome; the plate is the adaptation.
- No pure black (`#000`) and no pure white page background. Canvas/plate content may use
  its authored colours.

---

## 4. Typography

### Families and files

All fonts are self-hosted and OFL-licensed:

| Role | Family | File | Axis/weight |
|---|---|---|---|
| Interface and body (Latin) | IBM Plex Sans | `assets/fonts/ibm-plex-sans-latin.woff2` | variable 100–700 |
| Metadata, labels, code, diagrams | IBM Plex Mono | `assets/fonts/ibm-plex-mono-latin.woff2` | 400 |
| Hindi body and display | Noto Sans Devanagari | `assets/fonts/noto-sans-devanagari.woff2` | variable 100–900 |

The licence texts shipped beside the files are `OFL-IBMPlexSans.txt`,
`OFL-IBMPlexMono.txt` and `OFL-NotoSansDevanagari.txt`.

The Latin subset contains all characters rendered by the generated site and scripts plus
ASCII punctuation. The Devanagari subset is built from every Devanagari character that
appears in the generated pages (the current subset is 64 characters, with all shaping
features retained), so the font is not a full-coverage bundle.

### Roles

- **Display/headings:** IBM Plex Sans or Noto Sans Devanagari, 600 weight, tight
  tracking in Latin only. The home hero subtitle and the lesson title may scale to the
  top of the type ramp; section headings step down.
- **Body:** IBM Plex Sans/Noto Sans Devanagari, 400, `--step-0`. Lesson text is
  `1.0625rem` with `line-height: 1.78` (Latin) and `1.95` (Hindi).
- **Labels/metadata:** mono, uppercase, small (`0.7rem`–`0.8rem`), tracked in Latin,
  never the primary reading face. Localized labels are not artificially uppercased beyond
  what the locale's copy specifies.
- **Diagram text:** authored inside the SVG; CSS points it at the mono stack so it reads
  as an instrument annotation. The SVG remains the content owner's artifact.

The type ramp:

| Token | Size | Typical use |
|---|---|---|
| `--step--1` | 0.8–0.875rem | labels, captions, source lines |
| `--step-0` | 1–1.0625rem | body, controls |
| `--step-1` | 1.08–1.25rem | h3, check questions, leads |
| `--step-2` | 1.35–1.8rem | section h2 |
| `--step-3` | 1.75–2.6rem | band headings |
| `--step-4` | 2.2–4rem | lesson h1 |
| `--step-5` | 2.9–6.6rem | home hero h1 |

### Devanagari rules

- No letter-spacing on Hindi pages. Joining marks and conjuncts are shaped by the font
  and can detach or clip when tracked. The stylesheet resets tracking for
  `html[lang="hi"] *`.
- Display headings use at least `line-height: 1.25` for Hindi so matras have room. Body
  line-height is 1.95.
- Fonts are never italicised artificially. The Hindi edition does not rely on an italic
  face the family does not provide.
- `lang="hi"` is set on the document; the page is not decorated with Latin-only
  small-caps styling beyond the localized source labels.
- English source titles and the site URL remain Latin in the source block, as content
  data, not as a layout decision.

### Text measure

- Lesson text blocks are capped at `68ch` inside the 50rem column.
- The diagram cards, simulations and check cards may use the full content width, but
  their text still observes the measure inside their own padding.
- Long headings use `text-wrap: balance`; paragraphs use `text-wrap: pretty`. This is a
  progressive enhancement, not a layout dependency.

---

## 5. Layout and grid

### Tokens

- Page maximum: `1320px` (`--max-page`), with a fluid gutter of `1rem`–`3rem`.
- Header height: `4.25rem`.
- Reading column: `48rem` max; lesson points to a `50rem` article column.
- Global spacing scale: `0.25rem` to `6rem`.
- Radius: `2px`. Shadows: none. Border: 1px `--rule` or `--rule-strong`.

### Home

- A full-width graphite grid backdrop sits behind the top hero; the grid is very low
  contrast and decorative only (it does not carry information).
- The hero is a two-column grid: thesis/copy/actions on the left, a real featured figure
  on an ivory plate on the right. Under 60rem it becomes one column with the plate after
  the copy.
- Below the hero, the page is a sequence of numbered bands: read, check, ask, language,
  catalogue. Each band has a left-hand statement and a right-hand real artifact
  (a lesson preview, a live check, the tutor loop steps, language rows, class shelf).
  The bands are not interchangeable cards; the content determines the layout.
- The live sample check on the home page is actual content from the Light chapter and is
  usable before a student opens a lesson. It is not a screenshot or mock.

### Catalogue

- Classes are stacked, each with a number, title and lesson rows.
- Lesson rows are not cards. Each row has a title, class/chapter metadata, language
  links and a short description. Rows are separated by hairlines.
- Class 12 is shown only as a real "no chapters yet" state if present in the catalogue;
  the current data covers Classes 9–11 and the page says so.

### Lesson

- Desktop grid: `minmax(11rem, 15rem)` sticky outline column plus a `50rem` article
  column, centred. Softens to a narrower outline at 70rem; below 60rem the outline is
  replaced by a disclosure above the article.
- The lesson header is the chapter identity: class/kicker, title, language tabs,
  translation status, source line, controls and real counts. It does not carry a hero
  image or an invented chapter summary.
- The article is a sequence of authored blocks. Section headings use the localized
  section title, a small number and a hairline. Sections with no blocks are not shown.
- The glossary is a section after the blocks; sources and the report form follow it,
  before the site footer.
- The voice launcher is fixed to the bottom-right on desktop and bottom-right with a
  reduced footprint on mobile. It must not obscure the reading column; the layout
  reserves right-side space at wide widths and the launcher is raised above the mobile
  viewport's lower edge.
- Sticky elements: the outline (desktop), the mobile read-aloud/progress affordances, and
  the bottom voice launcher. No sticky bottom cookie bar or promotional ribbon.

### App shell

The account app is implemented separately under `frontend/app/` with its own `app.css`
and `app.js`. It must reuse the same tokens, type, 44px target sizes, focus treatment and
honest-state language. Its navigation is a quiet side rail on desktop and a horizontal
tab set on narrow screens. It is not allowed to introduce a different visual language;
the public site and the app should feel like two rooms in the same building.

The exact screen coverage and gaps for this branch are listed in
`docs/frontend/concepts/bench/README.md` and the QA report.

---

## 6. Components

### Site chrome

- **Header:** brand mark (a ruled square with a signal bar) plus wordmark; primary nav
  links; single primary "Open app" action. The nav collapses into a disclosure on mobile
  with a 44px toggle. Active page indicated with `aria-current` plus a rule.
- **Skip link:** first focusable element, visible on focus, all caps/label, 44px height.
- **Footer:** brand statement, four small navigation columns, meta line with source and
  AI caveat, no newsletter or social boilerplate.
- **No cookie banner, no marketing toast, no chat bubble separate from the lesson voice
  dock.**

### Controls

- **Primary button:** signal fill, ink text, 1px signal border, 44px minimum, 2px radius.
- **Secondary button:** transparent fill, 1px `--rule-strong`, text; hover adds a 1px
  brighter rule, no lift.
- **Text link:** beam underline with a colour transition. Underlines remain visible on
  hover; links are never restyled as borderless cards.
- **Audio icon button:** speaker glyph, 44px target, pressed state fills with signal.
  Title/aria-label comes from the localized chrome strings.
- **Disabled controls:** reduced opacity, `cursor: not-allowed`, no transform. A disabled
  control must have an explanatory adjacent state (for example the mic button is disabled
  when voice is off, and the panel says why).

### Content blocks

- **Text:** paragraphs, no card, 68ch measure. `block-top` carries the audio control only
  when the narrated artifact exists.
- **Diagram:** requiring an ivory plate (`--plate`) inside a scroll container when the
  authored figure is wider than the column. The SVG is inlined, validated and given
  `role="img"` with a localized caption as its accessible name. The caption below is
  text, not baked into the SVG. Scrollable figures are keyboard-scrollable with a focus
  ring. The authored SVG is never recoloured or cropped.
- **Check:** a surface panel with a numbered readout, the question, radio options or a
  numeric input, one primary "Check" action, a live feedback region, and a native
  `<details>` explanation that is hidden until the student commits an answer and then
  remains openable. No score, no timer, no streak. "Retry" is simply submitting again
  after changing the answer; the explanation never reveals the answer beforehand. The
  form reports the correct/incorrect result in text and in the feedback region.
- **Worked example:** problem statement at reading scale; a native `<details>` with a
  summary that says "Show the steps" (localized); the answer appears inside the details
  after the steps. No hint is disguised as a spoiler.
- **Reveal:** a native `<details>` with a title as the summary. No custom JS-only
  accordion and no animated height.
- **Simulation:** a paper-like canvas on an ivory plate, labelled controls with range and
  current value, a plain-text readout of the derived quantities, and a description of
  what the control changes. Animated simulations include a labeled pause control and
  respect reduced-motion. The default state is an actual computed state from the spec,
  not a placeholder. `canvas` has an accessible name that includes the current state;
  the values are also in the readout.
- **Audio:** the lesson-level "Listen to lesson" control appears only if at least one
  narration artifact exists. Per-block speaker buttons appear only for blocks with an
  available artifact. Elements are `preload="none"`, one audio element per block, and
  the playlist plays available files in reading order. A missing/unplayable file shows
  an inline error, not a silent no-op. Absence of narration is stated in the lesson
  header ("audio not published for this lesson yet"), never hidden.
- **Sources and provenance:** source not listed at the top as an afterthought? Each
  lesson shows the source line and the "Sources" block with the source title, pages and
  the generated date; the report form is a native `<details>` that POSTs to `/v1/reports`
  with no PII. The report form states what is sent.
- **Glossary:** definition list with terms and definitions, not chips or tooltips.
- **Language switch:** three tabs/links with autonyms and `hreflang`; the active tab has
  `aria-current` and a filled signal state. Translation status is a small badge with a
  text label; the source-language page says "Source language" rather than a translatable
  status. Every tab links to the preserved localized page.

### Voice dock

- A fixed "Ask a doubt" launcher opens a panel with: title, status readout, conversation
  log (`role="log"`, polite live region), empty state, press-and-hold microphone control,
  and a native `<details>` typed fallback. It also has a close action and an explicit
  notice that the tutor is an AI.
- The launcher exposes `aria-expanded` and `aria-controls`.
- **Consent gate:** the first voice attempt presents a native `<dialog>` with: what voice
  sends, retention (7 days for the transcript, no raw audio retained by Zivon), the
  guardian/consent confirmation, Continue and Not now. Focus is trapped by the native
  modal; Escape selects "Not now". The checkbox is required; failure to save consent
  keeps voice off and explains why. Declining is local, remembered on the device, and
  switches to typed use where the service allows it.
- **Press and hold:** pointer and keyboard (Space/Enter) both work. Press begins capture
  only after microphone permission; release sends `audio.end`; permission denial opens
  the typed fallback and explains the state. Moving out/releasing cleans up the stream
  and processor. The microphone is never opened before consent.
- **Typed fallback:** the same socket's `typed.doubt` path, available whenever the
  session is ready, including after STT failure or voice decline. The button is disabled
  with an explanation when the service is unavailable; no fake local answer.
- **Transcript:** never saved to browser storage. The UI says the conversation stays on
  the screen while in use; it is cleared on reload. No student text is rendered as HTML.
- **Barge-in:** pressing while thinking/speaking sends `interrupt`, stops local playback,
  and begins a new capture when the server says it is listening. UI state always matches
  the socket's reported state; a closing socket is a visible error, not an endless
  "listening".
- **Connection:** reconnect with the same session token and resume flag, with a bounded
  retry; after the limit, show the lost-connection state. Credit/typed-only/voice-off
  flags from the server override the local enabled state.
- **No audio retention in the browser:** TTS frames are schedule-played and discarded;
  `playback.segments` is cleared on interrupt/close. The device pseudonym and consent
  choice are the only voice-related localStorage entries (`zivon.deviceId`,
  `zivon.voiceConsent`).

### Account app components

The app shares the button, input, panel, label and table styles with the public site. It
must not introduce marketing sections. Its screens are functional surfaces:
auth forms, a dashboard of real counts, practice/test/speaking/progress/SWOT/settings
screens, with sign-in gates and honest empty/unavailable states. See the concept README
for what is wired in this branch.

---

## 7. Motion and feedback

- **No entrance animations, scroll-triggered reveals, parallax, autoplaying video or
  decorative loops.** The content is available immediately. The page works with CSS
  transitions disabled.
- **Functional motion only:** hover/focus transitions ~120–160ms; the reading-progress
  rule; the voice status; the simulation's own play/pause. The simulation animation is
  the student's choice: reduced-motion users see the static first frame and can still
  inspect the readout and use the controls.
- **Native details** handle the reveal/explanation motion. We do not animate height or
  invent a JS accordion.
- **Reduced motion:** `prefers-reduced-motion: reduce` disables smooth scrolling, sets
  animation/transition durations to near-zero, and disables button/launcher translate
  transforms. Animated simulations start paused.
- **Feedback is adjacent and text-based:** check result appears next to the submit
  button and inside the form; audio errors appear next to the audio control; voice errors
  appear in the voice status and, when relevant, the typed area; offline/connection
  states appear in the panel readout. No toast that disappears before it can be read.
- **No color-only feedback.** Icons and copy accompany state changes.
- **No automatic focus jumps** except the accessible fallback when permission/microphone
  fails (the typed input is opened and focused) and the native dialog's first field.
  The voice panel focus is managed deliberately, not by scrolling to a moving target.

---

## 8. State coverage

### Checks

| State | Treatment |
|---|---|
| unanswered | explanation `<details>` hidden; no correct/incorrect mark; no answer reveal |
| selected | visible radio/input selection; submit enabled |
| invalid numeric input | localized "enter a number like 5" message in the live region |
| correct | text "Correct", success mark, explanation details available; form retains the answer |
| incorrect | text "Not yet", explanation details available; student can change and resubmit |
| retry | allowed without limit; no score or lock; answer is not shown before commit |
| no JS | check form is visible; a `<noscript>` note says checking needs JavaScript; no fake result |

### Audio

| State | Treatment |
|---|---|
| not published | lesson header says so; no global Listen button |
| available | Listen and per-block speaker controls; `preload=none` |
| playing | `aria-pressed` and the pause label; only one narration at a time |
| error | inline localized message next to the control; button resets |
| offline | `navigator.onLine` and audio error both lead to a visible offline/error note |

### Voice

| State | Treatment |
|---|---|
| consent needed | modal notice; status says "Consent needed" |
| declined | voice controls disabled; typed fallback is opened/available where the session allows |
| connecting / reconnecting | status readout; controls disabled until `session.ready` |
| ready / idle | "Ready" with a data-conditional indicator |
| listening | "Listening", mic held; release ends capture |
| thinking | interrupt-capable; status "Thinking" |
| speaking / speaking text | interrupt-capable; local TTS playback; respect `tts.text` |
| typed only / voice off / credit exhausted | honest server-driven copy; typed path remains primary; mic disabled |
| permission denied / no microphone | status after the browser rejects/fails; typed fallback opened; no looping prompt |
| service unavailable / no backend | panel shows service error; app/typed submit stay disabled; no fabricated answer |
| connection lost | after bounded reconnects; no fake ready state |
| highlighted block | the voice tool can outline the current block; cleared on the next highlight |

### App

The app applies the same rules: explicit loading, empty, error and unavailable states;
sign-in gates; no fake values; local preferences labelled local; backend 503/409/quota
state passed through to the student. The concept README lists the screens wired and the
gaps in this branch.

---

## 9. Accessibility and inclusive behaviour

Target: **WCAG 2.2 AA**. This is a design claim to be validated by the review steps below,
not a claim that an automated scan proves conformance.

Implemented behaviours:
- **Semantics:** one `h1` per page; headings in order; landmarks for header, main,
  footer and lesson navigation; `<main id="main">` as the skip-link target.
- **Focus:** a visible 2px white outline with 3px offset on every focusable element.
  Native controls and `<details>` supply their own keyboard behaviour. The voice panel is
  not a modal with a synthetic trap; the consent dialog is a native modal with built-in
  focus containment and Escape handling.
- **Targets:** primary/secondary buttons, nav items, language tabs, audio buttons and
  check controls are at least 44px tall (the fixed header and mobile container styles
  enforce `min-height: 2.75rem`). Compact inline links are not used as the only control
  for a primary action.
- **Labels:** icon-only buttons have localized `aria-label`; the microphone hold control
  has a visible "Hold to speak"/"Release to send" text label and a keyboard handler;
  radio groups use a fieldset/legend; the numeric input has a label; audio buttons expose
  `aria-pressed`.
- **Canvas:** each simulation canvas has `role="img"` and an `aria-label` that includes
  the current computed state; the readout is also real text and is updated when controls
  change. This is not a substitute for a full non-visual description, but it means the
  canvas is not an unlabeled image.
- **Audio:** no autoplay; narrated content has controls with labels. The narration files
  are pre-generated and never start without a click.
- **Motion:** reduced motion stops the UCM animation and shortens transitions; no
  animation carries meaning.
- **Language:** `<html lang>` follows the page locale; the voice transcript applies the
  detected reply language to assistant text; the English/Hindi/Hinglish labels are
  autonyms with `hreflang`. Hindi typography removes tracking and increases body/display
  line-height.
- **Reflow:** at 390×844 and at 320px the page is single-column, no horizontal page
  scroll. Diagrams wider than the viewport are inside a keyboard-scrollable plate
  container; the page itself does not overflow. (QA measured body widths; see the QA
  report.)
- **Contrast:** the token pairs in §3 meet or exceed 4.5:1 for normal text and 3:1 for
  large text. Focus is white on graphite. Color is not the sole carrier.
- **Error identification:** form errors and service states are text, not just color; the
  check's feedback is a `role="status"` live region.
- **No content hidden behind hover-only interactions.** No custom drag, no right-click
  menus, no unlabeled icon-only nav.

Automated/manual evidence in this branch:
- `axe-core` (WCAG 2.0/2.1/2.2 A+AA tags) on home, catalogue, two lesson locales, a lesson
  with simulations and privacy: **0 violations**.
- Key-free parity test: `python3 -m unittest testing.frontend.test_concept_b_site` —
  9 tests, 0 failures (all locales/blocks, 582 audio references, no third-party requests,
  no inline scripts/styles).
- Browser QA at 1440×900 and 390×844: see
  `docs/frontend/concepts/bench/qa-report.md`. Automated scans do not replace a manual
  screen-reader/zoom review; that remains a follow-up before launch.

Minimum to check on any new component:
1. 320px reflow and 390px mobile.
2. Keyboard order, focus visibility and Escape/close behaviours.
3. `aria-label`/clean accessible name; no empty buttons.
4. Target size and disabled/loading states.
5. Contrast on each background plane.
6. Reduced motion and no autoplay.

---

## 10. Content rendering rules

- **Content is read-only input.** The renderer reads `catalogue.json`, the localized
  manifests and `i18n/<locale>.json`; it never edits or regenerates content. Missing
  content is an error/absent UI, not a filler sentence.
- **Block order and identity:** the manifest's block ids/order are authoritative; the
  localized i18n bundle supplies the text for those ids. The builder validates that every
  lesson has its blocks, the three locales, and valid audio paths before writing a page.
- **Sections:** localized section titles and their block groups are rendered. The i18n
  section metadata also carries section-level source/translation prose; the old
  published renderer did not publish the orphan paragraphs either. The lead confirmed
  (2026-12-16) that the block specs are the authoritative published lesson: all 437
  block specs per locale (plus audio references) are rendered, and that source prose is
  not a second copy of the lesson. Rendering it would be a new product/content decision,
  not parity work.
- **No silent fallback:** if a locale is not available, the language tab is not offered
  and the page is not silently served in English. Every published lesson in this branch
  has all three locales (verified by the test).
- **Checks:** the question, options/input, answer and explanation are rendered from the
  spec. The correct answer is revealed by the client only when the student submits;
  the explanation is in a closed `<details>` until then. No answer is presented
  visibly before commit; the answer index/value needed for client-side checking is
  carried in a data attribute, because the product deliberately does not round-trip
  checks to the server.
- **Diagrams:** inline SVG from the preserved content; run through the SVG validator that
  rejects scripts/styles/foreignObject/images/event handlers/external URLs; the caption is
  shown as text and used as the accessible name.
- **Simulations:** all ten specified simulations are present in each locale; the
  control ranges/defaults and the computed readouts follow the block specs. When the spec
  omits a value, the chosen fixed window/constant is called out in the concept README
  (for example the straight-line graph windows and the gravitational constant).
- **Audio:** only available artifacts are offered; the UI states when a lesson has no
  narration; audio paths are relative to the frontend root and content-hash addressed.
- **Sources/provenance:** the source line and source block show the chapter's source and
  page range; the generated date is shown; reporting is a real form posting to
  `/v1/reports` without PII. The generated date is content provenance, not a fake
  "updated today" badge.
- **No fabricated signals:** no user counts, ratings, testimonials, completion
  percentages, streaks, "trusted by", or benchmark claims. The only numbers are content
  counts from the files (chapters, checks, examples, diagrams) and real user data in the
  app.

---

## 11. Implementation notes

### File map

- `scripts/frontend/content_model.py` — loads and validates the preserved content,
  computes counts, validates audio references.
- `scripts/frontend/ui_strings.py` — concept-authored shell/chrome copy in `en`, `hi`,
  `hi-Latn`. The student lesson blocks themselves come from the preserved i18n files.
- `scripts/frontend/shell.py` — head/meta/CSP, site header/footer, icons, audio button,
  check form, SVG validation, sources/report block, voice markup.
- `scripts/frontend/pages.py` — home, catalogue, how-it-works, about, accessibility,
  privacy, 404 and the localized lesson page.
- `scripts/frontend/build.py` — deterministic static build. `--content` and `--out`
  select the source/output roots; `--site-origin` optionally adds canonical and sitemap
  origins. It writes 37 HTML pages currently (30 localized lessons, 7 other pages) plus
  `robots.txt`.
- `frontend/assets/site.css` — design tokens, layers and components. No framework.
- `frontend/assets/site.js` — progressive enhancement for the nav, offline surface,
  client-side checks and the report POST.
- `frontend/assets/lesson.js` — audio playlist, reading progress, scrollspy and the ten
  simulations. No old simulated JS is reused.
- `frontend/assets/voice.js` — consent, guest session, `/voice/ws` client, PCM capture
  and playback, typed fallback, reconnection and context snapshots.
- `frontend/app/` + `frontend/assets/app.js` + `app.css` — the account app shell.
- `frontend/assets/fonts/` — self-hosted OFL faces + licences.

### Build and preview

```bash
python3 scripts/frontend/build.py
python3 -m unittest testing.frontend.test_concept_b_site
cd frontend && python3 -m http.server 8080
```

Use a static server; the public site is fully static. API features (voice, reports, app)
need the same-origin backend and the deployment route changes listed in the concept
README. In a pure static preview, those services show their honest unavailable states.

### Security and privacy

- CSP: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:;
  font-src 'self'; media-src 'self'; connect-src 'self'` on pages that need the API/WS,
  `connect-src 'none'` on static-only pages; `base-uri 'none'; form-action 'self';
  object-src 'none'`. No inline scripts or inline styles are emitted.
- No analytics, no remote fonts, no CDN, no third-party requests. No analytics vendor
  was added.
- The voice client stores only `zivon.deviceId` and `zivon.voiceConsent` locally. It does
  not store transcripts or audio. The consent gate must be reviewed by counsel before
  shipping the exact legal text; the current copy is a design draft.
- The context snapshot contains the current lesson/block, visible blocks and simulation
  values, capped under the WS contract's 4KB limit; it is sent only from a ready session.
- The app uses same-origin cookies and in-memory CSRF; no tokens are placed in URLs or
  localStorage.

### Performance budget evidence

Measured on the current snapshot (`gzip -6` for text, WOFF2 for fonts):

| Asset | Raw | gzip |
|---|---:|---:|
| `site.css` | 57.9 KB | 9.7 KB |
| `site.js` + `lesson.js` + `voice.js` | 87.1 KB | 20.9 KB |
| IBM Plex Sans + Mono (Latin) | 71.4 KB | — |
| Noto Sans Devanagari (Hindi only) | 123.3 KB | — |
| Light lesson HTML (the largest sample) | 109.6 KB | 17.5 KB |

CSS and JS are inside the repository's soft budgets (CSS ≤50 KB gzip, first-party
JS ≤150 KB gzip). The Devanagari variable face is above the earlier "≤100 KB total font"
guideline on Hindi pages; it is a real cost of on-device Devanagari shaping, not a hidden
web-font CDN. The hard budget is the weak-Android interaction/long-task target; no
long-running task is started on page load, and the simulations compute only on input.
The final performance measurement should be repeated on the target device before launch.

### Deployment changes required if this concept is chosen

These are not made in the concept branch; the static site stands alone, but the live
service needs them:
1. `scripts/publish-frontend.sh` currently mirrors `courses/`, `courses.js` and generated
   locale hubs. It must instead run `python3 scripts/frontend/build.py` against the
   content tree (or invoke it in the factory's publish stage) and mirror the generated
   pages + assets; `courses.js` is no longer emitted.
2. `Dockerfile.frontend` still bakes the removed hand-maintained shell paths and
   `docker/nginx.conf` still proxies `/app`, `/login`, `/signup`, etc. to the backend and
   rewrites `/courses` to the removed catalogue. Update the COPY list to the new
   `frontend/` tree (or mount it), and update the page locations: `/courses` → the
   generated catalogue; `/app`, `/login`, `/verify-email`, `/reset-password` → static
   files if the app routes remain client-side; keep `/v1` and `/voice` proxied with the
   same WS upgrade headers.
3. The frontend-image CI smoke test asserts removed strings and removed assets
   (`/method/`, `/class-9-physics/`, `assets/product.css`, `assets/zivon.css`, …). It
   must be rewritten for the new pages; the old assertions will fail until that is done.
4. Update the CSP in the serving config (if one is applied at the edge) to match the
   emitted meta CSP and the app's API/WS needs; the static build emits its own CSP.
5. If narration is served through nginx, ensure cache headers for content-hashed `.opus`
   files and range requests; audio is currently identical to the preserved files.
6. The voice client assumes the WS contract's server→client PCM16 48 kHz; if the
   deployment changes the TTS sample rate, update `TTS_SAMPLE_RATE` in `voice.js` or
   inject it from the build. It also assumes the server's current consent/notice
   versions (`CONSENT_VERSION = "v1"`, notice omitted so the server default is used); if
   those are overridden, align the client.
7. The app's static shell and `app.css`/`app.js` need to be copied by the image or served
   from the volume; the old `/app` SSR proxy must be removed. Auth email links
   (`/verify-email`, `/reset-password`) and OAuth failure redirects (`/login`) need
   client routes as described in the app notes.

The concept does not change `factory/`, content, backend routes or the data model. The
content pipeline's generated lesson output is no longer HTML; the new builder turns the
existing manifests/i18n into pages, so the factory's content stages remain the source of
truth.

---

## 12. Library basis and intentional departures

The Bench concept was developed against the external frontend agent library
(`/tmp/frontend-agent-library`) as a method reference, not as a visual template. The
principles that shaped it:

- **`skills/frontend-design/SKILL.md`** — commit to one distinctive direction; let real
  content carry the page; avoid the default AI look (purple gradients, glass cards,
  centered hero + three feature cards, generic icons); make the design specific to the
  product.
- **`skills/taste/SKILL.md`** — hierarchy, restraint, typographic scale, state
  completeness, honest data, accessibility, and the "does this earn its place?" test.
  The Bench palette, the mono readouts and the no-shadow rule follow this discipline.
- **`skills/be-ambitious/SKILL.md`** — Range/Depth: a single concept is executed through
  the whole product, not just a hero; the ten simulations, 30 localized pages, voice
  dock and app are the proof.
- **`visual-styles/interface-styles.md`** — use of flat planes, hairlines and a
  typographic voice instead of default elevation; the "lab instrument" position.
- **`frontend-engineering/technology-selection.md`** — static-first, no framework, a
  small amount of progressive JS only where the product needs it, no remote font/CDN.
- **`frontend-engineering/css-architecture.md`** — tokens and layers; components follow
  the token set rather than scattering hex values.
- **`frontend-engineering/performance.md`** — soft JS/CSS budgets, no autoplay/blocking
  work, self-hosted fonts, images/SVGs kept light or on-demand.
- **`typography/typeface-selection.md`** — choose a small family pair with a clear role
  split; avoid loading one display face per heading; use a real Devanagari face for
  Hindi instead of fallback-driven rendering.
- **`accessibility/wcag-fundamentals.md`** — focus visibility, semantic structure,
  target size, contrast, reduced motion, live regions, language and no color-only
  signals.
- **`ui-ux/ux-fundamentals.md`, `ui-ux/ui-fundamentals.md`** — state-first design,
  real controls, clarity over decoration, predictable interaction.
- **`evaluation/ai-design-failures.md`** — avoid fake social proof, invented metrics,
  generic "AI-generated" composition, over-rounding, gradient glow, and chat-bubble
  gimmicks.
- **`evaluation/website-visual-qa.md`** — inspect real pages at desktop and mobile,
  verify stories/flows, run accessibility and reflow checks, and record evidence.
- **`inspiration/use-case-index.md`, `patterns.md`** — pattern vocabulary for editorial
  calm, readouts and instrument-like surfaces; used to avoid inventing a generic SaaS
  layout.

Intentional departures:
- The library's guidance against decorative captions is waived for **educational
  figures and data readouts**: a figure caption and a source line are required for
  comprehension and provenance. Captions are content, not decoration.
- The library's "one section per screen" preference is not applied to the **lesson**:
  the lesson is a single continuous study document with a sticky outline, because the
  product is a chapter reading surface and the content is the point.
- The library's "no sidebars" preference is not absolute: the desktop outline is a
  navigation aid for a long lesson, and it is replaced by a disclosure on mobile rather
  than squeezed.
- The soft font-total target is exceeded on Hindi pages by the Devanagari shaper. We
  chose consistent on-device Hindi rendering over dropping the face; the measured cost
  is recorded above, and further subsetting is a possible follow-up.

---

## 13. Review checklist for future changes

Before a Bench frontend change ships:
1. Build with `python3 scripts/frontend/build.py` and run
   `python3 -m unittest testing.frontend.test_concept_b_site`.
2. Inspect 1440×900 and 390×844; check 320px reflow and no horizontal page scroll.
3. Keyboard-only pass: skip link, nav, language tabs, check form, details, audio, voice
   launcher/consent/mic, typed fallback, report form. Focus visible at every stop.
4. Run axe on home, catalogue, an EN lesson, a HI lesson, and a simulation page; zero
   violations is the bar, with manual checks for what automation cannot see.
5. Verify no third-party requests, no inline script/style, and no console errors.
6. Check the content-parity test and audio-background: all rendered blocks in all three
   locales; no missing audio references; no silent fallback.
7. Check every new state has a word label and a clear recovery; no orphaned loading
   spinners.
8. Update tokens/this doctrine if a new colour, type role, component or state is added.
9. Do not add admin UI, fake data, analytics, or remote assets without a recorded
   product/security decision.
