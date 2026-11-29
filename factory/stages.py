"""Stage registry and orchestrator: the singular pipeline.

Run everything with one command:
    python pipeline.py "Motion" [--class 9] [--locales hi,hi-Latn]

Graph v2 (2026-11-03), founder decision after the first measured runs:
- The reasoning layer is ONE giant call (02-generate: ground truth + lesson +
  blocks), so it pays one thinking cycle instead of three.
- The review gates (03-check, 09-review) stay SEPARATE model calls: a
  reviewer must never be the author.
- Gate failures route to catchers (04-repair, 08-fixloop, 10-reviewfix): the
  agent that caught an issue hands its verdict to the agent that fixes it.
  Catchers are progress-aware loops (founder decision 2026-11-06): they keep
  repairing while the severity-weighted issue score improves and stop at a
  genuine plateau (repair.stall_rounds no-improvement rounds in a row) or a
  generous safety cap (repair.*_rounds) - never at a blind small count. A fix
  that itself breaks lint or perf costs a round, not the run: the fixer gets
  its own failure fed back and repairs its own fix. A downstream failure NEVER
  re-runs upstream stages, and the run process never dies just because a gate
  complained.
- Localization sub-graph (10a-translate -> 10b-transcheck <-> 10c-transrepair
  -> 10d-transrender, ADR-0013 / ADR-0021): runs after 09-review / 10-reviewfix
  and before 11-link when `config.translation.enabled` is true (or `--locales`
  is passed). Translates one unit at a time via `llm_manager`, checkpoints per
  `(locale, unit_id)`, caches verified blocks in Translation Memory (ADR-0022),
  and routes reviewer rejections to the bounded `10c-transrepair` catcher.
- Resume: run ids are deterministic per (chapter, class). A re-triggered run
  (after an infra kill) skips every stage already marked ok and loads its
  output from disk; a fingerprint guard refuses to mix old-graph artifacts.
Every stage's evidence lives in runs/<run_id>/<NN-stage>/.

Stage 12-narration (2026-11-09, C-051 adopted) is appended AFTER the review
gates and 11-link: build-time Timbre v3.0 pre-generation of per-block
read-aloud audio, opt-in via ZIVON_NARRATION_ENABLED (credit-bounded per
backend-spec A-15; see factory/narration/ and gap-register.md GAP-015).
"""

from __future__ import annotations

import hashlib
import json
import os
import time
from pathlib import Path
from typing import Any

import jsonschema

from logging_manager import ErrorClass, Severity, bind_context, log_event

from . import (
    agents,
    checks,
    fixloop,
    hooks,
    ingest,
    interactive,
    link,
    locate,
    narration,
    perf,
    render,
    review,
    reviewfix,
    syllabus,
    transcheck,
    translate,
    transrepair,
)
from .artifacts import RunContext, slugify, wipe_run
from .config import Config
from .errors import (
    BudgetError,
    ConfigError,
    FactoryError,
    MissingArtifactError,
    PersistenceError,
    StageError,
)
from .llm import LLMClient
from .schemas import REVIEW_REPORT

# Bump when the stage graph or stage contracts change: old run dirs then
# refuse resume instead than mixing artifacts from two pipeline shapes.
# 4 (2026-11-05): 01-locate matching contract rewritten (title candidates only)
# and 02-generate blocks contract fixed (wrapper + 4-45 budget) - version-3 run
# dirs may carry a contaminated source pack, so resume must refuse them.
# 5 (2026-11-06): learner class is per-run - config.json no longer carries
# learner.class_level; the class comes from --class or the located chapter.
# Version-4 run dirs baked a config default class into their prompts, so
# resume refuses them all (re-trigger with --fresh).
# 6 (2026-11-06): catchers are progress-aware (generous caps + stall
# detection, founder decision: the pipeline is continuous improvement, not a
# one-shot exam) and a fix that breaks lint/perf now costs a round instead of
# the run. Version-5 dirs are refused; re-trigger with --fresh.
# 7 (2026-11-09): the kit-refactor's lint contract (lint_page_css_scope) and
# the computed-geometry routing for graphs.
# 8 (2026-11-09, this repo's own run failed this way): 10-reviewfix (and 08)
# can now return corrected BLOCK specs (spec-correction channel in FIX_PLAN);
# index.html's body is re-rendered from the page's block specs and the
# corrected draft is threaded through re-review, render and resume
# (_preferred_blocks). Version-7 runs whose fixers never converged carry a
# draft that can no longer be resumed faithfully into this contract -
# re-trigger with --fresh.
# 9 (2026-11-10, founder bug reports): topic identity comes from the CHAPTER
# (deterministic slug + display title; the model's lesson headline no longer
# names the page, so a re-run REPLACES the chapter's directory instead of
# publishing a duplicate with a tagline), 11-link prunes stale same-chapter
# duplicate directories, and the authoring/review contracts changed
# (numeric-check answer = bare number; diagram CONTENT law; axis-follows-data
# and graph-content review; in-figure-label legibility). Version-8 pages were
# titled and slugged by the model's headline - re-trigger with --fresh.
# (2026-11-25, pipeline-produced section -> curated-concept map): 02-generate
# now emits GENERATED.concept_map and 09-review verifies it; the write of the
# tracked sources/syllabus/chapters/<chapter_id>.concept-map.json happens in
# stages.py on a passing review. The new key is optional - existing v9 run
# dirs and pages stay valid, so no bump here.
PIPELINE_VERSION = "9"

STAGE_ORDER = [
    "00-ingest",
    "01-locate",
    "02-generate",
    "03-check",
    "04-repair",
    "05-interactive",
    "06-render",
    "07-perf",
    "08-fixloop",
    "09-review",
    "10-reviewfix",
    "10a-translate",
    "10b-transcheck",
    "10c-transrepair",
    "10d-transrender",
    "11-link",
    "12-narration",
]

_TRANSLATION_STAGES = (
    "10a-translate",
    "10b-transcheck",
    "10c-transrepair",
    "10d-transrender",
)


def make_run_id(chapter: str, class_filter: int | None) -> str:
    """Deterministic per (chapter, class): re-triggering the same topic RESUMES
    the previous attempt instead of re-deriving completed stages. Use --fresh
    to force a clean generation, --run-id to keep parallel attempts."""
    parts = [slugify(chapter)]
    if class_filter:
        parts.append(f"c{class_filter}")
    return "-".join(parts)


def run_fingerprint(cfg: Config, chapter: str, class_filter: int | None) -> str:
    """What a run dir's artifacts are valid FOR. Any change here invalidates
    resume (by design: the operator must decide via --fresh).

    Repair round caps are deliberately NOT in the payload (2026-11-06): they
    are runtime policy, not artifact semantics - a draft repaired in 2 rounds
    is just as valid under a more generous catcher. Tuning the caps must not
    invalidate good generated work.

    Per SP2-TRANS §1.3: when `translation.enabled` is false, the `translation`
    payload is omitted so existing PIPELINE_VERSION = "7" English-only run
    directories remain 100% resumable without --fresh."""
    payload: dict[str, Any] = {
        "pipeline_version": PIPELINE_VERSION,
        "chapter": chapter,
        "class": class_filter,
        "model": cfg.server["model"],
        "limits": cfg.limits,
        "retrieval": cfg.retrieval,
        "learner": cfg.learner,
    }
    if cfg.translation.get("enabled"):
        payload["translation"] = {
            "target_locales": cfg.translation["target_locales"],
            "optional_locales": cfg.translation["optional_locales"],
            "prompt_version": cfg.translation["prompt_version"],
            "glossary_sha256": translate.glossary_sha256(cfg),
        }
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True).encode("utf-8")
    ).hexdigest()[:16]


