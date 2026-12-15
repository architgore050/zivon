"""Lesson reader: every block type, in the Bench instrument language."""
from __future__ import annotations

import re

from .chrome import bottombar, footer, strip
from .data import BLOCK_CODES, LOCALE_META, LOCALES
from .util import attrs, esc, fmt_int, rel


def ui(lesson, locale, key, fallback):
    strings = lesson.i18n[locale].get("ui_strings") or {}
    return strings.get(key) or (lesson.i18n["en"].get("ui_strings") or {}).get(key) or fallback


def glossary(lesson, locale):
    """Glossary terms live in the flat strings map as b-00-meta.glossary.N.*."""
    out = []
    for source in (lesson.i18n[locale].get("strings") or {}, lesson.i18n["en"].get("strings") or {}):
        found = {}
        for key, value in source.items():
            m = re.fullmatch(r"b-00-meta\.glossary\.(\d+)\.(term|definition)", key)
            if m:
                found.setdefault(int(m.group(1)), {})[m.group(2)] = value
        if found:
            out = [found[i] for i in sorted(found) if found[i].get("term")]
            break
    return out


def audio_player(route, lesson, block_id, locale) -> str:
    entry = lesson.audio_for(block_id)
    if not entry:
        return ""
    src = esc(rel(route, entry["path"]))
    english_note = ""
    if locale != "en":
        english_note = '<span class="audio__note">English narration</span>'
    return (
        '<div class="audio">'
        '<span class="audio__label"><span class="audio__eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'
        'Narration</span>'
        f'<audio controls preload="none" src="{src}">'
        f'<a href="{src}">Download narration audio</a></audio>'
        f'{english_note}'
        '</div>'
    )


def block_frame(block, inner, extra_class="") -> str:
    code = BLOCK_CODES.get(block["type"], block["type"][:3].upper())
    return (
        f'<article class="block block--{esc(block["type"])} {extra_class}" id="block-{esc(block["id"])}"'
        f' data-block-id="{esc(block["id"])}" data-block-type="{esc(block["type"])}">'
        f'<div class="block__gutter" aria-hidden="true"><span class="block__id">{esc(block["id"])}</span>'
        f'<span class="block__type">{code}</span></div>'
        f'<div class="block__main">{inner}</div></article>'
    )


def render_text(block) -> str:
    paras = "".join(f"<p>{esc(p)}</p>" for p in block["spec"].get("paragraphs", []))
    return f'<div class="prose">{paras}</div>'


