"""Lesson reader: block renderers, the reader page and its margin matter."""

from __future__ import annotations

import json
import re

from . import data
from .chrome import Page, esc, eyebrow, lang_switcher, translation_badge, url_for

# (topic, block id) -> simulation model implemented in assets/lesson.js
SIM_MODELS = {
    ("electricity", "b-12"): "ohm",
    ("laws-of-motion", "b-36"): "turn",
    ("motion-in-a-plane", "b-24"): "projectile",
    ("motion-in-a-straight-line", "b-05"): "tangent",
    ("motion-in-a-straight-line", "b-09"): "vt_area",
    ("units-and-measurement", "b-23"): "pendulum",
    ("describing-motion-around-us", "b-19"): "uniform",
    ("describing-motion-around-us", "b-25"): "vt_slope",
    ("describing-motion-around-us", "b-33"): "circular",
    ("how-forces-affect-motion", "b-16"): "zero_force",
}

OPTION_KEYS = "ABCDEFGH"

# Chrome the content does not provide ui_strings for. Content itself is never
# touched: every lesson sentence comes from the i18n JSON.
CHROME = {
    "en": {
        "class": "Class", "physics": "Physics",
        "check": "Check", "contents": "Contents", "chapter": "Chapter", "section": "Section",
        "fig": "Fig.", "listen": "Listen", "simulation": "Simulation", "learning_goal": "Learning goal",
        "default": "Default behaviour", "unfold": "unfold", "previous": "Previous", "next": "Next",
        "sections": "sections", "blocks": "blocks", "choose_one": "Choose one answer",
        "your_answer": "Your answer", "what_checks": "What this checks",
        "no_score": "No score · just which idea to look at again",
        "margin_notes": "Margin notes: one per section, plus the voice dock.",
        "audio_note": "Narration: {n} block(s) have audio. Tap Listen beside a block.",
        "audio_en_only": "Narration is published in English only. This edition has no audio.",
        "margin_voice": "Margin voice", "press_hold": "Press & hold",
        "voice_hint": "Speak your doubt, then release. No microphone is captured in this preview.",
        "state": {"idle": "Idle", "listening": "Listening", "thinking": "Thinking", "speaking": "Speaking", "unsupported": "Unsupported"},
        "you_sample": "You · scripted sample", "zivon_sample": "Zivon · scripted sample",
        "sample_note": "Scripted sample turn, not a live tutor. The states above are real; speech-to-text is not connected in this static preview.",
        "demo": "Demo", "no_stt": "No STT backend in preview", "show_sample": "Show sample",
        "sources": "Sources", "hold_speak": "Hold to speak (demo)",
    },
    "hi": {
        "class": "कक्षा", "physics": "भौतिकी",
        "check": "जाँच", "contents": "विषय-सूची", "chapter": "अध्याय", "section": "अनुभाग",
        "fig": "चित्र", "listen": "सुनें", "simulation": "सिमुलेशन", "learning_goal": "सीखने का लक्ष्य",
        "default": "डिफ़ॉल्ट व्यवहार", "unfold": "खोलें", "previous": "पिछला", "next": "अगला",
        "sections": "अनुभाग", "blocks": "ब्लॉक", "choose_one": "एक उत्तर चुनें",
        "your_answer": "आपका उत्तर", "what_checks": "इससे क्या जाँचा जाता है",
        "no_score": "कोई स्कोर नहीं · बस यह पता कि कौन-सा विचार फिर देखना है",
        "margin_notes": "हाशिये की टिप्पणियाँ: हर अनुभाग के लिए एक, और आवाज़ डॉक।",
        "audio_note": "वाचन: {n} ब्लॉक में ऑडियो है। ब्लॉक के पास सुनें दबाएँ।",
        "audio_en_only": "वाचन केवल अंग्रेज़ी में प्रकाशित है। इस संस्करण में ऑडियो नहीं है।",
        "margin_voice": "हाशिये की आवाज़", "press_hold": "दबाकर रखें",
        "voice_hint": "अपनी शंका बोलें, फिर छोड़ें। इस प्रीव्यू में माइक्रोफ़ोन रिकॉर्ड नहीं होता।",
        "state": {"idle": "निष्क्रिय", "listening": "सुन रहा है", "thinking": "सोच रहा है", "speaking": "बोल रहा है", "unsupported": "असमर्थ"},
        "you_sample": "आप · नमूना संवाद", "zivon_sample": "Zivon · नमूना संवाद",
        "sample_note": "यह नमूना संवाद है, लाइव ट्यूटर नहीं। ऊपर दिखने वाली अवस्थाएँ वास्तविक हैं; इस स्टैटिक प्रीव्यू में स्पीच-टू-टेक्स्ट जुड़ा नहीं है।",
        "demo": "डेमो", "no_stt": "प्रीव्यू में STT बैकएंड नहीं", "show_sample": "नमूना दिखाएँ",
        "sources": "स्रोत", "hold_speak": "बोलने के लिए दबाएँ (डेमो)",
    },
    "hi-Latn": {
        "class": "Class", "physics": "Physics",
        "check": "Check", "contents": "Contents", "chapter": "Chapter", "section": "Section",
        "fig": "Chitra", "listen": "Suno", "simulation": "Simulation", "learning_goal": "Seekhne ka goal",
        "default": "Default behaviour", "unfold": "Kholen", "previous": "Pichhla", "next": "Agla",
        "sections": "sections", "blocks": "blocks", "choose_one": "Ek option chunein",
        "your_answer": "Aapka answer", "what_checks": "Isse kya check hota hai",
        "no_score": "Koi score nahi · bas yeh ki kaunsa idea phir dekhna hai",
        "margin_notes": "Margin notes: har section ke liye ek, aur voice dock.",
        "audio_note": "Narration: {n} block(s) mein audio hai. Block ke paas Suno dabayein.",
        "audio_en_only": "Narration sirf English mein publish hui hai. Is edition mein audio nahi hai.",
        "margin_voice": "Margin voice", "press_hold": "Dabakar rakhein",
        "voice_hint": "Apni doubt bolein, phir chhodein. Is preview mein mic record nahi hota.",
        "state": {"idle": "Idle", "listening": "Sun raha hai", "thinking": "Soch raha hai", "speaking": "Bol raha hai", "unsupported": "Unsupported"},
        "you_sample": "Aap · scripted sample", "zivon_sample": "Zivon · scripted sample",
        "sample_note": "Yeh scripted sample hai, live tutor nahi. Upar ki states real hain; is static preview mein speech-to-text juda nahi hai.",
        "demo": "Demo", "no_stt": "Preview mein STT backend nahi", "show_sample": "Sample dikhayein",
        "sources": "Sources", "hold_speak": "Bolne ke liye dabayein (demo)",
    },
}


