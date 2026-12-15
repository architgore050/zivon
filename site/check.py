#!/usr/bin/env python3
"""Katha content + integrity check. Python 3 standard library only.

Runs over the built site in site/dist and fails (exit 1) on:
  - broken internal links or missing assets
  - external asset references (scripts, stylesheets, fonts, images)
  - missing lesson-locale pages or public pages
  - block-count / block-type mismatch against the source i18n JSON
  - pages missing landmarks, a skip link, a title, one h1 or a lang
  - duplicate ids
Prints a coverage table either way.

Usage: python3 site/check.py
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "site" / "dist"
FRONTEND = ROOT / "frontend"
CONTENT = ROOT / "content"
LOCALES = ["en", "hi", "hi-Latn"]

errors: list[str] = []
notes: list[str] = []


class Collector(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.hrefs: list[str] = []
        self.srcs: list[str] = []
        self.ids: list[str] = []
        self.tags: Counter[str] = Counter()
        self.h1 = 0
        self.title = False
        self.lang = None
        self.skip = False
        self.block_ids: list[str] = []
        self.block_types: list[str] = []
        self.stylesheets: list[str] = []
        self.scripts: list[str] = []
        self.main = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags[tag] += 1
        if tag == "html":
            self.lang = attrs.get("lang")
        if tag == "title":
            self.title = True
        if tag == "h1":
            self.h1 += 1
        if tag == "main":
            self.main = True
        if "id" in attrs and attrs["id"]:
            self.ids.append(attrs["id"])
        if tag == "a":
            href = attrs.get("href") or ""
            self.hrefs.append(href)
            if href == "#main" and "skip" in (attrs.get("class") or ""):
                self.skip = True
        if tag in ("img", "script", "audio", "source", "video", "iframe"):
            if attrs.get("src"):
                self.srcs.append(attrs["src"])
        if tag == "link":
            rel = attrs.get("rel") or ""
            if "stylesheet" in rel and attrs.get("href"):
                self.stylesheets.append(attrs["href"])
        if tag == "script" and attrs.get("src"):
            self.scripts.append(attrs["src"])
        if "data-block-id" in attrs:
            self.block_ids.append(attrs["data-block-id"])
            self.block_types.append(attrs.get("data-block-type") or "?")


def parse(path: Path) -> Collector:
    c = Collector()
    c.feed(path.read_text(encoding="utf-8"))
    c.close()
    return c


def read_json(path: Path):
    with path.open(encoding="utf-8") as fh:
        return json.load(fh)


def resolve(base: Path, href: str) -> Path | None:
    """Resolve an internal href to a file, or None if it escapes."""
    import os

    target = Path(os.path.normpath(base / href))
    try:
        target.relative_to(DIST)
    except ValueError:
        return None
    if target.is_dir():
        target = target / "index.html"
    return target


def main() -> int:
    if not DIST.exists():
        print("site/dist is missing. Run: python3 site/build.py")
        return 1

    catalogue = read_json(FRONTEND / "catalogue.json")["topics"]
    pages = sorted(DIST.rglob("*.html"))
    parsed: dict[Path, Collector] = {}

    # ------------------------------------------------------------------
    # Page-level checks
    # ------------------------------------------------------------------
    for path in pages:
        rel = path.relative_to(DIST)
        c = parse(path)
        parsed[path] = c
        if not c.title:
            errors.append(f"{rel}: missing <title>")
        if not c.lang:
            errors.append(f"{rel}: missing <html lang>")
        if c.h1 != 1:
            errors.append(f"{rel}: expected exactly one h1, found {c.h1}")
        if not c.main:
            errors.append(f"{rel}: missing <main> landmark")
        if not c.skip:
            errors.append(f"{rel}: missing skip link to #main")
        if c.tags["footer"] == 0:
            errors.append(f"{rel}: missing footer landmark")
        if c.tags["nav"] == 0:
            errors.append(f"{rel}: missing nav landmark")
        dupes = [i for i, n in Counter(c.ids).items() if n > 1]
        if dupes:
            errors.append(f"{rel}: duplicate ids {dupes[:5]}")
        raw = path.read_text(encoding="utf-8")
        if "{root}" in raw:
            errors.append(f"{rel}: unresolved {{root}} placeholder")
        for sheet in c.stylesheets:
            if re.match(r"^(https?:)?//", sheet):
                errors.append(f"{rel}: external stylesheet {sheet}")
        for script in c.scripts:
            if re.match(r"^(https?:)?//", script):
                errors.append(f"{rel}: external script {script}")
        for src in c.srcs:
            if re.match(r"^(https?:)?//", src):
                errors.append(f"{rel}: external asset {src}")

        # links
        for href in c.hrefs:
            if not href or href.startswith(("mailto:", "tel:", "javascript:")):
                continue
            if re.match(r"^https?://", href):
                continue
            if href.startswith("#"):
                if href != "#" and href[1:] not in c.ids:
                    errors.append(f"{rel}: fragment {href} has no target id on the page")
                continue
            file_part, _, fragment = href.partition("#")
            target = resolve(path.parent, file_part)
            if target is None or not target.exists():
                errors.append(f"{rel}: broken link {href}")
                continue
            if fragment and target.suffix == ".html":
                target_parsed = parsed.get(target) or parse(target)
                parsed[target] = target_parsed
                if fragment not in target_parsed.ids:
                    errors.append(f"{rel}: link {href} points at a missing fragment")

        for src in c.srcs:
            if src.startswith("data:"):
                continue
            target = resolve(path.parent, src)
            if target is None or not target.exists():
                errors.append(f"{rel}: missing asset {src}")

    # ------------------------------------------------------------------
    # Required public pages
    # ------------------------------------------------------------------
    public_map = {
        "index": "index.html",
        "catalogue": "catalogue/index.html",
        "class-9-physics": "class-9-physics/index.html",
        "class-10-physics": "class-10-physics/index.html",
        "class-11-physics": "class-11-physics/index.html",
        "class-12-physics": "class-12-physics/index.html",
        "about": "about/index.html",
        "method": "method/index.html",
        "pricing": "pricing/index.html",
        "privacy": "privacy/index.html",
        "terms": "terms/index.html",
        "contact": "contact/index.html",
        "status": "status/index.html",
        "404": "404.html",
        "hi": "hi/index.html",
        "hi-Latn": "hi-Latn/index.html",
    }
    for slug, rel in public_map.items():
        if not (DIST / rel).exists():
            errors.append(f"public page missing: {slug} -> {rel}")

    app_pages = [
        "app/practice/index.html",
        "app/speaking/index.html",
        "app/tests/index.html",
        "app/tests/runner/index.html",
        "app/progress/index.html",
        "app/progress/swot/index.html",
        "app/settings/index.html",
        "app/path/index.html",
        "admin/index.html",
    ]
    for rel in app_pages:
        if not (DIST / rel).exists():
            errors.append(f"app surface missing: {rel}")

    # ------------------------------------------------------------------
    # Lessons: pages, blocks, types, locales, audio links
    # ------------------------------------------------------------------
    lesson_rows = []
    total_blocks = 0
    total_audio_links = 0
    for topic in catalogue:
        course = topic["course_id"]
        slug = topic["href"].split("/")[2]
        for locale in LOCALES:
            rel = f"lessons/{course}/{slug}/{locale}/index.html"
            path = DIST / rel
            if not path.exists():
                errors.append(f"lesson-locale page missing: {rel}")
                continue
            c = parsed.get(path) or parse(path)
            parsed[path] = c
            source = read_json(FRONTEND / "courses" / course / slug / "i18n" / f"{locale}.json")
            want = Counter(b["type"] for b in source["blocks"])
            got = Counter(c.block_types)
            if len(c.block_ids) != len(source["blocks"]):
                errors.append(f"{rel}: rendered {len(c.block_ids)} blocks, source has {len(source['blocks'])}")
            if got != want:
                errors.append(f"{rel}: block types {dict(got)} != source {dict(want)}")
            raw = path.read_text(encoding="utf-8")
            audio = len(re.findall(r"data-audio=", raw))
            total_audio_links += audio
            total_blocks += len(c.block_ids)
            lesson_rows.append((topic["title"], locale, len(c.block_ids), audio, len(c.hrefs)))

    # ------------------------------------------------------------------
    # CSS: no external url() references
    # ------------------------------------------------------------------
    for css in DIST.rglob("*.css"):
        text = css.read_text(encoding="utf-8")
        for match in re.findall(r"url\(\s*['\"]?(https?:)?//[^)]+\)", text):
            errors.append(f"{css.relative_to(DIST)}: external url reference {match}")

    # ------------------------------------------------------------------
    # Coverage report
    # ------------------------------------------------------------------
    by_locale = Counter(row[1] for row in lesson_rows)
    print("Katha check")
    print("=" * 72)
    print(f"HTML pages                {len(pages)}")
    print(f"Public source pages       {len(public_map)} / 16 mapped")
    print(f"Lesson-locale pages       {len(lesson_rows)} / {len(catalogue) * len(LOCALES)}")
    print(f"  by locale               {dict(by_locale)}")
    print(f"Rendered lesson blocks    {total_blocks}")
    print(f"Narration links           {total_audio_links}")
    print(f"App surfaces              {len(app_pages)}")
    print(f"Topics                    {len(catalogue)}")
    print()
    print(f"{'lesson':34} {'loc':7} {'blocks':>6} {'audio':>5} {'links':>5}")
    print("-" * 72)
    for title, locale, blocks, audio, links in lesson_rows[:6]:
        print(f"{title[:34]:34} {locale:7} {blocks:6} {audio:5} {links:5}")
    print(f"... {max(0, len(lesson_rows) - 6)} more rows")
    print()

    if notes:
        for note in notes:
            print(f"note: {note}")
    if errors:
        print(f"FAIL · {len(errors)} finding(s)")
        for err in errors[:80]:
            print("  -", err)
        if len(errors) > 80:
            print(f"  ... and {len(errors) - 80} more")
        return 1
    print("PASS · links, assets, blocks, locales, landmarks")
    return 0


if __name__ == "__main__":
    sys.exit(main())
