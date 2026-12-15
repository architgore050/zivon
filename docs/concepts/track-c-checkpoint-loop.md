# Track C - Checkpoint Loop

**Concept:** active recall + spaced mastery, layered onto the generated lesson pages.
**Branch:** `concept/track-c-checkpoint-loop`
**Scope:** in-place improvement of the current frontend. No lesson text, block, page or
pipeline output is removed or rewritten.

## Direction and rationale

A Zivon lesson is a long read with checks scattered through it. The checks mark an
answer and explain it, but the page forgets the learner the moment it closes: nothing
comes back, nothing notices that an answer was a lucky guess, and nothing asks the
learner to put the idea in their own words. The Checkpoint Loop turns that one-shot
interaction into a small, calm loop:

1. say how sure you are **before** checking (calibration),
2. answer and get the explanation (elaborated feedback),
3. optionally explain it back in one line (self-explanation),
4. let the idea return on an expanding schedule (spacing),
5. mix earlier ideas back in at section boundaries (interleaving),
6. end with a mastery summary and next review date - not a streak.

It is deliberately quiet: no points, streaks, loss framing, countdowns or red badges.
The learner is a school student, often on a weak phone, and all of this stays on the
device. It never removes or rewrites content: with JavaScript off the page is exactly
the generated page, and with it on the loop only adds controls and cards around the
existing checks.

## Principles and sources

