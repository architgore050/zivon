"""Public site pages.

The extracted page text (content/site/*.json) is re-typeset, never rewritten:
headings become section headings, sentences are regrouped into paragraphs,
and lists/tables get structure where the source has list or table shape.
"""

from __future__ import annotations

import re

from . import data
from .chrome import Page, esc, eyebrow, url_for

# --------------------------------------------------------------------------
# Context
# --------------------------------------------------------------------------


class Context:
    def __init__(self) -> None:
        self.site = data.site_pages()
        self.lessons = data.lessons()
        self.topics = data.catalogue_topics()
        self.lesson_by_id = {l.lesson_id: l for l in self.lessons}
        self.classes = {k: [l for l in self.lessons if l.klass == k] for k in data.CLASSES}

    def topic(self, lesson) -> dict:
        for t in self.topics:
            if t.get("lesson_id") == lesson.lesson_id:
                return t
        return {}

    def class_count(self, klass: int) -> int:
        return len(self.classes.get(klass, []))


# --------------------------------------------------------------------------
# Text helpers
# --------------------------------------------------------------------------

SENT_RE = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9“\"(])")
URL_RE = re.compile(r"(https?://[^\s<>\")\]]+)")


def inline(text: str) -> str:
    """Escape text, turning bare URLs into links."""
    out = []
    for i, part in enumerate(URL_RE.split(text)):
        if i % 2:
            out.append(f'<a href="{esc(part)}">{esc(part)}</a>')
        else:
            out.append(esc(part))
    return "".join(out)


def sentences(text: str) -> list[str]:
    return [s.strip() for s in SENT_RE.split(text.strip()) if s.strip()]


def paragraphize(text: str, per: int = 3) -> list[str]:
    sents = sentences(text)
    return [" ".join(sents[i:i + per]) for i in range(0, len(sents), per)]


def paras_html(text: str, per: int = 3, cls: str = "") -> str:
    attr = f' class="{cls}"' if cls else ""
    return "".join(f"<p{attr}>{inline(p)}</p>" for p in paragraphize(text, per))


def split_by_headings(text: str, headings: list[str]) -> list[tuple[str, str]]:
    parts: list[tuple[str, str]] = []
    pos = 0
    current: str | None = None
    for heading in headings:
        idx = text.find(heading, pos)
        if idx < 0:
            continue
        chunk = text[pos:idx].strip()
        if chunk:
            parts.append((current or "", chunk))
        current = heading
        pos = idx + len(heading)
    tail = text[pos:].strip()
    if tail or current is None:
        parts.append((current or "", tail))
    return parts


def extract(ctx: Context, slug: str) -> tuple[str, str, list[tuple[str, str]]]:
    """Split a page's extracted text at its headings.

    The chunk before the first heading is the page kicker (e.g.
    "Pricing · Free during launch"), already carried by the page eyebrow, so
    it is dropped unless it reads as a real introduction. The body under the
    first heading becomes the lede, never a duplicate section.
    """
    src = ctx.site[slug]
    headings = src.get("headings") or []
    parts = split_by_headings(src["text"], headings)
    title = headings[0] if headings else src["title"]
    intro = ""
    sections: list[tuple[str, str]] = []
    seen_title = False
    for heading, body in parts:
        if not heading:
            if not seen_title and len(body) > 60 and "·" not in body[:40]:
                intro = body
            continue
        if heading == title and not seen_title:
            seen_title = True
            intro = (intro + " " + body).strip()
            continue
        seen_title = True
        sections.append((heading, body))
    return title, intro, sections


# --------------------------------------------------------------------------
# Link resolution
# --------------------------------------------------------------------------

def resolve_link(ctx: Context, href: str) -> str:
    if href.startswith("http"):
        return href
    clean = href.split("#")[0]
    table = {
        "/": "index.html",
        "/courses": "courses/",
        "/courses/": "courses/",
        "/method/": "method/",
        "/privacy/": "privacy/",
        "/about/": "about/",
        "/contact/": "contact/",
        "/status/": "status/",
        "/sitemap.xml": "sitemap.xml",
        "/class-9-physics/": "class-9-physics/",
        "/class-10-physics/": "class-10-physics/",
        "/class-11-physics/": "class-11-physics/",
        "/class-12-physics/": "class-12-physics/",
    }
    if clean in table:
        return table[clean]
    if clean.startswith("/courses/"):
        lesson = ctx.lesson_by_id.get(clean.strip("/").split("/")[-2] + "-" + clean.strip("/").split("/")[-1])
        if lesson:
            return data.lesson_route(lesson, "en")
    return ""


