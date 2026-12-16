"""Page shell and reusable, concept-owned Chrome for the Bench rebuild."""

from __future__ import annotations

import html
import json
import re
from typing import Any

from content_model import Topic, human_count, iso_date
from ui_strings import chrome_text

SITE_NAME = "Zivon"
FONT_LATIN = "/assets/fonts/ibm-plex-sans-latin.woff2"
FONT_DEVA = "/assets/fonts/noto-sans-devanagari.woff2"
FAVICON = "/assets/favicon.svg"


def e(value: Any) -> str:
    return html.escape(str(value), quote=True)


def jattr(value: Any) -> str:
    payload = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    return html.escape(payload, quote=True)


def title_case(value: str) -> str:
    return " ".join(word.capitalize() for word in value.split())


def count_label(n: int, singular: str, plural: str) -> str:
    return f"{human_count(n)} {singular if n == 1 else plural}"


# ---------------------------------------------------------------------------
# Head / page shell
# ---------------------------------------------------------------------------


def _csp(connect_allowed: bool) -> str:
    connect = "'self'" if connect_allowed else "'none'"
    return (
        "default-src 'self'; script-src 'self'; style-src 'self'; "
        "img-src 'self' data:; font-src 'self'; media-src 'self'; "
        f"connect-src {connect}; base-uri 'none'; form-action 'self'; object-src 'none'"
    )


def render_head(
    *,
    title: str,
    description: str,
    locale: str,
    connect_allowed: bool,
    noindex: bool = False,
    canonical: str | None = None,
    preload_font: str | None = None,
) -> str:
    font = preload_font or (FONT_DEVA if locale == "hi" else FONT_LATIN)
    robots = "noindex, nofollow" if noindex else "index, follow"
    parts = [
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
        f"<title>{e(title)}</title>",
        f'<meta name="description" content="{e(description)}">',
        f'<meta name="robots" content="{robots}">',
        '<meta name="color-scheme" content="dark">',
        '<meta name="theme-color" content="#0d1317">',
        f'<meta http-equiv="Content-Security-Policy" content="{e(_csp(connect_allowed))}">',
        f'<meta property="og:site_name" content="{SITE_NAME}">',
        f'<meta property="og:title" content="{e(title)}">',
        f'<meta property="og:description" content="{e(description)}">',
        '<meta property="og:type" content="website">',
        '<meta name="twitter:card" content="summary">',
        f'<link rel="icon" href="{FAVICON}" type="image/svg+xml">',
        f'<link rel="preload" href="{e(font)}" as="font" type="font/woff2" crossorigin>',
        '<link rel="stylesheet" href="/assets/site.css">',
    ]
    if canonical:
        parts.append(f'<link rel="canonical" href="{e(canonical)}">')
    return "<head>" + "\n".join(parts) + "</head>"


def brand_mark(locale: str = "en") -> str:
    return (
        '<span class="brand-mark" aria-hidden="true"><span></span></span>'
        f'<span class="brand-name">{SITE_NAME.upper()}</span>'
    )


def site_header(locale: str, active: str) -> str:
    t = lambda key: chrome_text(locale, key)
    links = [
        ("lessons", "/courses/", t("nav_lessons")),
        ("how", "/how-it-works/", t("nav_how")),
        ("about", "/about/", t("nav_about")),
    ]
    nav_items = []
    for key, href, label in links:
        current = ' aria-current="page"' if key == active else ""
        nav_items.append(
            f'<li><a class="nav-link" href="{href}"{current}>{e(label)}</a></li>'
        )
    nav_items.append(
        f'<li><a class="btn btn-primary btn-small nav-app" href="/app/">{e(t("nav_app"))}</a></li>'
    )
    return f"""
<header class="site-header" data-site-header>
  <div class="wrap header-inner">
    <a class="brand" href="/" aria-label="Zivon home">{brand_mark(locale)}</a>
    <button class="nav-toggle" type="button" data-nav-toggle aria-controls="site-nav" aria-expanded="false"
            data-label-open="{e(t("menu"))}" data-label-close="{e(t("close_menu"))}">
      <span class="nav-toggle-bars" aria-hidden="true"></span>
      <span class="nav-toggle-text" data-nav-toggle-label>{e(t("menu"))}</span>
    </button>
    <nav class="site-nav" id="site-nav" aria-label="Primary">
      <ul class="nav-list">{"".join(nav_items)}</ul>
    </nav>
  </div>
  <p class="offline-chip" data-offline-chip role="status" hidden>{e(t("offline_chip"))}</p>
</header>
"""