| Principle | What the loop does | Source (from the Track C audit's research notes) |
|---|---|---|
| Retrieval practice | Every check is answered, then scheduled for recall instead of re-reading. | Roediger & Karpicke, 2006, *Psychological Science* 17(3), [10.1111/j.1467-9280.2006.01693.x](https://doi.org/10.1111/j.1467-9280.2006.01693.x); Karpicke & Blunt, 2011, *Science*, [10.1126/science.1199327](https://doi.org/10.1126/science.1199327) |
| Spacing | Expanding intervals 1, 3, 7, 21 days; a missed idea returns in minutes, not days. | Cepeda et al., 2006, *Psychological Bulletin*, [10.1037/0033-2909.132.3.354](https://doi.org/10.1037/0033-2909.132.3.354); Cepeda et al., 2008, [10.1111/j.1467-9280.2008.02209.x](https://doi.org/10.1111/j.1467-9280.2008.02209.x); Dunlosky et al., 2013, [10.1177/1529100612453266](https://doi.org/10.1177/1529100612453266) |
| Interleaving | After a miss, 1-2 earlier checks are re-asked at the next section boundary (max 4 per page). | Rohrer & Taylor, 2007, *Instructional Science*, [10.1007/s11251-007-9015-8](https://doi.org/10.1007/s11251-007-9015-8); Rohrer & Taylor, 2009, [10.1002/acp.1598](https://doi.org/10.1002/acp.1598) |
| Elaborated feedback | The existing `Why?` explanation opens after an attempt; feedback follows the attempt. | Pashler et al., 2005, *JEP:LMC*, [10.1037/0278-7393.31.1.3](https://doi.org/10.1037/0278-7393.31.1.3); Hattie & Timperley, 2007, *Review of Educational Research*, [10.3102/003465430298487](https://doi.org/10.3102/003465430298487) |
| Calibration | A two-button confidence control (Sure / Not sure) before checking, weighted into the schedule and named honestly afterwards ("You were sure and wrong - that's the useful one."). | Koriat & Bjork, 2005, *JEP:LMC*, [10.1037/0278-7393.31.2.187](https://doi.org/10.1037/0278-7393.31.2.187); Karpicke, Butler & Roediger, 2009, *Memory*, [10.1080/09658210802647009](https://doi.org/10.1080/09658210802647009) |
| Self-explanation | An optional one-line "Explain it back", saved locally, never blocking progress. | Chi et al., 1989, *Cognitive Science*, [10.1207/s15516709cog1302_1](https://doi.org/10.1207/s15516709cog1302_1); Chi et al., 1994, [10.1207/s15516709cog1803_3](https://doi.org/10.1207/s15516709cog1803_3) |

Wellbeing and accessibility follow the project doctrine: WCAG 2.2 AA target sizes and
contrast, `prefers-reduced-motion`, no dark patterns, and child-appropriate data
minimisation ([UNICEF AI for children guidance](https://www.unicef.org/globalinsight/reports/policy-guidance-ai-children)).

## What changed (file map)

| File | Change |
|---|---|
| `frontend/assets/zivon.js` | New section 11 `ZivonCheckpoints` (engine, confidence, calibration, explain-back, due card, review clones, interleaving, mastery summary, settings, export/clear). Hooked into the `DOMContentLoaded` boot after `ZivonShell.mount()`. `zivon.checkpoints.v1` added to the privacy-page device-wipe key list. |
| `frontend/assets/zivon.css` | New `§10 Checkpoint Loop` block (~280 lines): cards, confidence segmented control, calibration/explain rows, review items, mastery chips, settings, responsive rules. Scoped to the injected `.zn-cp-*` classes only. |
| `frontend/assets/product.js` | Read-only `initReviewStrip()`: reads `zivon.checkpoints.v1`, groups due checks by lesson, resolves titles/links through `window.ZIVON_COURSES`, renders the catalogue strip. Guarded storage access, no writes, no network. |
| `frontend/assets/product.css` | Styles for the reviews-due strip. |
| `frontend/catalogue/index.html` | Hidden `[data-review-strip]` placeholder (the no-JS page is unchanged) and asset query bump for the changed CSS/JS. |

No generated file was touched: `frontend/courses/**`, `catalogue.json`, `courses.js`,
`hi/`, `hi-Latn/`, `sitemap.xml`, `robots.txt`, `audio/`, `factory/`, `pipeline.py`,
`scripts/`, `runs/` and `sources/` are untouched.

## How it works

### 1. Checkpoint engine
`cpAttach()` runs on each existing `.zn-check` fieldset after `wireCheck()`. It does not
replace the existing marking logic: it reads the `data-attempts` / `data-check-state`
that `wireCheck` writes and records `{lesson, check, section, concept, correct,
attempts, confidence, lastSeen, dueAt, intervalDays, streak, wrongCount}`. Section ids
come from the surrounding `[data-section-id]` marker (document-order fallback), so no
markup change is needed. Correct answers move through 1, 3, 7 and 21 days; "Not sure"
pulls the next interval back one step; a wrong answer resets the streak and returns in
10 minutes.

### 2. Confidence before answering
A compact `Sure` / `Not sure` group is inserted before the existing Check button
(`aria-pressed`, native buttons). After the attempt a calibration line is written next
to the existing `aria-live` feedback.

### 3. Elaborated feedback
After an attempt the loop inserts an optional one-line "Explain it back" input with a
Save button (status via `aria-live`) and opens the existing `.zn-check-why` details.
Nothing blocks the Check button or the lesson.

### 4. Spaced review queue
- A calm due card near the top shows `N due in this lesson`, plus `N more due in other
  chapters` linking to the catalogue.
- "Review now" opens an inline review region that clones due checks. Clones have ids
  and element ids stripped, radio/input names suffixed, feedback reset, and are wired
  with the same `wireCheck` + `cpAttach` path, so originals are never disturbed.
- After a miss, an interleaved "One from earlier" card with 1-2 earlier checks is
  inserted before the next section marker (one card per boundary, max 4 items).
- The catalogue reads the same device-local store and shows a "Reviews due" strip
  linking to the affected chapters (English shell pages, via `product.js`).

### 5. End-of-lesson mastery summary
A card before "What next?" lists one chip per `data-concept-id` with a text status
(`Secure` / `Shaky` / `New` + seen/total), the next review date, Export and Clear
buttons, and the line "Saved on this device only. No account, no upload."

### 6. Review settings
A native `<details>` disclosure holds the spaced-interval on/off switch (persisted) and
a second clear action. Turning intervals off pauses due counts but keeps the answers.

### 7. Accessibility
All controls are native buttons/inputs/checkbox/details, at least 44px tall,
keyboard operable, with visible focus. The review region is labelled, focus moves to
the first control on open and returns to the trigger on Escape/Done. Feedback and
status text use `aria-live`. No new heading levels are skipped: injected titles are
`h2` inside the page's existing h1/h2/h3 outline. Reduced motion is respected by the
global stylesheet rule and by the scroll-into-view choice.

## Preview

```bash
cd frontend
python3 -m http.server 8767
```

- Site: <http://127.0.0.1:8767/>
- Catalogue (local path; production serves it at `/courses`): <http://127.0.0.1:8767/catalogue/>
- Lesson: <http://127.0.0.1:8767/courses/class-10-physics/electricity/>
- Locales: append `hi/` or `hi-Latn/`.

Try: answer a check wrong, choose "Sure" first, read the calibration line and the
opened explanation, save an "Explain it back" line, then use the due card or the
interleaved card at the next section. The end card shows chips, next date, Export and
Clear; the catalogue strip appears once a checkpoint is due.

## Content coverage and verification

Verification used `python3 -m http.server 8767` in this worktree plus headless Chrome
(`--headless=new --dump-dom`, stderr console capture) and Playwright (real 360px
viewport, keyboard, reduced motion) from a temp script outside the repo.

- **Content preservation:** a metrics script compared `git show origin/main:<path>`
  with the worktree for all 30 lesson pages: block-type counts, `data-element-id` and
  `data-section-id` sets, `data-i18n` count and stripped text length. Totals before and
  after are identical (1311 blocks, 528 checks, 327 text, 258 worked examples, 81
  diagrams, 87 reveals, 30 simulations, 9963 `data-i18n`, 852,844 text chars). Lesson
  files are untouched by design.
- **All pages:** 30/30 lesson pages (10 topics x en/hi/hi-Latn) load with HTTP 200, no
  console/page errors, no non-favicon 404s, every `.zn-check` attached and the end card
  present. Shell pages `/`, `/catalogue/`, `/about/`, `/404.html`, `/method/`,
  `/pricing/`, `/terms/`, `/contact/`, `/status/`, `/privacy/` and a class hub load with
  no CSP or JS errors.
- **Behaviour (46/46 Playwright checks):** in all three locales a check still answers,
  feedback/explanation/explain input appear, and the checkpoint is stored; no raw
  `data-i18n` keys remain; the simulation canvas still paints; drawer opens/closes via
  Escape; the language bar has 3 chips with one selected; switching en -> hi navigates
  and sets `lang`. Review mode renders 2 clones for 2 due checks, has no duplicate DOM
  ids, moves focus to the first control and closes on Escape. A miss injects an
  interleaved card before the next section. No horizontal overflow at 360, 765 or
  1280px, visible controls are >= 44px, confidence toggles with Enter and shows a 3px
  focus ring, reduced motion yields `0s` transitions, blocked storage still answers
  and shows the honest note, and the catalogue strip lists both seeded chapters.
- **Storage:** verified `zivon.checkpoints.v1` entries after attempts (attempts,
  confidence, correct, section, due date), explain text persistence, interval toggle,
  two-step clear (`localStorage.getItem` returns `null`), export download
  (`zivon-checkpoints-YYYY-MM-DD.json`), and the blocked-storage fallback.
- **Diff:** `git status` shows only the five allowed shell/asset files; no forbidden
  path appears in `git diff --stat origin/main`.

## Privacy and storage

- One namespaced key: `localStorage["zivon.checkpoints.v1"]`:
  `{v:1, updatedAt, settings:{intervals}, checks:{"<course>/<topic>::<check-id>": {...}},
  explanations:{"<course>/<topic>::<check-id>": {text, ts}}}`.
- No network calls, no analytics, no PII; a learner's "explain it back" line is free
  text they chose to type and stays on the device.
- Every read/write is guarded. When storage is blocked the loop works for the visit in
  memory and the card says the reviews will not be kept.
- Clear is two-step and offline-capable; Export downloads JSON (or shows a copyable
  textarea if a download is unavailable). The privacy page's device wipe also removes
  the key (`WIPE_LOCAL_KEYS`).
- No accounts, no cross-device sync, no server-side mastery claim.

## Known gaps and risks

- Cross-lesson review is a **pointer strip**, not a portable question bank: review mode
  can only clone checks that exist on the current page. Storing question snapshots for
  every lesson would duplicate content and grow storage, so it was not done.
- Review clones are transient. A language switch or reload disposes them; the stored
  record survives and the check can be reviewed again.
- Interleaving is triggered by new attempts (not by the initial due backlog, which the
  due card covers), and is capped at 4 items per page load.
- Due dates use the device clock; a wrong clock shifts the schedule. There is no server
  time on lesson pages.
- Data is per browser/device and disappears with site data; the UI says so rather than
  implying an account.
- The mastery status is a three-state heuristic (new/shaky/secure) based on the latest
  attempt and due state, not an IRT mastery estimate.
- Verification is on desktop headless Chrome/Playwright; the weak-Android CPU profile
  was not re-run. The loop adds no observers and only clones on demand, but it has not
  been profiled on a throttled phone.
- `product.js` reads storage only when the catalogue loads; another tab's new
  checkpoints need a refresh.
- The bundled fonts remain Latin-only, so Devanagari still falls back to a system face
  (pre-existing; unchanged here).