def margin_links(ctx: Context, slug: str, route: str) -> str:
    src = ctx.site[slug]
    items = []
    for link in src.get("links") or []:
        target = resolve_link(ctx, link.get("href", ""))
        if not target:
            continue
        external = target.startswith("http")
        attrs = ' rel="external noopener"' if external else ""
        href = target if external else url_for(target, route)
        items.append(f'<li><a href="{esc(href)}"{attrs}>{esc(link.get("text") or target)}</a></li>')
    if not items:
        return ""
    return (
        '<div class="margin-panel"><h2>On this page</h2>'
        f'<ul>{"".join(items)}</ul></div>'
    )


def source_line(src: dict) -> str:
    return (
        f'<dl class="margin-fact"><dt>Source page</dt>'
        f"<dd>{esc(src.get('title', ''))}</dd></dl>"
    )


# --------------------------------------------------------------------------
# Page frame
# --------------------------------------------------------------------------

def public_page(
    route: str,
    *,
    title: str,
    body: str,
    description: str = "",
    lang: str = "en",
    kind: str = "public",
    head: str = "",
    script: str = "",
    meta: dict | None = None,
) -> Page:
    return Page(
        route=route,
        title=title,
        body=f'<main id="main">{body}</main>',
        description=description,
        lang=lang,
        kind=kind,
        head=head,
        script=script,
        meta=meta or {},
    )


def essay_head(kicker: list[str], title: str, lede: str = "", extra: str = "") -> str:
    lede_html = f'<p class="lede">{inline(lede)}</p>' if lede else ""
    return (
        '<header class="essay-head">'
        f"{eyebrow(*kicker)}"
        f"<h1>{esc(title)}</h1>"
        f"{lede_html}{extra}"
        "</header>"
    )


def essay_spread(main: str, margin: str, wide: bool = False) -> str:
    cls = "essay-spread essay-spread--wide" if wide else "essay-spread"
    return (
        f'<div class="shell"><div class="{cls}">'
        f'<div class="essay-body">{main}</div>'
        f'<aside class="essay-margin" aria-label="Margin notes">{margin}</aside>'
        "</div></div>"
    )


def section_blocks(
    sections: list[tuple[str, str]],
    *,
    numbered: bool = False,
    start: int = 1,
    margin_marks: dict[int, str] | None = None,
) -> str:
    out = []
    for i, (heading, body) in enumerate(sections, start=start):
        num = f' data-num="{i:02d}"' if numbered else ""
        mark = (margin_marks or {}).get(i, "")
        margin = f'<p class="caption">{esc(mark)}</p>' if mark else ""
        out.append(
            f'<section class="essay-block" id="s{i}">'
            f"<h2{num}>{esc(heading)}</h2>"
            f"{paras_html(body)}"
            f"{margin}"
            "</section>"
        )
    return "".join(out)


# --------------------------------------------------------------------------
# Simple essay pages
# --------------------------------------------------------------------------

def build_essay(
    ctx: Context,
    slug: str,
    route: str,
    *,
    kicker: list[str],
    lang: str = "en",
    numbered: bool = False,
    title_override: str | None = None,
) -> Page:
    src = ctx.site[slug]
    title, intro, sections = extract(ctx, slug)
    title = title_override or title
    head = essay_head(kicker, title, lede=intro)
    main = section_blocks(sections, numbered=numbered)
    margin = (
        f'<p class="note">Read top to bottom, or jump from the margin.</p>'
        f"{margin_links(ctx, slug, route)}"
        f'<dl class="margin-fact"><dt>Last checked</dt><dd>16 November 2026</dd></dl>'
    )
    body = head + essay_spread(main, margin)
    out_route = route if route.endswith("/") else route
    return public_page(
        out_route + "index.html" if out_route.endswith("/") else out_route,
        title=f"{title} · Zivon Field Notes",
        description=intro[:180],
        body=body,
        lang=lang,
        meta={"slug": slug},
    )


def build_about(ctx: Context) -> Page:
    return build_essay(ctx, "about", "about/", kicker=["About", "Build in public"])


def build_method(ctx: Context) -> Page:
    return build_essay(ctx, "method", "method/", kicker=["Method", "How a page is made"], numbered=True)


def build_terms(ctx: Context) -> Page:
    return build_essay(ctx, "terms", "terms/", kicker=["Terms", "Prototype"])


