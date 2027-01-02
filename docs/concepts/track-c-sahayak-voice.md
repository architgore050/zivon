# Concept C — “Sahayak” (voice-first, low-bandwidth, multilingual companion)

Track C keeps the existing Zivon frontend and improves it in place. Sahayak is the
direction: a patient bilingual study companion that works on a weak phone, in any of
the three lesson languages, without turning the lesson into an app.

Branch: `concept/track-c-sahayak-voice`
Preview: `cd frontend && python3 -m http.server 8768` → <http://127.0.0.1:8768/>

## Direction

Three promises shape every decision:

1. **Voice is a first-class option, never a requirement.** One primary 56 px
   push-to-talk control with an explicit, always-visible state machine
   (idle → listening → thinking → speaking), a visible Stop, a retry path, and the
   answer transcript always available as text. A typed doubt always works.
2. **The page is a companion, not a stream.** Listen-along is section-scoped and
   learner-started: play/pause, 0.75/1/1.25× speed, “read from here”, and a pen-blue
   mark on the block being read. Nothing autoplays.
3. **The learner’s place and language survive.** Switching English/हिन्दी/Hinglish
   remembers the section and restores it on the next page, and a floating glossary
   companion puts the page’s own terms within reach at any scroll position.

Low-data mode is the fourth leg: on Save-Data, 2G/slow-2G, or ≤2 GB device memory the
page goes “plain paper” (no ruled-line SVG, no decorative animation), and the learner
can override it in a small persisted `Aa` disclosure.

## Principles and sources

| Principle | How Sahayak applies it | Source |
|---|---|---|
| Dual coding (verbal + visual) | Spoken answer always has a text transcript; the listened block is highlighted while it plays | Paivio; Mayer, *Multimedia Learning* (2009) <https://doi.org/10.1017/cbo9780511811678> |
| Segmenting / learner control | Per-section play, speed, read-from-here; never autoplay | Mayer & Moreno (2003) <https://doi.org/10.1207/S15326985EP3801_6> |
| Translanguaging | Language chips keep the current section; the dock keeps technical English terms inside Hinglish; glossary surfaces the page’s bilingual terms | García & Wei, *Translanguaging* (2014); CUNY <https://www.cuny.edu> |
| Fitts’s law | 56 px PTT, 44 px minimum for chips, Check, Ask and appbar controls on mobile | Fitts (1954) <https://doi.org/10.1037/h0061266> |
| Hick’s law | One primary voice control, one conditional status line, one settings disclosure instead of a toolbar of options | Hick (1952) <https://doi.org/10.1111/j.1749-6632.1952.tb26535.x> |
| WCAG 2.2 | Target size (2.5.8, 24 px minimum; 44 px aimed), audio control (1.4.2), stop for audio, keyboard operation, visible focus, reduced motion | <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html>, <https://www.w3.org/WAI/WCAG22/Understanding/audio-control.html> |
| Save-Data / Network Information | `navigator.connection.saveData`, `effectiveType` 2g/slow-2g, `navigator.deviceMemory ≤ 2` → lite mode | <https://web.dev/articles/save-data>, <https://developer.mozilla.org/en-US/docs/Web/API/NetworkInformation> |
| Child wellbeing | No streaks or loss framing, no autoplay, visible stop, consent gate untouched, voice clearly optional | UNICEF child wellbeing digital guidelines <https://www.unicef.org/child-online-protection> |
| Measure / calm reading | Existing kit typography is preserved; listen-along chrome is one row and `[data-ruled-skip]` | <https://practicaltypography.com/line-length.html> |

## What changed (file map)

All changes are additive; no generated page, pipeline output, or content file is touched.

| File | Change |
|---|---|
| `frontend/assets/zivon.js` | New section 11 `ZivonSahayak` (+ boot hook): language-continuity anchor (`sessionStorage`), listen-along controller (per-section controls, speed, read-from-here, block highlight, `speechSynthesis` fallback, graceful hide), floating glossary `<dialog>`, low-data switch, voice-dock state machine / 56 px PTT / stop / unavailable fallback. One guard added to the ruled-paper `draw()` so lite mode skips the ~900-segment SVG. |
| `frontend/assets/zivon.css` | Namespaced Sahayak layer: local Devanagari fallback via `@font-face` + `unicode-range`, `zn-lite` rules, listen-along and highlight styles, floating controls, glossary dialog, 56 px PTT, 44 px mobile targets, reduced-motion guard. |
| `frontend/assets/product.js` | Catalogue thumb-zone bar (Courses / Language / Low-data) and the shared low-data preference. |
| `frontend/assets/product.css` | Thumb-zone bar, language popover, and `zn-lite` rules for shell pages. |
| `docs/concepts/track-c-sahayak-voice.md` | This document. |

## How it works