def render_check(block, lesson, locale) -> str:
    spec = block["spec"]
    bid = block["id"]
    options = []
    for i, opt in enumerate(spec.get("options", [])):
        key = "ABCDEFGH"[i]
        options.append(
            f'<label class="option"><input type="radio" name="check-{esc(bid)}" value="{i}" '
            f'data-check-option><span class="option__key" aria-hidden="true">{key}</span>'
            f'<span class="option__text">{esc(opt)}</span></label>'
        )
    numeric = spec.get("format") == "numeric"
    numeric_field = ""
    if numeric:
        numeric_field = (
            '<div class="field" style="max-width:320px;margin-bottom:16px">'
            f'<label class="field__label" for="num-{esc(bid)}">Your answer · number</label>'
            f'<input class="input" id="num-{esc(bid)}" type="text" inputmode="decimal" '
            f'autocomplete="off" data-check-numeric aria-describedby="num-{esc(bid)}-hint">'
            f'<p class="field__hint" id="num-{esc(bid)}-hint">Plain number, e.g. 19.6. Units are in the question.</p></div>'
        )
    submit = ui(lesson, locale, "lesson.check.submit", "Check")
    why = ui(lesson, locale, "lesson.check.why", "Why?")
    pick = ui(lesson, locale, "lesson.check.pick_first", "Pick an option first.")
    return (
        f'<div class="check__head"><span>Check · {esc(bid)}</span>'
        f'<span class="lamp lamp--idle" data-verdict-lamp aria-hidden="true"></span>'
        f'<span data-verdict-label>Standby</span></div>'
        f'<div class="check" data-check data-answer-index="{int(spec.get("answer_index", 0))}"'
        f' data-numeric-answer="{esc(spec.get("answer", "")) if numeric else ""}"'
        f' data-format="{esc(spec.get("format", "mcq"))}"'
        f' data-msg-pick="{esc(pick)}">'
        f'<div class="check__body">'
        f'<p class="check__question">{esc(spec.get("question", ""))}</p>'
        + (numeric_field or
           f'<div class="check__options" role="radiogroup" aria-label="{esc(spec.get("question", "Options"))}">'
           + "".join(options) + '</div>')
        + f'<div class="check__actions">'
        f'<button class="btn btn--primary" type="button" data-check-submit>{esc(submit)}</button>'
        f'<button class="btn btn--ghost" type="button" data-check-why aria-expanded="false">{esc(why)}</button>'
        '</div>'
        '<div class="check__feedback" data-check-feedback hidden aria-live="polite"></div>'
        f'<template data-check-explanation>'
        f'<div class="logline"><span class="logline__key">Why</span><span class="check__explain">{esc(spec.get("explanation", ""))}</span></div>'
        f'<div class="logline"><span class="logline__key">Target</span><span class="check__explain">{esc(spec.get("expected_understanding", ""))}</span></div>'
        '</template>'
        '<noscript><details class="reveal" style="margin-top:12px"><summary>Why? · without JavaScript</summary>'
        f'<div class="reveal__body"><p class="check__explain">{esc(spec.get("explanation", ""))}</p>'
        f'<p class="check__explain"><b>Target:</b> {esc(spec.get("expected_understanding", ""))}</p></div></details></noscript>'
        '</div></div>'
    )


def render_diagram(block) -> str:
    spec = block["spec"]
    caption = spec.get("caption", "")
    svg = spec.get("svg", "")
    if svg:
        svg = re.sub(r"<svg\b", '<svg role="img" focusable="false" aria-label="' + esc(caption) + '"', svg, count=1)
    return (
        '<figure class="blueprint">'
        '<div class="blueprint__head"><span>Blueprint</span><span>Vector · inline SVG</span></div>'
        f'<div class="blueprint__paper">{svg}</div>'
        f'<figcaption class="blueprint__caption">{esc(caption)}</figcaption>'
        '</figure>'
    )


def _fmt_step(step) -> str:
    try:
        value = float(step)
        return f"{value:g}"
    except (TypeError, ValueError):
        return str(step)


def render_simulation(block, lesson) -> str:
    spec = block["spec"]
    bid = block["id"]
    sim_key = f"{lesson.slug}:{bid}"
    controls = []
    for c in spec.get("controls", []):
        cid = f"sim-{esc(bid)}-{esc(c['id'])}"
        step = c.get("step", 1)
        decimals = 0 if float(step) >= 1 else len(str(step).split(".")[-1])
        initial = _fmt_step(c.get("initial", c.get("min", 0)))
        controls.append(
            f'<div class="fader" data-fader="{esc(c["id"])}">'
            f'<div class="fader__top"><label class="fader__label" for="{cid}">{esc(c["label"])}</label>'
            f'<output class="fader__value num" for="{cid}" data-fader-value data-decimals="{decimals}">{esc(initial)}</output></div>'
            f'<input type="range" id="{cid}" min="{esc(c.get("min", 0))}" max="{esc(c.get("max", 100))}" '
            f'step="{esc(step)}" value="{esc(c.get("initial", c.get("min", 0)))}" data-sim-input="{esc(c["id"])}">'
            '</div>'
        )
    return (
        f'<figure class="sim" data-sim="{esc(sim_key)}">'
        f'<div class="sim__head"><span class="micro">Sim · {esc(bid)}</span>'
        f'<span class="sim__title">{esc(spec.get("title", ""))}</span></div>'
        '<div class="sim__body">'
        f'<p class="sim__desc">{esc(spec.get("description", ""))}</p>'
        f'<p class="sim__goal">Goal · {esc(spec.get("learning_goal", ""))}</p>'
        '<div class="sim__plot">'
        f'<canvas width="640" height="360" role="img" aria-label="{esc(spec.get("title", "Simulation"))}: computed plot. The numeric readouts below the plot repeat every value as text.">'
        f'{esc(spec.get("default_behaviour", ""))}</canvas>'
        '</div>'
        f'<div class="sim__controls">{"".join(controls)}</div>'
        '<div class="sim__readouts" data-sim-readouts aria-live="polite"></div>'
        '<div class="sim__foot">'
        '<button class="btn btn--sm" type="button" data-sim-reset>Reset</button>'
        '<span class="micro">Values computed in the browser from the physics stated above.</span>'
        '</div>'
        f'<p class="sim__goal">Default behaviour · {esc(spec.get("default_behaviour", ""))}</p>'
        '<noscript><p class="micro">The interactive plot needs JavaScript. The default behaviour above describes what it shows.</p></noscript>'
        '</div></figure>'
    )