def chrome(doc: dict) -> dict:
    return CHROME.get(doc.get("locale", "en"), CHROME["en"])


def ui(doc: dict, key: str, fallback: str = "") -> str:
    value = (doc.get("ui_strings") or {}).get(key)
    if not value:
        value = (doc.get("strings") or {}).get("ui." + key.replace(".", "_"))
    return value or fallback


def prepare_svg(svg: str, caption: str) -> str:
    """Trusted repo SVG: make sure it is announced as an image with a label."""
    match = re.search(r"<svg\b[^>]*>", svg)
    if not match:
        return svg
    tag = match.group(0)
    new = tag
    if "role=" not in tag:
        new = new[:-1] + ' role="img">'
    if "aria-label=" not in new:
        new = new[:-1] + f' aria-label="{esc(caption[:180])}">'
    if "focusable=" not in new:
        new = new[:-1] + ' focusable="false">'
    return svg.replace(tag, new, 1)


def audio_button(src: str, label: str = "Listen") -> str:
    return (
        f'<button class="block-audio" type="button" data-audio="{esc(src)}" aria-pressed="false">'
        '<span class="audio-icon" aria-hidden="true"></span>'
        f'<span class="audio-label">{esc(label)}</span></button>'
    )


# --------------------------------------------------------------------------
# Individual blocks
# --------------------------------------------------------------------------

def render_text(block: dict) -> str:
    spec = block.get("spec") or {}
    paras = spec.get("paragraphs") or []
    return "".join(f"<p>{esc(p)}</p>" for p in paras)