def site_footer(locale: str) -> str:
    t = lambda key: chrome_text(locale, key)
    return f"""
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <a class="brand" href="/" aria-label="Zivon home">{brand_mark(locale)}</a>
      <p>{e(t("footer_scope"))}</p>
    </div>
    <nav class="footer-col" aria-labelledby="footer-learn">
      <h2 class="footer-heading" id="footer-learn">{e(t("footer_learn"))}</h2>
      <ul>
        <li><a href="/courses/">{e(t("footer_lessons"))}</a></li>
        <li><a href="/how-it-works/">{e(t("footer_how"))}</a></li>
      </ul>
    </nav>
    <nav class="footer-col" aria-labelledby="footer-site">
      <h2 class="footer-heading" id="footer-site">{e(t("footer_site"))}</h2>
      <ul>
        <li><a href="/about/">{e(t("footer_about"))}</a></li>
        <li><a href="/accessibility/">{e(t("footer_accessibility"))}</a></li>
        <li><a href="/privacy/">{e(t("footer_privacy"))}</a></li>
      </ul>
    </nav>
    <nav class="footer-col" aria-labelledby="footer-app">
      <h2 class="footer-heading" id="footer-app">{e(t("footer_app"))}</h2>
      <ul>
        <li><a href="/app/">{e(t("footer_open_app"))}</a></li>
        <li><a href="/app/#/login">{e(t("footer_sign_in"))}</a></li>
      </ul>
    </nav>
  </div>
  <div class="wrap footer-meta">
    <p>{e(t("footer_source"))}</p>
    <p>{e(t("voice_consent_identity"))}</p>
  </div>
</footer>
"""


def page_shell(
    *,
    locale: str,
    page_key: str,
    title: str,
    description: str,
    body_html: str,
    active: str = "",
    connect_allowed: bool = False,
    scripts: list[str] | None = None,
    noindex: bool = False,
    canonical: str | None = None,
    voice_dock: bool = False,
    reading_progress: bool = False,
    body_class: str = "",
    extra_body: str = "",
) -> str:
    scripts = scripts or ["/assets/site.js"]
    script_tags = "\n".join(f'<script src="{src}" defer></script>' for src in scripts)
    voice_html = render_voice_dock(locale) if voice_dock else ""
    progress_html = (
        '<div class="reading-progress" data-reading-progress aria-hidden="true"></div>'
        if reading_progress
        else ""
    )
    return f"""<!doctype html>
<html lang="{e(locale)}" class="no-js" data-concept="bench">
{render_head(title=title, description=description, locale=locale, connect_allowed=connect_allowed, noindex=noindex, canonical=canonical)}
<body class="page-{e(page_key)} {e(body_class)}" data-page="{e(page_key)}" data-locale="{e(locale)}">
{progress_html}
<a class="skip-link" href="#main">{e(chrome_text(locale, "skip"))}</a>
{site_header(locale, active)}
<main id="main" tabindex="-1">
{body_html}
</main>
{site_footer(locale)}
{voice_html}
{extra_body}
{script_tags}
</body>
</html>
"""


# ---------------------------------------------------------------------------
# Content fragments
# ---------------------------------------------------------------------------


def speaker_icon() -> str:
    return (
        '<svg class="audio-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
        '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor"/>'
        '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" '
        'stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
    )


def mic_icon(class_name: str = "voice-icon") -> str:
    return (
        f'<svg class="{class_name}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
        '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" fill="none" '
        'stroke="currentColor" stroke-width="1.6"/>'
        '<path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7" fill="none" '
        'stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
    )


