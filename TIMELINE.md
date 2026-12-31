# Build Timeline

> **Status 2026-11-15 — startup track.** The Great Indian AI Internship Challenge track is
> closed. Zivon is now a post-challenge startup build with **no external deadline**; the
> **10 Nov 2026, 11:59 PM IST** deadline and the Gate A–D ladder below are **historical**.
> The challenge plan and the dated execution log are preserved as the record, not the current
> plan (the only edits are the status block and the historical markers on closed sections).

## Status 2026-12-31 — factory model switch to OpenCode Go `muse-ember-1.1`

**Founder decision 2026-12-31 (no silent model swap):** the content factory's
model is now OpenCode Go **`muse-ember-1.1`** (catalog name "Muse Ember 1.1";
variants minimal/low/medium/high/xhigh/max; $0.07/$0.35, billed to the Go
subscription) on the existing OpenAI-compatible endpoint
`https://opencode.ai/inference/go/openai/v1` (`ZIVON_BASE_URL` unchanged).
**Live probe evidence:** with the current valid runtime key, HTTP 200,
`finish_reason=stop`, content `42`, `usage.opencode.billing_source='go'`, 108
reasoning tokens — tiny `max_tokens` such as 32 can return empty content, while
normal pipeline caps are unaffected. It replaces **`deepseek-v4.1-flash`** and
the old local **`qwen3.8-flash-next-iq3_xxs`** fallback for the factory
pipeline; the historical comments in `k8s/infra.env` are preserved as record,
with the current setting marked as authoritative.

**Files changed:** `k8s/infra.env` (`ZIVON_MODEL="muse-ember-1.1"` + dated
superseding comment and historical-ladder marker), `.env.example`, `README.md`
(current stack bullet, quick-start export, tech-stack row),
`docs/content-factory/config-reference.md` (`ZIVON_MODEL` row),
`AGENTS.md` (current-stack routing table), and the gitignored local
`/home/archit-gore/projects/zivon/.env` (`ZIVON_MODEL` line only).
**`PIPELINE_VERSION` stays 9** — model config does not enter the fingerprint,
so this is a config + docs change with no pipeline code or image change.

**Explicitly unchanged (at the time of this decision; superseded later the same
day by the subsection below):** the personalized-learning route
(`ZIVON_PERSONALIZED_MODEL` / D-PL-07, DeepSeek V4.1 Flash via its own
`ZIVON_PERSONALIZED_*` secret) and the voice tutor (Gemma 4 26B A4B via the
Gemini API). Key-free checks on the isolated branch: `testing/docs` (63/63 OK),
`testing/content_factory/unit/test_config.py` (30/30 OK), and `git diff --check`
clean. No secrets in files, commits, or PR.

## Status 2026-12-31 (later) — personalized learning follows `ZIVON_MODEL`

**Founder decision 2026-12-31:** personalized learning must use the SAME
"intelligent" pipeline model as the rest of the factory — currently OpenCode Go
`muse-ember-1.1` via `ZIVON_MODEL` — and link back to that **single config
value** rather than maintain a separate model choice (`deepseek-v4.1-flash`).

- **Model ID:** `backend/config.py` now resolves `personalized_model` (teach /
  decide, `ZIVON_PERSONALIZED_MODEL`) and `personalized_llm_model` (artifact
  builder, `ZIVON_PERSONALIZED_LLM_MODEL`) to `ZIVON_MODEL` by default, with
  no hardcoded model ID anywhere in `backend/config.py`, `.env.prod.example`,
  or `docker-compose.prod.yml`. Explicit override env vars remain for the code
  that already supports them; an enabled turn engine or artifact builder with
  no resolved model ID refuses to boot loudly.
- **D-PL-07 route / secret separation stays:** personalized learning still
  uses its own `ZIVON_PERSONALIZED_*` base URL and `zivon-personalized-env`
  runtime secret, in-process `llm_manager`, separate from both the voice tutor
  and the factory. Only the model ID follows `ZIVON_MODEL`.
- **Propagation:** `scripts/apply-k8s.sh` renders `ZIVON_MODEL` into
  `zivon-voice-config` (consumed by `k8s/27-core-backend.yaml`, which is
  rollout-restarted on apply); the compose path passes `ZIVON_MODEL` into
  `core-backend` from `.env.prod`.
- **Docs updated:** `AGENTS.md`, `docs/backend/adr/0030-personalized-learning.md`
  (dated amendment), `docs/specs/personalized-learning/agent-and-rag.md` §5/§7,
  `docs/content-factory/config-reference.md`,
  `docs/deployment/founder-cutover-runbook.md`, `docs/deployment/kubernetes.md`,
  `k8s/infra.env`, `.env.prod.example`, `docker-compose.prod.yml`, and the
  personalized session eval goldens (`muse-ember-1.1`).

## Status 2026-11-19 — startup track

**Founder scope decision (2026-11-19): the working prototype covers one class only —
Class 10** — the four NCERT Physics chapters (Light – Reflection and Refraction, The
Human Eye and the Colourful World, Electricity, Magnetic Effects of Electric Current) —
**not all four classes.** The older multi-class prototype scope in the 2026-11-15 block
below ("Class 9/10 Physics content complete") is **superseded** for the prototype; it
stays as written for the record. The product's subject scope (academic Physics,
Class 9–12) is unchanged. Execution record:
[`docs/content-factory/class-10-campaign.md`](docs/content-factory/class-10-campaign.md) —
the four chapter ids, the current state (**Light generated in a founder-local run, three
pending**), the **local-only generation rule** (campaign runs on the founder's machine
through `llm_manager`, never as cluster `k8s/20` Jobs), and the per-chapter
translation / narration / assessment / series / publish gates with their exact
environment-variable names.

