"""Public site: home, catalogue, course hubs, docs pages, locale hubs, 404."""
from __future__ import annotations

import re

from .chrome import document, footer, strip
from .data import LOCALE_META, LOCALES
from .util import esc, fmt_int, rel


# ---------------------------------------------------------------------------
# text plumbing: split an extracted page text on known heading markers so that
# every sentence of the source survives into the output.
# ---------------------------------------------------------------------------

def split_sections(text: str, markers: list[str]):
    """Return (intro, [(marker, body), ...]) preserving the text in order."""
    found = []
    pos = 0
    for marker in markers:
        i = text.find(marker, pos)
        if i == -1:
            i = text.find(marker)
        if i == -1:
            continue
        found.append((i, marker))
        pos = i + len(marker)
    found.sort()
    intro = text[: found[0][0]] if found else text
    sections = []
    for n, (i, marker) in enumerate(found):
        end = found[n + 1][0] if n + 1 < len(found) else len(text)
        sections.append((marker, text[i + len(marker):end]))
    return intro, sections


def paragraphize(body: str, max_chars: int = 340) -> str:
    """Split a flattened text run into readable paragraphs at sentence ends."""
    body = body.strip()
    if not body:
        return ""
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9“\"'(\u0900-\u097F])", body)
    paras, current = [], ""
    for sentence in sentences:
        if current and len(current) + len(sentence) > max_chars:
            paras.append(current)
            current = sentence
        else:
            current = (current + " " + sentence).strip()
    if current:
        paras.append(current)
    return "".join(f"<p>{esc(p)}</p>" for p in paras)


def prose_list(items: list[str]) -> str:
    return "".join(f"<p>{esc(i)}</p>" for i in items if i)


def section_head(idx: int, title: str, note: str = "") -> str:
    return (
        f'<div class="sechead"><span class="sechead__idx">{idx:02d}</span>'
        f'<h2>{esc(title)}</h2>{f"<span class=sechead__note>{esc(note)}</span>" if note else ""}</div>'
    )


def page_markers(text: str, markers: list[str], custom: dict | None = None,
                 start_idx: int = 1) -> str:
    intro, sections = split_sections(text, markers)
    custom = custom or {}
    out = []
    for n, (title, body) in enumerate(sections, start=start_idx):
        out.append(section_head(n, title))
        if title in custom:
            out.append(custom[title](body, title))
        else:
            out.append(f'<div class="prose prose--dim">{paragraphize(body)}</div>')
    return "".join(out)


def pagehead(kicker: str, h1: str, lede: str = "", meta: str = "", extra: str = "") -> str:
    return (
        '<header class="pagehead">'
        f'<div class="pagehead__kicker"><span class="micro micro--accent">{esc(kicker)}</span></div>'
        f'<h1>{esc(h1)}</h1>'
        + (f'<p class="pagehead__lede">{esc(lede)}</p>' if lede else "")
        + (f'<p class="micro" style="margin-top:12px">{esc(meta)}</p>' if meta else "")
        + extra
        + '</header>'
    )


def shell(content, route, active, title, body, description="", lang="en",
           strip_right="", path_label="", status="Static build", bottom_active=""):
    return document(route=route, title=title, body=body, description=description,
                    lang=lang, active=active, strip_right=strip_right,
                    path_label=path_label, status=status, bottom_active=bottom_active)


def site_text(content, page: str) -> str:
    return content.site[page]["text"]


# ---------------------------------------------------------------------------
# HOME: control-room landing page with one live canvas trace
# ---------------------------------------------------------------------------

def hero_trace() -> str:
    return (
        '<div class="trace-panel" data-trace aria-hidden="false">'
        '<div class="trace-panel__head">'
        '<span class="micro micro--accent">Live trace</span>'
        '<span class="micro">Projectile · v₀ 20 m s⁻¹ · θ 45° · g 9.8 m s⁻²</span>'
        '<span class="trace-panel__readout mono" data-trace-readout>R 40.8 m</span>'
        '</div>'
        '<canvas width="960" height="300" data-trace-canvas role="img" '
        'aria-label="Computed projectile trajectory for initial speed 20 metres per second at 45 degrees: a parabola with range about 40.8 metres and maximum height about 10.2 metres."></canvas>'
        '<div class="trace-panel__foot">'
        '<span class="micro">Computed from x = v₀cosθ·t, y = v₀sinθ·t − ½gt²</span>'
        '<span class="micro">Not a recording</span>'
        '</div></div>'
    )