def block_shell_open(block_id: str, block_type: str, class_name: str = "") -> str:
    return (
        f'<div class="block block-{block_type} {class_name}" data-block-id="{e(block_id)}" '
        f'data-block-type="{e(block_type)}">'
    )


def audio_button(block_id: str, locale: str, *, is_global: bool = False) -> str:
    label = chrome_text(locale, "listen_lesson" if is_global else "listen_part")
    play = chrome_text(locale, "play")
    pause = chrome_text(locale, "pause")
    cls = "audio-button audio-button-global" if is_global else "audio-button"
    return (
        f'<button class="{cls}" type="button" data-audio-button data-audio-block="{e(block_id)}" '
        f'data-label-play="{e(play)}" data-label-pause="{e(pause)}" '
        f'aria-pressed="false" aria-label="{e(label)}">{speaker_icon()}'
        f'<span class="audio-button-text">{e(label)}</span></button>'
        if is_global
        else f'<button class="{cls}" type="button" data-audio-button data-audio-block="{e(block_id)}" '
        f'data-label-play="{e(play)}" data-label-pause="{e(pause)}" '
        f'aria-pressed="false" aria-label="{e(label)}">{speaker_icon()}</button>'
    )


def audio_element(block_id: str, src: str) -> str:
    return (
        f'<audio class="block-audio" data-audio-block="{e(block_id)}" '
        f'data-audio-src="/{e(src.lstrip("/"))}" preload="none" hidden></audio>'
    )


def render_svg(svg: str, caption: str) -> tuple[str, int]:
    """Validate the authored SVG contract and return (markup, viewBox width)."""

    if not svg or not svg.lstrip().startswith("<svg"):
        raise ValueError("diagram SVG must start with <svg")
    forbidden = [
        (r"<script\b", "script element"),
        (r"<style\b", "style element"),
        (r"<foreignObject\b", "foreignObject"),
        (r"<image\b", "image element"),
        (r"\son[a-zA-Z]+\s*=", "event handler"),
        (r"javascript:", "javascript URL"),
        (r"\shref\s*=\s*[\"']https?://", "external href"),
    ]
    for pattern, label in forbidden:
        if re.search(pattern, svg, re.IGNORECASE):
            raise ValueError(f"diagram SVG contains a forbidden {label}")
    if svg.count("http") != (1 if "xmlns=" in svg else 0):
        # The only permitted URL is the SVG namespace declaration.
        raise ValueError("diagram SVG contains an external URL")
    end = svg.find(">")
    if end < 0:
        raise ValueError("diagram SVG has no root close bracket")
    root = svg[:end]
    if "role=" not in root:
        root += ' role="img"'
    if "aria-label=" not in root:
        root += f' aria-label="{e(caption)}"'
    if "focusable=" not in root:
        root += ' focusable="false"'
    svg = root + svg[end:]
    match = re.search(
        r'viewBox\s*=\s*["\']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+[-\d.]+', svg
    )
    width = int(float(match.group(1))) if match else 600
    return svg, width


def figure_bucket(width: int) -> str:
    if width >= 720:
        return "fig-wide"
    if width >= 560:
        return "fig-medium"
    return "fig-compact"


