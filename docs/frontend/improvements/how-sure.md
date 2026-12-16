# Improvement concept — How sure? *Check yourself honestly.*

**Concept name:** How sure? — confidence, a held-back explanation, and a second look.
**One-line thesis:** A right answer you were unsure about and a wrong answer you
were sure about are different events; asking one optional question — *how sure
are you?* — lets the page change its feedback, keep the explanation out of
reach until you commit, and open the help after a second miss instead of
leaving a student to keep guessing alone.
**Branch:** `frontend-improve/how-sure` (independent of the other concept PRs;
one mergeable change from `main`).

![Confidence row and calibrated feedback on a check](how-sure/screenshots/check-confidence-desktop.png)

## 1. The gap this closes

**In the current frontend.** A check card gives "✓ Correct." or "✗ Not yet -
try again." and a `Why?` `<details>` that is **readable before the student has
answered** — the explanation is sitting in the DOM, one tap away, while the
question is still on screen. Retry is allowed, but after a wrong answer the
page says nothing about *how* the student arrived at it: a confident miss and
a lucky guess get the same sentence. After a second miss, nothing opens; the
student has to remember that `Why?` exists. At the end of the lesson, the
"What next?" block says only what is coming soon; it never reflects what the
checks in this session actually showed. The check is a right/wrong gate, not a
feedback loop.

**In the frontend-agent-library.** The library's UX psychology covers cognitive
load, progressive disclosure, feedback timing and design laws, but it has no
account of metacognition, confidence calibration, the hypercorrection effect,
errorful generation, or how help-seeking works in a tutoring system. Feedback
is treated as interface feedback ("did my click register?"), not as
instructional feedback ("what should I do differently now?").

**The insight beyond both.** The generated lesson already carries the two
things this loop needs and never uses together: **a committed-answer gate**
(the check must be answered before feedback) and **an authored explanation**
(`Why?`). A small change to the shared kit (`wireCheck`) can (1) stop the
explanation leaking before the attempt, (2) ask an optional one-tap confidence
question after the student picks an answer, (3) let the feedback sentence
respond to that confidence, (4) open the explanation after a second miss, and
(5) show a plain session line at the end. No content changes, no pipeline
edit, no storage, no network, no account, no score. The factory's content is
untouched; the learning loop around it gets a feedback sense.

## 2. Research basis

| # | Claim | Evidence | Source |
|---|---|---|---|
| 1 | Learners' monitoring of their own knowledge is often biased; self-regulated study depends on beliefs and judgements that can be inaccurate. A simple judgement prompt makes the monitoring explicit. | **[STRONG]** for the general finding (metacognitive illusions); **[MODERATE]** for a one-tap 3-level prompt improving calibration by itself. | Bjork, Dunlosky & Kornell, *Self-Regulated Learning: Beliefs, Techniques, and Illusions*, Annual Review of Psychology (2013), https://doi.org/10.1146/annurev-psych-113011-143823 · Karpicke, Butler & Roediger, *Metacognitive strategies in student learning*, Memory (2009), https://doi.org/10.1080/09658210802647009 |
| 2 | Errors made with high confidence are especially likely to be corrected when feedback arrives ("hypercorrection"); the effect has been observed in children too. This is why a **sure miss** should be flagged for a slower read, not treated like any other miss. | **[MODERATE]** — robust laboratory effect; classroom size varies. | Butterfield & Metcalfe, *Errors committed with high confidence are hypercorrected*, Journal of Experimental Psychology: Learning, Memory, and Cognition (2001), https://doi.org/10.1037/0278-7393.27.6.1491 · Metcalfe & Finn, *Hypercorrection of high confidence errors in children*, Learning and Instruction (2012), https://doi.org/10.1016/j.learninstruc.2011.10.004 |
| 3 | Feedback that is surprising (e.g. a confident error) can be remembered better than expected feedback. | **[MODERATE]** | Fazio & Marsh, *Surprising feedback improves later memory*, Psychonomic Bulletin & Review (2009), https://doi.org/10.3758/pbr.16.1.88 |
| 4 | Unsuccessful retrieval attempts followed by feedback can enhance later learning ("errorful generation" / pretesting); a wrong first try is not wasted. | **[MODERATE]** — laboratory evidence; generalization depends on feedback quality. | Kornell, Hays & Bjork, *Unsuccessful retrieval attempts enhance subsequent learning*, JEP:LMC (2009), https://doi.org/10.1037/a0015729 · Richland, Kornell & Kao, *The pretesting effect: Do unsuccessful retrieval attempts enhance learning?*, JEP:Applied (2009), https://doi.org/10.1037/a0016496 |
| 5 | Retrieval effort before feedback strengthens retention more than seeing the answer immediately. | **[STRONG]** | Roediger & Karpicke, *Test-Enhanced Learning*, Psychological Science (2006), https://doi.org/10.1111/j.1467-9280.2006.01693.x · Karpicke & Roediger, *The Critical Importance of Retrieval for Learning*, Science (2008), https://doi.org/10.1126/science.1152408 |
| 6 | Formative feedback is powerful but its effect depends on type and timing; feedback that explains the reasoning ("elaborated") is more useful than right/wrong alone. | **[STRONG]** for "feedback matters"; **[MODERATE]** for "elaborated beats simple in every case" — effects vary. | Hattie & Timperley, *The Power of Feedback*, Review of Educational Research (2007), https://doi.org/10.3102/003465430298487 · Shute, *Focus on Formative Feedback*, Review of Educational Research (2008), https://doi.org/10.3102/0034654307313795 · Wisniewski, Zierer & Hattie, *The Power of Feedback Revisited: A Meta-Analysis of Educational Feedback Research*, Frontiers in Psychology (2020), https://doi.org/10.3389/fpsyg.2019.03087 |
| 7 | In interactive learning environments, help-seeking is a skill students often under-use or use poorly; well-timed, non-punitive help can be designed into the interface. | **[MODERATE]** | Aleven, Stahl, Schworm, Fischer & Wallach, *Help Seeking and Help Design in Interactive Learning Environments*, Review of Educational Research (2003), https://doi.org/10.3102/00346543073003277 |