def home_voice_sample() -> str:
    return (
        '<div class="sample" aria-labelledby="sample-heading">'
        '<div class="sample__head"><span class="micro micro--cyan" id="sample-heading">Sample voice turn · Hinglish</span>'
        '<span class="tag">Not a recording</span></div>'
        '<div class="sample__turns">'
        '<div class="turn turn--you"><span class="turn__who">You</span><span class="turn__text">Sir, net force ka matlab kya hai? Yahan 10 N aur 6 N same direction mein hain.</span></div>'
        '<div class="turn turn--zivon"><span class="turn__who">Zivon</span><span class="turn__text">Net force is the single force left after adding them. Same direction, so add: 10 + 6 = 16 N to the right. The diagram in this paragraph shows it.</span></div>'
        '<div class="turn turn--you"><span class="turn__who">You</span><span class="turn__text">Toh 16 N right side?</span></div>'
        '<div class="turn turn--zivon"><span class="turn__who">Zivon</span><span class="turn__text">Haan — 16 N to the right. Now check: what would it be if the 6 N pointed the other way?</span></div>'
        '</div>'
        '<p class="sample__note micro">“Sir, net force ka matlab kya hai?” — written to show the pattern, not a student testimonial. The transcript is a sample; no student audio is used on this page. The turn points at the diagram in the paragraph, not at a generic answer.</p>'
        '<div class="row" style="margin-top:12px"><a class="btn btn--sm" href="' + esc(rel("", "lessons/how-forces-affect-motion/en/")) + '">Class 9 · How Forces Affect Motion · Read the chapter →</a></div>'
        '</div>'
    )


def home_force_diagram(content) -> str:
    from .lesson_pages import render_diagram
    lesson = content.lesson_by_slug("how-forces-affect-motion")
    for block in lesson.i18n["en"]["blocks"]:
        if block["type"] == "diagram" and "Two forces acting on the same block" in block["spec"].get("caption", ""):
            return render_diagram(block)
    return ""


def home_coverage_table(content) -> str:
    rows = []
    for cls in (9, 10, 11, 12):
        lessons = content.by_class.get(cls, [])
        live = len(lessons)
        langs = "English, हिन्दी, Hinglish" if live else "English, हिन्दी, Hinglish (when published)"
        state = f"{live} live chapter{'s' if live != 1 else ''}" if live else "No published chapter yet"
        rows.append(
            f'<tr><th scope="row">Class {cls}</th><td>{esc(state)}</td>'
            f'<td class="mono">{esc(langs if live else "page only")}</td></tr>'
        )
    return (
        '<div class="table-wrap"><table class="table" style="min-width:420px">'
        '<caption>Classes with live chapters · generated from the published catalogue</caption>'
        '<thead><tr><th scope="col">Class</th><th scope="col">What is live</th><th scope="col">Languages</th></tr></thead>'
        f'<tbody>{"".join(rows)}</tbody></table></div>'
    )


def home_check_sample() -> str:
    return (
        '<div class="check__head"><span>Check · balanced forces</span><span class="lamp lamp--ok" aria-hidden="true"></span><span>Live lesson pattern</span></div>'
        '<div class="check"><div class="check__body">'
        '<p class="check__question">A weightlifter lifts a barbell and keeps it steady above her head. Which two forces act on the barbell, and are they balanced?</p>'
        '<div class="check__options">'
        '<div class="option option--correct"><span class="option__key" aria-hidden="true">A</span><span class="option__text">Upward force of the weightlifter; downward weight of the barbell.</span></div>'
        '</div>'
        '<div class="logline"><span class="logline__key">Verdict</span><span class="check__explain" style="color:var(--ok)">✓ Correct. The barbell is steady, so its velocity does not change. Zero net force means the upward force balances the weight.</span></div>'
        '<div class="logline"><span class="logline__key">Why?</span><span class="check__explain">A steady object has no acceleration. By Newton\'s second law, zero acceleration needs zero net force, so the two vertical forces must be equal and opposite.</span></div>'
        '</div></div>'
        '<p class="micro" style="margin-top:8px">A real check pattern from the live lesson. The feedback names the reasoning, not just the answer.</p>'
    )


