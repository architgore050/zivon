"""Document shell, instrument rail, bottom bar, status strip and footer."""
from __future__ import annotations

from .data import LOCALE_META
from .util import attrs, esc, rel

RAIL_INDEX = [
    ("home", "", "Index", "01"),
    ("catalogue", "catalogue/", "Catalogue", "02"),
    ("class-9", "courses/class-9-physics/", "Class 9", "03"),
    ("class-10", "courses/class-10-physics/", "Class 10", "04"),
    ("class-11", "courses/class-11-physics/", "Class 11", "05"),
    ("class-12", "courses/class-12-physics/", "Class 12", "06"),
]
RAIL_PRODUCT = [
    ("method", "method/", "Method", "07"),
    ("pricing", "pricing/", "Pricing", "08"),
    ("about", "about/", "About", "09"),
    ("status", "status/", "Status", "10"),
    ("contact", "contact/", "Contact", "11"),
]
RAIL_WORK = [
    ("practice", "app/practice/", "Practice", "W1"),
    ("speaking", "app/speaking/", "Speaking", "W2"),
    ("tests", "app/tests/", "Tests", "W3"),
    ("progress", "app/progress/", "Progress", "W4"),
    ("personalized", "app/personalized/", "Personalised", "W5"),
    ("settings", "app/settings/", "Settings", "W6"),
    ("admin", "app/admin/", "Admin", "W7"),
]

ICONS = {
    "home": '<path d="M3 10.5 10 4l7 6.5"/><path d="M5 9.5V16h10V9.5"/>',
    "lessons": '<path d="M3 4.5h6a2 2 0 0 1 2 2V16a2 2 0 0 0-2-2H3z"/><path d="M17 4.5h-6a2 2 0 0 0-2 2V16a2 2 0 0 1 2-2h6z"/>',
    "practice": '<circle cx="10" cy="10" r="6.5"/><circle cx="10" cy="10" r="2.5"/><path d="M10 1v3M10 16v3M1 10h3M16 10h3"/>',
    "progress": '<path d="M3 16V9M8 16V4M13 16v-5M17 16V7"/>',
    "more": '<path d="M3 5h14M3 10h14M3 15h14"/>',
}


def icon(name: str) -> str:
    return f'<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">{ICONS[name]}</svg>'


def brand(route: str, big: bool = False) -> str:
    return (
        f'<a class="rail__brand" href="{esc(rel(route, ""))}">'
        f'<span class="brandmark"><span class="brandmark__glyph" aria-hidden="true"></span>'
        f'<span>Zivon</span></span>'
        f'<span class="brandmark__sub">Bench · Physics instrument</span></a>'
    )


def rail(route: str, active: str, lang_links=None, lang_current: str = "en") -> str:
    if lang_links is None:
        lang_links = [
            ("en", rel(route, ""), "English", "en"),
            ("hi", rel(route, "hi/"), "हिन्दी", "hi"),
            ("hi-Latn", rel(route, "hi-Latn/"), "Hinglish", "hi-Latn"),
        ]

    def group(title, items):
        links = []
        for key, target, label, idx in items:
            current = ' aria-current="page"' if key == active else ""
            links.append(
                f'<a class="rail__link" href="{esc(rel(route, target))}"{current}>'
                f'<span class="idx" aria-hidden="true">{idx}</span>{esc(label)}</a>'
            )
        return (f'<div class="rail__group"><div class="rail__group-title">{title}</div>'
                + "".join(links) + "</div>")

    lang_keys = "".join(
        f'<a class="lang-key" href="{esc(href)}" hreflang="{esc(hreflang)}"'
        f'{" aria-current=\"true\"" if code == lang_current else ""}>{esc(short)}</a>'
        for code, href, short, hreflang in lang_links
    )
    return (
        '<aside class="rail" aria-label="Instrument rail">'
        + brand(route)
        + '<nav class="rail__nav" aria-label="Site">'
        + group("Index", RAIL_INDEX)
        + group("Product", RAIL_PRODUCT)
        + group("Workbench", RAIL_WORK)
        + '</nav><div class="rail__foot">'
        + '<div class="micro">Language / भाषा</div>'
        + f'<div class="rail__lang">{lang_keys}</div>'
        + '</div></aside>'
    )


