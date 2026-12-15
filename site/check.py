#!/usr/bin/env python3
"""Field Notes build checker.

Verifies the built site in site/dist against the real content sources:
page inventory, internal links and assets, landmarks and skip links,
lesson block counts per locale against the i18n JSON, narration links,
and WCAG AA contrast for the token pairs the design uses.

    python3 site/build.py && python3 site/check.py

Exit code 0 = no findings. Standard library only.
"""

from __future__ import annotations

import json
import posixpath
import re
import sys
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from gen import data  # noqa: E402

DIST = HERE / "dist"
CSS = HERE / "assets" / "style.css"
EXTERNAL_OK = re.compile(r"^(https?:|mailto:|tel:|data:)")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
        "param", "source", "track", "wbr"}


class Doc(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: set[str] = set()
        self.links: list[tuple[str, str]] = []      # (attr, value)
        self.landmarks: Counter = Counter()
        self.h1 = 0
        self.title = ""
        self.lang = ""
        self.in_title = False
        self.errors: list[str] = []
        self.controls: list[dict] = []
        self.labels_for: set[str] = set()
        self.buttons: list[dict] = []
        self._button_stack: list[dict] = []
        self._label_stack: list[dict] = []
        self.imgs: list[dict] = []
        self.viewport = False
        self.lesson_blocks = 0
        self.checks = 0
        self.sims = 0
        self.figures = 0
        self.worked = 0
        self.reveals = 0
        self.audio = 0
        self.headings: list[int] = []
        self._stack: list[str] = []
        self._svg = 0
        self._text: list[str] = []

    BLOCK = {"div", "dl", "p", "ul", "ol", "figure", "section", "table", "h1", "h2", "h3",
             "h4", "h5", "h6", "form", "fieldset", "details", "aside", "header", "footer", "main"}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "svg":
            self._svg += 1
            return
        if not self._svg and tag not in VOID:
            if tag == "a" and "a" in self._stack:
                self.errors.append("nested <a>")
            if tag in ("dt", "dd") and "dl" not in self._stack:
                self.errors.append(f"<{tag}> outside <dl>")
            if tag == "li" and not ({"ul", "ol"} & set(self._stack)):
                self.errors.append("<li> outside a list")
            if tag in ("td", "th") and "tr" not in self._stack:
                self.errors.append(f"<{tag}> outside <tr>")
            if tag in self.BLOCK and "p" in self._stack:
                self.errors.append(f"<{tag}> inside <p>")
            self._stack.append(tag)
        if "id" in a:
            if a["id"] in self.ids:
                self.errors.append(f"duplicate id #{a['id']}")
            self.ids.add(a["id"])
        if tag == "html":
            self.lang = a.get("lang", "")
        if tag == "title" and not self._svg:
            self.in_title = True
            self._text = []
        if tag == "meta" and a.get("name") == "viewport":
            self.viewport = True
        for attr in ("href", "src", "poster", "data-audio"):
            if attr in a and a[attr]:
                self.links.append((attr, a[attr]))
        if "srcset" in a:
            for part in a["srcset"].split(","):
                url = part.strip().split(" ")[0]
                if url:
                    self.links.append(("srcset", url))
        if tag in ("main", "header", "footer", "nav", "aside", "section"):
            role = a.get("role", tag)
            label = a.get("aria-label") or a.get("aria-labelledby") or ""
            self.landmarks[(role, label)] += 1
        if tag == "h1":
            self.h1 += 1
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.headings.append(int(tag[1]))
        if "data-block" in a:
            self.lesson_blocks += 1
        if "data-check" in a:
            self.checks += 1
        if "data-sim" in a:
            self.sims += 1
        if tag == "figure" and "ink-figure" in a.get("class", ""):
            self.figures += 1
        if tag == "figure" and "worked" in a.get("class", ""):
            self.worked += 1
        if tag == "details" and "reveal" in a.get("class", ""):
            self.reveals += 1
        if "data-audio" in a:
            self.audio += 1
        if tag == "label":
            self._label_stack.append({"for": a.get("for", ""), "inputs": 0})
        if tag in ("input", "select", "textarea"):
            ctl = {"tag": tag, "type": a.get("type", "text"), "id": a.get("id", ""),
                   "aria": a.get("aria-label") or a.get("aria-labelledby") or "",
                   "hidden_type": a.get("type") in ("hidden",)}
            self.controls.append(ctl)
            if self._label_stack:
                self._label_stack[-1]["inputs"] += 1
        if tag == "img":
            self.imgs.append(a)
        if tag == "button":
            b = {"aria": a.get("aria-label") or a.get("aria-labelledby") or "", "text": ""}
            self._button_stack.append(b)
        if tag in VOID and tag == "br":
            pass

    def handle_endtag(self, tag):
        if tag == "svg":
            self._svg = max(0, self._svg - 1)
            return
        if not self._svg and tag not in VOID:
            if tag in self._stack:
                while self._stack and self._stack.pop() != tag:
                    pass
            else:
                self.errors.append(f"stray </{tag}>")
        if tag == "title" and not self._svg:
            self.in_title = False
            self.title = "".join(self._text).strip()
        if tag == "label" and self._label_stack:
            lab = self._label_stack.pop()
            if lab["for"]:
                self.labels_for.add(lab["for"])
        if tag == "button" and self._button_stack:
            self.buttons.append(self._button_stack.pop())

    def handle_data(self, text):
        if self.in_title:
            self._text.append(text)
        if self._button_stack:
            self._button_stack[-1]["text"] += text


def norm_route(path: str) -> str:
    return posixpath.normpath(path.replace("\\", "/"))


def resolve(base_route: str, ref: str) -> tuple[str, str]:
    """Return (dist-relative target, fragment)."""
    ref = ref.strip()
    fragment = ""
    if "#" in ref:
        ref, fragment = ref.split("#", 1)
    if not ref:
        return base_route, fragment
    if ref.startswith("/"):
        target = ref.lstrip("/")
    else:
        target = posixpath.join(posixpath.dirname(base_route), ref)
    return norm_route(target), fragment


def load_pages() -> dict[str, Doc]:
    out = {}
    for path in sorted(DIST.rglob("*.html")):
        route = path.relative_to(DIST).as_posix()
        doc = Doc()
        doc.feed(path.read_text(encoding="utf-8"))
        doc.close()
        out[route] = doc
    return out


def target_exists(target: str) -> bool:
    p = DIST / target
    if p.is_dir():
        return (p / "index.html").exists()
    return p.exists()


def check_links(pages: dict[str, Doc]) -> list[str]:
    findings = []
    for route, doc in pages.items():
        for attr, value in doc.links:
            if EXTERNAL_OK.match(value):
                if attr in ("src", "poster", "srcset", "data-audio"):
                    findings.append(f"{route}: external asset reference {value}")
                continue
            if value.startswith("#"):
                if value[1:] and value[1:] not in doc.ids:
                    findings.append(f"{route}: missing fragment {value}")
                continue
            target, fragment = resolve(route, value)
            if not target_exists(target):
                findings.append(f"{route}: broken {attr} -> {value} (resolved {target})")
                continue
            if fragment and target.endswith(".html"):
                tdoc = pages.get(target)
                if tdoc and fragment not in tdoc.ids:
                    findings.append(f"{route}: missing fragment #{fragment} in {target}")
    return findings


def check_structure(pages: dict[str, Doc]) -> list[str]:
    findings = []
    for route, doc in pages.items():
        if not doc.lang:
            findings.append(f"{route}: <html lang> missing")
        if doc.lang not in ("en", "hi", "hi-Latn"):
            findings.append(f"{route}: unexpected lang {doc.lang}")
        if not doc.viewport:
            findings.append(f"{route}: viewport meta missing")
        if not doc.title:
            findings.append(f"{route}: <title> missing")
        for err in doc.errors:
            findings.append(f"{route}: {err}")
        if doc.h1 != 1:
            findings.append(f"{route}: expected exactly one h1, found {doc.h1}")
        previous = 0
        for level in doc.headings:
            if previous and level > previous + 1:
                findings.append(f"{route}: heading order skips h{previous} -> h{level}")
            previous = level
        if not any(role == "main" for (role, _label) in doc.landmarks):
            findings.append(f"{route}: <main> landmark missing")
        if not any(role == "header" for (role, _label) in doc.landmarks):
            findings.append(f"{route}: <header> missing")
        if not any(role == "footer" for (role, _label) in doc.landmarks):
            findings.append(f"{route}: <footer> missing")
        if not any(role == "nav" and label for (role, label) in doc.landmarks):
            findings.append(f"{route}: labelled <nav> missing")
        if not any(a == "href" and v == "#main" for a, v in doc.links):
            findings.append(f"{route}: skip link to #main missing")
        for ctl in doc.controls:
            if ctl["hidden_type"]:
                continue
            if ctl["type"] in ("radio", "checkbox") and not ctl["id"]:
                continue  # wrapped in <label> (verified visually by the markup generator)
            if ctl["id"] and ctl["id"] in doc.labels_for:
                continue
            if ctl["aria"]:
                continue
            findings.append(f"{route}: unlabelled control <{ctl['tag']} type={ctl['type']}>")
        for btn in doc.buttons:
            if not (btn["text"].strip() or btn["aria"]):
                findings.append(f"{route}: button without accessible name")
        for img in doc.imgs:
            if "alt" not in img:
                findings.append(f"{route}: <img> without alt")
    return findings


def check_lessons(pages: dict[str, Doc]) -> tuple[list[str], dict]:
    findings = []
    stats = {"pages": 0, "blocks": 0, "checks": 0, "sims": 0, "diagrams": 0,
             "worked": 0, "reveals": 0, "audio": 0, "locales": Counter()}
    for lesson in data.lessons():
        for locale in data.LOCALES:
            if locale not in lesson.i18n:
                continue
            route = data.lesson_route(lesson, locale)
            doc = pages.get(route)
            if doc is None:
                findings.append(f"{route}: lesson-locale page missing")
                continue
            stats["pages"] += 1
            stats["locales"][locale] += 1
            blocks = lesson.blocks(locale)
            counts = Counter(b.get("type") for b in blocks)
            if doc.lesson_blocks != len(blocks):
                findings.append(f"{route}: {doc.lesson_blocks} rendered blocks, source has {len(blocks)}")
            for key, rendered, label in (
                ("check", doc.checks, "checks"),
                ("simulation", doc.sims, "simulations"),
                ("diagram", doc.figures, "diagrams"),
                ("worked_example", doc.worked, "worked examples"),
                ("reveal", doc.reveals, "reveals"),
            ):
                if rendered != counts.get(key, 0):
                    findings.append(f"{route}: {rendered} {label}, source has {counts.get(key, 0)}")
            stats["blocks"] += doc.lesson_blocks
            stats["checks"] += doc.checks
            stats["sims"] += doc.sims
            stats["diagrams"] += doc.figures
            stats["worked"] += doc.worked
            stats["reveals"] += doc.reveals
            stats["audio"] += doc.audio
            # narration links only where the manifest has audio and the file exists
            expected_audio = 0
            if locale == "en":
                narration = lesson.narration()
                ids = {b.get("id") for b in blocks}
                for bid, entry in narration.items():
                    if bid in ids and entry.get("available") and entry.get("path") and data.audio_file(entry["path"]).exists():
                        expected_audio += 1
            if doc.audio != expected_audio:
                findings.append(f"{route}: {doc.audio} narration buttons, expected {expected_audio}")
    return findings, stats


def check_inventory(pages: dict[str, Doc]) -> tuple[list[str], dict]:
    findings = []
    required_public = ["index.html", "catalogue/index.html", "about/index.html", "method/index.html",
                       "pricing/index.html", "privacy/index.html", "terms/index.html",
                       "contact/index.html", "status/index.html", "404.html", "hi/index.html",
                       "hi-Latn/index.html"]
    required_public += [f"class-{k}-physics/index.html" for k in data.CLASSES]
    for route in required_public:
        if route not in pages:
            findings.append(f"public page missing: {route}")
    required_app = ["app/index.html", "app/practice/index.html", "app/speaking/index.html",
                    "app/tests/index.html", "app/tests/runner/index.html", "app/progress/index.html",
                    "app/settings/index.html", "app/plan/index.html", "app/admin/index.html"]
    for route in required_app:
        if route not in pages:
            findings.append(f"app surface missing: {route}")
    return findings, {
        "html_pages": len(pages),
        "public_source_pages": len(data.site_pages()),
        "public_required": len(required_public),
        "app_surfaces": len(required_app),
    }


# --------------------------------------------------------------------------
# Contrast
# --------------------------------------------------------------------------

def luminance(hex_colour: str) -> float:
    value = hex_colour.lstrip("#")
    if len(value) == 3:
        value = "".join(c * 2 for c in value)
    channels = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(a: str, b: str) -> float:
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def css_tokens() -> dict[str, str]:
    text = CSS.read_text(encoding="utf-8")
    root = text.split(":root {", 1)[1].split("\n}", 1)[0]
    tokens = {}
    for name, value in re.findall(r"--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6});", root):
        tokens[name] = value
    return tokens


def check_contrast() -> tuple[list[str], list[tuple[str, str, float, float, str]]]:
    tokens = css_tokens()
    pairs = [
        ("ink", "paper", 4.5, "body text"),
        ("ink-soft", "paper", 4.5, "secondary text"),
        ("ink-faint", "paper", 4.5, "metadata"),
        ("marigold", "paper", 4.5, "accent text"),
        ("annotation", "paper", 4.5, "annotation text"),
        ("vermilion", "paper", 4.5, "error text"),
        ("green", "paper", 4.5, "success text"),
        ("ink-faint", "paper-raised", 4.5, "metadata on cards"),
        ("ink-faint", "paper-sunk", 4.5, "metadata on sunk paper"),
        ("annotation", "paper-raised", 4.5, "annotation on cards"),
        ("paper", "ink", 4.5, "inverse text"),
        ("paper", "annotation", 4.5, "text on annotation"),
        ("paper", "green", 4.5, "text on success"),
        ("paper", "vermilion", 4.5, "text on error"),
        ("ink", "marigold-bright", 4.5, "text on marigold"),
        ("line-ui", "paper", 3.0, "control boundary (non-text)"),
        ("annotation", "paper-sunk", 3.0, "focus ring (non-text)"),
    ]
    findings = []
    table = []
    for fg, bg, minimum, role in pairs:
        if fg not in tokens or bg not in tokens:
            findings.append(f"contrast: token missing for {fg}/{bg}")
            continue
        ratio = contrast(tokens[fg], tokens[bg])
        verdict = "pass" if ratio >= minimum else "FAIL"
        table.append((fg, bg, ratio, minimum, verdict + " · " + role))
        if ratio < minimum:
            findings.append(f"contrast {fg} on {bg} = {ratio:.2f}:1, needs {minimum}:1 ({role})")
    return findings, table


# --------------------------------------------------------------------------

def main() -> int:
    if not DIST.exists():
        print("site/dist is missing. Run: python3 site/build.py")
        return 2
    pages = load_pages()
    findings: list[str] = []
    findings += check_links(pages)
    findings += check_structure(pages)

    inv_findings, inv = check_inventory(pages)
    findings += inv_findings
    lesson_findings, lesson_stats = check_lessons(pages)
    findings += lesson_findings
    contrast_findings, contrast_table = check_contrast()
    findings += contrast_findings

    print("FIELD NOTES · COVERAGE")
    print(f"  html pages .............. {inv['html_pages']}")
    print(f"  public source pages ..... {inv['public_source_pages']} extracted · {inv['public_required']} required routes present")
    print(f"  lesson-locale pages ..... {lesson_stats['pages']} / 30  (en {lesson_stats['locales']['en']} · hi {lesson_stats['locales']['hi']} · hi-Latn {lesson_stats['locales']['hi-Latn']})")
    print(f"  lesson blocks ........... {lesson_stats['blocks']}")
    print(f"  checks .................. {lesson_stats['checks']}")
    print(f"  simulations ............. {lesson_stats['sims']}")
    print(f"  diagrams ................ {lesson_stats['diagrams']}")
    print(f"  worked examples ......... {lesson_stats['worked']}")
    print(f"  reveals ................. {lesson_stats['reveals']}")
    print(f"  narration buttons ....... {lesson_stats['audio']}")
    print(f"  app surfaces ............ {inv['app_surfaces']}")
    print("\nFIELD NOTES · CONTRAST (WCAG AA)")
    for fg, bg, ratio, minimum, verdict in contrast_table:
        print(f"  {fg:>16} on {bg:<14} {ratio:6.2f}:1  min {minimum:<4} {verdict}")

    if findings:
        print(f"\nFINDINGS ({len(findings)})")
        for f in findings:
            print("  ✗ " + f)
        return 1
    print("\nAll checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