def home_privacy_table() -> str:
    rows = [
        ("Audio", "Not kept. Your speech is transcribed and the recording is discarded."),
        ("Transcript", "Kept for 7 days server-side, and deletable from the privacy page."),
        ("Who sees it", "You. No parent view, no ads, no leaderboard, no sale of data."),
    ]
    body = "".join(f'<div class="readout-cell"><div class="readout-cell__k">{esc(k)}</div><div class="privacy-v">{esc(v)}</div></div>' for k, v in rows)
    return f'<div class="sim__readouts" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">{body}</div>'


FAQ_QUESTIONS = [
    "Is this for Class 9 or Class 10?",
    "Do I need an account?",
    "Is it free?",
    "Is my voice recorded?",
    "Will it just give me the answer?",
    "Is this CBSE?",
]


def home_faq(body: str) -> str:
    items = []
    for i, q in enumerate(FAQ_QUESTIONS):
        start = body.find(q)
        if start == -1:
            continue
        end = len(body)
        for nxt in FAQ_QUESTIONS[i + 1:]:
            j = body.find(nxt, start + len(q))
            if j != -1:
                end = j
                break
        answer = body[start + len(q):end].strip()
        items.append(
            '<details class="faq"><summary>' + esc(q) + '</summary>'
            f'<div class="faq__a"><p>{esc(answer)}</p></div></details>'
        )
    return f'<div class="faq-list">{"".join(items)}</div>'


def home_how(body: str) -> str:
    """The 01/02/03 loop, re-typeset as a procedure without losing a word."""
    intro, rest = body.split("01 ", 1)
    parts = re.split(r"(?=0\d )", "01 " + rest)
    steps = []
    for part in parts:
        m = re.match(r"0\d (.*?)\.(.*)", part, re.S)
        if not m:
            continue
        steps.append(
            f'<li><div><div class="trace__title">{esc(m.group(1))}</div>'
            f'<div class="trace__detail">{esc(m.group(2).strip())}</div></div></li>'
        )
    return (
        f'<div class="prose prose--dim">{paragraphize(intro)}</div>'
        f'<ol class="trace" style="margin-top:16px">{"".join(steps)}</ol>'
    )


def build_home(content, out, write):
    text = site_text(content, "index")
    markers = [
        "The part that does not work", "How it works", "The page it points at",
        "Proof, not trust me", "After the paragraph", "Coverage", "Privacy",
        "Who is building this", "Still wondering", "One chapter is enough to know.",
    ]
    custom = {
        "How it works": lambda body, title: home_how(body),
        "The page it points at": lambda body, title: (
            f'<div class="prose prose--dim">{paragraphize(body)}</div>'
            + home_force_diagram(content)
        ),
        "After the paragraph": lambda body, title: (
            f'<div class="prose prose--dim">{paragraphize(body.split("Check · balanced forces")[0])}</div>'
            + home_check_sample()
        ),
        "Coverage": lambda body, title: (
            home_coverage_table(content)
            + f'<div class="prose prose--dim" style="margin-top:16px">{paragraphize(body.replace("Classes with live chapters · generated from the published catalogue ClassWhat is liveLanguages", ""))}</div>'
        ),
        "Privacy": lambda body, title: (
            home_privacy_table()
            + f'<div class="prose prose--dim" style="margin-top:16px">{paragraphize(body.replace("AudioNot kept. Your speech is transcribed and the recording is discarded. TranscriptKept for 7 days server-side, and deletable from the privacy page. Who sees itYou. No parent view, no ads, no leaderboard, no sale of data.", ""))}</div>'
        ),
        "Still wondering": lambda body, title: (
            '<p class="micro" style="margin-bottom:8px">Questions a student actually asks.</p>' + home_faq(body)
        ),
    }
    intro_end = text.find("The part that does not work")
    intro = text[:intro_end]
    # hero copy, kept verbatim from the extracted page text
    body = (
        '<section class="hero">'
        '<div class="hero__copy">'
        '<p class="hero__eyebrow micro"><span class="lamp lamp--accent" aria-hidden="true"></span>Class 9–12 Physics · English / हिन्दी / Hinglish</p>'
        '<h1 class="hero__title"><span>Ask the page.</span><span>Out loud.</span><span class="hero__title-accent">In Hinglish.</span></h1>'
        '<p class="hero__lede">Zivon is a Physics page with a tutor inside it. Ask about the paragraph you are reading, in the language you think in — it answers, and shows you why.</p>'
        '<div class="hero__actions"><a class="btn btn--primary" href="' + esc(rel("", "catalogue/")) + '">Open a chapter</a>'
        '<span class="micro">No account · Reading, simulations and checks are free · NCERT-based · Class 9–12 · Free during launch</span></div>'
        '</div>'
        '<div class="hero__instrument">' + hero_trace() + '</div>'
        '</section>'
        + home_voice_sample()
        + '<div class="section-index">'
        + page_markers(text, markers, custom, start_idx=1)
        + '</div>'
    )
    html = shell(content, "", "home", "Zivon — Ask the page. Out loud. In Hinglish.", body,
                 description="A voice-first Physics tutor for Class 9–12 Indian learners. Read the page, move the idea, check it, ask your own doubt.",
                 strip_right="Class 9–12 · 3 languages", path_label="index")
    write(out, "", html)