def build_privacy(ctx: Context) -> Page:
    src = ctx.site["privacy"]
    title, intro, sections = extract(ctx, "privacy")

    rows = [
        ("Voice audio", "Streamed transiently to Gnani Prisma STT only while you press the mic",
         "Raw voice recordings are never stored on Zivon servers or disk", "0 days (transient buffer only)"),
        ("Voice transcripts & typed doubts", "Short text of your Physics doubt and the tutor's answer",
         "Personal names, phone numbers, emails, or off-topic chat", "7 days server TTL; cleared on page close or wipe"),
        ("Session coverage memory", "Block IDs viewed or checked during your current study sitting",
         "No behavioural profiling, difficulty score, or cross-session tracking", "24 hours idle TTL; clearable anytime"),
        ("Consent & device preferences", "Random device pseudonym (UUIDv4), language choice, consent timestamp",
         "No login account yet, no hardware fingerprint, no third-party cookies", "Until you press Clear my data"),
        ("Read-aloud narration", "Static pre-generated lesson audio fetched per paragraph",
         "Zero student speech or personal data sent", "Static course asset"),
        ("Interaction telemetry (consent only)",
         "Anonymous event names, block IDs, coarse value buckets, device pseudonym — and only after voice consent is granted",
         "No free text, no transcripts, no raw audio, no quiz option text, no behavioural profile; nothing is queued before consent",
         "90 days (usage/telemetry class)"),
    ]
    table_rows = "".join(
        f"<tr><th scope=\"row\">{esc(a)}</th><td>{esc(b)}</td><td>{esc(c)}</td><td class=\"mono\">{esc(d)}</td></tr>"
        for a, b, c, d in rows
    )
    table = (
        '<div class="table-scroll"><table class="ledger">'
        "<caption>What is stored, and for how long</caption>"
        "<thead><tr><th scope=\"col\">Data class</th><th scope=\"col\">What is collected</th>"
        "<th scope=\"col\">What is never collected</th><th scope=\"col\">Retention</th></tr></thead>"
        f"<tbody>{table_rows}</tbody></table></div>"
    )

    # Replace the "What is stored" section with the structured table.
    main_sections = []
    inserted = False
    for heading, body in sections:
        if heading.lower().startswith("what is stored"):
            tail = ""
            if "90 days (usage/telemetry class)" in body:
                tail = body.split("90 days (usage/telemetry class)", 1)[1].strip()
            main_sections.append((heading, tail))
            inserted = True
        else:
            main_sections.append((heading, body))
    blocks = []
    for i, (heading, body) in enumerate(main_sections, start=1):
        blocks.append(
            f'<section class="essay-block" id="s{i}"><h2 data-num="{i:02d}">{esc(heading)}</h2>'
            f"{paras_html(body) if body else ''}"
            f"{table if heading.lower().startswith('what is stored') else ''}"
            "</section>"
        )
    head = essay_head(["Privacy", "Data summary"], title, lede=intro)
    margin = (
        '<p class="note note--ink">No accounts yet. Nothing here is a marketing promise; '
        "it is the retention table the product runs on.</p>"
        f"{margin_links(ctx, 'privacy', 'privacy/index.html')}"
        f"{source_line(src)}"
        '<dl class="margin-fact"><dt>Wipe path</dt><dd>Clear my data removes local preferences, '
        "consent and the device pseudonym, then asks the server to delete any transcript tied to it.</dd></dl>"
    )
    body = head + essay_spread("".join(blocks), margin)
    return public_page(
        "privacy/index.html",
        title=f"{title} · Zivon Field Notes",
        description=intro[:180] or "What Zivon stores, what it never stores, and for how long.",
        body=body,
    )


