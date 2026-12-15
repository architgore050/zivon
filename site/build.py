#!/usr/bin/env python3
"""Field Notes site generator.

Usage:
    python3 site/build.py            # build site/dist
    python3 site/build.py --no-clean # keep existing output

Reads the real repository content (lesson i18n JSON, manifests, the published
catalogue and the extracted public-site text) and writes a static site.
Python standard library only.
"""

from __future__ import annotations

import argparse
import os
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from gen import app, data, lessons, pages  # noqa: E402
from gen.chrome import shell  # noqa: E402

DIST = HERE / "dist"

FAVICON = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" fill="#f7f2e7"/>
<rect x="3.5" y="3.5" width="25" height="25" fill="none" stroke="#1c1b18" stroke-width="1.5"/>
<path d="M11 10h11l-11 12h11" fill="none" stroke="#1c1b18" stroke-width="2.4" stroke-linecap="square"/>
<line x1="6" y1="27" x2="26" y2="27" stroke="#8f5a0b" stroke-width="1.5"/>
</svg>
"""


def clean_dist() -> None:
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True)


def write_assets() -> None:
    shutil.copytree(HERE / "assets", DIST / "assets")
    (DIST / "assets" / "favicon.svg").write_text(FAVICON, encoding="utf-8")


def link_audio() -> str:
    """Symlink the real narration directory into the build (never committed)."""
    if not data.AUDIO.exists():
        return "audio: source missing"
    target = DIST / "audio"
    try:
        os.symlink(os.path.relpath(data.AUDIO, DIST), target)
        count = sum(1 for _ in data.AUDIO.rglob("*.opus"))
        return f"audio: symlinked frontend/audio ({count} .opus files)"
    except OSError as exc:  # e.g. filesystems without symlinks
        return f"audio: could not symlink ({exc})"


def build(clean: bool = True) -> list[str]:
    if clean:
        clean_dist()
    else:
        DIST.mkdir(parents=True, exist_ok=True)
    write_assets()

    context = pages.Context()
    built = []
    built += pages.build(context)
    built += lessons.build(context)
    built += app.build(context)

    # Folios run in build order, like the pages of one notebook.
    for number, page in enumerate(built, start=1):
        page.folio = number

    routes = []
    for page in built:
        out = DIST / page.route
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(shell(page), encoding="utf-8")
        routes.append(page.route)

    sitemap = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for route in sorted(routes):
        loc = route.replace("index.html", "").rstrip("/")
        sitemap.append(f"  <url><loc>https://zivon.local/{loc}</loc></url>")
    sitemap.append("</urlset>")
    (DIST / "sitemap.xml").write_text("\n".join(sitemap) + "\n", encoding="utf-8")

    print(f"Field Notes: {len(built)} pages -> {DIST}")
    print(f"  public {sum(1 for p in built if p.kind in ('public', 'page'))}"
          f" · lessons {sum(1 for p in built if p.kind == 'lesson')}"
          f" · app {sum(1 for p in built if p.kind == 'app')}")
    print("  " + link_audio())
    return routes


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the Field Notes static site.")
    parser.add_argument("--no-clean", action="store_true", help="keep the existing dist directory")
    args = parser.parse_args(argv)
    build(clean=not args.no_clean)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