# ---------------------------------------------------------------------------
# CATALOGUE: instrument table with real counts
# ---------------------------------------------------------------------------

def chapter_note(lesson) -> str:
    chapter = lesson.chapter or {}
    bits = []
    if chapter.get("number"):
        bits.append(f"Ch. {chapter['number']}")
    if chapter.get("book"):
        bits.append(str(chapter["book"]))
    if chapter.get("pages"):
        bits.append("pp. " + "–".join(str(p) for p in chapter["pages"]))
    return " · ".join(bits)


def catalogue_rows(content) -> str:
    rows = []
    for lesson in content.lessons:
        counts = lesson.manifest.get("counts", {})
        langs = ", ".join(LOCALE_META[l]["short"] for l in lesson.manifest.get("locales_available", LOCALES))
        rows.append(
            f'<tr data-class="{lesson.class_no}" data-search="{esc((lesson.title_en + " " + lesson.slug + " " + " ".join(c["title"] for c in lesson.topic.get("concepts", []))).lower())}">'
            f'<td class="mono">C{lesson.class_no}</td>'
            f'<td><a href="{esc(rel("catalogue/", lesson.route("en")))}">{esc(lesson.title_en)}</a>'
            f'<div class="micro" style="margin-top:4px">{esc(chapter_note(lesson))}</div></td>'
            f'<td class="num">{counts.get("lesson_blocks", 0)}</td>'
            f'<td class="num">{counts.get("checks", 0)}</td>'
            f'<td class="num">{counts.get("simulations", 0)}</td>'
            f'<td class="num">{counts.get("diagrams", 0)}</td>'
            f'<td class="num">{counts.get("worked_examples", 0)}</td>'
            f'<td class="mono">{esc(langs)}</td>'
            '</tr>'
        )
    return "".join(rows)


def build_catalogue(content, out, write):
    text = site_text(content, "catalogue")
    totals = content.totals()
    classes = [9, 10, 11, 12]
    filters = "".join(
        f'<button class="btn btn--sm" type="button" data-filter-class="{c}" aria-pressed="false">Class {c}'
        f' <span class="mono">({len(content.by_class.get(c, []))})</span></button>'
        for c in classes
    )
    body = (
        pagehead(
            "Catalogue · Physics · Class 9–12",
            "Find your chapter.",
            "Every chapter here has a published lesson you can open now. A class with no published chapter says so; nothing is hidden behind a dead link. No account. Live lessons are in English, हिन्दी and Hinglish.",
        )
        + '<div class="console-bar">'
        '<div class="field" style="flex:1;min-width:200px">'
        '<label class="field__label" for="cat-search">Search chapters and concepts</label>'
        '<input class="input" id="cat-search" type="search" placeholder="e.g. electricity, force, mirror" data-catalogue-search autocomplete="off">'
        '</div>'
        '<button class="btn btn--sm" type="button" data-clear-search>Clear search</button>'
        '<div class="row" role="group" aria-label="Filter by class">'
        '<button class="btn btn--sm" type="button" data-filter-class="all" aria-pressed="true">All</button>'
        + filters +
        '</div></div>'
        '<div class="stat-grid" style="margin:24px 0 32px">'
        f'<div class="stat"><div class="stat__value">{totals["topics"]}</div><div class="stat__label">Published chapters</div></div>'
        f'<div class="stat"><div class="stat__value">{totals["lesson_pages"]}</div><div class="stat__label">Lesson pages (3 locales)</div></div>'
        f'<div class="stat"><div class="stat__value">{fmt_int(totals["blocks_per_locale"])}</div><div class="stat__label">Lesson blocks</div></div>'
        f'<div class="stat"><div class="stat__value">{totals["simulations"]}</div><div class="stat__label">Simulations</div></div>'
        f'<div class="stat"><div class="stat__value">{fmt_int(totals["audio_blocks"])}</div><div class="stat__label">Narration links</div></div>'
        '</div>'
        '<div class="table-wrap"><table class="table" id="catalogue-table">'
        '<caption>Published chapters · counts from each lesson manifest</caption>'
        '<thead><tr><th scope="col">Class</th><th scope="col">Chapter</th><th scope="col" class="num">Blocks</th>'
        '<th scope="col" class="num">Checks</th><th scope="col" class="num">Sims</th><th scope="col" class="num">Diag</th>'
        '<th scope="col" class="num">Worked</th><th scope="col">Locales</th></tr></thead>'
        f'<tbody>{catalogue_rows(content)}</tbody></table></div>'
        '<p class="catalogue-count micro" data-catalogue-count style="margin-top:8px">'
        f'{totals["topics"]} chapters shown</p>'
        '<div class="empty" data-catalogue-empty hidden><strong>No chapter matches.</strong>Try a different word, or clear the search.</div>'
        + page_markers(text, ["Not sure where to start?"], start_idx=1)
        + '<details class="source-note"><summary class="micro">Interface state copy preserved from the static export</summary>'
        + f'<div class="prose prose--dim" style="margin-top:12px">{paragraphize(text.split("Not sure where to start?")[0].split("Search and filter the catalogue",1)[1] if "Search and filter the catalogue" in text else "")}</div>'
        + '</details>'
    )
    html = shell(content, "catalogue/", "catalogue", "Physics catalogue — Zivon Bench", body,
                 description="All 10 published Physics chapters for Class 9–12, in English, Hindi and Hinglish.",
                 strip_right=f'{totals["topics"]} chapters', path_label="catalogue")
    write(out, "catalogue/", html)


