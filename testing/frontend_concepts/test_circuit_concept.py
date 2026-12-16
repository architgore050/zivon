"""Key-free static checks for the Circuit frontend concept and preserved content."""

from __future__ import annotations

import gzip
import json
import re
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FRONTEND = ROOT / "frontend"
CONCEPT = "circuit"

PACK_CHAPTERS = [
    "class-9-describing-motion-around-us",
    "class-10-light-reflection-and-refraction",
    "class-10-the-human-eye-and-the-colourful-world",
    "class-10-electricity",
]


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


class CircuitConceptTests(unittest.TestCase):
    def test_concept_shell_assets_exist(self) -> None:
        index = FRONTEND / "index.html"
        self.assertTrue(index.is_file())
        html = index.read_text(encoding="utf-8")
        self.assertIn('id="main"', html)
        self.assertIn("assets/circuit/app.js", html)
        self.assertNotRegex(
            html.replace("http://www.w3.org/2000/svg", ""), r"https?://"
        )
        for relative in [
            "assets/circuit/circuit.css",
            "assets/circuit/app.js",
            "assets/circuit/core.js",
            "assets/circuit/lesson.js",
            "assets/circuit/sims.js",
            "assets/circuit/public-screens.js",
            "assets/circuit/practice-screens.js",
            "assets/circuit/auth-screens.js",
            "assets/circuit/study-screens.js",
            "assets/circuit/learning-screens.js",
            "assets/circuit/fonts/SpaceGrotesk-latin.woff2",
            "assets/circuit/fonts/IBMPlexSans-latin.woff2",
            "assets/circuit/fonts/IBMPlexMono-400.woff2",
            "assets/circuit/fonts/IBMPlexMono-600.woff2",
            "assets/circuit/fonts/NotoSansDevanagari-devanagari.woff2",
            "assets/circuit/fonts/OFL-SpaceGrotesk.txt",
            "assets/circuit/fonts/OFL-IBMPlexSans.txt",
            "assets/circuit/fonts/OFL-IBMPlexMono.txt",
            "assets/circuit/fonts/OFL-NotoSansDevanagari.txt",
        ]:
            self.assertTrue((FRONTEND / relative).is_file(), relative)

    def test_no_external_runtime_assets(self) -> None:
        for path in [
            FRONTEND / "index.html",
            *sorted((FRONTEND / "assets" / CONCEPT).glob("*.js")),
            FRONTEND / "assets" / CONCEPT / "circuit.css",
        ]:
            text = path.read_text(encoding="utf-8")
            text = text.replace("http://www.w3.org/2000/svg", "")
            self.assertNotRegex(text, r"https?://", f"external URL in {path}")
            self.assertNotRegex(text, r"@import\s+url\(", f"CSS import in {path}")

    def test_budget_soft_caps(self) -> None:
        css = FRONTEND / "assets" / CONCEPT / "circuit.css"
        js_gzip = sum(
            len(gzip.compress(path.read_bytes(), mtime=0))
            for path in (FRONTEND / "assets" / CONCEPT).glob("*.js")
        )
        self.assertLessEqual(len(gzip.compress(css.read_bytes(), mtime=0)), 50 * 1024)
        self.assertLessEqual(js_gzip, 150 * 1024)

    def test_catalogue_content_parity(self) -> None:
        catalogue = load_json(FRONTEND / "catalogue.json")
        topics = catalogue["topics"]
        self.assertEqual(len(topics), 10)
        totals: Counter[str] = Counter()
        for topic in topics:
            self.assertEqual(topic["locales_available"], ["en", "hi", "hi-Latn"])
            self.assertEqual(topic["languages"]["available"], ["en", "hi", "hi-Latn"])
            self.assertEqual(topic["missing_locales"], [])
            _, course, slug, _ = topic["href"].split("/")
            base = FRONTEND / "courses" / course / slug
            manifest = load_json(base / "manifest.json")
            self.assertEqual(manifest["chapter_id"], topic["chapter_id"])
            self.assertEqual(len(manifest["sections"]), len(topic["concepts"]))
            manifest_block_ids = list(manifest["blocks"].keys())
            self.assertEqual(len(manifest_block_ids), topic["counts"]["lesson_blocks"])
            for lang in topic["locales_available"]:
                i18n = load_json(base / "i18n" / f"{lang}.json")
                self.assertEqual(i18n["locale"], lang)
                self.assertEqual(i18n["status"], "verified")
                self.assertEqual(i18n["fallback_blocks"], [])
                self.assertEqual(len(i18n["blocks"]), len(manifest_block_ids))
                self.assertEqual(
                    [block["id"] for block in i18n["blocks"]], manifest_block_ids
                )
                by_type = Counter(block["type"] for block in i18n["blocks"])
                self.assertEqual(
                    dict(by_type),
                    {
                        key: value
                        for key, value in {
                            "text": topic["counts"]["text_blocks"],
                            "check": topic["counts"]["checks"],
                            "worked_example": topic["counts"]["worked_examples"],
                            "diagram": topic["counts"]["diagrams"],
                            "simulation": topic["counts"]["simulations"],
                            "reveal": topic["counts"]["reveals"],
                        }.items()
                        if value
                    },
                )
                totals.update(by_type)
                for block in i18n["blocks"]:
                    spec = block["spec"]
                    if block["type"] == "check":
                        fmt = spec.get("format")
                        self.assertIn(fmt, {"mcq", "numeric"})
                        if fmt == "mcq":
                            self.assertIsInstance(spec["answer_index"], int)
                            self.assertGreaterEqual(spec["answer_index"], 0)
                            self.assertLess(spec["answer_index"], len(spec["options"]))
                            if spec.get("answer") is not None:
                                self.assertEqual(
                                    spec["answer"],
                                    spec["options"][spec["answer_index"]],
                                )
                        else:
                            self.assertRegex(str(spec["answer"]), r"^-?\d+(?:\.\d+)?$")
                    elif block["type"] == "diagram":
                        self.assertIn("<svg", spec["svg"])
                        self.assertTrue(spec.get("caption"))
                    elif block["type"] == "simulation":
                        self.assertTrue(spec.get("title"))
                        self.assertTrue(spec.get("controls"))
                    elif block["type"] == "worked_example":
                        self.assertTrue(spec.get("problem"))
                        self.assertTrue(spec.get("steps"))
                        self.assertTrue(spec.get("answer"))
                    elif block["type"] == "reveal":
                        self.assertTrue(spec.get("steps"))
                    elif block["type"] == "text":
                        self.assertTrue(spec.get("paragraphs"))
        # 437 blocks per locale; total includes every locale.
        self.assertEqual(totals["text"], 327)
        self.assertEqual(totals["check"], 528)
        self.assertEqual(totals["worked_example"], 258)
        self.assertEqual(totals["diagram"], 81)
        self.assertEqual(totals["reveal"], 87)
        self.assertEqual(totals["simulation"], 30)

    def test_every_published_audio_reference_resolves(self) -> None:
        catalogue = load_json(FRONTEND / "catalogue.json")
        referenced = set()
        for topic in catalogue["topics"]:
            _, course, slug, _ = topic["href"].split("/")
            base = FRONTEND / "courses" / course / slug
            manifest = load_json(base / "manifest.json")
            narration = (manifest.get("narration") or {}).get("blocks") or {}
            for item in narration.values():
                if item.get("path"):
                    referenced.add(item["path"])
                    self.assertTrue((FRONTEND / item["path"]).is_file(), item["path"])
            for lang in topic["locales_available"]:
                lang_manifest = base / lang / "manifest.json"
                if lang_manifest.is_file():
                    for item in (
                        (load_json(lang_manifest).get("narration") or {}).get("blocks")
                        or {}
                    ).values():
                        if item.get("path"):
                            referenced.add(item["path"])
                            self.assertTrue(
                                (FRONTEND / item["path"]).is_file(), item["path"]
                            )
        self.assertGreater(len(referenced), 200)

    def test_practice_and_speaking_mirrors_match_sources(self) -> None:
        for chapter in PACK_CHAPTERS:
            for filename in ["questions.json", "speaking.json"]:
                mirror = FRONTEND / "practice" / "packs" / chapter / filename
                source = ROOT / "sources" / "assessment" / "packs" / chapter / filename
                self.assertTrue(mirror.is_file(), mirror)
                self.assertTrue(source.is_file(), source)
                self.assertEqual(
                    mirror.read_bytes(),
                    source.read_bytes(),
                    f"{mirror} drifted from source",
                )
        questions = load_json(
            FRONTEND
            / "practice"
            / "packs"
            / "class-9-describing-motion-around-us"
            / "questions.json"
        )["questions"]
        self.assertEqual(len(questions), 45)
        self.assertEqual({q["language"] for q in questions}, {"en", "hi", "hi-Latn"})
        speaking = load_json(
            FRONTEND / "practice" / "packs" / "class-10-electricity" / "speaking.json"
        )["prompts"]
        self.assertEqual(len(speaking), 9)
        self.assertTrue(
            all(
                prompt.get("model_answer") and prompt.get("key_ideas")
                for prompt in speaking
            )
        )

    def test_compliance_notice_copy_in_practice_module(self) -> None:
        text = (FRONTEND / "assets" / CONCEPT / "practice-screens.js").read_text(
            encoding="utf-8"
        )
        self.assertIn(
            "These practice questions are written by Zivon in the style of the CBSE Class ${classLevel} Science (Physics section) paper. They are not CBSE questions. Zivon is not affiliated with or endorsed by CBSE.",
            text,
        )
        self.assertIn(
            "ये अभ्यास प्रश्न ज़ीवोन द्वारा CBSE कक्षा ${classLevel} विज्ञान (भौतिकी खंड) के पेपर की शैली में लिखे गए हैं।",
            text,
        )
        self.assertIn("${email}", text)

    def test_lesson_renderer_covers_every_block_type_and_simulation(self) -> None:
        lesson_text = (FRONTEND / "assets" / CONCEPT / "lesson.js").read_text(
            encoding="utf-8"
        )
        for block_type in [
            "text",
            "worked_example",
            "reveal",
            "diagram",
            "simulation",
            "check",
        ]:
            self.assertIn(f"case '{block_type}'", lesson_text)
        sims_text = (FRONTEND / "assets" / CONCEPT / "sims.js").read_text(
            encoding="utf-8"
        )
        for sim_key in [
            "how-forces-affect-motion:b-16",
            "describing-motion-around-us:b-19",
            "describing-motion-around-us:b-25",
            "describing-motion-around-us:b-33",
            "units-and-measurement:b-23",
            "motion-in-a-straight-line:b-05",
            "motion-in-a-straight-line:b-09",
            "motion-in-a-plane:b-24",
            "laws-of-motion:b-36",
            "electricity:b-12",
        ]:
            self.assertIn(sim_key, sims_text)

    def test_evidence_files_exist(self) -> None:
        qa_report = ROOT / "docs" / "frontend" / "concepts" / CONCEPT / "qa-report.json"
        self.assertTrue(qa_report.is_file())
        report = load_json(qa_report)
        self.assertTrue(report.get("checks", {}).get("domParity"))
        self.assertEqual(report["checks"]["domParity"]["pages"], 30)
        self.assertEqual(report["checks"]["domParity"]["blocks"], 1311)
        parity = report["checks"]["domParity"]
        self.assertEqual(parity.get("diagramsInSvgNamespace"), 81)
        self.assertGreater(parity.get("diagramGeometryNodes", 0), 81)
        screenshots = ROOT / "docs" / "frontend" / "concepts" / CONCEPT / "screenshots"
        names = {path.name for path in screenshots.glob("*.png")}
        for required in [
            "home-desktop.png",
            "home-mobile.png",
            "lesson-desktop.png",
            "lesson-mobile.png",
            "lesson-check-desktop.png",
            "lesson-simulation-desktop.png",
            "lesson-diagram-desktop.png",
            "practice-desktop.png",
            "speaking-desktop.png",
            "login-mobile.png",
        ]:
            self.assertIn(required, names)

    def test_design_doctrine_and_concept_readme_exist(self) -> None:
        doctrine = ROOT / "docs" / "frontend" / "design-doctrine.md"
        readme = ROOT / "docs" / "frontend" / "concepts" / CONCEPT / "README.md"
        index = ROOT / "docs" / "frontend" / "README.md"
        for path in (doctrine, readme, index):
            self.assertTrue(path.is_file(), path)
            self.assertGreater(len(path.read_text(encoding="utf-8")), 800, path)
        self.assertIn("Circuit", doctrine.read_text(encoding="utf-8"))
        self.assertIn("Circuit", readme.read_text(encoding="utf-8"))

    def test_no_secret_or_old_frontend_reference(self) -> None:
        pattern = re.compile(
            r"(api[_-]?key|secret|token)\s*[:=]\s*['\"][A-Za-z0-9_-]{12,}['\"]",
            re.IGNORECASE,
        )
        for path in [
            FRONTEND / "index.html",
            *sorted((FRONTEND / "assets" / CONCEPT).glob("*.js")),
            FRONTEND / "assets" / CONCEPT / "circuit.css",
        ]:
            text = path.read_text(encoding="utf-8")
            self.assertNotRegex(text, pattern)
            self.assertNotIn("web/templates", text)
            self.assertNotIn("design-doctrine.md", text)


if __name__ == "__main__":
    unittest.main()