def _error_class_for(exc: FactoryError) -> ErrorClass | None:
    """The failure-shape of a terminal factory error (spec.md §7 taxonomy).
    The map pins repair_exhausted as factory.run.failed's default; the
    classes below are the honest overrides for non-catcher failures."""
    if isinstance(exc, ConfigError):
        return ErrorClass.VALIDATION_ERROR
    if isinstance(exc, MissingArtifactError):
        return ErrorClass.INFRA_ERROR
    if isinstance(exc, PersistenceError):
        return ErrorClass.INFRA_ERROR
    return None


def _reason_code_for(exc: FactoryError) -> str:
    """A short, content-free failure code for events (never the message
    text — page content must not ride the error feed, spec §4)."""
    if isinstance(exc, ConfigError):
        return "config_mismatch"
    if isinstance(exc, BudgetError):
        return "budget_unfixable" if not exc.fixable else "budget_fixable"
    if isinstance(exc, PersistenceError):
        return "map_persistence_failed"
    if isinstance(exc, StageError):
        return "catcher_exhausted"
    return type(exc).__name__


def _blocking_issues(combined: dict[str, Any]) -> list[dict[str, Any]]:
    """What must be FIXED before the page may proceed: any fatal or major
    issue from the model reviewer or the code rules. Minor issues are
    advisory and ride along in the report."""
    return [
        i
        for i in combined["model_issues"] + combined["rule_issues"]
        if i["severity"] in ("fatal", "major")
    ]


def _normalize_concept_map(raw: Any) -> dict[str, str]:
    """A section -> curated-concept map with string keys/values, None dropped."""
    if not isinstance(raw, dict):
        return {}
    return {str(k): str(v) for k, v in raw.items() if k is not None and v is not None}


def _stage_output_json(run_ctx: RunContext, stage_id: str) -> dict[str, Any] | None:
    """THIS run's saved stage output, or None - deliberately no cross-run
    fallback (a resume is the same deterministic run dir; copying another
    run's review/fixer artifact here would thread a foreign map through the
    loop). Corrupt or non-dict output reads as absent."""
    path = run_ctx.stage_dir(stage_id) / "output.json"
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return None
    return data if isinstance(data, dict) else None


def _validated_passing_review_report(run_ctx: RunContext) -> dict[str, Any]:
    """A resume may accept 09=ok only with a parseable, valid passing report."""
    report = _stage_output_json(run_ctx, "09-review")
    if report is None:
        raise StageError(
            "09-review",
            "resume: 09-review output is missing or corrupt; refusing to accept "
            "the previous ok status",
            artifacts_dir=str(run_ctx.stage_dir("09-review")),
        )
    try:
        jsonschema.validate(report, REVIEW_REPORT)
    except jsonschema.ValidationError as exc:
        raise StageError(
            "09-review",
            f"resume: 09-review output is schema-invalid ({exc.message})",
            artifacts_dir=str(run_ctx.stage_dir("09-review")),
        ) from exc
    if report.get("verdict") != "pass":
        raise StageError(
            "09-review",
            "resume: 09-review output is not a passing verdict; refusing to "
            "accept the previous ok status",
            artifacts_dir=str(run_ctx.stage_dir("09-review")),
        )
    return report


def _effective_concept_map(run_ctx: RunContext) -> dict[str, str]:
    """The concept map a (re)started review loop must judge, in the order the
    events happened: the map the last 10-reviewfix round CORRECTED, else the
    map the last 09-review report judged, else 02-generate's emitted map -
    the map analogue of `_preferred_blocks` (a resume never restarts the loop
    from a stale map; 2026-11-25). An EXPLICIT empty map is honored (issue
    #118): presence of the field - not truthiness - decides, so a fixer
    correction of `{}` or an explicitly empty judged map is never discarded
    in favour of a stale one."""
    corrected_raw = (_stage_output_json(run_ctx, "10-reviewfix") or {}).get(
        "concept_map"
    )
    if corrected_raw is not None:
        return _normalize_concept_map(corrected_raw)
    judged_raw = (_stage_output_json(run_ctx, "09-review") or {}).get("concept_map")
    if judged_raw is not None:
        return _normalize_concept_map(judged_raw)
    generated = _stage_output_json(run_ctx, "02-generate") or {}
    return _normalize_concept_map(generated.get("concept_map"))


def _persist_verified_map(
    cfg: Config,
    run_ctx: RunContext,
    render_out: dict[str, Any],
    concept_map: dict[str, Any] | None,
) -> None:
    """Durably persist the verified map (issue #118, blocker): the PVC-backed
    run artifact FIRST (the export/commit source; survives pod death), then
    the tracked-sources write (atomic). Both happen BEFORE 09-review is
    marked ok - the stage must never read ok with no map persisted behind it,
    and a failed write raises StageError so the run fails loudly and a
    re-trigger resumes the persistence from the saved passing report."""
    payload = syllabus.tracked_map_payload_for_run(
        cfg, run_ctx, render_out, concept_map
    )
    if payload is None:
        if concept_map:
            raise PersistenceError(
                "09-review",
                "verified concept map is non-empty but the chapter cannot be "
                "resolved in the tracked syllabus; refusing to mark review ok "
                "without a persisted map",
                artifacts_dir=str(run_ctx.stage_dir("09-review")),
            )
        return  # no map in effect: nothing to persist
    try:
        syllabus.write_run_artifact(run_ctx, payload)
    except OSError as exc:
        raise PersistenceError(
            "09-review",
            f"durable concept-map artifact write failed ({exc}); the run "
            "artifacts volume must be writable (k8s/20 bridge)",
            artifacts_dir=str(run_ctx.stage_dir("09-review")),
        ) from exc
    syllabus.write_tracked_map(cfg, run_ctx, render_out, concept_map=concept_map)


