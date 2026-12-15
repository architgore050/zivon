"""Page shell, navigation, footer and small HTML helpers.

Field Notes chrome: a masthead ruled like a notebook header, a folio in the
footer, and an optional left index margin / right annotation margin used by
the lesson reader.
"""

from __future__ import annotations

import html
import posixpath
from dataclasses import dataclass, field

from .data import LOCALE_LABELS, LOCALE_SHORT


def esc(value) -> str:
    return html.escape(str(value if value is not None else ""), quote=True)


def url_for(target: str, route: str) -> str:
    """Relative URL from the page at `route` (dist-relative) to `target`."""
    if target in ("", "/"):
        target = "index.html"
    base = posixpath.dirname(route) or "."
    if target.endswith("/"):
        rel = posixpath.relpath(target.rstrip("/"), base)
        return "./" if rel == "." else rel + "/"
    return posixpath.relpath(target, base)


@dataclass
class Page:
    route: str                      # dist-relative output path, e.g. "about/index.html"
    title: str
    body: str
    description: str = ""
    lang: str = "en"
    kind: str = "page"              # page | lesson | app | public
    script: str = ""               # "" | "lesson"
    folio: int = 0
    body_class: str = ""
    head: str = ""
    footer_note: str = ""
    meta: dict = field(default_factory=dict)

    def url(self, target: str) -> str:
        return url_for(target, self.route)


# --------------------------------------------------------------------------
# Navigation model
# --------------------------------------------------------------------------

PRIMARY_NAV = [
    ("Lessons", "courses/"),
    ("Catalogue", "catalogue/"),
    ("Practice", "app/practice/"),
    ("Tests", "app/tests/"),
    ("Progress", "app/progress/"),
]

MORE_NAV = [
    ("Speaking", "app/speaking/"),
    ("Study plan", "app/plan/"),
    ("Settings", "app/settings/"),
    ("Admin register", "app/admin/"),
]

FOOTER_COLUMNS = [
    ("Read", [
        ("All lessons", "courses/"),
        ("Catalogue", "catalogue/"),
        ("Class 9", "class-9-physics/"),
        ("Class 10", "class-10-physics/"),
        ("Class 11", "class-11-physics/"),
        ("Class 12", "class-12-physics/"),
        ("हिन्दी hub", "hi/"),
        ("Hinglish hub", "hi-Latn/"),
    ]),
    ("Practise", [
        ("Practice worksheet", "app/practice/"),
        ("Speaking exam", "app/speaking/"),
        ("Tests & runner", "app/tests/"),
        ("Progress & SWOT", "app/progress/"),
        ("Study plan", "app/plan/"),
        ("All app surfaces", "app/"),
    ]),
    ("The project", [
        ("About", "about/"),
        ("Method", "method/"),
        ("Pricing", "pricing/"),
        ("Status", "status/"),
        ("Contact", "contact/"),
        ("Privacy", "privacy/"),
        ("Terms", "terms/"),
    ]),
]


def _nav_active(route: str, target: str) -> bool:
    if target.endswith("/") and target != "":
        prefix = target.rstrip("/")
        return route == target or route.startswith(prefix + "/")
    return route == target


def masthead(page: Page) -> str:
    primary = []
    for label, target in PRIMARY_NAV:
        current = ' aria-current="page"' if _nav_active(page.route, target) else ""
        primary.append(f'<li><a href="{page.url(target)}"{current}>{esc(label)}</a></li>')
    more = []
    for label, target in MORE_NAV:
        current = ' aria-current="page"' if _nav_active(page.route, target) else ""
        more.append(f'<li><a href="{page.url(target)}"{current}>{esc(label)}</a></li>')
    lang = page.lang
    switcher = ""
    if lang != "en":
        switcher = '<span class="masthead-lang">' + esc(LOCALE_SHORT.get(lang, lang)) + "</span>"
    return f"""
<header class="masthead">
  <div class="masthead-inner">
    <a class="brand" href="{page.url('')}">
      <span class="brand-mark" aria-hidden="true">Z</span>
      <span class="brand-text">
        <span class="brand-name">Zivon</span>
        <span class="brand-sub">Field Notes</span>
      </span>
    </a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">
      <span class="nav-toggle-label">Menu</span>
      <span class="nav-toggle-bars" aria-hidden="true"></span>
    </button>
    <nav id="site-nav" class="site-nav" aria-label="Primary">
      <ul class="nav-list">
        {''.join(primary)}
      </ul>
      <details class="nav-more">
        <summary>More</summary>
        <ul class="nav-more-list">
          {''.join(more)}
        </ul>
      </details>
      {switcher}
    </nav>
  </div>
</header>"""


