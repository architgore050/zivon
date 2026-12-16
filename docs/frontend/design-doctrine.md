# Zivon frontend design doctrine — Concept B: Edition

**Status:** clean-room concept for founder review, 2026-12-16.
**Scope:** public site, catalogue, localized lessons, shared lesson components, the voice
dock, and the account app shell in this branch.
**Not in scope:** regenerating lesson content, changing `factory/`, changing the backend
or data model, or replacing the voice WebSocket contract.

This is a new doctrine for the Edition concept. It is not a revision or reskin of the
removed Field Notes doctrine, and it does not load Bench's styles or assets.

---

## 1. Thesis

**Every chapter is an edition.**

A chapter on Zivon should arrive like an issue of a well-made magazine: a coloured cover
with the chapter's name on it, a clear reading order, real features inside, and a
consistent visual language across every issue. The reader is a person with a study
session, not an operator of a dashboard and not a user in a growth funnel.

The page should feel **bright, direct and composed**. White paper, ink-black type, a
strong colour that belongs to the class, and a highlighter-yellow and black rhythm.
Physics is the cover story. The diagrams, checks, examples and simulations are the
features; the chrome is the masthead, folio and section furniture.

The product promises remain the same as the preserved content:
- a complete reading sequence for each chapter, with checks that explain answers;
- real diagrams, worked examples, simulations and pre-generated narration;
- English, Hindi and Hinglish pages with no silent fallback;
- a voice tutor anchored to the part of the page being read;
- a static-first site that works without a third-party font, CDN or analytics host.

Edition serves those promises by making each chapter a tangible object with a colour
identity and a cover, then getting out of the way of the reading.

---

## 2. Direction and boundaries

### What Edition is