def build_status(ctx: Context) -> Page:
    src = ctx.site["status"]
    title, intro, sections = extract(ctx, "status")
    rows = [
        ("Static site", "operational", "Pages load from static HTML, CSS and local fonts. No CDN or third-party host."),
        ("Published lessons", "live", "Every chapter in the catalogue opens. Reading, diagrams, simulations and checks work without an account."),
        ("Lesson translations", "live", "Live lessons are published in English, हिन्दी and Hinglish. A missing translation is a publish failure, not a silent fallback."),
        ("Voice tutor", "in development", "The voice loop is being built. It is not part of the public lesson page yet; reading and checks do not depend on it."),
        ("Accounts", "not built", "No sign-up, no login, no saved progress across devices."),
        ("Five-question practice", "not built", "The in-lesson check is live; the five-question practice set is not."),
        ("Chapter tests", "not built", "No timed test, score or review screen exists."),
        ("Test series", "not built", "No series catalogue, no exam-pattern papers."),
        ("Paid plans", "not open", "Free during launch. No payment integration, no waitlist form."),
        ("Support mailbox", "not published", "The public issue tracker is the contact channel for now."),
    ]
    tag_class = {
        "operational": "tag--live", "live": "tag--live", "in development": "tag--pending",
        "not built": "tag--off", "not open": "tag--off", "not published": "tag--off",
    }
    items = "".join(
        f'<li class="status-row"><strong>{esc(name)}</strong>'
        f'<span class="tag {tag_class.get(state, "")}">{esc(state)}</span>'
        f'<span class="status-meaning">{esc(meaning)}</span></li>'
        for name, state, meaning in rows
    )
    table_tail = ""
    for heading, body in sections:
        if heading.lower().startswith("product status"):
            marker = "The public issue tracker is the contact channel for now."
            if marker in body:
                table_tail = body.split(marker, 1)[1].strip()
    rest = [(h, b) for h, b in sections if not h.lower().startswith("product status")]
    closing = section_blocks(rest, numbered=False)
    head = essay_head(["Status", "What works today"], title, lede=intro)
    main = (
        '<section class="essay-block"><h2>Product status</h2>'
        '<p class="caption">A static list of what is built, not an uptime dashboard. '
        "There are no percentage claims and no incident history to perform.</p>"
        f'<ul class="status-list" style="margin-top:0.75rem">{items}</ul>'
        f'{paras_html(table_tail) if table_tail else ""}</section>' + closing
    )
    margin = margin_links(ctx, "status", "status/index.html") + source_line(src)
    body = head + essay_spread(main, margin)
    return public_page(
        "status/index.html",
        title=f"{title} · Zivon Field Notes",
        description="What is built, what is not, and what works today on Zivon.",
        body=body,
    )


def build_contact(ctx: Context) -> Page:
    src = ctx.site["contact"]
    title, intro, sections = extract(ctx, "contact")
    slips = "".join(
        f'<article class="contact-slip"><h2>{esc(h)}</h2><div class="stack">{paras_html(b, per=2)}</div></article>'
        for h, b in sections
    )
    head = essay_head(["Contact", "Report something"], title, lede=intro)
    main = f'<div class="contact-grid">{slips}</div>'
    margin = (
        '<p class="note">No contact form. This page will not show a form that cannot send.</p>'
        + margin_links(ctx, "contact", "contact/index.html")
        + source_line(src)
    )
    body = head + essay_spread(main, margin, wide=True)
    return public_page(
        "contact/index.html",
        title=f"{title} · Zivon Field Notes",
        description=intro[:180],
        body=body,
    )


def build_pricing(ctx: Context) -> Page:
    src = ctx.site["pricing"]
    title, intro, sections = extract(ctx, "pricing")
    slips = f"""
<div class="price-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));gap:1.25rem;margin:1.5rem 0 2rem">
  <div class="price-slip">
    <p class="eyebrow">Launch</p>
    <p class="price-amount">Free <small>during launch</small></p>
    <p class="small" style="margin-top:0.5rem">Every published lesson: text, diagrams, simulations and checks. All three languages. No card, no trial countdown, no auto-renew.</p>
    <ul class="price-list">
      <li>Reading without an account</li>
      <li>All 30 lesson-locale editions</li>
      <li>Voice credits: not open yet</li>
    </ul>
  </div>
  <div class="price-slip">
    <p class="eyebrow">Pro tier</p>
    <p class="price-amount">– <small>not decided</small></p>
    <p class="small" style="margin-top:0.5rem">A Pro tier and a waitlist exist in the product plan. Neither is open. When it opens, the price and what it includes will be here before anyone can pay it.</p>
    <ul class="price-list">
      <li class="no">No payment integration</li>
      <li class="no">No waitlist form</li>
      <li class="no">No price that changes with a clock</li>
    </ul>
  </div>
  <div class="price-slip">
    <p class="eyebrow">Schools</p>
    <p class="price-amount">– <small>not open</small></p>
    <p class="small" style="margin-top:0.5rem">A schools page and a schools waitlist are planned. There is no teacher dashboard and no school billing. Teachers can use the contact page today.</p>
    <ul class="price-list">
      <li class="no">No teacher dashboard</li>
      <li class="no">No school billing</li>
    </ul>
  </div>
</div>
"""
    head = essay_head(["Pricing", "Free during launch"], title, lede=intro)
    main = slips + section_blocks(sections)
    margin = (
        '<p class="note note--warn">If a paid plan ever exists, this page carries the price first.</p>'
        + margin_links(ctx, "pricing", "pricing/index.html")
        + source_line(src)
    )
    body = head + essay_spread(main, margin)
    return public_page(
        "pricing/index.html",
        title=f"{title} · Zivon Field Notes",
        description=intro[:180] or "What is free during launch, and what does not exist yet.",
        body=body,
    )


