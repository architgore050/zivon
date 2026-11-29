"""Stage 08-fixloop: the Performance Engineer agent, back-and-forth.

Stage 07 hands the failing perf report here (the orchestrator routes a
fixable BudgetError instead of dying). Loop: hand the report + page specs +
previous attempts + current topic files + the LIVE design doctrine and its
lesson-page example (+ palette) to the model, apply its replacement
contents (topic-local files ONLY: page.js, page.css; index.html is
renderer-owned), re-lint, re-render the HTML shell, re-test.

(Since 2026-11-09 the fix plan may also carry corrected block specs under
"blocks" - content errors live in the specs and the renderer re-renders
the page body from them.)

Continuous improvement (founder decision 2026-11-06): the loop is
progress-aware. It keeps fixing while the failure count drops and stops at a
genuine plateau (repair.stall_rounds no-improvement rounds in a row) or the
generous perf.fix_rounds safety cap - never at a blind small count. A fix
that violates a hard lint or touches a renderer-owned file costs a ROUND: the
violation is fed into the next round's prompt so the fixer repairs its own
fix. Only a plateau/cap ends the stage, with the full history so a human can
look. The prompt guards the pedagogy: a perf fix may not delete or neuter
what the page teaches.

When stage 07 already passed, this stage verifies nothing new is broken and
returns immediately (rounds=0, no model call, no extra Chromium launch).
"""

from __future__ import annotations

import html as html_mod
import json
import shutil
from pathlib import Path
from typing import Any

from logging_manager import ErrorClass, log_event

from .artifacts import RunContext
from .config import Config
from .design import design_context, palette_text
from .errors import BudgetError
from .lint import lint_generated
from .llm import LLMClient
from .perf import _harness
from .schemas import FIX_PLAN

STAGE_ID = "08-fixloop"

FIXABLE = {"page.js", "page.css"}  # topic-local only; index.html is renderer-owned