def render_check(
    block: dict[str, Any],
    topic: Topic,
    locale: str,
    *,
    eyebrow: str = "",
    page_check_index: int | None = None,
    with_audio: bool = True,
) -> str:
    spec = block.get("spec") or {}
    block_id = str(block["id"])
    ui = topic.ui_for(locale)
    t = lambda key: chrome_text(locale, key)
    fmt = str(spec.get("format") or "mcq")
    feedback_id = f"check-feedback-{block_id}"
    msg_correct = ui.get("lesson.check.correct", "Correct.")
    msg_wrong = ui.get("lesson.check.wrong", "Not yet - try again.")
    msg_pick = ui.get("lesson.check.pick_first", "Pick an option first.")
    msg_number = t("enter_number")
    submit = ui.get("lesson.check.submit", "Check")
    why = ui.get("lesson.check.why", "Why?")
    answer_label = ui.get("lesson.check.your_answer", "Your answer:")
    explanation = str(spec.get("explanation") or "")
    if fmt == "numeric":
        answer_attr = f' data-answer="{e(spec.get("answer", ""))}"'
        field_html = f"""
        <label class="check-answer-label" for="check-answer-{e(block_id)}">{e(answer_label)}</label>
        <input class="check-number" id="check-answer-{e(block_id)}" name="check-{e(block_id)}" type="text"
               inputmode="decimal" autocomplete="off" spellcheck="false" data-check-number>
        """
    else:
        answer_attr = f' data-answer-index="{e(spec.get("answer_index", ""))}"'
        options = spec.get("options") or []
        option_html = []
        for index, option in enumerate(options):
            option_html.append(
                f'<label class="check-option" for="check-{e(block_id)}-opt-{index}">'
                f'<input type="radio" name="check-{e(block_id)}" id="check-{e(block_id)}-opt-{index}" '
                f'value="{index}">'
                f'<span class="check-option-key" aria-hidden="true">{chr(65 + index)}</span>'
                f'<span class="check-option-text">{e(option)}</span></label>'
            )
        field_html = '<div class="check-options">' + "".join(option_html) + "</div>"
    eyebrow_html = f'<p class="block-eyebrow">{e(eyebrow)} </p>' if eyebrow else ""
    has_audio = with_audio and bool(topic.audio_for(locale).get(block_id))
    return f"""<div class="block block-check" data-block-id="{e(block_id)}" data-block-type="check">
  <div class="block-top">{eyebrow_html}{audio_button(block_id, locale) if has_audio else ""}</div>
  {audio_element(block_id, topic.audio_for(locale)[block_id]["path"]) if has_audio else ""}
  <form class="check-form" data-check-form data-check-id="{e(block_id)}" data-check-format="{e(fmt)}"
        data-msg-correct="{e(msg_correct)}" data-msg-wrong="{e(msg_wrong)}"
        data-msg-pick="{e(msg_pick)}" data-msg-number="{e(msg_number)}"{answer_attr} novalidate>
    <fieldset class="check-fieldset">
      <legend class="check-question">{e(spec.get("question", ""))}</legend>
      {field_html}
    </fieldset>
    <div class="check-actions">
      <button class="btn btn-check" type="submit">{e(submit)}</button>
      <p class="check-feedback" id="{feedback_id}" data-check-feedback role="status" aria-live="polite"></p>
    </div>
    <details class="check-why" data-check-why hidden>
      <summary>{e(why)}</summary>
      <p>{e(explanation)}</p>
    </details>
    <noscript><p class="noscript-note">{e(t("check_requires_js"))}</p></noscript>
  </form>
</div>"""


def render_audio_section(*, global_button: bool, count: int, locale: str) -> str:
    if count <= 0:
        return ""
    if global_button:
        return (
            '<div class="lesson-audio-tools">'
            '<button class="btn btn-audio" type="button" data-audio-all aria-pressed="false">'
            f'<span class="audio-icon" aria-hidden="true"></span>'
            f"<span data-audio-all-label>{e(chrome_text(locale, 'listen_lesson'))}</span></button>"
            "</div>"
        )
    return ""


def render_report_form(topic: Topic, locale: str) -> str:
    t = lambda key: chrome_text(locale, key)
    cats = [
        ("wrong_physics", t("report_category_physics")),
        ("bad_translation", t("report_category_translation")),
        ("broken_sim", t("report_category_sim")),
        ("other", t("report_category_other")),
    ]
    options = "".join(
        f'<option value="{e(value)}">{e(label)}</option>' for value, label in cats
    )
    return f"""<details class="report-details">
  <summary>{e(t("report_title"))}</summary>
  <form class="report-form" data-report-form data-page-id="{e(topic.chapter_id)}"
        data-class-level="{topic.class_level}" data-report-url="/v1/reports"
        data-msg-sent="{e(t("report_sent"))}" data-msg-error="{e(t("report_error"))}"
        data-msg-offline="{e(t("report_offline"))}">
    <p>{e(t("report_intro"))}</p>
    <label for="report-category-{e(topic.chapter_id)}">{e(t("report_category"))}</label>
    <select id="report-category-{e(topic.chapter_id)}" name="category">{options}</select>
    <label for="report-text-{e(topic.chapter_id)}">{e(t("report_text"))}</label>
    <textarea id="report-text-{e(topic.chapter_id)}" name="text" rows="3" maxlength="500"></textarea>
    <button class="btn btn-ghost" type="submit">{e(t("report_send"))}</button>
    <p class="form-status" data-report-status role="status" aria-live="polite"></p>
  </form>
</details>"""


