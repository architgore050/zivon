# Improvement concept — The Recall Shelf

**Concept name:** The Recall Shelf — *Ask me again.*
**One-line thesis:** A check is not finished when it is marked; the same
question comes back later, at a widening gap, so the student has to pull the
idea out of memory instead of only recognising it on the page.
**Branch:** `frontend-improve/recall-shelf` (independent of the other concept
PRs; one mergeable change from `main`).

![Recall shelf with a due check on desktop](recall-shelf/screenshots/recall-due-desktop.png)

## 1. The gap this closes

**In the current frontend.** Lesson checks are answered once, on the page,
immediately after reading. Nothing brings a check back on a later day. The
shell already knows the student's reading progress and the progress page
already tells a student to "Keep it warm: revisit a check now and then" and to
re-read the sections that are "Needs revision" — but there is no mechanism that
schedules that revisit. Every new lesson starts from zero on the old ideas,
and the checks' question, options, answer and explanation sit idle in the DOM
once the tab is closed. The embedded check is a good first retrieval event;
it is not a memory system.

**In the frontend-agent-library.** The library's UX psychology covers
cognitive load, recognition over recall, Zeigarnik, progressive disclosure and
the design laws — interface perception, not learning science. It says nothing
about retrieval practice, spacing schedules, the testing effect, or how a
learning product should bring a question back after a gap. The Field Notes
doctrine is also silent on review: it covers how a lesson page looks and reads,
not what happens to a check tomorrow.

**The insight beyond both.** The current lesson pages already carry every
ingredient a spaced-review layer needs — stable block ids, concepts, question,
option set, answer index, explanation, the current language, and a
device-local storage precedent. A frontend-owned recall queue can turn
one-shot checks into retrieval practice **without editing a single generated
lesson or the factory pipeline**, and without adding a server, an account, or
a new telemetry stream. The library and the current product both treat the
check as the end of a loop; this concept makes it the first repetition of one.

## 2. Research basis