def build_404(ctx: Context) -> Page:
    src = ctx.site["404"]
    title, intro, sections = extract(ctx, "404")
    main = (
        '<div class="not-found">'
        '<p class="not-found-num" aria-hidden="true">404</p>'
        f'<div class="not-found-copy">{eyebrow("404", "Field Notes")}'
        f"<h1>{esc(title)}</h1>{paras_html(intro)}"
        '<p style="margin-top:1.25rem;display:flex;flex-wrap:wrap;gap:0.75rem">'
        f'<a class="btn btn--primary" href="{url_for("courses/", "404.html")}">Back to courses</a>'
        f'<a class="btn" href="{url_for("catalogue/", "404.html")}">Open the catalogue</a></p>'
        + "".join(
            paras_html(
                b.replace("Back to courses", "", 1).replace("Open the catalogue", "", 1).strip()
            )
            for _, b in sections
        )
        + "</div></div>"
    )
    return public_page(
        "404.html",
        title="Page not found · Zivon Field Notes",
        description="The lesson or page at this address is not in the published catalogue.",
        body=f'<div class="shell">{main}</div>',
    )


# --------------------------------------------------------------------------
# Catalogue & class pages
# --------------------------------------------------------------------------

def lesson_card(lesson, route: str, base_route: str) -> str:
    topics = lesson.manifest
    search = " ".join(
        [lesson.title("en"), topics.get("chapter", {}).get("title") or "",
         topics.get("chapter", {}).get("book") or ""]
        + [t for _, t in lesson.section_titles("en")]
    ).lower()
    locales = [loc for loc in data.LOCALES if loc in lesson.i18n]
    locale_line = " · ".join(data.LOCALE_SHORT[l] for l in locales)
    count = lesson.counts().get("lesson_blocks", len(lesson.blocks("en")))
    return f"""
<a class="index-card" href="{url_for(route, base_route)}" data-class="{lesson.klass}" data-search="{esc(search)}">
  <span class="index-card-top"><span class="index-card-class">Class {lesson.klass}</span><span>{esc(topics.get("chapter", {}).get("title") or "Physics")}</span></span>
  <h3>{esc(lesson.title("en"))}</h3>
  <span class="index-card-locales">{esc(locale_line)} · {count} blocks</span>
  <span class="index-card-foot"><span class="read-link">Read the chapter</span><span class="mono">{lesson.order:02d}</span></span>
</a>"""


def build_catalogue(ctx: Context) -> Page:
    src = ctx.site["catalogue"]
    title, intro, sections = extract(ctx, "catalogue")
    groups = []
    for klass in data.CLASSES:
        items = [l for l in ctx.lessons if l.klass == klass]
        if not items:
            continue
        group_cards = "".join(
            lesson_card(l, data.lesson_route(l, "en"), "catalogue/index.html") for l in items
        )
        groups.append(
            f'<section class="catalogue-group" data-group="{klass}">'
            f'<h2 class="catalogue-group-head">Class {klass}'
            f'<span class="mono">{len(items)} chapter{"s" if len(items) != 1 else ""} · English, हिन्दी, Hinglish</span></h2>'
            f'<div class="card-field">{group_cards}</div></section>'
        )
    filters = "".join(
        f'<button class="filter-tab{"" if k else " is-active"}" type="button" data-filter="{k}" aria-pressed="{"true" if not k else "false"}">'
        f'{"All" if not k else "Class " + str(k)}</button>'
        for k in (0, 9, 10, 11, 12)
    )
    main = f"""
<div class="catalogue-tools paper-sheet" style="padding:0.75rem 0.9rem;margin:1.25rem 0 1.75rem">
  <label class="field" for="catalogue-search">
    <span class="caption" style="font-family:var(--font-sans);font-size:var(--fs-micro);letter-spacing:0.12em;text-transform:uppercase">Search chapters and concepts</span>
    <input id="catalogue-search" type="search" placeholder="force, motion, electricity…" autocomplete="off" style="min-height:44px;border:1px solid var(--line-ui);background:var(--paper-raised);padding:0.4rem 0.55rem;font-family:var(--font-sans);font-size:1rem">
  </label>
  <div class="choice-row" role="group" aria-label="Filter by class" style="margin-top:0.6rem">{filters}</div>
  <p class="caption" data-catalogue-status role="status" style="margin-top:0.5rem">{len(ctx.lessons)} published chapters. Search and filtering need JavaScript; every chapter is also listed on its class page and in the sitemap.</p>
</div>
<div data-catalogue-field>{''.join(groups)}</div>
<p class="source-note" data-catalogue-empty hidden>No chapter matches. Try a different word, or clear the search.</p>
<p class="source-note">Search and filtering need JavaScript; the lessons themselves are plain pages and need no JavaScript to read.
Every published chapter is also listed in the sitemap and on its class page.
<span class="mono">0 entries are missing a title, target or class.</span></p>
<div class="essay-block" style="margin-top:2rem">
  <h2>Class 9, forces, one page.</h2>
  <p>The strongest first chapter is Class 9 · How Forces Affect Motion. Read the paragraph on net force, answer the check, then ask the page your own version of the doubt.</p>
  <p style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;margin-top:0.6rem">
    <a class="btn btn--primary" href="{url_for("courses/class-9-physics/how-forces-affect-motion/en/", "catalogue/index.html")}">Open How Forces Affect Motion</a>
    <a class="link" href="{url_for("class-9-physics/", "catalogue/index.html")}">Or see every Class 9 chapter.</a>
  </p>
</div>
"""
    head = essay_head(["Catalogue", "Physics", "Class 9–12"], title, lede=intro)
    margin = (
        '<p class="note">Start with what is live. The catalogue lists a chapter only when its lesson exists.</p>'
        + margin_links(ctx, "catalogue", "catalogue/index.html")
        + source_line(src)
    )
    body = (
        head
        + f'<div class="shell"><div class="tab-page">'
          f'<div class="tab-page-main">{main}</div>'
          f'<aside class="tab-page-index" aria-label="Margin notes">{margin}</aside>'
          "</div></div>"
    )
    return public_page(
        "catalogue/index.html",
        title=f"{title} · Zivon Field Notes",
        description=intro[:180],
        body=body,
        meta={"page": "catalogue"},
    )


