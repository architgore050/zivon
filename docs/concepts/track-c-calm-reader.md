# Concept C1 - Calm Reader

**Track:** C (preserve the existing frontend, improve it in place)
**Branch:** `concept/track-c-calm-reader`
**Sandbox:** `/home/archit-gore/zivon-frontend-tracks/track-c-wt-c1`
**Date:** 2026-12-16
**Status:** implemented and verified locally; PR open, not merged.

---

## 1. Direction and rationale

A lesson page is excellent content inside a very long single scroll: about
42,600 px on a 500 px phone, 45 blocks, 1,008 DOM elements and roughly 3,300
words for Electricity alone. The learner has no section-level map, no section
headings, no skip link, and 45 identical "Ask about this" chips competing with
the text. That is a wall, not a reading session.

Calm Reader makes the lesson feel like a **paced reading session** without
changing a single generated file. It is a runtime enhancement in
`zivon.js` plus scoped CSS in `zivon.css`:

- **Orient:** a sticky "Section N of M" bar with an expandable mini-TOC,
  Previous/Next controls, a resume chip and a reading-settings panel.
- **Structure:** a real `<h2>` per section (from the existing drawer/manifest
  labels) with `aria-labelledby`, a skip link as the first focusable element,
  and a visible reading-position indicator.
- **Reduce competition:** one contextual "Ask about this section" action;
  the 45 per-block chips stay in the DOM and can be restored in settings.
- **Pace disclosure:** long worked-example solutions step through one step at
  a time, with "show all" always available; short examples are untouched.
- **Read comfortably:** ~66ch measure on large screens, 18 px body on phones,
  text size S/M/L, focus mode and plain-paper mode, all persisted locally.
- **Stay cheap:** LessonKit re-measure is debounced, skipped off-screen and
  softened on Save-Data / low-memory devices.

The concept deliberately keeps the existing Field Notes identity, the existing
shell, the existing language bar, drawer, bookmarks, voice dock, checks,
simulations and diagrams. Nothing is removed or rewritten.

## 2. Principles and sources

| Principle | How it is used here | Source |
|---|---|---|
| Cognitive load theory: minimise extraneous load | one section action instead of 45 chips; chrome can be reduced | Sweller (1988), *Cognitive Science* 12(2), <https://doi.org/10.1207/s15516709cog1202_4>; Sweller, Ayres & Kalyuga (2011), <https://doi.org/10.1007/978-1-4419-8126-4> |
| Multimedia learning: segmentation, signalling, coherence | section headings, numbered sections, mini-TOC, paced example steps | Mayer (2009), *Multimedia Learning*, <https://doi.org/10.1017/cbo9780511811678>; Mayer & Moreno (2003), <https://doi.org/10.1207/S15326985EP3801_6> |
| Progressive disclosure | settings and TOC are disclosures; long example lists reveal on demand | NN/g, <https://www.nngroup.com/articles/progressive-disclosure/> |
| Measure and leading | ~66 characters per line at desktop, generous 36 px row rhythm kept | <https://practicaltypography.com/line-length.html>; WCAG 1.4.8, <https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html> |
| Accessibility floor | skip link, no h1->h3 jump, 44 px controls, visible focus, reduced motion | WCAG 2.2, <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html>; <https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html> |
| Low-end reality | respect Save-Data and `deviceMemory`; plain paper by default there | <https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Save-Data>; <https://developer.mozilla.org/en-US/docs/Web/API/NetworkInformation> |
| Performance is part of calm | debounce, IntersectionObserver, no new dependencies | repo library `frontend-engineering/performance.md`; weak Android profile `testing/content_factory/perf/profiles/weak-android.json` |

## 3. What changed (file map)

Only four tracked files changed; no generated output, pipeline file or
catalogue data was touched.

| File | Change |
|---|---|
| `frontend/assets/zivon.js` | New section 11 **Calm Reader** (`ZivonReader`): skip link, section headings, sticky reader bar, mini-TOC, prev/next, resume chip, settings (size/focus/plain paper/block tools), position memory (`zivon.reader.position`), settings memory (`zivon.reader.settings`), step-through examples. LessonKit's ruled-paper pass gets a debounced/off-screen/Save-Data-aware refresh and `setEnabled()`. Hooks into the existing shell's section sync and consent refresh. |
| `frontend/assets/zivon.css` | Scoped Calm Reader styles at the end of the file (`.zn-reader-*`, `body[data-zn-reader-*]`): reader bar, TOC, settings, section headings, step controls, 66ch measure, 18 px phone body, text-size scale, calm tools, focus mode, plain paper, reduced motion. |
| `frontend/assets/product.js` | Catalogue card metadata: estimated reading time from the published counts, explicit available-language label, and device-local saved progress / last section from `zivon.progress` + `zivon.reader.position` (read-only, guarded). |
| `frontend/assets/product.css` | Two small metadata colours for the catalogue line. |
| `docs/concepts/track-c-calm-reader.md` | This document. |