def render_worked(block, lesson, locale) -> str:
    spec = block["spec"]
    steps = "".join(
        f'<li><div><div class="trace__title">{esc(s["title"])}</div>'
        f'<div class="trace__detail">{esc(s["detail"])}</div></div></li>'
        for s in spec.get("steps", [])
    )
    heading = ui(lesson, locale, "lesson.example.heading", "Worked example")
    answer_label = ui(lesson, locale, "lesson.answer.label", "Answer")
    return (
        '<div class="worked">'
        f'<div class="worked__head"><span>{esc(heading)}</span><span>{esc(block["id"])}</span></div>'
        '<div class="worked__body">'
        f'<p class="worked__problem">{esc(spec.get("problem", ""))}</p>'
        f'<ol class="trace">{steps}</ol>'
        f'<div class="answer-line"><span class="answer-line__key">{esc(answer_label)}</span>'
        f'<span>{esc(spec.get("answer", ""))}</span></div>'
        '</div></div>'
    )


def render_reveal(block) -> str:
    spec = block["spec"]
    steps = "".join(
        f'<li><div><div class="trace__title">{esc(s["title"])}</div>'
        f'<div class="trace__detail">{esc(s["detail"])}</div></div></li>'
        for s in spec.get("steps", [])
    )
    return (
        '<details class="reveal">'
        f'<summary><span class="reveal__title">{esc(spec.get("title", "Procedure"))}</span>'
        '<span class="reveal__hint">Expand</span></summary>'
        f'<div class="reveal__body"><ol class="trace">{steps}</ol></div>'
        '</details>'
    )


def render_block(block, lesson, locale, route) -> str:
    kind = block["type"]
    if kind == "text":
        inner = render_text(block)
    elif kind == "check":
        inner = render_check(block, lesson, locale)
    elif kind == "diagram":
        inner = render_diagram(block)
    elif kind == "simulation":
        inner = render_simulation(block, lesson)
    elif kind == "worked_example":
        inner = render_worked(block, lesson, locale)
    elif kind == "reveal":
        inner = render_reveal(block)
    else:
        inner = f'<p class="micro">Unknown block type: {esc(kind)}</p>'
    audio = audio_player(route, lesson, block["id"], locale)
    return block_frame(block, inner + audio)


def language_switcher(lesson, locale, route) -> str:
    links = []
    for loc in LOCALES:
        current = ' aria-current="true"' if loc == locale else ""
        links.append(
            f'<a href="{esc(rel(route, lesson.route(loc)))}" hreflang="{LOCALE_META[loc]["html_lang"]}"{current}>'
            f'{esc(LOCALE_META[loc]["native"])}</a>'
        )
    label = ui(lesson, locale, "lesson.lang.label", "Language")
    return f'<div class="langs"><span class="langs__label">{esc(label)}</span>{"".join(links)}</div>'