# ---------------------------------------------------------------------------
# CLASS HUBS: channel lists from the real catalogue
# ---------------------------------------------------------------------------

def plural(n, word: str) -> str:
    n = int(n or 0)
    return f"{n} {word}" + ("" if n == 1 else "s")


def build_class(content, out, write, cls: int):
    lessons = content.by_class.get(cls, [])
    text = site_text(content, f"class-{cls}-physics")
    rows = "".join(
        f'<a class="channel" href="{esc(rel(f"courses/class-{cls}-physics/", l.route("en")))}">'
        f'<span class="channel__id mono">C{cls}-{lessons.index(l)+1:02d}</span>'
        f'<span class="channel__main"><span class="channel__title">{esc(l.title_en)}</span>'
        f'<span class="channel__meta mono">{l.block_count("en")} blocks · {l.manifest.get("counts", {}).get("checks", 0)} checks · '
        f'{plural(l.manifest.get("counts", {}).get("simulations", 0), "sim")} · 3 locales</span></span>'
        f'<span class="tag tag--ok">Live</span><span class="channel__arrow" aria-hidden="true">→</span></a>'
        for l in lessons
    ) or (
        '<div class="empty" data-class-empty><strong>No published chapter for this class yet.</strong>'
        'A chapter appears here only after its lesson passes review and publishes. The catalogue never lists an unpublished page.</div>'
    )
    body = (
        pagehead(f"Course · Physics · Class {cls}", f"Class {cls} Physics",
                 "Every chapter below has a lesson you can open now. Practice and chapter tests are not built yet; each card says so instead of offering a dead link.")
        + '<div class="channel-list">' + rows + '</div>'
        + '<div class="stat-grid" style="margin:24px 0">'
        + f'<div class="stat"><div class="stat__value">{len(lessons)}</div><div class="stat__label">Chapters · lessons live</div></div>'
        + '<div class="stat"><div class="stat__value" style="color:var(--text-faint)">Not built</div><div class="stat__label">Practice</div></div>'
        + '<div class="stat"><div class="stat__value" style="color:var(--text-faint)">Not built</div><div class="stat__label">Chapter tests</div></div>'
        + f'<div class="stat"><div class="stat__value">{len(lessons) * 3}</div><div class="stat__label">Lesson pages (3 locales)</div></div>'
        + '</div>'
        + '<div class="row" style="margin-bottom:24px">'
        + "".join(f'<a class="btn btn--sm" href="{esc(rel(f"courses/class-{cls}-physics/", f"courses/class-{c}-physics/"))}">Class {c}</a>' for c in (9, 10, 11, 12))
        + '</div>'
        + page_markers(text, ["What a chapter contains"], start_idx=1)
        + '<details class="source-note"><summary class="micro">Interface state copy preserved from the static export</summary>'
        + f'<div class="prose prose--dim" style="margin-top:12px">{paragraphize(class_remainder(text, cls))}</div></details>'
    )
    html = shell(content, f"courses/class-{cls}-physics/", f"class-{cls}", f"Class {cls} Physics — Zivon Bench", body,
                 description=f"Class {cls} Physics chapters published on Zivon.",
                 strip_right=f"Class {cls} · {len(lessons)} live", path_label=f"courses / class-{cls}-physics", bottom_active="catalogue")
    write(out, f"courses/class-{cls}-physics/", html)