def render_diagram(block: dict, fig_no: int, doc: dict) -> str:
    t = chrome(doc)
    spec = block.get("spec") or {}
    caption = spec.get("caption") or ""
    svg = prepare_svg(spec.get("svg") or "", caption)
    return f"""
<figure class="ink-figure">
  <div class="ink-figure-svg">{svg}</div>
  <figcaption><span class="fig-label">{esc(t["fig"])} {fig_no}</span><span>{esc(caption)}</span></figcaption>
</figure>"""


def render_check(block: dict, doc: dict, *, scope: str = "") -> str:
    spec = block.get("spec") or {}
    bid = block.get("id", "check")
    name = f"{scope}{bid}"
    t = chrome(doc)
    fmt = spec.get("format") or "mcq"
    msg_correct = ui(doc, "lesson.check.correct", "✓ Correct.")
    msg_wrong = ui(doc, "lesson.check.wrong", "✗ Not yet - try again.")
    msg_pick = ui(doc, "lesson.check.pick_first", "Pick an option first.")

    if fmt == "numeric":
        answer = str(spec.get("answer", "")).strip()
        control = f"""
  <div class="check-numeric" style="display:grid;gap:0.3rem;max-width:16rem;margin:0.25rem 0 0.75rem">
    <label class="caption" for="ans-{esc(name)}" style="font-family:var(--font-sans);font-size:var(--fs-micro);letter-spacing:0.1em;text-transform:uppercase">{esc(t["your_answer"])}</label>
    <input id="ans-{esc(name)}" type="text" inputmode="decimal" autocomplete="off" data-check-input style="min-height:44px;border:1px solid var(--line-ui);background:var(--paper);padding:0.4rem 0.55rem;font-family:var(--font-mono);font-size:1rem">
  </div>"""
        options_html = ""
    else:
        options = spec.get("options") or []
        answer = str(spec.get("answer_index", 0))
        rows = []
        for i, option in enumerate(options):
            rows.append(
                f'<label class="check-option"><input type="radio" name="{esc(name)}" value="{i}">'
                f'<span class="opt-key" aria-hidden="true">{OPTION_KEYS[i] if i < len(OPTION_KEYS) else i + 1}</span>'
                f"<span>{esc(option)}</span></label>"
            )
        options_html = (
            f'<fieldset class="check-options"><legend class="sr-only">{esc(t["choose_one"])}</legend>'
            + "".join(rows)
            + "</fieldset>"
        )
        control = ""

    explanation = spec.get("explanation") or ""
    expected = spec.get("expected_understanding") or ""
    why_body = ""
    if explanation:
        why_body += f"<p>{esc(explanation)}</p>"
    if expected:
        why_body += f'<p><span class="why-tag">{esc(t["what_checks"])}</span> {esc(expected)}</p>'
    why = (
        f'<details class="check-why" data-check-details hidden><summary>{esc(ui(doc, "lesson.check.why", "Why?"))}</summary>'
        f'<div class="check-why-body">{why_body}</div></details>'
        if why_body else ""
    )
    return f"""
<figure class="check-card" data-check data-format="{esc(fmt)}" data-answer="{esc(answer)}"
  data-msg-correct="{esc(msg_correct)}" data-msg-wrong="{esc(msg_wrong)}" data-msg-pick="{esc(msg_pick)}">
  <div class="check-card-head"><span>{esc(t["check"])}</span><span>{esc(bid)}</span></div>
  <p class="check-q">{esc(spec.get("question", ""))}</p>
  {options_html}{control}
  <div class="check-actions">
    <button class="btn btn--small" type="button" data-check-submit>{esc(ui(doc, "lesson.check.submit", "Check"))}</button>
    <span class="caption">{esc(t["no_score"])}</span>
  </div>
  <p class="check-feedback" data-check-feedback role="status" hidden></p>
  {why}
</figure>"""