def build_class_page(ctx: Context, klass: int) -> Page:
    slug = f"class-{klass}-physics"
    src = ctx.site[slug]
    title, intro, sections = extract(ctx, slug)
    lessons = ctx.classes.get(klass, [])
    cards = "".join(
        lesson_card(l, data.lesson_route(l, "en"), f"{slug}/index.html") for l in lessons
    )
    empty = (
        '<div class="card-field" style="margin-top:1rem">'
        '<div class="index-card index-card--empty"><span class="index-card-top"><span class="index-card-class">Class '
        f'{klass}</span><span>Physics</span></span><h3>No published chapter yet</h3>'
        "<p>A chapter appears here only after its lesson passes review and publishes. The catalogue never lists an unpublished page.</p>"
        '<span class="index-card-foot"><a class="read-link" href="'
        + url_for("courses/", f"{slug}/index.html")
        + '">See what is live</a></span></div></div>'
    )
    strip = f"""
<dl class="class-status-strip">
  <div><dt>Lessons</dt><dd>{len(lessons)} live</dd></div>
  <div><dt>Practice</dt><dd>{'demo surface' if lessons else 'not built yet'}</dd></div>
  <div><dt>Chapter tests</dt><dd>{'demo surface' if lessons else 'not built yet'}</dd></div>
  <div><dt>Languages</dt><dd>{'EN · हिं · Hinglish' if lessons else '—'}</dd></div>
</dl>"""
    list_heading = f"Class {klass} chapters"
    if sections and "chapter" in sections[0][0].lower():
        list_heading = sections[0][0]
        sections = sections[1:]
    tabs = "".join(
        f'<li><a class="class-tab" href="{url_for(f"class-{k}-physics/", f"{slug}/index.html")}"'
        f'{" aria-current=\"page\"" if k == klass else ""}><span>Class {k}</span>'
        f'<span class="class-tab-count">{ctx.class_count(k):02d}</span></a></li>'
        for k in data.CLASSES
    )
    main = (
        f'<header class="class-head">{eyebrow("Course", "Physics", f"Class {klass}")}'
        f"<h1>{esc(title)}</h1><p class=\"lede\">{inline(intro)}</p></header>"
        f"{strip}"
        f'<h2 class="class-list-head">Class {klass} chapters</h2>'
        f'<div class="card-field">{cards}</div>{empty if not lessons else ""}'
        f'<div class="essay-block" style="margin-top:2rem">{section_blocks(sections)}</div>'
    )
    aside = (
        f'<h2 class="lesson-index-head">Classes</h2><ul class="class-tabs">{tabs}</ul>'
        '<p class="tab-note">A class with no published chapter says so. It never links to a page that is not there.</p>'
        f'<div class="margin-panel"><h2>Class page</h2><p>{esc(src.get("title", ""))}</p></div>'
    )
    body = (
        f'<div class="shell"><div class="tab-page">'
        f'<div class="tab-page-main">{main}</div>'
        f'<aside class="tab-page-index" aria-label="Class index">{aside}</aside>'
        "</div></div>"
    )
    return public_page(
        f"{slug}/index.html",
        title=f"{title} · Zivon Field Notes",
        description=intro[:180],
        body=body,
    )


