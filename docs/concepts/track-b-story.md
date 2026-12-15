# Track B concept · Katha (slug: story)

**Katha** (कथा, "story") is the bold story scroll: a modern illustrated storybook crossed
with an Indian street-poster editorial. It is warm, maximalist-editorial, motion-led and
narrative on purpose - the opposite of a restrained corporate site - while keeping one
spacing scale, one type system and a limited, AA-checked palette.

- Branch: `concept/track-b-story`
- Working tree: `/home/archit-gore/zivon-frontend-tracks/track-b-wt-story`
- Build: `site/build.py` (Python standard library only) → `site/dist/`
- Checker: `site/check.py`
- Preview: `python3 site/build.py && python3 -m http.server 8000 --directory site/dist`

## Direction and rationale

Zivon is a Physics page with a tutor inside it. Katha treats every page as a chapter of a
book the student is already inside: a full-bleed chapter opener with a big numeral, a
colour field that changes per lesson, oversized display type with real scale jumps,
asymmetric text/diagram spreads, stickers and labels, and a marquee that reads like a
street banner. The density is deliberately abundant - many blocks, many voices - but the
systems are strict, so abundance reads as curation rather than noise.

Material metaphor: **a printed storybook / street poster**. Flat colour fields, ink rules,
offset hard shadows (never soft glass), paper cards, rotated stickers, serif display, mono
labels, and diagrams treated as story illustrations with captions. No glassmorphism, no
gradient atmosphere, no generic SaaS hero.

The Hinglish voice is first-class: the home page's hero ends "In Hinglish.", the sample
voice turn is Hinglish, and lesson chrome, voice states and hints are localised for
en / hi / hi-Latn (lesson bodies come from the i18n JSON).

## How the frontend-agent-library informed the decisions

Read in full for this build: `skills/frontend-design/SKILL.md`,
`motion-and-interaction/{scroll-experiences,animation-libraries,motion-principles}.md`,
`visual-styles/interface-styles.md`, `typography/{editorial-design,typographic-hierarchy}.md`,
`layout/grid-systems.md`, `accessibility/{accessible-colour,wcag-fundamentals}.md`,
`frontend-engineering/performance.md`, `evaluation/{website-visual-qa,ai-design-failures}.md`.
Consulted for specific decisions: `typography/{typeface-selection,font-pairing}.md`,
`colour/{palette-development,colour-psychology}.md`, `ui-ux/{ux-fundamentals,responsive-design}.md`,
`design-systems/design-tokens.md`.

| Library file | Decision it produced |
| --- | --- |
| `scroll-experiences.md` | Reveals use native CSS `animation-timeline: view()` behind `@supports`, never JS scroll handlers; content is in the HTML and visible without the animation; nothing consumes scroll; the marquee pauses on hover and stops under reduced motion. |
| `animation-libraries.md` | No animation library. The platform (CSS transitions/keyframes + scroll-driven animations) owns both the micro layer and the scroll layer - one library per layer, zero dependencies. |
| `motion-principles.md` | Motion hierarchy per page: one hero moment (hero line rise), supporting scroll reveals, quiet hover/press micro-transitions. Only transform/opacity; interruptible CSS; durations/eases as tokens; reduced motion is a first-class state. |
| `interface-styles.md` §3, §4.8, §4.9, §4.12, §6 | Named material metaphor; maximalist editorial + motion-led identity; asymmetric editorial layouts on a real grid; liquid/fluid only as the orb's organic pulse, budgeted to one component; accessibility floor applied to every style choice. |
| `editorial-design.md` | Chapter openers share one fixed composition; running furniture (TOC, figure numbers, lesson counts, prev/next); asymmetric columns; opener/dense/empty pages pressure-tested; 45-75ch body measure. |
| `typographic-hierarchy.md` | Role inventory (kicker, display, chapter title, body, caption, label, metadata, numerals) with multi-lever contrast (size + weight + colour + spacing), loud editorial amplitude for public pages and quieter steps for app chrome; tabular numerals in readouts. |
| `grid-systems.md` | 12-column mental model, max width 78rem, margins/gutters as tokens, explicit spatial zones, one deliberate off-grid sticker/numeral per page, CSS Grid implementation, no fixed pixel columns. |
| `accessible-colour.md` / `wcag-fundamentals.md` | Every text pair checked numerically (see the table below); component boundaries 3:1 (border `#7A7368` on cream = 4.09); focus indicators 3:1 on both light and dark sides (cream outline on dark fields, pink on cream); colour never the only state cue (icons, labels, text feedback); reduced-motion support; skip links, landmarks, one h1, table captions and scoped headers, 44px targets. |
| `performance.md` | Budget-first: system fonts only, no external CSS/JS, inline SVG diagrams, one ~40KB vanilla JS file across all pages, no images, audio lazy (`preload="none"` / created on click), compositor-only animation. |
| `website-visual-qa.md` | Fixed viewport set (320/390/768/1440), state coverage, token adherence, contrast measured, stress pass, browser-automation loop, defect severity. |
| `ai-design-failures.md` | Recognition pass used to reject: violet gradients, uniform rounded-card grids, template SaaS hero, glass stacking, random effects, stock/AI imagery, default typography, flat hierarchy, magic spacing, animation without purpose, mismatched icons, squeezed mobile, mixed visual language, slop copy, feature cram, inaccessible contrast, style/product mismatch, lying interfaces. |