def footer(page: Page) -> str:
    cols = []
    for heading, links in FOOTER_COLUMNS:
        items = "".join(
            f'<li><a href="{page.url(target)}">{esc(label)}</a></li>' for label, target in links
        )
        cols.append(f'<div class="foot-col"><h2 class="foot-heading">{esc(heading)}</h2><ul>{items}</ul></div>')
    folio = f'<span class="folio">p.&nbsp;{page.folio}</span>' if page.folio else ""
    return f"""
<footer class="colophon" aria-label="Site footer">
  <div class="colophon-grid">
    <div class="foot-brand">
      <p class="foot-wordmark">Zivon<span class="foot-dot" aria-hidden="true">.</span></p>
      <p class="foot-tagline">A Physics page with a tutor inside it. Class 9–12, English / हिन्दी / Hinglish.</p>
      <p class="foot-note">Lessons are paraphrased from NCERT and openly licensed sources. Zivon is not affiliated with CBSE or NCERT.</p>
    </div>
    {''.join(cols)}
  </div>
  <div class="colophon-foot">
    <p>Built in public by Archit · static HTML, CSS and vanilla JavaScript · no trackers, no third-party fonts.</p>
    <p class="colophon-folio">{folio}<span class="colophon-dash" aria-hidden="true">—</span><span>Field Notes</span></p>
  </div>
</footer>"""


def shell(page: Page) -> str:
    css = page.url("assets/style.css")
    favicon = page.url("assets/favicon.svg")
    scripts = [page.url("assets/site.js")]
    for name in filter(None, (s.strip() for s in page.script.split(","))):
        scripts.append(page.url(f"assets/{name}.js"))
    script_tags = "".join(f'<script src="{s}" defer></script>' for s in scripts)
    body_class = f"page page--{page.kind} {page.body_class}".strip()
    nav_more = ""
    return f"""<!doctype html>
<html lang="{esc(page.lang)}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(page.title)}</title>
<meta name="description" content="{esc(page.description)}">
<meta name="color-scheme" content="light">
<link rel="icon" href="{favicon}" type="image/svg+xml">
<link rel="stylesheet" href="{css}">
<script>document.documentElement.className = "js";</script>
{page.head}
</head>
<body class="{esc(body_class)}">
<a class="skip-link" href="#main">{esc(SKIP_LABELS.get(page.lang, SKIP_LABELS["en"]))}</a>
{masthead(page)}
{page.body}
{footer(page)}
{script_tags}
</body>
</html>
"""


# --------------------------------------------------------------------------
# Small editorial helpers
# --------------------------------------------------------------------------

def eyebrow(*parts: str) -> str:
    """A tracked-caps kicker: 'Class 11 · Physics · Chapter 2'."""
    inner = '<span class="eyebrow-sep" aria-hidden="true">·</span>'.join(
        f"<span>{esc(p)}</span>" for p in parts if p
    )
    return f'<p class="eyebrow">{inner}</p>'


def folio_line(number: int, label: str = "") -> str:
    return (
        f'<p class="folio-line"><span class="folio-num">{number:02d}</span>'
        f'<span class="folio-label">{esc(label)}</span></p>'
    )


def margin_note(text: str, mark: str = "") -> str:
    mark_html = f'<span class="margin-mark">{esc(mark)}</span>' if mark else ""
    return f'<p class="margin-note">{mark_html}<span>{esc(text)}</span></p>'


def rule() -> str:
    return '<hr class="rule">'


def lang_switcher(page: Page, options: list[tuple[str, str, str]], label: str = "Language") -> str:
    """options: (locale, label, href). Rendered as a compact segmented list."""
    items = []
    for locale, name, href in options:
        current = ' aria-current="true"' if locale == page.meta.get("locale") else ""
        items.append(
            f'<li><a class="lang-option" href="{esc(href)}" hreflang="{esc(locale)}" lang="{esc(locale)}"{current}>{esc(name)}</a></li>'
        )
    return (
        f'<nav class="lang-switch" aria-label="{esc(label)}">'
        f'<span class="lang-switch-label">{esc(label)}</span>'
        f'<ul>{"".join(items)}</ul></nav>'
    )


SKIP_LABELS = {"en": "Skip to content", "hi": "मुख्य सामग्री पर जाएँ", "hi-Latn": "Content par jayein"}


def translation_badge(lesson, locale: str) -> str:
    """The product's own label for this edition, never a friendlier one."""
    doc = lesson.doc(locale)
    badge = (doc.get("ui_strings") or {}).get("lesson.trans.badge") or ""
    status = lesson.translation_status(locale)
    fallback = status.get("fallback_blocks") or []
    if not badge:
        badge = "Original English" if locale == "en" else "Translated"
    if locale == "en":
        return f'<p class="trans-badge trans-badge--original">{esc(badge)}</p>'
    if fallback:
        return (
            f'<p class="trans-badge trans-badge--warn">{esc(badge)} · '
            f"{len(fallback)} block(s) fall back to English</p>"
        )
    return f'<p class="trans-badge trans-badge--ok">{esc(badge)}</p>' 
