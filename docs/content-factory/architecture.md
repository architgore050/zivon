# Content factory architecture (v2)

Status: v1 implemented 2026-11-01; **graph v2 decided and implemented
2026-11-03** after the first measured runs (founder decisions: consolidate the
reasoning layer into one giant call; whatever agent catches an issue is the
one that fixes it; runs must be resumable). Branch `feature/content-factory-pipeline`.
Model calls were moved onto the shared **llm_manager** module with streaming
transport on 2026-11-07 (see "Model calls: the llm_manager node" below).
Owner workstream: the build-time content factory. Voice runtime is out of scope here.

## What one command does

    python pipeline.py "Motion" [--class 9] [--fresh]

Given a chapter name, the factory: caches the public PDF library, finds the
chapter EXACTLY in the NCERT books, vector-searches every other book's index
for supplements, generates the whole page (ground truth + lesson + blocks) in
ONE model call, reviews it against the sources (model + rules), builds
interactive elements, renders a static page, gates it on a weak-hardware
performance budget, runs the code reviewer, and only then links it into
`frontend/` and regenerates the course index. Every gate failure is repaired
by its paired catcher inside the same run — never by re-running the pipeline.

Run ids are deterministic per (chapter, class): re-triggering the same topic
RESUMES the previous attempt (completed stages are loaded from disk, not
re-derived). `--fresh` wipes the previous attempt and generates clean.

## Stages