Key storage keys (all namespaced, device-local, no PII):

```
zivon.reader.settings  {v,size:"s|m|l",focus,paper:"ruled|plain",tools:"calm|all"}
zivon.reader.position  {v,chapters:{"<course>/<topic>":{section_id,index,title,updated_at}}}
zivon.progress         existing shell record (read only by the catalogue)
```

## 4. Preview

```bash
cd /home/archit-gore/zivon-frontend-tracks/track-c-wt-c1/frontend
python3 -m http.server 8766
# landing:    http://127.0.0.1:8766/
# catalogue:  http://127.0.0.1:8766/catalogue/
# lesson:     http://127.0.0.1:8766/courses/class-10-physics/electricity/
# locales:    .../hi/  .../hi-Latn/
```

There is no build step. `/courses` is an nginx route; locally use
`/catalogue/`.

Try: open a lesson, scroll (the bar sticks under the language bar), open
"Section N of M" for the mini-TOC, use the arrows, open **Aa** and switch
text size, focus mode, plain paper and per-block Ask chips. Reload: settings
and a "Continue: ..." chip persist.

## 5. Content coverage and verification

All generated lesson content is untouched. Verification was run on the
worktree, served at `http://127.0.0.1:8766`.

### 5.1 Source-level

- `git status --short`: only the four allowed asset files (plus this doc).
- `git diff --stat origin/main`: no path under `frontend/courses/`,
  `frontend/catalogue.json`, `frontend/courses.js`, `frontend/hi/`,
  `frontend/hi-Latn/`, `frontend/sitemap.xml`, `frontend/robots.txt`,
  `frontend/audio/`, `factory/`, `pipeline.py`, `scripts/`, `runs/` or
  `sources/`.
- `node --check frontend/assets/zivon.js` and `product.js`: pass.

### 5.2 Rendered content preservation (before = `origin/main` DOM, after = this branch)

Headless Chrome DOM dumps for **all 30 lesson pages** plus `/`, `/catalogue/`,
`/about/`, `/404.html` (37 comparisons). For each page the script compared:

- block-type counts (`data-block-type`),
- `data-element-id` and `data-section-id` sets (before minus after must be empty),
- `data-i18n` count,
- stripped text length of `main.zn-page`,
- check fieldsets, simulation cards and simulation canvases.

**Result: 37/37 pass, 0 failures.** Electricity keeps exactly text 10,
worked_example 13, check 15, diagram 3, reveal 3, simulation 1 (45 blocks);
text length only grows (Electricity English 35,441 -> 36,988; Hindi
35,776 -> 37,297; Hinglish 37,753 -> 39,453). The same holds for every other
lesson. Reader headings and UI labels are additive; no i18n key was changed
or removed.

### 5.3 Console / CSP

Chrome with `Log.enable` + `Runtime.enable` on `/`, `/catalogue/`, `/about/`,
`/404.html`, Electricity and its `/hi/` and `/hi-Latn/` variants:

- no JavaScript exceptions, no console errors, no CSP violations;
- the only network error is the pre-existing `/favicon.ico` 404 on lesson
  pages (they have never linked an icon; the shell pages link
  `favicon.svg` and have no 404). No new 404 was introduced.

### 5.4 Interaction checks (CDP)

- **Checks still work:** selecting an option and pressing Check gives
  "✓ Correct." with the existing `.zn-check-feedback.correct` class.
- **Simulation still draws:** the 480x320 canvas has 6,827 painted pixels.
- **Drawer:** Contents opens the drawer, the current item has
  `aria-current="location"`, Escape closes it.
- **Language bar:** the `hi` chip navigates to `/hi/`, `lang="hi"`, translated
  title; no raw i18n keys are visible (the two regex hits on the Hindi page
  are numeric option text such as "1.6 × 10^19", not keys).
- **Localization of new labels:** `en`, `hi` and `hi-Latn` each render their
  own skip link, section counter, Ask-section label and settings label.
