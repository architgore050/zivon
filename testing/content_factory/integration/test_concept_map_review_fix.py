"""Review->fix chain for missing concepts (the deterministic concept-map gate).

A `concept_map` finding that is FATAL routes to the existing bounded 10-reviewfix
catcher (not a whole-pipeline re-run); the fixer's optional `concept_map` output
becomes the effective map for re-review; re-review re-derives the SAME
deterministic `factory.concept_map_verify.concept_coverage_problems` findings
on the corrected blocks + manifest + effective map; on final verdict=pass the
effective map is persisted via `factory.syllabus.write_tracked_map`; a map that
never becomes clean exhausts the bounded loop -> `factory.repair.exhausted` +
`ErrorClass.REPAIR_EXHAUSTED`. No model calls; no Chromium; key-free.
"""

from __future__ import annotations

import dataclasses
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any, cast
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT))

from factory import stages
from factory.artifacts import RunContext
from factory.errors import StageError
from factory.llm import LLMClient
from factory.render import run as render_run
from testing.content_factory.unit.test_render import make_cfg, minimal_inputs

FIXTURES = REPO_ROOT / "testing" / "content_factory" / "mocks" / "fixtures"

KNOWN = ["k1"]  # one curated concept the synthetic syllabus reports

# The synthetic tracked syllabus the tests aim the syllabus path at: the
# canonical resolver (factory.syllabus.resolve_chapter -> canonical_chapter_id)
# runs for REAL against this data instead of being mocked out (issue #118).
SYNTH_CHAPTER = {
    "chapter_id": "class-9-motion",
    "class": 9,
    "title": "Motion",
    "concepts": [
        {
            "concept_id": "k1",
            "title": "Motion basics",
            "description": "Distance, displacement and speed of a moving body",
        }
    ],
}


def _write_test_syllabus(tmp: Path, chapter: dict[str, Any] | None = None) -> Path:
    path = tmp / "sources" / "syllabus" / "syllabus.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps({"classes": [{"class": 9, "chapters": [chapter or SYNTH_CHAPTER]}]}),
        encoding="utf-8",
    )
    return path


def _seeded_sections(run_ctx: RunContext) -> list[dict[str, Any]]:
    """The manifest sections of the seeded 06-render artifact."""
    return list(run_ctx.load_stage_output("06-render")["manifest"]["sections"])


def load(name: str) -> dict[str, Any]:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


class MockLLM:
    """No model calls: 09-review's two calls return no extra issues; the
    10-reviewfix call returns a fixed plan."""

    def __init__(self, reviewfix_plan: dict[str, Any]):
        self.reviewfix_plan = reviewfix_plan
        self.calls: list[str] = []
        self.user_msgs: list[tuple[str, str]] = []

    def call(self, stage_id, messages, schema, schema_name, **kw):
        self.calls.append(stage_id)
        self.user_msgs.append(
            (
                stage_id,
                next(m["content"] for m in messages if m["role"] == "user"),
            )
        )
        if stage_id == "10-reviewfix":
            return json.loads(json.dumps(self.reviewfix_plan))
        return {"issues": []}


class TwoPlanLLM(MockLLM):
    """The first fixer round returns first_plan; every later round returns
    second_plan (the repaired fix)."""

    def __init__(self, first_plan: dict[str, Any], second_plan: dict[str, Any]):
        super().__init__(first_plan)
        self.second_plan = second_plan
        self.fix_rounds = 0

    def call(self, stage_id, messages, schema, schema_name, **kw):
        self.calls.append(stage_id)
        self.user_msgs.append(
            (
                stage_id,
                next(m["content"] for m in messages if m["role"] == "user"),
            )
        )
        if stage_id == "10-reviewfix":
            self.fix_rounds += 1
            plan = self.reviewfix_plan if self.fix_rounds == 1 else self.second_plan
            return json.loads(json.dumps(plan))
        return {"issues": []}


def _seed(
    tmp: Path, run_ctx: RunContext, cfg, concept_map: dict[str, Any]
) -> dict[str, Any]:
    """Render a real page once; seed 02-generate + 06-render artifacts."""
    source_pack, lesson, blocks, interactive = minimal_inputs()
    render_out = render_run(
        cfg, run_ctx, "Motion", source_pack, lesson, blocks, interactive
    )
    sections = [s["id"] for s in render_out["manifest"]["sections"]]
    generated = {
        "ground_truth": load("gt.json"),
        "lesson": lesson,
        "blocks": blocks,
        "concept_map": concept_map,
    }
    run_ctx.save_stage_output("02-generate", generated)
    run_ctx.mark_stage("02-generate", "ok")
    run_ctx.save_stage_output("01-locate", source_pack)
    run_ctx.mark_stage("01-locate", "ok")
    run_ctx.save_stage_output("06-render", render_out)
    run_ctx.mark_stage("06-render", "ok")
    run_ctx.set_fingerprint("fp")  # matches the patched run_fingerprint
    return {"render_out": render_out, "sections": sections, "blocks": blocks}