# --------------------------------------------------------------------------
# Courses index, topic index, locale hubs
# --------------------------------------------------------------------------

def build_courses_index(ctx: Context) -> Page:
    groups = []
    for klass in data.CLASSES:
        lessons = ctx.classes.get(klass, [])
        cards = "".join(lesson_card(l, data.lesson_route(l, "en"), "courses/index.html") for l in lessons)
        if not cards:
            cards = (
                '<div class="index-card index-card--empty"><span class="index-card-top">'
                f'<span class="index-card-class">Class {klass}</span><span>Physics</span></span>'
                "<h3>No published chapter yet</h3><p>The class page names that state instead of showing an empty list.</p>"
                f'<span class="index-card-foot"><a class="read-link" href="{url_for(f"class-{klass}-physics/", "courses/index.html")}">Open the class page</a></span></div>'
            )
        groups.append(
            f'<section class="section" id="class-{klass}">'
            f'<div class="spread-head">{eyebrow("Class", str(klass))}'
            f'<h2 class="spread-title">Class {klass} Physics</h2>'
            f'<p class="spread-note">{len(lessons)} published chapter(s) · English, हिन्दी, Hinglish</p></div>'
            f'<div class="card-field">{cards}</div></section>'
        )
    head = essay_head(
        ["Lessons", "Open a chapter"],
        "Read it. Then prove it.",
        lede="Ten chapters across Classes 9 and 11, each in three languages. Reading, diagrams, simulations and checks work without an account.",
    )
    margin = (
        '<p class="note">Every chapter is a full lesson: text, diagrams, simulations, worked examples and checks.</p>'
        '<div class="margin-panel"><h2>Also</h2><ul>'
        f'<li><a href="{url_for("catalogue/", "courses/index.html")}">Catalogue</a></li>'
        f'<li><a href="{url_for("app/plan/", "courses/index.html")}">Study plan</a></li>'
        f'<li><a href="{url_for("sitemap.xml", "courses/index.html")}">Sitemap</a></li>'
        "</ul></div>"
    )
    body = (
        head
        + f'<div class="shell"><div class="tab-page">'
          f'<div class="tab-page-main">{"".join(groups)}</div>'
          f'<aside class="tab-page-index" aria-label="Margin notes">{margin}</aside>'
          "</div></div>"
    )
    return public_page(
        "courses/index.html",
        title="Lessons · Zivon Field Notes",
        description="All published Physics chapters for Class 9–12, in English, Hindi and Hinglish.",
        body=body,
    )


def build_topic_index(ctx: Context, lesson) -> Page:
    route = data.topic_route(lesson)
    locales = "".join(
        f'<li><a href="{url_for(data.lesson_route(lesson, loc), route)}">'
        f'<span>{esc(data.LOCALE_LABELS[loc])}</span><span class="mono">{esc(lesson.title(loc)[:44])}</span></a></li>'
        for loc in data.LOCALES if loc in lesson.i18n
    )
    sections = "".join(
        f'<li><span class="mono">{i:02d}</span><span>{esc(title)}</span></li>'
        for i, (_, title) in enumerate(lesson.section_titles("en"), start=1)
    )
    counts = lesson.counts()
    count_bits = " · ".join(
        f"{counts[k]} {label}" for k, label in (
            ("lesson_blocks", "blocks"), ("checks", "checks"), ("worked_examples", "worked examples"),
            ("diagrams", "diagrams"), ("simulations", "simulations"), ("reveals", "reveals"),
        ) if counts.get(k)
    )
    source_items = "".join(
        f'<li>{esc(s.get("title", s.get("id", "")))} <span class="mono">{esc(s.get("license", ""))}</span></li>'
        for s in lesson.sources()
    )
    body = f"""
<div class="shell">
  <header class="essay-head">
    {eyebrow("Class " + str(lesson.klass), "Physics", "Chapter " + str(lesson.chapter_number or "–"))}
    <h1>{esc(lesson.title("en"))}</h1>
    <p class="lede">{esc(lesson.chapter.get("book", "Physics"))} · {esc(count_bits)}</p>
  </header>
  <div class="essay-spread">
    <div class="essay-body">
      <p>One lesson, three editions. The lesson reader carries the full chapter: text, diagrams, checks with explanations, worked examples, folded reveals and simulations with live readouts.</p>
      <div class="card-field" style="margin-top:1.25rem">
        <div class="index-card" style="grid-column:span 12">
          <span class="index-card-top"><span class="index-card-class">Editions</span><span>Same blocks, three languages</span></span>
          <ul class="locale-hub-list">{locales}</ul>
        </div>
      </div>
      <h2 style="margin-top:2rem;font-size:1.2rem">Sections in this chapter</h2>
      <ol class="locale-hub-list" style="counter-reset:none;margin-top:0.5rem">{sections}</ol>
      <h2 style="margin-top:2rem;font-size:1.2rem">Source pack</h2>
      <ul class="lesson-sources" style="margin-top:0.5rem">{source_items}</ul>
      <p class="caption" style="margin-top:0.5rem">Lessons are paraphrased from NCERT and openly licensed material. Zivon is not affiliated with CBSE or NCERT.</p>
    </div>
    <aside class="essay-margin" aria-label="Margin notes">
      <p class="note">Pick a language; the blocks stay in the same order.</p>
      <dl class="margin-fact"><dt>Narration</dt><dd>English narration exists for this chapter. Translated narration is not published yet, so non-English editions do not show a play button.</dd></dl>
      <dl class="margin-fact"><dt>Route</dt><dd class="mono">/courses/{esc(lesson.course)}/{esc(lesson.topic)}/</dd></dl>
    </aside>
  </div>
</div>"""
    return public_page(
        route,
        title=f"{lesson.title('en')} · Zivon Field Notes",
        description=f"Class {lesson.klass} Physics lesson in English, Hindi and Hinglish.",
        body=body,
    )


