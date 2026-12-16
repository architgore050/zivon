"""Key-free content-parity and static-build checks for Concept Set B (Edition).

The tests run the static builder into a temporary directory, then compare the
generated pages against the preserved content JSON.  No network, browser or
secret is needed.
"""

from __future__ import annotations

import html
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BUILDER = ROOT / "scripts" / "frontend" / "build.py"
FRONTEND = ROOT / "frontend"


def read_json(path: Path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def esc(value) -> str:
    return html.escape(str(value), quote=True)


class BuiltSiteParityTest(unittest.TestCase):
    tmpdir: tempfile.TemporaryDirectory
    out: Path
    catalogue: dict
    topics: list[dict]

    @classmethod
    def setUpClass(cls):
        cls.tmpdir = tempfile.TemporaryDirectory(prefix="zivon-bench-site-")
        cls.out = Path(cls.tmpdir.name)
        proc = subprocess.run(
            [
                sys.executable,
                str(BUILDER),
                "--content",
                str(FRONTEND),
                "--out",
                str(cls.out),
            ],
            cwd=ROOT,
            check=False,
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            raise AssertionError(
                "static builder failed:\nSTDOUT:\n"
                + proc.stdout
                + "\nSTDERR:\n"
                + proc.stderr
            )
        cls.catalogue = read_json(FRONTEND / "catalogue.json")
        cls.topics = cls.catalogue["topics"]

    @classmethod
    def tearDownClass(cls):
        cls.tmpdir.cleanup()

    def page(self, rel: str) -> str:
        path = self.out / rel
        self.assertTrue(path.is_file(), f"missing built page {rel}")
        return path.read_text(encoding="utf-8")

    def assert_contains(self, page: str, needle: str, label: str) -> None:
        if needle not in page:
            preview = str(needle).replace("\n", " ")[:100]
            self.fail(f"{label}: missing expected content {preview!r}")

    def test_catalogue_is_ten_topics_three_locales_each(self):
        self.assertEqual(len(self.topics), 10)
        for topic in self.topics:
            self.assertEqual(topic["locales_available"], ["en", "hi", "hi-Latn"])
            self.assertEqual(len(topic["localized_hrefs"]), 3)

    def test_public_pages_exist(self):
        for rel in (
            "index.html",
            "courses/index.html",
            "how-it-works/index.html",
            "about/index.html",
            "accessibility/index.html",
            "privacy/index.html",
            "404.html",
        ):
            with self.subTest(rel=rel):
                self.assertGreater(len(self.page(rel)), 1000)

    def test_every_lesson_page_renders_every_block_in_its_locale(self):
        counters = {
            "text": 0,
            "check": 0,
            "worked_example": 0,
            "reveal": 0,
            "diagram": 0,
            "simulation": 0,
        }
        for topic in self.topics:
            for locale in topic["locales_available"]:
                with self.subTest(topic=topic["chapter_id"], locale=locale):
                    rel = topic["localized_hrefs"][locale]
                    page = self.page(rel)
                    bundle = read_json(
                        FRONTEND
                        / Path(topic["href"]).parent
                        / "i18n"
                        / f"{locale}.json"
                    )
                    for block in bundle["blocks"]:
                        block_id = block["id"]
                        block_type = block["type"]
                        counters[block_type] += 1
                        self.assert_contains(
                            page,
                            f'data-block-id="{esc(block_id)}"',
                            f"{block_id} block id",
                        )
                        self.assert_contains(
                            page,
                            f'data-block-type="{esc(block_type)}"',
                            f"{block_id} block type",
                        )
                        spec = block.get("spec") or {}
                        if block_type == "text":
                            for paragraph in spec.get("paragraphs", []):
                                self.assert_contains(
                                    page, esc(paragraph), f"{block_id} paragraph"
                                )
                        elif block_type == "check":
                            self.assert_contains(
                                page,
                                esc(spec.get("question", "")),
                                f"{block_id} question",
                            )
                            for option in spec.get("options", []):
                                self.assert_contains(
                                    page, esc(option), f"{block_id} option"
                                )
                            self.assert_contains(
                                page,
                                esc(spec.get("explanation", "")),
                                f"{block_id} explanation",
                            )
                            if spec.get("format") == "numeric":
                                self.assert_contains(
                                    page,
                                    f'data-answer="{esc(spec.get("answer", ""))}"',
                                    f"{block_id} numeric answer",
                                )
                            else:
                                self.assert_contains(
                                    page,
                                    f'data-answer-index="{esc(spec.get("answer_index", ""))}"',
                                    f"{block_id} answer index",
                                )
                        elif block_type == "worked_example":
                            self.assert_contains(
                                page,
                                esc(spec.get("problem", "")),
                                f"{block_id} problem",
                            )
                            self.assert_contains(
                                page, esc(spec.get("answer", "")), f"{block_id} answer"
                            )
                            for index, step in enumerate(spec.get("steps", [])):
                                self.assert_contains(
                                    page,
                                    esc(step.get("title", "")),
                                    f"{block_id} step {index} title",
                                )
                                self.assert_contains(
                                    page,
                                    esc(step.get("detail", "")),
                                    f"{block_id} step {index} detail",
                                )
                        elif block_type == "reveal":
                            self.assert_contains(
                                page,
                                esc(spec.get("title", "")),
                                f"{block_id} reveal title",
                            )
                            for index, step in enumerate(spec.get("steps", [])):
                                self.assert_contains(
                                    page,
                                    esc(step.get("title", "")),
                                    f"{block_id} step {index} title",
                                )
                                self.assert_contains(
                                    page,
                                    esc(step.get("detail", "")),
                                    f"{block_id} step {index} detail",
                                )
                        elif block_type == "diagram":
                            self.assert_contains(
                                page,
                                esc(spec.get("caption", "")),
                                f"{block_id} caption",
                            )
                            self.assert_contains(page, "<svg", f"{block_id} inline svg")
                        elif block_type == "simulation":
                            for key in (
                                "title",
                                "description",
                                "learning_goal",
                                "default_behaviour",
                            ):
                                self.assert_contains(
                                    page, esc(spec.get(key, "")), f"{block_id} {key}"
                                )
                            for control in spec.get("controls", []):
                                self.assert_contains(
                                    page,
                                    esc(control.get("label", "")),
                                    f"{block_id} control label",
                                )
                    block_section_ids = {b.get("section_id") for b in bundle["blocks"]}
                    for section in bundle["lesson"].get("sections", []):
                        if section.get("id") in block_section_ids:
                            self.assert_contains(
                                page,
                                esc(section.get("title", "")),
                                f"section {section.get('id')} title",
                            )
                    for objective in bundle["lesson"].get("objectives", []):
                        self.assert_contains(page, esc(objective), "objective")
                    for item in bundle["lesson"].get("glossary", []):
                        self.assert_contains(
                            page, esc(item.get("term", "")), "glossary term"
                        )
                        self.assert_contains(
                            page, esc(item.get("definition", "")), "glossary definition"
                        )

        self.assertEqual(counters["text"], 109 * 3)
        self.assertEqual(counters["check"], 176 * 3)
        self.assertEqual(counters["worked_example"], 86 * 3)
        self.assertEqual(counters["reveal"], 29 * 3)
        self.assertEqual(counters["diagram"], 27 * 3)
        self.assertEqual(counters["simulation"], 10 * 3)

    def test_every_available_narration_reference_is_in_the_page(self):
        total = 0
        for topic in self.topics:
            lesson_dir = FRONTEND / Path(topic["href"]).parent
            for locale in topic["locales_available"]:
                manifest_path = (
                    lesson_dir / "manifest.json"
                    if locale == "en"
                    else lesson_dir / locale / "manifest.json"
                )
                manifest = read_json(manifest_path)
                narration = (manifest.get("narration") or {}).get("blocks") or {}
                page = self.page(topic["localized_hrefs"][locale])
                for block_id, item in narration.items():
                    if item.get("available") and item.get("path"):
                        total += 1
                        self.assert_contains(
                            page,
                            f'data-audio-src="/{esc(item["path"].lstrip("/"))}"',
                            f"{block_id} audio",
                        )
        self.assertEqual(total, 582)

    def test_language_switch_links_and_html_lang(self):
        for topic in self.topics:
            for locale in topic["locales_available"]:
                page = self.page(topic["localized_hrefs"][locale])
                self.assertIn(f'html lang="{esc(locale)}"', page)
                for target in topic["locales_available"]:
                    href = "/" + topic["localized_hrefs"][target].lstrip("/")
                    self.assert_contains(
                        page, f'href="{esc(href)}"', f"language link {target}"
                    )
                self.assert_contains(page, 'aria-current="page"', "active language tab")

    def test_home_has_the_featured_lesson_and_real_counts(self):
        page = self.page("index.html")
        self.assert_contains(page, esc(self.topics[2]["title"]), "featured title")
        self.assert_contains(page, "176", "checks count")
        self.assert_contains(page, "31", "featured checks count")
        self.assert_contains(
            page,
            "Refraction through a rectangular glass slab",
            "featured diagram caption",
        )
        self.assert_contains(
            page,
            "Which one of the following materials cannot be used to make a lens?",
            "sample check question",
        )
        self.assert_contains(
            page,
            "A lens is made of a transparent material.",
            "sample check explanation",
        )
        self.assert_contains(page, 'data-check-id="b-32"', "sample check form")

    def test_catalogue_lists_every_lesson_and_language_link(self):
        page = self.page("courses/index.html")
        for topic in self.topics:
            self.assert_contains(
                page, esc(topic["title"]), f"{topic['chapter_id']} title"
            )
            for locale in topic["locales_available"]:
                href = "/" + topic["localized_hrefs"][locale].lstrip("/")
                self.assert_contains(
                    page, f'href="{esc(href)}"', f"{topic['chapter_id']} {locale} link"
                )

    def test_no_third_party_assets_or_inline_scripts(self):
        for path in self.out.rglob("*.html"):
            text = path.read_text(encoding="utf-8")
            self.assertNotIn('src="http', text, f"external script/image in {path}")
            self.assertNotIn('href="http', text, f"external link/style in {path}")
            self.assertNotIn("<script>", text, f"inline script in {path}")
            self.assertNotIn(" style=", text, f"inline style in {path}")
            self.assertIn("Content-Security-Policy", text)

    def test_every_lesson_has_one_h1_and_a_skip_link(self):
        for topic in self.topics:
            page = self.page(topic["localized_hrefs"]["en"])
            self.assertEqual(page.count("<h1"), 1)
            self.assertEqual(page.count('class="skip-link"'), 1)


if __name__ == "__main__":
    unittest.main()