class ConceptMapReviewFixIntegration(unittest.TestCase):
    # overridden per-test to aim the tracked-map WRITE at a failure point;
    # None (the setUp default) means the normal tracked_out target
    tracked_path: Path | None = None

    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp())
        self.cfg, _ = make_cfg(self.tmp)
        self.cfg = dataclasses.replace(self.cfg, root=self.tmp)
        # doctrine is repo-relative; keep repo root for reads.
        self.cfg = dataclasses.replace(self.cfg, root=REPO_ROOT)
        self.cfg = dataclasses.replace(
            self.cfg, data={**self.cfg.data, "paths": {**self.cfg.paths}}
        )
        (self.tmp / "frontend").mkdir(exist_ok=True)
        self.run_id = "concept-map-fix"
        self.runs_dir = self.cfg.repo_path(self.cfg.paths["runs"])
        self.run_ctx = RunContext(self.runs_dir, self.run_id)
        # The synthetic tracked syllabus (canonical resolution runs for real)
        # and the tracked-map write target both live in this test's tmp dir.
        self.syllabus_path = _write_test_syllabus(self.tmp)
        self.tracked_out = (
            REPO_ROOT / "tmp" / "concept-map-test" / f"tracked-{id(self)}.json"
        )
        self.tracked_out.parent.mkdir(parents=True, exist_ok=True)
        self.addCleanup(lambda: self.tracked_out.unlink(missing_ok=True))

    def _run(
        self,
        llm: MockLLM,
        run_id: str | None = None,
        only_stages: list[str] | None = None,
    ) -> dict[str, Any]:
        tracked = (
            self.tracked_path
            if getattr(self, "tracked_path", None)
            else self.tracked_out
        )
        with (
            mock.patch("factory.stages.LLMClient", return_value=cast(LLMClient, llm)),
            mock.patch("factory.stages.run_fingerprint", return_value="fp"),
            mock.patch("factory.review.shots.capture", return_value=[]),
            # aim the tracked-syllabus READ at the synthetic file so review,
            # reviewfix, agents and persistence all resolve the chapter
            # canonically through the real resolver (issue #118)
            mock.patch(
                "factory.syllabus._syllabus_path", return_value=self.syllabus_path
            ),
            mock.patch(
                "factory.reviewfix._harness",
                return_value=lambda url, profile: {"pass": True, "failures": []},
            ),
            mock.patch("factory.syllabus.tracked_map_path", return_value=tracked),
        ):
            return stages.run_pipeline(
                self.cfg,
                "Motion",
                None,
                run_id or self.run_id,
                only_stages=only_stages or ["09-review", "10-reviewfix"],
            )

    # ------------------------------------------------- concept_map fatal routing
    def test_concept_map_fatal_routes_to_reviewfix_correction_applied_and_persisted(
        self,
    ) -> None:
        seeded = _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = seeded["sections"]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept; no "
                "orphan, no unknown id, keys match current section ids",
                "files": {},
                "concept_map": corrected,
            }
        )

        self._run(llm)

        # a concept_map fatal routed to 10-reviewfix once, then re-review passed
        self.assertIn("10-reviewfix", llm.calls)
        review_out = json.loads(
            (self.run_ctx.stage_dir("09-review") / "output.json").read_text()
        )
        self.assertEqual(review_out["verdict"], "pass")
        # no concept_map fatals remain on the final round
        self.assertFalse(
            any(
                i.get("category") == "concept_map" and i["severity"] == "fatal"
                for i in review_out["issues"]
            )
        )
        # 10-reviewfix emitted the optional concept_map; correction applied
        fix_out = json.loads(
            (self.run_ctx.stage_dir("10-reviewfix") / "output.json").read_text()
        )
        self.assertEqual(fix_out["concept_map"], corrected)
        # map persisted on final verdict=pass
        self.assertTrue(self.tracked_out.exists())
        tracked = json.loads(self.tracked_out.read_text())
        self.assertEqual(tracked["section_concept_map"], corrected)
        self.assertTrue(
            json.loads((self.run_ctx.dir / "status.json").read_text())["stages"][
                "09-review"
            ]["state"]
            == "ok"
        )

    def test_initial_round_emits_fatal_concept_map_before_any_fix(self) -> None:
        # first 09-review (no 10-reviewfix yet) reports fatal concept_map
        seeded = _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = seeded["sections"]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept; no "
                "orphan, no unknown id, keys match current section ids",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        # the persisted final output is a pass; evidence of first-round fail is
        # in issues_ledger; assert a concept_map fatal was recorded
        ledger = (
            (self.run_ctx.dir / "issues_ledger.jsonl").read_text().strip().splitlines()
        )
        rows = [json.loads(line) for line in ledger]
        self.assertTrue(
            any(
                r["category"] == "concept_map"
                and r["severity"] == "fatal"
                and r["call"] == "concept_map"
                for r in rows
            ),
            rows,
        )

    # ------------------------------------------------------- bounded + exhausted
    def test_map_that_never_becomes_clean_exhausts_and_repair_exhausted(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        # fixer never fixes the concept map and never adds content
        llm = MockLLM(
            {
                "analysis": "no concept map fix applied; output nothing useful",
                "files": {},
            }
        )
        events: list[tuple[str, dict[str, Any], dict[str, Any]]] = []
        with (
            mock.patch(
                "factory.stages.log_event",
                side_effect=lambda name, fields=None, **kw: events.append(
                    (name, fields or {}, kw)
                ),
            ),
            self.assertRaises(StageError),
        ):
            self._run(llm)
        exhausted = [e for e in events if e[0] == "factory.repair.exhausted"]
        self.assertTrue(exhausted, events)
        # closed error class REPAIR_EXHAUSTED (factory.repair.exhausted)
        self.assertTrue(
            any(
                getattr(kw.get("error_class"), "value", kw.get("error_class"))
                == "repair_exhausted"
                for _, _, kw in exhausted
            ),
            exhausted,
        )
        # nothing persisted on a non-pass
        self.assertFalse(self.tracked_out.exists())

    def test_stall_limit_and_round_cap_are_bounded(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        llm = MockLLM({"analysis": "noop no concept map fix", "files": {}})
        with self.assertRaises(StageError):
            self._run(llm)
        # bounded: at most repair.code_rounds 10-reviewfix rounds, never a
        # whole-pipeline re-run
        n = len([c for c in llm.calls if c == "10-reviewfix"])
        self.assertLessEqual(n, self.cfg.repair["code_rounds"])
        self.assertGreaterEqual(n, 1)

    # ------------------------------------------------------- resume threading
    def test_resume_judges_the_reviewfix_correction_without_a_new_fix_round(
        self,
    ) -> None:
        # Attempt 1: the fixer never corrects the map -> bounded loop exhausts.
        seeded = _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = seeded["sections"]
        corrected = {sid: "k1" for sid in sections}
        with self.assertRaises(StageError):
            self._run(MockLLM({"analysis": "noop", "files": {}}))
        # The dead attempt's LAST fixer round had returned the corrected map
        # (the artifact on disk) but the process died before the re-review:
        # replay exactly that artifact state.
        fix_dir = self.run_ctx.stage_dir("10-reviewfix")
        fix_out = json.loads((fix_dir / "output.json").read_text())
        fix_out["concept_map"] = corrected
        (fix_dir / "output.json").write_text(json.dumps(fix_out))
        # Attempt 2 (resume, same deterministic run dir): the first re-review
        # judges the corrected map and PASSES - no new fixer round is spent,
        # and the map is persisted from the resumed pass.
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        self._run(llm2)
        self.assertNotIn("10-reviewfix", llm2.calls, llm2.calls)
        tracked = json.loads(self.tracked_out.read_text())
        self.assertEqual(tracked["section_concept_map"], corrected)

    # --------------------------------------------- durable persistence (#118)
    def test_persistence_writes_durable_artifact_and_tracked_map_before_ok(
        self,
    ) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        # the durable run artifact exists and carries the exact tracked payload
        artifact = self.run_ctx.stage_dir("09-review") / "concept-map.json"
        self.assertTrue(artifact.exists())
        durable = json.loads(artifact.read_text())
        tracked = json.loads(self.tracked_out.read_text())
        self.assertEqual(durable, tracked)
        self.assertEqual(durable["chapter_id"], "class-9-motion")  # canonical key
        # the stage is ok only AFTER both writes: ok + artifact + tracked all present
        status = json.loads((self.run_ctx.dir / "status.json").read_text())
        self.assertEqual(status["stages"]["09-review"]["state"], "ok")

    def test_tracked_write_failure_fails_the_stage_and_keeps_the_artifact(
        self,
    ) -> None:
        # Failure injection (issue #118): the tracked-sources path is not
        # writable (here: its parent is a FILE, like a missing/locked mount).
        # The run must fail loudly with the durable artifact still on disk and
        # 09-review NOT ok - never silently resume without a map.
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        blocked = self.tmp / "blocked-sources"  # a FILE, not a directory
        blocked.write_text("not a directory", encoding="utf-8")
        self.tracked_path = blocked / "concept-map.json"
        self.addCleanup(lambda: setattr(self, "tracked_path", None))
        events: list[tuple[str, dict[str, Any], dict[str, Any]]] = []
        with (
            mock.patch(
                "factory.artifacts.log_event",
                side_effect=lambda name, fields=None, **kw: events.append(
                    (name, fields or {}, kw)
                ),
            ),
            self.assertRaises(StageError) as ctx,
        ):
            self._run(llm)
        self.assertIn("tracked concept map persistence failed", str(ctx.exception))
        status = json.loads((self.run_ctx.dir / "status.json").read_text())
        self.assertEqual(status["stages"]["09-review"]["state"], "failed")
        # the failure carries its OWN reason code (PersistenceError, issue
        # #118): an operational fix (mount/volume), not a review plateau
        fail_events = [
            e
            for e in events
            if e[0] == "factory.stage.fail"
            and e[2].get("stage") == "09-review"
            and e[1].get("reason_code") == "map_persistence_failed"
        ]
        self.assertEqual(len(fail_events), 1, events)
        self.assertEqual(fail_events[0][1].get("reason_code"), "map_persistence_failed")
        self.assertEqual(
            getattr(fail_events[0][2].get("error_class"), "value", None),
            "infra_error",
        )
        run_report = json.loads((self.run_ctx.dir / "run_report.json").read_text())
        self.assertEqual(
            run_report["stage_durations_s"]["09-review"],
            status["stages"]["09-review"]["elapsed_s"],
        )
        # the durable artifact was written BEFORE the tracked write failed
        artifact = self.run_ctx.stage_dir("09-review") / "concept-map.json"
        self.assertTrue(artifact.exists())
        durable = json.loads(artifact.read_text())
        self.assertEqual(durable["section_concept_map"], corrected)

    def test_resume_retries_persistence_from_the_saved_passing_report(
        self,
    ) -> None:
        # A run that passed review and lost its tracked write (readonly
        # rootfs): re-triggering RESUMES the persistence from the saved
        # passing report instead of resuming without a map.
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        self.assertTrue(self.tracked_out.exists())
        self.tracked_out.unlink()  # the tracked write was lost after the pass
        # Give the inherited stage a non-zero duration so a duplicate resumed
        # transition cannot silently double it in the next run report.
        status_path = self.run_ctx.dir / "status.json"
        status = json.loads(status_path.read_text())
        status["stages"]["09-review"]["elapsed_s"] = 12.3
        status_path.write_text(json.dumps(status), encoding="utf-8")
        # re-trigger: 09-review is ok -> the gate retries persistence only
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        events: list[tuple[str, dict[str, Any], dict[str, Any]]] = []
        with mock.patch(
            "factory.artifacts.log_event",
            side_effect=lambda name, fields=None, **kw: events.append(
                (name, fields or {}, kw)
            ),
        ):
            self._run(llm2)
        self.assertEqual(llm2.calls, [])  # no review, no fixer: resume only
        tracked = json.loads(self.tracked_out.read_text())
        self.assertEqual(tracked["section_concept_map"], corrected)
        ok_events = [
            e
            for e in events
            if e[0] == "factory.stage.ok" and e[2].get("stage") == "09-review"
        ]
        self.assertEqual(len(ok_events), 1, events)
        report = json.loads((self.run_ctx.dir / "run_report.json").read_text())
        self.assertEqual(report["stage_durations_s"]["09-review"], 12.3)

    def test_already_ok_resume_with_broken_map_mount_emits_no_success(
        self,
    ) -> None:
        # The already-ok recovery path must not use the side-effecting
        # `resumed()` helper as its predicate: a broken mount would otherwise
        # emit factory.stage.ok before persistence fails.
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        self.tracked_out.unlink()
        blocked = self.tmp / "blocked-sources"
        blocked.write_text("not a directory", encoding="utf-8")
        self.tracked_path = blocked / "concept-map.json"
        self.addCleanup(lambda: setattr(self, "tracked_path", None))
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        events: list[tuple[str, dict[str, Any], dict[str, Any]]] = []
        with (
            mock.patch(
                "factory.artifacts.log_event",
                side_effect=lambda name, fields=None, **kw: events.append(
                    (name, fields or {}, kw)
                ),
            ),
            self.assertRaises(StageError),
        ):
            self._run(llm2)
        self.assertEqual(llm2.calls, [])
        self.assertFalse(
            any(
                name == "factory.stage.ok" and kw.get("stage") == "09-review"
                for name, _, kw in events
            ),
            events,
        )
        self.assertTrue(
            any(
                name == "factory.stage.fail"
                and kw.get("stage") == "09-review"
                and fields.get("reason_code") == "map_persistence_failed"
                for name, fields, kw in events
            ),
            events,
        )
        status = json.loads((self.run_ctx.dir / "status.json").read_text())
        self.assertEqual(status["stages"]["09-review"]["state"], "failed")

    def test_already_ok_resume_rejects_a_corrupt_review_report(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        report_path = self.run_ctx.stage_dir("09-review") / "output.json"
        report_path.write_text("{corrupt", encoding="utf-8")
        self.tracked_out.unlink(missing_ok=True)
        (self.run_ctx.stage_dir("09-review") / "concept-map.json").unlink(
            missing_ok=True
        )
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        with self.assertRaises(StageError):
            self._run(llm2)
        self.assertEqual(llm2.calls, [])
        status = json.loads((self.run_ctx.dir / "status.json").read_text())
        self.assertEqual(status["stages"]["09-review"]["state"], "failed")

    def test_filtered_resume_closes_the_render_reviewfix_crash_window(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        plan = {
            "analysis": "add a teaching block, then crash before fixer output saves",
            "files": {},
            "blocks": [
                {
                    "id": "b-09",
                    "type": "text",
                    "spec": {"paragraphs": ["The commutator reverses the current."]},
                    "citations": [
                        {
                            "claim_id": "claim-01",
                            "source_id": "ncert",
                            "locator": "page 97",
                        }
                    ],
                    "section_id": sections[0],
                }
            ],
            "concept_map": corrected,
        }
        original_save = RunContext.save_stage_output

        def crash_before_fixer_save(ctx, stage_id, output):
            if stage_id == "10-reviewfix":
                raise KeyboardInterrupt
            return original_save(ctx, stage_id, output)

        with (
            mock.patch.object(RunContext, "save_stage_output", crash_before_fixer_save),
            self.assertRaises(KeyboardInterrupt),
        ):
            self._run(MockLLM(plan))
        self.assertFalse(
            (self.run_ctx.stage_dir("10-reviewfix") / "output.json").exists()
        )
        # Resume adopts the old preferred draft. The gate must rebuild HTML and
        # manifest coherently before review, even if the noop fixer then exhausts.
        with self.assertRaises(StageError):
            self._run(MockLLM({"analysis": "noop", "files": {}}))
        render_out = self.run_ctx.load_stage_output("06-render")
        html = (Path(render_out["topic_dir"]) / "index.html").read_text()
        self.assertNotIn('id="b-09"', html)
        self.assertNotIn("b-09", render_out["manifest"]["blocks"])
        from factory.hooks import hook_issues

        self.assertEqual(hook_issues(html, render_out["manifest"]), [])

    def test_persistence_recovery_translates_the_final_corrected_draft(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        plan = {
            "analysis": "add the final teaching block",
            "files": {},
            "blocks": [
                {
                    "id": "b-09",
                    "type": "text",
                    "spec": {"paragraphs": ["The commutator reverses the current."]},
                    "citations": [
                        {
                            "claim_id": "claim-01",
                            "source_id": "ncert",
                            "locator": "page 97",
                        }
                    ],
                    "section_id": sections[0],
                }
            ],
            "concept_map": corrected,
        }
        blocked = self.tmp / "blocked-sources"
        blocked.write_text("not a directory", encoding="utf-8")
        self.tracked_path = blocked / "concept-map.json"
        self.addCleanup(lambda: setattr(self, "tracked_path", None))
        with self.assertRaises(StageError):
            self._run(MockLLM(plan))
        self.tracked_path = None
        captured: list[dict[str, Any]] = []

        def capture_translation(*args):
            captured.append(args[5])
            return {"locales": {}}

        with mock.patch(
            "factory.stages.translate.run", side_effect=capture_translation
        ):
            self._run(
                MockLLM({"analysis": "noop", "files": {}}),
                only_stages=["09-review", "10-reviewfix", "10a-translate"],
            )
        self.assertTrue(captured)
        self.assertIn("b-09", {b["id"] for b in captured[0]["blocks"]})

    def test_failed_persistence_repaired_mount_resumes_with_zero_model_calls(
        self,
    ) -> None:
        # issue #118 review follow-up (major): after a map_persistence_failed
        # stage (tracked write blocked), a REPAIRED mount re-triggers the
        # persistence from the SAVED passing report - never a fresh
        # facts/design review (the verdict is already on disk; re-running it
        # would spend model calls and could flip the verdict). Zero model
        # calls, and the stage is ok only after the durable persistence.
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        blocked = self.tmp / "blocked-sources"  # a FILE, not a directory
        blocked.write_text("not a directory", encoding="utf-8")
        self.tracked_path = blocked / "concept-map.json"
        self.addCleanup(lambda: setattr(self, "tracked_path", None))
        with self.assertRaises(StageError):
            self._run(llm)
        status = json.loads((self.run_ctx.dir / "status.json").read_text())
        self.assertEqual(status["stages"]["09-review"]["state"], "failed")
        # the mount is repaired (tracked path writable again) and re-triggered
        self.tracked_path = None  # _run falls back to tracked_out
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        self._run(llm2)
        # ZERO model calls: no fresh facts/design review, no fixer round -
        # the saved pass is honored, only the persistence is retried.
        self.assertEqual(llm2.calls, [], llm2.calls)
        status = json.loads((self.run_ctx.dir / "status.json").read_text())
        self.assertEqual(status["stages"]["09-review"]["state"], "ok")
        tracked = json.loads(self.tracked_out.read_text())
        self.assertEqual(tracked["section_concept_map"], corrected)

    def test_resume_nonempty_map_without_syllabus_or_artifacts_fails_closed(
        self,
    ) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        self.tracked_out.unlink()
        (self.run_ctx.stage_dir("09-review") / "concept-map.json").unlink()
        self.syllabus_path.unlink()
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        events: list[tuple[str, dict[str, Any], dict[str, Any]]] = []
        with (
            mock.patch(
                "factory.artifacts.log_event",
                side_effect=lambda name, fields=None, **kw: events.append(
                    (name, fields or {}, kw)
                ),
            ),
            self.assertRaises(StageError),
        ):
            self._run(llm2)
        self.assertEqual(llm2.calls, [])
        self.assertFalse(
            any(
                name == "factory.stage.ok" and kw.get("stage") == "09-review"
                for name, _, kw in events
            )
        )
        status = json.loads((self.run_ctx.dir / "status.json").read_text())
        self.assertEqual(status["stages"]["09-review"]["state"], "failed")

    def test_resume_repairs_a_corrupt_durable_concept_map_artifact(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        self.tracked_out.unlink()
        artifact = self.run_ctx.stage_dir("09-review") / "concept-map.json"
        artifact.write_text("{corrupt", encoding="utf-8")
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        self._run(llm2)
        self.assertEqual(llm2.calls, [])
        durable = json.loads(artifact.read_text())
        tracked = json.loads(self.tracked_out.read_text())
        self.assertEqual(durable, tracked)
        self.assertEqual(durable["section_concept_map"], corrected)

    def test_resume_rejects_durable_artifact_with_wrong_chapter_identity(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section to the one curated concept",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        self.tracked_out.unlink()
        artifact = self.run_ctx.stage_dir("09-review") / "concept-map.json"
        payload = json.loads(artifact.read_text())
        payload["chapter_id"] = "class-9-other"
        artifact.write_text(json.dumps(payload), encoding="utf-8")
        self.syllabus_path.unlink()
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        with self.assertRaises(StageError):
            self._run(llm2)
        self.assertEqual(llm2.calls, [])
        self.assertFalse(self.tracked_out.exists())
        status = json.loads((self.run_ctx.dir / "status.json").read_text())
        self.assertEqual(status["stages"]["09-review"]["state"], "failed")

    def test_resume_rechecks_a_rule_broken_fixer_draft(self) -> None:
        # A fixer page saved with unresolved deterministic rule hits must not
        # become a clean resume shortcut: final 09 re-runs the content rules on
        # the adopted draft and routes the citation failure back to 10.
        self.cfg = dataclasses.replace(
            self.cfg,
            data={
                **self.cfg.data,
                "repair": {**self.cfg.repair, "code_rounds": 1},
            },
        )
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        first = sections[0]
        corrected = {sid: "k1" for sid in sections}
        uncited = {
            "analysis": "add an uncited teaching block",
            "files": {},
            "blocks": [
                {
                    "id": "b-09",
                    "type": "text",
                    "spec": {"paragraphs": ["The commutator reverses the current."]},
                    "citations": [],
                    "section_id": first,
                }
            ],
            "concept_map": corrected,
        }
        cited = {
            "analysis": "same teaching block with its ground-truth citation",
            "files": {},
            "blocks": [
                {
                    "id": "b-09",
                    "type": "text",
                    "spec": {"paragraphs": ["The commutator reverses the current."]},
                    "citations": [
                        {
                            "claim_id": "claim-01",
                            "source_id": "ncert",
                            "locator": "page 97",
                        }
                    ],
                    "section_id": first,
                }
            ],
            "concept_map": corrected,
        }
        llm = TwoPlanLLM(uncited, cited)
        with self.assertRaises(StageError):
            self._run(llm)
        # Resume adopts the saved bad page; 09 must catch it before any pass.
        self._run(llm)
        ledger = [
            json.loads(line)
            for line in (self.run_ctx.dir / "issues_ledger.jsonl")
            .read_text()
            .strip()
            .splitlines()
        ]
        self.assertTrue(
            any(
                row.get("call") == "rules"
                and row.get("category") == "fact"
                and "no citations" in row.get("message", "")
                for row in ledger
            ),
            ledger,
        )
        review_out = json.loads(
            (self.run_ctx.stage_dir("09-review") / "output.json").read_text()
        )
        self.assertEqual(review_out["verdict"], "pass")
        fix_out = json.loads(
            (self.run_ctx.stage_dir("10-reviewfix") / "output.json").read_text()
        )
        self.assertTrue(
            next(block for block in fix_out["page"]["blocks"] if block["id"] == "b-09")[
                "citations"
            ]
        )

    def test_already_ok_resume_rejects_pass_with_fatal_issue(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        llm = MockLLM(
            {
                "analysis": "map every section",
                "files": {},
                "concept_map": corrected,
            }
        )
        self._run(llm)
        report_path = self.run_ctx.stage_dir("09-review") / "output.json"
        report = json.loads(report_path.read_text())
        report["issues"].append(
            {
                "severity": "fatal",
                "category": "fact",
                "message": "tampered fatal finding on a passing report",
            }
        )
        report_path.write_text(json.dumps(report), encoding="utf-8")
        llm2 = MockLLM({"analysis": "noop", "files": {}})
        with self.assertRaises(StageError):
            self._run(llm2)
        self.assertEqual(llm2.calls, [])

    def test_saved_pass_resume_revalidates_deterministic_rules(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        block = {
            "id": "b-09",
            "type": "text",
            "spec": {"paragraphs": ["The commutator reverses the current."]},
            "citations": [
                {"claim_id": "claim-01", "source_id": "ncert", "locator": "page 97"}
            ],
            "section_id": sections[0],
        }
        plan = {
            "analysis": "add cited teaching content",
            "files": {},
            "blocks": [block],
            "concept_map": corrected,
        }
        self._run(MockLLM(plan))
        # Simulate a legacy/tampered already-ok run whose adopted draft violates
        # the deterministic citation rule. Resume must not trust status alone.
        fix_path = self.run_ctx.stage_dir("10-reviewfix") / "output.json"
        fix_out = json.loads(fix_path.read_text())
        next(b for b in fix_out["page"]["blocks"] if b["id"] == "b-09")[
            "citations"
        ] = []
        fix_path.write_text(json.dumps(fix_out), encoding="utf-8")
        llm = MockLLM(plan)
        self._run(llm)
        self.assertIn("10-reviewfix", llm.calls)
        review_out = json.loads(
            (self.run_ctx.stage_dir("09-review") / "output.json").read_text()
        )
        self.assertEqual(review_out["verdict"], "pass")

    # ------------------------- full rule suite on fixer corrections (#118)
    def test_uncited_fixer_block_costs_the_round_and_feeds_back(self) -> None:
        # issue #118 review follow-up (major): a fixer correction that
        # violates a deterministic rule (here: a text block with
        # `citations: []`, fatal per factory.checks.rule_citations) is
        # lint-broken like any other fix failure - the round is spent, the
        # rule finding is the NEXT round's feedback, and only the CITED
        # correction re-reviews and passes. Uncited teaching content must
        # never be encodable as valid fixer behavior.
        seeded = _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        del seeded
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        first = sections[0]
        corrected = {sid: "k1" for sid in sections}
        uncited = {
            "analysis": "add a teaching block under the mapped section",
            "files": {},
            "blocks": [
                {
                    "id": "b-09",
                    "type": "text",
                    "spec": {"paragraphs": ["The commutator reverses the current."]},
                    "citations": [],
                    "section_id": first,
                }
            ],
            "concept_map": corrected,
        }
        cited = {
            "analysis": "same teaching block, now citing its ground-truth claim",
            "files": {},
            "blocks": [
                {
                    "id": "b-09",
                    "type": "text",
                    "spec": {"paragraphs": ["The commutator reverses the current."]},
                    "citations": [
                        {
                            "claim_id": "claim-01",
                            "source_id": "ncert",
                            "locator": "page 97",
                        }
                    ],
                    "section_id": first,
                }
            ],
            "concept_map": corrected,
        }
        llm = TwoPlanLLM(uncited, cited)
        self._run(llm)
        history = json.loads(
            (self.run_ctx.stage_dir("10-reviewfix") / "history.json").read_text()
        )
        # round 1 was lint-broken BY THE RULE SUITE (citations rule, not just
        # the diagram rule)
        self.assertTrue(
            any("no citations" in hit for hit in history[0]["lint_hits"]),
            history[0]["lint_hits"],
        )
        # two rounds were spent (the repair round is real, it costs budget)
        self.assertEqual(len(history), 2)
        # the rule finding was the second round's feedback (errors-as-context)
        fixer_msgs = [t for s, t in llm.user_msgs if s == "10-reviewfix"]
        self.assertIn("no citations", fixer_msgs[1], fixer_msgs[1][:400])
        # the final re-review passed on the cited correction
        review_out = json.loads(
            (self.run_ctx.stage_dir("09-review") / "output.json").read_text()
        )
        self.assertEqual(review_out["verdict"], "pass")
        # the corrected map persisted from the pass
        self.assertTrue(self.tracked_out.exists())
        tracked = json.loads(self.tracked_out.read_text())
        self.assertEqual(tracked["section_concept_map"], corrected)

    # ---------------------------------- new-block section identity + manifest
    def test_fixer_appended_block_lands_in_its_declared_section_and_manifest(
        self,
    ) -> None:
        # issue #118: a teaching block the fixer appends with an explicit
        # section_id is rendered under THAT section (never silently inherited
        # by reader order) and the refreshed manifest names it (sections'
        # block_ids, block map, counts, content hash) before the re-review.
        seeded = _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        first = sections[0]
        last = sections[-1]
        corrected = {sid: "k1" for sid in sections}
        teaching_block = {
            "id": "b-09",
            "type": "text",
            "spec": {
                "paragraphs": [
                    "The motor spins because the commutator reverses the current in the coil."
                ]
            },
            # issue #118 review follow-up (major): a fixer-appended factual
            # block is page content - it must CITE a ground-truth claim, or
            # the deterministic citations rule costs the fix its round.
            "citations": [
                {"claim_id": "claim-01", "source_id": "ncert", "locator": "page 97"}
            ],
            "section_id": first,  # declared: appended at the END of the draft
        }
        llm = MockLLM(
            {
                "analysis": "add a real teaching block under the mapped section",
                "files": {},
                "blocks": [teaching_block],
                "concept_map": corrected,
            }
        )
        self._run(llm)
        manifest = json.loads(
            (
                Path(self.run_ctx.load_stage_output("06-render")["topic_dir"])
                / "manifest.json"
            ).read_text()
        )
        self.assertEqual(
            self.run_ctx.load_stage_output("06-render")["manifest"], manifest
        )
        # the appended block sits in its DECLARED section, not the last one
        self.assertIn("b-09", manifest["blocks"])
        self.assertEqual(manifest["blocks"]["b-09"]["section_id"], first)
        by_section = {s["id"]: s["block_ids"] for s in manifest["sections"]}
        self.assertIn("b-09", by_section[first])
        self.assertNotIn("b-09", by_section.get(last, []))
        self.assertEqual(
            manifest["counts"]["lesson_blocks"],
            seeded["render_out"]["manifest"]["counts"]["lesson_blocks"] + 1,
        )
        # the legacy per-type counts refresh with the same round (issue #118
        # review follow-up, minor): a consumer reading block_counts.diagram
        # (evals/checkers/synthesizer_checks.py) must not see a stale value
        self.assertEqual(
            manifest["block_counts"]["text"],
            seeded["render_out"]["manifest"]["block_counts"]["text"] + 1,
        )
        # the rebuilt page renders the block inside the declared section wrapper
        html = (
            Path(self.run_ctx.load_stage_output("06-render")["topic_dir"])
            / "index.html"
        ).read_text()
        self.assertIn('id="b-09"', html)
        # the scoped keyword gate passes on the teaching content: re-review ok
        review_out = json.loads(
            (self.run_ctx.stage_dir("09-review") / "output.json").read_text()
        )
        self.assertEqual(review_out["verdict"], "pass")

    def test_unknown_fixer_section_id_costs_the_round(self) -> None:
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        corrected = {sid: "k1" for sid in sections}
        base_block = {
            "id": "b-09",
            "type": "text",
            "spec": {"paragraphs": ["The commutator reverses the current."]},
            "citations": [
                {"claim_id": "claim-01", "source_id": "ncert", "locator": "page 97"}
            ],
        }
        bad = {
            "analysis": "declare a section that does not exist",
            "files": {},
            "blocks": [{**base_block, "section_id": "sec-99"}],
            "concept_map": corrected,
        }
        good = {
            "analysis": "declare the real first section",
            "files": {},
            "blocks": [{**base_block, "section_id": sections[0]}],
            "concept_map": corrected,
        }
        self._run(TwoPlanLLM(bad, good))
        history = json.loads(
            (self.run_ctx.stage_dir("10-reviewfix") / "history.json").read_text()
        )
        self.assertTrue(
            any("section_id" in hit for hit in history[0]["lint_hits"]),
            history[0]["lint_hits"],
        )
        render_out = self.run_ctx.load_stage_output("06-render")
        manifest = render_out["manifest"]
        self.assertEqual(manifest["blocks"]["b-09"]["section_id"], sections[0])
        from factory.hooks import hook_issues

        html = (Path(render_out["topic_dir"]) / "index.html").read_text()
        self.assertEqual(hook_issues(html, manifest), [])

    # ------------------------------- section-scoped keyword coverage (#118)
    def test_remap_without_teaching_is_flagged_by_the_scoped_gate(self) -> None:
        # seeded "remap without teaching" defect: k1's keyword (commutator)
        # appears ONLY in a block under sec-02 while k1 is mapped to sec-01.
        # The SECTION-SCOPED gate must flag it (a global text search would
        # pass - that was the pre-#118 behavior).
        two_concepts = {
            "chapter_id": "class-9-motion",
            "class": 9,
            "title": "Motion",
            "concepts": [
                {
                    "concept_id": "k1",
                    "title": "Motion basics",
                    "description": "Distance, displacement and speed",
                },
                {
                    "concept_id": "k2",
                    "title": "Forces",
                    "description": "How forces change motion",
                },
            ],
        }
        self.syllabus_path = _write_test_syllabus(self.tmp, two_concepts)
        self.addCleanup(lambda: setattr(self, "syllabus_path", None))
        _seed(self.tmp, self.run_ctx, self.cfg, concept_map={})
        sections = [s["id"] for s in _seeded_sections(self.run_ctx)]
        remap = {sections[0]: "k1", sections[-1]: "k2"}
        # remap everything to k1 EXCEPT the section that owns the keyword text
        remap = {sid: "k1" for sid in sections}
        remap[sections[-1]] = "k2"
        plan = {
            "analysis": "remap without teaching",
            "files": {},
            "blocks": [
                {
                    "id": "b-10",
                    "type": "text",
                    "spec": {"paragraphs": ["A motor uses a commutator."]},
                    "citations": [
                        {
                            "claim_id": "claim-01",
                            "source_id": "ncert",
                            "locator": "page 97",
                        }
                    ],
                    "section_id": sections[-1],
                }
            ],
            "concept_map": remap,
        }
        llm = MockLLM(plan)
        with (
            mock.patch(
                "factory.concept_map_verify.TOPIC_KEYWORDS",
                {"k1 motor": ("k1", ("commutator",))},
            ),
            self.assertRaises(StageError),
        ):
            self._run(llm)
        review_out = json.loads(
            (self.run_ctx.stage_dir("09-review") / "output.json").read_text()
        )
        self.assertEqual(review_out["verdict"], "fail")
        self.assertTrue(
            any(
                i["category"] == "concept_map" and "keywords" in i["message"]
                for i in review_out["issues"]
            ),
            review_out["issues"],
        )


class EffectiveConceptMapResume(unittest.TestCase):
    """`factory.stages._effective_concept_map` re-derives the map a resumed
    review loop must judge from run artifacts, in the order the events
    happened (fixer correction > last judged map > 02-generate's map)."""

    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp())
        self.cfg, _ = make_cfg(self.tmp)
        self.cfg = dataclasses.replace(self.cfg, root=REPO_ROOT)
        self.run_ctx = RunContext(
            self.cfg.repo_path(self.cfg.paths["runs"]), "t-eff-map"
        )
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)

    def _seed(self, **stage_outputs: Any) -> None:
        for stage_id, output in stage_outputs.items():
            self.run_ctx.save_stage_output(stage_id, output)

    def test_fixer_correction_wins_over_stale_sources(self) -> None:
        self._seed(
            **{
                "02-generate": {"concept_map": {"sec-01": "m1"}},
                "09-review": {"concept_map": {"sec-01": "m2"}},
                "10-reviewfix": {"concept_map": {"sec-01": "m3"}},
            }
        )
        self.assertEqual(stages._effective_concept_map(self.run_ctx), {"sec-01": "m3"})

    def test_last_judged_report_map_is_the_second_source(self) -> None:
        # the fixer's LAST round kept the previous map (concept_map: None)
        self._seed(
            **{
                "02-generate": {"concept_map": {"sec-01": "m1"}},
                "09-review": {"concept_map": {"sec-01": "m2"}},
                "10-reviewfix": {"concept_map": None},
            }
        )
        self.assertEqual(stages._effective_concept_map(self.run_ctx), {"sec-01": "m2"})

    def test_falls_back_to_the_generated_map(self) -> None:
        self._seed(**{"02-generate": {"concept_map": {"sec-01": "m1"}}})
        self.assertEqual(stages._effective_concept_map(self.run_ctx), {"sec-01": "m1"})

    def test_missing_artifacts_yield_an_empty_map(self) -> None:
        self._seed(**{"02-generate": {"blocks": {"blocks": []}}})
        self.assertEqual(stages._effective_concept_map(self.run_ctx), {})

    def test_explicit_empty_fixer_correction_is_never_discarded(self) -> None:
        # issue #118 (minor): presence of the field, not truthiness, decides -
        # an explicit `{}` correction replaces a stale map instead of being
        # silently dropped in favour of the last judged map.
        self._seed(
            **{
                "02-generate": {"concept_map": {"sec-01": "m1"}},
                "09-review": {"concept_map": {"sec-01": "m1"}},
                "10-reviewfix": {"concept_map": {}},
            }
        )
        self.assertEqual(stages._effective_concept_map(self.run_ctx), {})

    def test_explicit_empty_judged_map_is_the_second_source(self) -> None:
        self._seed(
            **{
                "02-generate": {"concept_map": {"sec-01": "m1"}},
                "09-review": {"concept_map": {}},
            }
        )
        self.assertEqual(stages._effective_concept_map(self.run_ctx), {})


if __name__ == "__main__":
    unittest.main()