def run(
    cfg: Config,
    run_ctx: RunContext,
    llm: LLMClient,
    render_out: dict[str, Any],
    initial_perf: dict[str, Any] | None = None,
    blocks: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """initial_perf: stage 07's topic-page report (or None when 08 is run
    standalone - then we measure once ourselves).
    blocks: the 04-draft output - the page specs the fix loop must preserve."""
    run_profile = _harness()
    profile_path = cfg.repo_path(cfg.perf["profile"])
    topic_dir = Path(render_out["topic_dir"])
    site = Path(render_out["site_dir"])
    topic_url = (topic_dir / "index.html").as_uri()

    report = (
        initial_perf
        if initial_perf is not None
        else run_profile(topic_url, profile_path)
    )
    history = [{"round": 0, "perf": report}]
    if report["pass"]:
        # Stage 07 just measured this exact page and it passed (or our own
        # standalone measurement passed): nothing to fix.
        _finish(cfg, run_ctx, history, topic_dir, site, ok=True)
        return {"rounds": 0, "history": history, "pass": True, "page": blocks}

    cap = cfg.perf["fix_rounds"]
    stall_limit = cfg.repair["stall_rounds"]
    best = len(report["failures"])
    stalls = 0
    current_blocks = blocks
    specs = _specs_text(current_blocks)
    attempts: list[str] = []
    round_no = 0

    while best > 0 and round_no < cap and stalls < stall_limit:
        round_no += 1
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
                        cfg,
                        report,
                        current_files,
                        round_no,
                        cap,
                        specs,
                        attempts,
                    ),
                },
            ],
            FIX_PLAN,
            "fix_plan",
        )

        run_ctx.write_json(
            run_ctx.stage_dir(STAGE_ID) / f"round-{round_no:02d}-plan.json", plan
        )

        rejected, merged = _apply_plan(topic_dir, plan, current_blocks)
        if merged is not None:
            current_blocks = merged
            specs = _specs_text(current_blocks)
        _rebuild_html_if_needed(cfg, render_out, topic_dir, current_blocks)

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
        hits = lint_generated(js, css, html_text)
        if rejected or hits:
            # The fix itself failed a hard check (2026-11-06): this consumes a
            # ROUND, not the run - the violation is fed into the next round's
            # prompt so the fixer repairs its own fix.
            if rejected:
                attempts.append(
                    f"round {round_no}: REJECTED - {'; '.join(rejected)}; only "
                    "page.js and page.css may change"
                )
            if hits:
                attempts.append(
                    f"round {round_no}: your fix violated hard lints: "
                    + "; ".join(hits)[:240]
                    + " - repair your own fix first"
                )
            history.append(
                {"round": round_no, "lint_hits": hits, "rejected_files": rejected}
            )
            print(
                f"[08-fixloop] round {round_no}/{cap}: the fix failed hard "
                "checks -> the next round repairs its own fix"
            )
            continue

        prev = best
        report = run_profile(topic_url, profile_path)
        history.append({"round": round_no, "perf": report})
        now = len(report["failures"])
        if now < best:
            best, stalls = now, 0
        else:
            stalls += 1
        log_event(
            "factory.repair.round",
            {"round": round_no, "issues_count": now},
            run_id=run_ctx.run_id,
            stage=STAGE_ID,
        )
        attempts.append(
            f"round {round_no}: {plan['analysis'][:240]} -> "
            + ("pass" if report["pass"] else "; ".join(report["failures"])[:240])
        )
        print(
            f"[08-fixloop] round {round_no}/{cap}: failures {prev} -> {now} "
            f"(best {best}; no-progress streak {stalls}/{stall_limit})"
        )
        if report["pass"]:
            _finish(cfg, run_ctx, history, topic_dir, site, ok=True)
            return {
                "rounds": round_no,
                "history": history,
                "pass": True,
                "page": current_blocks,
            }

    _finish(cfg, run_ctx, history, topic_dir, site, ok=False)
    log_event(
        "factory.repair.exhausted",
        {"plateau": stalls >= stall_limit, "cap_hit": round_no >= cap},
        run_id=run_ctx.run_id,
        stage=STAGE_ID,
        error_class=ErrorClass.REPAIR_EXHAUSTED,
    )
    reason = (
        f"progress plateaued: {stalls} consecutive retest(s) with no improvement "
        f"(best {best} failure(s) standing)"
        if stalls >= stall_limit
        else f"fix-round cap {cap} reached"
    )
    raise BudgetError(
        STAGE_ID,
        f"performance budgets still missed after {round_no} fix rounds ({reason}): "
        + "; ".join(report["failures"])
        + " - human review required (full history in the stage artifacts); "
        "re-trigger the same chapter+class to RESUME with a fresh fix budget.",
        artifacts_dir=str(run_ctx.stage_dir(STAGE_ID)),
        fixable=False,
    )


def _apply_plan(
    topic_dir: Path, plan: dict[str, Any], blocks: dict[str, Any] | None = None
) -> tuple[list[str], dict[str, Any] | None]:
    """Apply the plan's topic-local files; renderer-owned files are skipped
    and reported back (the model is told next round, not killed now).
    When the plan carries corrected block specs (content errors live in
    specs, not in code), merge them into `blocks` by id — the harness
    re-renders the page body from the merged specs, so index.html still has
    exactly one writer — and return the merged draft for the model to
    re-review against. Simulation blocks are excluded (their behavior is
    page.js draw code, owned by 05; spec edits there would desync the page).

    Returns (rejected_violations, merged_blocks_or_None). `rejected`
    entries are complete violation sentences for the next round's feedback.
    """
    from .agents import merge_blocks  # same merge as 04-repair (by id)

    rejected: list[str] = []
    files = dict(plan.get("files", {}))
    rejected_files = sorted(set(files) - FIXABLE)
    for name in rejected_files:
        files.pop(name)
    for name, content in files.items():
        (topic_dir / name).write_text(content, encoding="utf-8")
    if rejected_files:
        rejected.append(
            f"your fix tried to modify renderer-owned file(s) {', '.join(rejected_files)}"
            " - only page.js and page.css may change"
        )
    merged: dict[str, Any] | None = None
    corrections = plan.get("blocks") or []
    if corrections:
        if blocks is None:
            rejected.append(
                "your fix returned corrected blocks but no draft blocks were "
                "available to merge them into - resubmit as page.js/page.css"
            )
        else:
            by_id = {b["id"]: b for b in blocks["blocks"]}
            sim_ids = sorted(
                {
                    b["id"]
                    for b in corrections
                    if by_id.get(b["id"], {}).get("type") == "simulation"
                }
            )
            accepted = [
                b
                for b in corrections
                if b.get("type") != "simulation" and b["id"] not in sim_ids
            ]
            if sim_ids:
                rejected.append(
                    f"your fix re-specified simulation block(s) {', '.join(sim_ids)}"
                    " - simulation specs are owned by 05-interactive; fix sims"
                    " as page.js draw code"
                )
            if accepted:
                merged = merge_blocks(blocks, accepted)
    return rejected, merged