def bottombar(route: str, active: str) -> str:
    items = [
        ("home", "", "Home", "home"),
        ("catalogue", "catalogue/", "Lessons", "lessons"),
        ("practice", "app/practice/", "Practice", "practice"),
        ("progress", "app/progress/", "Progress", "progress"),
    ]
    links = []
    for key, target, label, icon_name in items:
        current = ' aria-current="page"' if key == active else ""
        links.append(
            f'<a class="bottombar__link" href="{esc(rel(route, target))}"{current}>'
            f'{icon(icon_name)}<span>{esc(label)}</span></a>'
        )
    links.append(
        '<details class="mobilenav"><summary class="bottombar__link" role="button">'
        + icon("more") + '<span>More</span></summary>'
        '<nav class="mobilenav__panel" aria-label="All sections">'
        + "".join(
            f'<a href="{esc(rel(route, target))}">{esc(label)}</a>'
            for _, target, label, _ in RAIL_INDEX + RAIL_PRODUCT + RAIL_WORK
        )
        + '</nav></details>'
    )
    return f'<nav class="bottombar" aria-label="Quick navigation">{"".join(links)}</nav>'


def strip(route: str, path_label: str, right: str = "", status: str = "Static build") -> str:
    return (
        '<div class="strip">'
        f'<div class="strip__path"><b>ZIVON</b> / {esc(path_label)}</div>'
        '<div class="strip__right">'
        f'<span>{esc(right)}</span>'
        f'<span class="strip__led">{esc(status)}</span>'
        '</div></div>'
    )


def footer(route: str, extra: str = "") -> str:
    return (
        '<footer class="foot">'
        '<div>Zivon · Bench instrument console · Physics Class 9–12</div>'
        '<div class="foot__links">'
        f'<a href="{esc(rel(route, "method/"))}">Method</a>'
        f'<a href="{esc(rel(route, "status/"))}">Status</a>'
        f'<a href="{esc(rel(route, "privacy/"))}">Privacy</a>'
        f'<a href="{esc(rel(route, "terms/"))}">Terms</a>'
        f'<a href="{esc(rel(route, "contact/"))}">Contact</a>'
        f'<a href="{esc(rel(route, "sitemap/"))}">Sitemap</a>'
        f'{extra}'
        '</div></footer>'
    )


def document(*, route: str, title: str, body: str, description: str = "",
             lang: str = "en", body_class: str = "", extra_head: str = "",
             active: str = "", readout: str = "", rail_override: str = "",
             bottom_active: str = "", strip_right: str = "", path_label: str = "",
             status: str = "Static build") -> str:
    css = esc(rel(route, "assets/bench.css"))
    js = esc(rel(route, "assets/bench.js"))
    home = esc(rel(route, ""))
    rail_html = rail_override or rail(route, active or "", lang_current=lang)
    bottom_html = bottombar(route, bottom_active or active or "")
    shell_class = "shell shell--readout" if readout else "shell"
    readout_html = f'<aside class="readout" aria-label="Readout column">{readout}</aside>' if readout else ""
    path_label = path_label or (route.rstrip("/") or "index")
    return f"""<!doctype html>
<html lang="{esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
{f'<meta name="description" content="{esc(description)}">' if description else ''}
<link rel="stylesheet" href="{css}">
{extra_head}
</head>
<body class="{esc(body_class)}">
<a class="skip-link" href="#main">Skip to content</a>
<div class="{shell_class}">
{rail_html}
<div class="stage">
{strip(route, path_label, strip_right, status)}
<main id="main" class="stage__inner{ ' stage__inner--wide' if route.startswith('app/') else ''}">
{body}
</main>
{footer(route)}
</div>
{readout_html}
</div>
{bottom_html}
<script src="{js}" defer></script>
</body>
</html>
"""
