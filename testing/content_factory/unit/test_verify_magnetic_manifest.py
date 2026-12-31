"""Unit tests for the `_BlockText` parser in `scripts/verify_magnetic_manifest.py`.

The verifier attributes rendered lesson text to `b-NN` blocks so the offline
concept-coverage check reads what the student actually gets. These tests pin
the two properties the coverage check depends on: nested/void tags keep text
with the enclosing block, and one block's text never leaks into another.
"""

from __future__ import annotations

import importlib.util
import sys
import unittest
from pathlib import Path
from types import ModuleType

REPO_ROOT = Path(__file__).resolve().parents[3]
SCRIPT = REPO_ROOT / "scripts" / "verify_magnetic_manifest.py"


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("verify_magnetic_manifest", SCRIPT)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


verifier = _load_script()


class BlockTextTests(unittest.TestCase):
    def parse(self, html: str) -> dict[str, list[str]]:
        parser = verifier._BlockText()
        parser.feed(html)
        return parser.texts

    def test_nested_tags_stay_attributed_to_the_enclosing_block(self) -> None:
        texts = self.parse(
            '<div id="b-01"><p>alpha <span>beta</span></p></div>'
            '<div id="b-02"><p>gamma</p></div>'
        )
        self.assertEqual(texts, {"b-01": ["alpha ", "beta"], "b-02": ["gamma"]})

    def test_void_tags_do_not_steal_following_text(self) -> None:
        texts = self.parse('<div id="b-01">one<br/>two<img src="x.png"/>three</div>')
        self.assertEqual(texts, {"b-01": ["one", "two", "three"]})

    def test_unclosed_void_tag_does_not_break_the_next_block(self) -> None:
        # `<hr>` has no end tag; the next `</div>` must still close b-01 and
        # b-02 must start clean.
        texts = self.parse('<div id="b-01">first<hr></div><div id="b-02">second</div>')
        self.assertEqual(texts, {"b-01": ["first"], "b-02": ["second"]})

    def test_nested_block_ids_attribute_to_the_innermost_open_block(self) -> None:
        texts = self.parse('<div id="b-01">outer<div id="b-02">inner</div>after</div>')
        self.assertEqual(texts, {"b-01": ["outer", "after"], "b-02": ["inner"]})

    def test_one_blocks_text_never_leaks_into_another(self) -> None:
        texts = self.parse(
            '<section id="b-01"><p>first block</p></section>'
            '<section id="b-02"><p>second block</p></section>'
        )
        self.assertNotIn("second block", texts["b-01"])
        self.assertNotIn("first block", texts["b-02"])

    def test_text_outside_any_block_is_ignored(self) -> None:
        texts = self.parse('outside<div id="b-01">inside</div>trailing')
        self.assertEqual(texts, {"b-01": ["inside"]})

    def test_whitespace_only_data_is_skipped(self) -> None:
        self.assertEqual(self.parse('<div id="b-01">  \n  </div>'), {})

    def test_non_block_ids_do_not_start_a_block(self) -> None:
        texts = self.parse(
            '<div id="not-a-block">ignored</div><div id="b-7">kept</div>'
        )
        self.assertEqual(texts, {"b-7": ["kept"]})


if __name__ == "__main__":
    unittest.main()