def render_worked(block: dict, doc: dict) -> str:
    spec = block.get("spec") or {}
    steps = []
    for i, step in enumerate(spec.get("steps") or [], start=1):
        steps.append(
            f"<li><div><h3>{esc(step.get('title', ''))}</h3><p>{esc(step.get('detail', ''))}</p></div></li>"
        )
    answer = spec.get("answer") or ""
    answer_html = (
        f'<p class="worked-answer"><span class="ans-label">{esc(ui(doc, "lesson.answer.label", "Answer"))}</span>{esc(answer)}</p>'
        if answer else ""
    )
    return f"""
<figure class="worked">
  <div class="worked-head"><span>{esc(ui(doc, "lesson.example.heading", "Worked example"))}</span><span>{esc(block.get("id", ""))}</span></div>
  <p class="worked-problem">{esc(spec.get("problem", ""))}</p>
  <ol class="worked-steps">{''.join(steps)}</ol>
  {answer_html}
</figure>"""


def render_reveal(block: dict, doc: dict) -> str:
    t = chrome(doc)
    spec = block.get("spec") or {}
    steps = []
    for step in spec.get("steps") or []:
        steps.append(
            f"<li><div><h3>{esc(step.get('title', ''))}</h3><p>{esc(step.get('detail', ''))}</p></div></li>"
        )
    return f"""
<details class="reveal">
  <summary><span class="reveal-title">{esc(spec.get("title", "Reveal"))}</span><span class="reveal-hint">{esc(t["unfold"])}</span></summary>
  <div class="reveal-body"><ol>{''.join(steps)}</ol></div>
</details>"""


def render_simulation(block: dict, lesson, locale: str) -> str:
    t = chrome(lesson.doc(locale))
    spec = block.get("spec") or {}
    bid = block.get("id", "sim")
    model = SIM_MODELS.get((lesson.topic, bid), "uniform")
    controls = []
    for control in spec.get("controls") or []:
        cid = control.get("id", "")
        input_id = f"{bid}-{cid}"
        controls.append(
            f'<div class="sim-control"><label for="{esc(input_id)}">{esc(control.get("label", cid))}</label>'
            f'<input id="{esc(input_id)}" type="range" data-control="{esc(cid)}" '
            f'min="{esc(control.get("min"))}" max="{esc(control.get("max"))}" step="{esc(control.get("step"))}" '
            f'value="{esc(control.get("initial"))}">'
            f'<output for="{esc(input_id)}">{esc(control.get("initial"))}</output></div>'
        )
    title = spec.get("title") or "Simulation"
    desc = spec.get("description") or ""
    goal = spec.get("learning_goal") or ""
    default = spec.get("default_behaviour") or ""
    if isinstance(default, dict):
        default = default.get("description") or ""
    return f"""
<figure class="sim" data-sim data-model="{esc(model)}">
  <figcaption class="sim-head">
    <span class="sim-title">{esc(title)}</span>
    <span class="sim-kind">{esc(t["simulation"])} · {esc(bid)}</span>
  </figcaption>
  <p class="sim-desc">{esc(desc)}</p>
  <div class="sim-stage">
    <svg class="sim-plot" viewBox="0 0 380 240" role="img" aria-labelledby="sim-t-{esc(bid)} sim-d-{esc(bid)}">
      <title id="sim-t-{esc(bid)}">{esc(title)}</title>
      <desc id="sim-d-{esc(bid)}">An interactive graph. Move the controls to see how the plotted values change.</desc>
      <g></g>
    </svg>
    <div class="sim-readout" data-readout aria-live="polite"></div>
  </div>
  <div class="sim-controls">{''.join(controls)}</div>
  <div class="sim-foot">
    <p class="sim-goal"><strong>{esc(t["learning_goal"])}</strong>{esc(goal)}</p>
    <p class="sim-default">{esc(default)}</p>
  </div>
</figure>"""


# --------------------------------------------------------------------------
# Lesson page
# --------------------------------------------------------------------------

def block_shell(block: dict, inner: str, kind: str, extra: str = "", margin: str = "") -> str:
    bid = block.get("id", "")
    return (
        f'<div class="block block--{kind}" id="{esc(bid)}" data-block="{esc(bid)}">'
        f"{inner}{extra}</div>"
    )


