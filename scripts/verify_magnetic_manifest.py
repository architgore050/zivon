"""Offline verification that the magnetic-effects lesson manifest grounds all
six curated syllabus concepts (the A2 orphan rule, checked without a model).

Run after a lesson regeneration, BEFORE updating the tracked concept map or
running the assessment bank:

    python scripts/verify_magnetic_manifest.py [repo_root]

Thin CLI over `factory.concept_map_verify.concept_coverage_problems` - the SAME
deterministic checker the 09-review concept-map gate runs inside the pipeline
(no test-specific fork, no weakening). Keyword coverage reads the rendered
lesson text from `frontend/courses/class-10-physics/<slug>/index.html` (the
published manifest's block map carries only type/section metadata, no text).
The checker's findings, in order:

1. the manifest names the expected chapter/class (checked here, CLI-level);
2. every section of the manifest is mapped in the tracked concept map;
3. every curated concept of the syllabus chapter owns at least one mapped
   section (no orphan concept - this is exactly A2's fatal `concept.orphan`);
4. the motor / electromagnetic-induction / generator topics the rationalised
   NCERT Class X book removed are actually covered by the mapped sections
   (title/content keyword check against the Siyavula-based supplements -
   `factory.concept_map_verify.TOPIC_KEYWORDS`).

Exit codes: 0 = all six concepts grounded; 1 = findings above (print, never
silently pass); 2 = missing manifest/map/syllabus inputs.
"""

from __future__ import annotations

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

# Run as `python scripts/verify_magnetic_manifest.py [repo]`; make the repo
# root importable so `factory` resolves regardless of cwd.
_REPO_ROOT = Path(__file__).resolve().parents[1]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from factory.concept_map_verify import TOPIC_KEYWORDS, concept_coverage_problems

SLUG = "magnetic-effects-of-electric-current"
CHAPTER = "class-10-magnetic-effects-of-electric-current"

__all__ = ["CHAPTER", "SLUG", "TOPIC_KEYWORDS", "load", "main"]

_BLOCK_ID = re.compile(r"^b-\d+$")


class _BlockText(HTMLParser):
    """Collect the rendered text of each ``b-NN`` block from a lesson page.

    The published manifest's ``blocks`` map carries only type/section metadata,
    so keyword coverage must read the page the student actually gets. Every
    block is rendered as an element whose ``id`` is the block id; nested tags
    are tracked so text is attributed to the innermost open block.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._stack: list[tuple[str, str | None]] = []
        self._active: list[str] = []
        self.texts: dict[str, list[str]] = {}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        element_id = dict(attrs).get("id") or ""
        block_id = element_id if _BLOCK_ID.match(element_id) else None
        self._stack.append((tag, block_id))
        if block_id is not None:
            self._active.append(block_id)

    def handle_endtag(self, tag: str) -> None:
        while self._stack:
            open_tag, block_id = self._stack.pop()
            if block_id is not None and self._active:
                self._active.pop()
            if open_tag == tag:
                break

    def handle_data(self, data: str) -> None:
        if self._active and data.strip():
            self.texts.setdefault(self._active[-1], []).append(data)


def _blocks_with_rendered_text(repo: Path, manifest: dict) -> list[dict]:
    """The manifest block map joined with each block's published page text."""
    page = repo / "frontend" / "courses" / "class-10-physics" / SLUG / "index.html"
    parser = _BlockText()
    if page.exists():
        parser.feed(page.read_text(encoding="utf-8", errors="replace"))
    blocks: list[dict] = []
    for block_id, meta in (manifest.get("blocks") or {}).items():
        entry = dict(meta) if isinstance(meta, dict) else {}
        entry["id"] = block_id
        text = " ".join(parser.texts.get(block_id, []))
        if text:
            entry["text"] = text
        blocks.append(entry)
    return blocks


def load(repo: Path) -> tuple[dict, dict, dict]:
    manifest_path = (
        repo / "frontend" / "courses" / "class-10-physics" / SLUG / "manifest.json"
    )
    cmap_path = (
        repo / "sources" / "syllabus" / "chapters" / f"{CHAPTER}.concept-map.json"
    )
    syll_path = repo / "sources" / "syllabus" / "syllabus.json"
    missing = [str(p) for p in (manifest_path, cmap_path, syll_path) if not p.exists()]
    if missing:
        print("missing inputs (run the lesson regeneration first):")
        for m in missing:
            print("  ", m)
        raise SystemExit(2)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    cmap = json.loads(cmap_path.read_text(encoding="utf-8"))
    syllabus = json.loads(syll_path.read_text(encoding="utf-8"))
    chapter = next(
        ch
        for entry in syllabus["classes"]
        for ch in entry["chapters"]
        if ch["chapter_id"] == CHAPTER
    )
    return manifest, cmap, chapter


def main() -> int:
    repo = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path.cwd()
    manifest, cmap, chapter = load(repo)

    problems: list[str] = []

    if manifest.get("chapter_id") not in (None, CHAPTER):
        problems.append(
            f"manifest chapter_id {manifest.get('chapter_id')!r} != {CHAPTER!r}"
        )

    sections = manifest.get("sections") or []
    concept_map = cmap.get("section_concept_map") or {}
    known = [c["concept_id"] for c in chapter["concepts"]]

    print(
        f"manifest sections: {len(sections)}  blocks: {len(manifest.get('blocks') or {})}"
    )
    for s in sections:
        print(f"  {s.get('id')}  {s.get('title')}")

    problems.extend(
        concept_coverage_problems(
            manifest,
            _blocks_with_rendered_text(repo, manifest),
            concept_map,
            known,
            topic_keywords=TOPIC_KEYWORDS,
        )
    )

    if problems:
        print("\nPROBLEMS:")
        for p in problems:
            print("  -", p)
        print(
            "\nNext: update sources/syllabus/chapters/"
            f"{CHAPTER}.concept-map.json so every new section is mapped and every "
            "curated concept owns a section, then commit the map with the lesson."
        )
        return 1
    print(
        "\nOK: every section is mapped, no orphan concept, all six curated "
        "concepts are grounded (A2's fatal checks pass offline)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
