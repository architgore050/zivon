# Concept B · Field Notes

**Slug:** `notebook` · **Branch:** `concept/track-b-notebook` · **Built from:** `origin/track-b/base` (`0df16a5`)

Field Notes is the annotated notebook a student actually keeps: warm paper,
ink, a ruled margin, index tabs, folded corners and a tutor who writes in the
margin instead of opening a chat window.

## The direction

**Material metaphor.** A student's annotated physics notebook on a study
desk. The paper is a design system, not a costume: the page has a measure, a
baseline, a margin column, folios and running furniture. Restrained
skeuomorphism (paper, ink, one folded corner) carries the notebook idea; the
interface itself stays flat and legible.

**Palette.** Warm paper ivory ground (`#F7F2E7`), ink near-black-brown
(`#1C1B18`), marigold (text-safe `#8F5A0B`, bright `#D99A2B` for fills only),
annotation blue (`#1F3A9E`) and a vermilion reserved for corrections
(`#A3341C`). The preserved lesson diagrams are drawn in ink and annotation
blue, so the chrome and the content share one ink set.

**Typography.** Serif for reading (Iowan Old Style → Palatino → C059 → Noto
Serif → Georgia → Liberation Serif), humanist sans for UI labels (Inter →
Ubuntu), mono for equations, block ids and numeric readouts (JetBrains Mono →
Ubuntu Mono), Noto Serif/Sans Devanagari for Hindi. Measure ~62ch, leading
1.68, ragged right, tracked caps for labels, one drop cap at the start of the
lesson.

**Layout grammar.** A 12-column editorial grid. Public pages are asymmetric
spreads (7-column text, 4-column margin). Lesson pages are a three-band
reader: a narrow left index margin (contents, block ranges, language), the
reading column, and a right annotation margin (section notes, narration note,
the voice dock). Class pages are tabbed dividers; the catalogue is a field of
index cards grouped by class.

**Components.** Checks are index cards with a pencil-mark verdict and a
"Why?" fold; reveals are folded page corners; worked examples are boxed
derivations with numbered steps; diagrams are ink figures with numbered
captions; simulations are graph-paper panels with drawn axes, real sliders and
a numeric readout; narration is a small "Listen" key per block.

**Voice tutor.** The margin voice dock: a press-and-hold mic key that unfolds
into an annotation showing the real states (idle, listening, thinking,
speaking, unsupported), a scripted sample turn, and barge-in (pressing while
it speaks interrupts). It never pretends to have a live microphone: the
sample is labelled and STT is not connected in a static preview.

**Motion.** Page-settle on load, underline draw on margin links, ink ripple on
the mic. All CSS transitions (interruptible), all disabled under
`prefers-reduced-motion`, plus a user switch.

## How the library informed it

All mandatory routed files were read in full before building.

| Library file | Decision it informed |
| --- | --- |
| `typography/editorial-design.md` | Column structure derived from the measure; asymmetric margin column; running furniture (folios, chapter index); the opener composition; the "one grid, many arrangements" logic of the lesson page |
| `typography/typesetting.md` | 62ch measure, 1.68 leading, ragged right, tracked caps, block paragraph system, `text-wrap: pretty` on prose and `balance` on headings, no negative tracking on body |
| `layout/grid-systems.md` | The 12-column grid, margin-band zones, gutter ratio, the recorded spec (1280 max, 24px gutters, clamp margins) and the rule that asymmetry must still sit on the grid |
| `typography/web-typography.md` | rem-based scale with unitless leading, `clamp()` with max ≥ 2× min, `ch` measures, `lang` on `<html>`, system-stack strategy, no px root |
| `visual-styles/interface-styles.md` §4.4, §4.8 | Restrained skeuomorphism (one physical metaphor, flat elsewhere) and the asymmetric editorial layout, including its "text over image needs a contrast device" discipline |
| `accessibility/accessible-colour.md`, `accessibility/wcag-fundamentals.md` | Token pairs measured before styling; 4.5:1 text / 3:1 non-text; focus ring in annotation blue; never colour alone (verdicts carry words and marks); component-state matrix |
| `ui-ux/ux-fundamentals.md`, `ui-ux/ui-fundamentals.md` | Full state tables (check card, mic, runner bubbles), feedback at the point of action, one primary action per view, honest empty states, persistent labels on forms |
| `ui-ux/responsive-design.md` | Content-driven breakpoints (1100 / 900 / 720 / 480), mobile-first reasoning for the dock and tables, 44px targets, no page overflow at 320 |
| `evaluation/website-visual-qa.md` | The QA matrix (320/390/768/1440), rendered-state testing, and the decision to measure the DOM in headless Chrome rather than trust the source |
| `evaluation/ai-design-failures.md` | The failure checklist this build avoids: no violet gradient, no uniform rounded-card grid, no template SaaS hero, no slop copy, no invented social proof, no glass-on-glass, no animation without purpose |

