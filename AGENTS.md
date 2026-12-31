# AGENTS.md — Instructions for Coding Agents

## Customer-readiness todo — ready-to-prototype lock-in list (2026-11-23)

Read `docs/deployment/customer-readiness-todo.md` now. Before declaring the prototype
customer-ready, lock down every item that still has work left: either move it to “ready”
with the verification that proves it, or record the exact blocker and the command/check
that will prove it when unblocked. Do not claim customer-ready while the todo still has
left work without a recorded ready-when/blocker.

You are implementing **Zivon**, a voice-first AI tutor for Indian learners.

**Subject scope (confirmed): academic Physics, Class 9–12.** Not Python, not general chat.
*(Prototype build scope — founder decision 2026-11-19: **Class 10 only**, see Status
2026-11-19 below; the older multi-class prototype scope is superseded.)*

**Execution plan: `TIMELINE.md` (repo root) — the centralized task list, infra TODO included. No separate TODO files anywhere; pending work gets merged into `TIMELINE.md`.** The milestone and wave order are in the status block below.

## Status 2026-11-19 — startup track

**Founder scope decision (2026-11-19): the working prototype covers one class only —
Class 10** — the four NCERT Physics chapters (Light – Reflection and Refraction, The
Human Eye and the Colourful World, Electricity, Magnetic Effects of Electric Current) —
**not all four classes.** The multi-class prototype scope in the 2026-11-15 block below
(the "Class 9/10 content complete" milestone wording) is **superseded** for the
prototype and stays as written for the record; the product's long-term subject scope
(Class 9–12) is unchanged. Campaign execution record:
[`docs/content-factory/class-10-campaign.md`](docs/content-factory/class-10-campaign.md) —
read it before any content-factory work on the prototype: the four chapter ids, the
current state (**Light generated founder-local, three pending**), the **local-only
generation rule** (campaign runs on the founder's machine through `llm_manager`, never
as cluster `k8s/20` Jobs; still manual-only, never scheduled), and the per-chapter
translation / narration / assessment / series / publish gates with their exact
environment-variable names.