def _retry_map_persistence(cfg: Config, run_ctx: RunContext) -> None:
    """Resume path (issue #118): re-persist the verified map from the saved
    PASSING report when either copy is missing, stale or corrupt. No model
    calls: the verdict already lives on disk. A non-empty judged map with no
    usable durable artifact and no resolvable syllabus fails loudly - the
    caller never marks the stage ok behind a persistence that did not happen.
    """
    report = _validated_passing_review_report(run_ctx)
    if report.get("concept_map") is None:
        return
    concept_map = _normalize_concept_map(report["concept_map"])
    if not concept_map:
        return  # an explicitly empty map was judged: nothing to persist
    render_out = _stage_output_json(run_ctx, "06-render")
    if render_out is None:
        raise StageError(
            "09-review",
            "resume: the saved passing report carries a concept map but the "
            "06-render artifact is gone - the run dir lost evidence; re-run "
            "with --fresh",
            artifacts_dir=str(run_ctx.stage_dir("09-review")),
        )

    manifest = render_out.get("manifest") or {}
    expected_slug = str(manifest.get("topic_slug") or "")
    expected_manifest_path = str(
        Path(cfg.paths["frontend"])
        / "courses"
        / str(manifest.get("course_id"))
        / expected_slug
        / "manifest.json"
    )
    expected_chapter_id = report.get("concept_map_chapter_id")
    if not expected_chapter_id:
        class_level = manifest.get("class")
        chapter_title = str((manifest.get("chapter") or {}).get("title") or "")
        if class_level is not None and chapter_title:
            # Legacy v9 reports predate concept_map_chapter_id. The full-title
            # renderer identity is still safer than accepting a truncated id;
            # alias-only canonicalization fails closed when the syllabus is
            # unavailable.
            expected_chapter_id = (
                f"class-{class_level}-{slugify(chapter_title, max_len=None)}"
            )
    artifact = syllabus.concept_map_artifact_path(run_ctx)
    artifact_payload: dict[str, Any] | None = None
    if artifact.exists():
        try:
            candidate = json.loads(artifact.read_text(encoding="utf-8"))
            if (
                expected_chapter_id is not None
                and syllabus.valid_tracked_map_payload(
                    candidate,
                    chapter_id=expected_chapter_id,
                    lesson_topic_slug=expected_slug,
                    lesson_manifest=expected_manifest_path,
                )
                and candidate.get("section_concept_map") == concept_map
            ):
                artifact_payload = candidate
        except (OSError, json.JSONDecodeError):
            # A corrupt durable artifact is repaired below from the saved
            # passing report when the syllabus can rebuild the payload.
            artifact_payload = None

    try:
        payload = syllabus.tracked_map_payload_for_run(
            cfg, run_ctx, render_out, concept_map
        )
    except Exception as exc:
        if artifact_payload is None:
            raise StageError(
                "09-review",
                f"resume map persistence could not rebuild the payload ({exc})",
                artifacts_dir=str(run_ctx.stage_dir("09-review")),
            ) from exc
        payload = artifact_payload
    if payload is None:
        if artifact_payload is None:
            raise PersistenceError(
                "09-review",
                "resume: the saved passing report carries a non-empty concept "
                "map, but neither a usable durable artifact nor a resolvable "
                "syllabus chapter can rebuild it; refusing to mark review ok",
                artifacts_dir=str(run_ctx.stage_dir("09-review")),
            )
        payload = artifact_payload

    try:
        # The durable artifact is the PVC-backed export source. Rewrite it when
        # missing, corrupt or stale relative to the saved passing report.
        if artifact_payload != payload:
            syllabus.write_run_artifact(run_ctx, payload)
        path = syllabus.tracked_map_path(cfg, payload["chapter_id"])
        try:
            current = (
                json.loads(path.read_text(encoding="utf-8")) if path.is_file() else None
            )
        except json.JSONDecodeError:
            current = None
        if current != payload:
            syllabus.write_concept_map(
                cfg,
                chapter_id=payload["chapter_id"],
                section_concept_map=payload["section_concept_map"],
                lesson_topic_slug=payload.get("lesson_topic_slug"),
                lesson_manifest=payload.get("lesson_manifest"),
                notes=payload.get("notes") or "",
            )
            print(
                "[09-review] resume: re-persisted the verified concept map from "
                "the saved passing report"
            )
    except OSError as exc:
        raise PersistenceError(
            "09-review",
            f"resume concept-map persistence failed ({exc}); fix the "
            "tracked-sources mount (k8s/20 bridge) and re-trigger",
            artifacts_dir=str(run_ctx.stage_dir("09-review")),
        ) from exc


def _severity_score(issues: list[dict[str, Any]]) -> int:
    """Progress metric for the catcher loops (founder decision 2026-11-06):
    severity-weighted blocking count - fatal=2, major=1. Downgrading a fatal
    to a major is real progress even when the raw issue count stands still."""
    return sum(2 if i["severity"] == "fatal" else 1 for i in issues)


def _preferred_blocks(run_ctx: RunContext, fallback: dict[str, Any]) -> dict[str, Any]:
    """The page blocks are the LATEST corrected draft, never a stale one:
    04-repair's merged page (03-check's catcher) on top of 02-generate,
    then any 10-reviewfix spec corrections on top of that (2026-11-09 - a
    resume after a reviewfix plateau must re-render from the corrected
    specs, not the raw draft)."""
    if run_ctx.stage_ok("04-repair"):
        fallback = run_ctx.load_stage_output("04-repair")["page"]
    if run_ctx.stage_ok("10-reviewfix"):
        fix_out = run_ctx.load_stage_output("10-reviewfix")
        if fix_out.get("page"):
            fallback = fix_out["page"]
    return fallback


def _trans_blocking_issues(
    transcheck_out: dict[str, Any],
    exclude_locales: set[str] | None = None,
) -> list[dict[str, Any]]:
    """Collect all fatal/major translation issues across target locales."""
    excluded = exclude_locales or set()
    blocking: list[dict[str, Any]] = []
    for loc, report in transcheck_out.get("locales", {}).items():
        if loc in excluded:
            continue
        for issue in report.get("model_issues", []) + report.get("rule_issues", []):
            if issue.get("severity") in ("fatal", "major"):
                blocking.append({**issue, "locale": loc})
    return blocking


def _sync_learner_to_chapter(cfg: Config, source_pack: dict[str, Any]) -> Config:
    """Guarantee (2026-11-06, founder bug report): the learner class is the
    class of the chapter ACTUALLY located - config.json carries no class at
    all. --class pre-sets it (and filtered the search to that class, so the
    chapter agrees); without --class this is where the run gets its class.
    Loud by design: the operator sees exactly which class the run became."""
    chapter_class = source_pack["chapter"]["class"]
    current = cfg.learner.get("class_level")
    if current is None:
        print(
            f"[learner] class {chapter_class}: taken from the located chapter "
            f"'{source_pack['chapter']['title']}' ({source_pack['chapter']['book_title']})"
        )
        return cfg.with_class_level(chapter_class)
    if chapter_class != current:
        # Unreachable while --class filters locate; kept as the harness guard:
        # the chapter is the ground truth, never the flag that disagreed with it.
        print(
            f"[learner] class follows the located chapter: class {chapter_class} "
            f"(--class {current} disagreed)"
        )
        return cfg.with_class_level(chapter_class)
    return cfg


