"""Written-response item types (short, case_based, long) and the 15-85 bank cap.

The CBSE blueprint assigns written-response items to real papers; the P2 gate
must accept them without weakening any existing rule (source, concept, script,
explanation, duplicates, coverage, difficulty mix, answer balance).
"""

from __future__ import annotations

import copy
import json
import unittest
from pathlib import Path

from factory.assessment import ITEM_TYPES, LANGUAGES
from factory.assessment.config import AssessmentConfig, catalog_book_ids
from factory.assessment.pack import flatten_questions
from factory.assessment.timepriors import build as build_priors
from factory.assessment.validators import (
    ItemGatePolicy,
    gate_report,
    validate_item,
    validate_item_bank,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
CHAPTER_ID = "class-10-light-reflection-and-refraction"
WRITTEN_TYPES = ("short", "case_based", "long")
_TYPE_CYCLE = ("mcq", "numeric", "assertion_reason", "short", "case_based", "long")
_DIFFICULTY_CYCLE = (
    "easy",
    "medium",
    "hard",
    "medium",
    "easy",
    "medium",
    "hard",
    "medium",
)


def _locale_texts(lang: str, number: int) -> tuple[str, str, str]:
    if lang == "hi":
        return (
            f"प्रश्न {number}: दर्पण और लेंस के गुणों की व्याख्या कीजिए।",
            "यह उत्तर दिए गए NCERT अनुभाग के नियम और सूत्र पर आधारित है।",
            "चित्र का उपयोग करके कोणों और दूरी की गणना स्पष्ट रूप से लिखें।",
        )
    if lang == "hi-Latn":
        return (
            f"Sawaal {number}: Darpan aur lens ke gunon ki vyakhya kijiye.",
            "Yah uttar diye gaye NCERT section ke niyam aur sutra par aadharit hai.",
            "Chitr ka upyog karke konon aur doori ki ganana spasht roop se likhen.",
        )
    return (
        f"Question {number}: Explain the mirror and lens rule with a worked step.",
        "This answer follows the law and formula stated in the cited NCERT section.",
        "State the sign convention, substitute the values and give the final unit.",
    )


def _make_item(number: int, item_type: str, concept: dict, difficulty: str) -> dict:
    section = concept["section_refs"][0]
    locales: dict[str, dict] = {}
    for lang in LANGUAGES:
        prompt, explanation, model_answer = _locale_texts(lang, number)
        payload: dict[str, object] = {"prompt": prompt, "explanation": explanation}
        if item_type in ("mcq", "assertion_reason"):
            payload["options"] = ["30°", "60°", "15°", "90°"]
            payload["misconception"] = (
                "Angles are measured from the normal, not the surface."
                if lang != "hi"
                else "कोण अभिलंब से मापे जाते हैं, सतह से नहीं।"
            )
        elif item_type in WRITTEN_TYPES:
            payload["model_answer"] = model_answer
        locales[lang] = payload
    answer: dict
    if item_type in ("mcq", "assertion_reason"):
        answer = {"index": (number - 1) % 4}
    elif item_type == "numeric":
        answer = {"value": 2.0, "tolerance": 0.1, "unit": "m"}
    else:
        answer = {"kind": "open"}
    item = {
        "item_id": f"q-c10-light-w{number:03d}",
        "concept_id": concept["concept_id"],
        "type": item_type,
        "difficulty": difficulty,
        "marks": 3 if item_type == "long" else (2 if item_type in WRITTEN_TYPES else 1),
        "computation_steps": 1 if item_type in ("numeric", *WRITTEN_TYPES) else 0,
        "source_ref": {"book_id": "ncert-science-10", "section": section},
        "answer": answer,
        "locales": locales,
    }
    if item_type in ("mcq", "assertion_reason") and (number - 1) % 4 == 0:
        item["distractor_index"] = ((number - 1) % 4 + 1) % 4
    return item


def _bank(chapter: dict, count: int = 30) -> dict:
    concepts = chapter["concepts"]
    items = [
        _make_item(
            number=n + 1,
            item_type=_TYPE_CYCLE[n % len(_TYPE_CYCLE)],
            concept=concepts[n % len(concepts)],
            difficulty=_DIFFICULTY_CYCLE[n % len(_DIFFICULTY_CYCLE)],
        )
        for n in range(count)
    ]
    return {
        "schema_version": 1,
        "chapter_id": CHAPTER_ID,
        "class": 10,
        "generator": "seed-asm-1",
        "source": {
            "book_id": "ncert-science-10",
            "chapter_number": 9,
            "chapter_title": chapter["title"],
            "source_type": "generated",
        },
        "items": items,
    }


class TestWrittenResponseItems(unittest.TestCase):
    cfg: AssessmentConfig
    syllabus: dict
    chapter: dict
    book_ids: set[str]
    policy: ItemGatePolicy
    written_item: dict

    @classmethod
    def setUpClass(cls) -> None:
        cls.cfg = AssessmentConfig.for_repo(REPO_ROOT)
        cls.syllabus = json.loads(cls.cfg.syllabus_path.read_text(encoding="utf-8"))
        cls.chapter = {
            chapter["chapter_id"]: chapter
            for entry in cls.syllabus["classes"]
            for chapter in entry["chapters"]
        }[CHAPTER_ID]
        cls.book_ids = catalog_book_ids(cls.cfg.catalog_path)
        cls.policy = ItemGatePolicy()
        cls.written_item = next(
            item for item in _bank(cls.chapter)["items"] if item["type"] == "short"
        )

    def rules(self, bank: dict) -> list[str]:
        return [
            issue.rule
            for issue in validate_item_bank(
                bank, self.chapter, self.policy, catalog_book_ids=self.book_ids
            )
        ]

    def item_rules(self, item: dict) -> set[str]:
        return {
            issue.rule
            for issue in validate_item(
                item, self.chapter, catalog_book_ids=self.book_ids
            )
        }

    def test_item_types_include_the_blueprints_written_responses(self) -> None:
        self.assertEqual(
            set(ITEM_TYPES),
            {"mcq", "numeric", "assertion_reason", "short", "case_based", "long"},
        )

    def test_valid_written_items_pass_the_full_bank_gate(self) -> None:
        for item_type in WRITTEN_TYPES:
            with self.subTest(item_type=item_type):
                bank = _bank(self.chapter, 30)
                for item in bank["items"]:
                    if item["type"] == "short":
                        item["type"] = item_type
                report = gate_report(
                    validate_item_bank(
                        bank,
                        self.chapter,
                        self.policy,
                        catalog_book_ids=self.book_ids,
                    )
                )
                self.assertEqual(report["verdict"], "pass", report["issues"])
                for item in bank["items"]:
                    if item["type"] == item_type:
                        self.assertEqual(item["answer"], {"kind": "open"})

    def test_missing_model_answer_is_rejected_in_every_locale(self) -> None:
        for lang in LANGUAGES:
            with self.subTest(lang=lang):
                item = copy.deepcopy(self.written_item)
                item["locales"][lang].pop("model_answer")
                self.assertIn("item.answer.model_answer", self.item_rules(item))

    def test_options_on_a_written_item_are_rejected(self) -> None:
        item = copy.deepcopy(self.written_item)
        for payload in item["locales"].values():
            payload["options"] = ["A", "B", "C", "D"]
        self.assertIn("item.answer.options", self.item_rules(item))

    def test_written_item_requires_answer_kind_open(self) -> None:
        item = copy.deepcopy(self.written_item)
        item["answer"] = {"index": 0}
        self.assertIn("item.answer.open", self.item_rules(item))
        item["answer"] = {"kind": "closed"}
        self.assertIn("item.schema", self.item_rules(item))

    def test_distractor_index_is_forbidden_on_written_items(self) -> None:
        item = copy.deepcopy(self.written_item)
        item["distractor_index"] = 1
        self.assertIn("item.answer.distractor", self.item_rules(item))

    def test_short_explanation_still_fails(self) -> None:
        item = copy.deepcopy(self.written_item)
        item["locales"]["en"]["explanation"] = "No."
        self.assertIn("item.explanation", self.item_rules(item))

    def test_script_rules_scan_model_answer(self) -> None:
        item = copy.deepcopy(self.written_item)
        item["locales"]["en"]["model_answer"] = "दर्पण के नियम से कोण बराबर है।"
        self.assertIn("item.language_script", self.item_rules(item))
        # A Hindi variant whose Devanagari appears only in model_answer passes;
        # removing it makes the whole variant Latin-only and fails.
        item = copy.deepcopy(self.written_item)
        item["locales"]["hi"]["prompt"] = "Prashna: Darpan ke niyam samjhaiye."
        item["locales"]["hi"]["explanation"] = (
            "Yah uttar NCERT section par aadharit hai."
        )
        item["locales"]["hi"]["model_answer"] = "दर्पण के नियम से कोण बराबर है।"
        self.assertNotIn("item.language_script", self.item_rules(item))
        item["locales"]["hi"]["model_answer"] = (
            "The angle of reflection equals incidence."
        )
        self.assertIn("item.language_script", self.item_rules(item))

    def test_bank_cap_allows_25_to_configured_max_and_rejects_one_more(self) -> None:
        max_items = AssessmentConfig.for_repo(REPO_ROOT).policy.max_items
        for count in (25, max_items):
            with self.subTest(count=count):
                report = gate_report(
                    validate_item_bank(
                        _bank(self.chapter, count),
                        self.chapter,
                        self.cfg.policy,
                        catalog_book_ids=self.book_ids,
                    )
                )
                self.assertEqual(report["verdict"], "pass", report["issues"])
        over_cap = validate_item_bank(
            _bank(self.chapter, max_items + 1),
            self.chapter,
            self.cfg.policy,
            catalog_book_ids=self.book_ids,
        )
        self.assertIn("bank.count", {issue.rule for issue in over_cap})

    def test_bank_level_checks_remain_strict(self) -> None:
        # Duplicate prompts (including written ones), concept coverage, difficulty
        # mix and objective answer balance are still enforced.
        dup = _bank(self.chapter, 30)
        dup["items"][-1]["locales"] = copy.deepcopy(dup["items"][0]["locales"])
        self.assertIn("item.duplicate_prompt", self.rules(dup))

        uncovered = _bank(self.chapter, 30)
        first_concept = self.chapter["concepts"][0]["concept_id"]
        uncovered["items"] = [
            i for i in uncovered["items"] if i["concept_id"] != first_concept
        ]
        self.assertIn("bank.concept_coverage", self.rules(uncovered))

        skewed = _bank(self.chapter, 30)
        for item in skewed["items"]:
            item["difficulty"] = "hard"
        self.assertIn("bank.difficulty_mix", self.rules(skewed))

        unbalanced = _bank(self.chapter, 30)
        for item in unbalanced["items"]:
            if item["type"] in ("mcq", "assertion_reason"):
                item["answer"] = {"index": 0}
        issues = validate_item_bank(
            unbalanced, self.chapter, self.policy, catalog_book_ids=self.book_ids
        )
        self.assertIn(
            "bank.answer_balance", {i.rule for i in issues if i.severity == "minor"}
        )

    def test_schema_rejects_unknown_locale_fields(self) -> None:
        item = copy.deepcopy(self.written_item)
        item["locales"]["en"]["unexpected"] = "typo"
        self.assertIn("item.schema", self.item_rules(item))

    def test_export_pack_and_time_priors_carry_written_items(self) -> None:
        bank = _bank(self.chapter, 30)
        priors = build_priors(self.cfg, self.chapter, {"items": bank["items"]})
        rows = flatten_questions(
            self.chapter,
            {
                "items": bank["items"],
                "generator": "seed-asm-1",
                "source": bank["source"],
            },
            priors,
            run_id="test-written",
        )
        self.assertEqual(len(rows), 90)
        written_rows = [r for r in rows if r["type"] in WRITTEN_TYPES]
        self.assertTrue(written_rows)
        for row in written_rows:
            self.assertEqual(row["answer"], {"kind": "open"})
            self.assertTrue(row["model_answer"])
            self.assertNotIn("options", row)
            self.assertGreaterEqual(row["expected_time_ms"], 15_000)


if __name__ == "__main__":
    unittest.main()
