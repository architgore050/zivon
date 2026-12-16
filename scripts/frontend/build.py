"""Build the Bench concept's static pages from the preserved lesson data.

Usage:
    python3 scripts/frontend/build.py
    python3 scripts/frontend/build.py --content frontend --out /tmp/zivon-site
    python3 scripts/frontend/build.py --site-origin https://example.org

The builder never deletes or rewrites content JSON, audio or other data.  It
only writes HTML pages, robots.txt and (when an origin is supplied) sitemap.xml.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[1]
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from content_model import SiteData, load_site
from pages import (
    about_page,
    accessibility_page,
    catalogue_page,
    home_page,
    how_it_works_page,
    lesson_page,
    not_found_page,
    privacy_page,
)

STATIC_PAGES = (
    ("how-it-works", how_it_works_page),
    ("about", about_page),
    ("accessibility", accessibility_page),
    ("privacy", privacy_page),
)


def _absolute(origin: str | None, relative: str) -> str | None:
    if not origin:
        return None
    return origin.rstrip("/") + "/" + relative.lstrip("/")


def _write(out: Path, rel: str, text: str) -> None:
    target = out / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    if not text.endswith("\n"):
        text += "\n"
    target.write_text(text, encoding="utf-8")


def _sitemap(site: SiteData, origin: str) -> str:
    rows = []
    for rel in (
        "",
        "courses/",
        "how-it-works/",
        "about/",
        "accessibility/",
        "privacy/",
    ):
        rows.append(f"<url><loc>{xml_escape(_absolute(origin, rel) or '')}</loc></url>")
    for topic in site.topics:
        for locale in topic.locales:
            rows.append(
                "<url><loc>"
                + xml_escape(_absolute(origin, topic.locale_href(locale)) or "")
                + "</loc></url>"
            )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(rows)
        + "</urlset>"
    )


def build(
    *, content: Path, out: Path, site_origin: str | None = None
) -> dict[str, int]:
    content = content.resolve()
    out = out.resolve()
    site = load_site(content)
    origin = site_origin.rstrip("/") if site_origin else None
    counts = {"pages": 0, "lesson_pages": 0, "static_pages": 0}

    _write(out, "index.html", home_page(site, canonical=_absolute(origin, "")))
    counts["pages"] += 1

    _write(
        out,
        "courses/index.html",
        catalogue_page(site, canonical=_absolute(origin, "courses/")),
    )
    counts["pages"] += 1

    for slug, renderer in STATIC_PAGES:
        _write(
            out,
            f"{slug}/index.html",
            renderer(site, canonical=_absolute(origin, f"{slug}/")),
        )
        counts["pages"] += 1
        counts["static_pages"] += 1

    for topic in site.topics:
        for locale in topic.locales:
            rel = topic.locale_href(locale)
            _write(
                out,
                rel,
                lesson_page(topic, locale, canonical=_absolute(origin, rel)),
            )
            counts["pages"] += 1
            counts["lesson_pages"] += 1

    _write(out, "404.html", not_found_page())
    counts["pages"] += 1

    robots = (
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /app/\n"
        "Disallow: /admin/\n"
        "Disallow: /login/\n"
    )
    _write(out, "robots.txt", robots)

    if origin:
        _write(out, "sitemap.xml", _sitemap(site, origin))

    return counts


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--content",
        type=Path,
        default=REPO_ROOT / "frontend",
        help="directory containing catalogue.json and courses/ (default: repo frontend/)",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=REPO_ROOT / "frontend",
        help="directory to write pages into (default: repo frontend/)",
    )
    parser.add_argument(
        "--site-origin",
        default="",
        help="optional absolute origin for canonical URLs and sitemap.xml",
    )
    args = parser.parse_args(argv)
    counts = build(
        content=args.content,
        out=args.out,
        site_origin=args.site_origin or None,
    )
    print(
        "Built {pages} pages ({lesson_pages} localized lesson pages, "
        "{static_pages} static pages) into {out}".format(out=args.out, **counts)
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