# ---------------------------------------------------------------------------
# LOCALE HUBS (hi / hi-Latn)
# ---------------------------------------------------------------------------

def class_remainder(text: str, cls: int) -> str:
    if f"Class {cls} Physics" not in text:
        return ""
    rest = text.split(f"Class {cls} Physics", 1)[1]
    lede = ("Every chapter below has a lesson you can open now. Practice and chapter tests are not built yet; "
            "each card says so instead of offering a dead link.")
    rest = rest.replace(lede, "", 1)
    return rest.split("What a chapter contains")[0]


def build_locale_hub(content, out, write, locale: str):
    meta = LOCALE_META[locale]
    text = site_text(content, locale)
    route = f"{locale}/"
    lessons = content.lessons
    rows = "".join(
        f'<tr><td><a href="{esc(rel(route, l.route(locale)))}">{esc(l.title(locale))}</a></td>'
        f'<td class="mono">Class {l.class_no}</td><td class="num">{l.block_count(locale)}</td>'
        f'<td class="mono">{"verified" if (l.manifest.get("translation_status") or {}).get(locale, {}).get("status") == "verified" else "published"}</td></tr>'
        for l in lessons
    )
    attribution = ("Zivon कंटेंट फ़ैक्टरी द्वारा निर्मित। स्रोत कोर्स इंडेक्स में सूचीबद्ध हैं।" if locale == "hi"
                   else "Zivon content factory dwara nirmit. Sources course index mein listed hain.")
    heading = "पाठ्यक्रम (Courses)" if locale == "hi" else "Courses (Paathyakram)"
    kicker = "Zivon - फ़ील्ड नोट्स" if locale == "hi" else "Zivon - Field Notes"
    body = (
        pagehead(f"{kicker} · {meta['native']}", heading,
                 "No topics published yet." if not lessons else f"{len(lessons)} published chapters are available in {meta['native']}.")
        + '<div class="table-wrap"><table class="table"><caption>Published lessons in this language</caption>'
        + '<thead><tr><th scope="col">Chapter</th><th scope="col">Class</th><th scope="col" class="num">Blocks</th><th scope="col">Translation</th></tr></thead>'
        + f'<tbody>{rows}</tbody></table></div>'
        + f'<p class="micro" style="margin-top:16px">{esc(attribution)}</p>'
    )
    html = shell(content, route, "", f"{meta['native']} courses — Zivon Bench", body,
                 lang=meta["html_lang"], strip_right=f"Locale {locale}", path_label=locale)
    write(out, route, html)


# ---------------------------------------------------------------------------
# DOCS PAGES via marker preservation
# ---------------------------------------------------------------------------