**What we do not claim.** No claim that a 3-level confidence tap is a
calibrated probability, that it will raise marks, or that the exact sentences
change behaviour in a measured way. It is an optional reflection prompt and a
feedback routing rule. No neuroscience mechanism is asserted ("your brain
lights up" is not evidence). The hypercorrection and pretesting findings are
laboratory effects with uncertain magnitude in a real Class 10 classroom; the
feature is designed so that it is harmless if the confidence tap is ignored.

## 3. What changes (exact)

All changes are frontend-owned and additive. No generated lesson HTML, no
factory code, no backend route, no new storage, no new network call, no new
dependency.

| File | Change |
|---|---|
| `frontend/assets/zivon.js` | `wireCheck` (the shared kit's check runtime) now: (a) keeps the authored `details.zn-check-why` hidden until the first Check, then visible but collapsed, and opens it automatically on a second miss; (b) after the student picks an answer or types a number, reveals an optional `.zn-sure` radiogroup ("How sure are you?" — Not sure / Think so / Sure) inserted before the Check button; (c) appends a short calibration sentence to the existing feedback **only when** a confidence was chosen (the base `✓ Correct.` / `✗ Not yet - try again.` text is unchanged); (d) after a second miss without a confidence tap, appends a hint that the explanation is open; (e) tallies the session per check (first-try right, first confidence-rated attempt) and fills `#zn-check-summary` in the end-of-lesson block. |
| `frontend/assets/zivon.css` | `.zn-sure`, `.zn-sure-row`, `.zn-sure-opt` (40 px targets, ink-fill selected state, Bricolage, shared focus ring) and `.zn-next-checks` (session summary line). No shadow/gradient/animation; base tokens only. |
| `frontend/method/index.html` | Public Method copy ("Ask the student to retrieve") now states the real behaviour: you can tap how sure you are, a sure miss is flagged for a slower read, the explanation stays closed until you commit, and it opens after a second miss. |
| `docs/specs/frontend/spec.md` | §5 check row and §10 accessibility list include the confidence radiogroup, the explanation gate, auto-open, and the session line. |
| `docs/frontend/improvements/how-sure.md` | This document. |
| `testing/frontend/test_how_sure.py` | New key-free static + headless-Chromium tests (see §8). |

### How the student experiences it

1. A check card looks exactly as it does today — question, options, Check,
   and **no visible explanation**. `Why?` is not focusable or readable until
   the first Check.
2. After picking an option (or typing a number), a quiet row appears:
   **How sure are you?** `Not sure` · `Think so` · `Sure`. It is optional;
   Check works with or without it. Changing the chosen answer resets the
   confidence tap (the rating belonged to the old answer).
3. After Check, the feedback is the same base sentence as today — and, if a
   confidence was tapped, one honest calibration sentence:
   - sure + right: "Right, and you were sure." · sure + wrong: "You were sure, so
     read the explanation carefully."
   - think so + right: "Right, and close to what you thought." · think so +
     wrong: "Not yet — the explanation below is worth a look."
   - not sure + right: "You weren't sure, and you were right — hold onto that."
     · not sure + wrong: "Not yet — a guess is a fine place to start."
   The `Why?` explanation becomes available (still collapsed) after the first
   attempt; after a **second** miss it opens automatically (with a one-line
   hint if no confidence was tapped).
4. At the end of the lesson, "What next?" gains one session-only line:
   `Checks this session: 3. Right on the first try: 1. Confidence tapped on 2:
   1 right. You were sure on 2: 1 right. The misses are worth a slow re-read.`
   It is hidden until a check is attempted and is not stored or sent.

### Screenshots (this folder)

| Screenshot | What it shows |
|---|---|
| `how-sure/screenshots/check-before-answer-desktop.png` | The unanswered card: no explanation visible, no confidence row yet. |
| `how-sure/screenshots/check-confidence-desktop.png` | After picking an answer: confidence row, "Sure" selected, calibrated feedback for a confident miss, explanation available but collapsed. |
| `how-sure/screenshots/check-second-miss-desktop.png` | A second miss without confidence: explanation auto-opened with the hint. |
| `how-sure/screenshots/check-confidence-mobile.png` | The same confidence + feedback state at 390 × 844. |
| `how-sure/screenshots/end-summary-desktop.png` | Session line at the end of the lesson. |
| `how-sure/screenshots/method-copy-desktop.png` | Public Method page copy matching the behaviour. |

## 4. Design rationale and library application

The change stays inside the lesson-page kit and the confirmed Field Notes
identity (`docs/frontend/design-doctrine.md` §10.6, §10.8): the check stays a
flat paper-light taped card; the confidence control is the same chip pattern
the language bar already uses (native buttons with `role="radio"`,
`aria-checked`, roving tabindex, arrow keys), ink fill for selection, 40 px
targets, the shared 3 px pen-blue focus ring, and words plus shapes rather
than hue for correctness. It does not rewrite the doctrine; it adds one
optional control inside an existing card and uses the explanation the content
already ships. The site shell, catalogue, auth, practice and voice layers are
untouched.

Library principles applied (frontend-agent-library):

- **Progressive disclosure** (design-laws §3.8 / UX fundamentals): the
  confidence question appears only after the student has committed to an
  answer, so the unanswered card is no busier than before and the question
  cannot be answered out of order.
- **Feedback is immediate and near the action** (UX fundamentals §3.3): the
  calibration sentence and the explanation live in the same card as the
  Check. Nothing is sent to a distant toast.
- **Cognitive load** (UX fundamentals §3.4; design laws §3.18): one extra
  optional tap on one row; three short choices; a single top-level sentence in
  the end-of-lesson block.
- **Recognition over recall, honestly inverted** (design laws §3.12): the
  explanation is removed from view so the student generates the answer, then
  recognised as feedback — the check's own retrieval purpose finally enforced
  by the runtime, not just stated in the product spec.
- **Peak-end** (design laws §3.20): the end-of-lesson block reports what the
  session's checks showed rather than only "coming soon" rows, so the final
  moment is about the student's own evidence.
- **Trust / honesty:** no score, no grade, no streak, no red "behind" badge, no
  fake urgency. The summary says which checks you missed and suggests a slow
  re-read; nothing punishes a guess or a confident miss. The confidence row is
  optional, so a student who does not want to rate is never blocked.

## 5. Expected effects and limitations

**Expected (to test, not asserted as fact).**

- The explanation can no longer be read before the attempt, so the first
  answer is a genuine retrieval attempt rather than a copy of the Why? text.
- A confident miss gets a specific next action ("read the explanation
  carefully") instead of the same generic "try again", and the explanation
  opens for a student who misses twice — reducing the chance that repeated
  wrong attempts become guess-and-check.
- The optional confidence tap produces a small amount of calibration data per
  check (in the end-of-lesson line only) and a sentence that matches how sure
  the student said they were. Students can see that a wrong answer is normal
  and a guess is a valid starting point.
- No new content burden on the factory: the explanation, options and answer
  already exist.

**Limitations / honest caveats.**

- **The confidence tap is optional.** A student who ignores it gets the
  explanation gate, the second-miss auto-open and the first-try summary, but
  no calibrated sentence. We did not block Check on it (that would add friction
  to every check and would need a product decision).
- **Self-report is crude.** Three levels are not a probability; children may
  over- or under-rate. The copy does not diagnose or judge.
- **Hiding Why? changes the earlier behaviour.** A student who wants the
  explanation before trying can no longer open it until after one attempt.
  This is the point (prediction before reveal), but it is a real experience
  change; it is reversible by removing the hide at wire time if the founder
  prefers. JS-off pages are unchanged (the authored `<details>` remains).
- **The "second miss" threshold is a heuristic** aligned with the product's
  existing Socratic rule (after two failed attempts the tutor offers a direct
  explanation, never forces it). A confident first miss does not auto-open the
  explanation; it is pointed at. This may be too slow for some students and
  too fast for others.
- **The end-of-lesson summary is session-only and in-memory.** A reload
  resets it; there is no storage, no account sync, no teacher view. "Right on
  the first try" counts only checks answered in this page session.
- **Not adaptive.** No sequencing, no difficulty change, no per-option
  feedback (the generated content has one explanation per check, not one per
  distractor). A distractor-specific explanation would need pipeline work.
- **Language:** the new UI strings are reviewed English fallbacks
  (`ui.check.sure_*`, `ui.check.session_*`, `ui.check.why_open_hint`). On
  Hindi/Hinglish pages they need bundle keys from the translation pipeline;
  check content itself continues to show reviewed translations.
- **No causal evidence yet.** The research basis supports the mechanism
  (retrieval before feedback, confident-error correction, help-seeking), but
  the specific 3-level prompt and the exact sentences are unmeasured in this
  product.

## 6. Measurement plan (how we would know later)

Today there is no new telemetry (in keeping with the privacy-first, key-free
prototype). Later, after a logging-map row + privacy review:

- **Usage:** share of answered checks that also tap a confidence level; share
  of checks where the explanation is opened after the first miss; share of
  second misses that trigger auto-open; share of checks retried after feedback.
- **Calibration:** accuracy by confidence level (Not sure / Think so / Sure)
  for first attempts, by chapter; a falling share of "Sure but wrong" over a
  few weeks is a plausible calibration signal. Report as descriptive, not
  causal.
- **Learning proxy:** first-try accuracy on later checks or practice items in
  chapters with confidence taps vs a matched chapter; treat as
  quasi-experimental (motivation/confounding acknowledged).
- **Guardrails:** check completion rate, lesson completion, time per check,
  and a brief opt-in self-report of test anxiety/worry (not inferred from
  behaviour). Auto-opening the explanation must not make students stop
  answering.
- **Falsification:** if students skip the confidence row almost entirely, or
  if the "Sure but wrong" share does not move and checks take longer with no
  benefit, remove the row (the explanation gate and the session line are
  independent and cheap) or revert the second-miss auto-open.
- **Instrumentation needs:** new events would need a logging-map entry (e.g.
  `frontend.check_confidence` with the level and outcome, `frontend.check_help_open`);
  the current PR deliberately adds none. A classroom pilot with the existing
  consent language could collect aggregate counts without storing answers.
  Child-data/privacy review comes first.

## 7. Pipeline changes needed later (optional, not required now)

- **None for the core feature.** It reads the existing check markup and adds
  DOM + behaviour only; the generated `Why?` explanation, options and answer
  index are already emitted. No content regeneration.
- **Translation follow-up:** add the new keys to the per-lesson i18n bundle
  generation (`ui.check.sure_prompt`, `ui.check.sure_0/1/2`,
  `ui.check.sure_*_right/wrong`, `ui.check.why_open_hint`,
  `ui.check.session_*`). Until then the fallback is the reviewed English copy
  and the check body remains in the page's reviewed language.
- **Optional future schema additions (separate decisions):**
  1. A per-distractor explanation (`why[option]`) so wrong answers can get a
     targeted sentence instead of one general explanation.
  2. A short authored "hint" per check (a nudge before the full Why?), if the
     pipeline can generate it safely; today the "explanation is open" hint is
     generic chrome.
  3. An optional "I want the explanation now" link after the first wrong
     attempt (the content already has it; the UI currently exposes it as the
     visible collapsed Why?).
  4. Any server-side calibration record would need storage/API and privacy
     review; this PR intentionally keeps everything in the session.

## 8. Preservation, accessibility and verification evidence

**Preservation.** No generated lesson HTML, `page.js`, manifest, i18n bundle
or CSS for generated blocks is modified. The `wireCheck` base feedback strings
are unchanged (`✓ Correct.` / `✗ Not yet - try again.`) — asserted by the
existing behaviour tests and the new tests; calibration sentences are appended
only when a confidence is tapped. The authored `Why?` node and its text stay in
the DOM (only hidden until needed). No storage is read or written; no new
network request; no new event is emitted (`EVT-check_answered` /
`EVT-check_retried` unchanged). With JavaScript off, the authored explanation
remains available as before and no confidence UI exists. The new elements live
inside the existing check card (`fieldset`) and use kit tokens; the
unanswered card is unchanged because `.zn-sure` is hidden until an answer is
chosen.

**Accessibility (WCAG 2.2 AA focus).**

- Confidence row: `role="radiogroup"` with the visible prompt as
  `aria-labelledby`; three native `<button role="radio">` controls with
  `aria-checked`; roving `tabindex`; Arrow keys move and select, Home/End
  jump, Space/Enter select (the same keyboard model as the language bar).
  Check remains a normal button and does not depend on the radiogroup.
- Explanation gate: a hidden `<details>` is not focusable or readable before
  the attempt (screen readers skip it); after the first Check it is visible
  and natively operable with keyboard; on a second miss it opens with `open`.
- Feedback: still the existing `aria-live="polite"` paragraph; the
  calibration/hint sentences are appended to that same text node so they are
  announced once. Correctness uses words and ✓/✗, not colour alone.
- Targets: confidence buttons 40 px min-height, Check 36 px (existing) / card
  in-row pattern; shared 3 px pen-blue `:focus-visible` ring; contrast uses
  the existing tokens (ink 13.7:1 on paper, 15:1 on paper-light; graphite
  5.8:1 / 6.3:1); no animation, so no reduced-motion variant.
- The end-of-lesson summary is plain text in the existing "What next?" block;
  it does not use a live region (so it does not interrupt reading on every
  check) and is hidden until there is something true to show.

**Performance (weak Android).** No new network/font/image/timer/observer.
Per check, at wire time only one hidden wrapper and three buttons are added
(no work until an answer is selected); the session tally is a few key writes
per Check; no per-scroll work. Measured: `zivon.js` 279.5 KB raw / 71,990 B gzip
on `main` → 288.4 KB raw / 74,577 B gzip here (+2,587 B gzip, under the
150 KB first-party shell soft budget); `zivon.css` 55.2 KB raw / 13,451 B gzip
→ 56.7 KB raw / 13,785 B gzip (+334 B gzip, under the 50 KB CSS soft budget).

**Tests.** `testing/frontend/test_how_sure.py` (key-free, offline) covers
static contracts, explanation gating (hidden → visible collapsed → open on
second miss with hint), optional confidence selection and reset, keyboard
arrows/roving tabindex, calibrated feedback for correct and wrong answers,
numeric reveal, the end-of-lesson session summary, 360 px no-overflow and
target size, and a clean console. Existing suites (`test_behaviour_layer.py`,
`test_lesson_shell.py`, `test_shell.py`, `test_frontend_features.py`,
`test_wave_e2_complete.py`, `test_voice_dock_ledger.py`, …) are kept passing.
Run locally:

```bash
python3 -m pytest testing/frontend/test_how_sure.py -q   # Playwright Chromium
node --check frontend/assets/zivon.js
```

Local runs in the isolated clone (Playwright 1.66.0 + Chromium):
`test_how_sure.py` — **8 passed**; together with `test_behaviour_layer.py`,
`test_lesson_shell.py`, `test_shell.py`, `test_frontend_features.py`,
`test_wave_e2_complete.py`, `test_app_progress_sync.py`,
`test_voice_dock_ledger.py` — **98 passed**. Six other frontend modules that
import `fastapi` (`test_app_pages_layout.py`, `test_perf_budget.py`,
`test_practice_layout.py`, `test_speaking_pages_layout.py`,
`test_swot_pages_layout.py`, `test_tests_layout.py`) could not be collected in
this environment (backend deps not installed); they are untouched and run in
CI. The injected confidence row carries `data-ruled-skip` and uses a span (not
a paragraph) for its prompt so LessonKit neither draws rules behind it nor
picks it up as the baseline reference on a content-only fixture — this kept
`test_behaviour_layer.py::test_long_question_stays_inside_the_card` green.

**Local QA artifacts.** Screenshots at 1440 × 900 and 390 × 844 from
`frontend/courses/class-9-physics/how-forces-affect-motion/` served by a local
static server (headless Chrome):

```bash
cd frontend
python3 -m http.server 8811 --bind 127.0.0.1
# open http://127.0.0.1:8811/courses/class-9-physics/how-forces-affect-motion/
```

In DevTools set `localStorage.setItem("zivon.consent","declined")` (or click
**Decline**), pick an option in any check, choose a confidence chip, then
press **Check**. A second wrong press opens the explanation.

**Known gaps.** No confidence data is persisted or measured; new UI strings are
English fallback; per-option feedback and hints need pipeline work;
the explanation gate is a deliberate behaviour change from "Why? always
available"; the session line resets on reload.