| # | Stage | Module | Model? | Output (runs/<run_id>/<stage>/output.json) |
|---|---|---|---|---|
| 00 | ingest | factory/ingest.py | code | per-book chapter index + page text cache (reused across runs) |
| 01 | locate | factory/locate.py | code (embeddings) | source_pack: NCERT chapter text + supplement chunks with citations |
| 02 | generate | factory/agents.py | **ONE giant model call** (Curator+Synthesizer+Designer in one); rule checks run inside the retry loop; gets the live design doctrine + palette and the chapter's curated concept ids | {ground_truth, lesson, blocks, `concept_map`} in one JSON object (schema `GENERATED`) |
| 03 | check | factory/agents.py + factory/checks.py | model + code | combined verdict + issues with a fixed severity ladder; blocking (fatal/major) routes to 04 |
| 04 | repair | factory/agents.py (catcher) | model, progress-aware loop: keeps going while the blocking score improves, stops at `repair.stall_rounds` no-progress rechecks or the `repair.content_rounds` cap | replacement blocks for the flagged issues only (merged by id); recheck per round |
| 05 | interactive | factory/interactive.py | model, 1 req per simulation; gets the cited claims + equations its physics must obey AND the live design doctrine + examples + palette; lint runs inside the retry loop | page.js / page.css fragments (linted) |
| 06 | render | factory/render.py | code | staging site + **manifest v2** (`chapter_id`/`lesson_id`, `status`, `languages`, `counts`, `concepts`, `sections` + the block -> section map, `content_hash`) + **renderer hooks** (`data-block-type`, `data-concept-id`, `data-element-id`, `<section class="zn-section">` wrappers) + `catalogue.json`/`courses.js` |
| 07 | perf | factory/perf.py + testing/content_factory/perf/harness.py | code (Chromium) | budget report; topic miss → routed to 08; landing-page miss = stop (hand-maintained, human fixes) |
| 08 | fixloop | factory/fixloop.py | model, progress-aware loop (stall detection + `perf.fix_rounds` cap); a fix that breaks lint or touches renderer-owned files costs a round, not the run; sees page specs + previous attempts + the live design doctrine + lesson-page example + palette (fix, don't restyle); must preserve what the page teaches; the post-fix index.html rebuild re-extracts the body and strips the old page shell first (idempotent; a shell-nesting rebuild fails loudly instead of shipping) | fixed topic files + history; rounds=0 (no model call) when 07 passed |
| 09 | review | factory/review.py | model + code; **TWO bounded model calls (2026-11-08 split)**: `09-review-facts` (answer keys, cited-fact contradictions, drawn behaviour, HTML-vs-JS value consistency) and `09-review-design` (doctrine, frame law, usability/access, a general rendering sweep that verifies drawn geometry NUMERICALLY against the cited equations; the design call receives rendered screenshots — `factory/shots.py` captures every diagram/simulation at the doctrine frames ~360/~768/~1280 into the run dir only — as vision input with a text-only fallback when the endpoint can't read images); the verdict is computed by the harness from severities, each call outputs issues only; the **deterministic concept-coverage gate (2026-11-25)** re-derives section → curated-concept coverage EVERY round and emits each finding as a FATAL `concept_map` issue (see below) | merged verdict report + the judged `concept_map` (a fail verdict routes to 10, it does not raise) |
| 10 | reviewfix | factory/reviewfix.py (catcher) | model, progress-aware loop (stall detection + `repair.code_rounds` cap); a fix that breaks lint or regresses perf is returned as the next round's assignment, not raised; sees doctrine + lesson-page example + palette so fixes land on the page's visual language | replacement topic files (page.js/page.css) **plus a spec-correction channel: corrected full block objects under `blocks`** (drawn-geometry/caption errors live in the block specs the renderer draws index.html from — the harness merges them by id, re-renders the page body from the merged specs, and threads the corrected draft back through 09-review, 06-render and resume) **and a `concept_map` correction channel: a corrected section → curated-concept map that becomes the effective map for the next re-review and is persisted on final pass**; re-lint + re-perf + re-review per round (sync to staging only when the round is clean) |
| 10a | translate | factory/translate.py + factory/tm_store.py | model (Evon v3.3 via `llm_manager`, 1 call per unit per locale when `translation.enabled` or `--locales` is set); per-block disk checkpoints + two-tier Translation Memory (`ADR-0021`, `ADR-0022`) | localized `b-00-meta` + `b-01..b-NN` blocks + per-unit checkpoints under `10a-translate/blocks/<locale>/<unit_id>.json` |
| 10b | transcheck | factory/transcheck.py | model + code; 9 deterministic rules (`R1`..`R9`) + 1 calibrated Evon v3.3 reviewer call per locale (`TRANSLATION_REVIEW_CALL_REPORT`); passing units promoted to `sources/cache/tm/` | per-locale verdict + issues (`issues_ledger.jsonl`); blocking (`fatal`/`major`) routes to `10c-transrepair` |
| 10c | transrepair | factory/transrepair.py (catcher) | model, progress-aware per-block loop (`repair.translation_rounds` cap, `repair.stall_rounds` plateau); re-translates ONLY flagged `(locale, unit_id)` items | replacement localized units merged by `unit_id` + recheck per round |
| 10d | transrender | factory/render.py (`render_localized`) | code | `<locale>/index.html`, `i18n/<locale>.json`, `i18n/en.json`, `i18n.js`, locale hub pages, `CP-TRN-004` manifest metadata, and the refreshed manifest-v2 `languages` coverage (the same block -> section map, so every locale has the English page's section structure) |
| 11 | link | factory/link.py + factory/catalogue.py | code | copy into frontend/, **prune stale duplicate topic directories for the same course + chapter (or the same run_id)**, preserve the previous read-aloud state (topic + per-locale manifests) across a re-render, write **catalogue v2** (`catalogue.json`: manifest-v2 core + `href` + `localized_hrefs` + `pipeline_version` + the version-guard integrity block) and derive `courses.js` from it (status/languages/counts/concepts/exam_weight, ordered class → chapter number → chapter → title), then smoke-test hrefs, locale routes and i18n bundles |
| 12 | narration | factory/narration/ (stage.py + select/spoken/timbre/audio/budget/publish) | code + **Gnani Timbre v3.0** (build-time TTS, opt-in via `ZIVON_NARRATION_ENABLED`; never an LLM call) | opus assets under `frontend/audio/{course_id}/` (ST-04 content-hash names), `narration` availability flag in the topic manifest + `narration-manifest.json`, A-15 budget ledger (`runs/narration-budget.json`) + `narration_usage.jsonl` |

### The section → curated concept map is pipeline-produced (2026-11-25)

The tracked `sources/syllabus/chapters/<chapter_id>.concept-map.json`
(consumed by the assessment bank A2 and by the offline verifier) now has a
pipeline producer, wired as a **deterministic 09-review gate with the bounded
catcher** — no new stage, no whole-pipeline re-run path:

- **02-generate emits it.** The generation prompt lists the chapter's curated
  concept ids (resolved CANONICALLY by class + full normalized title — issue
  118: the renderer's 40-char slug key truncates Sound Waves and most
  class-11/12 chapters, so the tracked syllabus is never looked up by that
  key) and the model returns a top-level `concept_map` {lesson section id →
  curated concept id} alongside ground_truth/lesson/blocks. The field is
  additive and optional in `GENERATED`; a chapter the syllabus does not cover —
  or covers with zero concepts — is told the empty map is the correct output.
  Missing/corrupt syllabus data fails generation and final review closed.
  `PIPELINE_VERSION` stays **9**; merged review reports carry
  `REVIEW_CONTRACT_VERSION=2`, and legacy reports without it fail closed on resume.
- **One deterministic checker.**
  `factory/concept_map_verify.concept_coverage_problems` is the single checker
  for: sections missing from the map, map keys matching no current section,
  map targets unknown to the syllabus, blocks landing on no mapped section,
  orphan curated concepts (A2's fatal `concept.orphan`), and keyword coverage
  for the three rationalised-NCERT topics (electric motor, electromagnetic
  induction, electric generator) — keyword coverage is SECTION-SCOPED (issue
  118): a keyword carried by a block under a different section never satisfies
  the check, so a remap without teaching is caught. **09-review calls it on
  EVERY round**,
  re-deriving coverage from the current blocks + manifest + the effective map,
  and every finding is a FATAL `concept_map` issue; the verdict stays
  harness-computed. No prompt prose enforces any of this.
- **Failures route through the bounded 10-reviewfix loop, never a pipeline
  re-run.** The fixer receives the effective map + curated ids (with titles
  and descriptions) and may return a corrected `concept_map` (full map,
  current section ids, no unknown ids) alongside real teaching blocks: a
  missing concept is repaired by mapping an existing section and ADDING
  teaching content under it, never by rewording or dropping the concept. The
  orchestrator threads the correction into the next round's re-review;
  `repair.code_rounds`, stall detection, `factory.repair.exhausted` and
  `REPAIR_EXHAUSTED` are unchanged. A block-mutation round refreshes the
  manifest (section groups, block map, counts, legacy `block_counts`, content
  hash) with every explicit `section_id` honored before the rebuild and
  re-review (issue 118), and the facts reviewer now also sees the map + curated
  concept metadata so a remap without teaching is reviewable judgement, not
  only a code rule. The correction round is held to the same deterministic
  rules as any other page content: the FULL rule suite (`run_all_rules`) runs
  on the MERGED draft, and fatal/major findings cost the fix round as feedback
  (issue 118 review follow-up — an uncited teaching block is never valid
  fixer output). The final 09 gate re-runs those deterministic content rules
  on the exact adopted draft every round, including resume, so a saved
  rule-broken fixer page cannot bypass the gate. Missing lesson/source inputs
  fail closed before model calls; unknown explicit section ids are fatal, and
  the refreshed manifest is persisted with the corrected render artifact.
- **Persistence is durable and ordered (issue 118, blocker).** On a passing
  review the verified map is written (1) as a durable PVC-backed run artifact
  `runs/<run_id>/09-review/concept-map.json`, then (2) atomically to the
  tracked `sources/syllabus/chapters/<canonical chapter_id>.concept-map.json`,
  BOTH before 09-review is marked ok. A write failure fails the stage with
  `map_persistence_failed` (`PersistenceError` — an operational fix, not a
  review plateau); a re-trigger resumes the persistence from the saved passing
  report (`_retry_map_persistence`). Resume verifies/repairs a missing, stale
  or corrupt durable artifact; a non-empty judged map with neither a usable
  artifact nor a resolvable syllabus chapter fails closed instead of marking
  review ok. Durable payload fallback validates the full identity (canonical
  chapter id, lesson slug/path, map and field types). Tracked writes use unique
  temp files and an interprocess compare/write/verify lock. In the cluster,
  `k8s/20` mounts the
  zivon-sources PVC at `/app/sources/syllabus` (subPath `syllabus`) and seeds
  it no-clobber from the image's baked syllabus (`seed-syllabus` initContainer,
  the k8s/30 pattern). An explicit `{}` map is honored as a map (presence, not
  truthiness) — it never resurrects a stale map on resume.
- **The effective map, and persistence only on the final passing review.** The
  map in effect is 02-generate's emitted map, upgraded by any 10-reviewfix
  correction. On the FINAL verdict=pass only,
  `factory/syllabus.write_tracked_map` persists it to the tracked file; a run
  that never passes persists nothing.
- **Resume-safe.** A resumed run re-derives the effective map from run
  artifacts in the order the events happened (the last 10-reviewfix
  correction, else the map the last 09-review report judged, else 02-generate's
  emitted map — `_effective_concept_map` in `factory/stages.py`, the map
  analogue of `_preferred_blocks`), so a resume never restarts the loop from a
  stale map. An already-ok review requires a parseable, schema-valid passing
  report; filtered resume rebuilds HTML/manifest from the preferred draft and
  enforces hook parity before review; translation uses that same preferred
  draft. Legacy reports derive the full chapter id from class + full title when
  canonical metadata is absent.
- **The offline checkpoint shares the checker.**
  `scripts/verify_magnetic_manifest.py` stays a thin CLI over the same
  function (exit 1 = findings, 0 = pass, 2 = missing inputs) — no
  test-specific fork, no weakened copy. It reads the rendered lesson page for
  keyword coverage because the published manifest's block map carries no
  block text.

### The assessment pipeline is a separate entrypoint (2026-11-17, Q-1)

Practice items, speaking rubrics, concept tagging, time priors and the
versioned assessment pack do **not** run in `pipeline.py`. They are a second,
independent graph under `factory/assessment/` with its own entrypoint
(`python -m factory.assessment`), its own run directory
(`runs/assessment/<run_id>/`) and ledger, and its own stages `A1-syllabus` →
`A2-concept-tag` → `A3-practice-items` → `A4-speaking-rubrics` →
`A5-time-priors` → `A6-publish-export`. `STAGE_ORDER` is unchanged: a lesson
run can never spend assessment credits, and stopping an assessment run can
never touch a published page.

The two graphs share the harness contracts (deterministic fingerprints and
resume, gate reports with stable rule ids, `llm_manager` through
`factory/llm.py`, `logging_manager` events with map rows, eval cards) — not
their stage code. A2 consumes P1's published lesson manifest
(`data-section-id`, `data-concept-id`, `blocks`) and owns the
`section → curated concept` map; when the renderer's 40-character chapter id
is truncated, A2 resolves class + full normalized chapter title (or a typed
alias) to the canonical syllabus id before comparing identity. The pack is
consumed by the practice/speaking
frontends and, later, by F0's DB importer. A targeted stage re-run marks the
stages that consume it `stale`, so a later full run never resumes a pack built
from the previous priors. Full contract, gate-rule table, time-prior formula,
configuration and debt: [`assessment.md`](assessment.md).

### The exam/series pipeline is a third entrypoint (2026-11-17, P3)

Exam ingest, the blueprint and the six test series do **not** run in
`pipeline.py` or in `factory.assessment`. They are a third, independent graph
under `factory/exam/` (E1–E2) and `factory/series/` (E3–E4), with their own
entrypoint (`python -m factory.exam`), their own run directory
(`runs/exam/<run_id>/`) and their own stages `E1-ingest` → `E2-blueprint` →
`E3-series` → `E4-publish`. It makes **no model calls**: the inputs are tracked
paper *metadata* fixtures (`sources/exam/papers/`, pattern metadata only — no
question text) plus the P2 assessment banks, and the compliance mode gate
(`EXAM_CONTENT_MODE`, `EXAM_VERBATIM_CLEARANCE_ID`, `SERIES_EXACT_PYQ_ENABLED`)
fails closed. The exact-PYQ series ships dark until `DEC-COMP-001` has a
clearance record. A publishable pack is the only one mirrored; a blocked pack
stays in the run directory with every blocker named. Full contract, rule ids,
series table, volume gate and debt: [`exam.md`](exam.md).

### Stage 12-narration: build-time read-aloud audio (2026-11-09, C-051 adopted)

Decision C-051: lesson narration is PRE-GENERATED at build time with Gnani
Timbre v3.0 and served statically - read-aloud (features.md F-WRP-TTS-01)
consumes ZERO runtime credits and never meters a student. The stage is
opt-in (`ZIVON_NARRATION_ENABLED=true`) because it is a bounded credit
spend: backend-spec A-15 caps it at a one-time tranche (default 1,500
credits `[ASSUMPTION]`, enforced refuse-before-exceed by
`factory/narration/budget.py` in LIVE mode against a cross-run ledger
at `runs/narration-budget.json` - the cumulative accrues LIVE Gnani
spend only, because mock builds spend zero credits and are never
refused; their would-be estimates ride the ledger mode-tagged). It
runs AFTER the review gates so credits are
only ever spent on a page that passed every gate, and after 11-link so the
audio lands directly in the served tree.

- **Speakable rules** (gap-register GAP-015, coded in `factory/narration/select.py`):
  text -> full prose; worked_example -> problem + steps + answer; check ->
  question + options (never the answer/explanation); simulation/animation ->
  title + description + page.js readout strings (never JS code); diagram ->
  `svg_texts` only (none in English v1, so diagrams are not narrated);
  `b-00-meta` -> lesson title + objectives; reveal -> not speakable. Parts
  are wrapped in the whitelisted Timbre v3.0 tags `<pauses>` / `<slow>` /
  `<excited>` / `<whispers>` (the SP1 Appendix A subset of the 13-tag
  catalog; `<whispers>` is whitelisted but never auto-emitted in v1 - `<slow>`
  cues a verbalized equation, `<excited>` cues the worked-example answer,
  `<pauses>` separates parts), capped at one cue per two sentences and at
  most 8 cues per block with delivery cues funded before breathing pauses,
  and unit-pronunciation rules apply (m/s2 -> "metres per second squared").
- **Assets**: `audio/{course_id}/{block_id}.{lang}.{content-hash}.opus`
  (backend-spec ST-04; the hash is a TEXT hash of lang|voice|spoken-form, so
  a re-run finds its completed work and spends nothing, while changed text
  bumps the hash and the old asset stays addressable). 24 kbps mono Opus via
  ffmpeg (opus input passes through untouched). The topic manifest gains the
  `narration` availability flag and a `narration-manifest.json` catalogue
  `{block_id, lang, hash, chars, duration_ms, path}` lands next to it.
- **Resumability + failures**: per-block resume like every stage
  (content-addressed); synthesis failures route to a bounded repair catcher
  (`ZIVON_NARRATION_REPAIR_ROUNDS`, default 2) and degrade read-aloud to the
  INF-089 disabled copy for that block - a narration failure never fails the
  page. Only a pass where attempts were made but NOTHING succeeded raises.
- **Mock mode**: no Timbre endpoint configured -> deterministic silence
  assets, clearly labelled `mode: "mock"` in the manifests (proof of
  pipeline, never for the live site).
- **Publish**: `scripts/publish-frontend.sh` mirrors `audio/` additively and
  runs the SYNC-01 P0 cold gate (sha256 read-back via
  `factory/narration/publish.py`). nginx serves `/audio/` immutable with an
  audio-family per-IP rate limit.
### Stage 12-narration: build-time read-aloud audio (2026-11-09, C-051 adopted)

Happy path costs 4 model calls + one per simulation (generate, check,
review-facts, review-design). Catcher calls happen only when a gate finds
something.

Mapping to the six agents in AGENTS.md: 00+01 = Curator; 02-generate =
Synthesizer (+ instructional design in the same call); 03 = Comprehension &
Fact Reviewer; 04-repair = the Synthesizer's fixers; 05 = Visual Builder;
07+08 = Performance Engineer; 09 = Code Reviewer; 10-reviewfix = the Code
Reviewer's fixers.

**Why the reviewers stay separate calls:** a reviewer that is also the author
rubbers-stamps its own work. 03 and 09 are independent model calls; only the
reasoning layer was consolidated. **Why sim code stays a separate per-sim
call (05):** its lint feedback loop is per-simulation — folding sim code into
the giant call would make every lint violation re-generate the whole page.

**Why 09-review is two calls (2026-11-08 founder decision):** the single giant
review call asked one model to hold specs + facts + manifest + all page files
+ doctrine + example and self-plan a six-step review; even with a bounded
procedure it thought 24k–130k tokens per pass and the 09↔10 catcher plateaued
on it. Each call now carries only the context its checks need (facts: specs +
cited facts + files; design: compact block inventory + files + doctrine +
example), outputs issues only, and the verdict rule — fail iff any fatal —
moved from prompt prose into harness code. The manifest is no longer sent to
either call: it is mechanical page metadata whose traceability the static
checks enforce; both calls get a 3-line identity header instead. Evidence:
`skills/prompting-and-agent-design/references/sources-and-evidence.md`.

**Why 10-reviewfix gained a spec-correction channel (2026-11-09, after the
Laws-of-Motion plateau):** the reviewer gates the page the RENDERER drew
(index.html), but the fixer may only write page.js/page.css — so a finding
about block content (the wrong drawn geometry in a static SVG) had no path
where the fixer's work could ever reach the reviewed artifact. The real run
proved it: the fixer improved page.js for four rounds, the reviewer's fatal
findings (ball at ground instead of the slope top; a vertical friction arrow
where the physics says horizontal) read only index.html, and the loop
plateaued at stall limit with the page never changing. And by coincidence the
first lazy `index()` shell-strip fix had already shipped to images without
the re-pin, so the doubly-nested shells it always produced were live too.
Three harness fixes in one contract change (PIPELINE_VERSION 8):
`_rebuild_html_if_needed` re-renders the body from the block specs by default
(and collapses nested shells when extracting a body without specs), FIX_PLAN
carries corrected full block objects (`blocks`), and the orchestrator adopts
the corrected draft (`_preferred_blocks` prefers 10-reviewfix's page over
01-repair's over the raw generate output — on resume as well). Simulation
blocks are excluded from the channel (sim behaviour is page.js draw code,
owned by the 05/10 boundary); a sim spec edit costs a round, not the run.

## Interface between stages

Everything is files. Each stage writes `output.json` into its run directory and
the orchestrator also passes the objects in memory. Resume: at each stage the
orchestrator checks `status.json` — a stage marked ok whose output.json exists
is loaded, not re-run. A re-run of a later stage alone reads the earlier
stages' artifacts: if this run lacks one, it is taken from the latest previous
run that has it, copied into this run's stage dir, and the source run is
printed (`--run-id` pins a specific run). Model-call evidence lives in
`<stage>/attempts/attempt-NN/{request,response,meta}.json` — every retry is on
disk, with the validator feedback that was sent back to the model. Catcher
loops re-run a stage within one run; those rounds are separated: a stage that
runs more than once writes its later rounds under
`attempts/<round-tag>/attempt-NN/` (e.g. `03-check/attempts/round-01/`) so no
round overwrites another's evidence, and each check round also lands as
`03-check/combined-<round>.json`.

**Fingerprint guard:** `status.json` carries a fingerprint of the run's inputs
(pipeline version, chapter, class, model, limits/retrieval/learner config).
Repair round caps are deliberately NOT in the payload (2026-11-06): they are
runtime policy, not artifact semantics — a draft repaired in 2 rounds is just
as valid under a more generous catcher, so tuning the caps must not invalidate
good generated work. Reopening a run whose fingerprint differs raises a
ConfigError telling the operator to pass `--fresh` (or pick another `--run-id`)
— stage artifacts of two different pipeline shapes are never mixed silently.

## Failure semantics (no silent fallbacks, no whole-pipeline re-runs)

- A gate failure routes to ITS catcher, inside the same run. Catchers are
  **progress-aware loops** (founder decision 2026-11-06 — the pipeline is
  continuous improvement, not a one-shot exam): they keep repairing while the
  severity-weighted blocking score (fatal=2, major=1) improves, and stop at a
  genuine plateau (`repair.stall_rounds` consecutive no-improvement rechecks)
  or a generous safety cap (`repair.content_rounds` / `repair.code_rounds` /
  `perf.fix_rounds`) — never at a blind small count. 03-check blocking issues
  (any fatal/major from model or rules) → 04-repair regenerates ONLY the
  flagged blocks → 03-check re-runs in full. 09-review fail → 10-reviewfix
  replaces topic files → 09 re-reviews. A topic-page perf miss from 07 is
  raised as a *fixable* BudgetError and handed to 08-fixloop (this routing
  predates v2 and is its template). An unfixable perf miss (the landing page /
  shared assets) stops the run immediately — the fix loops only touch
  topic-local files. A fix that itself breaks a hard lint, touches a
  renderer-owned file, or regresses the perf budget costs a ROUND, not the
  run: the exact failure is fed into the next round's prompt so the fixer
  repairs its own fix. When a catcher does stop (plateau or cap), it fails
  loudly with the round history, the reason, and the resume hint — re-trigger
  the same chapter+class and the catcher runs again with a fresh budget
  against the kept repaired draft.
- Upstream stages never re-run when a downstream gate complains: 02-generate's
  output is reused across check/repair rounds; a run that dies at 03 keeps its
  00-02 artifacts on disk and a re-trigger resumes from them. The factory Job
  has `backoffLimit: 0` — a Job-level whole-pod retry is never sanctioned;
  recovery is re-running the trigger script, which resumes.
- Model output must parse as JSON and validate against factory/schemas.py.
  Validation failures are retried with the error report fed back, each failure
  getting its own **validation round** (`ZIVON_VALIDATION_ROUNDS`, default 5) —
  a budget separate from the transport retries (`ZIVON_MAX_ATTEMPTS`, 2026-11-06
  founder decision: a thinking model is not expected to one-shot a giant JSON).
  After all validation rounds the stage fails with SchemaError. The feedback
  turn is compact by contract (2026-11-05): each violation is reported as
  `at '<path>': expected <what>, got <what arrived>` — never jsonschema's
  default message, which embeds the whole rejected instance (once a 55k-char
  repr of 70 blocks; the retry transcript ballooned 110k → 243k characters).
  The best-match violation plus up to 3 more are reported in ONE turn, so the
  model fixes every shape problem per retry instead of burning a 50-minute
  attempt per error. Only the LATEST rejected output is kept in full in the
  transcript; older ones are trimmed to a stub, so a chain of validation
  rounds cannot eat the server's context. Since 2026-11-07 this machinery
  lives in `llm_manager/validation.py` (reusable by any consumer); the
  factory adapter supplies the artifacts and the stage errors.
- 02-generate runs the code-side rule checks (factory/checks.py) inside the
  model retry loop: the model sees its own fatal/major rule violations
  (invented number, uncited factual block, broken answer key) and fixes them.
  03-check re-runs the same rules independently as a second gate, and 04-repair
  runs them on the MERGED page before anything proceeds. 05-interactive uses
  the same loop for its hard lints: a generated sim that breaks the JS/CSS
  contract is fed back to the model for repair, not raised straight away.
- 03-check severity ladder (calibrated 2026-11-03 after the first real run
  over-flagged trivia): fatal = contradicts the source or a wrong answer key,
  must quote the source passage; major = a Physics concept smuggled in from
  outside the chapter's source material, or the learner is misled; minor =
  everything else, including common-knowledge definitions the source does not
  spell out — advisory, never blocks. `unverified:` suspicions can never be
  filed as fatal/major. The reviewer is told to hunt REAL errors and pass a
  faithful draft — the v1 "assume there is at least one error" framing is gone.
- Network errors / inactivity timeouts / 429 / 5xx retry with backoff; any
  other HTTP error fails immediately with the server's body (a 400 about
  response_format tells you to set `ZIVON_JSON_MODE=false`, one about
  stream_options to set `ZIVON_STREAM_USAGE=false`).
- Unknown config keys, missing class-evidence strings, wrong PDFs, ambiguous
  chapter names, answer-key mismatches, invented numbers, external URLs,
  inline scripts: all hard errors.
- The single sanctioned discovery behaviour: a 404 on a chapter of a catalog
  entry marked `chapters_verified: false` ends that book's chapter list at the
  last good file, prints it, and records `truncated_at` in the output. This
  exists because NCERT books simply end; it is loud, never silent.
- Network-level failure tolerance (founder call 2026-11-08, NCERT netblock
  outage mid-run): a connect timeout / unreachable host is NOT treated as a
  404. If the book already yielded at least one extracted chapter, the book's
  list truncates at the failed chapter exactly like the 404 case (loudly,
  `truncated_at` recorded) — a chapter already in the cache must not be killed
  by the host falling over. With zero chapters cached for the book it stays
  fatal: nothing to teach from. Whether the run's *required* chapter survived
  is decided by 01-locate, which fails loudly when no source covers it.

## Source extraction (stage 00)

Page text is extracted with pdfplumber (pdfminer engine), not raw pypdf:

- `use_text_flow=True` follows the content-stream order, which for
  born-digital textbooks (every catalog entry) IS the reading order: raised
  superscripts join their base line ("m s -2") instead of being smeared
  mid-word, and column furniture stays put.
- Ruled tables are detected (`find_tables`), cut out of the flow text
  (`outside_bbox`), and re-appended as explicit `[table]` blocks with
  `cell | cell` rows, so the generation call sees cell structure instead of a
  flattened jumble. Candidates with fewer than two non-empty rows are
  rejected as false positives (figure rules are not tables).
- Known boundary: extraction is text-layer only. Content that exists only
  inside figures (what a graph actually shows) and borderless tables are out
  of scope for v1; the mandatory `uncertain` field is the designated carrier
  for facts the sources did not answer in text.
- The pinned TLS chain for NCERT (`sources/certs/ncert.nic.in.pem`) holds only
  PUBLIC certificates — no private keys; safe for a public repo by design.
  Operational note: when NCERT renews its leaf certificate, refresh the bundle
  (fetch chain → replace file) or the polite retry path keeps failing.

## Chapter matching (stage 01)

The matching contract was rewritten 2026-11-05 after the founder's killed
class-11 run: the query "Motion in a Straight Line" silently built a LAWS OF
MOTION page. Two harness bugs caused it, not the model:

- EXACT means a TITLE CANDIDATE matches. Candidates are title-shaped lines
  from the chapter opener (the line after a `CHAPTER <number-or-word>` line,
  an inline `CHAPTER N Title`, or a standalone display-caps line like the
  real NCERT opener's `MOTION IN A STRAIGHT LINE 15` - trailing book-page
  numbers are stripped). Body prose can never claim an exact hit: the old
  code's blob fallback matched a Newton's-first-law sentence in the LAWS OF
  MOTION chapter, set `found = query` (which made it always "exact"), and
  that fake hit beat the real chapter's title match (whose trailing page
  number had broken its `==` comparison).
- A phrase that only appears in a chapter's BODY is a demoted PARTIAL: it can
  win only when no title matches anywhere, and it prints a loud warning
  naming the chapter and demanding the operator verify the pick. The source
  pack records `matched_via` (`title_line` / `body_phrase`) so the evidence
  says how the chapter was chosen.
- Ambiguity stays a hard error listing the candidates; the no-match error
  lists the library's chapter titles.

## Traceability and accuracy rules

- The generation call only sees the source pack (stage 01 output). It cannot
  cite anything that is not in it. Its prompt carries the grounding law: the
  model's own Physics knowledge "does NOT count" — a concept the chapter does
  not explain must not be taught, tested, or mentioned, "even if it is standard
  Physics"; the source material is the whole universe of the page. (This is the
  fix for the 2026-11-02 failure class: a Motion page built around mass/force,
  concepts of the NEXT chapter.)
- Every factual block cites ground-truth claim ids; 02-generate and 03-check
  enforce this in code (`factory/checks.py`), independent of the model
  reviewer. Citation source ids must come from the actual source pack.
- Numbers in worked-example PROBLEMS and check QUESTIONS must appear verbatim
  in the ground truth or the primary source text - whole-numeral match, no
  substring smuggling (invented-problem guard). The old verbatim-answer rule
  made every NCERT numerical impossible (2026-11-04 Motion skipped all of
  them), so answers are not string-matched; instead the 03-check reviewer
  RECOMPUTES every worked_example and numeric check and a wrong computed
  answer is fatal there, routing to 04-repair.
- Since 2026-11-15 that recompute also has a code side
  (`factory/numeric.py` + `factory/checks.py::rule_numeric_recompute`):
  arithmetic equality chains inside the working (`90 x 200 N = 18000 N`) are
  parsed with a hand-written arithmetic parser and compared. Only a provable
  contradiction (both sides pure arithmetic, unit tokens agree) is fatal;
  everything ambiguous - symbolic algebra, scientific notation, `sqrt`,
  approximate equalities, unit conversions like `0.5 h = 30 min` - is reported
  as a `minor` whose message starts `unverified:` and never blocks a page. The
  rule's `numeric_recompute` summary (checked / verified / unverifiable counts)
  travels in the 03-check output so coverage is visible, not implied.
- Every 03-check rule issue now carries a stable `rule` id and a ledger
  `category` (`factory/issue_categories.py`): the model-review vocabulary
  (`answer_key`, `fact`, `drawn_behaviour`, `inconsistency`, `visual_language`,
  `frame`, `accessibility`, `rendering`) plus the code-only classes
  `content`, `numeric`, `glossary`. `factory/ledger.py` applies the same
  mapping to the issues ledger, so `scripts/issue_report.py` can group by
  category and by exact rule without a model call.
- Glossary coverage is a publish contract: every canonical term the page uses
  (`sources/glossary/physics_glossary.json`) must carry a complete entry in
  every locale the page promises (`native_term` + `first_mention_gloss`).
  `factory/checks.py::rule_glossary_coverage` measures it; `EV-E2E-002`
  registers it as a gate. Authoring entries stays with the content owner.
- Coverage is a gate, not a hope (founder diagnosis 2026-11-04: the Motion
  page taught only the basics and skipped momentum, exercises and practice
  problems, although ingestion had delivered the whole chapter): 02-generate's
  prompt carries a COVERAGE CONTRACT (inventory the chapter's titled sections,
  in-text questions, worked examples and end-of-chapter exercises; map every
  item to a lesson section / check / worked_example / reveal - nothing may be
  dropped), 03-check reports omissions as fatal, and 04-repair fixes them by
  ADDING blocks (new ids appended at the end, teach-then-test, last added
  block a check) - never by re-running 02.
- The coverage budget, reconciled 2026-11-05: the block sequence holds 4-45
  blocks and the prompt states exactly that (schema `maxItems` and the prompt
  may never contradict each other - the original 18-block cap clashed with the
  coverage contract and a model squeezed between them wrote 70 blocks). When a
  chapter's inventory is larger than the budget, same-type repetitive drills
  fold into their most instructive instance: every concept and every exercise
  TYPE must appear; identical repetitions may share one block. 03-check's
  coverage gate uses the same type-level law.
- Simulations are physics, so the facts travel with them: 05 receives the
  block's cited claims plus every ground-truth equation ("FACTS THE
  SIMULATION MUST OBEY"), and 09-review re-checks the FINAL draw loop against
  the same facts after any 08-fixloop rewrite (03 only ever saw the draft
  blocks). A simulation that draws physically wrong behaviour is fatal at 09.
- The ground truth has a mandatory `uncertain` field - what the sources did
  not answer. It is carried into prompts so later stages do not resolve it by
  inventing.
- Block payloads live under `spec` everywhere (AGENTS.md format), which
  resolves the AGENTS.md-vs-TIMELINE.md schema contradiction.
- The 02-generate SHAPE example IS the contract (fixed 2026-11-05): it must
  show exactly what the GENERATED schema requires - `blocks` is an object
  whose single key `blocks` holds the ordered array (the wrapper is the
  canonical artifact shape across render/interactive/review). In the killed
  class-11 run the example showed a flat array while the schema required the
  wrapper; the model obeyed the example and died on validation twice. A unit
  test now pins the example's wrapper form and the prompt-stated budget to
  the schema's `maxItems`.
- Prompt WRITING follows `skills/prompting-and-agent-design/` (2026-11-04):
  generation prompts are goal + deliverable contract, not execution plans;
  reviewers get honest framing, an exact severity ladder and a way out
  (`unverified:` minor) instead of "assume there is a defect"; every guarantee
  code can enforce lives in code, and stage prompts carry only what each stage
  needs to judge - including the lesson text at 03-check, so "taught before
  tested" is verifiable.

## Model calls: the llm_manager node (2026-11-07)

Why this exists: on 2026-11-07 a factory run died at stage 10-reviewfix. The
inference server kept generating tokens for 3,592 s per attempt (77,921 then
131,445 then 199,056 tokens across three transport tries) while the client
sat silent and read-timed-out at 3,600 s each time. The old client's
`requests` timeout is a per-read-operation timeout, not a total cap, and a
non-streaming response sends zero bytes until generation ends - so a rambling
generation was unkillable, and every transport retry re-bought the same
lottery while the single server slot burned.

The fix is structural, and it lives in a standalone package plus its own
deployment node:

- **`llm_manager/` (library)** - the single, generalized model-call module:
  `config.py` (LLMConfig: every knob is an input variable), `client.py`
  (LLMManager: `complete()` / `stream()` / `stream_events()`),
  `validation.py` (parse + schema rounds with errors-as-context feedback),
  `errors.py`. It imports NOTHING from `factory/` (guarded by a test),
  prints nothing (observer hooks instead), never counts tokens locally (the
  server's reported usage only), and owns retry semantics itself
  (`max_retries=0` is mandatory on the underlying langchain client so there
  is exactly one retry policy).
- **`llm_manager/service/` (the node)** - the same package behind a small
  FastAPI app speaking plain OpenAI chat-completions (`POST
  /v1/chat/completions`, aggregated or SSE; `GET /healthz` is process-only
  and never calls the model). Policy lives on the node, not in request
  bodies: JSON mode and the model are the node's configured behavior, and a
  body `model` naming a DIFFERENT model is refused with a 400 that names both
  models (a mismatch is a misconfiguration; silently answering with the
  node's model would hide it). Shipped as its own slim image
  (`Dockerfile.llm-manager`, no torch/pdfplumber/playwright) and deployed as
  an isolated Deployment + Service (`k8s/16-llm-manager.yaml`, ClusterIP).

Call topology (who talks to whom):

    factory Job -> llm-manager Service -> inference-router (dev) -> server

Every consumer points its `ZIVON_BASE_URL` at the node and speaks OpenAI
format; the node is the only caller of the inference server. That is why a
future translation service needs zero new plumbing (same env contract), and
why the voice agent stays out of scope here (voice streaming is a different
domain).

**Streaming semantics (the honest timeouts):**

- Model calls stream by default (`ZIVON_STREAM=true`): bytes flow as tokens
  are generated. `ZIVON_TIMEOUT_S` therefore means the maximum INACTIVITY
  between chunks - a thinking model legitimately silent before its first
  token keeps the call alive only up to the inactivity bound; a dead server
  is detected honestly; a generating server is never mistaken for a hung
  one. With `stream=false` the old per-read-operation semantics apply (and
  bound nothing) - the non-streaming path is kept working, not shipped as
  the default.
- `ZIVON_CALL_DEADLINE_S` (cluster default 7200) is a total wall-clock cap
  per model call, checked on every chunk. On breach the stream is CLOSED
  mid-generation - closing the connection is what makes the server stop
  generating and frees its single slot - and a TransportError names the
  deadline and the chunk count. This is the knob that bounds a runaway
  generation even when every token keeps arriving on time.
- Transport retries (`ZIVON_MAX_ATTEMPTS`, exponential backoff
  `ZIVON_BACKOFF_BASE_S`) cover connection errors, inactivity timeouts, 429
  and 5xx. A retry restarts the WHOLE response; on the incremental API
  (`stream_events`) a failure after deltas were already delivered propagates
  instead of silently restarting (duplicated text is worse than a loud
  error).
- Retries live at the node: the factory's cluster ConfigMap ships
  `ZIVON_MAX_ATTEMPTS=1` for its leg because the node already retried the
  upstream leg - without that split, one dead upstream would fan out into
  node-attempts x factory-attempts calls.
- **Keepalives on the node's downstream leg (review fix 2026-11-07):** the
  Strata server streams thinking as `reasoning_content` deltas (probe-
  confirmed), and llm_manager deliberately does not re-emit them as content.
  A long thinking phase would therefore leave the node's SSE response silent
  while the upstream is healthily busy - so the node emits SSE comment
  keepalives (`: keepalive`) on its heartbeat cadence whenever the upstream
  yields nothing re-emittable. OpenAI-format parsers ignore comment lines per
  spec; the bytes keep the caller's inactivity timeout honest about what it
  is really waiting for.
- **Server-reported failure (terminal, message preserved):** an OpenAI-format
  server may answer HTTP 200 and put the failure INSIDE the stream as an SSE
  error payload (`{"error": {...}}` - llama.cpp context-overflow style; the
  node relays its own exhausted upstream exactly this way). The openai SDK
  raises a bare `openai.APIError` for such a payload; llm_manager maps it to
  a TransportError carrying the server's own words verbatim (they already
  name the fix when there is one) and does NOT retry - "the server says it
  failed" is terminal.

**Factory adapter (`factory/llm.py`):** a thin layer keeping every existing
contract - same public API, same artifacts
(`attempts/[<round_tag>/]attempt-NN/{request,response,meta}.json`, with
additive streaming evidence in meta.json: `stream`, `first_token_s`,
`chunks_received`, `call_deadline_s`, `finish_reason`), same error types
(llm_manager failures surface as the same ModelCallError / SchemaError with
their message shapes), same prints upgraded for streaming: the heartbeat now
shows REAL progress (`N chunks received`), so "thinking, no tokens yet" and
"streaming steadily" are visibly different states in the log. Validation
rounds run in-process via `llm_manager.validation.run_validation_rounds` -
only the LATEST rejected output stays in full in the retry transcript; older
ones are trimmed to 1200 chars (their full text is in the attempt artifacts).

Completion cap and effort (2026-11-20 founder decision): the factory sends
the scoped `ZIVON_CONTENT_MAX_TOKENS` value (default 131,072; thinking +
answer) as `max_tokens`, superseding the 2026-11-04 no-cap rule for the
factory because the Go gateway otherwise defaults to 8,192 output tokens with
thinking disabled. Thinking effort is a separate numeric quality knob
(`ZIVON_REASONING_EFFORT*`, 0=none, 1=low, 2=high, 3=max) resolved per task
and sent per call. `max_tokens` remains constructor-only in
`llm_manager.LLMConfig`; only the factory reads the env and passes it.

## Observability (2026-11-04, streaming upgrade 2026-11-07)

The 2026-11-04 stall diagnosis - a legitimate giant 02-generate call ran while
the log stayed silent for its whole duration - added a heartbeat layer. The
next slow run is diagnosable from the log alone:

- Every stage transition prints a live line: `[02-generate] starting` /
  `[02-generate] ok in 84.2s (claims=12 blocks=15)`.
- Every model call is bracketed: `model call started (validation round
  1/5...)`, then while it is in flight a heartbeat every 60 s (`still
  waiting on the model (60s, 42 chunks received...)`), then `model call
  finished in Xs (prompt_tokens=..., completion_tokens=...)`. A thinking
  model legitimately grinding for ten minutes now looks like work, not like
  a hang - and the chunk counter distinguishes "thinking, no tokens yet"
  from "streaming steadily".
- Rejected attempts print too (`attempt 2 rejected: ... -> retrying with the
  error fed back to the model`), so gate retries are visible.
- `meta.json` records `finish_reason` per attempt (2026-11-05; it used to be
  discarded, so a server-side context-limit truncation looked like a
  mysterious parse failure). A `length` cut is rejected with plain advice
  ("make the page more compact") instead of letting the model chase a broken
  JSON error.
- `status.json` stage entries carry `elapsed_s`; `run_report.json` aggregates
  `stage_durations_s` per stage (multi-round stages accumulate across rounds,
  resumed stages inherit their previous attempt's measurement) plus
  `started_at` / `completed_at`.

Ledgers (2026-11-08, founder's logging ask): the progress lines answer "is
the job alive"; the ledgers answer "what are the agents actually failing at",
which is what prompting fixes need. Two append-only JSONL files per run:

- `calls_ledger.jsonl` — one line per model attempt: `answered` (latency,
  time-to-first-content as the thinking proxy, token usage, finish reason),
  `rejected` (the exact violation fed back), or `transport-failure` (last
  heartbeat + error class). A mid-call death now writes `meta.json` too —
  previously only `request.json` survived, so a killed call left no evidence
  of how long it ran or where it died.
- `issues_ledger.jsonl` — one line per reviewer-found issue (stage, call,
  severity, category, block, unverified flag). 09-review's issues carry a
  category from a fixed enum (`answer_key`, `fact`, `drawn_behaviour`,
  `inconsistency`, `visual_language`, `frame`, `accessibility`, `rendering`,
  `concept_map`, `other`); 03-check's issues aggregate as `content` until its
  prompt gains the field. The deterministic concept-coverage findings are
  tagged with call `concept_map` so cross-run analysis can separate them from
  model-found issues.

`run_report.json` rolls both up (`model_call_stats`, `issues_found`), and
`scripts/issue_report.py` aggregates them across runs: per-stage call stats
(thinking seconds, max completion tokens, `length` cuts — the thinking-loop
signature), issue counts by stage/severity/category, and recurring findings
(the same block+class across catcher rounds, i.e. the plateau signature).
Run it against the host mirror: `scripts/publish-artifacts.sh` then
`python3 scripts/issue_report.py`.

## Resume and freshness

- `python pipeline.py "Motion" --class 9` on a run that already exists (same
  chapter+class+fingerprint) resumes it: stages marked ok are skipped and their
  outputs reused; pending stages run. This is the sanctioned recovery for an
  infra kill (node reboot, OOM, manual `minikube stop`).
- `--fresh` wipes the previous run dir first — the operator's "regenerate this
  page from scratch" button (e.g. after prompt improvements).
- `--run-id` keeps parallel attempts of the same topic (each its own dir).
- In the cluster, `runs/` lives on the `zivon-sources` PVC (subPath `runs`), so
  stage artifacts — and every attempt's evidence — survive pod death.
- `PIPELINE_VERSION` (factory/stages.py) is part of the fingerprint. It is
  bumped whenever stage contracts change, so a run dir built under the old
  contract can never be resumed silently into new code — the guard refuses it
  and says to pass `--fresh`. It is **9** since 2026-11-10 (founder bug
  reports after the first Go-model run: topic identity moved to the CHAPTER —
  deterministic slug + display title, so a re-run REPLACES the chapter's
  directory instead of publishing a duplicate page under a model-invented
  tagline; 11-link prunes stale same-chapter duplicates; and the authoring /
  review contracts changed: numeric-check answers are bare numbers, diagrams
  carry the CONTENT law, simulations carry axis-follows-data, and the design
  reviewer's in-figure-text and graph-content checks). Version-8
  pages were named by the model's lesson headline — re-trigger with
  `--fresh`. It was 8 since 2026-11-09 (the reviewfix spec-correction channel:
  FIX_PLAN carries corrected block objects, pages re-render from block specs,
  and resume prefers the corrected draft).
  It was 7 for a few hours on 2026-11-09 (the kit-refactor's lint contract:
  `lint_page_css_scope` rejects model-authored page.css that sizes the canvas
  or re-styles kit classes) — and that release also carried the first
  incomplete shell-strip fix to the 0.3.17 images without a re-pin, which is
  why the order below matters. Version-6/7/8 dirs are refused (re-trigger
  with `--fresh`).
- The learner class is per-run input, never config (founder decision
  2026-11-06): `config.json` carries no `learner.class_level` at all - a
  config default for a per-run value is a hardcode. `--class` pre-sets the
  class before the fingerprint; without it, `01-locate`'s chapter supplies it
  (loud print). Consequence: every version-4 run dir - built while a config
  default class leaked into its prompts and fingerprint - is refused on
  resume; re-trigger those chapters with `--fresh`.

## Privacy

The pipeline takes no learner data as input. The only learner-related config
left is `learner.language`; the learner CLASS is per-run input (`--class` or
the located chapter), never a stored value. Run artifacts contain source text,
prompts and model output only.

## Rendering and frontend layering

- Shared layer (hand-maintained, in repo): `frontend/assets/zivon.css`
  (doctrine tokens, components, local fonts), `frontend/assets/zivon.js`
  (quiz wiring, ZivonSim runtime, course list, pen-underline generator),
  `frontend/index.html` (courses page), `frontend/courses.js` (generated).
- Per-topic layer (generated): `frontend/courses/class-N-physics/<slug>/` -
  index.html, page.js, page.css, manifest.json.
- Pages carry a strict CSP (`default-src 'none'; connect-src 'none'; ...`),
  load JS only from `'self'`, bundle fonts locally, and make zero external
  calls. The linter enforces this mechanically.
- Simulations are model-written but constrained: one `ZivonSim.register(...)`
  skeleton per block, canvas 2D only, CSS scoped under the block's own class.

### Content identity, hooks and the catalogue (2026-11-15)

The generated page is a handoff, so it names itself and its parts (block schema
reference: `docs/content-factory/blocks-schema.md` § "Content identity and block
metadata"):

- `factory/identity.py` is the single place that derives `chapter_id` /
  `lesson_id` (`class-9-motion`), `concept_id` (`class-9-motion-sec-03`),
  `content_hash`, and repairs an unusable chapter title. Page furniture from a
  PDF text layer ("Grade", "Grade 7", a running header) never reaches a
  manifest; if no usable title is left the render fails loudly.
- `factory/locate.py` reconstructs the chapter title from the opener's display
  lines (wrapped titles, drop caps) instead of taking the first title-shaped
  fragment it finds, and it rejects chapter-marker followers that are prose.
- `factory/sections.py` resolves block -> section ownership: a block's authored
  `section_id` wins, otherwise prose overlap derives it, and the assignment is
  monotone so a section owns a contiguous run. The same map is used for every
  locale (translation changes words, never structure).
- `factory/hooks.py` is the hook contract as a checker (`hook_issues`); the
  renderer refuses to ship a page that fails it, `08-fixloop`/`10-reviewfix`
  re-emit through the same body builder (so a repair round cannot drop the
  section wrappers or concept hooks), and it is the assertion P4 registers for
  the eval cards.
- `write_courses_js` also writes `catalogue.json` from the same manifest scan,
  so the browser file and the machine catalogue cannot drift.

`PIPELINE_VERSION` stays **9**: the concept-map producer, deterministic final-gate
resume validation, race-safe persistence and canonical A2 identity resolution
are additive to the v9 artifact shape. Merged review reports carry
`REVIEW_CONTRACT_VERSION=2`; legacy reports without it fail closed on resume.

### Catalogue v2 publish, locale hrefs and the version guard (P5, 2026-11-16)

Stage 11 is the publish boundary. `factory/catalogue.py` owns the contract the
product layers consume:

- **One catalogue, one derivation.** `catalogue.json` is machine-readable
  (`catalogue_version: 2`): one entry per topic carrying the manifest-v2 core,
  `href`, `chapter_number`, `localized_hrefs`, narration coverage and
  `pipeline_version`. `courses.js` is written FROM that file, never from a
  second scan - so a browser surface cannot disagree with the machine
  catalogue. Entries keep the product ordering (class -> chapter number ->
  chapter -> title; unknown numbers sort last).
- **Locale hrefs are route-aware.** `localized_hrefs` is computed from what is
  actually on disk: `<topic>/<locale>/index.html` (shipped layout) or
  `<frontend>/<locale>/<topic>/index.html` (reserved prefixed layout). A
  promised locale with no route is listed in `missing_locales`; it never
  silently points at the English page. F1's hub renderer consumes this field
  and may show the honest English-only marker from `missing_locales`.
- **Each localized route has a `manifest.json`.** `zivon.js` reads it for
  localized read-aloud; the publish flow preserves the previous locale
  manifest (including its already-generated audio addresses) when its block ids
  still describe the page, otherwise writes an honest `available: false`.
- **The version guard.** The catalogue records `pipeline_version` per topic and
  an `integrity` block (`status`, `versions`, `mixed_versions`,
  `missing_versions`, `grades`). Stage 11 writes/marks a mixed tree loudly; the
  publish script refuses it. A page with no `pipeline_version` (pre-manifest-v2)
  is `incomplete`, not "version 9 by assumption".
- **The publish smoke** (`python3 -m factory.catalogue check --strict`) checks
  every catalogue/courses href, every declared locale route + i18n bundle +
  locale manifest, the P1 hook contract on every page, `lesson_title` and a
  usable `chapter.title`, every sitemap URL, robots' sitemap pointer, narration
  assets (reported, never claimed), and the absence of the dev placeholder base
  URL. `factory.link` runs the build half on every publish; the strict check is
  the publish-script gate.

## Design doctrine flow (open-ended)

Visual style lives in exactly one place: `docs/frontend/design-doctrine.md`
and its lesson-page examples (`docs/frontend/design-doctrine-lesson*.html`).
The factory holds no design information in prompts or code - `factory/design.py` is the
single point where it touches design, and it hands the LIVE documents to the
model stages at build time. Founder rule (2026-11-04): anybody who reviews,
writes or edits page code gets the doctrine AND the lesson-page example; the
main (post/brand) example is out of factory context so its single-file demo
style cannot bleed into generated pages. The example block is labelled
"VISUAL STYLING REFERENCE ONLY" before the example bodies: the examples show
how a finished page LOOKS and how COMPLETE it is - their topic, facts and
questions belong to an unrelated chapter and must never be reused or imitated,
and content coverage is dictated by the source material, never by the
examples (founder diagnosis 2026-11-04: the old example's plain-simple
content was bleeding into generated pages). The candidate "example lesson
page 2" (full coverage of NCERT ch. 6) was superseded on 2026-11-05: the
founder had a stronger model rebuild it with sound layout code plus the
**LessonKit** alignment kit, and that file replaced the live example
(`docs/frontend/design-doctrine-lesson-example.html`); the candidates folder
was deleted. The kit is shell-owned: `frontend/assets/zivon.js` carries the
same LessonKit code, every generated page gets ruled-line alignment, baseline
normalisation and the title pen underline from the shell, and the loader
header tells the model the kit is shell-owned and must never be copied into
a page (doctrine v1.4, §10.2). The founder's same-day second pass (doctrine
v1.5) externalised the kit as `docs/frontend/lesson-kit.js` beside the example
(the example guards: no kit loaded, no page; the examples glob is HTML-only on
purpose, so the kit implementation never enters model context), ruled ONE
content-width token `--page-w` (47rem) with no per-block max-widths, and fixed
the vt-diagram labels and the recoil drawing.

- **02-generate** gets the doctrine document (its diagram rules govern the SVGs
  the generation specs) plus the parsed palette; diagrams no longer invent
  colours. The mechanical SVG element contract stays pinned; the doctrine's
  hand-drawn language is expressed with the allowed elements only.
  Computed-geometry figures (graphs, areas under curves, trajectories) are
  routed to `simulation` blocks (founder call 2026-11-09, after run 032406's
  b-09 fatal: a rectangle drawn for the trapezoid area under a slanted v–t
  line — hand-placed SVG coordinates drift from the physics) — `diagram`
  blocks spec constructive geometry only (schematics, rays, free-body
  arrows, apparatus); every plotted point of a graph is computed in JS from
  the page's equations by the Visual Builder.
- **05-interactive** gets the doctrine document, EVERY example page the glob
  finds, the palette, and a medium-translation bridge line: the shell (grid,
  cards, tape, controls) is renderer-built; the model fills one canvas
  simulation inside a paper card, reads the examples for the visual language
  and never copies their structure. Geometry is computed, not drawn
  (founder call 2026-11-09): every curve, plotted point and derived number
  is computed in JS from the cited equations at draw time (loop the domain,
  evaluate per point) — hand-computed coordinates are the observed drift
  class, equations are exact by construction.
  Since doctrine v1.6 the examples are
  kit-based demos (they link the same zivon.css/zivon.js the shell ships), so
  a model that copies their structure gets kit-consistent output by
  construction; the kit contract is additionally enforced by lint
  (`lint_page_css_scope`: every page.css selector must be inside the block's
  `.zn-sim-<id>` scope; canvas sizing declarations are rejected).
- **09-review-design** (the review split, 2026-11-08) gets the doctrine
  document AND the lesson-page example, plus a checklist item: a clear
  doctrine violation is major; one that misleads the learner about what moves
  or what is correct is fatal. Its sibling call **09-review-facts** checks the
  page's truth (answer keys, cited facts, drawn behaviour, HTML-vs-JS
  consistency) and deliberately carries no visual-language context.
- **08-fixloop** and **10-reviewfix** (2026-11-04) get doctrine + example +
  palette too: they rewrite page code, so they must fix toward the reference
  language, not drift from it while repairing.

Open-ended by construction: a doctrine edit flows into every future run with
zero pipeline changes, and a new lesson example file matching the glob joins
every code stage's context automatically. The palette is parsed verbatim from
`frontend/assets/zivon.css` (canvas code needs concrete hex values; page.css
uses the variables by name), so generated colours match the shell that
renders around them.

Budget: the composed block must fit `limits.max_chars_design_context`. If the
doctrine outgrows the model's context the pipeline fails loudly with the
numbers - it never silently truncates.

The shell itself (`render.py`, `zivon.css`) is the human-maintained
implementation of the doctrine. On 2026-11-04 the §10 lesson shell was pulled
forward from Phase 4 and ported; the founder's design batch the same day
retyped it per doctrine v1.3: `zivon.css` implements §10 for topic pages
(taped paper cards, typed Courier Prime body on a strict 36 px ruled rhythm,
Caveat only on titles/headings/annotation labels, clean diagram geometry,
fixed-height visual boxes), scoped so nothing leaks into the landing shell (§10
scope guard). The `handify_svg` hand-stroke pass in `render.py` was retired -
model diagram SVG renders exactly as authored; only annotation arrows may
carry hand strokes (now a prompt-side instruction in 02-generate). Frame
adaptation is a harness guarantee: the perf gate measures horizontal overflow
at each profile's viewport (360 px weak-android, 1280 px mid-laptop).
Remaining §10 items stay Day-9 work: the two-column page grid and the language
bar.

## Performance budgets

`testing/content_factory/perf/profiles/*.json` are the tuning knobs (viewport, CPU throttle
rate, RAM ceiling, load/FCP budgets, FPS floor, core pinning). The default
shipping gate is `weak-android.json` (750 MB browser-tree RSS per the
founder's spec, 4x CPU throttling, 2 cores). The harness measures
Navigation Timing, FCP/LCP, peak Chromium-tree RSS via psutil, and rAF FPS,
and fails on any console/page error.

The staged pages are loaded from `file://` (no server in the perf stage), which
gives the document an opaque origin and CORS-blocks the shell's woff2 font
preloads - a test-transport artifact, not a product defect (production serves
the same files over HTTP(S)). The harness therefore launches Chromium with
`--allow-file-access-from-files` (`CHROMIUM_LAUNCH_ARGS` in
`testing/content_factory/perf/harness.py`); 06-render's screenshot pass uses
the same flag so reviewer captures render with real fonts. Test-only.

**Loosened 2026-11-04 (founder decision):** the gate's load/FCP budgets are
raised (load 2.0 → 6.0 s, FCP 1.2 → 3.5 s) while the pipeline's first real
generation runs are being diagnosed - no generated page has yet been measured
against the tight numbers, and a strict-but-unmeasured gate would only add
repair rounds to the timing story. The 750 MB RAM ceiling, 24 fps floor under
4x throttle, and 2-core pinning stay at founder spec. Tighten load back
toward < 2 s at the Phase 4 frontend pass using measured numbers from 07-perf
reports.

## Pending work - accounted for, not yet built (tracked here so the plan is never lost)

The pipeline above is the build-time content factory. The rest of the system
was specified in `docs/product` + `docs/backend` (02 vs 05 design bundles),
and each item below has an owner in the orchestration plan. Until built, the
content factory's output (this doc) is the shipped product.

- **Core backend monolith (EX0)** - the `backend/` package every other
  runtime service plugs into: FastAPI modular monolith per ADR-0005, REST
  endpoints (API-001..009 + admin surface), PostgreSQL 16 + Alembic core
  tables, the credit guard (ADR-0015 tranche/cap/demo toggle), identity and
  device pseudonymity, TTL/sync cron jobs. Served as one Deployment + Service
  (k8s 25-28/53). `voice/` mounts into it; the voice backend must not build a
  parallel app or image.
- **Voice agent (EX1)** - `voice/` package: Prisma v3.0 (STT) + Timbre v3.0
  (TTS) with Gemma 4 26B A4B brain via Gemini API key (Gate A), sentence-
  chunked streaming TTS (speech before generation completes), thinking-out-
  loud (filler vs summary blocks - evaluated in the spec), page-context
  anchoring over WSS /v1/voice. k8s 17-18 only if an ADR splits it from the
  monolith. Spec: `docs/specs/voice-agent/` (SP1).
- **Translation pipeline (EX2)** - build-time Evon v3.3 translating one text
  block at a time through the llm-manager node (ADR-0013 build-time,
  ADR-0009 locale model). Spec: `docs/specs/translation/` (SP2).
- **Logging manager + dashboard (EX3)** - `logging_manager/` client/node,
  admin dashboard v0, log retention/sync (k8s 23-24/51). Spec:
  `docs/specs/observability/` (SP3).
- **Separate eval framework (EX4)** - `evals/` as a first-class package,
  step-wise evals moved OUT of unit tests into golden sets + reviewer
  calibration (k8s 52). Spec: `docs/specs/evals/` (SP4).
- **Frontend completion (EX5)** - site shell fully built to the doctrine +
  SEO/discoverability (`seo-plan.md` in `docs/specs/frontend/`): per-locale
  hreflang, sitemap/robots generation in the publish flow, JSON-LD Course
  structured data, Open Graph cards, Core Web Vitals inside the existing
  budget, no third-party trackers (child-privacy guardrail). Spec: SP5.
- **Narration stage (EX8)** - the TTS wrapper: `factory/` narration stage
  pre-generating per-block read-aloud audio with Timbre v3.0 at build time
  (C-051), A-15 1,500-credit build tranche budget guard, opus content-hash
  assets, nginx ST-04 audio route. Spec: `docs/backend/` §6.2 + features.
- **CI/CD readiness (EX6)** - per-service CI jobs (backend/mono, voice,
  dashboard, translator, narration, evals), the promotion pipeline, required
  checks, K8s env/Secret runbooks. Design constrained by
  `docs/deployment/cicd.md` and the just-fixed gate-integrity rules there
  (pinned tools + no silent downloads + no vendored code in the format gate).
- **Gap closure (EX7)** - everything in the WS2 gap register
  (`docs/specs/gaps/`): WS auth, runbooks/drills, live promotion practice.
- **Bonus content tooling (human-in-the-loop judgement calls, do later):**
  HTML-to-text fallback checker/paragraph alignment, numbered-band
  consistency (block-step numbering vs text), unit/dimension checker,
  vocabulary/spelling enforcement, audit-advice generator, table-of-contents
  generation, standalone diagram/table builders, curriculum-gap analysis
  against the block schema. Each is small; none is on the Gate A-C path.