def _body_from_blocks(
    render_out: dict[str, Any], blocks: dict[str, Any]
) -> tuple[str, bool]:
    """Render the body from block specs, preserving the page's section map.

    The draw metadata is resolved in ONE place (06-render) and written into
    manifest v2; a repair round must reproduce the same structure instead of
    re-deriving it. A block's EXPLICIT `section_id` wins (issue #118): a
    teaching block a fix round appended under a declared section is rendered
    under THAT section - never silently inherited by reader order into
    whichever section happens to be open where the id sits. The manifest's
    block map is the fallback for raw specs that carry no section_id, and a
    block neither declares nor the map knows inherits the open section (the
    renderer's reader-order rule) so the page stays addressable.

    Returns (body_html, structured). `structured` is False for a pre-P1
    manifest: that page had no wrappers, so a flat body is what 06 emitted.
    """
    from . import sections as section_map
    from .render import _render_block, _render_body

    manifest = render_out.get("manifest") or {}
    section_ids = [
        str(entry["id"]) for entry in manifest.get("sections", []) if entry.get("id")
    ]
    block_map = manifest.get("blocks") or {}
    chapter_key = str(manifest.get("chapter_id") or "")
    if not section_ids or not block_map or not chapter_key:
        return ("\n".join(_render_block(b) for b in blocks["blocks"]), False)

    by_block: dict[str, str] = {}
    current = section_ids[0]
    for block in blocks["blocks"]:
        declared = str(block.get("section_id") or "")
        if declared not in section_ids:
            # An invalid explicit id must not override the renderer's resolved
            # ownership. Prefer the refreshed manifest's block map, then fall
            # back to reader order exactly as the renderer does.
            mapped = str(
                (block_map.get(str(block["id"])) or {}).get("section_id") or ""
            )
            declared = mapped if mapped in section_ids else ""
        if declared in section_ids:
            current = declared
        by_block[str(block["id"])] = current
    enriched = section_map.apply_metadata(
        blocks["blocks"],
        section_map.SectionOwnership(by_block=by_block, authored=0, derived=0),
        chapter_key,
    )
    lesson = {"sections": [{"id": sid} for sid in section_ids]}
    return (_render_body(lesson, enriched, chapter_key), True)