## The system

- **Palette:** cream `#F7EFD9` (paper), ink `#1E1B18`, deep indigo `#2B1E5A`, leaf
  `#2F6B4F`, clay `#A83E28`, teal `#0E5B5B`, hot pink `#C2185B`, saffron `#E8A020`.
  Saffron is a light field: it always carries ink, never cream.
- **Type:** Georgia / Noto Serif Devanagari display serif; Inter / Ubuntu / Noto Sans
  Devanagari humanist body; Ubuntu Mono labels. Fluid clamp scale with tight display
  leading and a readable 66ch measure.
- **Layout grammar:** full-bleed chapter openers, asymmetric split spreads, overlapping
  numerals, sticker labels, marquee strips, colour-field sections, sidebar chapter
  contents, paper cards with hard offset shadows.
- **Components:** checks as full-bleed quiz cards with big feedback and a "why" reveal;
  reveals as native `<details>` unfolds; worked examples as annotated story panels;
  simulations as chunky-control playgrounds with a live SVG readout and text readout;
  diagrams as framed illustrations with figure captions; per-block narration buttons;
  the voice companion orb.
- **Voice tutor:** the orb shows real states (idle / listening / thinking / speaking),
  supports barge-in (press while playing to stop), uses the browser's speech synthesis
  when available, and always labels the turn "Scripted sample · not a live answer". No
  microphone is opened in the preview; the hint says so.
- **Public site:** manifesto home with a Hinglish hero and the voice turn as a story
  strip; catalogue as chapter cards with coloured spines; class pages as chapter shelves;
  about/method as narrative spreads; pricing/privacy/terms as calm readable pages.
- **App surfaces:** practice as a quest, speaking as a "say it out loud" stage with the
  big orb, tests as bold exam cards plus a runner, progress as a story map, SWOT as a
  four-quadrant page, settings as simple cards, personalised learning as a "your path"
  map, and admin as a plainer studio version with real build statistics and operational
  tables.

## Contrast evidence (WCAG 2.x formula)

| Pair | Ratio | Verdict |
| --- | --- | --- |
| cream on indigo | 12.75 | AA / AAA |
| cream on leaf | 5.49 | AA |
| cream on clay | 5.41 | AA |
| cream on teal | 6.87 | AA |
| cream on pink | 5.12 | AA |
| ink on saffron | 7.74 | AA / AAA |
| ink on cream | 14.94 | AA / AAA |
| muted `#5C554B` on cream | 6.41 | AA |
| component border `#7A7368` on cream | 4.09 | ≥3:1 non-text |
| pink focus on cream | 5.12 | ≥3:1 |
| cream focus on dark fields | ≥5.12 | ≥3:1 |
| saffron on indigo (accent text) | 6.60 | AA |

Saffron is never used as a focus ring or text on leaf/clay/pink (2.65-2.84), and never
carries cream text (1.93).

## Content coverage evidence

`python3 site/check.py` on the final build:

```
HTML pages                64
Public source pages       16 / 16 mapped
Lesson-locale pages       30 / 30   {'en': 10, 'hi': 10, 'hi-Latn': 10}
Rendered lesson blocks    1245
Narration links           658
App surfaces              9
Topics                    10
PASS · links, assets, blocks, locales, landmarks
```

