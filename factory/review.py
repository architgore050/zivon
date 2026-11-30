"""Stage 09-review: the Code Reviewer agent - TWO bounded model calls + a final static pass.

The split (2026-11-08 founder decision, after repeated 09-review thinking
loops): one giant call asked a single model to hold block specs + cited facts
+ manifest + all page files + the design doctrine + its lesson example and
self-plan a whole review. Even with the bounded six-step procedure (same day,
earlier attempt) the call thought 24k-130k tokens before answering and the
09<->10 catcher loop plateaued on it. The task is now two smaller calls, each
carrying only the context its checks need:

- 09-review-facts  - the page's TRUTH: answer keys, contradictions of the
  CITED FACTS, simulations' DRAWN behaviour, HTML-vs-JS value inconsistencies.
  Context: block specs + cited facts + final files. No doctrine, no example.
- 09-review-design - the page's VISUAL USABILITY: doctrine compliance, frame
  law, usability/access, plus a general RENDERING SWEEP - judging what a
  learner would see (labels vs what is drawn, clipped text, broken canvases,
  animations contradicting captions), not just comparison against the doctrine
  example. Context: compact block inventory + final files + doctrine + example.
  No full specs, no facts list.

The verdict is computed by the HARNESS (fail iff any fatal issue - the rule
that used to be prompt prose is now code), and each call outputs issues only.
Every issue carries a category; all of them land in the run's
issues_ledger.jsonl for cross-run failure-class analysis (founder's logging
ask).

The manifest is no longer sent to the model: it is mechanical page metadata
(course/class/title/chapter/sources) whose traceability the static checks
below already enforce; both calls get a 3-line identity header instead.

Mechanical pass first: every shipped file must be lint-clean, and the static
findings below (CSP meta, lang attr, manifest traceability) are fatal by code.
Fatal model findings or fatal lints stop the run here; nothing is linked into
frontend/ until this stage passes.

Graph v2 unchanged: a fail verdict is ROUTED to 10-reviewfix (the paired
catcher) by the orchestrator - this stage returns the merged report instead of
raising, so the reviewers' findings reach the fixer instead of killing the
run. Mechanical lint hits still raise immediately (the shipped files
themselves are broken).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from . import checks, concept_map_verify, shots, syllabus
from .artifacts import RunContext
from .config import Config
from .design import design_context
from .errors import LintError, ModelCallError, StageError
from .ledger import issue_entry
from .lint import lint_file
from .llm import LLMClient
from .schemas import REVIEW_CALL_REPORT

STAGE_ID = "09-review"
REVIEW_CONTRACT_VERSION = "2"

REVIEWABLE = ("index.html", "page.js", "page.css")

# The two bounded procedures. Each call commits to one pass, one check per
# item; the severity ladder is stated once per call; the honest way-out
# ('unverified:' minor) and the compact-output rule are shared law.
_FACTS_TASK = (
    "TASK: You are the fact checker - this page's TRUTH gate. Run the "
    "inspection procedure below EXACTLY ONCE, in this order. Commit to this "
    "procedure: one pass, one check per item, then the issues. Your entire "
    "visible output is the final JSON object.\n"
    "STEP 1 - Answer keys. For each quiz, check and worked_example block, "
    "in BLOCK SPECS order: is its stated answer physically correct, given "
    "the CITED FACTS and the numbers on the page? A wrong answer key is a "
    "fatal issue (category answer_key).\n"
    "STEP 2 - Facts sweep. Read CITED FACTS top to bottom. For each fact "
    "ask exactly one question: does any code or text on this page "
    "contradict it? The source pack is this page's whole universe, so a "
    "contradiction is fatal (category fact). The facts themselves are "
    "already verified - do not re-derive them.\n"
    "STEP 3 - Drawn behaviour. For each simulation block: is its DRAWN "
    "behaviour (the draw loop) consistent with the CITED FACTS and its "
    "spec's description/default_behaviour? Drawing physically wrong "
    "behaviour is a fatal issue (category drawn_behaviour).\n"
    "STEP 4 - Consistency sweep. Compare every quantity, answer and "
    "statement wherever it appears: index.html text vs page.js values vs "
    "visible labels. A page that displays one value while its code computes "
    "or rewrites another (e.g. HTML shows 49 s while the script mutates it "
    "to 37 s) is inconsistent - fatal when a learner would be misled "
    "(category inconsistency).\n"
    "STEP 5 - Report. Severity ladder: fatal = a wrong answer key, a "
    "contradiction of the CITED FACTS, physically wrong drawn behaviour, a "
    "misleading inconsistency, or a section that fails to teach the curated "
    "concept it is mapped to (category concept_map - judge this against the "
    "SECTION -> CURATED CONCEPT MAP and CURATED CONCEPTS context above; the "
    "deterministic coverage gate is re-derived by code either way). major = "
    "a learner would be misled but the physics stays usable; minor = style "
    "or wording. If you suspect an issue but cannot confirm it from the "
    "files above, report it as minor with the message starting "
    "'unverified:' - never as fatal or major. If the page's truth is "
    "genuinely correct, return an empty issues array - do not invent "
    "problems to justify your role.\n"
    'Return {"issues": [{"block_id": optional, "severity": '
    '"fatal"|"major"|"minor", "category": "answer_key"|"fact"|'
    '"drawn_behaviour"|"inconsistency"|"concept_map", "message"}]} - keep '
    "every issue message under 40 words with one concrete pointer (a block "
    "id or a short quoted snippet)."
)

_DESIGN_TASK = (
    "TASK: You are the design and rendering reviewer - this page's VISUAL "
    "USABILITY gate. Run the inspection procedure below EXACTLY ONCE, in "
    "this order. Commit to this procedure: one pass, one check per item, "
    "then the issues. Your entire visible output is the final JSON object.\n"
    "STEP 1 - Visual language. The page follows the DESIGN DOCTRINE above "
    "(colour roles, diagram and simulation stroke rules), judged against it "
    "and the lesson-page example. A clear doctrine violation is a major "
    "issue (category visual_language); a violation that misleads the learner "
    "about what moves or what is correct is fatal.\n"
    "STEP 2 - Frame law (doctrine section 10.2). No horizontal overflow at "
    "~360 px, ~768 px and ~1280 px; diagrams scale through viewBox (no fixed "
    "width/height attributes); text reflows; nothing depends on a laptop-only "
    "layout. A layout that overflows or breaks on a phone frame is a major "
    "issue (category frame).\n"
    "STEP 3 - Usability and access. For each interactive element: keyboard "
    "reachable, visible focus, accessible name; feedback regions aria-live. "
    "An unusable interactive element is a major issue (category "
    "accessibility).\n"
    "STEP 4 - Rendering sweep and graph-content check. Now judge the page as a "
    "learner would, not against the doctrine: for each diagram, simulation "
    "and quiz, does what is DRAWN match its labels, caption, axis units and "
    "legend? Look for clipped or overlapping text, empty or broken canvases, "
    "animations that contradict their caption, charts that visually suggest "
    "the opposite of the text, diagrams that read as decoration rather than "
    "as the concept. "
    "GRAPH CONTENT IS A CORRECTNESS CHECK, not styling (2026-11-10 founder "
    "report: 'basic mistakes in the graphs in terms of the actual content "
    "they were showing, not just mistakes in rendering'). For every graph or "
    "plotted figure, independently derive what it MUST show from the cited "
    "equations and THEN compare with the drawing: (a) axis quantities and "
    "units are right and the plotted quantity sits on the stated axis; (b) "
    "the shape is right (e.g. constant acceleration gives a straight v-t "
    "line whose slope equals the acceleration, not a curve); (c) intercepts, "
    "slopes and areas equal the cited values; (d) the tick LABELS match the "
    "pixel positions via the plot's own scale (a tick that reads 10 where "
    "the curve passes 20 is a fatal graph-content error); (e) signs and "
    "directions are right (a decelerating body's v-t line slopes down). For "
    "every force/schematic diagram, check each arrow's DIRECTION against the "
    "physics: normal perpendicular to the drawn surface, weight vertical, "
    "friction/tension along the drawn surface or string; an angle named in "
    "the caption must be DRAWN as an arc where that surface actually is; "
    "every label must sit beside the element it names (a label on the wrong "
    "element is a graph-content error), and labels may not overlap geometry. "
    "For every simulation with controls, read page.js and check AXIS/DATA "
    "CONSISTENCY: every control must actually be consumed, and any axis, "
    "scale or range that depends on a controlled quantity must be recomputed "
    "when it changes - a curve that moves while its axis stays fixed (or "
    "overflows the axis) is a fatal graph-content error. "
    "For any figure whose geometry encodes physics (a graph, a trajectory, "
    "an arrow whose length claims a value), verify NUMERICALLY, not by eye: "
    "pick one or two drawn points and recompute the coordinate from the "
    "cited equation yourself - a point whose drawn coordinate does not match "
    "the equation is a rendering issue (fatal when it teaches a wrong "
    "value, major when it merely confuses). "
    "Anything that would confuse or mislead a learner looking at the render "
    "is an issue (category rendering): fatal when it misleads about the "
    "physics, major when it merely confuses. "
    "Rendered screenshots of this page's visuals at ~360 px, ~768 px and "
    "~1280 px may be attached below (each captioned with its block and "
    "width): screenshots are ground truth for what the learner sees — judge "
    "drawn geometry, graph content, clipped or overlapping IN-FIGURE labels "
    "(diagram annotations, axis ticks, legends, sim readouts), mis-attached "
    "labels and legibility FROM THE IMAGES, and say so in the finding "
    "(category rendering). If no images are attached, fall back to judging "
    "from the files alone.\n"
    "STEP 5 - Report. Severity ladder: fatal = a learner would be taught "
    "wrong physics by what is drawn or laid out; major = confusing or "
    "unusable; minor = style. If you suspect an issue but cannot confirm it "
    "from the files above, report it as minor with the message starting "
    "'unverified:' - never as fatal or major. If the page is genuinely "
    "well-built, return an empty issues array - do not invent problems to "
    "justify your role.\n"
    'Return {"issues": [{"block_id": optional, "severity": '
    '"fatal"|"major"|"minor", "category": "visual_language"|"frame"|'
    '"accessibility"|"rendering", "message"}]} - keep every issue message '
    "under 40 words with one concrete pointer (a block id or a short quoted "
    "snippet)."
)


def _is_vision_rejection(message: str) -> bool:
    """True when a model-endpoint 400 says it cannot read image input
    (providers phrase it many ways). Only then is a text-only retry
    retried; any other 400 still fails loudly."""
    text = message.lower()
    return "vision" in text or "image" in text or "multimodal" in text


def _capture_review_shots(run_ctx: RunContext, topic_dir: Path) -> list[dict[str, Any]]:
    """Rendered screenshots of the page's visuals for the design reviewer.
    Best-effort: never raises (returns [] and the call goes text-only)."""
    try:
        return shots.capture(topic_dir, run_ctx.stage_dir(STAGE_ID) / "screenshots")
    except Exception:  # noqa: BLE001 - capture must never block the review
        return []


def run(
    cfg: Config,
    run_ctx: RunContext,
    llm: LLMClient,
    blocks: dict[str, Any],
    render_out: dict[str, Any],
    ground_truth: dict[str, Any],
    round_tag: str | None = None,
    concept_map: dict[str, Any] | None = None,
) -> dict[str, Any]:
    topic_dir = Path(render_out["topic_dir"])

    # Mechanical pass first: every shipped file must be lint-clean.
    all_hits: list[str] = []
    for name in REVIEWABLE:
        p = topic_dir / name
        if p.exists():
            all_hits += lint_file(p)
    if all_hits:
        raise LintError(
            STAGE_ID,
            "final files violate hard lints:\n" + "\n".join(all_hits),
            artifacts_dir=str(run_ctx.stage_dir(STAGE_ID)),
        )

    # Final-gate inputs are mandatory. Fail before spending model calls if the
    # adopted draft cannot be checked against the lesson/source artifacts.
    content_issues = _content_rule_findings(run_ctx, blocks, ground_truth)

    files_text = "\n\n".join(
        f"=== {name} ===\n{(topic_dir / name).read_text(encoding='utf-8')}"
        for name in REVIEWABLE
        if (topic_dir / name).exists()
    )
    spec_text = json.dumps(blocks["blocks"], indent=1, ensure_ascii=False)
    facts_text = _facts_text(ground_truth)
    identity = _identity_header(render_out)
    # Canonical chapter resolution (issue #118) - computed once, used both for
    # the facts reviewer's concept context and for the deterministic gate.
    manifest = render_out.get("manifest") or {}
    chapter_title = str((manifest.get("chapter") or {}).get("title") or "")
    state = syllabus.syllabus_state(cfg)
    if state != "ok":
        raise StageError(
            STAGE_ID,
            f"tracked syllabus is {state} ({syllabus.DEFAULT_SYLLABUS_REL}); "
            "refusing final review without a reliable concept vocabulary",
            artifacts_dir=str(run_ctx.stage_dir(STAGE_ID)),
        )
    ch = syllabus.resolve_chapter(cfg, chapter_title, manifest.get("class"))
    curated_records = syllabus.curated_concepts(cfg, ch["chapter_id"]) if ch else []
    curated = [c["concept_id"] for c in curated_records]
    concept_context = _concept_context_text(concept_map, curated_records)
    if ch is None:
        print(
            f"[{STAGE_ID}] concept coverage: chapter '{chapter_title}' is not "
            "in the tracked syllabus; an emitted map is still verified, but "
            "no curated vocabulary is enforced"
        )

    # Attempt artifacts namespace per call: attempts/facts/attempt-NN,
    # attempts/design/attempt-NN (re-reviews: attempts/round-01-facts/...).
    facts_tag = f"{round_tag}-facts" if round_tag else "facts"
    design_tag = f"{round_tag}-design" if round_tag else "design"

    facts_report = llm.call(
        STAGE_ID,
        [
            {"role": "system", "content": _system("09-review-facts", "fact checker")},
            {
                "role": "user",
                "content": (
                    identity
                    + "\n\nBLOCK SPECS (what the page must implement):\n"
                    + spec_text
                    + "\n\nCITED FACTS (the ground truth this page must not "
                    "contradict):\n"
                    + facts_text
                    + "\n\nFINAL PAGE FILES:\n"
                    + files_text
                    + concept_context
                    + "\n\n"
                    + _FACTS_TASK
                ),
            },
        ],
        REVIEW_CALL_REPORT,
        "review_call",
        round_tag=facts_tag,
    )
    design_text = (
        identity
        + "\n\nBLOCK INVENTORY (what the page contains):\n"
        + _block_inventory(blocks)
        + "\n\nFINAL PAGE FILES:\n"
        + files_text
        + "\n\nDESIGN DOCTRINE + LESSON-PAGE EXAMPLE (the visual "
        "language this page must follow):\n"
        + design_context(cfg, with_examples=True)
        + "\n\n"
        + _DESIGN_TASK
    )
    design_messages: list[dict[str, Any]] = [
        {
            "role": "system",
            "content": _system("09-review-design", "design and rendering reviewer"),
        },
        {"role": "user", "content": design_text},
    ]
    # Rendered screenshots of the page's visuals (the design reviewer's
    # ground truth for what the learner sees). Best-effort: when capture
    # produces nothing, or the endpoint cannot read images (the except
    # fallthrough below retries text-only), the call stays exactly the
    # pre-shots one.
    shots_manifest = _capture_review_shots(run_ctx, topic_dir)
    if shots_manifest:
        vision_messages = list(design_messages)
        vision_messages[1] = {
            "role": "user",
            "content": [
                {"type": "text", "text": design_text},
                *shots.vision_parts(shots_manifest),
            ],
        }
    else:
        vision_messages = design_messages
    try:
        design_report = llm.call(
            STAGE_ID,
            vision_messages,
            REVIEW_CALL_REPORT,
            "review_call",
            round_tag=design_tag,
        )
    except ModelCallError as exc:
        if not _is_vision_rejection(str(exc)):
            raise
        # The endpoint cannot read images: fall back to the pre-shots
        # text-only call (evidence: write a note next to the screenshots).
        # The retry uses a fresh plain message list, never the vision variant.
        run_ctx.write_json(
            run_ctx.stage_dir(STAGE_ID) / "vision-fallback.json",
            {"error_class": type(exc).__name__, "error": str(exc)[:300]},
        )
        design_report = llm.call(
            STAGE_ID,
            [
                {
                    "role": "system",
                    "content": _system(
                        "09-review-design", "design and rendering reviewer"
                    ),
                },
                {"role": "user", "content": design_text},
            ],
            REVIEW_CALL_REPORT,
            "review_call",
            round_tag=design_tag,
        )

    issues = list(facts_report["issues"]) + list(design_report["issues"])
    static_issues = [
        {"severity": "fatal", "category": "other", "message": issue}
        for issue in _static_review_findings(topic_dir)
    ]
    rule_issues = list(static_issues)
    rule_issues.extend(content_issues)
    # Harness guarantee, not reviewer prose: concept coverage is re-derived
    # every round from the CURRENT blocks + effective map. A missing concept
    # is a fatal concept_map finding, so the orchestrator routes it through
    # the bounded 10-reviewfix catcher instead of letting it reach the bank.
    # The checker owns its own gate (nothing to verify without curated
    # vocabulary AND an emitted map); this call site never weakens it - an
    # emitted map is verified even for a chapter the syllabus does not curate.
    # (Chapter resolution is canonical and hoisted above - issue #118.)
    concept_issues = [
        {"severity": "fatal", "category": "concept_map", "message": problem}
        for problem in concept_map_verify.concept_coverage_problems(
            manifest=render_out.get("manifest"),
            blocks=blocks,
            concept_map=concept_map,
            curated_concepts=curated,
        )
    ]
    rule_issues.extend(concept_issues)
    # The verdict rule that used to be prompt prose is now harness code:
    # fail iff any fatal issue (static, deterministic concept coverage, or
    # model-found); majors are advisory.
    has_fatal = any(i["severity"] == "fatal" for i in issues)
    report: dict[str, Any] = {
        "review_contract_version": REVIEW_CONTRACT_VERSION,
        "verdict": "fail" if rule_issues or has_fatal else "pass",
        "issues": rule_issues + issues,
    }
    if concept_map is not None:
        # The EFFECTIVE map this verdict judged (2026-11-25): a resume
        # re-derives it from here (factory.stages._effective_concept_map)
        # instead of restarting the loop from 02-generate's emitted map.
        # ABSENT = no map in effect; {} = an explicitly empty map (issue
        # #118: the two are distinct - an empty correction must not
        # resurrect a stale map on resume). Absent, not null (issue #118
        # review follow-up, minor): REVIEW_REPORT types the field as an
        # object, so a null violates the report's own schema.
        report["concept_map"] = concept_map
        if ch is not None:
            report["concept_map_chapter_id"] = ch["chapter_id"]
    run_ctx.save_stage_output(STAGE_ID, report)
    if round_tag:
        run_ctx.write_json(
            run_ctx.stage_dir(STAGE_ID) / f"report-{round_tag}.json", report
        )
    run_ctx.append_ledger(
        "issues_ledger",
        [issue_entry(STAGE_ID, "facts", round_tag, i) for i in facts_report["issues"]]
        + [
            issue_entry(STAGE_ID, "design", round_tag, i)
            for i in design_report["issues"]
        ]
        # Static findings are generation defects (missing CSP meta, broken
        # traceability) - they belong in the ledger too, tagged by their call.
        + [issue_entry(STAGE_ID, "static", round_tag, i) for i in static_issues]
        # Concept-coverage findings are deterministic gate evidence; tag the
        # call so the ledger can distinguish them from model findings.
        + [issue_entry(STAGE_ID, "concept_map", round_tag, i) for i in concept_issues]
        # Content-rule findings are deterministic evidence on the exact adopted
        # draft (including resume); keep them distinct from model judgement.
        + [issue_entry(STAGE_ID, "rules", round_tag, i) for i in content_issues],
    )
    print(
        f"[{STAGE_ID}] facts call: {len(facts_report['issues'])} issue(s); "
        f"design call: {len(design_report['issues'])} issue(s); "
        f"content rules: {len(content_issues)} finding(s); "
        f"concept coverage: {len(concept_issues)} finding(s); "
        f"merged verdict={report['verdict']}"
    )
    # Graph v2: a fail verdict is ROUTED to 10-reviewfix by the orchestrator
    # (the catcher paired with this gate); the report is the handoff.
    return report


def _facts_text(ground_truth: dict[str, Any]) -> str:
    """All claims + equations: the final page must not contradict any of them.
    03 checked the DRAFT against sources; 09 must be able to check the FINAL
    code (after 08-fixloop rewrote it) against the same facts."""
    lines = [
        f"- {c['id']}: {c['statement']} ["
        + ", ".join(f"{x['source_id']} {x['locator']}" for x in c["citations"])
        + "]"
        for c in ground_truth["claims"]
    ]
    for e in ground_truth.get("equations", []):
        lines.append(f"- {e['id']}: {e['expression']} ({e['description']})")
    return "\n".join(lines)


def _concept_context_text(
    concept_map: dict[str, Any] | None,
    curated_records: list[dict[str, Any]],
) -> str:
    """The facts reviewer's concept-map context (issue #118): the curated
    concepts' titles/descriptions (what the page must TEACH) plus, when a map
    is in effect, the effective section -> concept mapping - so the reviewer
    can judge whether the section a concept is mapped to actually teaches it
    (a remap that satisfies the checker without teaching content is
    reviewable). Empty only when the chapter has no curated concepts."""
    if not curated_records:
        return ""
    by_id = {c["concept_id"]: c for c in curated_records}
    if concept_map:
        lines: list[str] = []
        for section_id, concept_id in sorted(concept_map.items()):
            record = by_id.get(str(concept_id))
            label = f" ({record['title']})" if record else " (unknown curated id)"
            lines.append(f"- {section_id} -> {concept_id}{label}")
        map_block = (
            "SECTION -> CURATED CONCEPT MAP IN EFFECT (deterministic coverage "
            "is also re-derived by code; your added judgement: check that the "
            "section a concept is mapped to actually TEACHES the concept below "
            "- a section that does not teach its mapped concept is a fatal "
            "issue with category concept_map):\n" + "\n".join(lines)
        )
    else:
        map_block = (
            "NO CONCEPT MAP IS IN EFFECT YET - the deterministic gate flags "
            "that separately; your added judgement: check whether the page "
            "teaches the curated concepts below at all (a page that teaches "
            "none of them is a fatal issue with category concept_map)"
        )
    descriptions = "\n".join(
        f"- {c['concept_id']}: {c['title']}"
        + (f" - {c['description']}" if c["description"] else "")
        for c in curated_records
    )
    return (
        "\n\n"
        + map_block
        + "\n\nCURATED CONCEPTS (titles/descriptions the mapped sections must "
        "teach):\n" + descriptions
    )


def _identity_header(render_out: dict[str, Any]) -> str:
    """3-line page identity instead of the full manifest dump (2026-11-08):
    the manifest is mechanical metadata; its traceability is enforced by the
    static checks. The model only needs to know what page it is reviewing."""
    manifest = render_out.get("manifest", {})
    chapter = manifest.get("chapter", {})
    return (
        f"PAGE UNDER REVIEW: {manifest.get('title', '?')} "
        f"(chapter: {chapter.get('title', '?')}, class {manifest.get('class', '?')})"
    )


def _block_inventory(blocks: dict[str, Any]) -> str:
    """One line per block (id, type, one-line goal) for the design call -
    it must know what the page contains, not re-read every full spec."""
    lines = []
    for b in blocks["blocks"]:
        spec = b.get("spec", {})
        summary = (
            spec.get("learning_goal")
            or spec.get("problem")
            or spec.get("question")
            or (spec.get("paragraphs") or [""])[0]
        )
        summary = str(summary).strip().replace("\n", " ")
        if len(summary) > 90:
            summary = summary[:89] + "…"
        lines.append(f"- {b['id']} [{b['type']}] {summary}")
    return "\n".join(lines)


def _static_review_findings(topic_dir: Path) -> list[str]:
    findings = []
    html = (topic_dir / "index.html").read_text(encoding="utf-8")
    if "Content-Security-Policy" not in html:
        findings.append("index.html is missing the Content-Security-Policy meta tag")
    if 'lang="en"' not in html:
        findings.append("index.html is missing lang attribute")
    manifest_path = topic_dir / "manifest.json"
    if not manifest_path.exists():
        findings.append("manifest.json missing from the topic directory")
    else:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
        if not data.get("sources"):
            findings.append("manifest has no sources listed (traceability broken)")
    return findings


def _content_rule_findings(
    run_ctx: RunContext,
    blocks: dict[str, Any],
    ground_truth: dict[str, Any],
) -> list[dict[str, Any]]:
    """Re-run the deterministic content rules on the exact adopted draft.

    This is the final 09 gate, so it must hold on resume too: a 10-reviewfix
    page saved with unresolved rule hits is still the preferred draft, and
    model/static/concept checks alone do not catch uncited or malformed
    teaching content. Fatal/major findings route back into the same bounded
    repair loop.
    """
    try:
        lesson = run_ctx.load_stage_output("02-generate")["lesson"]
        source_pack = run_ctx.load_stage_output("01-locate")
    except Exception as exc:
        raise StageError(
            STAGE_ID,
            "final deterministic content-rule inputs are unavailable "
            f"(02-generate.lesson / 01-locate): {exc}",
            artifacts_dir=str(run_ctx.stage_dir(STAGE_ID)),
        ) from exc
    report = checks.run_all_rules(blocks["blocks"], lesson, ground_truth, source_pack)
    findings: list[dict[str, Any]] = []
    for issue in report["rule_issues"]:
        if issue["severity"] not in ("fatal", "major"):
            continue
        finding: dict[str, Any] = {
            "severity": issue["severity"],
            "category": issue["category"],
            "message": issue["message"],
        }
        if issue.get("rule"):
            finding["rule"] = issue["rule"]
        if issue.get("block_id"):
            finding["block_id"] = issue["block_id"]
        findings.append(finding)
    return findings


def deterministic_report(
    cfg: Config,
    run_ctx: RunContext,
    blocks: dict[str, Any],
    render_out: dict[str, Any],
    ground_truth: dict[str, Any],
    concept_map: dict[str, Any] | None,
) -> dict[str, Any]:
    """Final 09 deterministic gate, without model calls.

    Accepted saved-pass resumes run this before honoring the previous verdict;
    any failure enters the same bounded 10-reviewfix loop as a fresh review.
    """
    topic_dir = Path(render_out["topic_dir"])
    all_hits: list[str] = []
    for name in REVIEWABLE:
        path = topic_dir / name
        if path.exists():
            all_hits += lint_file(path)
    if all_hits:
        raise LintError(
            STAGE_ID,
            "final files violate hard lints:\n" + "\n".join(all_hits),
            artifacts_dir=str(run_ctx.stage_dir(STAGE_ID)),
        )
    static_issues = [
        {"severity": "fatal", "category": "other", "message": issue}
        for issue in _static_review_findings(topic_dir)
    ]
    content_issues = _content_rule_findings(run_ctx, blocks, ground_truth)
    manifest = render_out.get("manifest") or {}
    chapter_title = str((manifest.get("chapter") or {}).get("title") or "")
    state = syllabus.syllabus_state(cfg)
    if state != "ok":
        raise StageError(
            STAGE_ID,
            f"tracked syllabus is {state} ({syllabus.DEFAULT_SYLLABUS_REL})",
            artifacts_dir=str(run_ctx.stage_dir(STAGE_ID)),
        )
    ch = syllabus.resolve_chapter(cfg, chapter_title, manifest.get("class"))
    curated = syllabus.curated_concept_ids(cfg, ch["chapter_id"]) if ch else []
    concept_issues = [
        {"severity": "fatal", "category": "concept_map", "message": problem}
        for problem in concept_map_verify.concept_coverage_problems(
            manifest=manifest,
            blocks=blocks,
            concept_map=concept_map,
            curated_concepts=curated,
        )
    ]
    issues = static_issues + content_issues + concept_issues
    report: dict[str, Any] = {
        "review_contract_version": REVIEW_CONTRACT_VERSION,
        "verdict": "fail" if issues else "pass",
        "issues": issues,
    }
    if concept_map is not None:
        report["concept_map"] = concept_map
        if ch is not None:
            report["concept_map_chapter_id"] = ch["chapter_id"]
    return report


def _system(tag: str, role: str) -> str:
    return (
        f"[ZIVON STAGE: {tag}] You are the {role} agent for the Zivon content "
        "factory's final review gate (09-review).\n"
        "RULES:\n- Be strict about correctness and accessibility; be honest "
        "about uncertainty.\n- Output exactly ONE JSON object.\n"
    )