def _rebuild_html_if_needed(
    cfg: Config,
    render_out: dict[str, Any],
    topic_dir: Path,
    blocks: dict[str, Any] | None = None,
) -> None:
    """index.html is renderer-owned; after a fix round, re-emit it so the
    page.js/page.css script/link tags match the files that actually exist.

    When `blocks` is given, the page body is RE-RENDERED from the current
    block specs (the same renderer path 06-render used) instead of
    re-extracting the old body: corrected diagram geometry comes from the
    corrected specs, and re-wrapping the old body would carry the old
    broken content forward forever (the certified 2026-11-09 plateau: the
    fixer changed page.js but index.html kept the wrong SVGs, so the
    reviewer never saw progress). The rebuild goes through
    `render._render_body`, so the `<section class="zn-section">` wrappers and
    the `data-block-type` / `data-concept-id` hooks of manifest v2 survive a
    repair round (P1, 2026-11-16): re-emitting a flat body would leave the
    page disagreeing with its own block -> section map. When `blocks` is None
    the body is re-extracted after first stripping every nested shell layer.
    """
    from .render import _page_html  # renderer owns the template

    html_path = topic_dir / "index.html"
    old = html_path.read_text(encoding="utf-8")
    title = render_out["manifest"]["title"]
    course_id = render_out["manifest"]["course_id"]
    structured = False
    if blocks is not None:
        body, structured = _body_from_blocks(render_out, blocks)
    else:
        # Fallback (callers without blocks): re-extract the body and
        # normalize any already-nested page first. A page rebuilt by
        # older code carries the shell repeatedly (H H H.. BODY G..G F..F):
        # the real body sits after the LAST header close and before the
        # FIRST glossary, so this collapses every layer at once.
        start = old.index('<main class="zn-page">') + len('<main class="zn-page">')
        end = old.index("</main>")
        inner = old[start:end]
        head_end = inner.rindex("</header>") + len("</header>")
        tail_start = inner.index('<section class="zn-glossary">')
        body = inner[head_end:tail_start]
    has_js = (topic_dir / "page.js").exists()
    has_css = (topic_dir / "page.css").exists()
    new_html = _page_html(
        cfg,
        {
            "title": title,
            "objectives": _extract_objectives(old),
            "glossary": _extract_glossary(old),
        },
        body,
        render_out["manifest"]["topic_slug"],
        course_id,
        has_page_js=has_js,
        has_page_css=has_css,
    )
    # Belt and braces: the shell must appear exactly once. A rebuild that
    # silently nests/joins pages is worse than a loud failure.
    for marker in (
        '<header class="zn-lang-bar">',
        '<header class="zn-header">',
        '<section class="zn-glossary">',
        '<footer class="zn-footer">',
    ):
        if new_html.count(marker) != 1:
            raise RuntimeError(
                "fixloop rebuild produced a malformed page: "
                f"{marker!r} appears {new_html.count(marker)} times (expected exactly 1)"
            )
    if structured:
        # The renderer's public interface (P1): a re-emitted body must still
        # carry every block's type/concept/section hooks, or the page stops
        # being addressable by the drawer, the tutor anchor and the eval
        # checkers. Loud, like the shell check above.
        from .hooks import hook_issues

        hook_problems = hook_issues(new_html)
        if hook_problems:
            raise RuntimeError(
                "fixloop rebuild broke the renderer hook contract: "
                + "; ".join(hook_problems)
            )
    html_path.write_text(new_html, encoding="utf-8")
    # copy into the staging landing tree as well
    site_topic = (
        Path(render_out["site_dir"])
        / "courses"
        / course_id
        / render_out["manifest"]["topic_slug"]
    )
    if site_topic != topic_dir:
        shutil.copy2(html_path, site_topic / "index.html")
        for name in ("page.js", "page.css"):
            src = topic_dir / name
            if src.exists():
                shutil.copy2(src, site_topic / name)


def _strip_tags(text: str) -> str:
    """Drop markup and decode entities, so re-rendering escapes exactly once."""
    import re

    return html_mod.unescape(re.sub(r"<[^>]+>", "", text)).strip()


def _extract_objectives(html_text: str) -> list[str]:
    import re

    block = re.search(r'<ul class="zn-objectives">(.*?)</ul>', html_text, re.DOTALL)
    if not block:
        return ["(objectives unavailable)"]
    return [
        _strip_tags(li)
        for li in re.findall(r"<li>(.*?)</li>", block.group(1), re.DOTALL)
    ]


def _extract_glossary(html_text: str) -> list[dict[str, str]]:
    import re

    block = re.search(
        r'<section class="zn-glossary">(.*?)</section>', html_text, re.DOTALL
    )
    if not block:
        return [{"term": "n/a", "definition": "n/a"}]
    pairs = re.findall(r"<dt>(.*?)</dt><dd>(.*?)</dd>", block.group(1), re.DOTALL)
    if not pairs:
        return [{"term": "n/a", "definition": "n/a"}]
    return [{"term": _strip_tags(t), "definition": _strip_tags(d)} for t, d in pairs]