def run_pipeline(
    cfg: Config,
    chapter: str,
    class_filter: int | None,
    run_id: str | None,
    only_stages: list[str] | None = None,
    fresh: bool = False,
) -> dict[str, Any]:
    # The learner class is per-run input, never config (2026-11-06): --class
    # pre-sets it before the fingerprint; without it, 01-locate's chapter
    # supplies it below. Prompts, course folder and manifest all follow it.
    if class_filter is not None:
        cfg = cfg.with_class_level(class_filter)
    runs_dir = cfg.repo_path(cfg.paths["runs"])
    # Correlation edge (spec.md §3): the run_id is born here — deterministic
    # per (chapter, class), --run-id overrides for parallel attempts, and the
    # cluster Job may pass ZIVON_RUN_ID for pod-level joins (the env var is
    # honored only when it agrees with a fresh id being made anyway).
    run_id = run_id or os.environ.get("ZIVON_RUN_ID", "").strip() or None
    run_id = run_id or make_run_id(chapter, class_filter)
    bind_context(run_id=run_id)
    if fresh and wipe_run(runs_dir, run_id):
        print(f"[resume] --fresh: previous run '{run_id}' wiped; generating clean")
    run_ctx = RunContext(runs_dir, run_id)
    llm = LLMClient(cfg, run_ctx)

    fingerprint = run_fingerprint(cfg, chapter, class_filter)
    resume = False
    if run_ctx.status_exists():
        saved = run_ctx.get_fingerprint()
        if saved != fingerprint:
            raise ConfigError(
                f"run '{run_id}' already exists with a different fingerprint "
                f"({saved or 'pre-fingerprint run'}). Refusing to mix stage "
                "artifacts from different pipeline shapes. Start clean: "
                "python pipeline.py <chapter> --fresh   (or keep the old run "
                "alongside: --run-id <new-name>)"
            )
        resume = True
        print(f"[resume] run '{run_id}' found: completed stages will be reused")
        if only_stages is None and all(run_ctx.stage_ok(s) for s in STAGE_ORDER):
            # Founder confusion 2026-11-10: "triggering motion in a straight
            # line did not rewrite the existing run's output". A completed
            # run dir is reused wholesale - that is the resume contract,
            # not a bug. Say so loudly and name the escape hatch.
            print(
                f"[resume] '{run_id}' is ALREADY COMPLETE - every stage is "
                "reused, so NOTHING is regenerated and the published page is "
                "left untouched. To generate the page again pass --fresh "
                "(wipes the run dir)."
            )
    run_ctx.set_fingerprint(fingerprint)
    resumed_count = sum(1 for stage in STAGE_ORDER if run_ctx.stage_ok(stage))
    log_event(
        "factory.run.started",
        {
            "chapter": chapter,
            "class_level": cfg.learner.get("class_level"),
            "fresh": fresh,
            "resumed": resume,
        },
    )
    if resume and resumed_count:
        log_event("factory.run.resumed", {"resumed_stages_count": resumed_count})
    run_t0 = time.monotonic()

    # In-memory handoffs; also persisted to each stage dir for inspection.
    source_pack: dict[str, Any] | None = None
    ground_truth: dict[str, Any] | None = None
    lesson: dict[str, Any] | None = None
    blocks: dict[str, Any] | None = None
    render_out: dict[str, Any] | None = None
    translate_out: dict[str, Any] | None = None
    transcheck_out: dict[str, Any] | None = None

    translation_active = bool(cfg.translation.get("enabled")) or (
        only_stages is not None
        and any(stage in only_stages for stage in _TRANSLATION_STAGES)
    )

    def wanted(stage: str) -> bool:
        if stage in _TRANSLATION_STAGES and not translation_active:
            return False
        return only_stages is None or stage in only_stages

    def resumed(stage: str) -> bool:
        if resume and run_ctx.stage_ok(stage):
            run_ctx.mark_stage(stage, "ok", detail="resumed from previous attempt")
            return True
        return False

    def load_preferred_review_inputs() -> None:
        """Rehydrate the exact adopted draft for early resume and translation."""
        nonlocal blocks, lesson, ground_truth
        if blocks is None or lesson is None or ground_truth is None:
            generated = run_ctx.load_stage_output("02-generate")
            ground_truth = generated["ground_truth"]
            lesson = generated["lesson"]
            blocks = _preferred_blocks(run_ctx, generated["blocks"])

    try:
        if wanted("00-ingest") and not resumed("00-ingest"):
            run_ctx.mark_stage("00-ingest", "running")
            ingest_out = ingest.run(cfg, run_ctx)
            run_ctx.save_stage_output("00-ingest", ingest_out)
            run_ctx.mark_stage("00-ingest", "ok")
        if wanted("01-locate") and not resumed("01-locate"):
            run_ctx.mark_stage("01-locate", "running")
            source_pack = locate.run(cfg, run_ctx, chapter, class_filter)
            cfg = _sync_learner_to_chapter(cfg, source_pack)
            run_ctx.save_stage_output("01-locate", source_pack)
            run_ctx.mark_stage(
                "01-locate",
                "ok",
                detail=f"chapter={source_pack['chapter']['title']} supplements={len(source_pack['supplements'])}",
            )

        if (
            wanted("02-generate")
            or wanted("03-check")
            or wanted("04-repair")
            or wanted("09-review")
            or wanted("10a-translate")
            or wanted("10b-transcheck")
            or wanted("10c-transrepair")
            or wanted("10d-transrender")
        ) and source_pack is None:
            source_pack = run_ctx.load_stage_output("01-locate")
            cfg = _sync_learner_to_chapter(cfg, source_pack)

        if wanted("02-generate"):
            assert source_pack is not None, (
                "02-generate requires stage 01-locate output"
            )
            if not resumed("02-generate"):
                run_ctx.mark_stage("02-generate", "running")
                generated = agents.run_generate(cfg, run_ctx, llm, source_pack)
                run_ctx.save_stage_output("02-generate", generated)
                run_ctx.mark_stage(
                    "02-generate",
                    "ok",
                    detail=(
                        f"claims={len(generated['ground_truth']['claims'])} "
                        f"blocks={len(generated['blocks']['blocks'])}"
                    ),
                    blocks=len(generated["blocks"]["blocks"]),
                )
            generated = run_ctx.load_stage_output("02-generate")
            ground_truth = generated["ground_truth"]
            lesson = generated["lesson"]
            # Resume correctness: prefer a corrected draft (04-repair merge,
            # then 10-reviewfix spec corrections) over the raw generate
            # output - never re-derive a page from a superseded draft.
            blocks = _preferred_blocks(
                run_ctx, blocks if blocks is not None else generated["blocks"]
            )

        # ---- 03-check + 04-repair: the fact gate and its catcher -----------
        def run_check_once(round_tag: str | None) -> dict[str, Any]:
            assert (
                blocks is not None
                and lesson is not None
                and ground_truth is not None
                and source_pack is not None
            ), "03-check requires 01-locate and 02-generate outputs"
            run_ctx.mark_stage("03-check", "running")
            model_report = agents.run_check(
                cfg,
                run_ctx,
                llm,
                source_pack,
                ground_truth,
                lesson,
                blocks,
                round_tag=round_tag,
            )
            rule_report = checks.run_all_rules(
                blocks["blocks"], lesson, ground_truth, source_pack
            )
            combined = {
                "model_verdict": model_report["verdict"],
                "model_issues": model_report["issues"],
                "rule_verdict": rule_report["verdict"],
                "rule_issues": rule_report["rule_issues"],
                # Coverage evidence, not a verdict: how much of the page's
                # numeric content the deterministic rule could actually
                # verify (checked/verified/unverifiable). Persisted so the
                # run report can show it instead of implying full coverage.
                "numeric_recompute": rule_report.get("numeric_recompute", {}),
                "verdict": "fail"
                if model_report["verdict"] == "fail" or rule_report["verdict"] == "fail"
                else "pass",
            }
            run_ctx.save_stage_output("03-check", combined)
            if round_tag:
                run_ctx.write_json(
                    run_ctx.stage_dir("03-check") / f"combined-{round_tag}.json",
                    combined,
                )
            blocking = _blocking_issues(combined)
            run_ctx.mark_stage(
                "03-check",
                "ok" if not blocking else "failed",
                detail=(
                    f"model={model_report['verdict']} rules={rule_report['verdict']} "
                    f"blocking={len(blocking)}"
                ),
                blocks=len(blocks["blocks"]) if blocks else 0,
                reason_code=None if not blocking else "check_blocking",
                error_class=ErrorClass.GATE_FAIL if blocking else None,
            )
            return combined

        if wanted("03-check") or wanted("04-repair"):
            if blocks is None:
                generated = run_ctx.load_stage_output("02-generate")
                ground_truth = generated["ground_truth"]
                lesson = generated["lesson"]
                blocks = _preferred_blocks(run_ctx, generated["blocks"])
            if resumed("03-check"):
                # The validated unit already passed; pick up repaired blocks if any.
                if run_ctx.stage_ok("04-repair"):
                    blocks = run_ctx.load_stage_output("04-repair")["page"]
            else:
                if run_ctx.stage_ok("04-repair"):
                    # Pod died between a repair and its recheck: resume mid-loop.
                    blocks = run_ctx.load_stage_output("04-repair")["page"]
                combined = run_check_once(None)
                rounds = 0
                max_rounds = cfg.repair["content_rounds"]
                stall_limit = cfg.repair["stall_rounds"]
                best = _severity_score(_blocking_issues(combined))
                stalls = 0
                history: list[dict[str, Any]] = []
                while (
                    _blocking_issues(combined)
                    and rounds < max_rounds
                    and stalls < stall_limit
                    and wanted("04-repair")
                ):
                    issues = _blocking_issues(combined)
                    prev = _severity_score(issues)
                    rounds += 1
                    tag = f"round-{rounds:02d}"
                    assert (
                        source_pack is not None
                        and ground_truth is not None
                        and lesson is not None
                    ), "04-repair requires the source pack and the draft"
                    run_ctx.mark_stage("04-repair", "running")
                    repair_out = agents.run_repair(
                        cfg,
                        run_ctx,
                        llm,
                        source_pack,
                        ground_truth,
                        lesson,
                        blocks,
                        issues,
                        round_tag=tag,
                    )
                    flagged = {i["block_id"] for i in issues if i.get("block_id")}
                    merged = agents.merge_blocks(blocks, repair_out["blocks"])
                    omitted = flagged - {b["id"] for b in repair_out["blocks"]}
                    if omitted:
                        merged = agents.remove_blocks(merged, omitted)
                    blocks = merged
                    history.append(
                        {
                            "round": rounds,
                            "issues_fixed": issues,
                            "analysis": repair_out["analysis"],
                            "replaced": [b["id"] for b in repair_out["blocks"]],
                            "removed": sorted(omitted),
                        }
                    )
                    run_ctx.save_stage_output(
                        "04-repair", {"page": blocks, "history": history}
                    )
                    run_ctx.mark_stage(
                        "04-repair", "ok", detail=f"rounds={rounds}", attempts=rounds
                    )
                    combined = run_check_once(tag)
                    now = _severity_score(_blocking_issues(combined))
                    if now < best:
                        best, stalls = now, 0
                    else:
                        stalls += 1
                    print(
                        f"[04-repair] round {rounds}/{max_rounds}: blocking score "
                        f"{prev} -> {now} (best {best}; no-progress streak "
                        f"{stalls}/{stall_limit})"
                    )
                if _blocking_issues(combined):
                    reason = (
                        f"progress plateaued: {stalls} consecutive recheck(s) with "
                        f"no improvement (best blocking score {best})"
                        if stalls >= stall_limit
                        else f"repair-round cap {max_rounds} reached"
                    )
                    log_event(
                        "factory.repair.exhausted",
                        {
                            "plateau": stalls >= stall_limit,
                            "cap_hit": rounds >= max_rounds,
                        },
                        stage="03-check",
                        error_class=ErrorClass.REPAIR_EXHAUSTED,
                    )
                    raise StageError(
                        "03-check",
                        f"review still failing after {rounds} repair round(s) - "
                        f"{reason}. model: "
                        + "; ".join(
                            i["message"][:200]
                            for i in combined["model_issues"]
                            if i["severity"] in ("fatal", "major")
                        )
                        + " | rules: "
                        + "; ".join(
                            i["message"][:200]
                            for i in combined["rule_issues"]
                            if i["severity"] in ("fatal", "major")
                        )
                        + " - the repaired draft is kept: re-trigger the same "
                        "chapter+class to RESUME with a fresh repair budget, or "
                        "--fresh for clean generation",
                        artifacts_dir=str(run_ctx.stage_dir("03-check")),
                    )

        if wanted("05-interactive"):
            if blocks is None:
                generated = run_ctx.load_stage_output("02-generate")
                ground_truth = generated["ground_truth"]
                blocks = _preferred_blocks(run_ctx, generated["blocks"])
            assert ground_truth is not None, "05-interactive requires the ground truth"
            if not resumed("05-interactive"):
                run_ctx.mark_stage("05-interactive", "running")
                interactive_out = interactive.run(
                    cfg, run_ctx, llm, blocks, ground_truth
                )
                run_ctx.save_stage_output("05-interactive", interactive_out)
                run_ctx.mark_stage(
                    "05-interactive",
                    "ok",
                    detail=f"built={len(interactive_out)}",
                    blocks=len(interactive_out),
                )

        if wanted("06-render"):
            if blocks is None:
                generated = run_ctx.load_stage_output("02-generate")
                lesson = generated["lesson"]
                blocks = _preferred_blocks(run_ctx, generated["blocks"])
            if lesson is None:
                lesson = run_ctx.load_stage_output("02-generate")["lesson"]
            if source_pack is None:
                source_pack = run_ctx.load_stage_output("01-locate")
                cfg = _sync_learner_to_chapter(cfg, source_pack)
            interactive_out = (
                run_ctx.load_stage_output("05-interactive")
                if wanted("05-interactive")
                or (run_ctx.stage_dir("05-interactive") / "output.json").exists()
                else {}
            )
            run_ctx.mark_stage("06-render", "running")
            render_out = render.run(
                cfg,
                run_ctx,
                chapter,
                source_pack,
                lesson,
                blocks,
                interactive_out,
            )
            run_ctx.save_stage_output("06-render", render_out)
            run_ctx.mark_stage("06-render", "ok", detail=render_out["topic_dir"])

        perf_report: dict[str, Any] | None = None
        if wanted("07-perf"):
            if render_out is None:
                render_out = run_ctx.load_stage_output("06-render")
            if not resumed("07-perf"):
                run_ctx.mark_stage("07-perf", "running")
                try:
                    perf_out = perf.run(cfg, run_ctx, render_out)
                    perf_report = perf_out["pages"]["topic_page"]
                    run_ctx.mark_stage("07-perf", "ok")
                except BudgetError as exc:
                    # A topic-page miss is ROUTED to 08-fixloop (the Performance
                    # Engineer's repair loop) instead of killing the run.
                    # Unfixable misses (e.g. the landing page) stop immediately.
                    perf_report = exc.report
                    run_ctx.mark_stage(
                        "07-perf",
                        "failed",
                        detail=str(exc),
                        reason_code="budget_fail",
                        error_class=ErrorClass.GATE_FAIL,
                    )
                    if not (exc.fixable and wanted("08-fixloop")):
                        raise

        if wanted("08-fixloop"):
            if render_out is None:
                render_out = run_ctx.load_stage_output("06-render")
            if blocks is None:
                blocks = _preferred_blocks(
                    run_ctx, run_ctx.load_stage_output("02-generate")["blocks"]
                )
            if not resumed("08-fixloop"):
                run_ctx.mark_stage("08-fixloop", "running")
                fix_out = fixloop.run(
                    cfg, run_ctx, llm, render_out, perf_report, blocks
                )
                run_ctx.save_stage_output("08-fixloop", fix_out)
                run_ctx.mark_stage(
                    "08-fixloop",
                    "ok",
                    detail=f"rounds={fix_out['rounds']}",
                    attempts=fix_out["rounds"],
                )

        # ---- 09-review + 10-reviewfix: the code gate and its catcher -------
        def run_review_once(round_tag: str | None) -> dict[str, Any]:
            assert (
                blocks is not None
                and ground_truth is not None
                and render_out is not None
            )
            run_ctx.mark_stage("09-review", "running")
            report = review.run(
                cfg,
                run_ctx,
                llm,
                blocks,
                render_out,
                ground_truth,
                round_tag=round_tag,
                concept_map=effective_concept_map,
            )
            if report["verdict"] == "pass":
                # issue #118 ordering: the verified map is persisted (durable
                # run artifact + tracked sources, both atomic) BEFORE the stage
                # is marked ok - a persistence failure fails the stage loudly
                # (reason_code map_persistence_failed) and a re-trigger resumes
                # the persistence from this saved passing report.
                # The outer FactoryError handler records the single terminal
                # transition (and map_persistence_failed reason). Do not mark
                # failed here too: that duplicates events and elapsed time.
                _persist_verified_map(cfg, run_ctx, render_out, effective_concept_map)
            run_ctx.mark_stage(
                "09-review",
                "ok" if report["verdict"] == "pass" else "failed",
                detail=f"verdict={report['verdict']} issues={len(report['issues'])}",
                reason_code=None if report["verdict"] == "pass" else "review_blocking",
                error_class=(
                    ErrorClass.GATE_FAIL if report["verdict"] != "pass" else None
                ),
            )
            return report

        gate_active = wanted("09-review") or wanted("10-reviewfix")
        review_resumed = gate_active and resume and run_ctx.stage_ok("09-review")
        if review_resumed:
            # issue #118: a resumed PASSING review retries the tracked-map
            # persistence from its saved report (missing/stale tracked file).
            # `stage_ok` is a read-only predicate: unlike `resumed()`, it does
            # not emit a success transition before persistence has succeeded.
            load_preferred_review_inputs()
            _retry_map_persistence(cfg, run_ctx)
            run_ctx.mark_stage(
                "09-review", "ok", detail="resumed from previous attempt"
            )
        saved_report = (
            _stage_output_json(run_ctx, "09-review")
            if gate_active and not review_resumed
            else None
        )
        if gate_active and not review_resumed:
            if saved_report is not None and saved_report.get("verdict") == "pass":
                # issue #118 review follow-up (major): a saved PASSING report
                # resumes the persistence FIRST, independently of the stage
                # status - a map_persistence_failed stage reads failed here,
                # and re-running the facts/design review would spend two model
                # calls re-deriving a verdict that is already on disk. Zero
                # model calls: persistence retry (which raises on a still
                # broken mount, keeping the run failed loudly), then ok - the
                # stage is marked ok only after durable persistence succeeded.
                load_preferred_review_inputs()
                _retry_map_persistence(cfg, run_ctx)
                run_ctx.mark_stage(
                    "09-review",
                    "ok",
                    detail="resumed: map persisted from the saved passing report",
                )
                print(
                    "[09-review] resume: recovered the saved passing report "
                    "with zero model calls (map persistence retried first)"
                )
            else:
                load_preferred_review_inputs()
                if render_out is None:
                    render_out = run_ctx.load_stage_output("06-render")
                # A filtered resume can pair corrected blocks with an older
                # 06-render manifest. Re-derive the manifest from the exact
                # adopted draft before any concept check, and persist the
                # coherent render artifact for the next resume.
                if blocks is not None:
                    refreshed = render.refresh_manifest(render_out, blocks, lesson)
                    if refreshed != render_out.get("manifest"):
                        render_out["manifest"] = refreshed
                        run_ctx.save_stage_output("06-render", render_out)
                        topic_manifest = Path(render_out["topic_dir"]) / "manifest.json"
                        topic_manifest.write_text(
                            json.dumps(refreshed, indent=2, ensure_ascii=False) + "\n",
                            encoding="utf-8",
                        )
                    # Close the reviewfix crash window: the adopted draft is
                    # authoritative, so rebuild HTML from it and enforce exact
                    # HTML/manifest hook parity before final review.
                    topic_dir = Path(render_out["topic_dir"])
                    fixloop._rebuild_html_if_needed(cfg, render_out, topic_dir, blocks)
                    hook_problems = hooks.hook_issues(
                        (topic_dir / "index.html").read_text(encoding="utf-8"),
                        render_out["manifest"],
                    )
                    if hook_problems:
                        raise StageError(
                            "09-review",
                            "resume: rebuilt page and manifest disagree: "
                            + "; ".join(hook_problems),
                            artifacts_dir=str(run_ctx.stage_dir("09-review")),
                        )
                # Effective concept map (section -> curated concept): the map the
                # last 10-reviewfix round corrected, else the map the last review
                # judged, else 02-generate's emitted map - so a resume never
                # restarts the loop from a stale map. A 10-reviewfix `concept_map`
                # output replaces it for the next round and is persisted on final
                # pass.
                effective_concept_map = _effective_concept_map(run_ctx)
                report = run_review_once(None)
                rounds = 0
                max_rounds = cfg.repair["code_rounds"]
                stall_limit = cfg.repair["stall_rounds"]
                best = _severity_score(
                    [i for i in report["issues"] if i["severity"] in ("fatal", "major")]
                )
                stalls = 0
                fix_feedback: list[str] = []
                while (
                    (report["verdict"] == "fail" or fix_feedback)
                    and rounds < max_rounds
                    and stalls < stall_limit
                    and wanted("10-reviewfix")
                ):
                    rounds += 1
                    tag = f"round-{rounds:02d}"
                    run_ctx.mark_stage("10-reviewfix", "running")
                    assert (
                        ground_truth is not None
                        and blocks is not None
                        and render_out is not None
                    )
                    fix_out = reviewfix.run(
                        cfg,
                        run_ctx,
                        llm,
                        render_out,
                        report,
                        ground_truth,
                        blocks,
                        tag,
                        extra_feedback=fix_feedback,
                        concept_map=effective_concept_map,
                    )
                    fix_feedback = []
                    run_ctx.save_stage_output("10-reviewfix", fix_out)
                    if fix_out.get("concept_map") is not None:
                        # Concept-map sync (optional): a corrected map from
                        # 10-reviewfix becomes the EFFECTIVE map for re-review;
                        # keys must match current section ids; no orphan/unknown;
                        # recomputed every round; default keep previous.
                        effective_concept_map = _normalize_concept_map(
                            fix_out["concept_map"]
                        )
                    if fix_out.get("page"):
                        # Spec corrections adopted (2026-11-09): the corrected
                        # draft IS the page from here on - the next re-review
                        # judges the corrected specs, and a resume re-renders
                        # from them instead of the superseded draft.
                        blocks = fix_out["page"]
                    run_ctx.mark_stage(
                        "10-reviewfix",
                        "ok",
                        detail=f"rounds={fix_out['rounds']}",
                        attempts=fix_out["rounds"],
                    )
                    if fix_out["lint_hits"]:
                        # The fix itself broke a hard lint: the NEXT round repairs
                        # its own fix (errors-as-context). Re-reviewing lint-broken
                        # code would waste a model call, so no re-review this round.
                        fix_feedback = [
                            "your previous fix violated hard lints: "
                            + "; ".join(fix_out["lint_hits"])
                        ]
                        print(
                            f"[10-reviewfix] {tag}: the fix violated hard lints -> "
                            "the next round repairs its own fix"
                        )
                        continue
                    if not fix_out["perf_after_fix"]["pass"]:
                        # A review fix that regressed the perf budget gets the
                        # regression fed back as the next round's assignment
                        # (2026-11-06) instead of killing the run.
                        fix_feedback = [
                            "your previous fix broke the perf budget: "
                            + "; ".join(fix_out["perf_after_fix"]["failures"])
                        ]
                        print(
                            f"[10-reviewfix] {tag}: the fix broke the perf budget -> "
                            "the next round repairs the regression"
                        )
                        continue
                    prev = best
                    report = run_review_once(tag)
                    now = _severity_score(
                        [
                            i
                            for i in report["issues"]
                            if i["severity"] in ("fatal", "major")
                        ]
                    )
                    if now < best:
                        best, stalls = now, 0
                    else:
                        stalls += 1
                    corrected = "blocks-corrected " if fix_out.get("page") else ""
                    print(
                        f"[10-reviewfix] round {rounds}/{max_rounds}: {corrected}review "
                        f"issue score {prev} -> {now} (best {best}; no-progress streak "
                        f"{stalls}/{stall_limit})"
                    )
                # 2026-11-25: the section -> curated-concept map has a pipeline
                # producer now (see the PIPELINE_VERSION note). Persistence moved
                # INTO run_review_once (issue #118): the verified map is written
                # (durable artifact + tracked sources) BEFORE the stage is marked
                # ok, so a passing review can never resume without its map.
                if report["verdict"] == "fail" or fix_feedback:
                    reason = (
                        f"progress plateaued: {stalls} consecutive re-review(s) with "
                        f"no improvement (best issue score {best})"
                        if stalls >= stall_limit
                        else f"fix-round cap {max_rounds} reached"
                    )
                    log_event(
                        "factory.repair.exhausted",
                        {
                            "plateau": stalls >= stall_limit,
                            "cap_hit": rounds >= max_rounds,
                        },
                        stage="09-review",
                        error_class=ErrorClass.REPAIR_EXHAUSTED,
                    )
                    raise StageError(
                        "09-review",
                        f"code review still failing after {rounds} fix round(s) - "
                        f"{reason}: "
                        + "; ".join(i["message"][:160] for i in report["issues"])
                        + (
                            " | last fix unresolved: " + "; ".join(fix_feedback)
                            if fix_feedback
                            else ""
                        )
                        + " - the fixed page files are kept: re-trigger the same "
                        "chapter+class to RESUME with a fresh fix budget",
                        artifacts_dir=str(run_ctx.stage_dir("09-review")),
                    )

        # ---- 10a..10d: build-time localization sub-graph (ADR-0021) --------
        if (
            wanted("10a-translate")
            or wanted("10b-transcheck")
            or wanted("10c-transrepair")
            or wanted("10d-transrender")
        ):
            if blocks is None or lesson is None or ground_truth is None:
                load_preferred_review_inputs()
            if render_out is None and (
                (run_ctx.stage_dir("06-render") / "output.json").exists()
                or wanted("10d-transrender")
            ):
                render_out = run_ctx.load_stage_output("06-render")

        if wanted("10a-translate"):
            assert (
                ground_truth is not None and lesson is not None and blocks is not None
            ), "10a-translate requires 02-generate outputs"
            if not resumed("10a-translate"):
                run_ctx.mark_stage("10a-translate", "running")
                log_event(
                    "factory.stage.start",
                    {},
                    severity=Severity.INFO,
                    run_id=run_ctx.run_id,
                    stage="10a-translate",
                )
                translate_out = translate.run(
                    cfg, run_ctx, llm, ground_truth, lesson, blocks, render_out
                )
                run_ctx.save_stage_output("10a-translate", translate_out)
                run_ctx.mark_stage(
                    "10a-translate",
                    "ok",
                    detail=f"locales={list(translate_out['locales'])}",
                )
                log_event(
                    "factory.stage.ok",
                    {
                        "blocks": len(blocks["blocks"]),
                        "attempts": sum(
                            loc_data.get("stats", {}).get("model_calls", 0)
                            for loc_data in translate_out["locales"].values()
                        ),
                    },
                    severity=Severity.INFO,
                    run_id=run_ctx.run_id,
                    stage="10a-translate",
                )
            else:
                translate_out = run_ctx.load_stage_output("10a-translate")

        def run_transcheck_once(
            round_tag: str | None,
            only_units_by_locale: dict[str, set[str]] | None = None,
        ) -> dict[str, Any]:
            assert (
                ground_truth is not None
                and lesson is not None
                and blocks is not None
                and translate_out is not None
            ), "10b-transcheck requires 10a-translate output"
            run_ctx.mark_stage("10b-transcheck", "running")
            t_report = transcheck.run(
                cfg,
                run_ctx,
                llm,
                ground_truth,
                lesson,
                blocks,
                translate_out,
                round_tag=round_tag,
                only_units_by_locale=only_units_by_locale,
            )
            run_ctx.save_stage_output("10b-transcheck", t_report)
            if round_tag:
                run_ctx.write_json(
                    run_ctx.stage_dir("10b-transcheck") / f"combined-{round_tag}.json",
                    t_report,
                )
            blocking = _trans_blocking_issues(t_report)
            run_ctx.mark_stage(
                "10b-transcheck",
                "ok" if not blocking else "failed",
                detail=f"verdict={t_report['verdict']} blocking={len(blocking)}",
            )
            return t_report

        if wanted("10b-transcheck") or wanted("10c-transrepair"):
            if translate_out is None:
                translate_out = run_ctx.load_stage_output("10a-translate")
            if resumed("10b-transcheck"):
                if run_ctx.stage_ok("10c-transrepair"):
                    repair_saved = run_ctx.load_stage_output("10c-transrepair")
                    for loc, loc_state in repair_saved.get("locales", {}).items():
                        if "page" in loc_state:
                            translate_out["locales"][loc] = loc_state["page"]
                transcheck_out = run_ctx.load_stage_output("10b-transcheck")
            else:
                if run_ctx.stage_ok("10c-transrepair"):
                    repair_saved = run_ctx.load_stage_output("10c-transrepair")
                    for loc, loc_state in repair_saved.get("locales", {}).items():
                        if "page" in loc_state:
                            translate_out["locales"][loc] = loc_state["page"]
                transcheck_out = run_transcheck_once(None)
                rounds = 0
                max_rounds = cfg.repair["translation_rounds"]
                stall_limit = cfg.repair["stall_rounds"]
                best = _severity_score(_trans_blocking_issues(transcheck_out))
                stalls = 0
                history_by_locale: dict[str, list[dict[str, Any]]] = {
                    loc: [] for loc in translate_out.get("locales", {})
                }
                while (
                    _trans_blocking_issues(transcheck_out)
                    and rounds < max_rounds
                    and stalls < stall_limit
                    and wanted("10c-transrepair")
                ):
                    blocking = _trans_blocking_issues(transcheck_out)
                    prev = _severity_score(blocking)
                    rounds += 1
                    tag = f"round-{rounds:02d}"
                    assert (
                        ground_truth is not None
                        and lesson is not None
                        and blocks is not None
                    )
                    run_ctx.mark_stage("10c-transrepair", "running")
                    log_event(
                        "factory.repair.round",
                        {"round": rounds, "issues_count": len(blocking)},
                        severity=Severity.INFO,
                        run_id=run_ctx.run_id,
                        stage="10c-transrepair",
                    )
                    translate_out, repaired_units, round_hist = (
                        transrepair.run_one_round(
                            cfg,
                            run_ctx,
                            llm,
                            ground_truth,
                            lesson,
                            blocks,
                            translate_out,
                            transcheck_out,
                            rounds,
                        )
                    )
                    for loc, entries in round_hist.items():
                        history_by_locale.setdefault(loc, []).extend(entries)
                    run_ctx.save_stage_output(
                        "10c-transrepair",
                        {
                            "locales": {
                                loc: {
                                    "page": translate_out["locales"][loc],
                                    "history": history_by_locale.get(loc, []),
                                }
                                for loc in translate_out["locales"]
                            },
                            "rounds": rounds,
                        },
                    )
                    run_ctx.mark_stage("10a-translate", "ok", detail="updated by 10c")
                    run_ctx.save_stage_output("10a-translate", translate_out)
                    run_ctx.mark_stage(
                        "10c-transrepair", "ok", detail=f"rounds={rounds}"
                    )
                    transcheck_out = run_transcheck_once(
                        tag, only_units_by_locale=repaired_units
                    )
                    now = _severity_score(_trans_blocking_issues(transcheck_out))
                    if now < best:
                        best, stalls = now, 0
                    else:
                        stalls += 1
                    print(
                        f"[10c-transrepair] round {rounds}/{max_rounds}: blocking "
                        f"score {prev} -> {now} (best {best}; no-progress streak "
                        f"{stalls}/{stall_limit})"
                    )

                optional_set = set(cfg.translation.get("optional_locales", []))
                remaining_required = _trans_blocking_issues(
                    transcheck_out, exclude_locales=optional_set
                )
                remaining_optional = [
                    i
                    for i in _trans_blocking_issues(transcheck_out)
                    if i.get("locale") in optional_set
                ]
                if remaining_optional and not remaining_required:
                    for issue in remaining_optional:
                        loc = str(issue["locale"])
                        bid = str(issue.get("block_id") or "")
                        fb_list = translate_out["locales"][loc].setdefault(
                            "fallback_blocks", []
                        )
                        if bid and bid not in fb_list:
                            fb_list.append(bid)
                    run_ctx.save_stage_output("10a-translate", translate_out)
                    run_ctx.mark_stage(
                        "10b-transcheck",
                        "ok",
                        detail="optional locale fallback_en applied",
                    )
                elif remaining_required:
                    log_event(
                        "factory.repair.exhausted",
                        {
                            "plateau": stalls >= stall_limit,
                            "cap_hit": rounds >= max_rounds,
                        },
                        severity=Severity.ERROR,
                        error_class=ErrorClass.REPAIR_EXHAUSTED,
                        run_id=run_ctx.run_id,
                        stage="10b-transcheck",
                    )
                    reason = (
                        f"progress plateaued: {stalls} consecutive recheck(s) with "
                        f"no improvement (best blocking score {best})"
                        if stalls >= stall_limit
                        else f"repair-round cap {max_rounds} reached"
                    )
                    raise StageError(
                        "10b-transcheck",
                        f"translation review still failing after {rounds} repair "
                        f"round(s) - {reason}: "
                        + "; ".join(
                            f"[{i.get('locale')}/{i.get('block_id')}] {i['message'][:180]}"
                            for i in remaining_required
                        )
                        + " - passing block checkpoints are kept in runs/ and "
                        "sources/cache/tm/: re-trigger the same chapter+class to "
                        "RESUME solely the failed block(s) with a fresh repair budget",
                        artifacts_dir=str(run_ctx.stage_dir("10b-transcheck")),
                    )

        if wanted("10d-transrender"):
            if translate_out is None:
                translate_out = run_ctx.load_stage_output("10a-translate")
            if (
                transcheck_out is None
                and (run_ctx.stage_dir("10b-transcheck") / "output.json").exists()
            ):
                transcheck_out = run_ctx.load_stage_output("10b-transcheck")
            if render_out is None:
                render_out = run_ctx.load_stage_output("06-render")
            if source_pack is None:
                source_pack = run_ctx.load_stage_output("01-locate")
            assert (
                source_pack is not None and lesson is not None and blocks is not None
            ), "10d-transrender requires 01-locate and 02-generate outputs"
            if not resumed("10d-transrender"):
                run_ctx.mark_stage("10d-transrender", "running")
                transrender_out = render.render_localized(
                    cfg,
                    run_ctx,
                    chapter,
                    source_pack,
                    lesson,
                    blocks,
                    render_out,
                    translate_out,
                    transcheck_out or {"locales": {}, "verdict": "pass"},
                )
                run_ctx.save_stage_output("10d-transrender", transrender_out)
                run_ctx.mark_stage(
                    "10d-transrender",
                    "ok",
                    detail=f"locales={list(transrender_out['locales'])}",
                )

        if wanted("11-link"):
            if render_out is None:
                render_out = run_ctx.load_stage_output("06-render")
            if not resumed("11-link"):
                run_ctx.mark_stage("11-link", "running")
                link_out = link.run(cfg, run_ctx, render_out)
                run_ctx.save_stage_output("11-link", link_out)
                run_ctx.mark_stage(
                    "11-link",
                    "ok",
                    detail=f"{link_out['course_count']} course(s) listed",
                )

        # ---- 12-narration: build-time read-aloud audio (C-051, GAP-015) ----
        # Runs only when ZIVON_NARRATION_ENABLED=true: narration is a bounded
        # credit spend (A-15), so it is opt-in per environment, never a
        # default side effect of generating a page. A per-block failure
        # degrades read-aloud to the INF-089 disabled copy - it never fails
        # the page that already passed every gate.
        if wanted("12-narration") and not resumed("12-narration"):
            run_ctx.mark_stage("12-narration", "running")
            narr_out = narration.run(cfg, run_ctx)
            run_ctx.save_stage_output("12-narration", narr_out)
            detail = (
                f"mode={narr_out['mode']} narrated={narr_out['narrated']} "
                f"failed={len(narr_out['failed'])} "
                f"credits={narr_out['credits']:.2f}"
                if narr_out.get("enabled")
                else "disabled"
            )
            run_ctx.mark_stage("12-narration", "ok", detail=detail)

        run_ctx.finish(ok=True, detail="pipeline complete")
        # Count the adopted draft, not the dict keys. A resume that only
        # rehydrates render metadata still reports the manifest's block count.
        if isinstance(blocks, dict):
            published_count = len(blocks.get("blocks", []))
        elif blocks is not None:
            published_count = len(blocks)
        elif render_out is not None:
            published_count = len(render_out.get("manifest", {}).get("blocks", {}))
        else:
            published_count = 0
        log_event(
            "factory.run.completed",
            {
                "stage_durations_present": bool(run_ctx.stage_durations()),
                "blocks_published": published_count,
            },
            latency_ms=int((time.monotonic() - run_t0) * 1000),
        )
        return {"run_id": run_ctx.run_id, "ok": True}

    except FactoryError as exc:
        run_ctx.mark_stage(
            getattr(exc, "stage_id", "pipeline"),
            "failed",
            detail=str(exc),
            reason_code=_reason_code_for(exc),
            error_class=_error_class_for(exc),
        )
        run_ctx.finish(ok=False, detail=str(exc))
        log_event(
            "factory.run.failed",
            {
                "failed_stage": getattr(exc, "stage_id", "pipeline"),
                "reason_code": _reason_code_for(exc),
            },
            error_class=_error_class_for(exc),
        )
        raise