**Wave status (2026-11-19):** W5 — **F8 SWOT merged** (PR #76) and **F10 admin panels
merged** (PR #78); **F11 end-to-end integration + E2E evals pending.** W5.5 — **PL1
merged** (PR #77, 2026-11-17), **PL2 merged** (PR #79, 2026-11-18; the replay-contract
fix landed as PR #87, 2026-11-20), **PL3 (generated
artifacts) merged** (PR #80, 2026-11-19) and **PL4 (frontend) landed 2026-11-19** (the
`/app/personalized` hub + session screens, the settings instructions section, the
artifact viewer integration, the `Learn` nav entry; contract:
`docs/specs/frontend/personalized.md`); **PL5 (evals/security/QA) merged** (PR #86,
2026-11-20) — `EV-PL-001…005` authored and green key-free (18 deterministic
`DET-PL04/05` security checkers, instruction/quota goldens, the security matrix
tests, and the key-free `scripts/pl-smoke.sh` merge gate; the full-suite judge run
stays founder-local per `docs/specs/personalized-learning/evals.md` §10). The
**resume slice landed (2026-11-20):** the real resume path (`API-PL-16`
`POST /v1/personalized/sessions/{id}/resume`, completed → active with
stage/state/messages/checks/turn_count preserved), the hub/session Resume
action, the cap-exhausted start-new state (`409 E-PL-TURN-CAP` — the 60-turn
cap is never bypassed by resuming), and the `personalized.session.resumed`
event. Durable deployment pending.

## Status 2026-11-15 — startup track

Zivon is on a **post-challenge startup track** (founder decision Q-0, 2026-11-15). It is no
longer being built to a challenge deadline: the **10 Nov 2026 deadline and the Gate A–D ladder
are historical** — preserved in `TIMELINE.md`, `docs/logs/`, and the dated posts, not current
acceptance criteria.

- **W5.5 PL2 landed (2026-11-18):** the personalized teaching agent — the deterministic state machine (`backend/personalized/state.py`), the two-call streaming turn (`agent.py` + `turn_router.py`), bank-first checks scored server-side, the RAG index + retrieval + citations (`rag.py`, `scripts/build_personalized_index.py`), the DeepSeek V4.1 Flash route through the in-process `llm_manager` with its own `ZIVON_PERSONALIZED_*` secret (D-PL-07/ADR-0030), prompt-injection defenses, EV-PL-001/002 eval cards green key-free, and the map rows for the new events. The turn answers an honest `503 E-PL-MODEL-DOWN` until the route is configured. Artifacts (PL3) and the frontend (PL4) follow.
- **W5.5 PL1 landed (2026-11-17):** the personalized-learning data foundation — migration
  `0005_personalized_learning` (six tables, C22–C25, the mastery/abuse-family CHECK
  widenings), account personal instructions (save/clear/versioned), owner-scoped saved
  sessions with export/delete, D-PL-01 free-tier quota counters (00:00 IST), retention
  jobs, the account-deletion cascade, and the voice-tutor personal-instruction injection
  (delimited USER-role data block, never system). The teaching turn stays an honest
  `503 E-PL-MODEL-DOWN` until PL2. Spec: `docs/specs/personalized-learning/`.
  **W5.5 PL3 landed (2026-11-18):** the sandboxed interactive artifacts — the
  artifact request contract (allow-listed spec, no student text by
  construction), the content-addressed `personalized_artifact` cache, the hard
  artifact lint (factory rules + forms/storage/parent/top-nav/self-navigation
  as a thin wrapper), the D-PL-07 DeepSeek/OpenCode builder engine
  (`ZIVON_PERSONALIZED_*`; builds fail-closed OFF until the route is
  configured), the headless render gate + sandbox red-team test, API-PL-13/14
  (same-origin serving with the §5.2 sandbox headers until the D-PL-09
  dedicated origin deploys), the viewer host bridge, and eval `EV-PL-003`
  (1 golden + 7 seeded defects + 4 specs, all green key-free). The artifact
  generation interface for PL2 is `ensure_artifact` +
  `app.state.personalized_artifact_builder`. Spec notes:
  `docs/specs/personalized-learning/interactive-artifacts.md` §12.
  Founder decisions D-PL-05/07/09 are accepted and recorded in
  `docs/backend/adr/0030-personalized-learning.md` (2026-11-18): 90-day retention with
  no cold copy (counsel review before any scale-up), the DeepSeek/OpenCode route above,
  and one conversation store + a dedicated production artifact origin.

- **Current milestone:** a **working prototype for product-market-fit testing** — Class 9/10
  content complete, live lessons translated (EN/HI/Hinglish), the full consumer frontend, and
  pipeline quality good enough to keep producing content. *(Superseded 2026-11-19: the
  prototype's content scope is **Class 10 only** — see Status 2026-11-19 above; this line
  stays as written for the record.)*
- **Scope source:** the frozen full-frontend plan (2026-11-13; workspace-local
  `tmp/full-frontend/FEATURE-MAP.md` + `REQUIREMENTS.md`, not committed) and the committed
  specs that restate it — `docs/product/`, `docs/specs/frontend/`,
  `skills/zivon-frontend-product-skills/`. The map wins; do not re-litigate a frozen decision.
- **Waves:** W1 = P1 metadata/hooks, P4 quality gates, F0 foundation, C0 compliance research,
  plus this startup-reframe docs pass (W0). W2–W5.5 are restated in `TIMELINE.md`.
- **Vendor choice is a choice.** Gnani is the current voice/translation vendor because it is
  good at Indian languages and code-mixed speech, not because a challenge rule requires it.
  Changing the stack is a founder decision (see "Current stack" below).

---

## Documentation

`docs/` is the home for all project documentation. This section is the map to it — it lists the top-level layout and when to consult each area; it deliberately does not describe what individual docs contain. Read the relevant docs themselves.

- `docs/DECISIONS-and-RESEARCH/` — consult before making product, positioning, or Gnani-related decisions.
- `docs/frontend/` — consult before any frontend or design work.
- `docs/deployment/` — consult before any Docker, Kubernetes, CI/CD, or infrastructure work; the folder holds the decided infra stack and pipeline inventory.
- `docs/content-factory/` — consult before any content-factory or pipeline work (architecture, config reference, block schema, runbook, source catalog, the separate assessment pipeline (`assessment.md`: practice items, speaking rubrics, concept tagging, time priors, export pack), the separate exam/series pipeline (`exam.md`: paper metadata ingest, blueprint, the six series, volume/coverage gate, blueprint-only compliance), and the Class 10 campaign record (`class-10-campaign.md`: the prototype's one-class scope decision, the four chapter ids, current state, the local-only generation rule, the per-chapter publish gates, and the exact env names)).
- `docs/compliance/` — consult before any exam-paper ingest, reproduction, attribution, or user-facing notice work: the compliance research memo (Indian copyright, CBSE past/sample-paper terms, government-work exceptions, educational-use boundaries), the source register, the exact EN/HI notice copy, the decisions (`DEC-COMP-*`) and counsel flags. Landed 2026-11-15; the operative rule is blueprint-only (`DEC-COMP-001`), P3 ingest/publish stays behind a feature flag, and verbatim publishing needs a clearance record.
- `docs/specs/` — consult before any product-runtime backend or voice work; `docs/specs/voice-agent/` is the voice-tutor architecture spec (wave S1: pipeline, WebSocket contract, latency budget, ADRs 0017–0020, open questions).
- `docs/specs/translation/` — consult before any translation pipeline, localization, or locale-switcher work; see its README for layout and `docs/backend/adr/` (0021–0023) for translation ADRs. [WS1 renumber: translation ADRs 0017–0019 → 0021–0023]
- `docs/specs/observability/` — consult before implementing observability or any cross-module system spec (logging_manager contract, instrumentation map, admin dashboard v0); backing ADRs live in `docs/backend/adr/` (0024–0026). [WS1 renumber: obs ADRs 0017–0019 → 0024–0026]
- `docs/specs/evals/` — consult before building or modifying the `evals/` framework, golden sets, reviewer calibration, or migrating tests out of `testing/content_factory/`.
- `docs/backend/adr/` — architecture decision records (incl. eval store ADR-0027 and judge model choice ADR-0028). [WS1 renumber: eval ADRs 0017–0018 → 0027–0028]
- `docs/specs/frontend/` — consult before any frontend build; `docs/specs/frontend/` is the frontend implementation spec (SP5-FRONT wave S1: component inventory, state matrix, WS client contract, perf-budget tests, SEO plan).
- `docs/specs/personalized-learning/` — consult before building or changing personalized learning, account-level personal instructions, saved conversations, generated interactive artifacts, their teaching agent/RAG, quotas, or their security/eval work: the product flow, teaching state machine, RAG contract, artifact sandbox, data/API contract, threat model, `EV-PL-001…005`, the PL1–PL5 workstreams, the open founder decisions, and the feature-decision addendum that extends `docs/product/features.md` (the frozen map predates this feature).
- `docs/specs/gaps/` — system-completeness audit: gap register (GAP-###, severity + owner + mini-spec) + Wave-E assignment; consult before any Wave-E execution work.
- `docs/product/` — consult before any feature, screen, UI-element, information, or backend-handoff work: the decided features document (decision log, feature cards, inventories, traceability, backend handoff). Feature decisions here are already made — do not re-litigate them; extend through the same method (`skills/zivon-product-design-skills/`).
- `docs/backend/` — consult before any voice-backend, API, database, storage-tiering, credit-guard, deployment-topology, or ADR work: the Stage-2 systems specs (backend spec, DB spec, storage tiering + sync policy, data classification, capacity & cost, 16 ADRs). Systems decisions here are already made — extend or revisit only through an ADR's stated revisit trigger. `runbooks/` in that folder holds operator procedures (e.g. `assessment-import.md` for the assessment-pack DB import).
- `docs/logs/` — dated session logs (done / not done / next) for the build-in-public record.

Rules:
- **Check before working:** before working on anything, scan `docs/` for docs relevant to that area and read them. Do not re-decide or contradict what the docs already establish.
- **Keep docs current:** if your change affects what a doc describes (a decision, research finding, design rule), update that doc in the same PR.
- **Keep this map current:** if you add, rename, or remove any folder or top-level file under `docs/`, update the layout above in the same PR.
- **Voice dock doctrine guard (founder note, 2026-11-07; updated 2026-11-15):** the product docs reference design-doctrine **§10.12–§10.14** as the design home for the voice dock, read-aloud, and consent gate. Those sections are now present (`docs/frontend/design-doctrine.md`), so dock work is unblocked — but the founder still gives the visual verdict through the same-agent protocol (`skills/zivon-frontend-product-skills/`), and the doctrine section is still founder-authored: do not rewrite it in a feature PR. If a referenced section goes missing again, inform the founder and stop dock UI work rather than improvising.

---

## Current stack — model routing (2026-11-15)

These are **current choices by founder decision, not mandates** (Q-10). They can be revisited,
but the decision belongs to the founder: record a superseding decision in `TIMELINE.md` (or the
relevant decision log) before changing one, and do not re-open the vendor question inside a
feature or refactor PR.

| Surface | Model / provider | Notes |
|---|---|---|
| Student-facing tutor | **Gemma 4 26B A4B** via the **Gemini API** | User-facing conversation, anchored to the lesson page. |
| Personalized learning (product runtime) | **`ZIVON_MODEL`** (currently **Muse Ember 1.1**, `muse-ember-1.1`) via its own OpenCode Go route — **accepted founder decision: D-PL-07 (ADR-0030, 2026-11-18), model linked to `ZIVON_MODEL` 2026-12-31** | Login-required teach → check → adapt loop at `/app/personalized`; text-first; its own runtime secret and route through the in-process `llm_manager` OpenAI-format path, separate from both the voice tutor and the factory. The model id follows the single shared `ZIVON_MODEL` value by default (optional `ZIVON_PERSONALIZED_MODEL` / `ZIVON_PERSONALIZED_LLM_MODEL` override); no separate model choice. No model call ships on this route outside its own secret/config, and no paywall: free prototype, login the only gate. |
| Voice STT / TTS | **Gnani Prisma v3.0** (STT) / **Timbre v3.0** (TTS) | Best available for Indian languages and code-mixed speech. |
| Internal content generation | **Muse Ember 1.1** (`muse-ember-1.1`) via the **OpenCode Go** OpenAI-compatible endpoint — **founder decision 2026-12-31, recorded in `TIMELINE.md`** | Build-time pipeline generation only; supersedes DeepSeek V4.1 Flash and the old local `qwen3.8-flash-next-iq3_xxs` fallback for the factory. Personalized learning shares this `ZIVON_MODEL` model id while keeping its own D-PL-07 route/secret. |
| Translation | **Gnani Evon** | Backs the `10a`–`10d` translation pipeline (EN/HI/Hinglish). |

Rules that follow from the table:

- **Three model paths stay separate; two share one model id.** The tutor calls
  the Gemini API. Personalized learning calls the OpenCode Go endpoint through
  the in-process `llm_manager` OpenAI-format path with its own runtime secret
  (D-PL-07, **accepted — ADR-0030**; `ZIVON_PERSONALIZED_*` config, the key
  only in the `zivon-personalized-env` K8s Secret) and the shared `ZIVON_MODEL`
  model ID (2026-12-31 founder decision). The factory keeps its own OpenCode
  route and credentials. Do not point one at the other's credentials or config,
  and do not maintain a second model default for personalized learning.
- **Secrets are runtime-only** (env vars / K8s Secrets); never commit them, never print them.
  CI must pass key-free.
- **A deployment deviation is recorded, never silent.** The challenge demo ran
  `gemini-2.5-flash` with thinking disabled because Gemma 4's thinking latency broke the 4 s
  voice turn (`docs/specs/voice-agent/open-questions.md` OQ-04); Gemma 4 remains the code
  default and a one-env-var switch. Record any further deviation the same way.

---

## Project goal

Two coupled systems:

1. **Content factory (build-time):** multi-agent pipeline — Curator → Synthesizer (JSON visual specs) → Visual Builder → Performance Engineer → Comprehension & Fact Reviewer → Code Reviewer — that turns NCERT / public-domain Physics material into interactive learning pages (text + animations + interactive simulations + diagrams) that kids demonstrably learn from. Graph v2 (2026-11-03) mapping: the reasoning layer is ONE giant generation call; every reviewer gate is a separate model call and routes its verdict to a bounded repair catcher — a failure never re-runs the whole pipeline (founder rule); runs are resumable (`docs/content-factory/architecture.md`).
2. **Voice tutor (product runtime):** the conversation loop —
   1. Student speaks (Hindi / English / code-mixed)
   2. **Gnani Prisma** transcribes the speech
   3. **Gemma 4 26B A4B**, called through the Gemini API, reasons and generates a tutor response (anchored to the page the student is on)
   4. **Gnani Timbre** speaks the response back, with expressive tags where appropriate

A separate build-time translation path (`10a`–`10d`) localizes published lessons into English, Hindi, and Hinglish through Gnani Evon.

The tutor personality: patient, clear, encouraging, step-by-step, Socratic. Voice is the primary interface for doubts; interactive visuals are the primary interface for learning.

---

## Constraints that still bind

The challenge's vendor mandate is gone; these constraints are not.

- **Real voice, end to end.** The product must work with real speech input and real speech output — mocks are test seams, never the shipped path.
- **Simplicity and reliability over feature count.** A solid working loop beats a half-broken multi-feature app; prefer fewer, deeper features.
- **Content sourcing:** **NCERT (officially free) and public-domain sources only**, with citations in the source packs. No scraping copyrighted textbooks. **CBSE past/sample papers:** ingest, reproduction and publishing follow `docs/compliance/` (Q-8) — blueprint-only until `DEC-COMP-001` has a clearance record in its decision log — and generated items never claim official CBSE affiliation.
- **Live lessons are fully translated.** A missing translation is a publish failure for a live lesson, not a silent English fallback (Q-2).
- **Secrets never enter images, manifests, or workflows** — runtime only, via env vars / K8s Secrets. CI must pass key-free.
- **No silent model or stack swap.** A change of model, provider, or deployment posture is a recorded founder decision, not an implementation detail.

---

## Build order (startup track)

The challenge's five-phase, day-numbered ladder is history (see "History" at the end of this
file and the preserved plan in `TIMELINE.md`). Current work is organized as **waves** against
the prototype milestone. The `P1`–`P5` labels below are content-pipeline workstreams from the
frozen plan, not the retired challenge `P0/P1/P2` scope ladder:

1. **W1 — foundations and quality:** P1 content metadata/hooks, P4 quality gates, F0 frontend
   foundation, C0 compliance research, plus the startup-reframe docs (W0).
2. **W2 — catalogue and lesson shell:** P5 catalogue/publish integrity, F1 public site +
   catalogue, F4 lesson shell consuming the P1 hooks.
3. **W3 — assessment and identity:** P2 assessment content, F2 identity/settings, F3
   dashboard/progress.
4. **W4 — practice, speaking, tests:** P3 exam/series content, F5 practice, F6 speaking, F7
   tests/series.
5. **W5 — insight and integration:** F8 SWOT, F10 admin, F11 end-to-end integration and evals.
6. **W5.5 — personalized learning and interactive artifacts:** account-level personal
   instructions, the login-required `/app/personalized` teach → check → adapt loop, saved
   conversations, sandboxed generated artifacts, and their free-tier quotas
   (`docs/specs/personalized-learning/`). Runs after W4 and before W5 integration; the spec
   folder carries the feature addendum, workstreams PL1–PL5, and the open founder decisions.

Release definitions (R1 launch, R1.5, R2, R3) live in the frozen full-frontend plan; the wave
exit gates are in `TIMELINE.md`. Do not pull a later wave forward, and do not re-open a
frozen product decision to make a wave easier.

---

## Architecture guidelines

### Product runtime

- Python backend owns the conversation loop.
- Real-time audio handling (WebSocket).
- LiveKit is a strong option because Gnani provides an official `livekit-plugins-gnani` plugin. Use it if it reduces complexity.
- If you do not use LiveKit, still keep the STT → LLM → TTS pipeline clean and modular.
- Separate concerns:
  - Audio / session management
  - Gnani API clients (Prisma, Timbre)
  - Gemini brain client / prompting (incl. expressive TTS tag emission)
  - Tutor personality and Physics subject logic
  - Page-context anchoring (what the student is reading/interacting with)
  - Usage / session logging (simple is fine)

### Voice backend (`voice/` package)

- The vocal tutor runtime lives in the top-level `voice/` package (sibling of `factory/`; name is
  binding per backend-spec §4.3). Spec: `docs/specs/voice-agent/` — read `spec.md`,
  `ws-contract.md`, and `latency-budget.md` before touching it.
- Integration is one symbol: the core-backend app calls `voice.mount_voice(app)` (route
  `/voice/ws` — ADR-0020, which amends ADR-0003's `/v1/voice` endpoint name for the P0 mount). No
  separate image or k8s manifests in P0; `voice/requirements.txt`
  is folded into the monolith image by the merge agent (see `docs/deployment/docker.md`).
- Module layout is spec-pinned (`config`, `audio_io`, `stt_client`, `brain_client`, `chunker`,
  `tts_client`, `session`, `anchoring`, `ws_api`); only `brain_client.py` talks to a model API
  (Gemini/OpenRouter per ADR-0017 — the documented llm_manager seam). Reliability knobs are
  `ZIVON_VOICE_*` env vars; secrets runtime-only.
- Tests: `python -m unittest discover -s testing/voice -t .` — mocks at every vendor seam
  (`testing/voice/mocks/`), no network, no keys. Credit-guard counters are **credit points**
  (1 point = 30 s Prisma audio = 300 Timbre chars, OQ-06 placeholder) so caps and the per-turn
  estimate share one unit; the two `ZIVON_VOICE_CREDIT_*_PER_POINT` factors change when the Gnani
  dashboard pins the vendor unit. Live factories are the shipped defaults; `mock_mode` is a
  test-only marker, not a runtime mode.

### Content factory (build-time)

- **Reference implementation lives in this repo**: `pipeline.py` (single entry) + `factory/` (stage modules). Read [`docs/content-factory/architecture.md`](docs/content-factory/architecture.md) before changing the pipeline; the block handoff schema is in [`docs/content-factory/blocks-schema.md`](docs/content-factory/blocks-schema.md); test sets are in `testing/content_factory/` (pipeline), `testing/content_factory/assessment/` (the separate assessment entrypoint), `testing/translation/` (10a..10d localization pipeline + TM store), `testing/narration/` (stage 12), and `testing/frontend/` (site shell).
- **Assessment content is a separate entrypoint** (`python -m factory.assessment`, `factory/assessment/`, stages A1–A6, own run dir + ledger; HANDSHAKE Q-1). It produces practice items, speaking rubrics, the concept graph/tagging, time priors and the versioned export pack, and it never runs inside a lesson run or touches `factory/render.py`/`frontend/`. Tracked data lives in `sources/syllabus/`; contract in [`docs/content-factory/assessment.md`](docs/content-factory/assessment.md).
- **Exam/series content is a third separate entrypoint** (`python -m factory.exam`, `factory/exam/` + `factory/series/`, stages E1–E4, own run dir, no model calls). It ingests tracked **paper metadata** (never question text), derives a recency-weighted blueprint, assembles the six series from the blueprint + the P2 banks, and publishes a pack only when the volume/coverage gate passes. `EXAM_CONTENT_MODE` is `blueprint_only`; the Exact PYQ series is dark until `DEC-COMP-001` has a clearance record. Tracked data in `sources/exam/`; contract in [`docs/content-factory/exam.md`](docs/content-factory/exam.md); compliance in `docs/compliance/`.
- **Stage 12-narration** (`factory/narration/`, opt-in via `ZIVON_NARRATION_ENABLED`) pre-generates per-block read-aloud audio with Gnani Timbre v3.0 at build time (C-051: zero runtime credits; A-15-bounded; GAP-015 contract) - see the architecture doc's narration section.
- **All model calls go through `llm_manager/`** — the shared, standalone model-call module (streaming transport, inactivity timeout, per-call wall-clock deadline, transport retries, validation rounds). `factory/llm.py` is a thin adapter over it; NO other module may hand-roll HTTP calls to an inference server. The same package also runs as the isolated llm-manager node (`llm_manager/service/`, own image, k8s/16) that the factory and every future consumer (translator) talk to; the voice agent is out of scope there (voice streaming is a different domain). See `llm_manager/README.md`.
- **Prompt writing follows `skills/prompting-and-agent-design/`**: read it before
  writing, reviewing, or refactoring any stage prompt or agent-graph decision
  (goal-first prompts, contracts over coercion, reviewers with calibrated rubrics,
  guarantees in the harness not in prose).
- Agents communicate via structured **JSON block specs**, not ad-hoc markup tags:
  `{ "type": "animation" | "simulation" | "diagram" | "text" | "check", "spec": {...} }`
- Generated visuals are self-contained HTML/JS (canvas/SVG), no heavy frameworks, and must pass the runtime performance budget for low-end Android (see "Performance budget" below).
- Every generated page passes the Comprehension & Fact Reviewer (against the cited source pack) and the Code Reviewer (no `eval`, no external calls, accessible) before it can go live.

### Infrastructure (Docker / Kubernetes / CI-CD)

Decided stack: **Docker + Kubernetes + GitHub Actions + GHCR** — do not evaluate alternatives. Source of truth: `docs/deployment/` (decisions, gotchas, pending setup); consult it before changing infra and update it in the same PR.

Where the code lives:

- `evals/` — the model/prompt evaluation framework (`python -m evals`): eval cards (`evals/cards/`), golden topics + seeded defects (`evals/goldens/`), deterministic checkers (`evals/checkers/`), `llm_manager`-routed judges (`evals/judges/`), dual-write result store (`evals/store.py`), and regression diff (`evals/diff.py`); its unit/calibration tests live in `testing/evals/`
- `Dockerfile`, `.dockerignore`, `docker/smoke_test.py`, `docker-compose.yml` — the content factory container
- `Dockerfile.llm-manager` — the llm-manager NODE image (slim: `llm_manager/` + fastapi only, no torch/pdfplumber/playwright); the isolated model-access node every consumer talks to
- `Dockerfile.dashboard` — the admin DASHBOARD image (slim: `dashboard/` + `logging_manager/` + fastapi/jinja2/psycopg, + pinned kubectl for the Job views and the two trigger buttons); config env-only, secrets runtime-only
- `Dockerfile.backend` — the core-backend monolith image (`backend/`, `db/`, `guard/`, `alembic/`, `web/`, the in-process `llm_manager/` library and its runtime design assets `docs/frontend/design-doctrine.md` + `frontend/assets/zivon.css`, plus `voice/` mount seam; slim, non-root UID 1000)
- `web/` — the server-rendered consumer shell (FastAPI routers + Jinja2 templates) mounted by `backend.app.create_app`: `/app` today, auth/app pages from F2/F3/F5/F6/F7/F8. Contract: `docs/specs/frontend/web-shell.md`
- `Dockerfile.frontend`, `docker/nginx.conf` — the frontend nginx image (static-site hosting; bakes only the hand-maintained shell, never generated pages)
- `docker-compose.prod.yml`, `.env.prod.example`, `docker/caddy/Caddyfile` — the NON-cluster prototype deployment path (small-VPS compose: web + core-backend + Postgres + one-shot migrate; optional `edge` profile for Caddy TLS); `k8s/` stays the decided cluster stack — runbook: `docs/deployment/prototype-deployment.md`
- `docker/inference-router.Dockerfile` — dev-only router (compose service `inference-router`): bridges the host's loopback-only OpenAI-format inference server to containers/cluster pods; the llm-manager node is its only client; not a product image, not in CI
- `k8s/` — cluster manifests (numeric prefix = apply order) + `k8s/infra.env` (single source of truth for cluster config values: `TEST_CRON_SCHEDULE`, `ZIVON_BASE_URL` (the router, the node's upstream), `ZIVON_LLM_MANAGER_URL` (the node's Service, the factory's upstream), `ZIVON_MODEL`, `ZIVON_TIMEOUT_S`, `ZIVON_CALL_DEADLINE_S` — no secrets, no image tags); `k8s/16-llm-manager.yaml` = the llm-manager Deployment + ClusterIP Service; factory is a **Job**; llm-manager and any long-running service (frontend, voice backend) is **Deployment + Service**
- `scripts/apply-k8s.sh` (apply the whole stack from `infra.env` + startup test run + startup smoke eval), `scripts/trigger-tests.sh`, `scripts/trigger-evals.sh` (suite CronJob button) and `scripts/trigger-factory-run.sh` (the admin "buttons"; these scripts are what the dashboard calls — see TIMELINE.md), `scripts/publish-frontend.sh` (founder-run bridge: mirrors the cluster-built generated site into the repo's `frontend/` folder — the versioned, standalone-deployable snapshot, git history as the version rotation), `scripts/publish-artifacts.sh` (read-only evidence bridge: mirrors `runs/` from the `zivon-sources` PVC into the host's gitignored `runs/` for human inspection)
- `.github/workflows/ci.yml` + `.github/workflows/codeql.yml`, `.github/dependabot.yml` — the merge gate, code scanning, dependency monitoring

Consult `docs/deployment/` and touch infra when you:

- change `requirements.txt` or runtime imports — the image build and the smoke test (used by docker, CI, and the K8s Job) must stay green; keep torch CPU-only
- add a new service or image — follow the existing Dockerfile pattern (slim base, deps-before-code, non-root user), then add its CI job and K8s objects
- edit `k8s/` manifests — Jobs are immutable (delete, then re-apply); kube-linter gates manifest changes in CI (note: kube-linter *requires* `ttlSecondsAfterFinished` on standalone Jobs but *forbids* it inside a CronJob `jobTemplate` — history limits are the CronJob cleanup; see gotcha 12)
- edit workflow files — third-party actions stay pinned to commit SHAs, `permissions: {}` + per-job grants only, no product secrets in CI runs
- handle pipeline output — `runs/` and `frontend/` are volume-mounted in compose; in cluster Jobs `runs/` lives on the `zivon-sources` PVC (subPath `runs`) so stage artifacts and evidence survive pod death and a re-triggered run RESUMES from completed stages, while `frontend/` lands on the `zivon-frontend` PVC that the frontend Deployment serves. For deployment, `scripts/publish-frontend.sh` mirrors the generated output (`courses/`, `courses.js`) from that PVC into the repo's `frontend/` (the hand-maintained shell stays repo-owned; a re-publish wholesale-replaces a topic's previous version, which survives in git history); the committed `frontend/` is the standalone-deployable snapshot — volume-mounted, and generated pages are never baked into an image
- run or trigger tests in-cluster — the `test-suite` CronJob (`k8s/50-test-cronjob.yaml`) runs the full suite on the cadence from `TEST_CRON_SCHEDULE` (`k8s/infra.env`, rendered by `scripts/apply-k8s.sh`, which also triggers one suite run on startup); the on-demand trigger is `scripts/trigger-tests.sh` (the dashboard button calls it)
- run evals in-cluster — the `eval-suite` CronJob (`k8s/52-eval-cronjob.yaml`) runs `python -m evals run --suite full --fail-on-regression` on the `EVAL_CRON_SCHEDULE` cadence (daily 02:00 UTC in `infra.env`), persisting evidence to the `zivon-sources` PVC (`subPath: evals`); the on-demand button is `scripts/trigger-evals.sh [smoke|full|calibrate]`
- start a content generation run — **manual only, never scheduled**: `scripts/trigger-factory-run.sh "<chapter>" [class 6-12] [--fresh]` renders the topic-agnostic `k8s/20` Job template (name + chapter placeholders) and applies it; re-triggering the same chapter+class RESUMES the previous attempt (the Job's `backoffLimit: 0` — a whole-pipeline re-run is never sanctioned), `--fresh` forces clean generation; the factory Job must never run on its own

Non-negotiable: secrets never enter images, manifests, or workflows — runtime only, via env vars / K8s Secrets. CI must pass key-free.

### Key design principles

- Low latency matters. Stream everywhere. Target < ~4 s end-of-speech → first spoken audio (the voice-loop SLO; carried over from the challenge Gate C bar).
- Treat code-mixed speech and imperfect audio as normal, not edge cases.
- Keep the tutor personality consistent: patient, clear, encouraging, step-by-step.
- Make it easy to swap or add subjects later (start with Physics).
- Log enough information to debug conversations (transcripts, latency, errors).

### Performance budget (clarified 2026-11-15, Q-4)

The old **60 KB** number was a **downloaded/parsed JavaScript byte budget, not a RAM budget**.
Runtime smoothness on a weak Android phone and network traffic are the priorities; do not
block a feature on an arbitrary byte gate.

- **Hard budget (blocks a release):** interactive within ~3 s on the `weak-android` profile; no
  long task > 200 ms on the interaction path; animations target 60 fps with a 24 fps floor under
  4× CPU throttle; the tab stays inside a measured memory envelope (pinned after the first
  F1/F4 measurement); no jank or layout thrash while scrolling a lesson.
- **Soft budget (monitored, not blocking):** first-party shell/app JS ≤ 150 KB gzip per page;
  per-topic `i18n` + `page.js` reported separately; CSS ≤ 50 KB gzip. Record these in the perf
  report and dashboard; do not fail a release on bytes alone.
- If the soft budget is exceeded by a large margin, open a performance task. Do not optimize
  prematurely at the expense of the product.

---

## Repo process (applies to every change, no exceptions)

- Branch model: protected `main`, `prod` for production, `feature/*` for work.
- Every change goes through a PR → CI (lint / typecheck / build / test — GitHub Actions pipelines, see `docs/deployment/cicd.md`) → agentic code review (follow `skills/code-review/` — see the Skills section) → merge to `main`.
- `main` → `prod` only via the promotion pipeline, which includes security checks.
- Kanban (GitHub Projects) is groomed daily; nothing gets worked on that isn't on the board.
- Docs (README, `docs/`) are updated in the same PR as the code or decisions they describe — see the Documentation section.
- Never commit secrets. Configuration lives in environment variables.

### Local files and destructive cleanup — hard rule (2026-11-21)

**Git-tracked and untracked does not mean disposable and important.** The repo's
untracked/ignored tree holds first-class work: local `.env` files and secrets,
`runs/` (pipeline evidence and resumable content), `evals_runs/`, `tmp/` handoff
and planning notes, generated `frontend/` pages, worktrees, local branches,
narration audio, logs, and caches. Git cannot recover any of it. Deleting it is
data loss, not cleanup.

- **Never run `git clean -fdx`, `git clean -fdX`, `git clean -fd`, `git clean
  -x`, or any broad `rm -rf` on untracked/ignored paths** in this repo, a
  worktree, or a clone. This applies to every agent, every session, and every
  "start clean" workflow.
- **Never delete `.env`, `.env.*`, `k8s/infra.env`, `runs/`, `evals_runs/`,
  `tmp/`, `sources/` caches, generated `frontend/courses/`, `frontend/audio/`,
  local worktrees, or local branches** unless the founder explicitly approves
  that exact deletion in the current session, in writing.
- A clean checkout does not mean wiping an existing one. Create a fresh
  worktree/clone instead; leave the original and its ignored files intact.
- Read-only inspection is allowed: `git status --ignored`, `git clean -ndx`,
  `du`, `find`. Inspection output is never piped into a delete command.
- A specific, reproducible generated artifact may be removed only by the
  workstream that owns it, after confirming it is not the only copy of content,
  evidence, credentials, or local work — and never as a blanket clean.
- Local secrets and irreplaceable local state must have a durable copy outside
  the repo (for example `~/.config/zivon/` with mode `0600`). `.env` in the repo
  root is the local working file; it is gitignored and must never be the only
  copy of a credential.
- **A destructive cleanup is a blocker in review.** The review agent must reject
  any PR/agent action that proposes or performs one, and the merge agent must
  not restore a "clean" tree by deleting ignored files.

### Inference engine & heavy-workload autonomy guardrail (2026-11-25)

The agent must **not** start or stop the inference engine autonomously, and must
not start or stop any GPU/CPU-heavy workload (pipeline runs, generations, server
loads) without permission. When the engine or a heavy run needs to be started or
stopped, give the user the exact command(s) to run and wait — do it on the user's
behalf only with explicit go-ahead.

---

## Skills

`skills/content-creation/` holds the agent skills for the build-in-public posts (LinkedIn and X writers, shared post theme rules, asset/edit briefs, and the Kinocut + GIMP editing lessons store). Read [`skills/content-creation/README.md`](skills/content-creation/README.md) before any post work — it is the source of truth for the folder's layout and rules; this file does not list individual files.

`skills/prompting-and-agent-design/` is the sibling skill for the engineering side: the current-era rules for prompting the factory's stage agents and the voice tutor, and for deciding what belongs in a prompt vs the harness. Read its `SKILL.md` before any agent-prompt or agent-graph work; its references file carries the dated evidence. Again: each folder's README is that folder's layout source of truth.

`skills/zivon-pipeline-engineering-skills/` is the content-factory engineering skill: stage contracts `00`–`12`, run artifacts and resume/fingerprint behavior, gate/catcher design, block schemas, rendering/publishing, translation and narration artifacts, the `testing/` vs `evals/` boundary, and the structured-logging contract. Read its `SKILL.md` before changing `pipeline.py` or any `factory/` stage, prompt, schema, manifest field, renderer/link/publish step, gate, catcher, eval card, or run-debugging workflow; the bundle README is its layout source of truth.

`skills/code-review/` is the review suite for the agentic review step: a `code-review` entry point triages the change and routes it to seven specialist lenses (architecture, implementation, security, tests, docs-sync, production-readiness, content-quality), all reporting findings in one format on one severity scale. Read [`skills/code-review/code-review/SKILL.md`](skills/code-review/code-review/SKILL.md) before any review — a PR or diff, judging tests, a security audit, or self-review before opening a PR — and read the matching lens's `SKILL.md` before applying it. The `review-content-quality` lens is the one for generated learning content and content-pipeline PRs: lesson pages/blocks, comprehension checks, translations, narration, and catalogue/publish output.

Key review principles (generalizable; apply to every review in this repo, agentic ones included):
- **Approve what improves code health.** Facts and concrete consequences beat opinions; don't block on taste or naming, don't wave through correctness or security defects.
- **Review top-down:** design → correctness & security → tests → operability → docs → style. Report a fundamental design problem immediately and stop there; line comments on code that should be restructured are wasted effort.
- **Evidence over opinion:** label findings confirmed / likely / suspected; a hunch is a question, never an accusation.
- **Spend attention where machines can't:** skip what lint, types, formatters, and CI already enforce; judge design, intent, missing tests, security logic, and whether the docs are still true.
- **One severity scale everywhere** (blocker / major / minor / nit / question / praise); any blocker → request changes.
- **AI-written code (most of this repo) gets extra scrutiny:** hallucinated packages/APIs, tests bent to pass, over-building, reinvented helpers, swallowed errors, scope creep.

`skills/zivon-evals-and-observability-skills/` is the single entry point for logging and evaluations: read its `SKILL.md` before adding or changing any structured event, instrumentation-map row, eval card, deterministic checker, golden fixture, judge, or eval run. It makes "logged" and "evaluated" testable (map row + `logging_manager.log_event` + tests; card + checker + goldens + persisted run + PR evidence) and carries the exact API, event-map contract, authoring recipes, store/curation front, privacy rules, and review checklist in its `references/`. The binding specs remain `docs/specs/observability/` and `docs/specs/evals/`.

`skills/zivon-test-authoring-skills/` is the test-authoring method: it picks the cheapest layer (unit, contract, integration, browser, a11y, perf), keeps fixtures and goldens hermetic, mocks the Prisma / Gemini / Timbre / `llm_manager` HTTP / database seams, and applies the binary `testing/` versus `evals/` rule. Read [`skills/zivon-test-authoring-skills/SKILL.md`](skills/zivon-test-authoring-skills/SKILL.md) before adding or changing tests, wiring a suite into CI, or deciding whether a check needs an eval card; its references carry the layer/commands, fixture and seam rules, and the review checklist.

`skills/zivon-product-design-skills/` is the feature-decision suite: it decides which features the product should have (value filter with a recorded KEEP / MERGE / DEFER / KILL decision log), then specifies each survivor to implementation granularity — feature → screen → element → data → API → event — ending in a traceability matrix + backend handoff list. Read [`skills/zivon-product-design-skills/skills/zivon-product-design/SKILL.md`](skills/zivon-product-design-skills/skills/zivon-product-design/SKILL.md) before writing, extending, or reviewing a feature list, PRD, UX spec, screen/element/information inventory, or a frontend→backend handoff. Visual style stays with `docs/frontend/design-doctrine.md`; agent prompting stays with `skills/prompting-and-agent-design/`.

`skills/zivon-systems-design-skills/` is the sibling backend suite — the Stage-2 skill bundle behind `docs/backend/`: it turns that handoff list into a backend spec, a database spec, and a storage-tiering plan through a 10-phase systems-design pipeline (method/NFRs with numbers, data classification & tiering, DB method, API + WebSocket contracts, privacy/security/ops, failure modes, capacity/cost, ADRs, self-review). Read [`skills/zivon-systems-design-skills/skills/zivon-systems-design/SKILL.md`](skills/zivon-systems-design-skills/skills/zivon-systems-design/SKILL.md) before any backend/DB/storage design, API contract, or realtime (voice-loop) architecture work, and before extending or revisiting any Stage-2 spec or ADR — always after the product-design skill; its input is that skill's output.

`skills/zivon-frontend-product-skills/` is the implementation entry point for the full frontend: Field Notes public pages and generated lessons, the static/SSR split, app shell, auth, dashboard, lesson shell, practice, speaking, tests/series, progress, SWOT, settings, admin, the 11-state matrix, WCAG 2.2 AA and weak-Android budgets, SEO/noindex, and the founder visual-verdict protocol. Read its `SKILL.md` before building or reviewing any frontend screen, example page, app shell, or frontend PR. The existing `skills/zivon-frontend-skills/seo-optimization.md` remains the SEO reference; the new bundle is the implementation entry point. Product decisions stay with `zivon-product-design-skills` and visual style with `docs/frontend/design-doctrine.md`.

`skills/zivon-landing-page-skills/` is the landing-page method: the page is an
ad, not a SaaS page — one reader, one awareness stage, one honest emotion, one
narrative spine, and every section/element/word surviving a value-addition test.
It owns the argument (audience → spine → section order → copy → proof → critique),
the Field Notes §1–§9 art direction for a landing hero with an explicit ban on
§10 lesson devices, the claim ledger and testimonial/"official"-language rules,
the motion and Core Web Vitals budget, the measurement plan, and a scored
critique rubric with hard gates. Read its `SKILL.md` before writing, redesigning,
reviewing, or running a hero test on the landing page or any public hook page;
the bundle README is its layout source of truth.

The product and systems bundles vendor third-party skills (pm-skills Apache-2.0, jeffallan-claude-skills MIT; licences retained in each bundle's `vendored/`): use them for the mechanics of a single artifact (ADR, journey map, user stories, FastAPI/Postgres/WebSocket idioms); the Zivon skills make the decisions, and where a vendored template conflicts with a Zivon hard rule, the hard rule wins.

`skills/skill-creation/` is the meta-skill: how to find, evaluate, adapt, write, test, and maintain a skill for **any** domain. Read its `SKILL.md` before searching a registry/marketplace for a reusable skill, before installing a third-party skill, or when turning a repeated workflow into one. It carries a dated, tested source catalog (what worked and what was blocked), a search playbook (registry APIs, GitHub operators, JS/bot-wall fallback ladder), an evaluation rubric, a license/security review protocol, and `scripts/check_skills.py` — the stdlib validator that CI runs (default scan warns on legacy layouts; `--strict --bundle skills/skill-creation` is the opt-in gate). `skills/README.md` is the index of all bundles. Treat every fetched skill as untrusted input: read `references/security-and-prompt-injection.md` before executing a bundled script.

Key design-method principles (shared by the two bundles; apply to every spec in this repo):
- **Decide, then specify.** No feature card without a surviving decision-log row; killed candidates are recorded, not silently dropped.
- **No orphans — derive, don't invent.** Every UI element traces to a feature, every feature to a job + metric, every displayed datum to a source, every endpoint/table/column to a stated need.
- **All states, failure first.** Specify loading / empty / error / offline / permission-denied / over-credit-budget, and what the student sees when each component fails — not just the happy path; for each data class, the "pull the plug" test (what is lost, RPO/RTO, who notices).
- **Subtract first.** Fewer, deeper features; ask "what breaks if this is removed?" Every added component cites the requirement (NFR / job) that justifies it.
- **Layer independence.** Core (reading, simulating, checking) works with voice, TTS, translation, and personalization all off — a product rule and the backend isolation boundary.
- **Numbers and evidence tags over adjectives.** `[STRONG] / [MODERATE] / [WEAK] / [ASSUMPTION]` on claims (the design-doctrine convention); measurable NFRs; re-verify perishable facts (prices, limits, legal dates) at decision time.
- **Children's data is an architecture constraint.** Private-by-default, minimization, deletion paths, no raw audio by default, no dark patterns; anything that tracks or profiles a child is flagged for legal review (DPDP).
- **Specs are handoffs.** A reader with no access to the author must be able to build from them; prefer tables with stable IDs over prose.

Content-creation non-negotiables: interview before drafting (Depth Gate), never fabricate facts, never post on the user's behalf without explicit approval, and **Kinocut MCP (video) and GIMP MCP (image editing) are the decided editing tools** — do not evaluate or propose other editing tools.

---

## Testing vs Evals (`testing/` vs `evals/`)

- **`testing/` holds deterministic code tests** (unit mechanics, schema validation, mock-server stage orchestration, and static shell contracts). They must pass 100% key-free and offline.
- **`evals/` holds model & prompt evaluations** (`EV-CUR-001`, `EV-SYN-001..003`, `EV-VIS-001..002`, `EV-PERF-001`, `EV-REV-001..002`, `EV-E2E-001..002`, `EV-KID-001`, the assessment `EV-ASM-001..004`, and the exam/series `EV-EXM-001` + `EV-SER-001..003`), Golden Topic contracts (`evals/goldens/topics/`), the assessment pack goldens (`evals/goldens/assessment/`), the exam goldens (`evals/goldens/exam/`), the 19-sample Seeded-Defect Reviewer Calibration corpus (`evals/goldens/defects/`), and the Dual-Write Eval Result Store (`ADR-0027`, `ADR-0028`).
- Every eval card runs a **deterministic-first funnel**: zero-cost code checkers (`evals/checkers/`) execute first and short-circuit before any `llm_manager` judge call (`evals/judges/`).
- Run fast PR smoke evals key-free via `python -m evals run --suite smoke --mock` and full/calibration suites via `python -m evals run --suite full` or `python -m evals calibrate --stage all`.

---

## Coding standards

- Prefer clear, readable Python.
- Use type hints.
- Keep configuration in environment variables (API keys, model names, sample rates, etc.).
- Never commit secrets.
- Write small, focused modules. Avoid giant files.
- Add basic logging from day one.
- When adding dependencies, prefer well-maintained packages and keep the set small.
- Document any non-obvious setup steps in the README.

---

## Vendor notes (Gnani voice + translation)

- Prisma and Timbre are accessed via Gnani's API (`api.vachana.ai` / dashboard).
- The tutor brain (**Gemma 4 26B A4B**) is **cloud-hosted via a Google Gemini API key**; there
  is no GPU to provision for it. The key is a runtime secret (env var / K8s Secret), never
  committed. This does **not** change the content factory's or the llm-manager node's own
  OpenAI-format inference path (`docker/inference-router.Dockerfile`) — different consumer,
  different config, unchanged.
- **Translation** (`10a`–`10d`) uses **Gnani Evon**; it is a build-time consumer, so it goes
  through the same `llm_manager` discipline as the rest of the factory. Evon is not in the
  voice runtime.
- Official LiveKit plugin exists: `livekit-plugins-gnani`. Prefer using it if you go the LiveKit route.
- **Voice credits:** the challenge programme granted 5,000 credits per registrant × 2 team
  members = **10,000 total** (2026-11-07). Usage stays founder-tracked and logged; use
  text-only dev mode where possible. Credit-guard config (founder decision 2026-11-07,
  corrected the same day): **1,000-credit daily tranche** + **per-user daily cap 30 credits**
  (free-trial scale) + **togglable guard limits** — the admin mode flag flips the guard to a
  relaxed, still-bounded demo profile for live-link traffic. **Credits apply only to the voice
  agent**: course-material narration is pre-generated at build time (C-051) and served
  statically, never metered per student. Spec: F-OPS-MET-01 in `docs/product/features.md`.
- Timbre expressive tags **verified 2026-11-07 against docs.gnani.ai**: tags are a **Timbre
  v3.0-only** feature — 13-tag catalog (`<laugh> <giggle> <sigh> <exhales> <sniffles> <yawns>
  <coughs> <clears throat> <whispers> <shouting> <excited> <slow> <pauses>`; tags billable as
  characters; unknown tags stripped silently). **Timbre v2.5 strips tags before synthesis** —
  they are not spoken. Timbre v3.0 is the adopted voice, so the catalog is available (the
  harness strips unknown tags server-side). Fine-tuning for tag emission remains a stretch
  goal, not the critical path.
- Gnani's models are strong on Indian languages and code-mixing — lean into that strength in
  the product and in prompts.

---

## What to avoid

- Building complex multi-user systems, billing, or heavy analytics before the core loop works.
- Over-engineering authentication, databases, or frontend frameworks early.
- Re-litigating a frozen product decision (FEATURE-MAP) or a vendor choice inside a feature PR — record a founder decision instead.
- Replacing the voice stack as a drive-by: a model/provider change is a founder decision with a recorded reason, never an implementation convenience.
- Long, feature-heavy builds that delay a testable prototype. Clarity and a working loop win.
- Ignoring latency. A slow tutor feels broken even if the answers are good.
- Scope changes after a wave/freeze without a recorded decision.
- Any change that bypasses the PR → CI → review → main flow.
- Broad cleanup of untracked/ignored files (`git clean -fdx`, `rm -rf` on
  `runs/`, `tmp/`, `.env`, generated pages) — see the hard rule in "Repo
  process". Git-tracked vs untracked is not disposable vs important.

---

## Definition of done — prototype milestone (startup track)

- Class 9/10 Physics content generated by the factory is published, with live lessons in
  EN/HI/Hinglish and no silent untranslated fallback. *(Superseded 2026-11-19: the
  prototype's content DoD is the four Class 10 chapters —
  `docs/content-factory/class-10-campaign.md` §7 tracker.)*
- The full consumer frontend specified for R1 exists: public site + catalogue, lesson shell,
  guest-first identity, dashboard/progress, practice, speaking, tests/series, SWOT, settings,
  admin.
- A student can open a lesson, speak a doubt in natural or code-mixed speech, and hear a clear,
  context-aware explanation — on a low-end Android phone, with background noise.
- The pipeline can generate a new topic unattended, pass its review gates, and publish without
  hand edits.
- `docs/compliance/` has landed and exam-paper content follows it.
- Docs (README, `AGENTS.md`, `TIMELINE.md`, `docs/`) are current, and the build-in-public record
  is preserved rather than rewritten.

---

## History — the challenge track (closed 2026-11-15)

Zivon was built for the **Great Indian AI Internship Challenge** by Gnani AI, with a hard
deadline of **10 Nov 2026, 11:59 PM IST**, a day-by-day plan, **decision gates A–D**, and a
P0/P1/P2 scope ladder. That track is closed; its records are preserved, not rewritten:

- `TIMELINE.md` keeps the full challenge plan, the Gate A–D outcomes, the P0/P1/P2 ladder, and
  the dated execution log.
- `docs/logs/` keeps the dated session logs; `docs/DECISIONS-and-RESEARCH/` keeps the challenge
  brief, the Gate A memo, and the naming research; the published build-in-public posts stand
  as written.
- **Gate A outcome (2026-11-07), for the record:** the tutor brain became Gemma 4 26B A4B via
  the Gemini API (2026-11-09 hosting decision); Prisma and Timbre moved to v3.0; Evon v3.3,
  once the intended brain, is now the translation model. The challenge's "≥1 Gnani model" rule
  no longer binds anything — the Gnani voice loop is simply the stack we chose.

When a historical line and this file disagree about *current* work, this file and the startup
status block win; the historical record itself is never edited to match.

---

## When in doubt

Ask:
"Does this help us ship a reliable voice tutor that real Indian students will use — and does it
keep the prototype testable?"

If the answer is no, defer it.
