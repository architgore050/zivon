"""Stage 10-reviewfix: the code catcher for the Code Reviewer's verdict.

Graph v2 routing: when 09-review fails, the run does NOT die and the
pipeline is NOT re-run - the reviewer's fatal/major findings come here (the
fixer paired with that gate). The model returns complete replacement
contents for topic-local files ONLY (page.js, page.css; index.html is
renderer-owned - same rule as 08-fixloop). Since 2026-11-09 it may also
return corrected BLOCK specs under "blocks" (drawn-geometry errors live in
the block specs, which the renderer re-renders index.html from); the
harness merges them by id and threads the corrected draft back through
09-review. The fixer receives the LIVE design doctrine + lesson-page
example + palette so its fixes land on the page's visual language. After
each round the stage re-lints everything, re-renders the HTML body from
the current block specs, re-emits the index.html tags and re-measures perf
(a code fix must not break the perf budget), and 09-review re-reviews.

Continuous improvement (founder decision 2026-11-06): a fix that violates a
hard lint, touches a renderer-owned file, or regresses the perf budget does
NOT kill the run - it is recorded and returned, and the NEXT fix round
receives that exact failure as its assignment (repair its own fix). The
orchestrator's progress-aware loop (repair.code_rounds cap + stall detection)
decides when a human is really needed.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from logging_manager import log_event

from . import checks, numeric, syllabus
from .artifacts import RunContext
from .config import Config
from .design import design_context, palette_text
from .fixloop import FIXABLE, _apply_plan, _rebuild_html_if_needed, _specs_text
from .lint import lint_generated
from .llm import LLMClient
from .perf import _harness
from .schemas import FIX_PLAN

STAGE_ID = "10-reviewfix"


def _merged_draft_rule_issues(
    run_ctx: RunContext,
    blocks: dict[str, Any],
    ground_truth: dict[str, Any],
) -> list[dict[str, Any]]:
    """The deterministic rule suite on the MERGED draft (issue #118 review
    follow-up, major). The earlier drafts already passed these rules
    (02-generate's retry loop, 03-check's gate), so a fatal/major finding here
    is attributable to THIS round's fix - it becomes the next round's
    assignment, exactly like a lint hit.

    lesson/source_pack load from the run artifacts. A partial run that lacks
    them is checked with the rules that do not need them and the skip is
    printed loudly - coverage is never silently disabled."""
    try:
        lesson = run_ctx.load_stage_output("02-generate")["lesson"]
    except Exception:  # noqa: BLE001 - partial runs rebuild from the manifest
        lesson = None
    try:
        source_pack = run_ctx.load_stage_output("01-locate")
    except Exception:  # noqa: BLE001 - partial run without locate is normal
        source_pack = None
    if lesson is not None and source_pack is not None:
        report = checks.run_all_rules(
            blocks["blocks"], lesson, ground_truth, source_pack
        )
        return list(report["rule_issues"])
    missing = [
        name
        for name, value in (("lesson", lesson), ("source_pack", source_pack))
        if value is None
    ]
    print(
        f"[{STAGE_ID}] partial run without {', '.join(missing)}: the merged "
        "draft is checked with the rules that need neither (rule_section_ids, "
        "rule_self_containment and rule_numbers are skipped; the full suite "
        "runs on a real pipeline round)"
    )
    # Without the source pack the allowed-source id set collapses to
    # {"ncert"}, so the provenance half of the citations rule would
    # false-positive every citation of the chapter's real book id; the
    # no-citations and unknown-claim halves still apply.
    partial_citations = [
        i
        for i in checks.rule_citations(blocks["blocks"], ground_truth, {})
        if "is not in the source pack" not in i["message"]
    ]
    return (
        checks.rule_shapes(blocks["blocks"])
        + checks.rule_answer_keys(blocks["blocks"])
        + partial_citations
        + checks.rule_diagram_svg(blocks["blocks"])
        + list(numeric.recompute_blocks(blocks["blocks"])["issues"])
    )


def run(
    cfg: Config,
    run_ctx: RunContext,
    llm: LLMClient,
    render_out: dict[str, Any],
    review_report: dict[str, Any],
    ground_truth: dict[str, Any],
    blocks: dict[str, Any],
    round_tag: str,
    extra_feedback: list[str] | None = None,
    concept_map: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """extra_feedback: a previous round's own failure (lint hits / perf
    regression) that this round must repair FIRST (errors-as-context).

    concept_map: the current EFFECTIVE section -> curated-concept map this
    round (default keep previous; the model may return a corrected
    `concept_map`, which the orchestrator threads back in)."""
    topic_dir = Path(render_out["topic_dir"])
    site = Path(render_out["site_dir"])
    history_path = run_ctx.stage_dir(STAGE_ID) / "history.json"
    history: list[dict[str, Any]] = (
        json.loads(history_path.read_text(encoding="utf-8"))
        if history_path.exists()
        else []
    )

    current_files = {
        name: (topic_dir / name).read_text(encoding="utf-8")
        for name in sorted(FIXABLE)
        if (topic_dir / name).exists()
    }
    plan = llm.call(
        STAGE_ID,
        [
            {"role": "system", "content": _system()},
            {
                "role": "user",
                "content": _user_msg(
                    review_report,
                    current_files,
                    render_out,
                    ground_truth,
                    blocks,
                    cfg,
                    extra_feedback=extra_feedback,
                    concept_map=concept_map,
                ),
            },
        ],
        FIX_PLAN,
        "review_fix_plan",
        round_tag=round_tag,
    )

    log_event(
        "factory.repair.round",
        {
            "round": int(round_tag.rsplit("-", 1)[-1]) if round_tag else 0,
            "issues_count": len(review_report["issues"]),
        },
        run_id=run_ctx.run_id,
        stage=STAGE_ID,
    )

    files = dict(plan.get("files", {}))
    rejected = sorted(set(files) - FIXABLE)
    for name in rejected:
        files.pop(name)  # renderer-owned files are untouchable, always
    lint_hits = (
        [
            (
                f"your fix tried to modify renderer-owned file(s): {', '.join(rejected)} "
                "- only page.js and page.css may change"
            )
        ]
        if rejected
        else []
    )
    for name, content in files.items():
        (topic_dir / name).write_text(content, encoding="utf-8")
    _rebuild_html_if_needed(cfg, render_out, topic_dir)

    rejected, merged_blocks = _apply_plan(topic_dir, plan, blocks)
    lint_hits = [*rejected]
    if merged_blocks is not None:
        blocks = merged_blocks
        # Manifest refresh (issue #118): the merged draft is the page's truth.
        # The manifest sections/block map/counts/content hash are re-derived
        # from the merged specs (explicit section_id honored) and persisted to
        # manifest.json + the in-memory render_out BEFORE the page rebuild, so
        # the rebuild, the next re-review and the staging sync all judge the
        # page the manifest actually describes.
        from .render import refresh_manifest  # local: renderer owns the manifest

        try:
            lesson = run_ctx.load_stage_output("02-generate")["lesson"]
        except Exception:  # noqa: BLE001 - partial runs rebuild from the manifest
            lesson = None
        refreshed = refresh_manifest(render_out, blocks, lesson)
        (topic_dir / "manifest.json").write_text(
            json.dumps(refreshed, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        render_out["manifest"] = refreshed
        # Keep the resumable render artifact coherent with the corrected
        # draft. A filtered 09/10 resume otherwise loads this stale manifest
        # while _preferred_blocks loads the corrected page.
        run_ctx.save_stage_output("06-render", render_out)
    _rebuild_html_if_needed(cfg, render_out, topic_dir, blocks)
    if merged_blocks is not None:
        # Hook check AFTER the rebuild: every block of the merged draft must be
        # addressable in the page the rebuild just emitted (id + manifest-v2
        # hooks); a missing hook means the page and its manifest disagree.
        html_after = (topic_dir / "index.html").read_text(encoding="utf-8")
        missing_hooks = [
            b["id"] for b in blocks["blocks"] if f'id="{b["id"]}"' not in html_after
        ]
        if missing_hooks:
            lint_hits.append(
                f"the rebuilt page is missing the rendered hook(s) for block(s) "
                f"{missing_hooks} - the manifest and the page disagree; re-emit "
                "the body from your corrected specs"
            )
        from .hooks import hook_issues

        lint_hits.extend(hook_issues(html_after, render_out["manifest"]))
        # Full deterministic rule suite on the MERGED draft (issue #118
        # review follow-up, major): the fixer's corrections are page content
        # like any other - an uncited teaching block or a broken answer key
        # must cost the fix round exactly as it would at 03-check, not pass
        # because only the diagram rule looked at the fix. Fatal/major
        # findings are the next round's assignment (errors-as-context);
        # minors ride along without failing the round.
        lint_hits.extend(
            i["message"]
            for i in _merged_draft_rule_issues(run_ctx, blocks, ground_truth)
            if i["severity"] in ("fatal", "major")
        )

    # Files this plan wrote (renderer-owned names were dropped by _apply_plan,
    # same filter as before); used for the history's files_changed.
    files = {
        name: content
        for name, content in plan.get("files", {}).items()
        if name in FIXABLE
    }

    # Re-lint everything that changed, plus the html that embeds them.
    html_text = (topic_dir / "index.html").read_text(encoding="utf-8")
    js = (
        (topic_dir / "page.js").read_text(encoding="utf-8")
        if (topic_dir / "page.js").exists()
        else ""
    )
    css = (
        (topic_dir / "page.css").read_text(encoding="utf-8")
        if (topic_dir / "page.css").exists()
        else ""
    )
    lint_hits.extend(lint_generated(js, css, html_text))

    # A code fix must not break the perf budget the page already passed - but
    # a lint-violating round re-measures nothing: its own failure is already
    # the next round's assignment (2026-11-06: failures feed back, they do not
    # kill the run).
    if lint_hits:
        perf_after = {
            "pass": False,
            "failures": [
                "perf re-measure skipped: this round's fix violated hard lints"
            ],
        }
    else:
        run_profile = _harness()
        profile_path = cfg.repo_path(cfg.perf["profile"])
        topic_url = (topic_dir / "index.html").as_uri()
        perf_report = run_profile(topic_url, profile_path)
        perf_after = {"pass": perf_report["pass"], "failures": perf_report["failures"]}

    history.append(
        {
            "round": round_tag,
            "analysis": plan["analysis"],
            "files_changed": sorted(files),
            "lint_hits": lint_hits,
            "perf_after_fix": perf_after,
        }
    )
    run_ctx.write_json(history_path, history)

    # Sync only CLEAN fixes into the staging site copy (same dirs as
    # 08-fixloop): an intermediate that violates lint or perf never creeps
    # toward the served site.
    if not lint_hits and perf_after["pass"]:
        manifest = json.loads((topic_dir / "manifest.json").read_text(encoding="utf-8"))
        site_topic = site / "courses" / manifest["course_id"] / manifest["topic_slug"]
        if site_topic != topic_dir:
            for name in ("index.html", "page.js", "page.css", "manifest.json"):
                src = topic_dir / name
                if src.exists():
                    (site_topic / name).write_text(
                        src.read_text(encoding="utf-8"), encoding="utf-8"
                    )

    return {
        "rounds": len(history),
        "history": history,
        "analysis": plan["analysis"],
        "lint_hits": lint_hits,
        "perf_after_fix": perf_after,
        # Spec corrections merged during this run (2026-11-09): the
        # orchestrator threads them back into the page draft (09-review's
        # next round and 06-render see the corrected specs), and a resume
        # loads them as the page. None when the fix was code-only.
        "page": blocks,
        # Concept-map sync (optional): a corrected section -> curated-concept
        # map returned by the fixer. The orchestrator makes it the EFFECTIVE
        # map for the next round's re-review and persists it on final pass.
        # None when the fix did not change the map (default keep previous).
        "concept_map": plan.get("concept_map"),
    }


def _system() -> str:
    return (
        "[ZIVON STAGE: 10-reviewfix] You are the Code Repair agent in the Zivon content "
        "factory. The Code Reviewer rejected the final page; you fix exactly what it "
        "flagged.\n"
        "RULES:\n- Return exactly ONE JSON object.\n"
        "- You may only replace page.js and page.css contents; never reference external "
        "resources; never use eval/Function/fetch/import.\n"
        "- A defect in BLOCK CONTENT (wrong diagram geometry, a caption contradicting "
        "its claim, wrong numbers/spec fields) cannot be fixed in code: return the "
        'corrected FULL block objects under "blocks" (id, type, spec, citations '
        "unchanged unless the finding says otherwise). The renderer will re-draw the "
        "page body from your corrected specs. Do NOT re-specify simulation blocks - "
        "simulation behaviour is page.js draw code, fix it there.\n"
        "- Corrected blocks are page content: they must pass the same deterministic "
        "rules as the draft (every text/worked_example/check/reveal block cites at "
        "least one ground-truth claim; check answers match their options).\n"
        "- The page must still TEACH: every block spec stays implemented, every "
        "simulation keeps its learning_goal, default_behaviour and controls, and the "
        "drawn behaviour must keep matching the CITED FACTS.\n"
        "- CONCEPT MAP (fatal `concept_map` findings): every section must be "
        "mapped in `concept_map` and every curated syllabus concept must own a "
        "section that actually TEACHES it. Sections are renderer-owned: you "
        "cannot add or remove them, so repair a missing or orphaned concept by "
        "pointing an EXISTING section at it in `concept_map` and adding or "
        "extending real teaching blocks under that section (new block ids are "
        "appended to the draft) - include the concept's check keywords from "
        "the finding in the block text. A rewording, or dropping the concept "
        "or its blocks, is not a repair. Never drop a section, never invent an "
        "unknown concept id, never leave a curated concept orphaned (no mapped "
        "section), never point a section at a concept it does not teach. "
        "`concept_map` keys are current lesson section ids; values are curated "
        "concept ids from the list below. Return `concept_map` (full corrected "
        "map) only when you change the map; omit it to keep the previous map. "
        "Never weaken the check.\n"
        "- Fix the flagged issues; do not restyle the page or rewrite what was not flagged.\n"
    )


def _user_msg(
    report: dict[str, Any],
    files: dict[str, str],
    render_out: dict[str, Any],
    ground_truth: dict[str, Any],
    blocks: dict[str, Any],
    cfg: Config,
    extra_feedback: list[str] | None = None,
    concept_map: dict[str, Any] | None = None,
) -> str:
    from .review import _facts_text  # same facts view the reviewer used

    # Continuous improvement (2026-11-06): if a previous round's own fix broke
    # a lint or the perf budget, repairing that regression is THIS round's
    # first assignment - the fixer repairs its own fix.
    feedback_block = (
        "REPAIR YOUR OWN LAST FIX FIRST (it failed these checks; undo/fix that "
        "before the reviewer findings):\n"
        + "\n".join(f"- {f}" for f in extra_feedback)
        + "\n\n"
        if extra_feedback
        else ""
    )
    issues = [
        i for i in report.get("issues", []) if i["severity"] in ("fatal", "major")
    ]
    issue_lines = "\n".join(
        f"- [{i['severity']}{('/' + i['category']) if i.get('category') else ''}] "
        f"block {i.get('block_id', '(page level)')}: {i['message']}"
        for i in issues
    )
    files_text = (
        "\n\n".join(f"=== {name} ===\n{content}" for name, content in files.items())
        or "(no topic files yet)"
    )
    manifest = render_out.get("manifest") or {}
    # Canonical chapter resolution (issue #118): the fixer must see the REAL
    # curated vocabulary - the renderer's truncated chapter_id can carry none.
    ch = syllabus.resolve_chapter(
        cfg,
        str((manifest.get("chapter") or {}).get("title") or ""),
        manifest.get("class"),
    )
    curated = syllabus.curated_concept_ids(cfg, ch["chapter_id"]) if ch else []
    concept_records = syllabus.curated_concepts(cfg, ch["chapter_id"]) if ch else []
    concept_lines = "\n".join(
        f"- {c['concept_id']}: {c['title']}"
        + (f" - {c['description']}" if c["description"] else "")
        for c in concept_records
    )
    concept_map_block = (
        "\n\nCONCEPT MAP IN EFFECT (section id -> curated concept id; keys must "
        "match current section ids; every curated concept below must own at "
        "least one section; no unknown ids):\n"
        + json.dumps(concept_map or {}, ensure_ascii=False, sort_keys=True)
        + "\nCurated concept ids for this chapter: "
        + (", ".join(curated) if curated else "(none found)")
        + (
            "\nCurated concepts the mapped sections must TEACH (title - "
            "description; a teaching block you add must genuinely carry this "
            "material, with the concept's check keywords in its text):\n"
            + concept_lines
            if concept_lines
            else ""
        )
    )
    return (
        feedback_block
        + "REVIEWER FINDINGS TO FIX:\n"
        + issue_lines
        + "\n\nBLOCK SPECS (what the page must implement):\n"
        + _specs_text(blocks)
        + "\n\nFULL BLOCK JSON (specs the HTML already renders - do not contradict it):\n"
        + json.dumps(blocks["blocks"], indent=1, ensure_ascii=False)
        + "\n\nCITED FACTS (the drawn behaviour must keep matching these):\n"
        + _facts_text(ground_truth)
        + "\n\nMANIFEST:\n"
        + json.dumps(render_out["manifest"], indent=2, ensure_ascii=False)
        + "\n\nCURRENT TOPIC FILES:\n"
        + files_text
        + "\n\nDESIGN DOCTRINE + LESSON-PAGE EXAMPLE (the visual language of "
        "this page - fix the flagged issues TOWARD this reference; never "
        "restyle what was not flagged, and a style fix must land on this "
        "language):\n"
        + design_context(cfg, with_examples=True)
        + "\n\nPALETTE (exact values from the page stylesheet; use these, "
        "invent nothing):\n"
        + palette_text(cfg)
        + concept_map_block
        + '\n\nReturn {"analysis": "what each flagged issue was and how your fix '
        'resolves it", "files": {"page.js": "<full new content>", "page.css": '
        '"<full new content>"}}. Omit files you do not change; contents must be '
        "complete replacements. Only for BLOCK-CONTENT findings: add "
        '"blocks": [<corrected full block objects>]. '
        'Only for CONCEPT_MAP findings: add "concept_map": <full corrected '
        "section -> curated-concept map>; omit it to keep the previous map."
    )