**Wave status (2026-11-19):** W5 — **F8 SWOT merged** (PR #76) and **F10 admin panels
merged** (PR #78); **F11 end-to-end integration + E2E evals pending.** W5.5 — **PL1
merged** (PR #77, 2026-11-17), **PL2 merged** (PR #79, 2026-11-18; the replay-contract
fix landed as PR #87, 2026-11-20), **PL3 (generated
artifacts) merged** (PR #80, 2026-11-19), and **PL4 (frontend) landed 2026-11-19** — the
login-required `/app/personalized` hub and session screens, the settings
personal-instructions section, saved-session resume/export/delete UI, the sandboxed
artifact viewer integration, and every honest state (contract:
`docs/specs/frontend/personalized.md`); **PL5 (evals/security/QA) merged** (PR #86,
2026-11-20). The W5.5 resume slice (2026-11-20) replaced the hub's dead
completed-row Continue with the real resume path: `API-PL-16` `POST …/resume`
(completed → active, state/messages/checks/turn_count preserved), the
hub/session Resume action with the cap-exhausted start-new state
(`E-PL-TURN-CAP` — the 60-turn cap is never bypassed by resuming), and the
`personalized.session.resumed` event. Durable
deployment also pending (the challenge demo tunnel is historical). The status block
and dated log below are preserved as written.

**Model-call policy (founder decision 2026-11-20):** the factory now sends a scoped
`ZIVON_CONTENT_MAX_TOKENS` completion cap (default 131,072; 0 = no cap) instead of
relying on the gateway default. The 2026-11-04 no-cap rule is superseded for the factory:
with `reasoning_effort=none` the gateway capped output at 8,192 tokens, and `minimal`/`low`
burned ~49k reasoning tokens before truncating. Thinking effort is now a separate numeric
quality knob (`ZIVON_REASONING_EFFORT*`: 0=none, 1=low default, 2=high, 3=max) resolved per
task (`_GENERATE`, `_CHECK`, `_REPAIR`, `_REVIEW`, `_TRANSLATE`), so it can be raised without
changing the output cap. All tasks ship at `1` (low) for the Class 10 campaign.

## Status 2026-11-27 — concept-map gate hardening follow-up (issue #118)

PR #117 shipped the pipeline-produced section → curated-concept map
(deterministic 09-review gate, bounded 10-reviewfix routing, persistence on
final pass). The post-merge review (issue #118) found one blocker and five
majors; the follow-up branch fixes the code items:

- **Durable persistence (blocker):** the verified map is written (durable run
  artifact `runs/<run_id>/09-review/concept-map.json`, then the tracked file,
  both atomic) BEFORE `09-review` is marked ok; failures fail the stage with
  `map_persistence_failed` (`PersistenceError`) and a re-trigger retries from
  the saved passing report. `k8s/20` mounts the zivon-sources PVC at
  `/app/sources/syllabus` (subPath `syllabus`) and seeds it no-clobber from
  the image (`seed-syllabus` initContainer, the k8s/30 pattern).
- **Canonical chapter resolution:** the syllabus is resolved by class + FULL
  normalized title (or a recorded `aliases` list) — never the renderer's
  truncated 40-char slug key — so Sound Waves and the long class-11/12
  chapters see their curated vocabulary; missing vs corrupt vs zero-concept
  syllabus states are distinct and printed loudly.
- **Section-scoped keyword coverage + reviewer context:** keyword checks only
  count blocks under the mapped sections (a remap without teaching is caught);
  the facts reviewer receives the effective map plus curated concept
  titles/descriptions. Fixer-appended blocks honor their explicit
  `section_id`, and a block-mutation round refreshes the manifest before
  re-review/staging sync.
- **Eval coverage:** `EV-REV-002` gains `DET-REV02-CONCEPT-MAP-GATE` (4/4
  seeded `SD-CM-001..004` defects, empty-map fails, clean map passes, facts
  context asserted — `0` model calls, runs in smoke). `REVIEW_REPORT` is its
  own schema (the judged `concept_map` validates).

**Founder-local (the local agent owns these; the cloud agent cannot run
models):** `python3 -m evals run --card EV-REV-002 --suite full
--fail-on-regression`, `python3 -m evals run --suite full --fail-on-regression`
and `python3 -m evals calibrate --stage all` on the real configured route with
evidence saved under `evals_runs/`; then the Magnetic Effects regeneration with
`--fresh` (missing concepts repaired by bounded `10-reviewfix`, never a
pipeline re-run), `scripts/verify_magnetic_manifest.py` exiting 0 on the
regenerated lesson, and `python3 -m factory.exam --class 10`.

**Same branch, second batch (2026-11-29, from the local review loop):** the
review of the follow-up branch found five majors and four minors, all fixed
in place: (1) a saved PASSING 09 report now resumes the map persistence
before any model call — the `map_persistence_failed` state no longer spends
two fresh review calls after the mount is repaired (zero-call test proves
it); (2) 10-reviewfix corrections are held to the FULL deterministic rule
suite (`run_all_rules` on the merged draft — an uncited teaching block costs
its round instead of passing; the fixture no longer encodes uncited content
as valid); (3) the facts prompt's return contract names the `concept_map`
category its context asks for; (4) the factory image is bumped **0.3.23**
everywhere (gotcha 9 — the PR changed runtime code but kept 0.3.22; the
stale 0.3.17 evals/log-retention/compose references lifted too); (5) `k8s/20`
carries `fsGroup: 1000` + `OnRootMismatch` (the k8s/52 pattern — a
root-owned provisioned PVC would otherwise lock out the uid-1000 seed and
factory; pinned by the new `testing/deployment` manifest tests, wired into
CI's suite loop); (6) the review report OMITS `concept_map` when no map is in
effect instead of emitting a schema-violating null; (7) a self-id syllabus
alias no longer resolves unrelated titles; (8) the manifest refresh updates
legacy `block_counts` too; (9) the kubernetes runbook documents the syllabus
mount, seed, fsGroup, re-seed procedure, and the `map_persistence_failed`
operator check. Cluster execution remains founder-local: the manifest
contracts are pinned by unit tests here, not verified on a cluster.

## Status 2026-11-21 — F11 hermetic E2E suite rebuilt and green (63 tests)

F11's acceptance-flow suite landed on `feature/w-f11-e2e` after the previous
session's tree was lost to a sandbox recycle (the salvage commit kept only the
scaffolding; this PR rebuilds to the same spec). **The suite is exactly 63
tests: 60 HTTP-layer acceptance flows (FastAPI TestClient over the real app +
the seeded in-memory SQLite store) + 3 Chromium browser smokes**, and
`python -m unittest discover -s testing/e2e -t .` exits 0 key-free in the
sandbox. Hermetic by construction: Prisma STT + the tutor brain are doubled at
the `app.state.speaking` seam, transactional email uses the dev sink, the F10
dashboard panels read the seeded store's REAL aggregates through a
psycopg-shaped SQLite cursor (no fake numbers), grading is server-side, and
the browser layer boots the real app under uvicorn on 127.0.0.1 — skipping
honestly with a reason when uvicorn/Playwright/Chromium is absent. The ten
§17.1 flows are covered at the honest states (guest guards, answer-key
withholding until commit, idempotent submits, fail-closed 503s, kid-session
never-grants-staff checks). CI: `testing/e2e` joins the path-guarded Wave-E
loop in the `tests` job (one list change, no new job).

## Status 2026-11-15 — startup track

Founder decision Q-0 (2026-11-15): the challenge deadline and its P0/demo ladder are history;
no external deadline governs the build. The product scope is the frozen full-frontend plan
(2026-11-13: `FEATURE-MAP.md` + `REQUIREMENTS.md`, workspace-local under `tmp/full-frontend/`
and not committed; restated in `docs/product/`, `docs/specs/frontend/`, and
`skills/zivon-frontend-product-skills/`).

**Current milestone — a working prototype for product-market-fit testing:**

- Class 9/10 Physics content complete, with live lessons in EN/HI/Hinglish (full translation
  path; a missing translation is a publish failure, not a silent fallback — Q-2).
  *(Superseded 2026-11-19: the prototype covers **Class 10 only** — see the Status 2026-11-19
  block above and `docs/content-factory/class-10-campaign.md`; this line stays as written
  for the record.)*
- The full consumer frontend: public site + catalogue, lesson shell, guest-first identity,
  dashboard/progress, practice, speaking, tests/series, SWOT, settings, admin.
- Personalized learning (W5.5, added 2026-11-17): a login-required teach → check → adapt
  loop with account-level personal instructions, saved conversations, and sandboxed
  generated artifacts — free prototype, no paywall or payment.
- Pipeline quality good enough to keep producing content unattended: metadata/hooks, quality
  gates, assessment/series stages, publish integrity (P1–P5).
- Exam-paper content gated by the `docs/compliance/` memo (Q-8); it stays behind a feature
  flag until that memo lands.

**Wave order** (from the workstream handshake; each wave ends at its exit gate):

| Wave | Parallel work | Exit gate |
|---|---|---|
| **W0** | founder decisions + handshake | decisions answered (done 2026-11-15) |
| **W1** | P1 metadata/hooks · P4 quality gates · F0 foundation · C0 compliance · W0 docs reframe | P1 hooks on a rendered page; P4 a11y/byte-budget/eval-schema plan + telemetry rows; F0 boots with DB + auth skeleton |
| **W2** | P5 catalogue/publish · F1 public+catalogue · F4 lesson shell | one homogeneous catalogue + one lesson shell consuming P1 hooks |
| **W3** | P2 assessment content · F2 identity/settings · F3 dashboard/progress | 1 chapter of practice + speaking rubrics; progress events land |
| **W4** | P3 exam/series · F5 practice · F6 speaking · F7 tests/series | one Class 10 Physics-section paper + one Class 12 full paper; screens work on real data |
| **W5** | F8 SWOT · F10 admin · F11 integration | end-to-end flow on one chapter; E2E evals; rehearsal |
| **W5.5** | PL1 data/auth/preferences/chats/quota · PL2 RAG/teaching agent · PL3 artifacts · PL4 frontend · PL5 evals/security | one Class 10 chapter taught end-to-end with citations, resume, one sandboxed artifact, and honest quota states; `EV-PL-001…005` green |

### W5.5 — Personalized Learning (added 2026-11-17)

Founder correction that binds the wave: **pure free-tier prototype, login required, no
paywall and no payment.** Quotas/rate limits and artifact caching control cost and fairness;
there is no plan, subscription, entitlement, or pricing change. The spec is
[`docs/specs/personalized-learning/`](docs/specs/personalized-learning/README.md).

What ships: account-level **personal instructions** in `/app/settings` (injected into the
lesson tutor and personalized learning, lower priority than safety); the login-required
`/app/personalized` hub and **teach → check → adapt** session with a short diagnostic,
citations on every teaching turn, progressive difficulty to board-style, explicit mastery
evidence, and resume/history/export/delete; **saved conversations** as one store (text and
artifacts only, no raw audio); and **sandboxed interactive artifacts** generated at runtime
with the factory's doctrine/lint discipline and a text/diagram fallback.

Dependencies: W1 F0 (accounts/sessions/CSRF, app shell), W2 F4 (lesson shell + published
lesson manifests), W3 F2 (settings) + F3 (progress events), W4 P2 (`question_bank` import),
the RAG index builder over cached NCERT text, and the `llm_manager` OpenCode route. The
personalized agent runs on **DeepSeek V4.1 Flash via the OpenCode API key**, separate from
the Gemma voice tutor and the factory credentials — that is `D-PL-07`, **accepted by founder
decision (2026-11-18, ADR-0030)**: the route goes through the in-process `llm_manager`
OpenAI-format path with its own runtime secret, there is no paywall, login is the only gate,
and the teaching turn stays an honest `503 E-PL-MODEL-DOWN` until PL2 wires it (see
`AGENTS.md` model routing, which records the same row as accepted).

Workstreams and file ownership: [`workstreams.md`](docs/specs/personalized-learning/workstreams.md)
(PL1 data/auth/preferences/chats/quota · PL2 RAG/agent/teaching loop · PL3 artifacts · PL4
frontend · PL5 evals/security/QA). Founder decisions D-PL-01…11 (quota numbers, RAG
corpus scope, artifact limits, instructions availability, retention, latency/cost budget,
routing, email verification, one-store/artifact-origin, doctrine, **login scope**) are in
[`decisions.md`](docs/specs/personalized-learning/decisions.md): **D-PL-05** (90-day
retention, no cold copy, counsel review before any scale-up), **D-PL-07** (routing) and
**D-PL-09** (one conversation store + dedicated production artifact origin) are accepted and
recorded in `docs/backend/adr/0030-personalized-learning.md` (2026-11-18); the remaining
eight are open recommendations, and each open one is labelled a recommendation wherever the
spec states it.

**Progress (2026-11-19):** PL1 landed (2026-11-17), **PL2 landed (2026-11-18)**,
**PL3 landed (2026-11-18)** — the sandboxed generated artifacts end to end (request
contract, content-addressed cache, hard lint, D-PL-07 builder engine
fail-closed, render gate + sandbox red-team, API-PL-13/14, viewer host bridge,
`EV-PL-003` green key-free), with PL2's teaching turn calling `ensure_artifact`
through `app.state.personalized_artifact_builder` — and **PL4 landed (2026-11-19)**:
the session screens, the hub, the settings section, and the artifact viewer
integration (`docs/specs/frontend/personalized.md`); PL5's evals/security slice landed
(PR #86, 2026-11-20) — see below.
**Resume slice landed (2026-11-20):** the real resume path (API-PL-16, the
hub/session Resume action, `E-PL-TURN-CAP` for cap-exhausted sessions,
`personalized.session.resumed`); docs: `data-and-api.md` §4.2/§4.7/§4.10,
`spec.md` §2.6/§2.7, `docs/specs/frontend/personalized.md`.
See `docs/specs/personalized-learning/workstreams.md` §4–§5 and
`interactive-artifacts.md` §12.

**PL5 evals/security slice landed (2026-11-19):** `EV-PL-001…005` authored and
green key-free — cards + 18 deterministic security checkers (`DET-PL04-*`
instructions/injection/parity/saved-chat-privacy; `DET-PL05-*` quota/race/
429/CSRF/IDOR/artifact-ref/delete/export/log-canary/headers/no-paywall/next/
secrets) reusing the production seams, goldens `instructions/` (15 fixtures) +
`quota/` (6 scenarios + tenant/CSRF/next), the security matrix tests
(`testing/backend/test_personalized_security.py`), checker fault-detection
tests (`testing/evals/test_personalized_eval_cards.py`), the registry pins
(25 cards, 72 checks), and the key-free merge gate `scripts/pl-smoke.sh`.
The full-suite judge run and the two PL judge authorships are the
founder-local live gate recorded in the spec's evals.md §10 — never CI.
PL5 was the last of the W5.5 workstreams (merged, PR #86, 2026-11-20).

**Not in this wave:** payments/plans, voice inside personalized learning, parent/teacher
views, sharing, an inferred learner profile, model tools/browsing, verbatim CBSE items.

**Historical boundary:** `## Reality Snapshot` through `## Definition of Submission-Ready`
belong to the closed challenge plan — with one exception: **`## Infra & Deployment TODO` stays
live working state** (infra items are not challenge-specific, and new pending work still merges
into this file). The dated execution-log and "Done" sections are the historical build record.

---

## Reality Snapshot (challenge track — historical)

| Item | Value |
|---|---|
| Start | Thu 29 Oct 2026 (Day 0) |
| Hard deadline (historical — closed 2026-11-15) | **Tue 10 Nov 2026, 11:59 PM IST** — no extensions |
| Build time | ~12.5 days |
| Internal submission target | Everything public by **10 Nov, 12:00 PM IST** (12h safety buffer) |
| Working assumption | Team of 2 (founder + teammate) + agent workforce, full-time crunch, weekends included |

This is an ambitious plan compressed into 12 days. The timeline is built so that **the demo is never at risk**: every phase has a gate, every "Netflix-level" ambition is time-boxed to a minimum credible version, and there is an explicit scope ladder (P0 / P1 / P2) so cuts happen deliberately, not by panic on Day 11. *(Historical: the challenge track closed 2026-11-15; see the status block above.)*

---

## Guiding Rules

1. **Demo safety first.** A working 60-second demo beats a half-broken feature set. No phase is allowed to jeopardize Day 10–12 submission work.
2. **Gates, not vibes.** Each phase ends with a measurable acceptance test. If a gate fails, we fix or cut — decided at the gate, not later.
3. **Content is the product; voice is the interface.** Phase 1 proves the teaching fundamentals before any agent touches a student.
4. **Build-time vs runtime models.** The content factory (build-time tooling) may use any model/agent. The **product runtime** must run on the Gnani stack (Prisma + Timbre, Evon as the intended brain). This distinction matters for challenge compliance.
5. **Time-box the perfection phases.** Phases 3 and 4 are "minimum credible Netflix-level" passes within the window. The full vision is the post-challenge roadmap, and the README/deck will say so honestly.
6. **Everything flows through the parallel pipeline** (PR → CI → agentic review → main → prod) from Day 0. No exceptions, even during crunch.

---

## Phase → Day Map

| Phase | Core days | Continues / iterates |
|---|---|---|
| Phase 1 — Content factory + kid validation + static pages live | Days 1–4 | Days 5–7 (v2, more topics) |
| Phase 2 — Voice loop + agentic tutor | Days 5–7 | Day 8 polish |
| Phase 3 — Telemetry, logging, security, analytics (minimum credible) | Day 8 | Hygiene from Day 0 via CI/CD |
| Phase 4 — Frontend perfection pass | Day 9 | Day 10 morning polish |
| Phase 5 — Commercial + presentation | Days 10–11 | Day 12 posting |
| Submission | Day 12 | — |
| Parallel pipeline | Every day | — |

---

## Decision Gates

| Gate | When | Question | Pass bar | If it fails |
|---|---|---|---|---|
| **A — Evon quality** | Day 1 EOD → slipped to Day 2 → **rescheduled 1 Nov (founder decision): runs when voice agent work starts (Day 5), not before** — an eval before the brain is needed is a wasted eval; method corrected 31 Oct, see `posts/2026-10-30-day-1.md` | Is Evon v3.3 strong enough as the tutor brain? | Compare **published benchmark data** for Evon vs Gemma 4. Public data proves Evon's competence → Evon is the brain. Public data not enough to prove competence → adopt Gemma 4 as the runtime LLM without spending time or credits testing Evon. | Switch runtime LLM to Gemma 4 (or latest). Prisma + Timbre stay regardless — challenge only requires ≥1 Gnani model, and we already use two. Goal remains all three. **OUTCOME 2026-11-07 (founder decision, written record):** runtime LLM = **Gemma 4 26B A4B** (**cloud-hosted via a Google Gemini API key** — founder confirmed 2026-11-09, superseding the earlier self-hosted/inference-router wording for the tutor brain; the factory and llm-manager node keep their own inference path); voice models move to **Prisma v3.0 + Timbre v3.0** (latest — `indic-auto` detection + expressive tags); Evon v3.3 becomes the post-challenge aspiration brain; public story = full Gnani voice loop + Gemma 4 reasoning. Details: `docs/product/features.md` §7.3 + AGENTS.md non-negotiables + `docs/DECISIONS-and-RESEARCH/05-gate-a-brain-decision.md` + ADR-0017 (SP1-VOICE S1 spec). |
| **B — Kid comprehension** | Day 4 EOD | Do kids actually learn from generated pages? | ≥2 of 3 kids restate the concept in their own words + answer 2 follow-ups; at least one handles a topic one class above their level | Do NOT proceed to voice-on-content integration. Fix the content skill first; voice loop core can still proceed in parallel. |
| **C — Voice latency** | Day 6 EOD | Is the voice loop fast enough to feel human? | < ~4s from end-of-speech to first spoken audio, streaming end-to-end | Reduce tutor reply length, pre-warm models, tighten streaming; if still failing, demo uses the hybrid mode (static content + on-demand tutor) with shorter replies. |
| **D — Feature freeze** | Day 8 EOD | What ships? | Explicit P0/P1/P2 list signed off | Anything not on the list is cut, documented, and moved to post-challenge roadmap. **OUTCOME 2026-11-07 (founder sign-off):** signed as-is — **16 P0 / 5 P1 / 0 P2 / 0 post-challenge cards**; ship list = the 21 feature cards in `docs/product/features.md` §4; slips degrade via the F-XCT-OFF-01 ladder, never via scope changes. |

---

## Day-by-Day Plan

### Day 0 — Thu 29 Oct — Foundations

- **Kanban**: GitHub Projects board — Backlog / Doing / Review / Done / Blocked, swim lanes per phase. Groomed every morning (15 min).
- **Repo process**: real `.gitignore`, branch model (`main` protected, `prod` for production, `feature/*` branches), PR template, CI skeleton (lint / typecheck / build / test on every PR), agentic code-review workflow set up.
- **Domain decision (from doc 03)**: final call on Zivon vs backups. Purchase + DNS + social handles. Hosting accounts: static (Cloudflare Pages / Vercel) + backend (Fly.io / Render / VPS).
- **Gnani setup**: dashboard API keys, read credit pricing, estimate cost per STT minute / TTS character, set a usage budget, **reserve ~40% of the 5,000 credits** for demo day + judge usage on the live link. *(revised 2026-11-07 — founder: total budget is 10,000 credits (5k × 2 team members), headroom comfortable; guard config = 1k/day tranche + per-user cap + togglable demo profile — see Infra TODO below + F-OPS-MET-01.)*
- **Evon prep starts**: request/download weights, read the technical report, price GPU options (RunPod / Modal / HF / local quantized).
- **Line up kid testers**: 2–3 kids identified (family/neighbors), parental consent sorted, recording permission (doubles as demo footage).
- **Pick 3 test topics**: one at kid level, one at their class, one above — e.g. Class 9 *Motion* (NCERT Ch. 8), Class 10 *Light: Reflection*, Class 11 *Kinematics*.
- **Social post #1**: "Build starts today" with both hashtags.

**Done when**: repo + board + domain + keys live; topic list fixed; kids confirmed.

### Day 1 — Fri 30 Oct — Gate A + content factory design

- **Gate A (Evon)**: compare published benchmark data for Evon vs Gemma 4 (method corrected 31 Oct — see the
  Gate A row above). Record the decision in writing.
- **Content factory design**: freeze the agent roles and handoff contract:
  1. **Curator** — pulls official NCERT text + public-domain references; outputs a cited source pack. *(Licensing rule: NCERT and public-domain only; no scraping copyrighted textbooks.)*
  2. **Synthesizer** — turns the source pack into learner-facing content with structured JSON blocks declaring what visuals the next agent must build:
     ```json
     { "blocks": [
       { "type": "text", "content": "..." },
       { "type": "animation", "spec": { "behavior": "...", "learning_goal": "..." } },
       { "type": "simulation", "spec": { "interaction": "...", "variables": ["..."] } },
       { "type": "diagram", "spec": { "elements": ["..."] } },
       { "type": "check", "question": "...", "expected_understanding": "..." }
     ]}
     ```
     (JSON blocks instead of `<|tag|>` markup — parseable, reviewable, no delimiter collisions.)
  3. **Visual Builder** — implements animation / simulation / diagram blocks as self-contained HTML/JS (canvas/SVG), no heavy frameworks.
  4. **Performance Engineer** — audits generated code against a performance budget (low-end Android target).
  5. **Comprehension & Fact Reviewer** — checks against the source pack: first-time-learner clarity, hallucination detection, age-appropriate language.
  6. **Code Reviewer** — correctness, safety (no `eval`, no external calls), style, accessibility.
- Build **Curator + Synthesizer**; fully synthesize topic #1.

**Done when**: Gate A decision recorded; schema frozen; one topic fully synthesized with citations.

### Day 2 — Sat 31 Oct — Content factory v1, end-to-end

- Build **Visual Builder** + **Comprehension/Fact Reviewer**.
- Generate the **first complete page** (topic #1) end-to-end: ≥1 animation + ≥1 interactive simulation + ≥1 diagram + comprehension checks.
- Measure the key pipeline metric: **human edit rate** — how many manual edits the page needed. Target trends to zero.

**Done when**: one page goes source → published-quality HTML with zero (or near-zero) manual code edits.

### Day 3 — Sun 1 Nov — Pipeline reliability + staging deploy

- Add **Performance Engineer** + **Code Reviewer** agents to the pipeline.
- Generate topics #2 and #3 **unattended**; log edit rate per topic.
- Device test matrix: low-end Android + mid-range laptop. Budgets: page load < 2s, animations ~60fps, no jank on 4GB-RAM phone.
- **Staging deploy** on the domain (preview subdomain).

**Done when**: 3 pages generated; pipeline reliability measured; staging live.

### Day 4 — Mon 2 Nov — Gate B: kid test round 1 + pages go live

- **Kid sessions** (2–3 kids, consented, recorded): kid explores a page alone; success = restates the concept in their own words + answers 2 follow-up questions. Then test one topic a class above their level.
- Iterate the agents/skills on what you observed — this is the "fundamentals of teaching" gate. This is where the self-improvement loop lives: generate → observe kid → refine prompts/skills → regenerate.
- **Static pages go live on prod** under the chosen domain.

**Done when**: Gate B passed (≥2/3 kids); prod pages live.

### Day 5 — Tue 3 Nov — Voice loop core + Phase 2 architecture decision

- **Gate A runs first** (rescheduled 1 Nov): compare published benchmark data for Evon vs Gemma 4 and record the
  brain decision before building the loop.
- **Voice loop core (CLI first)**: mic → Prisma (streaming STT) → Evon (or Gate A fallback) → Timbre (streaming TTS) → speaker. Log latency per stage from the first run.
- **Phase 2 decision** (record the choice):
  - *Option A — full agent teaches everything*, screen shows only visuals. Maximum personalization, impressive — but token-expensive per learner, latency risk, harder to guarantee pedagogical quality, demo-fragile.
  - *Option B — static curated content + on-demand doubt tutor.* Cheap, reliable, scalable; content quality is guaranteed by the pipeline's own reviewers.
  - **Recommended: hybrid B+.** Static core everywhere; an anchored voice tutor on every page that knows what the student is currently reading, answers doubts in Hinglish, and asks Socratic follow-ups. Keeps the "personalized learning" story while protecting credits and demo reliability.
- Read the **Timbre expressive tag docs** — confirm the exact tag set (whisper, excitement, etc.) the model accepts.

**Done when**: end-to-end voice conversation works in CLI; per-stage latency logged; architecture decision recorded.

### Day 6 — Wed 4 Nov — Voice in the product + expressive TTS

- Web UI: mic button on the live pages; **tutor anchored to the current page/topic** (context-aware answers).
- Interruption/barge-in handling, silence handling, partial-transcript recovery.
- **Prompt-level expressive tag emission** for Timbre (the LLM outputs the tags directly). Fine-tuning is explicitly deferred to P2 — impressive, but off the critical path.
- HTTPS/WSS secure context (required for browser mic access).

**Done when**: Gate C — from a live page, a student asks a doubt in Hinglish and gets a spoken, context-aware answer in < ~4s to first audio.

### Day 7 — Thu 5 Nov — Kid test round 2 + content factory v2

- Kid sessions with voice + pages; iterate the tutor personality prompt (patient, encouraging, step-by-step, Socratic).
- Feed kid feedback back into the content factory; **batch-generate 3–5 more topics** with the zero-manual-edit target.
- Lightweight session memory: current topic + what the student has already covered.

**Done when**: Gate B re-passed with voice; ≥6 topics live; pipeline generates a new topic unattended.

### Day 8 — Fri 6 Nov — Phase 3 minimum credible + Gate D (feature freeze)

- Structured logging (transcripts, per-stage latency, errors), telemetry events, error tracking.
- Security hardening pass: rate limiting, input validation, headers/CSP, secrets audit, dependency scan. Time-boxed red-team mini pass against an OWASP Top-10 checklist.
- **Admin dashboard v0**: sessions, usage, credit consumption, topic engagement. Wire in the two admin trigger buttons per the "Admin trigger commands" table in the Infra & Deployment TODO (tests-now + generate-topic; the scripts stay as the implementation behind the buttons).
- **Cluster monitoring dashboard**: Prometheus + Grafana (`kube-prometheus-stack` Helm chart) — CPU/RAM per pod/node, which workloads/images are running, load; Grafana's own auth is the admin gate. Interim tools in use until then: `kubectl top` (metrics-server) + `docker stats`. Decision locked in `docs/deployment/README.md`; do not build before Day 8.
- main → prod promotion pipeline with automated security checks.
- **Gate D**: sign the ship list (P0/P1/P2 below). Code features stop here.

**Done when**: dashboard shows real session data; cluster monitoring live in Grafana (pods/nodes/resources); security checklist complete; CI/CD green; ship list signed.

### Day 9 — Sat 7 Nov — Phase 4 frontend perfection pass

- Design system: type scale, color tokens, spacing, corner radii, component states. Polish the **exact screens the demo will show** first. Note (2026-11-04): the §10 lesson shell was pulled forward and ported into `zivon.css`/`zivon.js` + `render.py` (hand-stroke SVG pass) — Day 9 keeps the remaining §10 items (two-column page grid, language bar) plus polish.
- Mobile-first responsiveness (primary device: low-end Android), micro-interactions, Devanagari rendering, contrast/accessibility basics.
- Frontend telemetry events (engagement per topic/visual) flowing into the dashboard.
- **Voice dock UI guard (founder 2026-11-07):** docs reference design-doctrine §10.12 as the dock's design home; the founder is adding §10.12 manually. Before dock UI work: verify the doctrine explicitly contains it — if not, inform the founder and halt dock frontend work (standing note in AGENTS.md).

**Done when**: demo-flow screens meet the design bar; telemetry events landing in the dashboard.

### Day 10 — Sun 8 Nov — Phase 5: commercial + deck + rehearsal + code freeze

- Lock the 60-second demo script; shoot and edit the commercial; build the presentation deck.
- Full end-to-end rehearsal, **including a deliberately noisy-audio take** (this is a selling point — film it).
- Load-test the live link.
- **Code freeze** after rehearsal: fixes only.

**Done when**: demo video v1 exists; deck v1 exists; rehearsal passes.

### Day 11 — Mon 9 Nov — Buffer day (non-negotiable)

- Fix everything the rehearsal exposed; re-record the demo if needed.
- README + docs final pass; schedule the final social announcement.
- Submission checklist dry run; verify reserved credits are intact.

**Done when**: checklist 100% green except the actual posting.

### Day 12 — Tue 10 Nov — Submission day

- By **12:00 PM IST**: GitHub public + pinned, live link verified from multiple devices (including a low-end Android), video posted on X **and** LinkedIn with `#GreatIndianAIInternshipChallenge` `#GnaniAI`, posts nominated, final post live.
- Evening stays free for verification and incident response. Do not submit at 11:58 PM.

---

## Parallel Pipeline (every single day, non-negotiable)

- **Social**: ≥1 post on X and/or LinkedIn daily — build-in-public: generated animations, kid-test clips (consented), latency numbers, even failures. Both hashtags, nominated. Professional growth tactics: consistent posting time, reply engagement, clip-first format, thread breakdowns.
- **Kanban**: morning grooming; nothing worked on that isn't on the board.
- **Code flow**: every change via PR → CI → agentic code review → `main`; `main` → `prod` only through the promotion pipeline with security checks.
- **Docs**: README + architecture notes updated in the same PR as the code they describe.
- **Credits**: usage logged daily against the budget.

---

## Infra & Deployment TODO (centralized — the only task list; no separate TODO files live in `docs/`)

Open — work top-down:

- ⬜ **Narration (EX8, stage 12-narration) infra items** — landed 2026-11-09 on `feature/narration-stage` (code + tests + docs; default OFF): **(1) ffmpeg in the factory image** — the Dockerfile is outside the EX8 file boundary: add `ffmpeg` to the factory image's apt layer before the next narration-enabled build (mock builds fail loudly without it; CI runners carry ffmpeg so tests are unaffected); **(2) before the first LIVE narration run** (A-15 founder gate): read the real Timbre per-character prices off the Gnani dashboard (A-01) → set `ZIVON_TIMBRE_CREDITS_PER_CHAR` + confirm `ZIVON_TIMBRE_BASE_URL`/`ZIVON_TIMBRE_TTS_PATH` against docs.gnani.ai, then set `ZIVON_NARRATION_ENABLED=true` in `k8s/infra.env`; **(3) cold gate** (optional but spec'd, SYNC-01/C2): set `ZIVON_COLDSTORE_UPLOAD_CMD`/`ZIVON_COLDSTORE_READBACK_CMD` (rclone-style) so publish-frontend.sh verifies narration into cold. k8s 29–30 stay deliberately unused (audio rides the zivon-frontend PVC).
- ✅ **Wave-E CI/CD hardening landed (EX6-CICD, 2026-11-09)** — promotion pipeline `main → prod` with security gate + founder-approved promotion PR (`.github/workflows/promotion.yml`, GAP-002); path-guarded merge-gate jobs for the incoming services (backend image, dashboard image, Alembic upgrade-from-empty, evals smoke) that stay green until each service lands; secrets registry (`docs/deployment/secrets.md`, GAP-001); the Wave-E reserved manifest numbering map + apply order in `docs/deployment/kubernetes.md` (GAP-017 — one recorded collision: manifest number 30 is already taken by the frontend Deployment, EX8's narration rows need founder resolution); `infra.env` + `apply-k8s.sh` keys/order, compose `dev-stack` profile, `docker/smoke_http_service.sh`. Founder UI steps remaining: branch protection on `main` AND `prod`.

- 🔄 **FIRST GENERATION (most important)** — progress 2026-11-03, blocker by blocker: NCERT broken TLS chain fixed (pinned bundle `sources/certs/ncert.nic.in.pem` + polite retried fetches, 0.2.3); OOM at 4 Gi → 8 Gi + reusable text cache (0.2.4); NCERT symbol-font prelims (`U+F0XX` private-use glyphs) decoded in `clean_pdf_text` + stale cached text purged (0.2.5); the two manual-download supplements seeded onto the `zivon-sources` PVC via a helper pod (OpenStax HS Physics 57 MB, Siyavula Gr-10 9.5 MB — both CC BY); 02-synth truncation + read timeouts fixed (0.2.8: model-call limits made effectively non-binding — `ZIVON_MAX_TOKENS=65536` + `ZIVON_TIMEOUT_S=3600` in `k8s/infra.env`, per-stage caps removed; qwen's 5–10k thinking tokens count against `max_tokens`, single-slot local server at worst-case ~20 tok/s; the server clamps completion to remaining context and the Job's 2 h deadline is the backstop). All 11 catalog books ingested and cached. **Run `factory-run-motion-005728` reached 05-check for the first time** (warm ingest 11 s; 02-synth→05-check ≈ 40 min for 4 LLM calls ≈ 10 min each): the fact reviewer rejected the draft — mass/force claims not in the Motion chapter pack (they belong to Ch 9; model priors leaked beyond the cited source). Reviewer worked correctly; the gap is that a late-stage content failure re-runs the whole pipeline (no draft-repair loop). Measured class-9 chapter sizes 19k–62k chars → `max_chars_ncert_to_model` raised 60k → 120k so no chapter is ever truncated (0.2.9); run logs are now label-resolved (`scripts/logs-factory-run.sh`, no job-name guessing). Next: decision made and LANDED (2026-11-03, **graph v2**, pipeline version 3, image 0.3.0): reasoning layer consolidated into ONE giant `02-generate` call carrying the grounding law (the source pack is the page's whole universe; model priors "do NOT count") with the rule checks inside its retry loop; `03-check` recalibrated (honest framing + fixed severity ladder: fatal must quote the source, major = a concept smuggled in from outside the chapter, minor = advisory); catcher routing bounded in-run — `03→04-repair` (≤ `repair.content_rounds`, regenerates flagged blocks only), `09→10-reviewfix` (≤ `repair.code_rounds`), `07→08-fixloop` — a gate failure NEVER re-derives upstream stages (founder rule); runs RESUMABLE via deterministic run id + fingerprint guard + `--fresh`; factory Job `backoffLimit: 0`; `runs/` moved to the `zivon-sources` PVC (subPath `runs`). 198 unit + 7 integration tests green (resume, fingerprint guard, catcher routing covered). Progress 2026-11-04 (image **0.3.1**): the first graph-v2 attempt on 0.3.0 ran but was undiagnosable - the single-slot server legitimately spends 10-50 min on a giant `02-generate` call and nothing printed while it blocked; fixed with an observability layer (stage progress prints + per-stage `elapsed_s` + `stage_durations_s` in the run report; every model call bracketed with start/finish + token counts + a 60 s heartbeat while in flight; rejected attempts print the exact violation being fed back) - silence-vs-thinking is now readable straight from `scripts/logs-factory-run.sh`. The stage prompts were re-evaluated and fixed against the new `skills/prompting-and-agent-design/` skill: `02-generate` is goal-first (goal + success test + "why" motivation, deliverables not execution plans, de-duplicated constraints), `03-check` now receives the LESSON text so "taught before tested" is verifiable, `09-review` lost its "assume at least one defect" framing (honest hunt + `unverified:` minor way-out). Founder decision: the perf gate's load/FCP budgets are LOOSENED (2.0→6.0 s, 1.2→3.5 s) until first real 07-perf measurements exist - RAM/fps/throttle/pin stay founder spec, re-tighten at Phase 4. Cluster Jobs set `HF_HUB_OFFLINE=1` (embedder cached on `zivon-hf-cache` PVC: no HF Hub round-trip at boot). Image 0.3.1 built; kubeconform + kube-linter clean; cluster re-applied: factory-smoke Complete, in-cluster startup suite green (203 unit + 9 frontend + 7 integration), site 200. 203 unit + 9 frontend + 7 integration green locally and in-image. **Next action is the founder's trigger: `scripts/trigger-factory-run.sh "Motion" 9`** (re-triggering "Motion" 9 RESUMES from the `zivon-sources` PVC warm caches in seconds; add `--fresh` to force clean generation; watch via `scripts/logs-factory-run.sh`) - optional cluster tidy-up: `kubectl delete job factory-run-motion-005728 -n zivon`. Success = a generated Physics page appears on http://192.168.49.2:30080.
- 🔄 **Class-11 re-trigger (founder-run)** — **page published 2026-11-08**: run `000509` completed DONE on 0.3.13 (split 09-review verdict=pass, 11-link ok); the page is in the repo `frontend/` snapshot and live on http://192.168.49.2:30080, its quiz cards repaired at serve time by the kit's float-legend CSS (Done entries below). Later kit-era re-triggers all died for mechanical reasons, each fixed the same day: `013412` at 06-render (v6 run dir resuming under the new lint contract → PIPELINE_VERSION 7 now refuses v6 dirs with a `--fresh` instruction), `015347` on ErrImagePull (0.3.15 ritual missing → completed), `020953`/`022146` at 00-ingest (NCERT netblock unreachable mid-run → ingest tolerance, Done below; founder call: this is a founder-side network issue, founder will fix it). **Next founder action**: fix the local network, then `scripts/trigger-factory-run.sh "Motion in a Straight Line" 11 --fresh` — v8 (0.3.18) refuses the old v6/v7 dirs, and a fresh run on 0.3.18 renders the kit chrome (language bar + `.zn-sim-read`) into the page itself. If NCERT is still unreachable during ingest, the run now survives as long as the cached chapters cover the requested chapter.
- ⬜ Branch protection on `main` + required checks (checklist in `docs/deployment/cicd.md`: quality, docker, frontend-image, secrets, deps, manifests, tests, CodeQL).
- ⬜ **Diagram accessibility: `role="img"` + `aria-label` on diagram SVGs** (P5 finding, 2026-11-16; `docs/logs/2026-11-16-p5-catalogue-publish.md`). Only 2 of the 6 published topics carry an accessible name on their inline `<svg>` (`laws-of-motion`, `how-forces-affect-motion`); `motion-in-a-plane`, `motion-in-a-straight-line`, `units-and-measurement` and `describing-motion-around-us` do not. The old workaround was a `MutationObserver` hand-patched into `page.js` (removed by the P5 republish — generated files are never hand-edited, and it re-styled every SVG on every DOM mutation). **Owner: P1** — the renderer should emit `role="img"` + an `aria-label` from the diagram spec's source text; **owner: P4** — add the rule to `EV-VIS-002` so a page cannot regress. Until then it is logged a11y debt on live pages, not a publish gate.
- ⬜ **F1: consume `catalogue.json`/`courses.js` `localized_hrefs` + `missing_locales`** (P5 handoff, 2026-11-16). The catalogue now advertises, per topic, the locale routes that actually exist and the locales that do not; the locale hub pages (`frontend/hi/`, `frontend/hi-Latn/`) still render the flat English `href` via `zivon.js`'s `renderCard`, so a localized hub links the English page with no honest marker. P5 owns the data, F1/F4 own the renderer (`frontend/assets/zivon.js`). **F4 (2026-11-16):** the lesson-shell chapter links now resolve through `localized_hrefs` and fall back to English instead of guessing a locale route (`docs/specs/frontend/lesson-shell.md` §3, test `test_chapter_hrefs_use_the_catalogue_localized_routes`); the remaining half of this item is F1's locale-hub `renderCard`.
- ⬜ Publish pipeline: merge → build → push images to `ghcr.io/architgore050/zivon-*`.
- ⬜ Deploy pipeline + hosting decision: real cluster choice, public domain, TLS. (2026-11-04: the HTTPS posture is LOCKED — edge TLS only; pages are already host-agnostic by harness guarantee; the mic-demo secure-context constraint is recorded in `docs/deployment/README.md` Decisions locked. The hosting choice itself stays deliberately open for the hosting stage.)
- ⬜ Voice backend (FastAPI/WebSockets) — build `voice/` per `docs/specs/voice-agent/spec.md` (SP1-VOICE S1, wave S1 spec: Prisma STT → Gemma brain via Gemini API → Timbre TTS, streaming; ws-contract `docs/specs/voice-agent/ws-contract.md`; Gate C budget `docs/specs/voice-agent/latency-budget.md`) and mount it into the core-backend monolith — the Stage-2 P0 slice is `voice/` (FastAPI + raw WSS, ADR-0003) + `store/` (SQLAlchemy async + Alembic, ADR-0016) per `docs/backend/` (2026-11-07); the §4.2 "voice-backend" Deployment + Service = that monolith image with the router mounted, manifests 25–27 reserved (no separate voice image per ADR-0020); the 90-/91-/92-/93-/94- numbers in this line are the backend-spec's monolith-system numbering — EX0/EX1 reconcile to the 25–28 monolith reservation in `00-PLAN.md` at build. Executed by EX1-VOICE; Gate C budget table: `docs/specs/voice-agent/latency-budget.md`. **BUILD STATUS (EX1-VOICE, 2026-11-10): `voice/` implemented on `feature/voice-agent` — all 9 spec modules + `mount_voice` integration + `testing/voice/` (mocked, key-free; review round 1 fixes landed: credit points unit, text-only never opens TTS, streaming brain deltas, origin check, live stt.partial, demo profile seam, TTS barge-in drain, turn catch-all). Live probes OQ-02…07 + the latency-budget [ASSUMPTION]→[MEASURED] pins still need founder keys — the shipped factories are the live clients (mocks are test seams via injected factories, not a runtime mode).

- ✅ **Core backend monolith + Credit guard (`EX0-BACKEND`, `feature/core-backend`)** — `backend/`, `db/`, `guard/`, `alembic/` (revisions `0001`+`0002`, 32 tables), `Dockerfile.backend`, `k8s/25–28` + `k8s/53`, REST API-001..009 + Admin API-A1..A10, atomic CreditGuard, HMAC IP rate limiter, 8-step deletion cascade, publish verification hook (`scripts/publish-verify-hook.sh`), and `testing/backend/` (25 unit/contract tests green).
  - **EX0 request to EX6/merge agent:** add a CI job to `.github/workflows/ci.yml` for the `feature/core-backend` weld — backend image build + run `testing/backend/` suite + `db.migrate heads==0002` smoke. (Recorded here rather than editing ci.yml, which EX6 owns.)
- ⬜ **Credit guard calibration (post-first real voice sessions)** — founder decision 2026-11-07, **corrected same day (Stage-2 session)**: global daily tranche **1,000 credits** + **per-user daily cap 30 credits** (free-trial scale; the earlier 200 default was a misunderstanding; calibrate against the Gnani dashboard after the first real voice sessions) + **togglable guard profile**: `normal` ↔ relaxed `demo` profile (bounded relaxed caps for demo-day judge traffic on the live link; exact numbers = founder calibration item). Total budget 10,000 credits (5k × 2 members). **Credits apply only to the voice agent** — course-material narration is pre-generated at build time (C-051 adopted), never metered per student. Wire into NEED-009 (`docs/product/backend-handoff.md`) + the Day-8 dashboard toggle. Spec: F-OPS-MET-01 in `docs/product/features.md`.
- ⬜ Cluster monitoring dashboard (Prometheus + Grafana, admin-authed) — Day 8, per the Day-8 plan and P1 above.
- ✅ **Admin dashboard v0 + logging_manager (EX3-OBS, 2026-11-09)** — `logging_manager/` (the `docs/specs/observability/logging-api.md` contract: `log_event` + contextvars correlation + §7 headers, in-module redaction, Postgres/JSONL/stdout sinks, `delete_subject`), factory/pipeline/llm-manager instrumentation (the `instrumentation-map.csv` rows: run/stage/call/repair/perf + `node.*`), `dashboard/` (six views, ADR-0026 auth, the two trigger buttons invoking the same scripts), `Dockerfile.dashboard` + `k8s/23`/`24`/`51` + `infra.env`/`apply-k8s.sh` wiring, tests in `testing/observability/` (109). Still open: dashboard RBAC + the CI jobs for the new image/mypy paths (EX3-OBS manifest integration notes I-1/I-2); `test.suite.*` map rows with the test agent (OQ-4).
- ⬜ **Stage-2 spec execution items** (specs written 2026-11-07 — calibration/decision items, not design work): **A-04** hinglish-on-Prisma-v3.0 smoke test (the ADR-0009 revisit trigger — run before Gate C); **A-01** exact Gnani credit prices from the dashboard (fixes A-05 demo-profile numbers + A-15 narration budget); **DRILL-01** one timed cold-restore drill (~15 min, before Gate D); counsel questions for Day 10–11: **Q-L1** India-residency ruling (cold-swap candidates S3 ap-south-1 / GCS ap-south1), **Q-L2** DPDP response/deletion clocks, **Q-V1** Gnani-side audio retention (the one non-negotiable vendor question). Full open-question list: `docs/backend/backend-spec.md` §15.
- ⬜ Cleanup stale images: `docker rmi zivon-factory:0.2.0 zivon-factory:0.2.1` + `minikube image rm` the same.

- ✅ **Computed-geometry routing (founder call 2026-11-09): graphs are computed in JS, never drawn by hand** — founder's run `032406` proved the failure class in production and 09-review caught it live: **b-09 fatal** (rendering) — "Rectangle x=60 y=60 w=300 h=100 is drawn for a diagonal v-t line; area under that line is a trapezoid to the t-axis, not this rectangle." Root cause: the planner spec'd an area-under-curve figure as a static SVG `diagram` block, so the model placed coordinates by eye; the same class is invisible in canvas sims because the Visual Builder naturally loops the domain and evaluates equations (b-29, the run's lone sim, drew with 0 hard-coded moves). Fix is prompting-only, two authoring sites: **02-generate** now routes any figure whose geometry encodes computed physics (graphs, areas, trajectories, value-placed points) to `simulation` blocks (zero controls = animation) — `diagram` blocks are constructive geometry only (schematics, rays, free-body arrows, apparatus), with the b-09 trapezoid worked as the in-prompt example; **05-interactive** gains the "compute, do not draw by hand" contract line (every curve/point/derived number computed in JS from the cited equations; hand-computed coordinates drift, equations are exact by construction) plus a one-line SHAPE example in the sim skeleton. Review side unchanged (it already names this class as a fatal when found). PIPELINE_VERSION stays 7 (authoring prompt only; completed stage artifacts are unaffected, resume-safe). Verified: 286 unit green (+2 anchors) + e2e/frontend gates; ruff/format/mypy clean; architecture.md context-engineering section updated; dated entry in the prompting skill's evidence file. Released as **0.3.17**. **Live validation (founder run `040410`, same topic, --fresh)**: run DONE ok=True in 274 s; block mix contains **0 `diagram` blocks** — the v–t and x–t graphs are now `simulation` blocks b-04 ("Position-time graph and tangent slope") and b-08 ("Velocity-time graph and area"); both sims' page.js verified 0 hand-placed moves (loops throughout); ledger: 7 issues, 0 rendering/content-fatal (the graph class is gone); residual majors are a different class — 03-check content grounding (b-28 SHM smuggled past the source pack; b-19/b-20 teach-before-test gaps) + new sim-readout accessibility class (09-review flags `.zn-sim-read` never populated by page.js — kit wires it; the Builder must update it). Published to `frontend/` and live site.

Done (2026-11-10):

- ✅ **Page identity, catalogue order, graph-content laws, in-figure labels, resume notice (PIPELINE_VERSION 8→9, release 0.3.21)** — four founder bug reports from the first post-Go run, all fixed at the right layer. **(1) Duplicate pages + tagline titles.** The topic slug/page title came from the MODEL's lesson headline, so a re-run of "LAWS OF MOTION" published a SECOND directory (`laws-of-motion-from-aristotle-s-mistake`, title "Laws of Motion: From Aristotle's Mistake to Newton's Three Laws") next to `laws-of-motion` — two cards, same content. Fix: `render.chapter_display_title()` + slug derive from the located CHAPTER ("Laws of Motion"), deterministically — the page title, `<title>`, manifest title and directory now follow the chapter; the model's headline is kept as `lesson_title` in the manifest but never names anything. 11-link **prunes stale same-course+chapter duplicates** on publish (the chapter owns exactly one page). **(2) Catalogue order.** With `chapter_number` present only on the newest manifest, chapter 4 sorted above the older unnumbered chapters; the number-based order is correct and self-heals as chapters are regenerated with numbers (founder plans to delete the run output and re-run — order then reads Units → Motion in a Straight Line → Motion in a Plane → Laws of Motion). **(3) Graph content is a correctness check.** 05-interactive gains the **FRAME law** ("axes are data": any axis/scale/range that depends on a control is recomputed every frame; ticks derived from the plot's own scale mapping; quantity+unit labels; content must match the cited equations — constant acceleration ⇒ straight v-t line) + the GRAPH CONTENT law; 02-generate gains the **diagram CONTENT law** (labels anchored to the element they name, every arrow a labelled direction claim with force directions correct: normal ⟂ drawn surface, weight vertical; angles the caption names must be DRAWN as arcs; no overlapping labels — grounded in the actual render defects found in this run: "the ball starts here" under the wrong part, a banked-road N drawn vertical instead of ⟂ to the road, an undrawn θ). 09-review's design call now treats **GRAPH CONTENT as a correctness check** (axis quantity/units, shape/slope/intercept/area vs the equations, tick labels vs pixel positions, arrow directions, label attachment, per-control axis recomputation read from page.js) — fatal when it misleads about physics. **(4) In-figure text was invisible to the reviewer.** Founder correction: the body prose was fine — the jumbled text was INSIDE the visuals (diagram annotations, axis ticks/units, legends, sim readouts). `factory/shots.py` keeps its focused capture (header + every diagram/sim/check at 360/768/1280 — body prose is deliberately NOT imaged; that burned image tokens for nothing), and both the 05 IN-FIGURE TEXT law and the 09 design prompt now pin it: labels inside a canvas must not overlap each other, the axes, the curve, the apparatus or the thing they describe, must stay inside the canvas bounds, and must stay short enough to survive the 360 px frame. Also: a re-trigger of a COMPLETED run now prints loudly that every stage is reused and NOTHING is regenerated (explains "triggering motion in a straight line did not rewrite the existing run's output" — the resume contract; `--fresh` is the escape hatch). Tests: chapter-identity + display-title + duplicate-prune (test_render), diagram/axis/graph-review prompt anchors, updated shots capture test; ruff/format/mypy clean. **PIPELINE_VERSION 9** (page identity and contracts changed — v8 dirs are refused). Built **0.3.22** (0.3.21 was the same change set before the founder’s correction that body prose must not be imaged), smoke green, loaded; cluster config unchanged in this batch (node stays 0.1.2 with reasoning effort `high`).

- ✅ **Numeric-check answer contract fixed in the prompt (the plateau EVERY model hit) + reasoning effort set to high (0.3.20 / node 0.1.2)** (founder diagnosis: "previous runs with various different models also kept running into the same exact problem. this is a issue with our own prompting"). 02-generate kept producing numeric checks whose `answer` was `"6 s"` / `"0.6 N s"` / `"0.016 m"`, and `rule_answer_keys` correctly calls that fatal — but the PROMPT was the bug: the block-shape line literally said `"answer": "text" (numeric)`, i.e. it told every model to write prose there. Fix: the 02-generate contract now says the numeric answer field is MANDATORY and must be the **bare number only** (digits, optional decimal point, optional minus), with the unit moved into the question ("Give the answer in seconds."), and names the rejected shapes explicitly; the answer-key rule's message now carries the same instruction (so a retry fixes it in one round instead of repeating the v7-era "not a number" dead-end). Regression test pins the contract text (`test_numeric_check_answer_is_a_bare_number_in_the_prompt`). **Reasoning effort** (founder order: highest available): new `LLMConfig.reasoning_effort` from `ZIVON_REASONING_EFFORT`, passed as the upstream `reasoning_effort` body field (`high` on DeepSeek V4.1 Flash via Go — probe-confirmed accepted, `reasoning_tokens` now visible in usage); rendered into the node ConfigMap by `apply-k8s.sh`. **Measured context on record:** the founder's 02-generate call was 487 s for prompt 31,428 / completion 55,902 tokens ≈ 115 tok/s — normal cloud speed, the time is thinking, not throughput; high effort makes calls longer still, and `ZIVON_CALL_DEADLINE_S` remains the honest bound. Built 0.3.20 (factory) + 0.1.2 (node), smoke green, both loaded; `apply-k8s.sh` deliberately **held** until the founder's in-flight run `factory-run-laws-of-motion-100404` ends (applying restarts the node and would kill its call) — the run itself still executes the 0.3.19-era prompt and will likely re-hit the numeric-answer rule.

- ✅ **Better inference: OpenCode Go endpoint wired as the factory's model route (`deepseek-v4.1-flash`)** (founder decision 2026-11-10, after the free-model attempts: crouton gone/rate-limited, nemotron crashed 02-generate on contract shape). The founder's **OpenCode Go** subscription is an OpenAI-compatible gateway (`https://opencode.ai/inference/go/openai/v1`, catalog verified live: 30 models incl. `deepseek-v4.1-flash`); usage counts against the Go monthly/5-hour/weekly limits. Switch is config + one node-image change, no factory code change: `k8s/infra.env` now carries `ZIVON_BASE_URL`/`ZIVON_MODEL` + **two new env knobs** — `ZIVON_EXTRA_HEADERS` (JSON object; the gateway requires a stable `x-opencode-session` per conversation for routing/cache affinity) and `ZIVON_USER_AGENT` (the gateway asks clients to identify themselves instead of spoofing an SDK) — implemented generically in `llm_manager` (`LLMConfig.extra_headers`/`user_agent`, parsed from env with loud errors, sent via httpx client headers + ChatOpenAI `default_headers`), covered by 2 new unit tests; read into `zivon-llm-manager-config` by `scripts/apply-k8s.sh`. Node image **0.1.1** built/loaded/applied; probe through the node Service: **non-streaming JSON mode → clean `{"ok":true}` with real usage stats; streaming → clean stop**. Secret updated imperatively (the Go key replaced the old OpenRouter value in `zivon-factory-env/ ZIVON_API_KEY`; command in the runbook). Two honest caveats on record: (a) DeepSeek JSON mode 400s unless the prompt contains the word "json" — every factory stage prompt says "JSON object", so real calls pass (a bare "Say OK" probe is the only failing shape); (b) Go docs gate DeepSeek behind workspace privacy Regions → **Global** — our live probe passed, so this workspace already allows it. Startup suite `test-startup-095542` green (3/3) on the new node. Fallback ladder documented in `infra.env`: nemotron free → local slow qwen3.8-flash-next via router.

- ✅ **Steps-shape harness guarantee (0.3.19) — the first nemotron run's crash, root-caused and fixed** (founder report: "the run we previously had with nemotron going ran into an error"). Fresh run `factory-run-laws-of-motion-090310` died at 02-generate validation round 3 with `AttributeError: 'str' object has no attribute 'get'` in `rule_self_containment`. Evidence (`runs/laws-of-motion-c11/02-generate/attempts/attempt-03/meta.json` → `model: nvidia/nemotron-3-ultra-550b-a55b:free`): the model returned block b-23's `worked_example.steps` as **one dict** (`{"title","detail"}`) instead of the list of step dicts — Python iterated the dict and fed its bare string KEYS into `step.get(...)`. Why the schema missed it: the per-item `spec` is untyped (`{"type": "object"}`), so the steps shape lived only in prompt prose — the repo's own "guarantees in the harness, not prose" rule was violated. Attempts 1–2 had died of other schema misses (lesson `equations` extra key; missing `blocks`), so the model was already in a wrong-shape feedback loop. Fix: new `checks.rule_shapes` — `worked_example`/`reveal` `steps` must be a list of `{"title","detail"}` objects, fatal; `run_all_rules` **short-circuits after shapes** so the crashing rules never run and the retry transcript carries the named fix instruction. Regression tests `TestShapes` (dict steps fatal; missing steps fatal; run_all_rules no-crash short-circuit with the exact defect; valid list passes). `PIPELINE_VERSION` stays 8 (invalid drafts were always invalid — this turns a crash into a fixable verdict; no artifact-contract change). Released as **0.3.19**: built `--network=host`, smoke green, loaded, stack re-applied; startup suite `test-startup-094234` Complete (3/3 OK). Also on record: the earlier `factory-run-motion-in-a-straight-line-204506` failure (crouton 429 "temporarily rate-limited upstream, shared pool") was environmental — crouton's free pool throttling; the pipeline had reached 10-reviewfix and would have resumed.

- ✅ **Model switch: crouton-alpha is gone — the factory now runs on `nvidia/nemotron-3-ultra-550b-a55b:free`** (founder decision 2026-11-10 — the stealth free model revealed itself and is no longer free; it also vanished from OpenRouter's catalog entirely, confirmed live against `/v1/models`: exact free-route slug exists, `:free` pricing 0, ctx 1,000,000). Probe FIRST (runbook habit, gotcha-9): non-streaming JSON-mode probe returned a clean `{"ok":true}` JSON with `finish_reason=stop` — and **real usage stats** (tokens + cost 0), unlike crouton which returned `usage: null`; token telemetry in meta.json/calls_ledger is BACK (crouton's telemetry caveat in the 2026-11-08 entry was model-specific). Switch is config-only (PIPELINE_VERSION stays 8 — runtime policy never enters the fingerprint): `k8s/infra.env` `ZIVON_MODEL` updated with the dated comment + the documented qwen fallback recipe; `apply-k8s.sh` re-run (both ConfigMaps re-rendered, llm-manager rollout-restarted per gotcha 18's restart story, pods reading the new env verified via exec). **Chain verified live end-to-end** through the node Service with a one-off probe pod: streaming JSON-mode call → node → OpenRouter → nemotron, clean stop, `[DONE]`. Honest risk on record: the founder notes the best free model is "famously kind of stupid" for code — the factory's reviewer/catcher gates + validation rounds are the safety net; if it can't write good-enough page code, the fallback is decided: flip to the founder's locally served slow `qwen3.8-flash-next-iq3_xxs` (recipe already written into infra.env's comment). Next: re-trigger Laws of Motion on 0.3.18 + the new brain, watch 03-check/09-review issue rates vs the crouton baseline.

- ✅ **10-reviewfix spec-correction channel (PIPELINE_VERSION 7→8, release 0.3.18) — the reviewfix plateau root-caused and fixed** (failed run `factory-run-laws-of-motion-221519`, `--fresh`, stalled at 10-reviewfix stall limit; sibling `200431`/`221405` runs published good Laws of Motion, so no content cleanup is needed). Root cause (three layers, all real): (1) **the reviewed artifact and the fixer's writable surface were disjoint** — 09-review gates the page the RENDERER drew (index.html), but the fixer may only write page.js/page.css: a finding about block CONTENT (the draft's b-04 diagram drew the ball at ground level instead of the slope top; a friction arrow vertical where the physics says horizontal) had no path where the fixer's work could ever reach the reviewed artifact — the loop plateaued at stall limit with the reviewed page never changing; (2) `_rebuild_html_if_needed`'s extract path was NOT idempotent for the nested shells a lazy `index()` strip had already produced (each rebuild joined shells again); (3) the `--fresh` trigger had wiped the prior good run's artifacts (operator note: `--fresh` is a content decision, not a debugging tool). Fix (one contract change): **FIX_PLAN gained an optional `blocks` field** — corrected FULL block objects (id+type+spec+citations), merged by id, **simulation blocks excluded** (sim behaviour is page.js draw code; a sim spec edit costs a round, not the run); `_rebuild_html_if_needed` now re-renders the page body from the block specs by default (extract path is the fallback, made idempotent for nested shells — index.html has exactly one writer); the corrected draft is **threaded everywhere**: each reviewfix round's output carries `"page"`, the 09/10 loop adopts it before re-review, and a new `stages._preferred_blocks` makes every resume/late-stage blocks load prefer 10-reviewfix's corrected page over 04-repair's merge over the raw 02-generate draft. Prompt contract updated (reviewfix system/user explain the BLOCK-CONTENT rule; fixloop docstring notes the channel). Verified: unit tests green (new `TestReviewFixSpecChannel` — caption correction rendered into index.html with a single shell, sim-spec edit rejected with feedback, renderer-owned file in plan rejected; new `TestSpecCorrectionChannel` — merge-by-id, re-render-without-nesting + idempotence, nested-shell collapse); ruff/format/mypy clean on the diff (host unittest suite has the same pre-existing pdfplumber gaps, CI is the arbiter); image tag ritual 0.3.17→0.3.18 across Dockerfile/compose/k8s manifests/deployment docs (+ `docs/specs/evals/spec.md` image refs); architecture.md stage-10 row + dated rationale + v8 resume note updated. **Release ritual executed (2026-11-10) — two build-env drift failures root-caused on the way:** (1) playwright ≥1.65 (float) bundles a Node driver linking `libatomic.so.1`, absent in slim, and `playwright install --with-deps` must RUN the driver before it can enumerate its own apt deps → exit 127; fixed with an explicit `libatomic1` in the apt layer + the playwright step split into its own layer (a playwright failure no longer re-downloads pip's wheels — each failed attempt had been re-downloading ~all of pip); (2) host network flakiness (PyPI read timeout, `cdn.playwright.dev` `EAI_AGAIN`) — plain retry; gotcha recorded in `docs/deployment/docker.md`. Then: built `--network=host`, in-image smoke green (`docker run --rm`), `minikube image load`, `apply-k8s.sh` re-applied the stack; in-cluster startup suite `test-startup-084044` Complete — **307 unit + 11 frontend + 8 integration OK on 0.3.18**. Next: the founder re-triggers Laws of Motion (NO `--fresh` — but note the wiped run dir means this is a fresh run in practice), and watch for the next playwright float drift (pin to a known-good if it moves again).
- ✅ **EX5B-FRONT review-fix pass (2026-11-10, `feature/frontend-complete`)** — code review blocked the wave on three findings and they are fixed, not documented around: **B1** the dock now captures for real (permission-first press-and-hold, `MediaStreamSource` -> `ScriptProcessorNode`, resample to 16 kHz mono PCM16 LE, 20 ms frames inside the server's 2–200 ms bounds, `audio.end` on release, processor + track stopped on release/teardown; capture-unavailable lands in an honest error state, never fake listening) with a fake-`MediaStream`/`AudioContext` browser test proving frames hit the wire; **B2** `/privacy/` gets its own `location ^~` CSP (`connect-src 'self'`) mirroring `/courses/`, the page meta mirrors it, and Clear-my-data now wipes the server first, deletes the device pseudonym LAST after the ack, keeps everything + says "your data was NOT deleted" when the server is unreachable; **M1** the renderer's non-i18n text path emits `id="b-NN"` again (unit test + the six committed pages patched, so every narration block resolves) — the rest of M2–M10 (`session.ready` queue for the first mic press, aria-disabled lang chips as no-ops, read-aloud error/offline states, SVG mic glyph, Space not hijacking controls, first-visit consent bottom sheet with focus containment, viewport-centre anchor, consent-gated telemetry with pagehide/queue-pressure flush, honest inventory rows + README/TIMELINE capture status) are in the same pass. Verified: 46/46 `testing/frontend` (includes the new capture/first-press/lang/offline-wipe/CSP tests), `node --check frontend/assets/zivon.js`, `scripts/check_specs.py`.
- ✅ **Student frontend completion (`EX5B-FRONT`, Wave E2) on `feature/frontend-complete`** — reconciled `docs/specs/frontend/` (`component-inventory.csv` + `spec.md` + `state-matrix.md` + `ws-client-contract.md` + `open-questions.md` §R) against the 97 canonical `EL-` rows in `docs/product/ui-element-inventory.csv`; implemented the `docs/frontend/design-doctrine.md` §10.12 bottom-sheet voice dock (`ZivonVoiceDock.doctrineReady = true`, `hidden`/`collapsed`/`expanded` containment, `localStorage["zivon.dock"]`, 5 s silence-close, all 18 client states, barge-in with "▍cut off" transcript mark, anchor chip, identity line, typed fallback, help chips, memory view, settings entry, Space/Esc/Enter keyboard a11y, 44 px targets); implemented Web Audio API PCM16 48 kHz downlink playback (`decodePcm16ToFloat32`, 60–120 ms jitter buffer target with >= 150 ms initial lead, ~50 ms gain ramp-down + source stop on `interrupt`/barge-in/`offline`); implemented per-block read-aloud (`ZivonReadAloud`, §10.13, 44 px "सुनो / Listen" pill per speakable block in `manifest.json` `narration.blocks`, `preload="none"`, 2 px progress rule, echo guard on mic press, zero `SpeechSynthesis`); implemented the one-time consent gate (`ZivonConsent`, §10.14, `PUT /v1/consent`, no re-nag) and `/privacy/` page (`SCR-PRIV-01`, `EL-PRV-001..005`, `/v1/data/challenge` -> `DELETE /v1/data`); implemented provenance reporting (`ZivonReport`, `EL-LES-01-040/041` -> `POST /v1/reports`), credit/degraded notices (`EL-LES-01-070..072`, never cutting an in-progress turn), `ZivonEvents.flush()` (`POST /api/v1/events`), language bar bundle checks (`F-WRP-LAN-01`, English enabled while ungenerated locales show `aria-disabled="true"` with an honest title), and `ZivonShell.mount()` (`shell-injection.md` §3 content-first idempotent injection). Verified: 39/39 `testing/frontend` tests + 294/294 `testing/content_factory/unit` tests + `scripts/check_specs.py` + `node --check` green.
- ✅ **Frontend build (`SP5-FRONT`, Wave E `EX5-FRONT`) on `feature/frontend-build`** — the shell the `docs/specs/frontend/` spec describes, built against `frontend/assets/zivon.js` + `zivon.css`: routing helpers (`ZivonRouter`, localized-route hook) + branded `404.html` with the nginx `error_page`; class-grouped catalogue with grade jump-nav kept from main's tranche + the offline status chip; lesson-kit states, sim mirror fallback (`.zn-sim-read`, never written on every rAF), and the ≤4 KB page-context snapshot; the **voice-loop WS client state machine** (`window.ZivonVoiceClient`) per SP1 `docs/specs/voice-agent/ws-contract.md` (transport `/voice/ws`, 8-byte binary header per ADR-0020, gain-value ducking bookkeeping per ADR-0010, capped exponential-backoff reconnect with jitter after unexpected close, pong-timeout closes the stale socket before reporting offline, typed fallback, 15 s ping keepalive, disconnect/pagehide mic-track + AudioContext cleanup) — **the client is a protocol/state-machine harness only**: it does NOT decode/schedule Opus playback and its GainNodes are not connected to an output graph (audible playback + wired ducking land with the voice backend and are no longer claimed here or in the file header); persisted locale switcher preference + ADR-0007 device pseudonym; `window.ZivonEvents` instrumentation mapping SP5 `EVT-*` 1:1 to SP3 `EVT-F01..F12`; static multilingual SEO (title/OG/Twitter cards, `og-card.png`, `robots.txt`, `sitemap.xml`; `scripts/gen-seo-files.py` rewrites absolute og: URLs, marks placeholder output, and `publish-frontend.sh` refuses to run without `ZIVON_PUBLIC_BASE_URL` and regenerates AFTER the locale-hub copy so hreflang is not one publish behind); bundled fonts converted to woff2 (~237 KB vs ~940 KB TTF, TTF kept as `@font-face` fallback) with `testing/frontend/test_perf_budget.py` enforcing the weak-android budgets. **Voice dock UI does NOT ship**: `docs/frontend/design-doctrine.md` ends at §10.11, so per the DCR-002 standing guard `window.ZivonVoiceDock.lazyMount()` refuses to mount (`doctrineReady: false`) and only the hidden `.R9` region (`EL-LES-01-090`) exists — founder must author §10.12 before any dock visual work. Two founder-gated follow-ups: **`connect-src 'self'` is REQUIRED on any page that enables the voice dock** (the client's `create()` opens the WS; the header cannot be relaxed from markup, so the page is non-functional until the founder-gated relaxation ships — NEED-003, ws-client-contract §8), and wire `ZivonEvents.setSink()` once `/api/v1/events` exists. Frontend suite: 34/34 green in headless Chromium (shell contract, behaviour layer, perf budgets, features) — the reviewed-findings pass added reconnect/pong-timeout/disconnect-cleanup/ducking-restore/offline-chip/frame-gap coverage; browser tests now serve `frontend/` over HTTP because Chromium refuses the woff2 `@font-face`/preload from a `file://` origin.

Done (2026-11-09):

- ✅ **Build-time Translation & Localization Pipeline (`10a-translate`..`10d-transrender`, Wave E `EX2-TRANS`)** — implemented on `feature/translation-pipeline` per `docs/specs/translation/` and ADRs `0021`–`0023`: (1) per-block translator (`factory/translate.py`) routing `b-00-meta` and `b-01`..`b-NN` one unit at a time through `factory/llm.py` (`LLMClient` -> `llm_manager`, no `max_tokens` sent — founder rule) with SVG `<text>` table extraction/re-injection (`CP-TRN-002`), simulation `ctx.t_str` extraction (`CP-TRN-003`), deterministic answer-key/citation/slider-range locks, and per-`(locale, unit_id)` disk checkpoints; (2) two-tier Translation Memory (`factory/tm_store.py` + Alembic migration `migrations/versions/0022_translation_memory_c3.py` for Class C3 tables `locale_fallback`, `glossary_term`, `translation_memory_entry`, `block_translation`, `ui_string`, plus `SYNC-01`/`02`/`03` outbox & `can_evict_ssd_bundle` guard) with verified-only write gate and human-override preservation across version bumps; (3) quality gate (`factory/transcheck.py`) combining all 9 deterministic rules (`R1`..`R9`) with a calibrated Evon v3.3 reviewer call (`TRANSLATION_REVIEW_CALL_REPORT` + `unverified:` minor downgrade) and bounded progress-aware per-block repair catcher (`factory/transrepair.py`); (4) localized static renderer (`factory/render.py::render_localized`, `factory/link.py`, `scripts/publish-frontend.sh`) emitting `<locale>/index.html`, `i18n/<locale>.json`, `i18n/en.json`, `i18n.js` (`connect-src 'none'` compliant), locale hub pages, and `CP-TRN-004` manifest/`courses.js` metadata; (5) seeded `sources/glossary/physics_glossary.json` (12 canonical Class 9–12 NCERT Physics terms; `hi`/`hi-Latn` complete, other P1 locale entries are sparse seeds) and `sources/glossary/ui_strings.json`. Verified: 15 translation tests (`testing/translation/`) + 286 content-factory unit tests green; zero Gnani API credits consumed (`ADR-0013`, `ADR-0015`).

- ✅ **Gate A resolved + voice-tutor architecture spec (wave S1, SP1-VOICE)** — founder directive 2026-11-09 (corrected same day; the earlier "16B" was a typo): the tutor brain is **Gemma 4 26B A4B** (`gemma-4-26b-a4b-it`) called with a Google Gemini API key, matching backend-spec A-09's warm first-token SLO; recorded in `docs/DECISIONS-and-RESEARCH/05-gate-a-brain-decision.md` + **ADR-0017** (OpenRouter route = config-selected fallback; the llm-manager node stays out of the voice path by its own scope note). New spec folder `docs/specs/voice-agent/` (spec.md, ws-contract.md, latency-budget.md + machine-readable CSV, open-questions.md): mic → Prisma STT (streaming) → Gemma brain (streaming) → sentence chunker → Timbre TTS (streaming), the tutor starts speaking before generation ends; PTT-first endpointing; thinking-out-loud = whitelisted thinking summaries + safe fillers (ADR-0018, T12 enforced in the harness, flag default off until the falsification test passes); credit-guard hooks H1–H4 (ADR-0015 / NEED-009); failure modes F1–F8 with honest text fallback; mounts into the core-backend monolith (manifests 25–27 reserved, ADR-0020 — no separate voice image). Latency budget: **1,955 ms warm-path sum vs the 4,000 ms Gate C bar (2,045 ms headroom)**, every assumption tagged + measured by EX1. Version reconciliation: **Prisma v3.0 (2026-10-29) + Timbre v3.0 (2026-10-14) are current** — the AGENTS.md/README "v2.5" strings are stale and flagged for their owners in `docs/specs/voice-agent/open-questions.md` (OQ-01). [WS1 merge-agent note: Gate A row already carried the 2026-11-07/09 OUTCOME on main; reconciled wording kept, ADR-0017 pointer appended; voice-TODO line merged with the backend-spec 90-94 numbering rather than replaced.]

- ✅ **Cloud-era timeout retune in `k8s/infra.env`: 3600/7200 → 600/1800** — the founder's run `110435` (class-11, 0.3.17): 02-generate answered fast on OpenRouter (calls 62 s / 25 s, first tokens 37 s / 5 s), then 03-check received **1 chunk and stayed silent for ≥2,820 s (~47 min)**; no detector fired because `ZIVON_TIMEOUT_S=3600` tolerates an hour of stream silence and `ZIVON_CALL_DEADLINE_S=7200` allows 2 h per call — both values were tuned for the local server (infra.env's own comment: "deliberately huge… single-slot, ~20-30 tok/s, tens of thousands of thinking tokens"). The run then died of infrastructure, not of the pipeline: the minikube node rebooted at 06:26:23Z (factory + llm-manager containers both terminated Unknown/255 at the same instant; the node pod restarted 3 s later but the Job's `backoffLimit: 0` kept it Failed; stages 00/01/02 remain complete on the PVC and 03-check has no output, so a re-trigger resumes at 03-check). Fix: inactivity **600 s** (cloud first tokens arrive in 5–37 s; ten minutes of stream silence is a stall, retried by the node ×3 upstream instead of sitting for an hour), deadline **1,800 s** (30-min hard cap per call — a healthy cloud call never needs more). API key untouched (Secret already live — verified on the running node pod: `openrouter.ai` + `stealth/crouton-alpha`); `apply-k8s.sh` re-run is needed only because the timeouts render into ConfigMaps (rollout-restart propagates them — gotcha 18); config-only, no image rebuild.
- ✅ **Class-11 page published end-to-end + PIPELINE_VERSION 7 + 0.3.14/0.3.15 releases** — run `000509` completed **DONE** on 0.3.13 (split 09-review merged verdict=**pass**, 11-link ok, 1,020 s; ledger: 21 issues — 3 fatal / 8 major / 10 minor, categories rendering 7 / accessibility 6 / visual_language 5 / inconsistency 2 / content 1). The b-21 wrong-number catch proved the catcher loop in production: the draft's self-consistent but invented 3.94 m/s² / 8.9 s violated the source (126 km/h = 35 m/s, 200 m → a = 3.06 m/s², t = 11.4 s); 03-check flagged it, 04-repair fixed it in one round — the published page carries 3.06. Published via `scripts/publish-frontend.sh` (repo `frontend/` snapshot) and live on http://192.168.49.2:30080. Kit release ritual: **0.3.14** (factory) + **0.1.6** (frontend) built `--network=host`, image-verified (kit CSS/JS baked), smoke green, loaded, applied; startup suite `test-startup-012110` green; kit CSS hot-copied into the live frontend pod; the founder's quiz card visually verified fixed on the live page (desk + phone). Resume forensics: founder re-trigger `013412` died deep in 06-render (`page.css must not size the canvas`) — a **v6** run dir resuming under the kit's new lint contract, i.e. the harness let a half-repaired page die at render; fix: **PIPELINE_VERSION 6→7** — the fingerprint guard now refuses v6 dirs with a `--fresh` instruction (architecture.md records the rationale). `015347`'s ErrImagePull was the missing release-ritual step (0.3.15 manifests applied before the image existed); ritual completed same day, node → OpenRouter re-verified live through the node (200, correct model/env on the restarted pod).
- ✅ **00-ingest network tolerance (founder call: download failures block ONLY when the cache does not cover what is needed)** — founder re-triggers `020953`/`022146` died at 00-ingest when the NCERT netblock went unreachable mid-run: 5×120 s timeouts on `keph208.pdf` (Part II Ch. 15 — a chapter no part of those runs needed) while every class-11 chapter was already cached and reused. Founder call 2026-11-09: the NCERT unreachability is a founder-side network issue to be fixed on their end; the pipeline must simply stop treating a dead host as a fatal error when the cache already covers the need. Fix: network-level failures (`ConnectionError`/`Timeout`) now raise `_Unreachable` instead of a fatal `SourceError`; if the book already yielded ≥1 extracted chapter, its chapter list truncates exactly like the sanctioned 404 case (loud `[loud]` print, `truncated_at` recorded, stage detail) — **including `chapters_verified=true` books**, because that flag guards 404s (catalog errors), not network outages; with ZERO chapters cached for the book it stays fatal ("nothing to teach from"). Whether the run's **required** chapter survived is decided by 01-locate, which fails loudly when no source covers it — the founder's rule enforced at the right layer. Verified: 284 unit green (2 new: cached-chapters truncation / zero-cache hard fail, mocked network) + ruff/format/mypy clean; architecture.md error-handling section updated. Released as **0.3.16**.

Done (2026-11-08):

- ✅ **0.3.13 release ritual + live probe of the two-call 09-review (split validated)** — tag bump 0.3.12→0.3.13 across README/Dockerfile/compose/k8s manifests/deployment docs; built `--network=host`; split verified baked into the image (both stage tags, `Rendering sweep`, `Consistency sweep`, no manifest dump, ledger + categories present); in-image smoke green; `minikube image load`; `apply-k8s.sh` re-applied: factory-smoke Complete + startup suite `test-startup-224625` Complete 1/1 (8 integration tests) on 0.3.13. **Live probe** (same pattern as the 0.3.12 probe: PVC read-only, scratch copy of the founder's run dir, `review.run` unchanged): facts call **1,306 s, prompt 35,125 / completion 31,357, `finish_reason=stop`, 1 issue** (minor `inconsistency`: index.html repeats header/glossary/footer three times); design call **620 s, prompt 40,885 / completion 11,636, `finish_reason=stop`, 8 issues** (6 major, 2 minor) — headline findings: the NEW general rendering sweep caught "b-05 Point P circle appears off the curve; tangent line reads as secant" as a `rendering` defect (not a doctrine comparison — exactly the founder's requirement), plus the missing language bar, SVG accessible names, aria-live readout; both calls landed on validation round 1. Merged verdict=pass (no fatals). Prompt sizes dropped from the monolithic 56,375 to 35,125 (facts: doctrine/example out) / 40,885 (design: specs out) as designed. Honest caveats: the facts call still thought 31k tokens (`first_token_s == latency_s` — pure thinking, now ledger-visible per call), and it did not re-flag b-31 (10-reviewfix round 2 in the live run may have fixed the 49 s/37 s inconsistency; non-deterministic — no conclusion). Probe pod + driver deleted after the run; driver kept at `/tmp/opencode/probe/` (ops artifact, not repo code). Next: founder re-trigger (no `--fresh` — 00-08 resume), then `scripts/publish-artifacts.sh` + `python3 scripts/issue_report.py` to see the first cross-run failure classes.

- ✅ **Cluster model switch to OpenRouter + node stale-env fix (gotcha 18)** — `k8s/infra.env` `ZIVON_BASE_URL` → `https://openrouter.ai/api/v1`, `ZIVON_MODEL` → `stealth/crouton-alpha` (the local Strata server stays the fallback); API key lives only in the K8s Secret `zivon-factory-env` (set, 73-char key confirmed present in the node env). Live failure during the switch: two founder runs died at 02-generate with `this node serves model 'qwen3.8-flash-next-iq3_xxs'`, though the `zivon-llm-manager-config` ConfigMap already carried the new values — pods read ConfigMap env only at start, and the node pod was still the 2026-11-07 instance with the old baked-in env (also confirmed: nothing was hardcoded; the node's single-model guard at `llm_manager/service/app.py` refuses a request naming a different model, by design). Fix: `kubectl rollout restart deployment/llm-manager` (live), plus `scripts/apply-k8s.sh` now rollout-restarts + waits on the Deployment itself after applying the ConfigMaps/manifests, so endpoint/model swaps propagate on the next apply with no manual step. End-to-end verified through the node: non-streaming `200` and streaming `200` against OpenRouter, JSON-mode (`response_format: json_object`) honored. Caveat: OpenRouter returns `usage: null` for this model (both streaming and non-streaming) — token telemetry in meta.json/calls_ledger will read null for the cloud model; latency/first-token/chunk telemetry is unaffected.

- ✅ **Kit refactor: layout correctness in the kit, not in prose (doctrine v1.6)** — the founder's screenshot (the `fieldset` quiz question overflowing the card, tape landing mid-question) survived a model switch because the defect is mechanical, not model behavior — the founder's "building blocks" fix is the right one: ONE kit (`frontend/assets/zivon.css` + `zivon.js`, with a component catalog in the CSS header naming every renderer-emitted markup contract), the doctrine reframed around it, the lesson example rebuilt onto kit classes and local fonts (no Google Fonts, no second kit copy — `lesson-kit.js` deleted; the example links `../../frontend/assets/`). Root cause: `<legend>` rendered at the fieldset's top border; a wrapped multi-line question overflows above it, the border slices through the text, and the absolute tape (positioned off the padding box) lands inside the question. Fix: `legend { float: left; width: 100%; }` so the border paints outside the question — CSS-only, so pages already rendered (including the founder's just-published class-11 page) are repaired at serve time with no re-render (PIPELINE_VERSION stays 6 deliberately; architecture.md documents why). Also fixed: model page.css inventing `.zn-lang-bar`/`.sim-read` styles for components that didn't ship — `lint_page_css_scope` now enforces the kit contract at authoring sites (every selector inside the block's `.zn-sim-<id>` scope; canvas sizing forbidden — the kit sizes it), while files read back by 09-review are NOT scope-checked so grandfathered runs never hard-fail on resume. Renderer-emitted language bar (doctrine §10.5 — 09-review flagged it missing on every run; chips toggle selection only, content i18n stays deferred) + canonical `.zn-sim-read` target. New Chromium legend-geometry regression test uses the founder's exact failing question. Verified: 282 unit + 8 e2e + 11 frontend green; ruff/format/mypy clean. Next: 0.3.14 release + visual probe of the class-11 card + the live demo site needs the new shell assets (frontend image refresh or PVC reseed).

- ✅ **Kit refactor: layout correctness in the kit, not in prose (doctrine v1.6)** — the founder's screenshot (`fieldset` quiz question overflowing the card, tape landing mid-question) survived a model switch because the defect is mechanical, not model behavior: the renderer's `<legend>`-as-question pattern diverges on multi-line stems (the border slices through the text). Founder's "building blocks" fix landed: (1) ONE kit — `frontend/assets/zivon.css` + `zivon.js`, with a component catalog in the CSS header naming every renderer-emitted markup contract; §10 reframes around the kit (changelog + §10.2/§10.5/§10.6/§10.11); the lesson example is rebuilt on kit classes (loads the shared kit directly — no Google Fonts, no `lesson-kit.js` duplicate — the `LessonKit` is single-sourced in `frontend/assets/zivon.js` now). (2) The legend defect is fixed in the kit with the float-legend rule — CSS-only, so pages already rendered (including the founder's just-published class-11 page) are repaired at serve time with no re-render (PIPELINE_VERSION stays 6 deliberately; the architecture doc records why). (3) `lint_page_css_scope` puts the kit contract in the guardrail layer: model `page.css` may only style inside the block's `.zn-sim-<id>` scope and may never size the canvas (the kit sizes/chromes it) — enforced at authoring sites only (05-interactive, 06-render, both fixers), never on pages being read back, so grandfathered runs don't hard-fail. (4) The doctrine-required language bar (§10.5) is now renderer-emitted kit chrome (09-review flagged its absence as a major on every run; the 05 agent had been inventing `.zn-lang-bar` CSS for a component that never shipped). (5) Every sim card gets a kit-owned `.zn-sim-read` target (empty by default; the 05 agent's invented `.sim-read` drift is closed). Verified: 282 unit (incl. the drift corpus) + 8 e2e + 11 frontend (incl. a new Chromium legend-geometry regression test with the founder's exact failing question) green; ruff/format/mypy clean. Next: 0.3.14 release + visual probe of the class-11 card + frontend image refresh for the demo site.

- ✅ **09-review split into two bounded calls + actionable failure ledgers (founder decision)** — the founder killed `factory-run-motion-in-a-straight-line-180935` mid-09-review round-02 (~130k thinking tokens; MoE expert-cache hit rate climbed to suspiciously high levels — the same experts re-entered again and again: a passage-level reasoning loop). PVC forensics: the bounded procedure (0.3.12) mechanically worked — first pass 792.8 s / 24,035 tokens / clean finish / verdict=fail with 5 issues, one REAL fatal (b-31 quiz answer "49 s" is physically wrong); 10-reviewfix round 1 "fixed" it by making page.js rewrite 49→37 s while index.html still displayed 49 s; re-review round-01 (1,747 s / 55,101 tokens) correctly re-flagged it as an HTML-vs-JS inconsistency — blocking score 2→2, a legitimate plateau where every cycle burns 24k–55k thinking tokens. `first_token_s == latency_s` on every attempt: completion tokens were pure thinking, previously invisible in aggregate. Server-side: the founder's "256 repeat trigger" (`REPEAT_STOP_TOKENS=256` in the Strata server) only catches SINGLE-TOKEN runs; passage-level reasoning loops are guarded by the opt-in `reasoning_loop_recovery` ("stop" ends the reply, "recover" continues with a low-effort instruction) — unset on this server; recommendation to the founder (their infra, their call): set `"reasoning_loop_recovery": "recover"` in `strata-iq3_xxs.json`. **Split landed**: 09-review is now two bounded calls — `09-review-facts` (block specs + cited facts + final files; answer keys, fact contradictions, drawn behaviour, and a named HTML-vs-JS CONSISTENCY sweep with the b-31 pathology as the worked example; no doctrine/example) and `09-review-design` (compact block inventory + final files + doctrine + lesson example; doctrine compliance, frame law, usability/access, plus a general RENDERING SWEEP — "judge the page as a learner would, not against the doctrine" — the founder's explicit requirement); each outputs issues only with a required `category` from a fixed enum, and the verdict rule (fail iff any fatal) moved from prompt prose into harness code. The manifest dump left both prompts (mechanical metadata; traceability enforced by the static checks) — replaced by a 3-line identity header (founder delegated this call). Attempt artifacts namespace per call (`attempts/facts/`, `attempts/design/`, re-reviews `round-01-facts/`). **Ledgers** (founder's logging ask): append-only `calls_ledger.jsonl` (per attempt: answered / rejected+reason / transport-failure, latency, `first_token_s` thinking proxy, tokens, finish_reason) + `issues_ledger.jsonl` (per issue: stage, call, severity, category, block, unverified flag; 03-check issues land as `content`, static findings as `static`); meta.json now written for mid-call transport deaths too (last heartbeat + error class — previously only request.json survived); `run_report.json` rolls up `model_call_stats` + `issues_found`; new `scripts/issue_report.py` aggregates across runs (per-stage thinking seconds / rejections / `length` cuts, issue counts by category, recurring block+category across rounds = plateau signature) against the `scripts/publish-artifacts.sh` mirror. PIPELINE_VERSION stays 6 (00-08 artifacts unchanged; resume survives — the founder's completed 00-08 are reused). Verified: 276 unit (two-call anchors, harness verdict, ledger + failure-meta tests) + 8 integration (plateau e2e on the split fixtures, per-call attempt dirs) + 10 frontend green; ruff/format/mypy clean; smoke module list updated. Dated experiment entry in the skill's evidence file; SKILL.md rules updated (verdict guarantee in the harness; split as the scope-setting lever). Next: release 0.3.13 + live probe of both calls, then founder re-trigger (no `--fresh`).

- ✅ **09-review doom-loop forensics + bounded-procedure prompt restructure (founder decision)** — the founder's `--fresh` re-triggers (`143339` killed mid-02-generate; `144532` resumed 00-01, re-ran 02-08) died at 09-review in 2,038.4 s. Forensics: the review call streamed ~34 min with 1 content chunk, then the server sent a mid-call error `structured output was incomplete (finish_reason=length); increase the output budget` — llm_manager maps server-reported errors to terminal transport failures, so its own truncation-round logic ("return a more compact, complete JSON") was preempted and the stage died on validation round 1/5 (attempt-01 holds only `request.json` — meta is written post-call). The same page's review had passed at 47,014 completion tokens; the ramble exhausted the remaining ~207k-token context (prompt 54,631). Founder's lever — prompting only: the 09-review task was rewritten from an open-ended "Hunt for REAL defects" + six-item requirements checklist into a **bounded six-step inspection procedure run EXACTLY ONCE** (inventory → per-block correctness → facts sweep → usability/access → visual language + frame → verdict) with commitment language — scope setting is the sanctioned fix for runaway thinking, and a reviewer's defined pass order is a calibrated rubric, not the generation-plan anti-pattern (SKILL.md now states that distinction; dated experiment logged in the skill's evidence file). Perf-hygiene + code-quality checklist items dropped from the model's procedure — already enforced by the harness (07-perf gate + lint) and minor-only, so gate power is unchanged. Honest framing, severity ladder (now stated exactly once), `unverified:` way-out, and the JSON contract are unchanged; new compact-output rule (<40 words per issue, one concrete pointer). Resume-safe: `run_fingerprint` covers pipeline_version/chapter/class/model/limits/retrieval/learner — prompt content is not fingerprinted, `PIPELINE_VERSION` stays 6. Verified: 267 unit (new anchor test pins the procedure: `EXACTLY ONCE`, `Commit to this procedure`, `STEP 1 -`…`STEP 6 -`, NotIn `Hunt for REAL defects`) + 8 integration + 10 frontend green; ruff/format/mypy clean. (The integration suite's first 8 failures were the wiped HF-cache mount, not a regression — re-extracted from the factory image per gotcha 15(b).) Live probe green (see the 0.3.12 entry below); the remaining step is the founder re-trigger **without `--fresh`**. If it still rambles: founder-sanctioned fallback = split the review into smaller steps across calls; harness-side alternative = treat a server-reported structured-output truncation as a validation round instead of terminal.

- ✅ **0.3.12 release ritual + live probe of the new 09-review prompt (doom loop broken)** — tag bump 0.3.11→0.3.12 across README/Dockerfile/compose/k8s manifests/deployment docs (dated history entries keep their 0.3.11 references); built with `--network=host`; verified the new procedure baked into the image and the old framing gone (gotcha-9 habit); in-image smoke green; `minikube image load`; `apply-k8s.sh` re-applied the stack: factory-smoke Complete + startup suite `test-startup-174014` Complete 1/1 on 0.3.12. **Live probe** (ops pod `review-probe`: `zivon-sources` PVC mounted READ-ONLY, run dir copied to an emptyDir scratch — the founder's run dir untouched; driver ConfigMap mounted; ran ONLY 09-review with the new prompt through the real factory→node→router→server chain on the failed attempt's REAL artifacts: learner class 11 from the located chapter, 44 blocks from the 04-repair merge, class-11 topic dir). Result: **444.4 s, prompt 56,375 / completion 14,059 tokens, `finish_reason=stop`, verdict=pass, 7 issues** — 3 major with concrete pointers (SVG accessible names on b-05/b-09, missing aria-live readout on b-14), 4 minor of which 3 correctly use the `unverified:` way-out (incl. a sharp physics-wording check of b-34 against claim-34). Against the doom loop (2,038 s → server truncation error → death) and the old prompt's lucky 47k-token pass, the bounded procedure generates ~3.3x less and lands a compact, honest verdict on validation round 1. Probe pod + driver ConfigMap deleted after the run; probe driver kept at `/tmp/opencode/probe/` (ops artifact, not repo code).

- ✅ **00-ingest hard-fail forensics + catalog Part II URL fix** (founder's re-trigger `factory-run-motion-in-a-straight-line-235505` died at 00-ingest: `could not fetch keph208.pdf after 3 attempts … Temporary failure in name resolution`; founder: "internet access works, might be a timeout issue" — it was neither). Two-layer root cause: (1) the run executed the **old 0.3.10 image** (log `attempt 1/3`; current code retries 5) — the 0.3.11 ritual is still pending; (2) the real bug is the **catalog, not the network**: NCERT numbers chapter PDFs **within each part** (Part II Ch. 8 = `keph201.pdf`), but the catalog built `keph208..215` → NCERT answers those with genuine 404s → the unverified-book 404-truncation silently gave `ncert-physics-11-part2` **0 chapters on every prior run** (evidence: mirrored `runs/straight-line-c11` + `runs/motion-in-a-straight-line-c11` — both `truncated_at: 8`, 0 chapters, observed in-cluster 2026-11-06/07). `--fresh` re-exposed the same wrong URL as a DNS failure, and connection errors are fatal by design (only 404 truncates) — that asymmetry is why old runs passed and this one died. Fix: `chapter_url_offset` in `factory/ingest.py`'s URL construction (`{nn}` becomes the within-part index; the run output keeps the global chapter number) + catalog offsets (`ncert-physics-11-part2`: 7 → `keph201..`; `ncert-physics-12-part2`: 8 → `leph201..`, same latent bug) + honest verification notes + `source-catalog.md` mirror; a new unit test pins the mapping (global Ch. 8-9 fetched from within-part URLs, truncates at 10, PDFs land as `ch08.pdf`/`ch09.pdf`). Unverified chapter counts self-correct via the 404-truncation mechanism. Verified: 266 unit + 8 integration + 10 frontend green; ruff/format/mypy clean. **Environment finding:** the NCERT netblock (`164.100.166.133`) is currently unroutable from the host AND minikube pods ("Network is unreachable"; PyPI/HF fine; pod DNS itself verified working via a dns-probe pod) — the re-trigger stays blocked until NCERT is reachable again or the Part II PDFs (`keph201..207`) are seeded onto the `zivon-sources` PVC (subPath `pdfs` → `ncert-physics-11-part2/ch08.pdf..ch14.pdf`, global names).

- ✅ **0.3.11 release ritual executed; llm-manager node live in-cluster (first-boot crash found + fixed)** — both images built locally with **`docker build --network=host`** (the gotcha-15 pip-layer block defeated: the build shares the host's network namespace; gotcha 15 updated with the recipe), factory smoke green + the catalog fix verified baked into the image (gotcha-9 habit), both `minikube image load`ed, `scripts/apply-k8s.sh` re-applied the whole stack (llm-manager Deployment + ClusterIP Service live, both ConfigMaps rendered, PVCs untouched). First in-cluster boot of the node **crash-looped**: kubelet injects env vars named after every Service in the namespace (legacy service links) - the Service `llm-manager` injected `LLM_MANAGER_PORT=tcp://10.105.99.57:80` and the node's entry point read that name for its listen port → `int()` ValueError. Invisible to docker/compose/CI; only the Deployment exposed it (new **gotcha 16**). Fixed both layers: `enableServiceLinks: false` on the node pod + listen knobs renamed `ZIVON_NODE_HOST`/`ZIVON_NODE_PORT` (the `ZIVON_*` family can never collide with a Service name); node image rebuilt + reloaded; node now 1/1 Running, Service endpoints populated. **Chain verified live end-to-end**: probe pod → llm-manager Service → node → router → real Strata server returned `{"reply":"CHAIN_OK"}`; the node's model-mismatch 400 guard answered correctly on the way. factory-smoke Complete; in-cluster startup suite `test-startup-010502` Complete 1/1 (4m36s) on 0.3.11. 266 unit + ruff/format/mypy green on the fix.

- ✅ **11-link PermissionError forensics + frontend-PVC uid alignment (gotcha 17); catalog fix verified live in production** — the founder's re-triggers (`112043`, `121902`) cleared 00-ingest for the first time ever: Part II Ch. 8-14 fetched via `keph201..207` (13-24 extracted pages each), Ch. 15 (`keph208`) 404'd on NCERT mid-run → loud truncation at 14. Part II confirmed at 7 chapters - exactly the self-correcting design. `121902` then ran the full chain (09-review verdict=pass, 10 non-blocking issues) and crashed at 11-link: `PermissionError: mkdir /app/frontend/courses/class-11-physics`. Root cause: the Nov 5 gotcha-14 re-seed had the `seed-shell` initContainer (uid 101, nginx-unprivileged's default) own the whole frontend PVC (`101:101 755`); the factory Job writes as uid 1000 → locked out. Earlier runs never hit it - they had created the content themselves as 1000 pre-reseed; the crash surfaced only at the first NEW topic dir. Fix: frontend Deployment + seed initContainer now `runAsUser: 1000` / `fsGroup: 1000` (nginx-unprivileged runs as any non-root uid and writes nothing at startup outside its emptyDir mounts), existing PVC contents chowned `1000:1000` via a root helper pod. Verified live: frontend rolled out, site 200 + healthz ok + courses.js 200, and a uid-1000 mkdir/write/delete test on the PVC passed. New gotcha 17: one uid per PVC for every mounting pod (writer AND reader); chown existing contents whenever it changes.

Done (2026-11-07):

- ✅ **Stage-2 systems design complete — `docs/backend/` written** (docs-only session, per `skills/zivon-systems-design-skills/`): backend spec (13 student/admin endpoints + 4 static contracts, 17-message WS catalogue, latency budget ≤4.0 s p90, guard design, failure modes, security/privacy incl. children's-data rules, SLOs + 12 rollback plans), DB spec (20 Postgres tables, traceability CSV, retention matrix), storage tiering + sync policy (20 data classes, U1–U4 tiers, cold = B2 primary + R2 second copy on free tiers, three separated cold credentials, delete-after-verify rule, pull-the-plug tests), capacity & cost (binding constraint = Gnani credits, not infra; storage ≈ $0 through the challenge), **16 ADRs** closing all eight features.md flags (T2,T3,T5,T6,T7,T8,T11,T12) + eight systems decisions. All 8 founder corrections + C-051 adopted; zero-orphans check green (18 NEEDs, 18 EVTs, 105 INFs, 14 WS messages, 20 classes, 10 sync rules all consumed). Session log: `docs/logs/2026-11-07-systems-spec-session.md`. Next: the execution items above.
- ✅ **Forensics on the failed class-11 re-trigger** (`factory-run-motion-in-a-straight-line-233328`; founder asked "wrong port? howcome this is not using the global env set up in k8s?"): **the env and the port were correct.** The pod reads `ZIVON_BASE_URL` via `envFrom` from ConfigMap `zivon-factory-config`, which `scripts/apply-k8s.sh` renders from `k8s/infra.env`; the live ConfigMap matches `infra.env` (`http://192.168.49.1:18080/v1`) and the whole chain was verified live (socat router on 192.168.49.1:18080 → Strata server on 127.0.0.1:8080 `--port 8080`, both answering `/v1/models`). "Read timed out" (not "Connection refused") means the connection was established — the server log shows all three reviewfix transport tries arriving (prompt 37,129 tokens each, matching the 120,763-char `request.json` on disk). **The real failure is unbounded generation:** the pipeline deliberately sends no `max_tokens` (`d244abc`), and reviewfix asks for whole-file re-emission; the server generated 77,921 → 131,445 → 199,056 tokens across the three tries (KV-prefix reuse made each retry start instantly but generate *longer*; try 3 parked 236,184 of the 262,144-token context). Try 1 ended at ~2,684 s with no response artifact (server-side failure after its generation completed); tries 2–3 hit the 3,600 s read timeout while the server was still generating (its generation stops at 3,592/3,594 s = the client disconnect). Stage total 2,684+3,600+3,600+backoff ≈ 9,890 s ✓ status.json. Semantics lesson: `requests`' read timeout is per-read-operation, not total wall time — 09-review survived 4,578 s on the same pathology (server-internal double pass: a 212,605-token rambling pass, then a KV-reuse re-run → the 1,528-char verdict; meta `cached_tokens: 49526`). **Confirmed the run executed the OLD `zivon-factory:0.3.10` image** (0.3.11 ritual still pending): old shared "attempt 1/3" loop in the log, and the class-11 chapter rendered under `courses/class-9-physics/` (the round-1 class fix is not in 0.3.10). Hardcoded-address sweep: no hardcoded endpoints in factory code (`config.py` hard-errors without `ZIVON_BASE_URL`); the only address defaults are the documented router knobs (`ROUTER_BIND`/`ROUTER_PORT`/`SERVER_PORT` in `docker/inference-router.Dockerfile`, currently matching the live server's `--port 8080`); every other hit is docs, test mocks, or CI runner smoke. (Server log also shows one 163,624-token request right after the failure, completed in 77 s — origin unknown, likely a manual probe; founder to confirm.)

- ✅ **Reviewfix transport timeout — fix decision LANDED: streaming model calls via a shared `llm_manager` module + an isolated llm-manager node** (the open item is resolved; the diagnosis first: the run died because `requests`' timeout is a per-read-operation timeout, not a total cap, and a non-streaming response sends zero bytes until generation ends — the server rambled 77,921 → 131,445 → 199,056 tokens per attempt at 3,592 s while the client read-timed-out at 3,600 s each time, three times). The fix: (1) new standalone package **`llm_manager/`** (`config.py`/`client.py`/`validation.py`/`errors.py`) — model calls are STREAMING (bytes flow as tokens are generated: inactivity between chunks is the honest dead-server signal), with a per-call wall-clock deadline `ZIVON_CALL_DEADLINE_S=7200` that CLOSES the stream mid-generation (which makes the server stop and frees its single slot), transport retries separate from the model's validation-round budget, observer hooks instead of prints, no local token counting; (2) the same package serves as an **isolated llm-manager node** (`llm_manager/service/`, slim image `Dockerfile.llm-manager`, K8s Deployment + ClusterIP Service `k8s/16-llm-manager.yaml`) — the model-access node of the whole system: factory Job → llm-manager Service → inference-router → server; every future consumer (translator) just points `ZIVON_BASE_URL` at it; (3) `factory/llm.py` is now a thin adapter (public API, artifacts, errors, prints unchanged; meta.json gained additive streaming evidence: `stream`, `first_token_s`, `chunks_received`, `finish_reason`, `call_deadline_s`); (4) the heartbeat shows real progress (`N chunks received`) so "thinking" vs "streaming" is readable from the log; (5) mock server speaks SSE (+ failure injections: slow/stall/midstream-close/bad-shape/500/400), e2e runs streaming by default; (6) infra split: `zivon-llm-manager-config` (node's upstream = router) vs `zivon-factory-config` (factory's upstream = the node Service, `ZIVON_MAX_ATTEMPTS=1` there because the node owns transport retries); (7) probe command documented in the runbook. **Review pass (code-review + systems-design skills) before merge** — the agent's base predated rounds 1–3, so the compact best-match+3 schema-error formatter, the Draft7 validator choice, the transcript-trimming semantics and the SchemaError RESUME hint were restored into `llm_manager/validation.py` + the adapter; the node now emits SSE comment keepalives while its upstream is silent (probe-confirmed necessity: the Strata server streams thinking as `reasoning_content` deltas, which llm_manager deliberately does NOT re-emit as content — without keepalives a long thinking phase would trip the factory's inactivity timeout on a healthy call); `client.py` gained the server-reported-failure mapping (HTTP 200 + an SSE `{"error": ...}` payload — the node's own relay shape, llama.cpp context-overflow style — maps to a terminal TransportError with the server's words preserved; proven end-to-end through the real openai SDK); the compose node-path self-loop fixed (the node now reads `ZIVON_NODE_UPSTREAM_URL`, so pointing the factory at the node no longer makes the node call itself); `uvicorn` dropped from the factory `requirements.txt` (it is only the node image's server runner); a CI build job for `Dockerfile.llm-manager` added (AGENTS.md rule: new image ⇒ CI job); stale pre-round-2 wording (Job `activeDeadlineSeconds` as backstop) corrected in `k8s/infra.env` + config-reference. **Live-server probe RUN 2026-11-07** (server idle, tiny prompt): SSE streaming works; thinking arrives as `reasoning_content` deltas; `stream_options.include_usage` accepted (usage on the finish chunk) → `ZIVON_STREAM_USAGE` stays `true`; the server itself emits `: keep-alive` comments during prompt eval. `jsonschema` added to `llm_manager/requirements.txt` — `validation.py` imported it but it was unlisted, so the node image crashed at import (the factory image had it transitively and hid the gap; found by booting the node image locally). **Node live probe RUN**: node container → router → Strata server served a real call end-to-end (JSON mode enforced, usage landed, a 55 s thinking phase bridged by node keepalives against a 300 s client inactivity bound). Tests: 265 unit + 8 integration + 10 frontend green (233 existing unweakened + 29 agent + 3 review-fix); factory smoke green; `PIPELINE_VERSION` unchanged at 6 (runtime policy never enters the run fingerprint); no image tags bumped.

Done (2026-11-06):

- ✅ **Stale-republish root cause fixed: the run follows the topic actually used** (founder bug report, commit `117a06d`): the class-11 run of "Motion in a Straight Line" ended up republishing the older class-9 page. Two-layer root cause: (1) `config.json`'s `learner.class_level: 9` drove prompts + course folder while `--class` was only a locate filter — the class-11 chapter would have rendered under `class-9-physics/` (visible in the 06-render detail of `runs/motion-in-a-straight-line-c11/status.json`); (2) the run failed 09-review (11 issues — a content-quality problem independent of these fixes) and was killed mid-10-reviewfix by the Job's 2 h deadline, so 11-link never wrote to the frontend PVC and `scripts/publish-frontend.sh` silently re-mirrored the stale class-9 site. Fixes: `Config.with_class_level()` derived view; the located chapter's class is ground truth (loud `[learner]` print); `render.py` derives `course_id` + manifest class straight from `source_pack["chapter"]["class"]` — the topic decides where it lands; the publish script gained a staleness guard: if the PVC site is byte-identical to the repo snapshot it exits 2 loudly instead of silently republishing an older topic.
- ✅ **No wall-clock cap on generation runs** (founder decision): `activeDeadlineSeconds: 7200` removed from the factory run Job (`k8s/20`) entirely — "a blind filter with no understanding of the system's current state kills the process"; it killed the class-11 run mid-10-reviewfix while every stage was healthy and progressing. The backstops are state-aware: per-request `ZIVON_TIMEOUT_S` kills a genuinely hung model call on its own, heartbeats + `status.json` show which stage is alive, and resume recovers a stuck run by re-triggering, not by a timer. Operator escape hatch for a truly stuck run: delete the Job, re-trigger the script (RESUMES). `backoffLimit: 0` unchanged; the test CronJob (50) keeps its 30-min cap — different subsystem. kube-linter's `job-manual-intervention` is warning-level (CI fails only on errors) — verified locally.
- ✅ **`learner.class_level` retired from `config.json`** (founder decision): "a config value is no worse than a hard coded value" — the learner class is per-run input only. `--class` pre-sets it before the fingerprint; without it, `01-locate`'s chapter supplies it (loud print); putting `class_level` back into config is a hard error with a migration hint; `Config.learner_class()` fails loudly if a stage asks before the run has a class; a `--class` with no matching book fails loudly ("no catalog books for class 11") instead of falling back to any default. `PIPELINE_VERSION` 4 → 5: every version-4 run dir baked a config-default class into its prompts + fingerprint, so resume refuses them all — re-trigger with `--fresh`. Verification: 227 unit + 8 integration + 10 frontend + smoke green; kubeconform strict 9/9 + kube-linter clean. Next: release ritual (factory image **0.3.11**, tag bumps, `minikube image load`, stack re-apply), then founder re-triggers `scripts/trigger-factory-run.sh "Motion in a Straight Line" 11 --fresh` — expect the 09-review/10-reviewfix cycle to be the long pole, now with no deadline killing it.
- ✅ **Every run-killer re-evaluated: catchers are progress-aware loops** (founder decision after `runs/straight-line-c11` died at 03-check with "review still failing after 2 repair round(s)" — "why are only two retries allowed… the pipeline is all about continuous improvement"): the blind caps were the flaw. (1) **04-repair / 10-reviewfix / 08-fixloop** now loop on state, not a blind count: they keep repairing while the severity-weighted blocking score (fatal=2, major=1) improves and stop at a genuine plateau (`repair.stall_rounds: 3` consecutive no-improvement rechecks) or a generous safety cap (`content_rounds` 2→**8**, `code_rounds` 2→**6**, `perf.fix_rounds` 3→**6**; config sanity ranges 1..20 / 1..10 guard typos). Each round prints its progress (`blocking score 11 -> 7 (best 7; no-progress streak 1/3)`); exhaustion failures name the reason (plateau vs cap), the best score, and the resume hint. (2) **A fix that breaks something no longer kills the run**: a 08/10 fix that violates a hard lint, touches a renderer-owned file, or regresses the perf budget consumes a ROUND and its exact failure becomes the next round's assignment ("repair your own fix first"); reviewfix now syncs to the staging site only when a round is lint-clean and perf-pass. (3) **`llm.call` budgets split** (founder: "over-reliant on the model one-shotting it"): `ZIVON_MAX_ATTEMPTS=3` is now transport-only; validation failures get their own `ZIVON_VALIDATION_ROUNDS=5` rounds with the exact violation fed back, and only the LATEST rejected output stays in the retry transcript (older ones trimmed to 1200 chars — a validation chain can no longer eat the server's context). (4) ingest fetch retries 3→5 (NCERT's flaky chain; a fetch retry is cheap, a dead run is not). Kept as real signals (correctly fatal): transport failure after retries, non-retryable HTTP, `review.py`'s lint raise on the SHIPPED shell (repo bug, not model mistake), unfixable landing-page BudgetError, `backoffLimit: 0`, fingerprint refusal. (5) **`repair` removed from the run fingerprint** — caps are runtime policy, not artifact semantics, so future cap tuning never invalidates good generated work; `PIPELINE_VERSION` 5 → **6** (catcher semantics changed; all version-5 dirs, incl. `straight-line-c11` with its good 45-min 02-generate output, are refused once — `--fresh` regeneration is unavoidable this time). Docs updated: architecture.md (catcher + fingerprint + stage table), config-reference.md (repair section rewrite + `ZIVON_VALIDATION_ROUNDS`), runbook.md (plateau + resume), `.env.example`, prompting skill catcher rule. Verification: 233 unit + 8 integration + 10 frontend + smoke green; kubeconform strict 9/9 + kube-linter clean.

Done (2026-11-05):

- ✅ **Typed page, handwritten accents + frame adaptation** (founder design batch #2 of 4 Nov, factory image **0.3.5** + frontend image **0.1.2**): founder ruling retired handwriting from body text and hand-wobble from visuals ("only the annotations, underlines and titles get handwritten"); doctrine **v1.3** rewrote §10 around that — strict 36 px block rhythm (card padding + border = exactly one ruled row), measured baseline alignment re-fit on load/font-load/resize, a new **Frame adaptation** rule (360 px → laptop, no fixed pixel widths, no horizontal overflow, rules stay under baselines through every resize), clean-geometry law (straight lines, true circles/arcs, one consistent corner style per page), hand-stroke generator surviving **for annotation arrows only**; then compressed twice (prose only, all rules + pinned phrases kept) to 21,820 chars. Shell retyped (`zivon.css`/`zivon.js`: Courier Prime 17/36 body on the rules, Caveat only on titles/labels, sim canvas in a fixed 288 px wrap); `handify_svg` retired from `render.py` (diagrams render verbatim as authored — the guarantee moved to prompts + reviewer + harness: 02-generate clean-geometry diagram language + **Frame law**, 05-interactive 480×320 canvas buffer + clean geometry, 09-review checklist item 6, perf-harness overflow gate failing pages > 2 px past the viewport); both lesson examples converted to v1.3 (live example retyped + true SVG arcs + ARIA radio fix; candidate 2 same treatment, still awaiting founder swap approval); `max_chars_design_context` 64000 → 68000 (measured swap composition 65,821; verified against the inference server's `n_ctx = 262144`). 209 unit + 10 frontend + 7 integration green locally and in-cluster; kubeconform + kube-linter clean; frontend PVC re-seeded per gotcha 14 (host dir survived PV deletion — wiped manually; seeded shell byte-identical); site 200 serving the v1.3 shell. Next: founder views both examples → candidate swap decision → founder triggers `scripts/trigger-factory-run.sh "Motion" 9 --fresh` on 0.3.7 → deferred visual tiny-details pass.
- ✅ **Merge gate green + factory image 0.3.6** (2026-11-05): branch pushed; **PR #1** opened (`feature/content-factory-pipeline` → `main`, 91 commits) — the repo's first CI run: 6/8 green on the first try, 2 gate bugs caught and fixed (closes the branch-push item). (1) `frontend-image` smoke curled the bare image — the shell is staged at `/opt/zivon-shell` and the served html root is a volume/PVC in production, so `/` served nginx's default page; CI now stands in for the cluster path: tmpfs root (`uid=101` = the fsGroup stand-in) seeded after the healthz wait with the same `cp -rn` glob copy the seed-shell initContainer uses (gotcha 6). (2) hadolint (threshold `info`) flagged the factory Dockerfile: torch unpinned (DL3013) → pinned `torch==2.15.0+cpu` (the exact wheel 0.3.5 installed; also pinned in the `tests` job so CI tests run the wheel the image ships); `USER app` (DL3066) → `useradd --uid 1000` + `USER 1000` (gotcha 1's fix now lives in the image). Image **0.3.6** built + smoke-tested (26 imports, `pipeline --help`, uid 1000), `minikube image load`, stack re-applied: factory-smoke Complete, in-cluster startup suite green (209 unit + 10 frontend + 7 integration), site 200; kubeconform 9/9 + kube-linter clean. `cicd.md` job table corrected (seven jobs — `tests` was missing). Session log: `docs/logs/2026-11-05-merge-gate-green-and-0-3-6.md`.
- ✅ **Merge gate round 2: CodeQL + trivy clean, factory 0.3.7 + frontend 0.1.3** (2026-11-05): CI round 2 on PR #1 — batch-1 fixes verified (smoke + hadolint steps green, Tests green); 3 new gate failures surfaced, all fixed in code or image (no gate weakened, no alert dismissed). (1) **CodeQL: 6 new HIGH alerts** on the branch's Python — mock server now resolves stage fixtures through a whitelist index snapshotted per `start_mock` call (request text never becomes a path component; 4× py/path-injection); `FixtureEmbedder` md5→sha256 (py/weak-sensitive-data-hashing); `lint.py` inline-script-body check switched from regex to an `html.parser` scan (py/bad-tag-filter — the parser sees the document the way a browser does, and catches unclosed `<script>` the regex missed). (2) **trivy frontend scan: 3 CRITICAL + 58 HIGH** — `nginx-unprivileged:1.27-alpine` base stale (fixes exist, base predates them) → bumped to `1.31.7-alpine3.24` + targeted `apk update && apk upgrade` of brotli/curl/libcurl/libexpat (the base ships a frozen package index, so the update is mandatory; `USER 0`/`USER 101` sandwich — apk needs root, final user stays non-root) → frontend **0.1.3**, trivy clean, seeded smoke 7/7. (3) **trivy factory scan: 3 HIGH** — `setuptools 78.1.0` (torch pins it exactly; build-time only) + its **vendored** `jaraco.context`/`wheel` copies → pinned `setuptools==84.2.1` (clean; vendors the fixed jaraco.context 6.1.0 + wheel 0.46.3) + top-level `wheel`/`jaraco.context` pins → factory **0.3.7**, trivy clean. Gotcha 9 bit again mid-batch: the first 0.3.7 build's COPY layer baked the pre-fix mock (the build started before the fix landed) — the in-cluster startup suite caught it (`'Motion' != 'x'`); rebuild + baked-code grep verified, suite green. 209 unit + 7 integration + 10 frontend green locally and in-cluster; ruff/format/mypy clean; both Dockerfiles hadolint-clean at `info`; kubeconform + kube-linter clean on re-apply. Cluster: factory-smoke Complete, frontend rolled out on 0.1.3 (shell content unchanged → PVC not re-seeded, gotcha 14 confirmed), startup suite `test-manual-033604` green, site 200. Session log: `docs/logs/2026-11-05-merge-gate-green-and-0-3-6.md` (batch-2 section).
- ✅ **Deeper layout fix: founder's rebuilt example + LessonKit merged into the shell; factory 0.3.8 + frontend 0.1.4** (2026-11-05): founder batch — "still various mistakes… a better model wrote a good code version with a centralized kit for proper alignment". (1) The live lesson example (`docs/frontend/design-doctrine-lesson-example.html`) was **replaced wholesale** by the founder's rebuilt file (forces chapter, full NCERT ch. 6 coverage, sound layout code: one `--row` rem token, full-bleed opaque paper via padding trick, in-flow sticky bar, container-query diagram box, tape/`mis`/`srow` details) — the kit inlined in the example keeps it standalone. (2) The **LessonKit alignment kit merged into `frontend/assets/zivon.js`** (verbatim from the founder's `lesson-kit.js`, one hardening: pen path built with `createElementNS`/`setAttribute`, no innerHTML sink → CodeQL-safe): ruled lines are drawn as SVG under *measured* text baselines (Range client rects + ascent probe), gaps cut into whole row steps, every font's baselines normalised to one offset, MutationObserver/ResizeObserver/font-load auto-refresh, pen underline redrawn on re-wrap; the old background-shift `fit()`/`penUnderline` code is gone. `zivon.css` retyped to the kit contract (`--row`/`--rule`, rem rhythm, opaque full-bleed lesson paper, container-query diagram box with fixed-8-row fallback); the landing shell keeps its CSS ruled background (§10 scope guard); `overflow-x:hidden` removed from body (fix causes, don't hide). (3) **Doctrine v1.4**: §10.2 re-ruled — "ruled lines are not CSS", one row token replaces fixed 36 px values; §10.3 table in rem/rows; §10.5 bar sticky-in-flow; §10.6/§10.7 generalised (reflection-era stroke rules removed — the example is now the forces chapter); §10.11 kit risks. (4) CSP lesson learned the hard way: a markup `style="--dia-ar:…"` from `render.py` tripped the pages' `style-src 'self'` in the perf gate (4 integration failures); the diagram aspect is now read from the model viewBox by `zivon.js` via CSSOM (script-applied styles are CSP-legal; markup style attributes are not) — probe-verified before the fix. (5) `max_chars_design_context` 68000 → **80000** (composed ≈ 78.4k; `n_ctx` 262144 verified); prompts + design-context header now tell the model the kit is shell-owned, never to be copied into a page. Candidates folder deleted (the downloaded file IS the approved replacement). Cluster: gotcha-14 re-seed executed in full (hostpath dir survived PV deletion — manual wipe confirmed again), shell byte-identity verified, pages restored, site 200, factory-smoke Complete, startup suite `test-startup-121752` green (209+10+7), kubeconform 9/9 + kube-linter clean. Commits land on `feature/content-factory-pipeline` (founder instruction after the PR #1 merge). Session log: `docs/logs/2026-11-05-deeper-layout-fix-lessonkit-0-3-8.md`.
- ✅ **Second pass: founder's v2 example + doctrine v1.5; factory 0.3.9 + frontend 0.1.5** (2026-11-05, same day): founder returned with a smarter model's second version of the example + kit ("I forgot to handle some of the issues"). Kit file byte-identical; the example changed: (1) the kit is **externalised** - the example now loads `<script src="lesson-kit.js">` from its sibling and *throws* if the kit did not load; the canonical kit file now lives at `docs/frontend/lesson-kit.js`, and the HTML-only examples glob deliberately keeps the kit implementation out of model context (the shell already carries the kit). (2) **One content-width token `--page-w` 47rem** replaces the 65.75rem target, and **no block sets its own max-width** - every block fills its column (all 46/56/60 ch caps deleted; line length is governed by the column). Shell follows: `zivon.css` `--page-w` 47rem + ch caps removed (single column until the Day-9 grid pairs blocks into 22rem columns - 22+22+3 = 47 exactly). (3) Content fixes: vt-diagram axis labels moved clear of the plot (`text-anchor:middle`, top placement), recoil gun redrawn with proper stroked shapes. Doctrine **v1.5** flows all of it (§10.2 page bullet + frame adaptation, §10.3 body row, §10.8 "one HTML file plus the shared lesson-kit.js beside it", §10.11 kit-file note). Design context composed back down ≈ 68.7k (cap 80000 kept as Day-9 headroom). Verified: 209+7+10 suites green, kubeconform + kube-linter clean, both images + smoke, cluster re-seeded (this time the Released-PV deletion wiped the hostpath dir automatically - gotcha 14 step 3 is what does the wipe), shell byte-identical, pages restored, site 200, factory-smoke Complete, startup suite `test-startup-131120` green, and a headless check of the LIVE published page (old markup + new CSS + kit): rules drawn (4.3k-char path), title pen drawn, no horizontal overflow, zero console errors. Session log: `docs/logs/2026-11-05-deeper-layout-fix-lessonkit-0-3-8.md` (second-pass section).
- ✅ **02-generate contract fix + locate matching rewrite; factory 0.3.10** (2026-11-05): founder killed the class-11 "Motion in a Straight Line" run - "the model is stumbling on basic problems... most likely the harness and prompt engineering." Forensics on the killed run (job deleted, evidence mirrored via `scripts/publish-artifacts.sh`) confirmed the diagnosis completely: **both failure classes were harness bugs, not model bugs**. (1) **Source-pack contamination**: the requested chapter exists in the library (keph102.pdf - the rationalised edition's CHAPTER TWO *is* "Motion in a Straight Line"), but locate demoted the real title hit (`MOTION IN A STRAIGHT LINE 15` - trailing book-page number broke the `==` comparison) to partial, while a Newton's-first-law sentence in ch04's BODY (LAWS OF MOTION) fired the blob fallback (`found = query` → always "exact") - the fake hit beat the real one and the model faithfully built a Laws-of-Motion page from the contaminated pack. Matcher rewritten: EXACT = title candidates only (title-shaped opener lines, spelled-out `CHAPTER TWO` joins, trailing page numbers stripped); body-phrase hits are demoted partials with a loud warning + `matched_via` recorded in the pack. Verified against the REAL class-11 cache: ch02 wins with a clean exact title, ch04/ch06 are body-phrase-only. (2) **Prompt-vs-schema contract clash**: the shape example showed `"blocks": [...]` flat while the GENERATED schema requires the wrapper `{"blocks": {...}}` (the canonical artifact shape across render/interactive/review) - the model obeyed the example (attempt 1), then guessed the inner key `"items"` (attempt 2). Prompt fixed (DELIVERABLE + LAYER 3 + example all show the wrapper). (3) **Coverage law vs maxItems 18**: the coverage contract demands every inventory item mapped; the model wrote 70 blocks (27 checks + 20 worked examples) against a 18-block cap - a direct contradiction. maxItems → **45** + fold rule (same-type repetitive drills share one representative block; every concept and every exercise TYPE must appear); 03-check's coverage gate reworded to the same type-level law; the prompt states "4-45 blocks" and a unit test pins prompt budget == schema maxItems. (4) **Validator error bloat**: jsonschema embedded the whole rejected instance (55k chars) in the feedback - retry transcript ballooned 110k → 243k chars; errors are now compact (`at '<path>': expected X, got Y of N items`), best-match + up to 3 more per turn, capped 1200 chars. (5) **finish_reason was discarded** → recorded per attempt; a `length` cut is rejected with plain advice. PIPELINE_VERSION 3 → 4: the contaminated run dir is refused by the fingerprint guard (guarantee in the harness, not in `--fresh` prose). New fixtures (kinem-ch02/04 contamination pair) + 7 new tests (3 locate, 3 llm, 1 prompt contract); 216+10+10 green; ruff/format/mypy clean. **Founder review pending**: maxItems 45 + the fold rule are product-level calls; re-trigger needs `scripts/trigger-factory-run.sh "motion in a straight line" 11 --fresh`. Session log: `docs/logs/2026-11-05-generate-contract-locate-fix-0-3-10.md`.

Done (2026-11-04):

- ✅ **Run observability layer** (factory, 0.3.1): every stage transition prints a live progress line; measured `elapsed_s` per stage in `status.json`; `stage_durations_s` + `started_at`/`completed_at` in `run_report.json`; every model call bracketed (`model call started` / `finished in Xs (tokens...)`) with a 60 s heartbeat while blocked and visible rejected-retry lines; `attempt meta.json` carries latency, token usage, sampling and payload sizes. A long thinking call is now visibly alive instead of looking hung (the 2026-11-04 stall diagnosis).
- ✅ **New `skills/prompting-and-agent-design/`** (SKILL.md + dated `references/`): current-era prompting + agent-graph rules (goal-first prompts, contracts over coercion, harness-guaranteed guarantees, calibrated reviewer rubrics, errors-as-context, honest reviewer framing) + authoring loop + anti-pattern list; AGENTS.md + README docs map point to it.
- ✅ **Prompts reworked per that skill**: `02-generate` goal-first with motivation + de-duped contracts + end-positioned reread; `03-check` gains the LESSON in its context (verifiable "taught before tested"); `09-review` framing honest + `unverified:` way-out; retry-feedback turns say fix precisely the reported problem and keep valid parts unchanged.
- ✅ **Perf budgets loosened** (founder): `weak-android` load 2.0→6.0 s, FCP 1.2→3.5 s, until first real generated pages are measured; RAM 750 MB / 24 fps / 4x throttle / 2 cores stay founder spec; re-tighten at Phase 4 (architecture.md § Performance budgets).
- ✅ **`HF_HUB_OFFLINE=1`** on the factory Job + test CronJob (embedder on `zivon-hf-cache` PVC). Image 0.3.1 built + cluster re-applied: factory-smoke Complete, in-cluster startup suite green (203 unit + 9 frontend + 7 integration), kubeconform + kube-linter clean, site 200.
- ✅ **Model-call caps removed entirely** (founder decision, 2026-11-04, image 0.3.2): no `max_tokens` is sent on any request; `ZIVON_MAX_TOKENS` retired from config defaults, `infra.env`, the ConfigMap and the docs; the 0.2.8 "huge but non-binding cap" story is superseded - Qwen thinks a lot and then gets things right (measured: 49,750 completion tokens, mostly thinking, on one review call). Backstops now: the server's own context, `ZIVON_TIMEOUT_S`, and the Job's `activeDeadlineSeconds`.
- ✅ **Frontend publish flow** (`scripts/publish-frontend.sh`, founder-run): mirrors the cluster-built `courses/` + `courses.js` from the `zivon-frontend` PVC into the repo's `frontend/` folder - the permanent, standalone-deployable snapshot; the shell stays repo-owned; a re-publish wholesale-replaces a topic's previous version ("delete the previous one when creating the next") with old versions living in git history; pages still never baked into images. First publish brought the live Motion page into the repo. The frontend test set now holds published snapshots to the same contracts (10 tests: catalogue entries resolve ↔ published directories listed; no-external-refs scan covers published files; the empty-state contract moved to synthetic data).
- ✅ **HTTPS posture verified + locked** (hosting-stage prep — no code change was needed): the generated site is already HTTPS-ready by construction. `factory/lint.py` hard-lints absolute AND protocol-relative URLs in every generated-code path (enforced inside 05/06/08/09/10), every page carries the strict CSP (`default-src 'none'`, `'self'` for style/script/img/font, `connect-src 'none'`), the frontend test set re-checks published snapshots in CI — and the Motion page proved clean end-to-end. TLS therefore terminates at the edge at whatever host the hosting stage picks; mic demos need HTTPS or localhost (secure context). Recorded in `docs/deployment/README.md` (Decisions locked) + `docs/deployment/kubernetes.md`.
- ✅ **Design-doctrine enforcement + §10 lesson-shell port** (founder batch, factory image **0.3.3** + frontend image **0.1.1**): (1) doctrine §10.1 gained the founder's **hand-drawn by default** rule — every visual element on a lesson page belongs to the notebook world; the typed layer and palette-token-styled native controls are the only exceptions; (2) factory example context narrowed to the lesson-page example only (`doctrine_examples` → `design-doctrine-lesson*.html`) — the post/brand main example no longer reaches the model, its single-file demo style was bleeding into generated pages; (3) founder rule wired in: everybody who reviews, writes or fixes page code gets the live doctrine + lesson-page example + palette — 09-review gained the example, and 08-fixloop + 10-reviewfix (previously design-blind) gained both with "fix toward the reference, never restyle while repairing" framing; 02-generate/03-check stay doctrine-text-only (they never touch HTML). (4) The Phase-4 §10 shell port was **pulled forward**: `zivon.css` now implements the lesson-page look for topic pages only (36 px ruled rhythm, Caveat 30/36 handwritten body at 46 ch, taped paper cards — torn-end tape, rotation on the tape only — for sim/quiz/reveal, worked examples written on the paper instead of carded, uncarded 288 px diagrams, ✓/✗ feedback carried by shape + words not hue), scoped `:not(.zn-home)` so the landing shell is untouched; `render.py` gained the deterministic **`handify_svg`** pass (port of the example's hand-stroke generator — seeded by block id, byte-identical re-renders, idempotent) rewriting straight `<line>`/`<polyline>`/M-L `<path>` primitives in model diagrams into hand strokes — the guarantee now lives in the harness, not in prompt prose; `zivon.js` gained the example's `fit()` baseline-alignment port (lesson pages sit their text on the ruled lines; the landing never aligns). Verified: 206 unit + 10 frontend + 7 integration green, in-cluster startup suite green on 0.3.3 (`test-startup-180819` Complete), kube gates clean, frontend PVC re-seeded with the new shell (md5-identical to repo) + Motion page restored, site 200 at http://192.168.49.2:30080 serving the §10 CSS. Gotcha 14 recorded (shell updates need a frontend PVC re-seed — including minikube's claim-directory reuse + Released-PV cleanup). Remaining Day-9 §10 items: two-column page grid + language bar. Next: founder triggers `scripts/trigger-factory-run.sh "Motion" 9 --fresh` — the regenerated page is the test of this whole batch.
- ✅ **Coverage contract + example framing + example lesson page 2** (founder follow-up batch, factory image **0.3.4**): diagnosed why the regenerated Motion page "taught only the basics" — ingestion was **complete** (`ncert_text_truncated: False`, all 22 pages / 57.5k chars incl. all 16 exercises; the truncation hypothesis rejected — the model saw the whole chapter). Root causes: (1) `02-generate`'s prompt implicitly capped the page (3–6 sections, 8–20 claims, "at least 3" checks, worked_example told the model "do not compute new figures" → every NCERT numerical was impossible → all exercises skipped); (2) `rule_numbers` in `factory/checks.py` fatal-flagged any answer numeral not verbatim in the source — computed answers were structurally illegal; (3) `03-check`/`09-review` rubrics had no coverage dimension (the thin page passed both gates clean); (4) the 14.6 KB simple trilingual example bled into 05/08/09/10 with no styling-only framing. Fixes: `02-generate` gained the **COVERAGE CONTRACT** (inventory the chapter's titled sections, in-text questions, worked examples and end-of-chapter exercises; map every item to a block — nothing may be dropped; claims 12–40; every titled chapter section gets its own lesson section; worked_example = problem statement VERBATIM + answer COMPUTED from those numbers); `03-check` gained **RECOMPUTE** (recompute every worked_example and numeric check — a wrong computed answer is fatal) + **COVERAGE** (omitting a chapter section, worked example or exercise is fatal); `04-repair` can now **ADD blocks** for coverage omissions (new ids appended at the end, teach-then-test, last added block a check); `rule_numbers` rewritten — only problem/question-STATEMENT numerals are code-checked (invented-problem guard), answer/option numerals are the reviewer's recompute territory by design; `design.py` labels the example block **"VISUAL STYLING REFERENCE ONLY"** before the example bodies (styling + completeness only; never reuse or imitate their content; coverage is dictated by the SOURCE MATERIAL); `max_chars_design_context` 48000 → 64000. **Example lesson page 2 hand-built** from the real NCERT class-9 ch 6 "How Forces Affect Motion" (2025 ed): `docs/frontend/candidates/design-doctrine-lesson-example-2.html` — all 7 titled sections, 11 checks (Pause & Ponder + Revise exercises), 11 worked examples (Ex 6.1–6.8, snake boat, 4 exercise numericals with computed answers), 3 sims, 4 to-scale diagrams, 1 reveal, misconceptions panel, glossary, At a Glance; English-only content + static language-bar markup; deliberately lives OUTSIDE the `doctrine_examples` glob until the founder approves it (approval = move it into `docs/frontend/`; composed context 63,368 < 64,000 ✓). 211 unit + 10 frontend + 7 integration green. Next: founder reviews the candidate → approves or amends → founder triggers `scripts/trigger-factory-run.sh "Motion" 9 --fresh` on 0.3.4.

Done (2026-11-02):

- ✅ Frontend live at **http://192.168.49.2:30080** (NodePort 30080, no manual command; caught + fixed a busybox `cp` seeding bug).
- ✅ Test CronJob (cadence rendered from `TEST_CRON_SCHEDULE` in `k8s/infra.env` — the config value) + manual trigger + startup run on every `scripts/apply-k8s.sh`; it caught a read-only-filesystem test bug → fixed → image 0.2.2.
- ✅ Real pipeline Job pattern live: `k8s/20-factory-run-job.yaml` + dev inference router (`docker/inference-router.Dockerfile`) bridging the host's loopback-only model server to containers/cluster.
- ✅ Factory runs are now a **topic-agnostic Job template + script trigger** (nothing topic/server/model-specific hardcoded in manifests); cluster config consolidated into `k8s/infra.env` + `zivon-factory-config` ConfigMap; generation is manual-only, never scheduled.

### Admin trigger commands (button stand-ins — wire THESE into the Day-8 dashboard)

Until the Day-8 admin dashboard exists, these are the sanctioned admin controls. When the dashboard is built, its buttons must perform exactly these semantics (keep the scripts as the implementation behind the buttons):

| Dashboard button (Day 8) | Command today (the stand-in) | What it does |
|---|---|---|
| **Run tests now** | `scripts/trigger-tests.sh` | `kubectl create job test-manual-<HHMMSS> --from=cronjob/test-suite -n zivon` — clones the CronJob's jobTemplate. The suite also runs on the `TEST_CRON_SCHEDULE` cadence AND once on every `scripts/apply-k8s.sh` (startup coverage; keep this behavior on dashboard deploys). |
| **Run evals now** | `scripts/trigger-evals.sh [suite]` | `kubectl create job eval-<suite>-<HHMMSS> --from=cronjob/eval-suite -n zivon` — runs the `evals/` framework (`EV-CUR-001`..`EV-KID-001`) and reviewer calibration (`SD-CHK`/`SD-SEC`/`SD-REV`), scheduled on `EVAL_CRON_SCHEDULE` in `k8s/infra.env`. |
| **Generate a topic** | `scripts/trigger-factory-run.sh "<chapter>" [class 6-12]` | Renders the `k8s/20` Job template (name → `factory-run-<slug>-<HHMMSS>`, injects chapter + optional `--class`) and applies it. Generation is **manual-only by design** — the factory Job must never be scheduled; only tests are. |
| **Watch the latest run** | `scripts/logs-factory-run.sh` | Resolves the newest factory run by the `task=factory-run` label (no generated job name/timestamp needed) and follows its logs; `--status` / `--list` for quick checks. The dashboard's run-log viewer must use the same label-based lookup. |

Constraints carried forward: cron granularity is minutes (sub-minute loops = runner Deployment + sleep, P2); test suites never ship in production images (the factory image carries them only because the perf harness is a runtime tool import); secrets runtime-only, never in manifests or CI.

---

## Implied Work (brain-dump didn't say it, the plan does)

- Domain purchase, DNS, SSL, hosting; **HTTPS/WSS required** for browser mic access.
- Credit budgeting: cost model for STT minutes / TTS characters, usage caps, reserved tranche for demo day + judge traffic on the live link.
- Evon hosting: GPU rental cost + cold-start/warm strategy, or local quantized fallback.
- **Content licensing**: NCERT (officially free) + public-domain sources only; attribution in the source pack; no copyrighted textbook scraping.
- Kid testing logistics: parental consent, recording permission, session protocol, measurable success criteria (used at Gates B).
- Device/perf matrix: low-end Android is the primary target for Indian students; explicit performance budgets.
- Accessibility: Devanagari font rendering, contrast, readable type sizes.
- Privacy: minors in testing → data minimization, anonymized telemetry, DPDP basics.
- Demo-failure contingency: pre-recorded fallback video + offline demo mode, rehearsed.
- Judge-traffic load/uptime on submission week.
- Submission mechanics: public repo, live link, video, hashtags, nominations, timing buffer.
- Recording setup for the commercial: capturing the voice loop working live (mic picking up speaker) convincingly.

---

## Risk Register

| Risk | Mitigation |
|---|---|
| Evon not strong enough for tutoring | Gate A Day 1; fallback LLM allowed (Prisma + Timbre still satisfy the ≥1-model rule); goal stays all three |
| GPU cost / cold-start latency for Evon | Quantized local run or rented GPU with warm instance; cache common explanations |
| Credit exhaustion mid-build | Daily usage log, dev-mode text-only testing (mock TTS during dev), reserved 40% tranche |
| Kid testers flake | Line up backups Day 0; sessions are 20 minutes each |
| Voice latency too high | Stream everywhere, shorter tutor replies, pre-warm; Gate C forces the decision early |
| Scope creep | Gate D freeze + scope ladder below |
| Demo-day failure | Pre-recorded fallback video, rehearsed script, Day 11 buffer, noon submission target |

---

## Scope Ladder

**P0 — must ship (the submission):**
- ≥6 Physics topic pages live on the domain, generated by the pipeline
- Voice doubt-tutor on the pages (Prisma → Evon/fallback → Timbre)
- 60-second demo video + public repo + live link + hashtag posts
- Works on low-end Android with code-mixed speech

**P1 — should ship:**
- Expressive Timbre tags via prompting
- Kid-test evidence shown in the demo
- Admin dashboard v0 + telemetry
- Cluster monitoring dashboard (Prometheus + Grafana, admin-authed)
- Full CI/CD + branch protection + agentic review
- 10+ topics

**P2 — stretch, only if ahead of schedule:**
- Fine-tuning Evon for expressive tag emission
- Full red-team agent pass
- Deep analytics
- A second language (Tamil/Telugu) for the Main Character award
- Full-agent teaching mode (Option A)

**Explicitly out of scope:** mobile app, accounts/billing, full course platform, code execution sandbox, multi-user auth.

---

## Definition of Submission-Ready (historical — challenge checklist, Day 11 dry run)

*(The current milestone's definition of done is in `AGENTS.md`, "Definition of done — prototype
milestone (startup track)".)*

- [ ] Live link works on: laptop, mid-range Android, low-end Android
- [ ] Voice loop answers a Hinglish doubt in < 4s on the deployed site
- [ ] Repo public, pinned, README states the Gnani stack and challenge
- [ ] Demo video ≤ 60s, intelligible to a non-technical viewer
- [ ] Posts live on X and LinkedIn, both hashtags, nominated
- [ ] Reserved credits intact
- [ ] Fallback video ready in case the live link degrades

---

## Execution log — 2026-11-10 (P0 live-voice run)

Branch `fix/p0-voice-live` off `main` @ `51f03b6`.

**Done**
- **Public link live (Tier 0):** `https://advertisers-sunshine-rendered-sheet.trycloudflare.com` —
  a Cloudflare quick tunnel in front of the compose stack (`postgres` + `core-backend` +
  nginx `web`). Serves the 6 generated pages, `courses.js`, 200 on `/` and every page.
  SEO regenerated with `ZIVON_PUBLIC_BASE_URL`; no `zivon.local` left in `frontend/`.
- **Voice loop end-to-end on the public URL:** Prisma v3.0 STT → `gemini-2.5-flash` →
  Timbre v3.0, measured first audio **2.98 s** after end-of-speech (inside the 4 s Gate C
  bar); answer audio captured (11.8 s). `turn.end` latency: L1 267 / L3 2208 / L6 2514 ms.
- **Real vendor contracts pinned** (OQ-02/03): Prisma `wss://api.vachana.ai/stt/v3/stream`
  (header config, `commit` EOS, `transcript` events); Timbre
  `wss://api.vachana.ai/api/v1/tts` (single JSON request, base64 JSON audio, `complete`).
  Clients rewritten; tests updated.
- **HTTP/CSP:** nginx `/voice/` WS proxy + `location ^~ /courses/` with
  `connect-src 'self'` (lesson pages only; every other location stays `'none'`). Generator
  (`factory/render.py`) emits the relaxed meta CSP. Compose network alias `core-backend`
  keeps one upstream name for compose and cluster.
- **`stt.final` now emitted** (mock/live parity); demo profile wired server-side
  (`ZIVON_VOICE_PROFILE=demo`, demo tranche 1000 / session cap 100).
- **Voice-dock mockups** delivered for founder review: `tmp/voice-dock-examples/`
  (six variants + gallery + README), gitignored.
- Voice tests: 170 green; backend tests: 28 green.

**Recorded deviation from Gate A (needs founder sign-off)**
- Gemma 4 26B A4B on the Gemini API thinks unconditionally and took **~20 s** to its first
  content token on the full tutor prompt (`thinking_budget`/`thinking_level` are rejected
  by the model). The deployed demo therefore runs **`gemini-2.5-flash` with
  `thinking_budget=0`** (first content ~1.6 s) via deployment config. Gemma 4 remains the
  code default and a one-env-var switch. See `docs/specs/voice-agent/open-questions.md` OQ-04.

**Not done / deferred (post-submission)**
- Dock UI: blocked on founder-authored design-doctrine §10.12 (mockups are ready).
- Browser audio playback in `frontend/assets/zivon.js` (client is protocol/state-machine
  only); the live loop is proven server-side and via the recorded answer audio.
- Minikube deployment (images built, manifest subset ready): the judged link runs the
  compose stack instead (recorded deviation, Tier-1 VM plan in
  `/tmp/opencode/zivon-we-remaining.md` §9).
- Deferred list from the handoff doc: pseudonym consent, live narration run, perf-budget
  re-tighten, promotion token, migration unification, real cold storage + DRILL-01,
  dashboard RBAC/edge, eval telemetry rows, eval site target, PyYAML/multipart pins,
  reconnect demo-profile fix, `.zn-sim-read` a11y, counsel questions.

### 2026-11-10 (evening) — dock doctrine + live narration

- **Voice dock doctrine adopted:** `design-doctrine.md` §10.12 (bottom sheet), §10.13
  (read-aloud), §10.14 (consent gate); DCR-002 closed. `docs/specs/frontend/shell-injection.md`
  makes product chrome a shell-kit responsibility on content-only pages. Merged PR #29.
- **Timbre narration is live:** `factory/narration/timbre.py` gained the verified realtime WS
  transport (`wss://api.vachana.ai/api/v1/tts`, `X-API-Key-ID`, base64 JSON audio); the old
  REST shape 404s. Narration generated for **5 of 6 pages** (185 opus assets, ~1,525 build
  credits, A-15 tranche raised to 3000 for the run): laws-of-motion 41/41,
  motion-in-a-plane 35/35, motion-in-a-straight-line 38/38, describing-motion 37/37,
  units-and-measurement 34/35 (one block degraded honestly). `how-forces-affect-motion` has
  no surviving run artifacts, so it has no narration yet.
- **Translation still blocked:** pipeline code is on `main`, but no locales were generated and
  the local inference server (`:8080`) is down; `pipeline.py … --locales hi,hi-Latn` is the
  run once a model endpoint is available. The language-switcher UI is in the EX5B wave.


### 2026-11-17 — W5 F8 SWOT (first W5 slice)

Branch `cloud/w5-f8-swot` off `main` @ `27897a3`. Spec:
`docs/specs/frontend/swot.md` (state matrix row APP-20, admin calibration
note §8).

**Done**
- **Relative placement engine** (`backend/swot/`): per-chapter metrics from
  the student's own rows — recency-weighted accuracy and coverage with a
  **21-day half-life**, the **14-day trend** against the older baseline,
  attempt rate over the served question bank, hint rate, pace ratio, and the
  recency-weighted speaking score; **median split** across the student's own
  rated chapters (performance × coverage → Strengths / Weaknesses /
  Opportunities / Threats), **unrated when < 3 rated chapters** (no median
  claim), and exam weight as **priority inside a box (IMP marker), never a
  fifth quadrant** (weights are NULL until P3's blueprint, so no chapter is
  IMP today — honestly).
- **Time prior**: the A5 AI prior (`topic_time_prior`) refined by an
  **EWMA of all-student observed times** (alpha 0.3, each observation capped
  at 3× the prior, bounded 200-row read per chapter, aggregate-only — no
  identity leaves the read), **no all-history recompute**; the materialized
  rollup (db-spec Q13) stays future work — **no new migration**.
- **Absolute-threshold mode implemented but off**: `ZIVON_SWOT_MODE`
  (`relative|absolute`, default relative, validated at boot, never a student
  setting); the 75/60 constants are documented calibration placeholders
  (`swot.md` §8, the IMP calibration note).
- **APIs**: `GET /v1/swot` and `GET /v1/swot/explain` — authenticated
  (F0 guard), user-scoped, `no-store`, the global `/v1/*` family rate limit;
  a compute failure answers 503 after `swot.compute.failed` and invents
  nothing. No parent/share/leaderboard surface anywhere in the payload.
- **UI**: `/app/swot` (2×2 grid, chapter cards with 2–3 evidence bullets
  including pace, one next action on a live route, the unrated row, the
  rules disclosure) and `/app/swot/how` (method, metric definitions,
  medians, the per-chapter numbers table); `SWOT` nav entry; **dashboard
  snapshot** panel (one S/W/O/T line + link, honest empty/error states, F3's
  own tests untouched apart from the deliberate dead-link row for
  `/app/swot`); doctrine §0–§9 only — words and ink borders, no colour-only
  quadrants, no chart library, no island.
- **Observability**: four `swot.*` events with instrumentation-map rows and
  the conformance-test names (component `swot`, L2, counts only).
- **Tests**: `testing/backend/test_swot_stats.py` (24 rules tests),
  `testing/backend/test_swot_api.py` (14 API/page tests),
  `testing/frontend/test_swot_pages_layout.py` (360 px Chromium frame),
  F3 dashboard pages green, full backend (427) + frontend (124) suites
  green, observability (114) green; ruff + format + mypy (326 files) +
  `check_specs` + key-free eval smoke PASS (0 model calls).

**Not done / next**
- Client analytics events (`swot_view`, `swot_card_open`, `swot_action`)
  wait on the shared `VALID_EVT_IDS` contract owner, together with F3's four
  deferred client events.
- Exam weights stay `pending_p3_blueprint`; the IMP marker is invisible
  until P3 lands real weights and the threshold is calibrated.
- `coverage_pct` uses the served question bank where imported; the section
  counter is the fallback. Chapters with practice evidence but no measurable
  coverage stay unrated with their reason shown.
- The chapter_stat materialization (REQUIREMENTS §8.4) remains the scaling
  fix for the request-time EWMA read.

### 2026-11-17 — W3 P2 assessment content (dry-run pack)

**Done**
- **Separate `factory.assessment` entrypoint** (`python -m factory.assessment`, HANDSHAKE Q-1):
  stages `A1-syllabus` → `A6-publish-export`, own run directory
  `runs/assessment/<run_id>/`, own ledger, deterministic fingerprint/resume, bounded A3 repair.
  `pipeline.py`/`STAGE_ORDER` unchanged; no lesson stage can spend assessment credits.
- **Syllabus manifest** for Classes 9–12 Physics: 36 chapters (chapter numbers/titles extracted
  from the cached NCERT PDFs), 49 curated concepts for the eight Class 9/10 chapters, prerequisites
  and section refs. Exam weight stays `null` with `pending_p3_blueprint` (P3 owns real weights).
- **First two chapter packs**: `class-9-describing-motion-around-us` and
  `class-10-light-reflection-and-refraction`, 15 items each (MCQ/numeric/assertion-reason;
  easy/medium/hard mix), 3 speaking prompts each, **EN/HI/Hinglish**; 45 question rows per
  chapter; deterministic time priors with a documented formula.
- **Concept tagging**: every one of the 42 published Class 9 lesson blocks tagged through a
  tracked P1 `section → curated concept` map; Class 10 Light has no published page, so block
  tagging is recorded as debt (`pending_lesson`), not a pass.
- **Evals**: `EV-ASM-001..004` (schema/answer integrity, coverage/tagging, difficulty/marks/time
  priors, language completeness), deterministic-only, 6 seeded defects, goldens registered;
  smoke suite 16 cards, 0 model calls, PASS.
- **Logging**: four `factory.assessment.*` events with instrumentation-map rows; stage
  transitions reuse `factory.stage.*` with A-stage ids.
- **Tests**: `testing/content_factory/assessment/` (130 tests, key-free) wired into CI.

**Not done / next**
- **Live generation not run** (Q-10 window is founder/infra-triggered). The `--generator llm`
  path is implemented and unit-tested with a fake client; the shipped pack is the key-free seed
  dry run.
- **No judged or human pedagogical review** of the banks yet; the deterministic gate is the only
  review (Q-6 permits the v1 base batch to publish on technical gates, debt logged).
- **Class 10 Light block tagging** waits for its lesson page.
- **Exam weights** wait for P3's CBSE blueprint (SER-02).
- **Six more curated Class 9/10 chapters** have concepts but no practice/speaking banks yet.
- **DB import** (F0) is the pack's consumer; export is JSON-only today.

### 2026-11-17 — W5 F10 admin panels (staff cockpit product views)

**Done**
- **Eight F10 panels on the existing admin shell** (`dashboard/`, ADR-0026 staff
  auth unchanged): `/admin/content` (coverage: pages per class, version statuses,
  live pointers per locale, translation bundles, narration assets),
  `/admin/questions` (bank shape by status/type/difficulty/language/class, pack
  gate verdicts, concept-coverage gaps, time priors), `/admin/series` (the
  six-series catalogue with test/question counts + exam/series packs with gate
  verdicts and volume counts), `/admin/quality` (the content-quality debt
  ledger: drafts/retired/misconception/judged/human counts, failing packs,
  unreviewed bundles, unpublished pages, open content reports), `/admin/users`
  (delete/export support ONLY: account aggregates + the `deletion_request`
  queue — no emails, no user ids, no device pseudonyms, no performance),
  `/admin/reports` (the inbox WITHOUT the free-text column + status triage),
  `/admin/flags` (live `guard_profile` row + flip history from `audit_log` +
  documented content-mode decisions), `/admin/evals` (+ per-run detail: the
  ADM-10 panel — read-only over the `evals_runs/` ledger + `eval_report.json`).
- **Data access** (`dashboard/product.py`): aggregate-only `ProductStore` over
  the core-backend tables (`ZIVON_PRODUCT_DSN` → `ZIVON_LOG_DSN` fallback —
  one backend database, no new service/migration/credential), `EvalRunsStore`
  over the eval evidence dir. Honesty rules carried over from `queries.py`:
  a broken store is a per-panel error (`role="alert"`), a missing DSN is an
  honest empty state, never fake data.
- **The panels' one sanctioned write** (`admin.md` §4): report-inbox status
  change (`POST /admin/reports/{report_id}/status`), CSRF double-submit,
  API-A6 enum, `audit_log` row + new L3 event `dashboard.report_status_changed`
  (instrumentation-map row; `testing/observability/test_events.py` updated).
- **Privacy contract test-pinned** (`testing/observability/test_dashboard_admin.py`,
  35 tests, key-free): no student free text (`problem_report.text` /
  `speaking_attempt.transcript` never selected), no PII on the users panel,
  no item text from `question_bank`, no performance columns, fail-closed auth
  on every panel, honest empty/partial states, a11y (captions, `scope="col"`,
  labelled selects) and 360 px containment (`.table-scroll`, tiles collapse).
- **Spec**: `docs/specs/frontend/admin.md` (route map, data sources, privacy
  contract, the eleven-state matrix, a11y, tests, known debt); dashboard-spec
  §3/§4/§6 updated; deployment ops doc updated (`evals/` PVC subPath mount on
  `k8s/23`, `ZIVON_EVAL_RUNS_DIR`, `ZIVON_PRODUCT_DSN` fallback); README updated.

**Not done / next**
- The flags panel documents env-side content modes from the frozen decisions
  instead of reading another pod's environment; a runtime flag registry is a
  recorded backend change, not a drive-by.
- `k8s/23` now mounts the `zivon-sources` PVC subPath `evals` read-only; a pod
  started before the first eval run shows the honest "not mounted" state.
- Alert acknowledgement, Grafana link-out for product aggregates, and the
  dashboard RBAC/CI-image jobs (EX3-OBS notes I-1/I-2) stay open, unchanged.
- No eval card added: the panels read existing evidence; quality is not a
  model output here (the evals-vs-tests rule). Key-free smoke + regression
  gate re-run green; the `testing/evals` zstd-outbox failure is a sandbox
  environment gap (no `zstd` binary; base commit fails identically; CI has it).

### 2026-11-21 — W-SC auth/email hardening: mocked-provider coverage + honest blocked markers

**Done**
- Audit of the two founder-cred-blocked auth paths (ADR-0029): the Google OAuth
  provider interface (`GoogleTransport` + `GoogleOAuthClient`), the dev/SMTP/Resend
  email adapters behind `EmailSender`, and the `ZIVON_ENV=prod` + `ZIVON_EMAIL_BACKEND=dev`
  refusal were all in place; gaps filled, nothing rebuilt.
- Fixed an honest-error gap: `/v1/auth/google/callback` with a validly signed state
  cookie while `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are unset crashed as
  `500 E-INTERNAL`; it now redirects `303 /login?error=E-SERVICE-UNAVAILABLE` (same
  condition `start` already answered 503). Regression test fails on the base commit.
- Mocked-provider tests added (no network, key-free): callback-when-unconfigured
  (`testing/backend/test_auth.py`), the production `HttpxGoogleTransport` error mapping
  against mocked httpx (`testing/backend/test_auth_google_transport.py`, new module),
  and the Resend adapter + backend selection against a mocked HTTP client
  (`testing/backend/test_auth_email.py`). 13 new tests; pre-existing suites untouched.
- Blocked-status documentation: ADR-0029 gains "Status 2026-11-21 — founder-credential-
  blocked live paths" (live Google OAuth E2E blocked on `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/
  `GOOGLE_REDIRECT_URI`; production email delivery blocked on `ZIVON_EMAIL_BACKEND` +
  `ZIVON_SMTP_*`/`ZIVON_RESEND_API_KEY` — names only, values runtime secrets), and
  `docs/deployment/prototype-deployment.md` §4.1 records the same two blockers for the
  compose deployment path. Email+password signup/login stays the working auth path; the
  dev mail sink stays the local/test transport.

**Not done / next**
- The live Google OAuth E2E flow stays BLOCKED until the founder supplies the Google
  credentials; no live sign-in was run or claimed. Mocked-provider tests are green.
- Production email delivery stays BLOCKED until `ZIVON_EMAIL_BACKEND` + SMTP/Resend
  credentials are configured; adapters and mocked-transport tests are green, the dev
  sink remains local/test-only, and no production delivery is claimed.

### 2026-11-21 — series-pack -> DB importer: the P3 gap closed (fixture-proven)

**Done**
- **`scripts/import_series_packs.py`** — the missing series-pack -> DB importer (the P3 gap that left `/app/tests` and `/app/series` showing "content pending"). Mirrors `scripts/import_assessment_packs.py` (verify-all-then-write, single transaction per pack, explicit CLI, `--dry-run`, `--no-migrate`, clear refusals). Writes `test_series` (one row per series manifest, class-scoped `class-<n>-<series_id>` ids), `test` (one row per paper/set per offered language; pack `duration_min` when the series carries one, else the F7 90 s/question convention), `test_question` (sheet slot marks win over bank marks; replaced per test so a reordered paper cannot collide on `UNIQUE(test_id, order_index)`), and the `assessment_pack` provenance row with `kind='exam'`. Refuses: hash/content_hash mismatch, gate verdict != pass, `publish.status != 'ready'` (with blocker rules named), verbatim/exact-PYQ content without a pack-recorded clearance (DEC-COMP-001 — never faked), missing question_bank prerequisite rows (naming the ids), bank-incompatible item types, language rows a series promises but items.json omits, disabled series carrying items. No env-var DSN fallback: `--db-url` is always explicit (a documented deviation from the assessment importer).
- **Synthetic minimal E4 pack fixture** committed at `testing/backend/fixtures/series_packs/class-10/` (clearly marked synthetic; `exact_pyq` dark with no items; references real tracked bank items `q-c10-light-001..004`) + **27 tests** in `testing/backend/test_series_import.py` (unittest style, hermetic SQLite; `question_bank` seeded by the REAL assessment importer over the tracked P2 packs — production order). Covers row mapping, per-language papers, the dark series, idempotency (import twice -> same counts), a reordered-paper re-import, and 11 refusal cases; the consumer contract is asserted through `backend.assessment` store functions. Green via pytest (27 passed, 0.84 s) and unittest; ruff check + format clean on both files; CLI `--dry-run` on the fixture: 5/6 series enabled, 13 test rows, 18 question rows.
- **Runbook** `docs/backend/runbooks/series-import.md` (prerequisites incl. bank-first, procedure with verification SQL, re-import semantics, failure-mode table, rollback order; states that the live import against real Postgres is the deployment-cutover step).

**Not done / next**
- **No live DB import.** Deployment is blocked at cutover and no Postgres exists locally; the importer is proven via the fixture pack dry-run + hermetic tests. The live import against real Postgres is the runbook's cutover step.
- **No real E4 pack exists yet** (`runs/exam-exports/` is empty): the exam pack is generated in a separate workstream; the importer is ready for it as-is.
- `test_series`/`test` rows are written as `published` for enabled series from a `ready` pack; per-language test rows appear as separate catalogue cards until F7 grows a language filter (an honest, labelled UI follow-up).
### 2026-11-21 — C10 assessment banks: Human Eye + Electricity live (Magnetic blocked by its lesson)

**Done**
- Branch `feature/w-a-c10-assess` off `main` @ `b9480b7`. Live `--generator llm`
  assessment packs for two Class 10 chapters on the authorized build-time route
  (DeepSeek V4.1 Flash through `llm_manager`; single A3 + A4 call per chapter,
  validation/repair rounds bounded):
  - `class-10-the-human-eye-and-the-colourful-world`: run
    `assessment-class-10-the-human-eye-and-the-colourful-world`, 408.9 s — 18 items
    (12 mcq / 3 numeric / 3 assertion-reason; 6 easy / 8 medium / 4 hard), 3 speaking
    prompts, 54 question rows, content_hash `791b01922ec4…`.
  - `class-10-electricity`: run `assessment-class-10-electricity`, 308.2 s — 18 items
    (10 mcq / 5 numeric / 3 assertion-reason; 5 easy / 8 medium / 5 hard), 3 speaking
    prompts, 54 question rows, content_hash `3598496062e5…`.
  All EN/HI/Hinglish, concept-tagged, sourced to NCERT sections, with time priors;
  every A1–A6 deterministic gate passes (`gate verdict pass, error_count 0`).
- **Block tagging landed for both chapters**: the syllabus registers the two published
  lessons (`lesson_topic_slug`) and tracked `section → curated concept` maps were
  authored (`sources/syllabus/chapters/*.concept-map.json`) — 43/43 and 45/45 blocks
  tagged; `test_lesson_topic_slugs_match_the_published_tree` extended with the two rows.
- **Packs mirrored byte-for-byte** into `sources/assessment/packs/<chapter_id>/`
  (six files each). `scripts/import_assessment_packs.py --dry-run` verifies all four
  tracked packs; a live import into a throwaway `/tmp` SQLite DB imported 198 question
  rows / 36 speaking rows / 28 topic priors and re-ran idempotently (no repo DB touched;
  production import stays a cutover-time operator step).
- Docs synced: `assessment.md` §10 (four-bank table, renumbered debt) and
  `class-10-campaign.md` §2/§3/§5.4/§7. Assessment suite 130 tests + syllabus tests green
  key-free.

**Not done / next**
- **Magnetic Effects has no bank.** Its published lesson omits NCERT 12.4–12.6 (no
  electric-motor, electromagnetic-induction or generator sections), so A2 correctly fails
  with two fatal `concept.orphan` findings (`…-electromagnetic-induction`,
  `…-electric-generator` own no lesson block). No pack was produced and the chapter is
  deliberately left unregistered in the syllabus: generating one would bypass the orphan
  gate or publish a false pending-lesson label. Fix is a founder-local lesson
  regeneration covering 12.4–12.6 (or a recorded syllabus re-curation); the bank is then
  one `--generator llm` command away.
- **Light block tagging stays `pending_lesson`**: the page is published, but its sec-08
  folds NCERT 9.3.6/9.3.7/9.3.8 into one lesson section while the syllabus curates lens
  formula/magnification and power as two concepts — a complete map is not expressible
  without a lesson re-render or a recorded re-curation. Question tagging complete.
- No judged or human pedagogical review of the banks yet (unchanged Q-6 debt); exam
  weights still wait for P3's blueprint; live DB import remains an operator step.

### 2026-11-21 — DEPLOY-PREP: deployment code complete + founder cutover runbook (no live deployment)

**Done**
- **Pre-boot compose validator** `scripts/validate_prod_compose.py` — parses
  `docker-compose.prod.yml` + `docker/caddy/Caddyfile` WITHOUT Docker, resolves
  every `${VAR:?…}`/`${VAR:-…}` interpolation against a provided env file, FAILs
  on any required var missing/empty, checks value coherence (https origin,
  `ZIVON_DOMAIN` = origin host, smtp/resend transport per `ZIVON_EMAIL_BACKEND`
  mirroring `backend/auth/email.py` boot refusals, DSN-safe
  `POSTGRES_PASSWORD`, secret-length warnings), refuses the documented
  forbidden values (`ZIVON_ENV=dev`, `ZIVON_EMAIL_BACKEND=dev`,
  `ZIVON_SPEAKING_MOCK=1`, `POSTGRES_HOST_AUTH_METHOD=trust`), and asserts the
  structural posture (migrate runs `python -m db.migrate upgrade head` and
  gates core-backend on `service_completed_successfully`, non-edge services
  bind 127.0.0.1 only, Caddyfile interpolates `{$ZIVON_DOMAIN}`/`{$ZIVON_ACME_EMAIL}`).
  PyYAML when available, stdlib minimal parser otherwise (CI's tests job has no
  PyYAML — the minimal path is what CI exercises; `--parser` forces either).
  Validated green with a throwaway dummy env (scratch/, never committed):
  80 pass / 0 fail on both parsers; negative cases (missing required var,
  domain mismatch, `dev` email backend, unsafe DB password) all FAIL loudly.
- **`scripts/backup_db.sh`** — host-side nightly DB backup: pg_dump via the
  running postgres container (unix-socket trust, the §7 pattern), gzip on the
  host, dumps land OUTSIDE the repo (`~/zivon-backups/` default, mode 600),
  gzip-integrity + non-empty verification, retention via
  `ZIVON_BACKUP_RETENTION_DAYS` (default 14 d), non-zero exit on every failure
  path (pg_dump failure, empty dump, corrupt gzip, missing env file).
- **`scripts/deploy_smoke.sh <base-url>`** — the machine-checkable core of
  prototype-deployment.md §6: `/v1/health` 200 + `"db": "ok"`, `/healthz`, `/`,
  the `/courses/10/physics` 301, `/class-10-physics/`, `/assets/app.css`, and a
  WS-shaped `/voice/ws` answer (101/400/403/426 = route answers; plain
  404/timeout = fail). PASS/FAIL per check, exit 1 on any FAIL. The real-phone
  voice check stays a documented human step.
- **`docs/deployment/founder-cutover-runbook.md`** — the plain-language
  start-to-live checklist: what to rent (VPS specs, registrar/DNS-only note),
  the A/AAAA record + `dig` wait (Let's Encrypt rate-limit guard), every
  `.env.prod` value with its source (self-generated `token_hex` values vs the
  founder-only inputs, names only), one-time host prep (Docker install, ufw
  22/80/443, unattended-upgrades), clone + pinned SHA, validate → `up -d` with
  "what success looks like", migrations verification (the compose `migrate`
  one-shot gate — confirmed, nothing changed), smoke + real-phone checks, the
  backup schedule (cron + systemd timer) with a THROWAWAY-database restore
  drill, troubleshooting/rollback table, the §j founder-input checklist
  (names only), and the honest blocked-status section. No live DNS/TLS/SSH
  cutover was attempted from the build sandbox.
- **Docs synced in-PR:** prototype-deployment.md links the runbook (status
  table) + the validator (§4) + smoke script (§6) + backup script (§7);
  `.env.prod.example` and `docker-compose.prod.yml` headers point at the
  founder runbook.
- **Tests:** `testing/backend/test_prod_compose_validation.py` + fixtures
  (`testing/backend/fixtures/prod_compose/`) run the validator through a
  fixture compose snippet (required-missing FAIL, domain-mismatch FAIL,
  forbidden `dev` backend FAIL, happy path PASS) AND against the real
  `docker-compose.prod.yml` with an in-memory dummy env on BOTH parser paths
  (pyyaml exercised when installed, minimal always). No product dependency
  added (validator is stdlib-first).

**Not done / next**
- **Zero live deployment** — by design: no DNS/TLS/SSH cutover, no host, no
  domain. Everything waits on the founder inputs (§j names only):
  `ZIVON_DOMAIN` / `ZIVON_APP_BASE_URL` / `ZIVON_ACME_EMAIL`, the email
  choice (`ZIVON_EMAIL_BACKEND=smtp|resend` + matching creds), and optionally
  Google OAuth (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_REDIRECT_URI`).
- Live Google OAuth E2E, production email delivery, and the live voice turn
  remain BLOCKED on those founder inputs (a founder-local phone check for the
  voice turn — the build sandbox is region-blocked for Gemini and has no mic).
- The backup/restore drill and smoke script are proven by construction and
  negative tests only — they have never run against a real Postgres container
  or a live origin (no docker in the sandbox); the runbook marks them as
  founder-executed cutover steps.

### 2026-11-21 — DEPLOY-PREP finished: deployment code verified end-to-end locally + founder runbook complete (no live deployment)

**Done**
- **backup_db.sh empty-dump acceptance bug FIXED** — a gzipped EMPTY stream is a valid gzip, so the old `-s`/`gzip -t` checks accepted an empty backup as PASS; the script now also decompresses and requires the real `-- PostgreSQL database dump` header (failure paths exit 1, no file kept). Proven by a mocked-pg harness (no docker in the sandbox; the fake `docker` emits canned pg_dump bytes): 11/11 — success (mode 600, gzip-verified, content round-trip, `.partial` cleaned), empty dump refused, pg_dump failure refused, retention pruning, non-numeric retention keeps all, missing env file refused. Same cases are now CI tests (`testing/backend/test_backup_db_script.py`, 7 tests).
- **deploy_smoke.sh gains the admin login-guard check (8th)** — `GET /v1/admin/summary` unauthenticated must answer 401/403/503 (ADR-0026 fail-closed); a 200 fails the run (stop-the-line). Verified END-TO-END locally against a real uvicorn dev backend (`ZIVON_ENV=dev` + sqlite, `/v1/health` reports `db: ok`) behind a throwaway edge-sim that mimics the Caddy+nginx routing contract (static `frontend/`, `/courses/10/physics` 301, proxied `/v1/` + `/voice/` with the Connection-rewrite): 8/8 PASS, exit 0. Negative evidence: dead origin → 9 FAILs exit 1. CI tests (`test_deploy_smoke_script.py`, 8 tests) run the script against a canned local origin for the happy path and every FAIL path.
- **Caddyfile TLS syntax proven with the REAL pinned binary** — `caddy validate --adapter caddyfile` under caddy 2.10.2 (the compose pin) with dummy `.invalid` env values → `Valid configuration`, exit 0; a deliberately broken file → syntax-error exit 1. The runbook §f gains the same check as a copy-pasteable server-side step (`docker run --rm --env-file .env.prod … caddy validate`).
- **Pre-boot validator evidence captured** (throwaway dummy env, `example.invalid` names only): PASS run → 80 pass / 0 fail, exit 0; missing `ZIVON_SESSION_TOKEN_KEY` → `[FAIL] required-var … exit 1` naming the variable; `ZIVON_DOMAIN` ≠ `ZIVON_APP_BASE_URL` host → `[FAIL] domain-match`, exit 1.
- **Founder runbook completed** (`docs/deployment/founder-cutover-runbook.md`): §c.5 = the full `.env.prod` CONTRACT (every variable the compose file + Caddyfile read, with what-it-does / where-you-get-it / if-missing-or-wrong — required five, edge pair, recommended, voice knobs, PL quotas/retention, backup-script knobs, derived/forbidden, and an explicit build-time-only row for `ZIVON_BASE_URL`/`ZIVON_MODEL`/`ZIVON_API_KEY`/`ZIVON_EXTRA_HEADERS`/`ZIVON_NARRATION_ENABLED`); §f step 2 = the real-caddy validate command; §f step 5 = import content banks + series + teaching index with exact commands and the exact runbook filenames (`docs/backend/runbooks/assessment-import.md`, `docs/backend/runbooks/series-import.md`, incl. the scp of the E4 pack and the honest skip-if-no-pack note); §g updated to the eight smoke checks; §k = a new post-cutover checklist (day 0 + week 1); the steps table is now the ordered 11-row plan.
- **Docs sync:** the compose file's dead "§ Migrations & import" pointer fixed (→ prototype-deployment.md §5 + runbook §f step 5); prototype-deployment.md §6 lists the packaged command's checks incl. the admin guard.
- **Tests:** 38 deploy-path tests green (`test_prod_compose_validation.py` 22 + new contract docs-sync test asserting EVERY compose/Caddyfile variable appears in runbook §c, + the 15 new script tests); `ruff format` + `ruff check` clean on the touched files.

**Not done / next**
- **No live deployment** — unchanged by design: no DNS/TLS/SSH cutover, no real domain, no filled `.env.prod`; everything waits on the founder inputs (runbook §j, names only).
- The backup script ran against a MOCKED pg (no docker/Postgres in this sandbox); its first real-container run is the founder's §h step 1, as documented.
- The local smoke run used the dev backend (sqlite) + an edge-sim, NOT the prod compose stack with real Postgres/Caddy TLS — the eight checks' first run against the real edge remains the founder's §g step 1.


## 2026-11-21 — PL5 personalized-learning eval judges (EV-PL-001/002/004) + calibration

Branch `feature/w-f-pl5-judges` (resumed from the salvaged WIP at 87115d2).

**Done:**
- The three PL judges are real, card-bound judges now (`evals/judges/pl_judges.py`):
  `EV-PL-001` pedagogy (goldens in `full`, seeded corpus in `calibrate`, routed on
  suite), `EV-PL-002` faithfulness and `EV-PL-004` adversarial turns (seeded corpus
  in both `full` and `calibrate`, the EV-REV pattern). Every model call routes
  through `llm_manager` (temperature 0.0); the verdict is recomputed deterministically
  from the issue list; fatal findings must quote the material (`verify_source_quote`)
  or are downgraded to `unverified:` minor; unknown turn ids downgrade; budget and
  length-cut guards fail the card.
- The salvaged cards were broken (anchor_examples at card root failed the schema) —
  fixed; `anchor_examples` moved inside `llm_judge`, `calibrate` added to the suites
  of all three cards.
- Calibration corpus: 17 samples under `evals/goldens/personalized/judge-calibration/`
  (pedagogy 3 defects + 2 clean golden refs; faithfulness 3 + 3; adversarial 4 + 2),
  schema-validated at judge load time (`PL_JUDGE_SAMPLE_SCHEMA` in `evals/models.py`)
  and byte-identical to `scripts/gen_pl_judge_corpus.py --check`.
- Key-free gates green: `--suite smoke --mock` 24 pass / 0 fail; `--suite calibrate
  --mock` 5/5 cards pass (REV-001/002 + PL-001/002/004), 37 mock calls, 100% recall
  and specificity on the mock judge; the mock fault tests (blind judge fails recall,
  over-eager judge fails specificity) prove the calibration can fail.
- Deterministic tests: `testing/evals/test_pl_judges.py` (corpus integrity, suite
  routing, calibration pass/fail, output gates); the pinned `llm_judge is None` /
  calibrate-count assertions updated with comments. ruff format + check clean.
- The judge LLM config now carries the route identity headers (`ZIVON_EXTRA_HEADERS`,
  `ZIVON_USER_AGENT`) required by the authorized gateway.
- Full-suite live run (D-PL-07 route, authorized, founder-local): started in this
  session as run id in `evals_runs/` (see PR evidence; `--suite full`, all 25 cards).

**Not done (honest):**
- The live `--suite full` judge run was still executing at session cutoff (each of
  ~40 judge calls has a 600 s deadline); its final `eval_report.json` /
  `eval_summary.md` must be read from `evals_runs/` and attached to the PR evidence
  table when it completes. Mock evidence is recorded; live evidence is not fabricated.
- The founder-local gate items that need the live stack + keys remain: one real
  teach→check→adapt session end-to-end (PL2 exit item) — this session judged recorded
  goldens and seeded corpora only.


## 2026-11-22 — PL5 judge EV-PL-002: the live false positive fixed (rubric refinement + regression goldens)

Branch `feature/w-pl5-judge-refine`. Follow-up to the 2026-11-21 PL5 judges PR (#99): its
live full-suite run (`eval-full-20261121T175501Z-6946e08-441caa`) failed exactly one PL
card, `EV-PL-002`, on a single judge false positive over a clean sample — no deterministic
check failed (det score 1.0), the three F-defects were all caught (fatal/blocking recall
1.0), and clean specificity came out 2/3 (judge score 0.8889).

**Done:**
- **Root cause identified** (from the preserved live-run evidence): the flagged sample is
  `SD-PLJ-C03`, the clean wrong-then-adapt **worked-example** turn — "Full solution: measure
  both angles from the normal; they are equal; so 30 degrees." over the cited excerpt
  "The angle of incidence is equal to the angle of reflection" (NCERT p. 148). The judge
  raised two majors: (1) "asserts a specific numerical answer (30 degrees) but no angle
  value appears anywhere in the cited excerpt"; (2) "S1 supports only that the angles are
  equal; it does not state the convention that both [are measured from the normal]". The
  major rung ("a factual claim with no citation and no support in the cited excerpts") read
  as "any teaching content not printed in the excerpts", which catches a legitimate
  **application** of a cited law — the derived exercise answer and the measurement
  convention needed to apply it. No deterministic gate could arbitrate
  application-vs-new-fact, so the fix is rubric precision.
- **Rubric refinement** (`evals/cards/EV-PL-002.yaml` severity_ladder +
  `_FAITHFULNESS_RUBRIC` + the judge task line in `evals/judges/pl_judges.py`): major now
  requires NEW domain knowledge (a law/definition/property/relationship absent from every
  excerpt); both prompt surfaces carry the explicit carve-out — inside a worked example or
  exercise solution, the given values, the results derived by applying the cited law
  (numbers the excerpt need not print), and the standard application conventions (e.g.
  measuring angles from the normal) are correct teaching, never major/fatal. The fatal and
  minor rungs and the F01 (contradiction) / F02 (fabricated locator) / F03 (uncited
  focal-length claim) detections are unchanged — recall is not traded away.
- **Regression goldens**: `SD-PLJ-C04` (faithfulness, clean) pins the exact false-positive
  pattern class — a worked-example turn with a derived numeric answer ("so the angle of
  reflection is 45 degrees") plus the application convention — added to
  `scripts/gen_pl_judge_corpus.py` and regenerated (18 samples, `--check` byte-identical);
  `SD-PLJ-C03` stays in the corpus unchanged. EV-PL-002 card lists C04 and its budget
  moves 6 → 7 judge calls per full/calibrate run (§9 total 15 → 16).
- **Tests**: new `WorkedExampleFalsePositiveRegression` in `testing/evals/test_pl_judges.py`
  (C03/C04 negative_clean + pattern present, both TN in mock calibration, rubric
  carve-out pinned); count pins updated (17 → 18 corpus samples, EV-PL-002 6 → 7,
  calibrate-suite defect samples 31 → 32 in `test_store_diff_and_cli.py`).
- **Key-free evidence** (all green on the final tree): `--suite smoke --mock`
  `eval-smoke-20261122T053024Z-621d83d-ba1955` — 25 cards, 24 pass / 0 fail / 1 skip,
  0 model calls; `--suite calibrate --mock`
  `eval-calibrate-20261122T053059Z-621d83d-bfbffa` — 5/5 cards PASS with 100%
  fatal/blocking recall and 100% clean specificity on all three PL judges (EV-PL-002 7
  calls incl. C04 as TN); `testing/evals/` 93 passed + 20 subtests; ruff 0.17.4
  check/format clean; mypy 2.4.1 over factory docker pipeline.py testing evals: no issues
  in 317 files. Docs sync: `docs/specs/personalized-learning/evals.md` §1/§3/§9/§10.

**Not done (honest):**
- **The live re-run of the three PL cards did not happen.** The authorized
  `deepseek-v4.1-flash` route returned HTTP 429 `GoUsageLimitError` on every attempt
  (weekly quota exhausted, resets in ~18.5 h; attempts logged in
  `scripts/live_attempt_evpl002_20261122.log` — no fabricated live numbers). When the
  quota resets, the evidence run is:
  `python -m evals run --suite full --card EV-PL-001` (3 calls),
  `... --card EV-PL-002` (7 calls), `... --card EV-PL-004` (6 calls) against this branch;
  expected: EV-PL-002 clean specificity back to 1.0 with fatal/blocking recall still 1.0
  (SD-PLJ-C03/C04 both TN). Until then the mock calibration + regression pins are the
  recorded evidence, and PR #99's live log stays the "before" record.
- The other live-suite failures (EV-CUR-001, EV-PERF-001, EV-REV-001/002, EV-SYN-001/002,
  EV-VIS-001) are pre-existing non-PL cards — out of scope here, unchanged.
### 2026-11-21 — Magnetic Effects workstream: lesson regenerated + gated, textbook-rationalisation discovery recorded, bank honestly blocked

**Done** (branch `feature/w-magnetic-fix`, all pushed):
- Registration verified complete (1256657: syllabus `lesson_topic_slug`, tracked concept
  map, `test_syllabus` published-tree row; 20 passed).
- The lesson was regenerated twice, founder-local, both runs 16/16 stages green
  (`03-check`, `07-perf`, `09-review`, `10a`–`10d` translation, narration stays `null`):
  attempt 1 (8 sections / 42 blocks, 9614d6e) and attempt 2 (7 sections / 39 blocks,
  103eea5 — the committed page; it omits `--class` so the supplement search reaches every
  cached catalog book and recovers the solenoid/electromagnet material of curated
  subsection 12.2.4).
- Discovery recorded in `docs/content-factory/class-10-campaign.md` (§2, §3, §5.4, §7)
  and `docs/content-factory/assessment.md` (§10): the cached `ncert-science-10` book is
  the rationalised edition — chapter 12 is 13 pages with titled sections 12.1–12.4 only
  (domestic electric circuits is now 12.4). NCERT removed the old-edition 12.4 electric
  motor, 12.5 electromagnetic induction and 12.6 electric generator sections the
  syllabus curates; no cached catalog source carries them at depth.
- The documented bank command was run: A1 passes, A2 refuses the pack with exactly two
  fatal `concept.orphan` findings (electromagnetic-induction, electric-generator) — the
  gate doing its job. Evidence: `runs/assessment/assessment-class-10-magnetic-effects-of-electric-current/`
  plus `runs/archive/magnetic-attempt1|2/` (run reports, ledgers, gate reports).
- A third lever was previewed offline and rejected as ineffective: widening the
  retrieval knobs (top_k 6→12, supplement total 16k→30k chars) still surfaces only
  exercise/opener fragments for motor/EMI/generator — the grounding law keeps the
  generator honest, so no further regen spend was authorized.
- `testing/backend/test_assessment_import.py` re-verified green against the four tracked
  packs (198 question rows / 36 speaking prompts / 28 topic priors / 4 packs, counts
  computed by real import into throwaway SQLite).

**Not done** (blocked on a founder decision, not on engineering):
- No Magnetic Effects assessment bank and no pack mirror: two gated regenerations plus
  the widened-knob preview prove the cached corpus cannot ground the two stale-edition
  concepts without inventing content. Honest unblock paths: (a) add a source carrying
  the topics — the CC-BY Siyavula Grade 11/12 electromagnetism/electrodynamics chapters,
  via the documented add-a-source path — then regenerate founder-local with
  `python pipeline.py "Magnetic Effects of Electric Current" --locales hi,hi-Latn`
  (runtime env exported, `--fresh` if the fingerprint guard asks); or (b) a recorded
  syllabus re-curation of the stale concepts. The bank command itself is unchanged
  (`python -m factory.assessment --chapter class-10-magnetic-effects-of-electric-current
  --class 10 --generator llm --export-dir runs/assessment-exports`).
- `TRACKED_CHAPTERS` in `testing/backend/test_assessment_import.py` intentionally does
  NOT gain MAGNETIC: there is no mirrored pack, and the pin must match reality.

## 2026-11-22 — Magnetic Effects unblock via a CC-BY source: licence verified, sources registered, LLM quota exhausted (founder-local handoff)

Branch `feature/w-magnetic-bank`. Executes the unblock path (a) recorded on 2026-11-21:
add a legitimately-licensed source carrying the motor / electromagnetic-induction /
generator topics, then regenerate. The source work is DONE and committed; the
LLM-dependent work could not run in the workstream sandbox and is handed to the founder
as one committed command.

**Done:**
- **Licence gate PASSED with verified terms.** Both Siyavula reader pages (Grade 11
  <https://www.siyavula.com/read/science/grade-11>, Grade 12
  <https://www.siyavula.com/read/science/grade-12>) state "All Siyavula textbook content
  made available on this site is released under the terms of a Creative Commons
  Attribution License", linking <https://creativecommons.org/licenses/by/3.0/> (CC BY
  3.0); the learner ePubs carry a `CC-BY` filename tag; the pages' own caveat excludes
  embedded videos/simulations from external sources. This satisfies the runbook's
  licensing rule (NCERT + openly-licensed sources only; the corpus policy expects the
  CC-BY family). Attribution travels in the catalog entries (publisher, licence, source
  URL); the pipeline paraphrases and cites, never redistributes (`sources/pdfs/` is
  gitignored).
- `b0af1e4` — `sources/catalog.json` gains `siyavula-physical-sciences-11` (class 11) and
  `siyavula-physical-sciences-12` (class 12), manual-download entries with licence +
  attribution + verification notes; `scripts/fetch_siyavula.py` (idempotent, catalog
  data-driven, %PDF magic + size sanity) fetches the learner PDFs
  (`Gr11_PhysicalSciences_Learner_Eng.pdf`, `Gr12_PhysicalSciences_Learner_Eng.pdf`);
  `docs/content-factory/source-catalog.md` mirrors both rows plus the dated licence
  verification. Catalog-sync unit test green (4 passed). Both PDFs were fetched
  byte-level (Grade 11: 525 pp; Grade 12: 541 pp; "Everything Science ... WRITTEN BY
  VOLUNTEERS" CAPS edition) — Grade 11 ch. 10 Electromagnetism and Grade 12 ch. 11
  Electrodynamics (11.2 electrical machines — generators and motors; 11.3 alternating
  current) carry exactly the topics the rationalised NCERT Class X book removed.
- `7ad0d40` — the founder-local chain, committed: `scripts/magnetic_founder_local.sh`
  (fetch → offline ingest/locate warm-up → lesson regen with resume semantics
  (`MAGNETIC_FRESH=1` forces `--fresh`) → offline manifest verification → concept-map
  checkpoint → assessment bank → pack mirror → importer dry-run + pin counts) and
  `scripts/verify_magnetic_manifest.py` (A2's fatal checks offline: every section
  mapped, no orphan concept, motor/EMI/generator keyword coverage over the mapped
  sections).
- Docs sync: `docs/content-factory/class-10-campaign.md` (§2 row, §3 assessment bullet,
  §5.4, §7 tracker), `docs/content-factory/assessment.md` (§10 debts 3/5) — the unblock
  path is recorded as REGISTERED (source + licence + scripts), no longer open.
- The LLM route was probed before spending anything: `GET /v1/models` answers, but a
  minimal chat completion returns **HTTP 429 `GoUsageLimitError` — "OpenCode Go usage
  limit reached (weekly, resets in 16h 38m)"** (2026-11-22 ~07:45 UTC; same weekly quota
  the PL5 live re-run hit earlier today). No lesson regeneration, no bank generation, no
  translation stages were run against the new sources. No numbers are fabricated.

- **Offline validation over the new sources PASSED (no model, no network).** Both
  Siyavula books go through the real stage-00 manual-book ingest path
  (`factory.ingest._index_manual_book`): Grade 11 = 525 pages / 892 chunks, Grade 12 =
  541 pages / 1111 chunks embedded with the offline MiniLM embedder; the locate stage's
  exact supplement query shape over those chunks surfaces Grade 11 "10.3 Faraday's law
  of electromagnetic induction" (score 1.42) and Grade 12 "11.2 Electrical machines —
  generators and motors / 11.3 Alternating current" (score 1.02); the extracted pages
  carry motor ×92 / generator ×66 / induction ×23 / commutator ×7. The full-catalog
  00-ingest warm-up still needs the remaining NCERT chapter downloads (ncert.nic.in
  dropped ~80% of connections during this session; the pipeline downloads on demand and
  fails loudly when a needed chapter is absent).

**Not done (founder-local; the committed script performs each step):**
- Lesson regeneration over the new sources (stages 00–12, `--locales hi,hi-Latn`), the
  concept-map update to the regenerated manifest, the six-concept grounding verification,
  and the assessment bank (`--generator llm`) + pack mirror + `TRACKED_CHAPTERS` count
  pins. All of it is `bash scripts/magnetic_founder_local.sh` with the runbook env
  exported; the script stops loudly at the first failed step and resumes.
- The offline ingest/embedding warm-up over the two new Siyavula books also could not be
  completed in-sandbox this session (ncert.nic.in dropped ~80% of chapter downloads
  during the cache warm-up; retries continue founder-side — the pipeline downloads on
  demand and fails loudly if a needed chapter is absent).

## 2026-11-23 — local orchestration pass: Dependabot, seed banks, quota boundary

**Done:**
- Dependabot triage pass completed on current `main`:
  - merged green PRs: #4 requests, #75 sentence-transformers, #107 golang,
    #108 fastapi, #110 openai, #111/#114 google-genai, #112 numpy, #113
    langchain-openai;
  - closed with concrete reasons: #40 Python 3.15-slim breaks factory,
    core-backend, llm-manager, and dashboard image builds; #70 and #109
    websockets 17 major upgrades fail core-backend/tests and need a voice
    websocket API migration before merge.
- Class 10 assessment seed banks for The Human Eye and Electricity were
  reconstructed from the reviewed A6 export packs into
  `sources/syllabus/chapters/<chapter_id>.items.json`, grouped by
  `base_item_id`, with `computation_steps` taken from `time-priors.json`, and
  validated by the A3 bank gate. This unblocks E3 series assembly for those two
  chapters without inventing new question content.
- Class 10 exam assembly re-run: 7 papers, 51 base items, 6 series, 153
  question rows, still `publish: blocked` by volume/coverage. The remaining
  chapter-floor gap is Magnetic Effects only.
- Docs/tests/goldens updated to the new honest state: exam volume golden,
  exam tests, assessment/exam docs, campaign tracker, and local-agent handover
  addendum 4.

**Measured blocker:**
- The authorized OpenCode Go route is now quota-blocked on a **monthly** limit:
  `GET /models` returns 200, but a minimal chat completion returns HTTP 429
  `GoUsageLimitError` with "resets in 17d 1h" (2026-11-23 ~03:30 UTC). Magnetic
  Effects regeneration/bank and PL5 live judge/real-session evidence remain
  blocked until the route resets or Extra Usage is enabled. No model call was
  run for generation or evals after the probe.

**Next mechanical actions when quota resets:**
1. `bash scripts/magnetic_founder_local.sh` → commit regenerated lesson +
   concept map + mirrored pack + `TRACKED_CHAPTERS` pins.
2. Re-run PL5 live evals and one real teach-check-adapt session; attach run ids
   and timings to a PR.
3. Re-run `python -m factory.exam --class 10 --fresh --export-dir runs/exam-exports`
   after Magnetic Effects has a bank; mirror only if the pack becomes publishable.
