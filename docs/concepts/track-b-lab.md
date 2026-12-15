# Concept B · Bench — the instrument console

Branch `concept/track-b-lab` · static frontend in `site/` · preview with
`python3 site/build.py && python3 -m http.server 8000 --directory site/dist`.

## Direction

Zivon is a voice-first Physics tutor for Indian learners. A physics lesson is
already an instrument reading: forces, graphs, units, a tangent, an area under a
line. Bench takes that literally. The interface is a measurement console:
graphite ground, phosphor-lime signal, cyan measurement, amber warning, paper
white text. Hairline rules, a visible 24 px measurement grid, mono micro-labels,
tabular numerals, and a persistent left rail with a right readout column on
lesson pages. It is dark, technical and data-driven by construction, not a
dark-mode recolor of a marketing template.

The metaphor is kept honest. Where a number is real (counts from the lesson
manifests, the computed simulation readouts, the catalogue integrity status) it
is shown as an instrument reading. Where there is no data (a learner's progress,
admin sessions, the voice loop) the surface shows a labelled demo fixture or an
explicit unsupported state instead of inventing a reading.

## Design decisions

- **Palette.** Deep graphite `#0B0D0C` with lifted panels, phosphor-lime
  `#C3F53C` as the primary signal, cyan `#5AD8E6` for measurement, amber
  `#F0B54A` for warnings and semantic green/red for verdicts. Every text pair is
  measured (see `site/README.md`); `check.py` fails if a pair drops below AA.
  The control-boundary token is a lighter grey so input borders clear 3:1.
- **Typography.** Inter for display and body with tight tracking on headings,
  Ubuntu Mono for micro-labels, units, block codes, tables and readouts, Noto
  Sans Devanagari as the Devanagari fallback. Tabular numerals globally. No
  webfonts.
- **Layout grammar.** Left instrument rail (brand, index, product, workbench,
  language), a stage with a status strip, and a readout column on lessons
  (telemetry, section index, voice dock). The rail becomes a bottom instrument
  bar with a "More" panel at mobile widths.
- **Components.** Checks are readouts with a verdict lamp and log lines;
  simulations are faders plus a canvas plot computed from the physics; reveals
  are expandable procedures; worked examples are numbered solution traces;
  diagrams render as blueprint paper insets so the dark ink SVG stays legible
  on the dark ground.
- **Motion.** Mechanical and short (80–160 ms, no bounce); the landing trace
  sweeps a real projectile, and reduced motion draws the complete static frame.

## How the library informed it

- `information-design/data-visualisation.md` → chart honesty (takeaway titles,
  zero baselines, units, table alternatives), the simulation plots, the
  progress charts with data tables.
- `frontend-engineering/forms-and-data-display.md` → label discipline, numeric
  alignment, tabular numerals, table states, chart alternatives, dashboard
  hierarchy.
- `visual-styles/interface-styles.md` §4.13 (data-driven visualisation) plus
  §3/§6 → the style position: data as the visual, mono accents, precise grids,
  no decorative assets, and the material-logic test.
- `ux-psychology/design-laws.md` → one primary emphasis per view (Von
  Restorff), honest defaults, no manufactured progress, active-user onboarding
  (the first action works without a tutorial), peak-end on check feedback.
- `accessibility/wcag-fundamentals.md`, `accessibility/accessible-colour.md` →
  semantic landmarks, skip link, focus-visible, 24 px minimum targets (44 px on
  touch), dark-mode contrast re-verification, colour never the only signal
  (lamps carry text too).
- `ui-ux/ui-fundamentals.md`, `ui-ux/responsive-design.md` → the component
  state tables, mobile-first reflow, content-driven breakpoints, contained
  table scroll.
- `frontend-engineering/performance.md` → no framework, no webfonts, no
  external requests, canvas work paused off-screen and static under reduced
  motion.
- `evaluation/website-visual-qa.md`, `evaluation/ai-design-failures.md` → the
  QA loop (320/390/768/1440, state coverage, console cleanliness) and the
  failure pass: no violet gradients, no uniform card grid, no template SaaS
  hero, no slop copy, no invented social proof.

## Surfaces

16 public pages (home, catalogue, four class hubs, about, method, pricing,
privacy, terms, contact, status, 404, Hindi and Hinglish hubs), 10 topics × 3
locales = 30 lesson pages, and 8 workbench pages (practice, speaking, tests,
timed runner, progress + SWOT, settings, personalised trajectory, admin ops).
Plus a sitemap. Full route table in `site/README.md`.

## Content coverage

- 55 pages total.
- 30 lesson-locale pages; 415 blocks per locale, 1,245 block instances; every
  block id from the i18n JSON renders, verified by `check.py`.
- 10 simulations, 25 diagrams, 86 worked examples, 26 reveals, 158 checks per
  locale (same across locales).
- 216 narration-bearing blocks per locale; 648 `<audio>` players across the 30
  pages, labelled English narration on Hindi/Hinglish pages. 623 audio files
  stay in `frontend/audio` and are linked, never copied.
- All 16 public source pages preserved: 100% of source words appear in the
  output (checked as a word multiset, with table-cell joins handled).

## Verification

- `python3 site/check.py` → `PASS · all checks green` (pages, links, assets,
  block counts, landmarks, coverage, contrast).
- Headless Chrome QA harness `?qa=1` / `?qa=2` at 320/390/768/1440 on the key
  pages: no horizontal overflow, no console errors, no failing contrast pairs;
  check feedback, simulation readouts (fader changes values) and the voice-dock
  state transitions exercised programmatically.
- Screenshots captured at the four widths and kept out of git.

## Known gaps

- Workbench data beyond real content counts is demo fixtures, clearly labelled;
  accounts and saved progress do not exist yet.
- The voice dock shows states and a scripted turn; it does not open a
  microphone.
- Practice and chapter tests are not wired to the backend; the runner grades
  locally and saves nothing.
- Public pages are restructured from the flattened extraction; the wording is
  preserved, the original page-level section boundaries are reconstructed.
