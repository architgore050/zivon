#!/usr/bin/env python3
"""Bench build verification (Python 3 standard library only).

Run after `python3 site/build.py`:

    python3 site/check.py

Fails (exit 1) on:
  - missing public / app / lesson-locale pages
  - broken internal links or assets
  - external asset references
  - lesson block-count mismatch against the i18n source JSON
  - missing landmarks, skip link, page language or h1
  - public-page text coverage below the documented threshold
  - a token pair below its WCAG threshold

Prints a coverage table either way.
"""
from __future__ import annotations

import json
import math
import re
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DIST = HERE / "dist"
sys.path.insert(0, str(HERE))
from lib.data import Content, LOCALES  # noqa: E402

PUBLIC = {
    "index": "", "catalogue": "catalogue/", "class-9-physics": "courses/class-9-physics/",
    "class-10-physics": "courses/class-10-physics/", "class-11-physics": "courses/class-11-physics/",
    "class-12-physics": "courses/class-12-physics/", "about": "about/", "method": "method/",
    "pricing": "pricing/", "privacy": "privacy/", "terms": "terms/", "contact": "contact/",
    "status": "status/", "404": "404.html", "hi": "hi/", "hi-Latn": "hi-Latn/",
}
APPS = ["app/practice/", "app/speaking/", "app/tests/", "app/tests/runner/",
        "app/progress/", "app/settings/", "app/personalized/", "app/admin/"]
EXTRA = ["sitemap/"]

# Verified token pairs: (foreground, background, minimum, label)
TOKEN_PAIRS = [
    ("#E9EEEB", "#0B0D0C", 4.5, "text on bg"),
    ("#A8B2AC", "#0B0D0C", 4.5, "dim text on bg"),
    ("#7E8882", "#0B0D0C", 4.5, "faint text on bg"),
    ("#C3F53C", "#0B0D0C", 4.5, "accent on bg"),
    ("#5AD8E6", "#0B0D0C", 4.5, "cyan on bg"),
    ("#F0B54A", "#0B0D0C", 4.5, "amber on bg"),
    ("#6FE39B", "#0B0D0C", 4.5, "ok on bg"),
    ("#FF7A6B", "#0B0D0C", 4.5, "bad on bg"),
    ("#0B0D0C", "#C3F53C", 4.5, "ink on accent"),
    ("#E9EEEB", "#151918", 4.5, "text on panel"),
    ("#A8B2AC", "#151918", 4.5, "dim text on panel"),
    ("#7E8882", "#151918", 4.5, "faint text on panel"),
    ("#C3F53C", "#151918", 4.5, "accent on panel"),
    ("#5AD8E6", "#151918", 4.5, "cyan on panel"),
    ("#F0B54A", "#151918", 4.5, "amber on panel"),
    ("#6FE39B", "#151918", 4.5, "ok on panel"),
    ("#FF7A6B", "#151918", 4.5, "bad on panel"),
    ("#616B66", "#0B0D0C", 3.0, "control boundary on bg"),
    ("#616B66", "#151918", 3.0, "control boundary on panel"),
    ("#C3F53C", "#29302D", 3.0, "accent on structural rule"),
    ("#1C1B18", "#EFEDE4", 4.5, "paper ink on paper"),
]

# Phrases deliberately superseded by the real, pre-rendered page (dead JS
# states from the legacy static export). Everything else must survive.
SUPERSEDED = {
    "hi": ["No topics published yet."],
    "hi-Latn": ["No topics published yet."],
}


def luminance(hex_color: str) -> float:
    h = hex_color.lstrip("#")
    channels = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def ratio(a: str, b: str) -> float:
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []          # (tag, attr, value)
        self.landmarks = Counter()
        self.lang = None
        self.h1 = 0
        self.skip = False
        self.asset_tags = Counter()
        self._in_h1 = False
        self.text = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang")
        if tag in ("main", "nav", "header", "footer", "aside"):
            self.landmarks[tag] += 1
        if tag == "h1":
            self.h1 += 1
        if tag == "a" and "skip-link" in (a.get("class") or ""):
            self.skip = True
        for attr in ("href", "src"):
            if attr in a and a[attr] is not None:
                self.links.append((tag, attr, a[attr]))
        if tag in ("link", "script", "img", "audio", "source", "video", "iframe"):
            self.asset_tags[tag] += 1
            for attr in ("href", "src"):
                if attr in a:
                    self.links.append((tag, attr, a[attr]))