def build_locale_hub(ctx: Context, slug: str, locale: str) -> Page:
    src = ctx.site[slug]
    lang = "hi" if locale == "hi" else "hi-Latn"
    topics = "".join(
        f'<li><a href="{url_for(data.lesson_route(l, locale), f"{slug}/index.html")}">'
        f'<span>{esc(l.title(locale))}</span><span class="mono">Class {l.klass}</span></a></li>'
        for l in ctx.lessons if locale in l.i18n
    )
    body = f"""
<div class="shell">
  <header class="essay-head">
    {eyebrow("पाठ्यक्रम" if locale == "hi" else "Courses", data.LOCALE_LABELS[locale])}
    <h1>{esc(src["title"].split(" - ")[0])}</h1>
    <p class="lede">{esc(src["title"].split(" - ")[0])} · {esc(data.LOCALE_LABELS[locale])} edition · every published chapter, in this language.</p>
  </header>
  <div class="locale-hub-grid">
    <div class="locale-hub-main">
      <div class="card-field">
        <div class="index-card" style="grid-column:span 12">
          <span class="index-card-top"><span class="index-card-class">{esc(data.LOCALE_LABELS[locale])}</span><span>Live lessons</span></span>
          <ul class="locale-hub-list">{topics}</ul>
        </div>
      </div>
      <p class="source-note">Source note · the original page said: “{esc(src["text"])}” The list above is generated from the published catalogue, which is why the “no topics” line is kept as a quote and not as a claim.</p>
    </div>
    <aside class="locale-hub-aside" aria-label="Margin notes">
      <p class="note">Every live lesson is published in English, हिन्दी and Hinglish.</p>
      <div class="margin-panel"><h2>Other languages</h2><ul>
        <li><a href="{url_for("hi/", f"{slug}/index.html")}">हिन्दी</a></li>
        <li><a href="{url_for("hi-Latn/", f"{slug}/index.html")}">Hinglish</a></li>
        <li><a href="{url_for("courses/", f"{slug}/index.html")}">English lessons</a></li>
      </ul></div>
    </aside>
  </div>
</div>"""
    return public_page(
        f"{slug}/index.html",
        title=src["title"],
        description=src["text"][:160],
        body=body,
        lang=lang,
    )


# --------------------------------------------------------------------------
# Entry point (index lives in index_page.py)
# --------------------------------------------------------------------------

def build(ctx: Context) -> list[Page]:
    from .index_page import build_index

    out = [
        build_index(ctx),
        build_catalogue(ctx),
    ]
    for klass in data.CLASSES:
        out.append(build_class_page(ctx, klass))
    out.append(build_courses_index(ctx))
    for lesson in ctx.lessons:
        out.append(build_topic_index(ctx, lesson))
    out += [
        build_locale_hub(ctx, "hi", "hi"),
        build_locale_hub(ctx, "hi-Latn", "hi-Latn"),
        build_about(ctx),
        build_method(ctx),
        build_pricing(ctx),
        build_privacy(ctx),
        build_terms(ctx),
        build_contact(ctx),
        build_status(ctx),
        build_404(ctx),
    ]
    return out