## What was built

66 pages:

- **Public (16 source pages):** cover `index.html`, `catalogue/`, class pages
  for 9/10/11/12, `about/`, `method/`, `pricing/`, `privacy/`, `terms/`,
  `contact/`, `status/`, `404.html`, plus the `hi/` and `hi-Latn/` locale hubs.
- **Lesson navigation:** `courses/` and one topic index per chapter (10) with
  its three editions, source pack and section list.
- **Lesson reader:** all 10 topics × 3 locales = **30** lesson-locale pages,
  every block rendered, per-block narration where it exists, glossary,
  sources and previous/next chapter.
- **App surfaces (9):** hub, practice worksheet, speaking card, test series
  list, timed exam runner with answer sheet, progress report card + SWOT,
  settings, study plan, admin register/ledger.

## Content coverage

From `python3 site/check.py` on the built output:

| Item | Count |
| --- | --- |
| HTML pages | 66 |
| Lesson-locale pages | 30 / 30 (en 10 · hi 10 · hi-Latn 10) |
| Lesson blocks rendered | 1245 (415 unique per language × 3) |
| Checks | 474 |
| Simulations | 30 (10 unique models × 3) |
| Diagrams | 75 (25 unique × 3) |
| Worked examples | 258 |
| Reveals | 78 |
| Narration buttons | 216 (English only; 222 manifest entries incl. 6 lesson-meta) |
| Audio files symlinked | 623 `.opus` (87 MB, never committed) |

Public page text is re-typeset, not rewritten. Two source pages carry stale
lines (`hi`/`hi-Latn` say "no topics published yet" although the catalogue has
10); those lines are kept as a quoted *source note* next to the generated list
rather than dropped or shown as a claim.

## Verification

- `site/check.py` → **All checks passed** (links, landmarks, block counts,
  narration, contrast).
- Contrast: 17 token pairs measured, all pass AA. Lowest text pair: metadata
  `#6B6456` on sunk paper at **4.77:1**; lowest non-text: control boundary
  `#857A64` on paper at **3.79:1**.
- Headless Chrome DOM QA: **120 page/width combinations** (every page at 390,
  key pages at 320/768/1440) with **0 findings** for horizontal overflow,
  sub-24px targets, text under 12px or empty JS regions.
- Headless Chrome console crawl of all 66 pages: **0 console errors**.
- Interaction QA in headless Chrome (7 scenarios): check answer + feedback +
  Why fold, reveal, simulation slider → readout change, audio trigger, voice
  dock state sequence (listening → thinking → speaking → idle), worksheet
  marking, exam runner navigation/submit, speaking states, settings save,
  catalogue search + class filter. **All passed.**
- Screenshots were not committed (the brief keeps QA artifacts out of git);
  because the agent cannot read images, QA was done by measuring the rendered
  DOM in headless Chrome instead of eyeballing PNGs.

## Known gaps and risks

- Voice dock and speaking card demonstrate states with a scripted sample; no
  STT/TTS backend exists in the static preview.
- App surfaces use labelled fixture data; the admin content register is real
  (built from manifests) while its session and credit tables are demo rows.
- Non-English editions have no narration (the manifests publish English audio
  only), so no play button is shown there.
- The simulations are simplified models of each lesson's stated equations
  (e.g. `T = 2π√(l/g)`, `v_max = √(µRg)`) with a numeric readout; they are not
  the original factory simulations.
- Test series names and states come from the backend definitions; the runner
  itself is a client-side demo with real lesson questions.