- **White paper, ink and class colour.** The page is white; text is near-black; the
  class owns a saturated cover colour. One highlighter yellow (#ffd000) is the recurring
  print accent. There is no dark chrome on the public pages.
- **A real cover for every lesson.** The lesson begins with a full-bleed colour field
  containing the chapter, class, language tabs, source and real counts. On classes 9,
  10 and 11 the cover is orange, cobalt or emerald; text is black or white according to
  measured contrast.
- **Editorial type.** Archivo variable (weight and width axes) does display, body and
  labels. Headlines are heavy, tight and sometimes stretched; labels are bold uppercase;
  there is no separate monospace face. The only monospace is the optional authored SVG
  text that needs its original label metrics.
- **Magazine rhythm.** On the home page, a cobalt cover spread leads into a white
  reading spread, a cool-grey check spread, a highlighter-yellow ask spread, a white
  language index and a black class shelf. On lessons, a coloured cover leads into a
  centred reading column with oversized section numbers.
- **Flat and sharp.** Rectangle corners are square. There are no soft shadows, glass
  panels, blurred backgrounds, gradient buttons or floating card stacks. The only
  offset shadow is the deliberate hard yellow edge on the hero cover plate.
- **Colour as wayfinding.** Class colour marks the cover, catalogue section, language
  wayfinding and voice launcher. It is not a rank, grade or progress score.
- **The real content is the cover story.** The home cover figure is an actual refraction
  diagram from the Light chapter; the sample check is a real check. The cover has a real
  chapter title and real counts, not invented issue numbers, dates, authors or quotes.

### What Edition is not

- Not a dark-mode product. It is not the Bench instrument direction.
- Not the old Field Notes direction: no cream ruled paper, no hand-drawn lesson world,
  no Field Notes logo/kicker, no injected shell, no old fonts or assets.
- Not a fake magazine. No fabricated masthead, publication name, issue date, byline,
  cover line, endorsement or reader letter. "Edition" is a way of presenting a real
  chapter, not a claim that a real magazine exists.
- Not a generic SaaS landing page: no centred hero plus three feature cards, no gradient
  orbs, no glassmorphism, no stock photography, no UI-screenshot hero.
- Not a card grid. Catalogue rows, lesson sections and home bands are editorial sequences
  with hairlines and colour blocks, not interchangeable rounded tiles.
- Not a gamified learning app: no streaks, leaderboards, scores, "mastery %", fake
  social proof or invented testimonials.
- Not a reskin of Bench. The two concepts share the content model and some underlying
  accessible primitives because the product behaviour is the same, but Edition's page
  composition, palette, type system, home cover, lesson cover, catalogue treatment,
  controls and app skin are its own. No Bench stylesheet is loaded.

---

## 3. Colour and contrast

Tokens live at the top of `frontend/assets/site.css` in the `tokens` layer, with the
Edition overrides in the same file. No colour is used as the only carrier of meaning.

| Token | Value | Purpose |
|---|---|---|
| `--bg` / `--paper` | `#ffffff` | paper and default page |
| `--bg-2` | `#f1f4f8` | cool grey check spread / app panels |
| `--surface` | `#ffffff` | panels and inputs on paper |
| `--surface-2` | `#f2f4f8` | quiet control fills |
| `--rule` | `#d7dbe3` | hairline rules |
| `--rule-strong` | `#111111` | ink borders and masthead rules |
| `--text` | `#111111` | body and display ink |
| `--muted` | `#565b66` | secondary copy |
| `--faint` | `#666b76` | tertiary metadata (still above 4.5:1 on white) |
| `--accent-2` | `#ffd000` | highlighter yellow; home ask spread, cover details, app banner |
| `--accent-2-ink` | `#111111` | ink on highlighter |
| `--beam` | `#1f3cff` | links on paper |
| `--ok` | `#087443` | correct / healthy |
| `--err` | `#b42318` | error / wrong |
| `--warn` | `#8a5a00` | text warning on paper |
| `--focus` | `#111111` | focus ring on paper |
| `--plate` | `#ffffff` | diagram and simulation plate |

### Class accents

| Class | `--accent` | `--accent-ink` (on cover) | `--accent-text` (on paper) |
|---|---|---|---|
| 9 | `#ff5a1a` orange | `#111111` ink | `#c2410c` dark orange |
| 10 | `#1f3cff` cobalt | `#ffffff` paper | `#1f3cff` cobalt |
| 11 | `#007c4f` emerald | `#ffffff` paper | `#007c4f` emerald |
| 12 (no published content yet) | `#ffd000` yellow | `#111111` ink | `#7a5b00` dark gold |

`--accent-text` exists because bright orange/yellow fail normal-text contrast on white
while still being the correct cover colour. Text on paper uses the darker token; the
cover/block uses the bright `--accent`. This is a systematic distinction, not a one-off
hack.

Measured contrast examples:

| Pair | Ratio |
|---|---:|
| ink `#111111` on paper `#ffffff` | 18.88:1 |
| muted `#565b66` on paper | 6.81:1 |
| faint `#666b76` on paper | 5.34:1 |
| dark orange `#c2410c` on paper | 5.18:1 |
| cobalt `#1f3cff` on paper | 6.67:1 |
| emerald `#007c4f` on paper | 5.26:1 |
| white on cobalt | 6.67:1 |
| white on emerald | 5.26:1 |
| ink on orange | 6.05:1 |
| ink on highlighter yellow | 12.84:1 |
| highlighter yellow on cobalt | 4.53:1 |
| white on black `#0b0b0c` | 19.67:1 |
| highlighter yellow on black | 13.37:1 |
| ink on cool grey `#f1f4f8` | 17.12:1 |

Rules:
- Body copy is always ink on paper or white on the class cover as measured. Muted/faint
  are reserved for secondary metadata; they still meet AA.
- Correct/incorrect, selected/unselected and active/inactive states always carry a word
  and/or a distinct shape in addition to colour. A radio ring plus a yellow selected row
  is not the only cue.
- Class colour is never used for a score, warning or ranking. Warnings use `--warn`/
  `--err`, correct uses `--ok`.
- The yellow highlighter is used as a full-bleed home spread, a cover bottom rule and key
  emphasis. It is not the page background.
- No gradients, glass, neon glow or pure-black page. The black band/footer are solid
  `#0b0b0c` surfaces with white text.

---

## 4. Typography

### Families and files

| Role | Family | File | Axes/weight |
|---|---|---|---|
| Display, body, labels | Archivo | `assets/fonts/archivo-latin.woff2` | variable `wght` 100–900, `wdth` 62–125 |
| Hindi body and display | Noto Sans Devanagari | `assets/fonts/noto-sans-devanagari.woff2` | variable 100–900 |

Both are self-hosted and OFL-licensed; the licence texts are next to the files. There is
no IBM Plex, Courier, Caveat, Bricolage or other legacy face in the Edition assets.

The Latin subset is built from the characters rendered by the generated site and scripts
plus ASCII punctuation. The Devanagari subset is built from the Devanagari characters in
the generated page set and keeps its shaping features.

### Roles

- **Display:** Archivo at 800–900 weight, `font-stretch` 110–115% for the cover and home
  hero, tight Latin tracking, balanced wrapping. The home hero on desktop can reach
  ~8.2rem; the lesson cover ~5.8rem; the catalogue head is one very large word
  ("Editions").
- **Section titles:** Archivo 800; oversized section numbers use the dark
  `--accent-text` on paper. The objectives/glossary markers are smaller symbols, not
  giant numerals.
- **Body:** Archivo 400, 1.08rem on lesson reading blocks, 1.72 line-height (Latin), 1.95
  Hindi. Home/editorial leads are `--step-1`.
- **Labels:** Archivo 700, uppercase, tracked. There is no monospace UI voice.
- **App:** Archivo throughout; app panels and view titles use the same heavy display
  hierarchy, 800/900 weights.
- **Diagram text:** the authored SVG text uses the system monospace stack to preserve
  the original label metrics in the preserved figures. Canvas charts use Archivo (set
  in the Edition `lesson.js` palette), not IBM Plex Mono.

The type scale is a fluid clamp set (`--step--1` to `--step-5`) in `site.css`. The
largest steps are reserved for the home/lesson covers and section titles; body content
does not exceed an editorial reading measure.

### Devanagari rules

- No tracking on Hindi pages: the CSS resets letter-spacing for `html[lang="hi"] *`.
  Joining marks and conjuncts must shape without detached matras.
- Hindi display headings use line-height 1.25 and Hindi body line-height 1.85–1.95.
- Font-stretch is 100% for Devanagari (stretching is a Latin display device only).
- No synthetic italic or all-caps transformation is required of Devanagari. The page's
  `lang` attribute follows the locale; the source titles remain in their language.
- English/Hindi/Hinglish labels are autonyms; the locale tabs use `hreflang` and
  `aria-current`.

### Measure

- Lesson reading column: 46rem (`--max-read`), body blocks capped at 68ch. The cover is
  full-bleed but its content aligns to the same 46rem column.
- Home standfirsts are capped at ~44ch; preview cards are readouts, not long prose.
- `text-wrap: balance` for headings and `pretty` for paragraphs are progressive
  enhancements only.

---

## 5. Layout and composition

### Tokens

- Page maximum: `1360px`, gutter `1rem`–`3.5rem`; mobile single column.
- Lesson reading column: 46rem; no sidebar.
- Header: 4.5rem; sheet is white with a 0.4rem class-colour top rule and a 2px black
  bottom rule.
- Global spacing: 0.25rem–6rem; corners square (`--radius: 0`).
- Breakpoints: 60rem (cover/hero stacks) and 34rem (phone-size cover/launch controls).

### Home

- **Cover spread.** Full-bleed class-colour field (cobalt by default). A 12-column grid:
  eyebrow across the top, a very large headline across the full width, then the
  standfirst, actions and real counts on the left with a white "cover figure" panel on the
  right. The panel is a two-pixel black-framed white plate with a hard yellow offset
  edge. It contains the real diagram and caption, with a "Read this edition" link.
- **Reading spread.** White: "The chapter, in full." + the real lesson preview card, which
  is a white panel with a 2px black frame and a colour top rule. The preview card is a
  reading object, not a feature card.
- **Check spread.** Cool grey. The left column explains; the right is a real check.
- **Ask spread.** Highlighter-yellow full-bleed band with black type, oversized step
  numbers and a real explanation of the tutor loop.
- **Language index.** White, three editorial rows for English, Hindi and Hinglish with
  class-colour language labels and black rules.
- **Shelf.** Full-bleed black closing spread with the real class tiles in orange, cobalt
  and emerald, each a coloured block with a large numeral and chapter count. No images or
  fake covers.
- On narrow screens the cover collapses to a single column: eyebrow, huge headline,
  standfirst, full-width actions, counts, then the cover figure. The headline remains
  oversized but fits.

### Catalogue

- The catalogue page begins with a **yellow cover-like page head**: "Editions", the
  scope line, real facts and a note; the head is full-bleed and black text.
- Class jumps are bordered colour chips. Each class section has a full-width class-colour
  header, then lesson rows on white: large coloured block count at left, metadata,
  title, real counts, language links and a right-hand "Open lesson" link. Hairlines, not
  cards. The row is an index entry.
- The class colours are the same wayfinding colours as the covers. No class-colour
  section is used for a non-class page.

### Lesson

- **cover:** full-bleed class colour, with black or white ink per class. Back link,
  class/chapter kicker, huge chapter title, language tabs (active tab inverted), source
  badge, read-aloud status, source line and real counts. The cover ends in a highlighter
  yellow rule. The cover is the page's cover story object.
- **contents:** a white, 2px black-outlined "Contents" disclosure at the top of the
  reading column on every viewport. There is no desktop sidebar. The disclosure contains
  the localized section list and glossary link. The concept deliberately trades the
  always-visible outline for an editorial contents page at the head.
- **reading column:** 46rem, centred on white, with a 46rem alignment to the cover
  content. Sections use the localized section title, an oversized dark-accent section
  number and a 2px black rule. The objectives and glossary markers use a smaller symbol
  size so the arrow/plus does not become a display numeral.
- **foot:** sources and report form, then the site's black footer. The report form is a
  native disclosure; the class cover ends before the white reading area.
- Voice launcher: class-colour square with black/white ink, fixed at bottom-right.
  Desktop uses the text label; narrow screens use a compact 44×44 mic control. It does
  not replace any lesson action.
- Reading progress: a thin black bar at the top of the viewport.

### App

- The account app uses the same white paper, class cobalt accent, Archivo display type
  and black/white controls. Its page head is a large display title over a 3px black
  rule; panels are white with 2px black frames; the top banner is the highlighter yellow
  with black text; the compact footer is the black Edition footer.
- The app header is the site header, with an in-page horizontal nav and account label.
  It is not a second design system.
- The app is intentionally part of the same building. Exact screen coverage and gaps are
  in the concept README.

---

## 6. Components

### Header and footer

- **Header:** white, class-colour top stripe, 2px black bottom rule; black square brand
  mark with a highlighter corner, Archivo wordmark; heavy uppercase nav links with a
  2px underline on hover/current; a black "Open app" button. Mobile has a 44px menu
  toggle. No promotional strip, no cookie bar.
- **Footer:** solid black, class-colour top rule; white/soft-grey text; highlighter
  headings; four columns and the source/AI caveat line. The footer is not a newsletter
  form or a social row.

### Buttons and controls

- **Primary button:** black fill/ink border, white text; hover uses the class accent
  (or cobalt on non-class pages) with the appropriate ink. 44px minimum.
- **Check action:** black fill, white text; the decorative hover uses the class accent.
  This is the check's one primary action; it is not an outline button.
- **Ghost:** transparent with black border; invert on hover.
- **Audio:** a 44px circle with a black border and speaker glyph; pressed state is black
  with highlighter icon. On the class cover the button inherits the cover ink.
- **Links:** black underlined text in editorial copy; links on paper use cobalt with a
  visible underline; hover uses dark class accent. No text is colour-only.
- **Check options:** square rows; selected row is highlighter yellow with a black border;
  the radio is visible. Numeric answer input is black-bordered.
- **Forms:** labels in bold uppercase caption style; inputs white with black borders;
  error/status text uses words plus the error token. The app's auth tabs use a black
  underline.
- **Disabled states:** reduced opacity, no lift; adjacent copy explains why. Focus is a
  visible 2px outline (black on paper, white on black, dark ink/accent-ink on covers;
  see accessibility).

### Lesson blocks

- **Text:** 68ch measure, 1.08rem, no card.
- **Diagram:** white plate with a 2px black frame; authored SVG must pass the validator
  (no scripts/styles/foreignObject/images/event handlers/external URLs); caption is real
  text and the accessible name; unlimited figure works scroll inside its own focusable
  frame. No recolouring of the authored SVG.
- **Check:** white card, 2px black frame; question, fieldset/legend, options or numeric
  input, black Check action, a polite live region, and a native `<details>` "Why?" that
  is hidden until the student commits. The answer is not shown before commit; retry is
  unlimited; no score/streak. The correct answer is in the page's data for client-side
  checking, not in visible text before commit.
- **Worked example:** white with a 6px class-accent left rule and a very light class
  tint; problem at reading scale; native details for steps and answer.
- **Reveal:** white, 2px black framed native `<details>`; summary in bold.
- **Simulation:** white card, 2px black frame; labelled sliders (44px control height),
  class-accent slider colour, computed readout and "what this shows"; canvas plate is
  white with Archivo labels. UCM has a Play/Pause control; reduced motion starts paused.
  The canvas is named and the readout is text.
- **Audio:** lesson-level Listen appears only if the lesson has narration; per-block
  speaker buttons only where an artifact exists; `preload="none"`, one audio element per
  block, playlist order, inline error and honest "audio not published" status.
- **Sources/report:** source title/pages/generated date, report disclosure posting to
  `/v1/reports` with no PII. The source title remains its original title.
- **Glossary:** definition list with bold terms and muted definitions; native details
  not required.
- **Voice/consent:** the same behaviour contract as the product: consent dialog before
  microphone, hold-to-talk with pointer and keyboard, typed fallback, polite transcript,
  interrupt/barge-in, no transcript/audio in browser storage. Visual skin is Edition:
  white panel with 2px black frame, highlighter/black controls, class-colour launcher.

### App

- `.app-panel`, `.app-banner`, `.app-footer` and form controls are restyled Edition
  components, not a second system. The app's main content is left white with the same
  2px black panel language; the banner is highlighter yellow with black text; the app
  footer is black with a class-colour rule.
- The app's internal `--signal` maps to `--accent-text` (dark on paper) so statuses,
  active nav and panel accents stay legible; the bright class colours are reserved for
  the public covers and the brand top stripes.
- Local preferences are not the public lesson's behaviour. They are labelled as
  browser-local in the app.

---

## 7. Motion

- **No entrance animation, scroll-triggered reveal, parallax, marquee, autoplay video or
  decorative loop.** The cover is strong at rest. Reading works with motion off.
- **Functional motion only:** link/button/focus transitions around 120–160ms; the native
  details disclosure; the reading-progress bar; the simulation's own user-controlled
  animation. The UCM starts paused under reduced motion.
- **No hover-only meaning.** The language rows, class tiles and nav show hover feedback
  but the content is always visible.
- **Reduced motion:** disables smooth scrolling and button lift; no animation carries
  information. The shared CSS has a reduced-motion rule for all transitions.
- **No soft elevation.** Hard offset shadows are used only for the editorial cover plate
  (and the app toast), not for stacks of cards.
- **Feedback is adjacent text:** checks, audio errors, voice state and form status all
  show words near the action. No toast must be read before it disappears; the app's
  toast is supplementary and the actual error remains in the screen.

---

## 8. State coverage

### Checks

| State | Treatment |
|---|---|
| unanswered | "Why?" detail hidden; no answer or result; no selection cue beyond the empty radio/input |
| committed correct | text "✓ Correct." in the live region + success mark; "Why?" becomes available |
| committed wrong | text "Not yet" in the live region; "Why?" becomes available; student can change and retry |
| invalid numeric | localized "enter a number like 5" message; input stays editable |
| retry | unlimited; no score, no lock, no rank |
| no JS | check form is visible; `<noscript>` says checking needs JavaScript; no fake result |

### Audio

| State | Treatment |
|---|---|
| no narration | lesson header says so; no Listen button |
| available | Listen + per-block speaker buttons; only one narration plays at a time |
| playing | pressed button turns black/highlighter; label toggles to Pause; other files remain `preload=none` |
| error/offline | localized inline error next to the control; the button resets; no fake "Playing" |

### Voice

| State | Treatment |
|---|---|
| consent needed | native modal with the notice; status "Consent needed"; voice controls disabled |
| declined / typed only / credit exhausted | controls disabled for voice; typed fallback offered/maintained; copy explains |
| connecting / reconnecting | status; controls disabled until `session.ready` |
| ready/idle, listening, thinking, speaking, speaking_text | explicit status text; hold/release or interrupt semantics; transcript log is understated |
| mic permission denied / no mic | status after the browser fails; typed fallback opened; no loop |
| service unavailable | honest error; typed/action disabled where the socket is absent; no fabricated answer |
| connection lost | after bounded retries; no fake ready state |
| highlighted block | class-colour outline; clears on next highlight |

### App

The app follows the same production rules: explicit loading, empty, error and
unavailable states; sign-in gates; no fake data; local prefs labelled local; server
quota/limit/503/409 truth passed through. The concept README lists which screens are
wired and which are read-only or missing.

---

## 9. Accessibility and inclusive behaviour

Target: **WCAG 2.2 AA**; this is a design objective to be checked by the review steps,
not a claim that an automated scan proves conformance.

- **Structure:** one h1 per page; ordered headings; landmarks; a "Skip to content" link
  before the header; `<main id="main">` target. Covers are headers, not fake mastheads.
- **Focus:** visible 2px outline with 3px offset. On paper it is ink black; on the pitch
  black bands it is white; on the class cover it is the cover ink; the focus is on the
  focusable element and remains visible over the colour field. Native dialog and
  details supply their own focus behaviour.
- **Targets:** primary controls, nav links, language tabs, check options, audio buttons
  and the compact mobile voice control are at least 44px tall/wide. Compact metadata is
  not a primary action. The app's nav items meet 44px.
- **Labels:** icon-only buttons have localized labels; the hold-to-talk control has a
  visible label and Space/Enter handling; radio groups use fieldset/legend; numeric
  inputs have labels; audio controls expose `aria-pressed`; canvas has `role="img"` and
  a stateful accessible name plus a text readout.
- **No colour-only information:** selected rows combine border, background, radio and
  text; correct/wrong has words and marks; class colour is wayfinding only.
- **Language:** `html lang` matches locale; the voice transcript applies the detected
  reply language; Hindi is not tracked or wide-stretched; language tabs use autonyms,
  `hreflang` and `aria-current`.
- **Reflow:** at 320px the public pages have no horizontal page scroll; wide authored
  figures scroll inside a keyboard-focusable frame instead of widening the page. At
  390×844 the lesson and app are single-column.
- **Motion and media:** no autoplay audio; no load-time animation; reduced motion starts
  the UCM paused and disables smooth scroll/lift.
- **Contrast:** the measured pairs in §3 pass AA for their text sizes. The orange class
  uses a different, darker on-paper token precisely to keep small text legible.
- **Error identification:** messages are words near the control and in polite live
  regions; no error is signalled by hue alone.
- **App:** the app sign-in and dashboard were axe-audited; the full authenticated matrix
  is not yet independently audited (see QA report).

Evidence in this branch: axe-core reports **0 violations** on home, catalogue, Light EN,
Light HI, Motion in a Plane and Privacy, plus the app sign-in at desktop/mobile; the
dashboard fixture also returned 0. The key-free parity test has 9 tests passing, all
320px reflow checks pass, keyboard skip/mobile-nav, check-before-commit, audio playback,
reduced-motion pause and consent focus were exercised. See `qa-report.md`. Not done:
screen-reader pass, full WCAG audit, physical-device performance, iOS/Safari matrix.

Minimum checks for new components: 320/390 reflow, keyboard order and focus on colour
surfaces, accessible names, target sizes, contrast on each background plane, reduced
motion, no colour-only, and no content hidden behind hover. Add new tokens/components
to this doctrine.

---

## 10. Content rendering rules

- **Content is read-only.** The builder reads the preserved catalogue, localized
  manifests, `i18n/*.json` and narration maps; it never edits content. Missing data is
  not filled with invented text.
- **Block specs are authoritative.** The lead confirmed on 2026-12-16 that the old
  published renderer rendered block prose inside section wrappers and did not publish the
  section-level intermediate prose. Edition renders all **437 block specs per locale**
  and their audio references (same counts as the preserved set) and does **not** render
  `i18n.lesson.sections[].paragraphs`. A few sections have no blocks; their source prose
  was never published site content. Rendering it would be a new product/content decision
  and pipeline change, not parity.
- **No silent fallback.** All three locales exist for every published lesson; the test
  verifies language links and `html lang`. Missing locales would not be served as a
  silent English page.
- **Checks:** the question/options/explanation/answer come from the spec; visible answers
  are not shown before commit; explanation is a closed `<details>` until the student
  commits; retries are unlimited; there is no score.
- **Diagrams:** inline SVG from the content, validated for the same restrictions as
  Bench (no script/style/foreignObject/image/event handler/external URL). The caption is
  text and the accessible name. No custom recolouring.
- **Simulations:** all ten specs render in all locales with authored ranges/defaults and
  computed readouts. The concept picks/records any fixed windows/constants the spec
  leaves open (the same simulation decisions as the companion concept: the straight-line
  graph windows and g/G values), and the ten share the `SIMULATORS` map keyed by chapter
  and block id. The chart plate is white/ink with class-neutral cobalt/red data marks.
- **Audio:** available artifacts only; no narration note where none exists; relative
  content-hash paths; the 41 currently unreferenced files are retained, not deleted.
- **Sources and provenance:** source title/pages and generated date are visible;
  reporting is real POST `/v1/reports` with no PII. The report form is `<details>`.
- **No fabricated signals:** no fake reader counts, ratings, quotes, issue dates,
  mastheads, cover lines, completion percentages, streaks or "trusted by". The only
  numbers are preserved content counts and real account data in the app.

---

## 11. Implementation notes

### File map

- `scripts/frontend/content_model.py` — validation, counts, audio map.
- `scripts/frontend/ui_strings.py` — concept-authored chrome copy in `en`, `hi`,
  `hi-Latn`; lesson blocks come from preserved i18n. Native-speaker review is pending.
- `scripts/frontend/shell.py` — head/meta/CSP, header/footer, icons, audio button, check,
  SVG validation, sources/report, voice markup (Edition head theme/font).
- `scripts/frontend/pages.py` — home, catalogue, static pages, localized lessons.
- `scripts/frontend/build.py` — deterministic static build; `--content`, `--out`,
  optional `--site-origin`; writes 37 pages + robots.txt.
- `frontend/assets/site.css` — Edition tokens, Archivo/Noto faces, the public and shared
  component system, class accents, cover and layout overrides. `frontend/assets/site.js`
  — progressive enhancement for nav/offline/checks/report. `lesson.js` — audio,
  progress, scrollspy, simulations; `voice.js` — consent/session/WS/PCM/typed fallback.
- `frontend/assets/app.js` + `app.css` + `account-pages.js`, and the static
  `frontend/app/`, `login/`, `verify-email/`, `reset-password/` pages are the app shell.
- `frontend/assets/fonts/` — Archivo and Noto Sans Devanagari + OFL texts.
- `docs/frontend/` — this doctrine, concept README, QA report, screenshots.

### Build, preview and tests

```bash
python3 scripts/frontend/build.py
python3 -m unittest discover -s testing/frontend -t . -v
cd frontend && python3 -m http.server 8080
```

The static preview serves lessons/audio. Voice, reports and the app need same-origin
`/v1` and `/voice`; without a backend they show honest unavailable states. The account
app routes are `/app/` hash routes plus `/login/`, `/verify-email/`,
`/reset-password/`.

### Security and privacy

- CSP (in every page): `default-src 'self'; script-src 'self'; style-src 'self';
  img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'self'` (only on
  pages needing the API/WS), `base-uri 'none'; form-action 'self'; object-src 'none'`.
  App/auth pages add their own frame restriction. No inline scripts/styles are emitted.
- No analytics, remote fonts, CDN, images or third-party calls. No secrets in the app
  JS; cookies are HttpOnly; CSRF token is in memory and sent as `X-CSRF-Token` on
  non-GET.
- Voice storage: only `zivon.deviceId` and `zivon.voiceConsent` in localStorage; no
  transcript/audio. Context snapshot is capped for the WS contract. Consent copy is a
  draft requiring counsel review.
- App local prefs: `zivon.app.uiPrefs.v1` only; the privacy page was updated to describe
  exactly these four prefs and the OS-level reduced-motion query.

### Performance

Measured on this snapshot (gzip -6; WOFF2 for fonts):

| Asset | Raw | gzip |
|---|---:|---:|
| `site.css` | 89.2 KB | 14.9 KB |
| `site.js` + `lesson.js` + `voice.js` | 87.1 KB | 20.9 KB |
| `app.css` | 24.6 KB | 4.5 KB |
| `app.js` | 172.1 KB | 38.0 KB |
| Archivo Latin | 69.0 KB | — |
| Noto Sans Devanagari | 123.3 KB | — |
| Light lesson HTML | 109.7 KB | 17.5 KB |

Shell/app JS and CSS are inside the repo soft budgets (JS ≤150 KB gzip, CSS ≤50 KB
gzip); the Devanagari face again puts Hindi font totals over the earlier 100 KB total.
No framework, no remote request, no load-time simulation loop. The weak-Android hard
budget was not measured on a physical device. The Edition CSS carries the shared
component skeleton plus the Edition layer; it is larger than Bench's CSS but remains
well under the soft budget. The exact pipeline/deployment changes are in the concept
README, not applied here.

### Shared implementation, different system

Edition uses the same content model and accessibility primitives as the companion Bench
concept because the content and product behaviour are fixed; its page composition
(home cover spread, yellow catalogue head, full-bleed lesson covers, contents disclosure
instead of a sidebar, class-colour system), type (Archivo variable instead of IBM Plex),
palette and app skin are unique. It loads no Bench stylesheet. If the two branches are
ever merged, share the builder/behaviour only, and choose one doctrine; do not mix their
visual systems.

### Deployment changes required if this concept is chosen

The same deployment pipeline list as the companion concept applies and is detailed in
the concept README with the Edition branch's asset/font preload names:
`frontend-image` Dockerfile paths, nginx page routes/proxies and CSP, CI smoke assertions
that reference removed legacy assets, the old `factory/render.py`/`courses.js` publish
path, `scripts/publish-frontend.sh`, SEO generation and the CI test-loop wiring. No
factory, backend or data-stage changes were made in this branch.

---

## 12. Library basis and intentional departures

The concept was developed against the shared guidance in the external frontend agent
library, as a method reference rather than a template:

- **`skills/frontend-design/SKILL.md`** — commit to one direction; let real content carry
  the composition; avoid the default AI look (purple gradients, glass cards, a centred
  hero plus three feature cards, generic icon rows). The chapter cover replaces the
  generic hero.
- **`skills/taste/SKILL.md`** — hierarchy, restraint, repeated type roles, state
  completeness, honest data, accessibility and the "does this earn its place?" test.
- **`skills/be-ambitious/SKILL.md`** — Range/Depth: the cover idea is carried through the
  home, catalogue, lesson cover, contents, section numbers, controls and app, not just
  the landing page.
- **`visual-styles/interface-styles.md`** — the editorial/print-inspired direction,
  colour-field covers, strong type and flat planes; used to step away from generic
  product UI.
- **`typography/typeface-selection.md`** — one variable family (Archivo) with real
  weight and width axes; Noto Sans Devanagari for real Hindi shaping; no face
  performance sweep with decoration.
- **`frontend-engineering/technology-selection.md`, `css-architecture.md`,
  `performance.md`** — static-first, small progressive JS, token/layer CSS, self-hosted
  fonts, no framework/CDN, measured budgets.
- **`accessibility/wcag-fundamentals.md`** — semantic structure, target size, focus,
  contrast across colour fields, reduced motion, live regions, language, no colour-only
  meaning.
- **`ui-ux/ux-fundamentals.md`, `ui-fundamentals.md`** — predictable controls, states
  before decoration, one primary action, real content over fake chrome.
- **`evaluation/ai-design-failures.md`** — no fake social proof, no invented metrics or
  testimonials, no gradient/glass defaults, no over-rounded card walls, no fake
  editorial mastheads.
- **`evaluation/website-visual-qa.md`** — inspect 1440/390 real captures, flows, axe,
  reflow and keyboard checks; record evidence.
- **`inspiration/use-case-index.md`, `patterns.md`** — vocabulary for editorial indexes,
  covers, stage/section readouts and print-like furniture; used to avoid a generic SaaS
  composition.

Intentional departures:
- **Full-bleed colour and very large type.** The library's restraint advice is applied to
  the number of visual systems, not to the size of the cover. The saturation is confined
  to covers/bands/class tiles and measured for text contrast.
- **No captions ban is overridden for educational figures and sources.** Captions,
  source lines and the generated date are required for comprehension/provenance.
- **A long-form lesson, not one section per screen.** The cover is a strong cover, but the
  inside is a continuous reading document with a contents disclosure; this is a study
  product, not a slide deck.
- **No dedicated monospace UI face.** Labels use Archivo bold/uppercase; only authored SVG
  text uses system monospace. This is a deliberate break from the instrument/readout
  voice of Bench.
- **Shared behaviour primitives with Bench.** The concepts share the content model,
  audio/check/voice behaviour and accessibility baseline; the visual system is not shared.
- **Hindi font total over the old 100 KB guideline** — chosen for on-device shaping and
  consistent reading; no remote font.

---

## 13. Review checklist

Before an Edition frontend change ships:
1. `python3 scripts/frontend/build.py`; test with
   `python3 -m unittest discover -s testing/frontend -t . -v`.
2. Check 1440×900, 390×844 and 320px reflow; ensure no horizontal page scroll.
3. Keyboard pass: skip link, header nav/mobile menu, language tabs, check form, details,
   audio, voice launcher/consent/mic/typed fallback, report form, app auth/nav.
4. axe on home, catalogue, EN lesson, HI lesson, a simulation lesson, privacy and the app
   sign-in. Zero violations is the bar, with manual checks for what automation cannot
   see.
5. Verify the content parity test: 437 block specs per locale plus audio references; no
   silent locale fallback. Do not add section-level source prose without a product
   decision.
6. Check every new state has a word label and a recovery path; no orphan spinners.
7. Check no third-party request, no inline script/style, no console error; no fake
   publication metadata/data.
8. Update this doctrine/tokens if a colour, type role, component or state is added.
9. Do not add admin UI, analytics, remote assets or fake data without a recorded
   product/security decision.