def _specs_text(blocks: dict[str, Any] | None) -> str:
    """What the page must STILL do after a perf fix: the simulation specs."""
    if not blocks:
        return "(specs unavailable: preserve the page's teaching behaviour)"
    lines = []
    for b in blocks.get("blocks", []):
        if b["type"] == "simulation":
            s = b["spec"]
            controls = (
                ", ".join(
                    f"{c.get('id')} ({c.get('min')}..{c.get('max')})"
                    for c in s.get("controls", [])
                )
                or "none (animation)"
            )
            lines.append(
                f'- {b["id"]} "{s.get("title")}": goal: {s.get("learning_goal")}; '
                f"shows: {s.get('default_behaviour')}; controls: {controls}"
            )
    return "\n".join(lines) or "(no simulations on this page)"


def _system() -> str:
    return (
        "[ZIVON STAGE: 08-fixloop] You are the Performance Engineer agent. A generated study "
        "page missed its performance budget on weak-hardware simulation (Chromium under CPU "
        "throttling and core pinning, simulating a low-end Android phone).\n"
        "RULES:\n- Return exactly ONE JSON object.\n"
        "- You may only replace page.js and page.css contents; never reference external "
        "resources; never use eval/Function/fetch/import.\n"
        "- The page must still TEACH after your fix: every simulation keeps its spec's "
        "learning_goal, default_behaviour and controls. Do not delete or neuter required "
        "behaviour to gain speed; if the only way to meet the budget is to remove required "
        "behaviour, say so in analysis instead of doing it.\n"
        "- Prefer fixing JS hot paths: avoid per-frame allocations, avoid layout thrash, "
        "cache 2d context state, reduce draw complexity.\n"
    )


def _user_msg(
    cfg: Config,
    report: dict[str, Any],
    files: dict[str, str],
    round_no: int,
    rounds: int,
    specs: str,
    attempts: list[str],
) -> str:
    measurements = json.dumps(
        {
            "budgets": report.get("budgets", {}),
            "failures": report["failures"],
            "measured": report["measured"],
        },
        indent=1,
    )
    files_text = (
        "\n\n".join(f"=== {name} ===\n{content}" for name, content in files.items())
        or "(no topic files yet)"
    )
    attempts_text = "\n".join(f"- {a}" for a in attempts) or "- (none yet)"
    return (
        f"ROUND {round_no} of {rounds}.\n\n"
        f"PERF REPORT (budgets vs measured):\n{measurements}\n\n"
        f"PAGE SPECS (what the page must still do after your fix):\n{specs}\n\n"
        f"PREVIOUS ATTEMPTS (do not repeat a failed fix unchanged):\n{attempts_text}\n\n"
        f"CURRENT TOPIC FILES:\n{files_text}\n\n"
        "DESIGN DOCTRINE + LESSON-PAGE EXAMPLE (the visual language of this "
        "page - this is a PERFORMANCE fix: keep the look exactly, optimize the "
        "code, do not redesign or restyle):\n"
        + design_context(cfg, with_examples=True)
        + "\n\nPALETTE (exact values from the page stylesheet; use these, "
        "invent nothing):\n"
        + palette_text(cfg)
        + '\n\nReturn {"analysis": "what is slow and why", "files": {"page.js": '
        '"<full new content>", "page.css": "<full new content or omit>"}}. Omit files '
        "you do not change. File contents must be complete replacements."
    )


def _finish(
    cfg: Config,
    run_ctx: RunContext,
    history: list,
    topic_dir: Path,
    site: Path,
    ok: bool,
) -> None:
    run_ctx.write_json(run_ctx.stage_dir(STAGE_ID) / "history.json", history)
    if ok:
        # sync final files into the staging site copy
        manifest = json.loads((topic_dir / "manifest.json").read_text(encoding="utf-8"))
        course_id = manifest["course_id"]
        slug = manifest["topic_slug"]
        site_topic = site / "courses" / course_id / slug
        if site_topic != topic_dir:
            for name in ("index.html", "page.js", "page.css", "manifest.json"):
                src = topic_dir / name
                if src.exists():
                    shutil.copy2(src, site_topic / name)