- Every lesson block from the i18n JSON renders in all three locales (415 blocks per
  locale; 1245 total). Block counts and type counts are checked against the source.
- 10 topics: Class 9 (2), Class 10 (4), Class 11 (4); Class 12 has a course page and an
  honest empty state.
- 623 narration `.opus` files (87 MB) stay in `frontend/audio`; 658 per-block links
  across the lesson pages resolve through the build-time symlink.
- All 16 public source pages are mapped (index, catalogue, four class pages, about,
  method, pricing, privacy, terms, contact, status, 404, hi, hi-Latn), plus the class and
  locale hubs.
- App surfaces: practice, speaking, tests, runner, progress, SWOT, settings, path, admin.

## Verification evidence

- `python3 site/check.py` → PASS (internal links/assets, no external asset references,
  30/30 lesson-locale pages, block-count/type parity, one h1 + landmarks + skip link + lang
  on every page, no duplicate ids, no unresolved `{root}`).
- Headless Chrome captures at 320 / 390 / 768 / 1440 for home, catalogue, class page,
  lesson reader, practice, test runner, speaking, progress, SWOT, settings, path, admin,
  privacy, status and 404. 320/390 were captured inside a same-origin iframe harness because
  Chrome's headless window has a 500px minimum width; no page-level horizontal overflow was
  measured (`scrollWidth == clientWidth`), with wide tables scrolling inside their own
  containers.
- Zero console errors on 13 key pages (Chrome `--enable-logging=stderr`, CONSOLE lines
  counted).
- Functional pass in headless Chrome: check wrong → correct → why; simulation controls
  update the SVG and readout text; all 10 simulation models run at min and max without
  errors; orb states advance and barge-in stops the sample; catalogue search/clear;
  practice drill advances; test runner marks the palette and produces a 5-row review;
  settings motion switch sets `data-motion`; path and admin filters work; admin locale
  search finds 10 rows.
- Reduced motion verified with `--force-prefers-reduced-motion`: scroll reveals flatten,
  marquee stops, the static story remains complete.

## Known gaps and risks

- The voice tutor is a **preview companion**, not a live tutor: real orb states + a
  labelled scripted sample. There is no STT, TTS backend or microphone capture. The orb's
  screen-reader-only button label remains English; visible state labels and hint are
  localised. Site chrome (nav/footer/buttons) stays English; lesson chrome uses the i18n
  `ui_strings`, and lesson bodies are fully localised.
- App surfaces are **honest demos**: practice/tests grade real lesson checks in the
  browser, speaking shows a scripted explanation with no mic, progress/SWOT use labelled
  demo fixtures, admin shows build-generated data. Nothing is wired to the backend, no
  accounts exist, and nothing persists across reloads.
- Audio playback depends on browser codec support; headless Chrome has no audio output and
  reports "Audio unavailable", while every linked file was verified to exist. Real
  Chrome/Firefox play the `.opus` narration.
- Some source-site copy (dated 16 Nov 2026) said only Classes 9 and 11 had live lessons,
  but the checked-in catalogue contains 10 topics across Classes 9, 10 and 11. Pages render
  the catalogue as the source of truth. This is recorded here as a deliberate
  correction; the status page keeps its dated snapshot framing.
- The legacy `content/site/hi.json` and `hi-Latn.json` said "No topics published yet"; the
  locale hubs keep that as a labelled note and then list the live chapters.
- Class 12 has no published lesson; the course page and locale hubs show an empty state
  instead of a dead link.
- No dark theme, no print stylesheet, and the sitemap.xml URLs are root-relative
  placeholders (a deployment concern, not a page link).

## Files

- `site/build.py` - generator (data loaders, page shell, public pages, lesson reader,
  app surfaces, admin, sitemap, asset/audio preparation).
- `site/check.py` - integrity/coverage checker.
- `site/assets/site.css` - tokens, layout grammar, components, motion, responsive rules.
- `site/assets/js/app.js` - progressive enhancement for checks, narration, simulations,
  voice orb, catalogue filter, practice, test runner, settings, path, admin, privacy.
- `site/README.md` - build/preview/check instructions.
- `docs/concepts/track-b-story.md` - this document.