def translation_note(lesson, locale) -> str:
    if locale == "en":
        return ""
    info = lesson.translation_label(locale) or {}
    ui_strings = lesson.i18n[locale].get("ui_strings") or {}
    badge = ui_strings.get("lesson.trans.badge")
    status = (info.get("status") or "machine").lower()
    if status in ("verified", "human", "reviewed"):
        text = badge or "AI-translated · reviewed"
        cls = "notice--info"
    else:
        text = ui(lesson, locale, "lesson.untranslated.page_notice", "This lesson is machine translated.")
        cls = "notice--info"
    fallback = info.get("fallback") or 0
    extra = f" · {fallback} block(s) fall back to English" if fallback else ""
    return f'<p class="notice {cls}">{esc(text)}{esc(extra)}</p>'


def comms_console(lesson, locale) -> str:
    return (
        '<div class="comms" data-comms data-has-backend="false">'
        '<div class="comms__head"><span>Comms</span><span class="tag" data-comms-tag>Preview</span></div>'
        '<div class="comms__body">'
        '<div class="comms__scope"><canvas width="280" height="64" data-comms-scope role="img" '
        'aria-label="Signal display. In this static preview it shows a labelled idle carrier, not a live microphone."></canvas></div>'
        '<div class="comms__states" data-comms-states>'
        '<div class="comms__state" data-state="idle" data-on="true"><span class="lamp lamp--accent"></span>Idle</div>'
        '<div class="comms__state" data-state="listening"><span class="lamp lamp--cyan"></span>Listen</div>'
        '<div class="comms__state" data-state="thinking"><span class="lamp lamp--warn"></span>Think</div>'
        '<div class="comms__state" data-state="speaking"><span class="lamp lamp--ok"></span>Speak</div>'
        '<div class="comms__state" data-state="offline"><span class="lamp lamp--idle"></span>No mic</div>'
        '</div>'
        '<div class="comms__transcript" data-comms-transcript aria-live="polite">'
        '<div class="turn turn--you"><span class="turn__who">You</span><span class="turn__text">Is check ka main idea kya hai?</span></div>'
        '<div class="turn turn--zivon"><span class="turn__who">Zivon</span><span class="turn__text">Commit an answer first, then press Check. I will show the explanation and the target idea after that.</span></div>'
        '</div>'
        '<button class="ptt" type="button" data-ptt data-state="unsupported">'
        '<span aria-hidden="true">◉</span> Hold to talk</button>'
        '<button class="btn btn--sm btn--block" type="button" data-comms-demo>Preview a scripted turn</button>'
        '<p class="comms__note">Voice input needs a microphone and the Zivon voice backend. This preview does not open the microphone; the states and the sample turn are shown so the interface can be reviewed honestly. Pressing the key during a scripted turn interrupts it, as barge-in would.</p>'
        '</div></div>'
    )


def readout(lesson, locale, route, toc_html) -> str:
    blocks = lesson.i18n[locale]["blocks"]
    audio = sum(1 for b in blocks if lesson.audio_for(b["id"]))
    return (
        '<div class="readout__block">'
        '<div class="micro micro--accent">Lesson telemetry</div>'
        '<div class="stat-grid" style="grid-template-columns:1fr 1fr;margin-top:8px">'
        f'<div class="stat"><div class="stat__value">{len(blocks)}</div><div class="stat__label">Blocks</div></div>'
        f'<div class="stat"><div class="stat__value">{len(lesson.i18n[locale]["lesson"].get("sections", []))}</div><div class="stat__label">Sections</div></div>'
        f'<div class="stat"><div class="stat__value">{audio}</div><div class="stat__label">Audio clips</div></div>'
        f'<div class="stat"><div class="stat__value">{LOCALE_META[locale]["short"]}</div><div class="stat__label">{esc(LOCALE_META[locale]["script"])} script</div></div>'
        '</div></div>'
        '<div class="readout__block">'
        '<div class="micro micro--accent">Sections</div>'
        f'<ol class="toc" style="margin-top:8px">{toc_html}</ol></div>'
        '<div class="readout__block">'
        '<div class="micro micro--accent">Voice tutor</div>'
        f'<div style="margin-top:8px">{comms_console(lesson, locale)}</div></div>'
    )