- **Language continuity.** A capture-phase click listener on the language chip (or the
  dock’s language option) stores `{section id, scrollY, timestamp}` in
  `sessionStorage["zivon.sahayak.anchor"]` before navigation; the next page restores it
  within two minutes, only for the same lesson base path, and re-aligns once after late
  shell injection if the learner has not scrolled in the meantime.
- **Listen-along.** The manifest’s existing `narration.blocks` map drives audio playback
  (same URLs the read-aloud control already uses), one `<audio>` element at a time.
  Sections without narration use `speechSynthesis` in the page language; if neither is
  available the toolbar is not created. Starting listen-along stops read-aloud and vice
  versa, so two audio paths can never talk over each other.
- **Glossary companion.** Terms/definitions are read from the page’s own
  `.zn-glossary` at mount time into a native `<dialog>` (focus trap and Escape for free).
- **Low-data mode.** Auto-detected on first visit; the `Aa` disclosure writes an explicit
  preference (shared with the catalogue bar) that overrides detection. In lite mode the
  ruled SVG is hidden and not drawn, shell/section animations collapse, and no autoplay
  path exists.
- **Voice dock.** The sheet mic becomes the 56 px primary PTT; the strip mic stays a
  compact 48 px shortcut. A state row (dot + localized label + Stop) mirrors
  `data-agent-state`. If `getUserMedia` or `WebSocket` is missing, the mic is disabled
  and an honest message points to the typed field; the existing retry control is kept.

## Content coverage and verification

- **Content preservation.** Scripted comparison of `git show origin/main:<path>` vs the
  working tree for all 30 lesson pages: 30/30 byte-identical (0 changed). Electricity
  still has text 10, worked_example 13, check 15, diagram 3, reveal 3, simulation 1;
  `data-element-id` set difference ∅; `data-section-id` set difference ∅; 386
  `data-i18n` attributes; stripped text 33,818 chars (unchanged).
- **Headless Chrome** (`--headless=new --virtual-time-budget=5000 --dump-dom`, console
  captured): `/`, `/catalogue/`, electricity `/`, `/hi/`, `/hi-Latn/`, class-9
  describing-motion, `/about/`, `/404.html`, `/hi/`, `/hi-Latn/` → all 200, **0 console
  errors, 0 CSP violations, 0 new 404s** (only the pre-existing `/favicon.ico`).
- **Feature probe** (500 px iframe, consent granted): glossary opens (10 terms) and
  closes; listen-along starts with 5 queued items, highlights exactly 1 block, speed
  cycles 1× → 1.25× → 0.75× → 1×, stop clears state; class-9 audio mode resolves
  `/audio/class-9-physics/b-01.en.….opus`; language switch from sec-03 navigates to
  `/hi/` and restores sec-03 near the top (top ≈ 134–196 px, sticky bar accounted for);
  lite toggle sets `html.zn-lite` and persists `{"lite":true}`.
- **Target size / responsive.** At 500 px: language chip 44 px, appbar button 44 px,
  Check 44 px, primary PTT 56×56. No horizontal overflow at 500 / 765 / 1280 px
  (client width == scroll width).
- **Keyboard / motion.** Every injected control is natively focusable and enabled
  (buttons, summary, checkbox, dialog). Listening pulse animates at 1.4 s normally and
  is `none` under `--force-prefers-reduced-motion`; lite mode caps animation at 1e-06 s.

## Performance and accessibility notes

- No new requests at rest: listen-along reuses the content-hash narration files that
  already exist; no external fonts, CDNs, or analytics. Devanagari uses local system
  fonts through `unicode-range`, so Latin stays on the bundled faces.
- Lite mode is the performance switch: it skips the full-page ruled SVG redraw (the
  audit’s most likely jank source), collapses animations, and keeps reading fully
  functional.
- Voice controls expose names, `aria-pressed`, a polite live state, and a real Stop;
  the transcript is the existing `role="log"` region, so spoken answers are always
  available as text. The glossary uses a modal dialog with a labelled close control.
- The consent gate, guardian checkbox, and existing privacy/report surfaces are
  untouched.

## Known gaps and risks

- Listen-along highlights at **block** granularity, not sentence/paragraph granularity:
  `manifest.json` maps narration per block and carries no word timings.
- `speechSynthesis` voice quality varies by device; on systems without a Hindi voice,
  the browser may substitute a Latin voice for Devanagari text. The control is still
  labelled and can be stopped.
- Hinglish TTS uses `en-IN` (the script is Latin); pronunciation of mixed terms is
  device-dependent.
- The voice dock’s real push-to-talk path depends on the same-origin voice WebSocket
  backend; in local preview without it the dock shows its existing offline/reconnect
  states and the typed path remains usable.
- The catalogue Language action links to the generated locale hubs (`/hi/`,
  `/hi-Latn/`) because the catalogue itself is English-only pipeline output.
- Lite auto-detection depends on browser support for Save-Data/deviceMemory; the manual
  switch is the reliable override.