def render_sources(topic: Topic, locale: str) -> str:
    t = lambda key: chrome_text(locale, key)
    chapter = topic.manifest.get("chapter") or {}
    book = str(chapter.get("book") or "")
    pages = chapter.get("pages") or []
    page_text = ""
    if isinstance(pages, list) and len(pages) >= 2:
        page_text = f"pp. {pages[0]}–{pages[-1]}"
    elif isinstance(pages, list) and pages:
        page_text = f"p. {pages[0]}"
    source_rows = []
    for source in topic.sources:
        title = str(source.get("title") or source.get("id") or "Source")
        license_text = str(source.get("license") or "")
        row = f'<span lang="en">{e(title)}</span>'
        if license_text:
            row += f' · <span lang="en">{e(license_text)}</span>'
        source_rows.append(f"<li>{row}</li>")
    book_row = ""
    if book:
        book_title = f'<span lang="en">{e(book)}</span>'
        if page_text:
            book_title += f' · <span lang="en">{e(page_text)}</span>'
        book_row = f'<p class="source-book">{book_title}</p>'
    generated = iso_date(topic.generated_at)
    return f"""<section class="lesson-sources" aria-labelledby="sources-title">
  <div class="sources-grid">
    <div>
      <h2 class="section-heading" id="sources-title">{e(t("sources_label"))}</h2>
      {book_row}
      <ul class="source-list">{"".join(source_rows)}</ul>
    </div>
    <div class="source-meta">
      <p><span class="meta-key">{e(t("generated_label"))}</span> <time datetime="{e(topic.generated_at)}">{e(generated)}</time></p>
      <p><span class="meta-key">{e(t("translation_source") if locale == topic.default_locale else t("translation_reviewed"))}</span></p>
      {render_report_form(topic, locale)}
    </div>
  </div>
</section>"""


# ---------------------------------------------------------------------------
# Voice dock markup (behaviour lives in lesson.js)
# ---------------------------------------------------------------------------


def voice_strings(locale: str) -> dict[str, str]:
    keys = [
        "voice_panel_title",
        "voice_open",
        "voice_close",
        "voice_conversation",
        "voice_transcript_empty",
        "voice_press_hint",
        "voice_hold",
        "voice_release",
        "voice_type_toggle",
        "voice_input_label",
        "voice_input_placeholder",
        "voice_send",
        "voice_idle",
        "voice_connecting",
        "voice_listening",
        "voice_thinking",
        "voice_speaking",
        "voice_offline",
        "voice_error",
        "voice_connection_lost",
        "voice_permission",
        "voice_no_mic",
        "voice_voice_off",
        "voice_declined",
        "voice_user",
        "voice_tutor",
        "voice_send_error",
        "voice_typing",
        "voice_hold_aria",
        "voice_panel_requires_js",
        "voice_consent_title",
        "voice_consent_body_1",
        "voice_consent_body_2",
        "voice_consent_identity",
        "voice_consent_guardian",
        "voice_consent_continue",
        "voice_consent_decline",
        "voice_consent_error",
        "voice_consent_updated",
        "voice_close",
        "voice_typed_only",
        "voice_speaking_text",
        "voice_consent_confirm",
        "voice_stt_unavailable",
        "voice_waiting_consent",
    ]
    return {key: chrome_text(locale, key) for key in keys}