def render_lesson(content, lesson, locale) -> str:
    route = lesson.route(locale)
    data = lesson.i18n[locale]
    sections = data["lesson"].get("sections") or lesson.source_sections
    blocks = data["blocks"]
    by_section = {}
    for b in blocks:
        by_section.setdefault(b.get("section_id") or "", []).append(b)
    known = {s.get("id") for s in sections}
    stray = [b for b in blocks if (b.get("section_id") or "") not in known]

    toc_items = "".join(
        f'<li><a href="#section-{esc(s.get("id", ""))}">{esc(s.get("title", ""))}</a></li>'
        for s in sections
    )
    if stray:
        toc_items += '<li><a href="#section-unsectioned">Additional blocks</a></li>'

    body = []
    for i, section in enumerate(sections, start=1):
        sid = section.get("id", "")
        sec_blocks = by_section.get(sid, [])
        if not sec_blocks:
            continue
        body.append(
            f'<div class="section-rule" id="section-{esc(sid)}">'
            f'<div class="section-rule__idx">SEC<br>{i:02d}</div>'
            f'<div><h2>{esc(section.get("title", ""))}</h2>'
            f'<div class="section-rule__meta">{len(sec_blocks)} blocks · {esc(sid)}</div></div></div>'
        )
        for block in sec_blocks:
            body.append(render_block(block, lesson, locale, route))
    if stray:
        body.append('<div class="section-rule" id="section-unsectioned"><div class="section-rule__idx">SEC<br>--</div>'
                    '<div><h2>Additional blocks</h2><div class="section-rule__meta">Not assigned to a section</div></div></div>')
        for block in stray:
            body.append(render_block(block, lesson, locale, route))

    # every topic in catalogue order, so the pager never dead-ends
    siblings = content.lessons
    idx = siblings.index(lesson)
    prev_lesson = siblings[idx - 1] if idx > 0 else None
    next_lesson = siblings[idx + 1] if idx + 1 < len(siblings) else None

    def pager_link(target, direction):
        if target is None:
            return f'<a aria-disabled="true" tabindex="-1"><span class="pager__dir">{direction}</span><span class="pager__title">End of list</span></a>'
        return (f'<a href="{esc(rel(route, target.route(locale)))}"><span class="pager__dir">{direction}</span>'
                f'<span class="pager__title">{esc(target.title(locale))}</span></a>')

    chapter = lesson.chapter
    chapter_line = ""
    if chapter.get("title"):
        chapter_line = f"Chapter {chapter.get('number', '')} · {chapter.get('title')}"
    status = lesson.manifest.get("status", "lesson_only")
    body_html = "".join(body)

    head = (
        '<header class="lesson-head">'
        f'<div class="lesson-head__meta">'
        f'<span class="tag tag--accent">Class {lesson.class_no}</span>'
        f'<span class="tag">Physics</span>'
        f'<span class="tag">{esc(lesson.manifest.get("topic_slug", lesson.slug))}</span>'
        f'<span class="tag tag--cyan">Locale {esc(locale)}</span>'
        f'</div>'
        f'<h1>{esc(lesson.title(locale))}</h1>'
        f'<p class="lesson-head__sub">{esc(chapter_line)}</p>'
        f'<div class="row" style="margin-top:16px;justify-content:space-between">'
        f'{language_switcher(lesson, locale, route)}'
        f'<button class="btn btn--sm" type="button" data-focus-toggle>Focus mode</button>'
        '</div>'
        + translation_note(lesson, locale)
        + '<div class="objectives"><div class="micro micro--accent">'
        + esc(ui(lesson, locale, "lesson.objectives.heading", "After this lesson you can:"))
        + '</div><ul>'
        + "".join(f"<li>{esc(o)}</li>" for o in data["lesson"].get("objectives", []))
        + '</ul></div></header>'
    )

    glossary_items = glossary(lesson, locale)
    glossary_html = ""
    if glossary_items:
        rows = "".join(
            f'<tr><th scope="row">{esc(g["term"])}</th><td>{esc(g.get("definition", ""))}</td></tr>'
            for g in glossary_items
        )
        glossary_html = (
            '<section class="sources" aria-labelledby="glossary-heading">'
            f'<h2 class="micro micro--accent" id="glossary-heading">{esc(ui(lesson, locale, "lesson.glossary.heading", "Glossary"))}</h2>'
            f'<table class="table" style="min-width:0;margin-top:8px"><tbody>{rows}</tbody></table></section>'
        )

    sources = lesson.manifest.get("sources") or []
    source_items = "".join(
        f'<li>{esc(s.get("title", s.get("id", "")))}{" · " + esc(s.get("license", "")) if s.get("license") else ""}</li>'
        for s in sources
    )
    sources_html = (
        '<section class="sources" aria-labelledby="sources-heading">'
        f'<h2 class="micro" id="sources-heading">{esc(ui(lesson, locale, "lesson.sources.footer", "Sources"))}</h2>'
        f'<ul>{source_items}</ul>'
        f'<p class="micro" style="margin-top:8px">Content hash {esc((lesson.manifest.get("content_hash") or "").replace("sha256:", "")[:16])} · pipeline v{esc(lesson.manifest.get("pipeline_version", ""))} · {esc(status)}</p>'
        '</section>'
    )

    pager = (
        '<nav class="pager" aria-label="Previous and next topic">'
        + pager_link(prev_lesson, "← Previous topic")
        + pager_link(next_lesson, "Next topic →")
        + '</nav>'
    )

    main = head + body_html + glossary_html + sources_html + pager
    return (
        '<!doctype html>\n<html lang="' + esc(LOCALE_META[locale]["html_lang"]) + '">\n<head>'
        f'<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        f'<title>{esc(lesson.title(locale))} · Zivon Bench</title>'
        f'<link rel="stylesheet" href="{esc(rel(route, "assets/bench.css"))}">'
        '</head><body>'
        '<a class="skip-link" href="#main">Skip to content</a>'
        f'<div class="shell shell--readout">'
        + rail_for_lesson(route, lesson, locale)
        + '<div class="stage">'
        + strip(route, f"lessons / {lesson.slug} / {locale}", f"{lesson.block_count(locale)} blocks", "Content live")
        + f'<main id="main" class="stage__inner">{main}</main>'
        + footer(route)
        + '</div>'
        + f'<aside class="readout" aria-label="Readout column">{readout(lesson, locale, route, toc_items)}</aside>'
        + '</div>'
        + bottombar(route, "catalogue")
        + f'<script src="{esc(rel(route, "assets/bench.js"))}" defer></script>'
        '</body></html>\n'
    )