def visible_text(html: str) -> str:
    html = re.sub(r"<(script|style|template)\b.*?</\1>", " ", html, flags=re.S | re.I)
    html = re.sub(r"<!--.*?-->", " ", html, flags=re.S)
    html = re.sub(r"<[^>]+>", " ", html)
    html = html.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
    html = html.replace("&quot;", '"').replace("&#x27;", "'").replace("&#39;", "'")
    return re.sub(r"\s+", " ", html)


def segmentable(token: str, vocab: set) -> bool:
    n = len(token)
    ok = [False] * (n + 1)
    ok[0] = True
    for i in range(n):
        if not ok[i]:
            continue
        for j in range(i + 2, n + 1):
            if ok[j]:
                continue
            if token[i:j] in vocab:
                ok[j] = True
    return ok[n]


def words(text: str) -> Counter:
    return Counter(re.findall(r"[\w\u0900-\u097F]+", text.lower()))


def resolve(page: Path, target: str):
    if target.startswith(("#", "mailto:", "tel:", "data:", "javascript:")):
        return None
    if re.match(r"^[a-z]+://", target):
        return "external"
    path = target.split("#")[0].split("?")[0]
    if not path:
        return None
    full = (page.parent / path).resolve()
    if path.endswith("/") or full.is_dir():
        full = full / "index.html"
    return full