def render_block(block: dict, lesson, locale: str, doc: dict, *, fig_no: int, audio: dict, route: str) -> str:
    kind = block.get("type")
    if kind == "text":
        return block_shell(block, f'<div class="block-prose">{render_text(block)}</div>', kind)
    if kind == "diagram":
        return block_shell(block, render_diagram(block, fig_no, doc), kind)
    if kind == "check":
        return block_shell(block, render_check(block, doc, scope=locale + "-"), kind)
    if kind == "worked_example":
        return block_shell(block, render_worked(block, doc), kind)
    if kind == "reveal":
        return block_shell(block, render_reveal(block, doc), kind)
    if kind == "simulation":
        return block_shell(block, render_simulation(block, lesson, locale), kind)
    return block_shell(block, f'<p class="caption">Block type “{esc(kind)}”.</p>', "unknown")


def glossary_pairs(doc: dict) -> list[tuple[str, str]]:
    strings = doc.get("strings") or {}
    terms = {}
    for key, value in strings.items():
        match = re.match(r"b-00-meta\.glossary\.(\d+)\.(term|definition)$", key)
        if match:
            terms.setdefault(match.group(1), {})[match.group(2)] = value
    pairs = []
    for idx in sorted(terms, key=lambda k: int(k)):
        entry = terms[idx]
        if entry.get("term"):
            pairs.append((entry["term"], entry.get("definition", "")))
    return pairs


def margin_notes(lesson, locale: str, doc: dict, sections, narration: dict) -> str:
    notes = []
    for i, (sid, title, blocks) in enumerate(sections, start=1):
        counts = {}
        for b in blocks:
            counts[b.get("type")] = counts.get(b.get("type"), 0) + 1
        bits = []
        for key, label in (("text", "text"), ("check", "checks"), ("worked_example", "worked"),
                           ("simulation", "sim"), ("diagram", "diagram"), ("reveal", "fold")):
            if counts.get(key):
                bits.append(f"{counts[key]} {label}")
        notes.append(
            f'<p class="margin-note"><span class="margin-mark">§{i}</span>'
            f"<span>{esc(title)}</span>"
            f'<span class="margin-note-foot">{esc(" · ".join(bits))}</span></p>'
        )
    t = chrome(doc)
    audio_count = sum(1 for b in lesson.blocks(locale) if b.get("id") in narration)
    if locale == "en":
        audio_note = t["audio_note"].format(n=audio_count)
    else:
        audio_note = t["audio_en_only"]
    notes.append(f'<p class="margin-note"><span class="margin-mark">♪</span><span>{esc(audio_note)}</span></p>')
    return "".join(notes)


def voice_dock(lesson, locale: str, doc: dict, route: str, sample_check: dict) -> str:
    """The margin voice: real states, a clearly labelled scripted sample turn."""
    t = chrome(doc)
    spec = (sample_check or {}).get("spec") or {}
    question = spec.get("question") or ""
    explanation = spec.get("explanation") or ""
    answer_text = explanation[:260] + ("…" if len(explanation) > 260 else "")
    hint_id = f"voice-hint-{esc((sample_check or {}).get('id', 'x'))}"
    return f"""
<div class="voice-dock" data-voice-dock data-state="idle" data-labels="{esc(json.dumps(t["state"], ensure_ascii=False))}">
  <div class="voice-dock-head"><span>{esc(t["margin_voice"])}</span><span class="voice-state" data-voice-state aria-live="polite">{esc(t["state"]["idle"])}</span></div>
  <div class="voice-mic-row">
    <button class="voice-mic" type="button" data-voice-mic aria-pressed="false" aria-describedby="{hint_id}">
      <span class="sr-only">{esc(t["hold_speak"])}</span><span class="voice-ripple" aria-hidden="true"></span>
    </button>
    <p class="voice-hint" id="{hint_id}"><strong>{esc(t["press_hold"])}</strong>{esc(t["voice_hint"])}</p>
  </div>
  <div class="voice-annotation" data-voice-annotation hidden aria-live="polite">
    <p class="voice-turn"><span class="who">{esc(t["you_sample"])}</span>“{esc(question[:110])}{'…' if len(question) > 110 else ''}”</p>
    <p class="voice-turn voice-turn--zivon"><span class="who">{esc(t["zivon_sample"])}</span><span data-voice-answer>“{esc(answer_text)}”</span></p>
    <p class="voice-sample-note">{esc(t["sample_note"])}</p>
  </div>
  <div class="voice-dock-foot">
    <span class="tag tag--demo">{esc(t["demo"])}</span>
    <span>{esc(t["no_stt"])}</span>
    <button class="btn btn--small btn--ghost" type="button" data-voice-sample aria-expanded="false">{esc(t["show_sample"])}</button>
  </div>
</div>"""