DOCS = {
    "about": {
        "route": "about/", "active": "about", "title": "About — Zivon Bench",
        "kicker": "About · Build in public",
        "h1": "A Physics page that answers where you are reading.",
        "lede": "Zivon exists because the gap is rarely “there is no explanation”. It is that the explanation is not for the exact sentence the student is stuck on.",
        "markers": ["Why Physics, and why a page.", "What is built.", "The stack, plainly.", "Where it came from.", "What is still missing."],
    },
    "method": {
        "route": "method/", "active": "method", "title": "Method — Zivon Bench",
        "kicker": "Method",
        "h1": "A page, a tutor, and a check.",
        "lede": "Zivon is built around one loop: read the page, see the idea move, answer a question, and ask your own version of the doubt. This page explains how that loop is made and where it stops.",
        "markers": ["Start from the source.", "Explain the step, not just the answer.", "Make the idea move.",
                    "Ask the student to retrieve.", "Voice, in the language the student thinks in.",
                    "How a page is made.", "What we do not claim."],
    },
    "pricing": {
        "route": "pricing/", "active": "pricing", "title": "Pricing — Zivon Bench",
        "kicker": "Pricing",
        "h1": "Free during launch.",
        "lede": "There is no paid plan, no payment integration and no waitlist form yet. This page says what is free now and what does not exist, so nobody has to guess.",
        "markers": ["What is free today.", "For schools.", "What happens when you press “Open a chapter”."],
    },
    "privacy": {
        "route": "privacy/", "active": "privacy", "title": "Privacy — Zivon Bench",
        "kicker": "Privacy · Field Notes",
        "h1": "Privacy & data summary",
        "lede": "Private by default. No accounts yet, no raw audio kept, and you can erase everything from this device anytime.",
        "markers": ["What is stored, and for how long.", "Clear this device's data.", "Questions or a correction."],
    },
    "terms": {
        "route": "terms/", "active": "terms", "title": "Terms — Zivon Bench",
        "kicker": "Terms · Prototype",
        "h1": "The short version.",
        "lede": "Zivon is a prototype study aid. Use it to learn; do not treat it as an official textbook, an official exam paper, or a substitute for your teacher. These terms are written in plain language and will be replaced by a formal agreement before accounts open.",
        "markers": ["1. What Zivon is.", "2. Accounts and age.", "3. Content and sources.",
                    "4. Acceptable use.", "5. Your data.", "6. Availability and changes.", "7. Contact."],
    },
    "contact": {
        "route": "contact/", "active": "contact", "title": "Contact — Zivon Bench",
        "kicker": "Contact",
        "h1": "Tell us what broke.",
        "lede": "A wrong equation, a broken link, a simulation that will not move, a check that marks a correct answer wrong. Those reports are how the pages get better. There is no contact form yet. This page will not show a form that cannot send.",
        "markers": ["Report a bug or a content error.", "Privacy or data request.",
                    "Rights holders and takedowns.", "For schools and teachers.", "What we will not ask for."],
    },
}


def build_docs(content, out, write, key: str):
    cfg = DOCS[key]
    text = site_text(content, key)
    intro, _ = split_sections(text, cfg["markers"])
    at = intro.find(cfg["lede"]) if cfg.get("lede") else -1
    tail = intro[at + len(cfg["lede"]):].strip() if at != -1 else intro.strip()
    body = (
        pagehead(cfg["kicker"], cfg["h1"], cfg["lede"], cfg.get("meta", ""))
        + (f'<div class="prose prose--dim" style="margin:-8px 0 24px">{paragraphize(tail)}</div>' if tail else "")
        + page_markers(text, cfg["markers"], start_idx=1)
    )
    html = shell(content, cfg["route"], cfg["active"], cfg["title"], body,
                 strip_right=f"Doc · {key}", path_label=key,
                 description=f"Zivon {key} information.")
    write(out, cfg["route"], html)


# ---------------------------------------------------------------------------
# STATUS
# ---------------------------------------------------------------------------

STATUS_ROWS = [
    ("Static site", "operational", "Pages load from static HTML, CSS and local fonts. No CDN or third-party host.", "ok"),
    ("Published lessons", "live", "Every chapter in the catalogue opens. Reading, diagrams, simulations and checks work without an account.", "ok"),
    ("Lesson translations", "live", "Live lessons are published in English, हिन्दी and Hinglish. A missing translation is a publish failure, not a silent fallback.", "ok"),
    ("Voice tutor", "in development", "The voice loop is being built. It is not part of the public lesson page yet; reading and checks do not depend on it.", "warn"),
    ("Accounts", "not built", "No sign-up, no login, no saved progress across devices.", "idle"),
    ("Five-question practice", "not built", "The in-lesson check is live; the five-question practice set is not.", "idle"),
    ("Chapter tests", "not built", "No timed test, score or review screen exists.", "idle"),
    ("Test series", "not built", "No series catalogue, no exam-pattern papers.", "idle"),
    ("Paid plans", "not open", "Free during launch. No payment integration, no waitlist form.", "idle"),
    ("Support mailbox", "not published", "The public issue tracker is the contact channel for now.", "idle"),
]