def main() -> int:
    if not DIST.exists():
        print("site/dist is missing: run python3 site/build.py first")
        return 1
    content = Content(ROOT)
    failures = []

    def fail(msg):
        failures.append(msg)

    # --- expected page inventory -------------------------------------------
    def route_path(r: str) -> Path:
        if r.endswith(".html"):
            return DIST / r
        if not r:
            return DIST / "index.html"
        return DIST / r.rstrip("/") / "index.html"
    expected = [route_path(r) for r in PUBLIC.values()]
    expected += [DIST / a / "index.html" for a in APPS + EXTRA]
    for lesson in content.lessons:
        for loc in LOCALES:
            expected.append(DIST / lesson.route(loc) / "index.html")
    for path in expected:
        if not path.exists():
            fail(f"missing page: {path.relative_to(DIST)}")

    pages = sorted(DIST.rglob("*.html"))
    pages = [p for p in pages if p.name != "_qa.html"]
    parsed = {}
    for page in pages:
        html = page.read_text(encoding="utf-8")
        parser = PageParser()
        parser.feed(html)
        parser.text = visible_text(html)
        parsed[page] = parser
        rel = page.relative_to(DIST)
        if not parser.lang:
            fail(f"{rel}: <html lang> missing")
        if parser.h1 != 1:
            fail(f"{rel}: expected exactly one h1, found {parser.h1}")
        if parser.landmarks["main"] != 1:
            fail(f"{rel}: expected one <main>, found {parser.landmarks['main']}")
        if parser.landmarks["nav"] < 1:
            fail(f"{rel}: no <nav> landmark")
        if parser.landmarks["footer"] < 1:
            fail(f"{rel}: no <footer>")
        if not parser.skip:
            fail(f"{rel}: skip link missing")
        for tag, attr, value in parser.links:
            if tag in ("link", "script", "img", "audio", "source", "video", "iframe") and re.match(r"^https?://", value):
                fail(f"{rel}: external asset reference <{tag} {attr}=\"{value}\">")
            resolved = resolve(page, value)
            if resolved == "external":
                continue
            if resolved is not None and not resolved.exists():
                fail(f"{rel}: broken link {value}")

    # --- lesson block coverage ---------------------------------------------
    lesson_rows = []
    for lesson in content.lessons:
        for loc in LOCALES:
            page = DIST / lesson.route(loc) / "index.html"
            html = page.read_text(encoding="utf-8")
            ids = re.findall(r'data-block-id="([^"]+)"', html)
            source = lesson.i18n[loc]["blocks"]
            src_ids = [b["id"] for b in source]
            if len(ids) != len(src_ids):
                fail(f"{lesson.slug}/{loc}: rendered {len(ids)} blocks, source has {len(src_ids)}")
            missing = set(src_ids) - set(ids)
            if missing:
                fail(f"{lesson.slug}/{loc}: missing block ids {sorted(missing)[:5]}")
            audio_rendered = html.count("<audio ")
            audio_expected = sum(1 for b in source if lesson.audio_for(b["id"]))
            if audio_rendered != audio_expected:
                fail(f"{lesson.slug}/{loc}: {audio_rendered} audio players, {audio_expected} narration entries available")
            lesson_rows.append((lesson.slug, loc, len(ids), len(src_ids), audio_rendered))

    # --- public text coverage ------------------------------------------------
    coverage_rows = []
    for key, route in PUBLIC.items():
        target = route_path(route)
        if target not in parsed:
            continue
        src = words(content.site[key]["text"])
        for phrase in SUPERSEDED.get(key, []):
            src.subtract(words(phrase))
        out = words(parsed[target].text)
        missing = src - out
        # Table cells are flattened into glued words by the extractor
        # ("siteoperationalpages"). If a missing token segments cleanly into
        # words that ARE present, the information is present and split.
        vocab = set(out)
        for token in list(missing):
            if segmentable(token, vocab):
                del missing[token]
        total = sum(src.values())
        kept = total - sum(missing.values())
        pct = 100.0 * kept / total if total else 100.0
        coverage_rows.append((key, total, kept, pct, missing.most_common(4)))
        if pct < 99.0:
            fail(f"public page '{key}': text coverage {pct:.1f}% · missing {missing.most_common(6)}")

    # --- token contrast -------------------------------------------------------
    contrast_rows = []
    for fg, bg, minimum, label in TOKEN_PAIRS:
        r = ratio(fg, bg)
        contrast_rows.append((label, fg, bg, r, minimum))
        if r < minimum:
            fail(f"contrast: {label} {fg} on {bg} = {r:.2f}:1 (needs {minimum}:1)")

    # --- report -----------------------------------------------------------------
    print("BENCH BUILD CHECK")
    print("=" * 62)
    print(f"pages built           {len(pages)}")
    print(f"lesson-locale pages   {len(content.lessons)} topics x {len(LOCALES)} = {len(lesson_rows)}  "
          f"(block instances {sum(r[2] for r in lesson_rows)})")
    print(f"public pages          {sum(1 for k in PUBLIC if (DIST / (PUBLIC[k].rstrip('/') + '/index.html' if not PUBLIC[k].endswith('.html') else PUBLIC[k])).exists())} / {len(PUBLIC)}")
    print(f"workbench pages       {sum(1 for a in APPS if (DIST / a / 'index.html').exists())} / {len(APPS)}")
    print(f"audio narration links {sum(r[4] for r in lesson_rows)}")
    print()
    print("PUBLIC TEXT COVERAGE (words kept from content/site/*.json)")
    for key, total, kept, pct, missing in coverage_rows:
        flag = "ok " if pct >= 99.0 else "LOW"
        print(f"  {flag} {key:14s} {kept:5d}/{total:5d} words  {pct:6.2f}%" + (f"  missing: {missing}" if pct < 99.0 else ""))
    print()
    print("TOKEN CONTRAST (WCAG 2.2 AA targets)")
    for label, fg, bg, r, minimum in contrast_rows:
        flag = "ok " if r >= minimum else "FAIL"
        print(f"  {flag} {label:28s} {fg} on {bg}  {r:5.2f}:1  (>= {minimum})")
    print()
    print("LESSON BLOCKS (rendered / source, audio links)")
    for slug, loc, got, want, audio in lesson_rows:
        if got != want:
            print(f"  FAIL {slug:38s} {loc:8s} {got}/{want} audio {audio}")
    print(f"  all {len(lesson_rows)} lesson-locale pages match their i18n source" if all(r[2] == r[3] for r in lesson_rows) else "  MISMATCHES ABOVE")
    print()
    if failures:
        print(f"FAIL · {len(failures)} finding(s)")
        for f in failures[:60]:
            print("  -", f)
        if len(failures) > 60:
            print(f"  ... and {len(failures) - 60} more")
        return 1
    print("PASS · all checks green")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