def rail_for_lesson(route, lesson, locale) -> str:
    from .chrome import RAIL_INDEX, RAIL_PRODUCT, RAIL_WORK, brand
    lang_links = [
        (loc, rel(route, lesson.route(loc)), LOCALE_META[loc]["short"], LOCALE_META[loc]["html_lang"])
        for loc in LOCALES
    ]
    lang_keys = "".join(
        f'<a class="lang-key" href="{esc(href)}" hreflang="{esc(hreflang)}"'
        f'{" aria-current=\"true\"" if code == locale else ""}>{esc(short)}</a>'
        for code, href, short, hreflang in lang_links
    )

    def group(title, items):
        links = []
        for key, target, label, idx in items:
            current = ' aria-current="page"' if key == "catalogue" else ""
            links.append(
                f'<a class="rail__link" href="{esc(rel(route, target))}"{current}>'
                f'<span class="idx" aria-hidden="true">{idx}</span>{esc(label)}</a>'
            )
        return f'<div class="rail__group"><div class="rail__group-title">{title}</div>{"".join(links)}</div>'

    return (
        '<aside class="rail" aria-label="Instrument rail">'
        + brand(route)
        + '<nav class="rail__nav" aria-label="Site">'
        + group("Index", RAIL_INDEX) + group("Product", RAIL_PRODUCT) + group("Workbench", RAIL_WORK)
        + '</nav><div class="rail__foot"><div class="micro">Language / भाषा</div>'
        + f'<div class="rail__lang">{lang_keys}</div></div></aside>'
    )