def build_lesson_page(ctx, lesson, locale: str) -> Page:
    route = data.lesson_route(lesson, locale)
    doc = lesson.doc(locale)
    t = chrome(doc)
    narration = lesson.narration() if locale == "en" else {}
    sections = lesson.block_sections(locale)

    # language switcher
    options = []
    for loc in data.LOCALES:
        if loc in lesson.i18n:
            options.append((loc, data.LOCALE_LABELS[loc], url_for(data.lesson_route(lesson, loc), route)))

    # contents
    index_items = []
    block_total = 0
    for i, (sid, title, blocks) in enumerate(sections, start=1):
        ids = [b.get("id", "") for b in blocks if b.get("id")]
        span = f"{ids[0].replace('b-', '')}–{ids[-1].replace('b-', '')}" if ids else ""
        index_items.append(
            f'<li><a href="#{esc(sid)}"><span>{esc(title or f"Section {i}")}</span>'
            f'<span class="index-pages">{esc(span)}</span></a></li>'
        )
        block_total += len(blocks)

    fig_no = 0
    first_text = True
    body_sections = []
    for i, (sid, title, blocks) in enumerate(sections, start=1):
        rendered = []
        for b in blocks:
            if b.get("type") == "diagram":
                fig_no += 1
            audio_src = ""
            entry = narration.get(b.get("id", "")) or {}
            if (
                locale == "en"
                and entry.get("available")
                and entry.get("path")
                and data.audio_file(entry["path"]).exists()
            ):
                audio_src = url_for(entry["path"], route)
            html = render_block(b, lesson, locale, doc, fig_no=fig_no, audio={}, route=route)
            if first_text and b.get("type") == "text":
                html = html.replace('class="block block--text"', 'class="block block--text block--lede"', 1)
                first_text = False
            rendered.append(html)
            if audio_src:
                rendered.append(
                    f'<div class="block-audio-row">{audio_button(audio_src, t["listen"])}</div>'
                )
        body_sections.append(
            f'<section class="lesson-section" id="{esc(sid)}" aria-labelledby="h-{esc(sid)}">'
            f'<div class="section-head"><span class="section-num" aria-hidden="true">{i:02d}</span>'
            f'<h2 id="h-{esc(sid)}">{esc(title or f"Section {i}")}</h2></div>'
            f"{''.join(rendered)}</section>"
        )

    objectives = doc.get("lesson", {}).get("objectives") or []
    obj_html = ""
    if objectives:
        obj_html = (
            f'<div class="lesson-objectives"><h2>{esc(ui(doc, "lesson.objectives.heading", "After this lesson you can:"))}</h2>'
            f'<ol>{"".join(f"<li>{esc(o)}</li>" for o in objectives)}</ol></div>'
        )

    chapter = lesson.chapter
    meta_bits = [
        f"{t['class']} {lesson.klass}",
        chapter.get("book") or t["physics"],
        f"{len(sections)} {t['sections']}",
        f"{block_total} {t['blocks']}",
    ]
    meta_html = '<span class="dot">·</span>'.join(f"<span>{esc(m)}</span>" for m in meta_bits)

    # end matter
    glossary = glossary_pairs(doc)
    glossary_html = ""
    if glossary:
        glossary_html = (
            f'<section class="lesson-end" id="glossary"><h2 style="font-size:1.2rem">{esc(ui(doc, "lesson.glossary.heading", "Glossary"))}</h2>'
            f'<dl class="glossary">{"".join(f"<dt>{esc(t)}</dt><dd>{esc(d)}</dd>" for t, d in glossary)}</dl></section>'
        )
    sources = "".join(
        f'<li>{esc(s.get("title", s.get("id", "")))} <span class="mono">· {esc(s.get("license", ""))}</span></li>'
        for s in lesson.sources()
    )
    prev_lesson = ctx.lessons[lesson.order - 2] if lesson.order > 1 else None
    next_lesson = ctx.lessons[lesson.order] if lesson.order < len(ctx.lessons) else None
    pager = '<nav class="pager" aria-label="Previous and next chapter">'
    if prev_lesson:
        pager += (
            f'<a href="{url_for(data.lesson_route(prev_lesson, locale if locale in prev_lesson.i18n else "en"), route)}">'
            f'<span class="pager-dir">← {esc(t["previous"])} · {esc(t["class"])} {prev_lesson.klass}</span>'
            f'<span class="pager-title">{esc(prev_lesson.title(locale if locale in prev_lesson.i18n else "en"))}</span></a>'
        )
    else:
        pager += "<span></span>"
    if next_lesson:
        pager += (
            f'<a class="pager-next" href="{url_for(data.lesson_route(next_lesson, locale if locale in next_lesson.i18n else "en"), route)}">'
            f'<span class="pager-dir">{esc(t["next"])} · {esc(t["class"])} {next_lesson.klass} →</span>'
            f'<span class="pager-title">{esc(next_lesson.title(locale if locale in next_lesson.i18n else "en"))}</span></a>'
        )
    pager += "</nav>"

    sample_check = next((b for b in lesson.blocks(locale) if b.get("type") == "check"), None)
    doc_note = lesson.doc(locale).get("status", "")
    margin = (
        f'<p class="note note--ink">{esc(t["margin_notes"])}</p>'
        f"{margin_notes(lesson, locale, doc, sections, narration)}"
        f"{voice_dock(lesson, locale, doc, route, sample_check)}"
    )

    header = f"""
<header class="lesson-head">
  {eyebrow(f"{t['class']} {lesson.klass}", t["physics"], f"{t['chapter']} {chapter.get('number') or '–'}")}
  <h1>{esc(lesson.title(locale))}</h1>
  <div class="lesson-meta">{meta_html}</div>
  {translation_badge(lesson, locale)}
  {obj_html}
</header>"""

    index_aside = f"""
<aside class="lesson-index" aria-label="Lesson contents">
  <p class="folio-line"><span class="folio-num">{lesson.chapter_number or lesson.order:02d}</span><span class="folio-label">{esc(t["chapter"])}</span></p>
  <p class="lesson-index-head">{esc(t["contents"])}</p>
  <ol class="index-list">{''.join(index_items)}</ol>
  <div class="lesson-index-foot">
    {lang_switcher(Page(route=route, title="", body="", meta={"locale": locale}), options, ui(doc, "lesson.lang.label", "Language"))}
    <p><a href="#glossary">{esc(ui(doc, "lesson.glossary.heading", "Glossary"))}</a> · <a href="#sources">{esc(t["sources"])}</a></p>
    <p class="caption">NCERT-based · Field Notes</p>
  </div>
</aside>"""

    main = (
        header
        + f'<div class="lesson-lede">{"".join(body_sections)}</div>'
        + glossary_html
        + f'<section class="lesson-sources" id="sources"><h2 style="font-size:1.2rem;font-family:var(--font-serif)">{esc(t["sources"])}</h2>'
          f'<p>{esc(ui(doc, "lesson.sources.footer", "Generated by the Zivon content factory. Sources are listed in the course index."))}</p>'
          f"<ul>{sources}</ul>"
          f'<p class="caption" style="margin-top:0.4rem">Zivon is not affiliated with CBSE or NCERT.</p></section>'
        + pager
    )

    body = (
        f'<div class="shell"><div class="lesson-shell">'
        f"{index_aside}"
        f'<main id="main" class="lesson-main">{main}</main>'
        f'<aside class="lesson-margin" aria-label="Annotation margin">{margin}</aside>'
        "</div></div>"
    )

    return Page(
        route=route,
        title=f"{lesson.title(locale)} · Zivon Field Notes",
        description=f"Class {lesson.klass} Physics: {lesson.title(locale)}. Read, check, simulate.",
        body=body,
        lang=data.LOCALE_HTML_LANG[locale],
        kind="lesson",
        script="lesson",
        meta={"locale": locale, "lesson": lesson.key, "status": doc_note},
    )


def build(ctx) -> list[Page]:
    out = []
    for lesson in ctx.lessons:
        for locale in data.LOCALES:
            if locale in lesson.i18n:
                out.append(build_lesson_page(ctx, lesson, locale))
    return out