| # | Claim | Evidence | Source |
|---|---|---|---|
| 1 | Retrieving information from memory produces better long-term retention than restudying the same material (the testing effect). | **[STRONG]** — a large, replicated literature; two early field-defining studies below. | Roediger & Karpicke, *Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention*, Psychological Science (2006), https://doi.org/10.1111/j.1467-9280.2006.01693.x · Karpicke & Roediger, *The Critical Importance of Retrieval for Learning*, Science (2008), https://doi.org/10.1126/science.1152408 |
| 2 | Retrieval practice generally beats restudy; the effect is one of the best-supported learning techniques in the review literature. | **[STRONG]** — meta-analysis and review. | Adesope, Trevisan & Sundararajan, *Rethinking the Use of Tests: A Meta-Analysis of Practice Testing*, Review of Educational Research (2017), https://doi.org/10.3102/0034654316689306 · Dunlosky et al., *Improving Students' Learning With Effective Learning Techniques*, Psychological Science in the Public Interest (2013), https://doi.org/10.1177/1529100612453266 |
| 3 | Spacing repetitions across time produces better long-term recall than massing them; the benefit depends on the retention interval. | **[STRONG]** for spacing in general; **[MODERATE]** for any specific interval ladder (it must match the retention goal and the student's exam date). | Cepeda et al., *Distributed practice in verbal recall tasks: A review and quantitative synthesis*, Psychological Bulletin (2006), https://doi.org/10.1037/0033-2909.132.3.354 · Carpenter, Pan & Butler, *The science of effective learning with spacing and retrieval practice*, Nature Reviews Psychology (2022), https://doi.org/10.1038/s44159-022-00089-1 |
| 4 | Students tend to under-use retrieval and spacing when studying on their own, so a product cannot assume the learner will schedule it. | **[MODERATE]** — survey/self-report evidence. | Karpicke, Butler & Roediger, *Metacognitive strategies in student learning: Do students practise retrieval when they study on their own?*, Memory (2009), https://doi.org/10.1080/09658210802647009 · Bjork, Dunlosky & Kornell, *Self-Regulated Learning: Beliefs, Techniques, and Illusions*, Annual Review of Psychology (2013), https://doi.org/10.1146/annurev-psych-113011-143823 |
| 5 | Retrieval strengthens retention most when it is effortful and followed by feedback, rather than being an effortless re-read. | **[STRONG]** for retrieval + feedback in the general literature; **[WEAK]/[ASSUMPTION]** for how strongly an "answer from memory, then open the explanation" card in this product behaves. | Roediger & Butler, *The critical role of retrieval practice in long-term retention*, Trends in Cognitive Sciences (2011), https://doi.org/10.1016/j.tics.2010.09.003 · Carpenter, Pan & Butler (2022), above |
| 6 | Mixing different topics/lessons in a review session can help discrimination between ideas (interleaving). The shelf naturally mixes cards by due date across chapters. | **[WEAK]/[ASSUMPTION]** for this feature — the shelf is not a designed interleaving schedule; we make no claim it produces an interleaving benefit, only that it does not require a student to stay in one chapter. | Kornell & Bjork, *Learning Concepts and Categories: Is Spacing the "Enemy of Induction"?*, Psychological Science (2008), https://doi.org/10.1111/j.1467-9280.2008.02127.x |

**What we deliberately do not claim.** No claim that the exact ladder
(`1, 3, 7, 16, 35, 60` days; `10` minutes after a miss) is optimal for CBSE
Class 10 students; it is a simple expanding schedule consistent with the
direction of the spacing literature, and it is stored per card so it can be
changed or learned from later. No claim of neurological mechanism, no
brain-training language, no promise of marks. This is retrieval practice and
feedback with a calendar, nothing more.

## 3. What changes (exact)

All changes are frontend-owned and additive. No generated lesson HTML, no
factory code, no backend route, no new dependency, no new network call.

| File | Change |
|---|---|
| `frontend/assets/zivon.js` | New **section 8b, `ZivonRecall`**: reads an answered `.zn-check` after the normal check flow (question, options, correct option position, numeric answer, explanation, language, topic/section/block); stores a compact card in `localStorage["zivon.recall"]`; schedules the card (1/3/7/16/35/60 days, 10 min after a miss); renders the recall dialog and answers; updates the app-bar count and end-of-lesson row. `wireCheck` calls `ZivonRecall.captureAttempt` after its existing feedback + event; `buildLessonAppBar` adds the Recall button; `buildLessonNextSteps` adds the recall row; `WIPE_LOCAL_KEYS` adds `zivon.recall` so **Clear my data** removes it. |
| `frontend/assets/zivon.css` | Styles for `.zn-recall-toggle`, the count badge, the end-of-lesson row, and the `.zn-recall-sheet` dialog (paper-light sheet, ink rule, flat, base Field Notes identity — no §10 ruled grid, no tape, no handwriting in shell chrome). 44 px buttons/close, visible focus rings from the shared `:focus-visible` rule, no animation, no shadow, no gradient. |
| `frontend/privacy/index.html` | Adds one plain-language table row: **Reading progress & recall** — chapter/section progress, saved sections and a copy of answered lesson checks kept in this browser; no account identity, no typed answers; cleared by **Clear my data**. |
| `docs/specs/frontend/lesson-shell.md` | New §13 documents the region, capture, schedule, states, privacy and tests; storage table and tests updated. |
| `docs/specs/frontend/shell-injection.md` | Storage list and lesson-shell step updated with `zivon.recall`. |
| `testing/frontend/test_recall_shelf.py` | New key-free static + headless-Chromium tests (see §8). |

### How it behaves

1. A student answers any lesson check as before. The check's own feedback,
   retry behaviour, `EVT-check_answered` event and progress record are
   untouched. After the attempt, the shell quietly keeps a card:
   `{id: "<course>/<topic>:<block_id>", question, options, answer_index,
   answer, explanation, lang, topic_title, topic_path, section_id,
   concept_id, attempts, last_result, stage, due_at, ...}`. Text is capped so
   the store stays small; at most 120 cards are kept (oldest dropped).
2. The app-bar **Recall** button gains a count when something is due. The end
   of the lesson also has a live row: "Review N due checks" or "Open the recall
   shelf" with a one-line status ("Nothing due yet. Next recall: tomorrow.").
3. Opening it shows the **Ask me again.** dialog. Due cards are answered from
   memory: options are shown without the answer, the explanation is hidden
   until after the check. Correct → the card moves out to 3 days, then 7, 16,
   35, 60; wrong → it resets and returns in 10 minutes, with the correct answer
   and the stored explanation shown. Nothing is seeded from checks the student
   never answered.
4. All empty/error states are honest: no cards yet, nothing due right now, or
   storage blocked ("The shelf is off in this browser."). The lesson and its
   checks still work in every one of those states.

### What the student sees (screenshots in this folder)

| Screenshot | What it proves |
|---|---|
| `recall-shelf/screenshots/recall-empty-desktop.png` | First-open state: no cards yet, no invented due items. |
| `recall-shelf/screenshots/recall-due-desktop.png` | Due card in the dialog on desktop; app-bar count; explanation hidden before answering. |
| `recall-shelf/screenshots/recall-answered-desktop.png` | After answering in the shelf: feedback, the answer, the explanation, and the next interval. |
| `recall-shelf/screenshots/recall-due-mobile.png` | Same due card at 390 × 844; one-column layout, no overflow. |
| `recall-shelf/screenshots/recall-nextsteps-desktop.png` | End-of-lesson row with a live due count and status. |
| `recall-shelf/screenshots/recall-mobile-page.png` | App bar at 390 px with Recall beside Contents and Ask. |
| `recall-shelf/screenshots/recall-blocked-mobile.png` | Storage-blocked copy (simulated) — honest failure state. |

## 4. Design rationale and library application

The shell follows the existing doctrine split (`docs/frontend/design-doctrine.md`
§0, §10): the lesson body stays a ruled notebook page; shell chrome uses the
base Field Notes identity (Bricolage Grotesque controls, Courier Prime notes,
paper / paper-light, ink rules, one pen-blue accent for "where you are"). The
dialog is a **paper slip over the page** — flat, 2 px ink rule under its header,
no shadow, no gradient, no rounded "assistant" card. That keeps it inside the
already-confirmed visual identity rather than introducing an app-modern look.

Library principles applied (frontend-agent-library):

- **Recognition over recall / progressive disclosure** (design laws) — the
  shell adds one button and one dialog, not a permanent dashboard; the count
  is the only standing signal. The recall *content* is deliberately the
  opposite: the answer is hidden so the student generates it (retrieval), then
  feedback is revealed in one step.
- **Feedback is immediate, proportional and near the action** (UX fundamentals
  §3.3): the "Next recall: …" sentence sits in the same card as the result.
- **Cognitive load** (UX fundamentals §3.4; design laws §3.18): at most 8 due
  cards are shown at once; each card is one question and one check action; the
  rest of the shelf is counted, not dumped.
- **Peak-end** (design laws §3.20): the end-of-lesson block — the last thing a
  student sees — is where the next step lives, including the recall row, so
  the lesson closes with a concrete return point instead of a dead end.
- **Honesty is a design constraint**: no fake "you're behind" badges, no
  streaks, no loss framing, no dark patterns. A missed check simply says "Next
  recall: …". Closing is always available; nothing nags.

## 5. Expected effects and limitations

**Expected (to verify, not assumed as fact).**

- More checks revisited after the lesson → more retrieval events per concept
  than the current one-pass page produces. This is the mechanism the
  retrieval-practice literature says matters.
- Because the card is answered from memory and only then shows the answer and
  explanation, a correct recall should be more informative than re-reading
  the paragraph; a miss gives immediate corrective feedback.
- Low implementation cost: no pipeline change, no network, no account. The
  same layer works on any lesson whose checks follow the kit contract.

**Limitations / honest caveats.**

- **Device-local only.** Cards do not follow a student to another device or
  browser, and clearing browser data removes them. Clearing data via the
  privacy page removes them by design (`WIPE_LOCAL_KEYS`). This is a guest-first
  prototype feature, not a synced learning record.
- **Only answered checks enter the shelf.** A student who reads but never
  answers the embedded checks gets the honest empty state. We do not seed
  cards from un-attempted checks (that would be a different product decision).
- **Self-contained text, not a generated question bank.** Cards are copies of
  the check's text in the language in which it was answered. Switching the
  lesson language does not retranslate stored cards; the card carries a `lang`
  attribute and the limitation is visible in the mixed-language case.
- **The interval ladder is a heuristic** (see §2). A student with an exam in
  two days does not get an exam-aware schedule; due dates are relative days,
  not calendar-aware. A later version could compress intervals toward a
  declared exam date (needs a product decision).
- **No server-side measurement yet.** The feature deliberately adds no
  telemetry. Learning effects cannot be measured in production without an
  explicit, consent-respecting measurement plan (below).
- **Performance:** negligible load-time cost; capture runs only on a check
  attempt and is wrapped in try/catch. The dialog renders only on open. Store
  is capped at 120 cards; each card's text is capped. No effect on the ruled
  page layout because the shelf mounts outside `.zn-page` and uses
  `data-ruled-skip`.
- **Not a replacement for practice/tests.** It revisits the existing checks;
  it does not create new items, adaptive difficulty, or graded scores.

## 6. Measurement plan (how we would know later)

All of these require adding explicit, consent-respecting events or a small
opt-in pilot; none is claimed today.

- **Usage:** % of lesson visitors who open the shelf; % of due cards answered
  per session; distribution of shelf stage advances; return rate within 1/3/7
  days (measured locally first; server aggregation only after a logging-map
  addition like `frontend.recall_opened` / `frontend.recall_answered` with a
  privacy review — not added in this PR).
- **Learning proxy:** first-try accuracy on a check at recall stage 1 vs
  stage 2/3; accuracy on later practice items for chapters with ≥1 recall
  answer vs matched chapters without (quasi-experimental; confounded by
  motivation — label as descriptive, not causal).
- **Guardrail:** lesson completion and check completion must not fall; shelf
  must not increase page errors or storage errors; the empty/blocked states
  must stay reachable.
- **How to test without accounts:** a 4-week opt-in classroom pilot with the
  class's own devices and the existing post-lesson consent language could
  export aggregate, non-identifying counts; legal/privacy review first. The
  product's child-data rules apply.
- **Falsification:** if the shelf shows due cards but students answer few and
  later first-try accuracy does not improve, the feature is not earning its
  place; the fallback is simply to remove the Recall trigger (the store and
  CSS are inert without the JS module).

## 7. Pipeline changes needed later (optional, not required now)

- **None for the core feature.** It reads the existing `.zn-check` markup
  (`legend`, `.zn-opt`, `data-answer-index`, `data-answer`, `.zn-check-why`)
  and `section.zn-section[data-section-id]` / block ids; those are kit
  contracts. It stores the text it sees, so no generated output changes.
- **Translation follow-up:** add the new `ui.shell.recall*` keys to the
  per-lesson i18n bundle generation (same follow-up as the existing
  `ui.shell.*` shell strings). Until then the shell chrome shows the reviewed
  English fallback; card text stays in the language it was answered in.
- **Optional future enhancements (separate decisions, not in this PR):**
  1. Seed the shelf from a generated `questions` extract instead of DOM text
     (would let cards be available before a check is answered and allow
     per-option feedback), requiring a pipeline field.
  2. Sync cards to the account progress store (`/app/progress`) — needs a
     backend contract and privacy review; device-local is the honest default.
  3. Exam-date-aware interval compression — needs a product decision and a
     student-entered date.
  4. Add an explicit "fresh check" index at `/review` so a student can find
     the shelf without opening a lesson — needs a route, nginx/Dockerfile and
     tests. Today the shelf is reachable from any lesson's app bar and its
     end-of-lesson block.

## 8. Preservation, accessibility and verification evidence

**Preservation.** The generated lesson HTML, `page.js`, `manifest.json`,
i18n bundles, CSS cascade for existing blocks, the check's own feedback
strings, progress and bookmark stores, voice consent and read-aloud paths are
not modified. The shell additions mount outside `.zn-page`, are marked
`data-ruled-skip`, and fail closed (each step wrapped; capture is guarded and
try/catch). JS-off lessons remain fully readable. With `localStorage` blocked,
capture is a no-op and the shelf shows its "shelf is off" state.

**Accessibility (WCAG 2.2 AA focus).**

- Native `<dialog>` with `aria-labelledby` ("Ask me again.") and
  `aria-describedby`; Esc, Close, and backdrop click all close it; focus is
  moved to Close on open and returned to the trigger on close (verified in
  headless Chromium: opening via the app bar focuses `.zn-recall-close`,
  Esc closes, focus returns to `#zn-recall-toggle`).
- Each card's option group is a `role="radiogroup"` labelled by the question;
  native radios are keyboard-operable; the numeric field has `inputmode="decimal"`
  and an accessible label; the Check button is a native button.
- Feedback and summary use `aria-live="polite"`; correctness is carried by
  words ("✓ Correct." / "✗ Not yet.") and text, never colour alone.
- Targets: 44 px app-bar and Check/Close controls, 40 px option rows; the
  shared 3 px pen-blue `:focus-visible` ring applies; contrast uses the
  existing tokens (ink 13.7:1 on paper, 15:1 on paper-light; graphite 5.8:1 on
  paper, 6.3:1 on paper-light).
- Reduced motion: no animation or transition is added; nothing needs a
  variant.
- Responsive: dialog width `min(38rem, calc(100vw - 1.5rem))` and a 390 px
  layout measured at 352 px wide with zero horizontal overflow; the app bar
  wraps if needed.

**Performance (weak Android).** No new network request, no fetch on load, no
image/font, no timers or observers. Work happens only on a check answer
(JSON parse/build of a small object) and on opening the shelf (≤8 cards
rendered). The store is bounded at 120 cards; unused code paths are skipped on
non-lesson pages. Measured: `zivon.js` 279.5 KB raw / 71,990 B gzip on `main`
→ 308.0 KB raw / 78,834 B gzip here (+6,844 B gzip, still under the 150 KB
first-party shell soft budget); `zivon.css` 55.2 KB raw / 13,451 B gzip →
62.0 KB raw / 14,386 B gzip (+935 B gzip, under the 50 KB CSS soft budget).

**Tests.** `testing/frontend/test_recall_shelf.py` (key-free, offline) covers
static contracts and a headless-Chromium run of a fixture lesson: capture and
storage shape, one-day and ten-minute scheduling, due / nothing-due / empty /
storage-blocked states, correct and wrong review, numeric review, Esc and
Close focus return, 360-390 px overflow, clean console, and the clear-data key
list containing `zivon.recall`. The existing
`testing/frontend/test_lesson_shell.py`, `test_behaviour_layer.py` and
`test_shell.py` suites are kept passing (check feedback strings unchanged).
Run locally:

```bash
python3 -m pytest testing/frontend/test_recall_shelf.py -q   # needs Playwright Chromium
node --check frontend/assets/zivon.js
```

Local run in the isolated clone (Playwright 1.66.0 + Chromium):
`test_recall_shelf.py` — **12 passed**; `test_behaviour_layer.py`,
`test_lesson_shell.py`, `test_shell.py`, `test_frontend_features.py`,
`test_wave_e2_complete.py`, `test_app_progress_sync.py`,
`test_voice_dock_ledger.py` + `test_recall_shelf.py` — **102 passed**. Six
other modules in `testing/frontend/` (`test_app_pages_layout.py`,
`test_perf_budget.py`, `test_practice_layout.py`, `test_speaking_pages_layout.py`,
`test_swot_pages_layout.py`, `test_tests_layout.py`) could not be collected
here because the backend Python dependencies (`fastapi`) are not installed in
this environment; they are untouched by this PR and run in CI.

**Local QA artifacts (headless Chrome, 127.0.0.1 static server).** The
screenshots in `recall-shelf/screenshots/` were captured at 1440 × 900 and
390 × 844 from `frontend/courses/class-9-physics/how-forces-affect-motion/`
served by `python3 -m http.server`. Preview commands:

```bash
cd frontend
python3 -m http.server 8811 --bind 127.0.0.1
# desktop / mobile shell screenshots
/usr/bin/google-chrome --headless=new --no-sandbox --disable-gpu \
  --screenshot=/tmp/recall.png --window-size=1440,900 \
  http://127.0.0.1:8811/courses/class-9-physics/how-forces-affect-motion/
```

For the interactive states: set `localStorage["zivon.consent"] = "declined"`
in DevTools, answer a check, then open **Recall** in the app bar (or scroll to
"What next?" at the end).

**Known gaps.** Device-local only; no sync; no exam-date awareness; no
translated shell strings yet; no server-side event for recall (deliberate);
"Recall" works without a voice consent, as reading does.