def build_status(content, out, write):
    text = site_text(content, "status")
    rows = "".join(
        f'<tr><th scope="row">{esc(name)}</th>'
        f'<td><span class="tag tag--{"ok" if state=="ok" else "amber" if state=="warn" else "idle"}">'
        f'<span class="lamp lamp--{state}" aria-hidden="true"></span>{esc(label)}</span></td>'
        f'<td>{esc(meaning)}</td></tr>'
        for name, label, meaning, state in STATUS_ROWS
    )
    tail = text.split("If a page is broken", 1)[1] if "If a page is broken" in text else ""
    body = (
        pagehead("Status", "What works today.",
                 "A static list of what is built, not an uptime dashboard. There are no percentage claims and no incident history to perform.",
                 "Last checked 16 November 2026")
        + '<div class="table-wrap"><table class="table" style="min-width:620px">'
        '<caption>Product status · Zivon surfaces · 16 Nov 2026</caption>'
        '<thead><tr><th scope="col">Surface</th><th scope="col">Status</th><th scope="col">What that means</th></tr></thead>'
        f'<tbody>{rows}</tbody></table></div>'
        + '<div class="prose prose--dim" style="margin-top:24px">'
        + paragraphize("If a page is broken" + tail)
        + '</div>'
        + '<div class="closing-cta"><a class="btn btn--primary" href="../catalogue/">Open a chapter</a></div>'
    )
    html = shell(content, "status/", "status", "Status — Zivon Bench", body, strip_right="10 surfaces", path_label="status")
    write(out, "status/", html)


# ---------------------------------------------------------------------------
# 404 and sitemap
# ---------------------------------------------------------------------------

def build_404(content, out, write):
    body = (
        '<div class="errorpage">'
        '<div class="errorpage__code mono">404</div>'
        '<div class="errorpage__main">'
        '<p class="micro micro--amber">404 · Field Notes</p>'
        '<h1>Page not found</h1>'
        '<p class="pagehead__lede">The lesson or page at this address is not in the published catalogue. It may have been renamed, or the link may be older than the current catalogue.</p>'
        '<div class="row" style="margin-top:24px">'
        '<a class="btn btn--primary" href="catalogue/">Open the catalogue</a>'
        '<a class="btn" href="">Back to courses</a></div>'
        '<p class="micro" style="margin-top:24px">If a link from a Zivon page brought you here, report it on the contact page so the page that points at nothing can be fixed.</p>'
        '</div></div>'
    )
    html = shell(content, "", "", "Page not found — Zivon Bench", body, strip_right="404", path_label="404", status="Not found")
    write(out, "404.html", html)


def build_sitemap(content, out, write):
    groups = []
    groups.append(("Public", [("Home", ""), ("Catalogue", "catalogue/"), ("Status", "status/"), ("About", "about/"),
                              ("Method", "method/"), ("Pricing", "pricing/"), ("Contact", "contact/"),
                              ("Privacy", "privacy/"), ("Terms", "terms/"), ("Hindi hub", "hi/"), ("Hinglish hub", "hi-Latn/")]))
    groups.append(("Classes", [(f"Class {c} Physics", f"courses/class-{c}-physics/") for c in (9, 10, 11, 12)]))
    groups.append(("Lessons", [(f"{l.title_en} · {loc}", l.route(loc)) for l in content.lessons for loc in LOCALES]))
    groups.append(("Workbench", [(name, f"app/{slug}/") for name, slug in
                                 [("Practice", "practice"), ("Speaking", "speaking"), ("Tests", "tests"),
                                  ("Progress", "progress"), ("Personalised", "personalized"),
                                  ("Settings", "settings"), ("Admin", "admin")]]))
    body = pagehead("Sitemap", "Every route in this build.",
                    "Pre-rendered pages only. The catalogue lists a chapter only when its lesson exists.")
    for title, links in groups:
        body += section_head(0, title).replace(">00<", ">--<")
        body += '<div class="sitemap-list">' + "".join(
            f'<a href="{esc(rel("sitemap/", target))}">{esc(label)}</a>' for label, target in links
        ) + '</div>'
    html = shell(content, "sitemap/", "", "Sitemap — Zivon Bench", body, strip_right="All routes", path_label="sitemap")
    write(out, "sitemap/", html)


# ---------------------------------------------------------------------------

def build_public_pages(content, out, write) -> int:
    build_home(content, out, write)
    build_catalogue(content, out, write)
    for cls in (9, 10, 11, 12):
        build_class(content, out, write, cls)
    for key in DOCS:
        build_docs(content, out, write, key)
    build_status(content, out, write)
    build_locale_hub(content, out, write, "hi")
    build_locale_hub(content, out, write, "hi-Latn")
    build_404(content, out, write)
    build_sitemap(content, out, write)
    return 1 + 1 + 4 + len(DOCS) + 1 + 2 + 1 + 1