def render_voice_dock(locale: str) -> str:
    t = lambda key: chrome_text(locale, key)
    strings = json.dumps(
        voice_strings(locale), ensure_ascii=False, separators=(",", ":")
    )
    return f"""
<div class="voice-root" data-voice-root data-voice-strings="{e(strings)}"
     data-lesson-locale="{e(locale)}">
  <button class="voice-launcher" type="button" data-voice-open aria-controls="voice-panel"
          aria-expanded="false" aria-label="{e(t("voice_open"))}">
    {mic_icon("voice-launcher-icon")}
    <span class="voice-launcher-label">{e(t("voice_open"))}</span>
  </button>
  <section class="voice-panel" id="voice-panel" data-voice-panel aria-labelledby="voice-panel-title" hidden tabindex="-1">
    <header class="voice-panel-head">
      <div>
        <p class="voice-kicker">ZIVON · AI TUTOR</p>
        <h2 id="voice-panel-title">{e(t("voice_panel_title"))}</h2>
      </div>
      <button class="icon-button" type="button" data-voice-close aria-label="{e(t("voice_close"))}">
        <span class="icon-close" aria-hidden="true"></span>
      </button>
    </header>
    <p class="voice-status" data-voice-status role="status" aria-live="polite">{e(t("voice_idle"))}</p>
    <div class="voice-transcript" data-voice-transcript role="log" aria-live="polite" aria-relevant="additions" aria-label="{e(t("voice_conversation"))}">
      <p class="voice-empty" data-voice-empty>{e(t("voice_transcript_empty"))}</p>
    </div>
    <div class="voice-controls">
      <button class="voice-hold" type="button" data-voice-hold aria-label="{e(t("voice_hold_aria"))}">
        {mic_icon("voice-mic")}
        <span data-voice-hold-label>{e(t("voice_hold"))}</span>
      </button>
      <p class="voice-hint">{e(t("voice_press_hint"))}</p>
      <details class="voice-typed">
        <summary>{e(t("voice_type_toggle"))}</summary>
        <label class="sr-only" for="voice-input">{e(t("voice_input_label"))}</label>
        <textarea id="voice-input" data-voice-input rows="2" maxlength="1000" placeholder="{e(t("voice_input_placeholder"))}"></textarea>
        <button class="btn btn-check" type="button" data-voice-send>{e(t("voice_send"))}</button>
        <p class="form-status" data-voice-typed-status role="status" aria-live="polite"></p>
      </details>
    </div>
    <p class="voice-disclosure">{e(t("voice_consent_identity"))}</p>
    <noscript><p class="noscript-note">{e(t("voice_panel_requires_js"))}</p></noscript>
  </section>
  <dialog class="voice-consent" id="voice-consent" data-voice-consent aria-labelledby="voice-consent-title">
    <div class="voice-consent-body">
      <p class="voice-kicker">ZIVON · AI TUTOR</p>
      <h2 id="voice-consent-title">{e(t("voice_consent_title"))}</h2>
      <p>{e(t("voice_consent_body_1"))}</p>
      <p>{e(t("voice_consent_body_2"))}</p>
      <label class="consent-check">
        <input type="checkbox" data-voice-consent-check>
        <span>{e(t("voice_consent_guardian"))}</span>
      </label>
      <p class="form-status" data-voice-consent-status role="status" aria-live="polite"></p>
      <div class="consent-actions">
        <button class="btn btn-primary" type="button" data-voice-consent-continue>{e(t("voice_consent_continue"))}</button>
        <button class="btn btn-ghost" type="button" data-voice-consent-decline>{e(t("voice_consent_decline"))}</button>
      </div>
    </div>
  </dialog>
</div>
"""


def voice_lesson_context(topic: Topic, locale: str) -> str:
    """Attributes consumed by the voice JS to build an honest context snapshot."""

    return (
        f'data-chapter-id="{e(topic.chapter_id)}" data-course-id="{e(topic.course_id)}" '
        f'data-class-level="{topic.class_level}" data-lesson-title="{e(topic.title_for(locale))}" '
        f'data-locale="{e(locale)}"'
    )