- **Step-through:** a 5-step example starts with 4 steps collapsed; "Next
  step" reveals one (count 1 of 5 -> 2 of 5); "Show all" reveals all 5. All
  `<li>` elements were always in the DOM.
- **Calm tools:** 45 per-block tool containers exist; 0 visible by default;
  45 visible after enabling the setting.
- **Settings persistence:** choosing Large writes
  `zivon.reader.settings`, sets `data-zn-reader-size="l"`.
- **Plain paper:** clearing the rules SVG path and height; turning it off
  redraws (height 30,708 px, path 17,312 chars).
- **Focus mode:** `data-zn-reader-focus="true"`, language bar `display:none`,
  reader sticky offset becomes 0.
- **Reduced motion:** with emulated `prefers-reduced-motion: reduce`, the new
  controls compute `transition: 0s`, `animation: none`.

### 5.5 Accessibility

- First focusable element is the skip link (`href="#zn-lesson-main"`).
- Heading outline now starts `H1` -> `H2` (section) -> `H3` (example): no
  skipped level.
- Every `.zn-section` has `aria-labelledby` to its own `<h2>`.
- New controls are native buttons, checkboxes, details/summary and links;
  minimum height 44 px; the existing global `:focus-visible` outline applies.
- Reader bar does not overlap the sticky language bar: measured at
  scrollY=2200, language bar 0-57 px and reader bar 57-119 px (765 px);
  0-105 and 105-209 at 360 px.
- The section jump offset is measured at runtime
  (`--zn-reader-scroll-offset`) so a jump clears both sticky bars.

### 5.6 Responsive

No horizontal overflow at 320, 360, 500, 765 and 1280 px
(`scrollWidth - innerWidth = -15` at every width). At 1280 px the text column
is 672 px with 10.2 px average Courier Prime advance = **66 characters per
line**; at 500 px body text computes to 18 px with the 36 px row rhythm.

## 6. Performance notes

- **LessonKit:** re-measure is debounced (110 ms desktop, 260 ms on Save-Data
  or `deviceMemory <= 2`), driven by ResizeObserver / font load / `<details>`
  toggle / relevant mutations. An IntersectionObserver pauses drawing while
  the paper is off-screen and redraws when it returns.
- **Plain paper:** `setEnabled(false)` clears the rules SVG and stops drawing;
  it is the default on Save-Data / low-memory devices with no saved choice.
- **No new dependencies, no network, no extra fonts.** The reader adds small
  DOM and a few listeners on an already 1,000-element page; scroll work stays
  the existing rAF-throttled shell handler.
- Reading position writes are debounced (350 ms) and the store is bounded to
  50 chapters.

## 7. Known gaps and risks

1. **Manifest labels are English.** Section headings and the mini-TOC use the
   same titles as the existing drawer, which come from the English manifest.
   New runtime labels are localized en/hi/hi-Latn, but section titles are not
   translated in the generated data today.
2. **Calm mode hides chrome with `display:none`.** The per-block Ask chips are
   shell chrome, not lesson text; every chip stays in the DOM and the setting
   restores all of them. No lesson content is ever hidden with `display:none`.
   Long example steps use the `hidden` attribute as the concept brief allows,
   and every step stays in the DOM.
3. **Step disclosure state is per page load.** It is intentionally not
   persisted: each example starts paced again. Short examples (< 5 steps) are
   never collapsed.
4. **Focus mode hides the app bar and language bar** until it is turned off.
   The reader bar stays, so the setting is always reachable; the voice dock
   and footer are not hidden.
5. **Reading time on catalogue cards is an estimate** from published block,
   check, example and diagram counts (~200 words/minute plus interaction
   time), not a measured word count.
6. **Catalogue progress is read-only and device-local.** It reflects
   `zivon.progress` / `zivon.reader.position` in this browser only; there is no
   server sync on public pages and no account claim.
7. **LessonKit is still full-page.** The guard reduces how often it runs and
   skips off-screen work; it is not an incremental line patcher.
8. **Devanagari fonts.** The bundled faces are Latin-only (pre-existing); Hindi
   falls back to a system font. No font was added or subsetted here.
9. **360 px testing used CDP emulation** because headless Chrome clamps the
   window to about 500 px. 320/360 px were measured through
   `Emulation.setDeviceMetricsOverride`.
10. **No automated Playwright run in this sandbox** (Playwright is installed
    for Python 3.12, but this environment runs Python 3.14). Verification used
    raw CDP plus headless DOM dumps; the repo's Playwright suite still needs a
    run in CI or a Playwright-capable environment.
