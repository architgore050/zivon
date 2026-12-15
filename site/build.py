#!/usr/bin/env python3
"""Bench site generator.

Builds the complete static frontend into site/dist/ from the repository's
published content. Python 3 standard library only.

Usage:
    python3 site/build.py            # build into site/dist
    python3 site/build.py --out DIR  # build elsewhere
    python3 site/build.py --clean    # remove site/dist first
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

from lib.data import Content, LOCALES  # noqa: E402
from lib.lesson_pages import render_lesson  # noqa: E402
from lib.public_pages import build_public_pages  # noqa: E402
from lib.app_pages import build_app_pages  # noqa: E402

STATIC_ORDER = ["tokens.css", "base.css", "components.css", "public.css", "app.css"]
JS_ORDER = ["sims.js", "public.js", "app.js", "bench.js"]


def write(out: Path, route: str, html: str) -> None:
    """Write a page at a directory route ('catalogue/' -> catalogue/index.html)."""
    if route.endswith(".html"):
        target = out / route
    else:
        target = out / route.rstrip("/") / "index.html" if route else out / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding="utf-8")


def build_assets(out: Path) -> None:
    assets = out / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    css = []
    for name in STATIC_ORDER:
        path = HERE / "static" / name
        if path.exists():
            css.append(f"/* ---- {name} ---- */\n" + path.read_text(encoding="utf-8"))
    (assets / "bench.css").write_text("\n".join(css), encoding="utf-8")
    js = []
    for name in JS_ORDER:
        path = HERE / "static" / name
        if path.exists():
            js.append(f"/* ---- {name} ---- */\n" + path.read_text(encoding="utf-8"))
    (assets / "bench.js").write_text("\n".join(js), encoding="utf-8")


def link_audio(out: Path) -> None:
    source = ROOT / "frontend" / "audio"
    if not source.exists():
        return
    link = out / "audio"
    if link.is_symlink() or link.exists():
        if link.is_symlink():
            link.unlink()
        else:
            shutil.rmtree(link)
    os.symlink(os.path.relpath(source, start=out), link)


def build(out: Path) -> dict:
    content = Content(ROOT)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    build_assets(out)
    link_audio(out)

    pages = 0
    for lesson in content.lessons:
        for locale in LOCALES:
            route = lesson.route(locale)
            write(out, route, render_lesson(content, lesson, locale))
            pages += 1

    pages += build_public_pages(content, out, write)
    pages += build_app_pages(content, out, write)

    totals = content.totals()
    totals["pages"] = pages
    (out / "_build.json").write_text(json.dumps(totals, indent=2), encoding="utf-8")
    return totals


def main() -> int:
    parser = argparse.ArgumentParser(description="Build the Bench static site")
    parser.add_argument("--out", default=str(HERE / "dist"), help="output directory")
    parser.add_argument("--clean", action="store_true", help="remove the output directory first")
    args = parser.parse_args()
    out = Path(args.out).resolve()
    if args.clean and out.exists():
        shutil.rmtree(out)
    totals = build(out)
    print(f"Built {totals['pages']} pages into {out}")
    print(f"  lessons      {totals['topics']} topics x 3 locales = {totals['lesson_pages']} pages")
    print(f"  blocks       {totals['blocks']} rendered block instances ({totals['blocks_per_locale']} per locale)")
    print(f"  instruments  {totals['simulations']} simulations, {totals['diagrams']} diagrams, "
          f"{totals['worked']} worked examples, {totals['reveals']} reveals, {totals['checks']} checks")
    print(f"  audio        {totals['audio_blocks']} narration links")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
