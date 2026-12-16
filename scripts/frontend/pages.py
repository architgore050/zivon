"""Public page compositions for the Bench concept (dark lab-instrument system)."""

from __future__ import annotations

from typing import Any

from content_model import (
    LOCALE_LABELS,
    SiteData,
    Topic,
    grouped_by_class,
    human_count,
)
from shell import (
    audio_button,
    audio_element,
    e,
    figure_bucket,
    jattr,
    page_shell,
    render_check,
    render_sources,
    render_svg,
    speaker_icon,
    voice_lesson_context,
)
from ui_strings import chrome_text

# ---------------------------------------------------------------------------
# shared data helpers
# ---------------------------------------------------------------------------


def _stats_parts(site: SiteData) -> str:
    stats = site.stats
    lang_names = " · ".join(LOCALE_LABELS[loc] for loc in stats["languages"])
    return (
        f'<div class="hero-facts">'
        f'<div class="fact"><b>{human_count(stats["lessons"])}</b><span>lessons</span></div>'
        f'<div class="fact"><b>{len(stats["languages"])}</b><span>languages</span></div>'
        f'<div class="fact"><b>{human_count(stats["checks"])}</b><span>checks</span></div>'
        f"</div>"
        f'<p class="fact-note">{lang_names} · Classes '
        f"{stats['class_min']}–{stats['class_max']}</p>"
    )


def _diagram_block(
    topic: Topic, locale: str, *, prefer: str = ""
) -> dict[str, Any] | None:
    diagrams = [
        block
        for block in topic.blocks_for(locale)
        if block.get("type") == "diagram" and (block.get("spec") or {}).get("svg")
    ]
    if prefer:
        for block in diagrams:
            caption = str((block.get("spec") or {}).get("caption") or "")
            if prefer.lower() in caption.lower():
                return block
    return diagrams[0] if diagrams else None


def _short_check(
    topic: Topic, locale: str, preferred_id: str = ""
) -> dict[str, Any] | None:
    checks = [
        block
        for block in topic.blocks_for(locale)
        if block.get("type") == "check"
        and (block.get("spec") or {}).get("format") == "mcq"
    ]
    if preferred_id:
        for block in checks:
            if block["id"] == preferred_id:
                return block
    if not checks:
        return None
    return min(
        checks,
        key=lambda block: (
            len(str((block.get("spec") or {}).get("question", "")))
            + sum(len(str(o)) for o in ((block.get("spec") or {}).get("options") or []))
        ),
    )


def _chapter_link(
    topic: Topic,
    locale: str = "en",
    *,
    cls: str = "text-link",
    label: str | None = None,
) -> str:
    href = "/" + topic.locale_href(locale).lstrip("/")
    text = label or topic.title_for(locale)
    return f'<a class="{cls}" href="{e(href)}">{e(text)}</a>'


def _word_count(topic: Topic) -> str:
    return f"{human_count(topic.counts.get('lesson_blocks', 0))} blocks"


def _section_titles(topic: Topic, locale: str) -> list[str]:
    titles = []
    for section in (topic.i18n.get(locale, {}).get("lesson") or {}).get(
        "sections"
    ) or []:
        title = str(section.get("title") or "").strip()
        if title:
            titles.append(title)
    return titles


# ---------------------------------------------------------------------------
# Home
# ---------------------------------------------------------------------------


def home_page(site: SiteData, *, canonical: str | None = None) -> str:
    featured = site.featured
    en = featured.i18n["en"]
    ui = featured.ui_for("en")
    stats = site.stats
    featured_href = "/" + featured.locale_href("en").lstrip("/")
    diagram = _diagram_block(featured, "en", prefer="Refraction")
    if diagram is None:
        raise ValueError("the featured lesson has no diagram to show on the home page")
    svg, width = render_svg(
        str((diagram.get("spec") or {}).get("svg") or ""),
        str((diagram.get("spec") or {}).get("caption") or ""),
    )
    check = _short_check(featured, "en", preferred_id="b-32")
    section_titles = _section_titles(featured, "en")
    preview_titles = section_titles[:6]
    more_sections = max(0, len(section_titles) - len(preview_titles))
    objectives = list((en.get("lesson") or {}).get("objectives") or [])
    counts = featured.counts
    languages = [
        (locale, LOCALE_LABELS[locale], featured.title_for(locale))
        for locale in featured.locales
    ]
    class_links = []
    for class_level, topics in grouped_by_class(site.topics):
        class_links.append(
            f'<a class="class-tile" href="/courses/#class-{class_level}">'
            f'<span class="class-tile-num">{class_level}</span>'
            f'<span class="class-tile-label">Class {class_level}</span>'
            f'<span class="class-tile-count">{len(topics)} chapter{"s" if len(topics) != 1 else ""}</span>'
            f'<span class="class-tile-arrow" aria-hidden="true">↗</span></a>'
        )
    check_html = ""
    if check:
        check_html = render_check(
            check,
            featured,
            "en",
            eyebrow=(
                "A check from the Light chapter"
                if featured.chapter_id == "class-10-light-reflection-and-refraction"
                else "A check from the chapter"
            ),
            with_audio=False,
        )
    else:
        check_html = '<p class="empty-copy">This chapter has no multiple-choice check to preview.</p>'
    body = f"""
<section class="hero" aria-labelledby="hero-title">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="eyebrow">PHYSICS · CLASSES {stats["class_min"]}–{
        stats["class_max"]
    } · THE EDITIONS</p>
      <h1 id="hero-title">Every chapter, a cover story.</h1>
      <p class="hero-lead">Zivon is a voice-first AI tutor for Physics. Read each chapter like a well-made
        magazine — real diagrams, checks that show their reasoning, and a tutor you can ask from the
        page — in English, हिंदी or Hinglish.</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-large" href="{
        e(featured_href)
    }">Read the Light edition</a>
        <a class="btn btn-ghost btn-large" href="/courses/">See all {
        stats["lessons"]
    } editions</a>
      </div>
      {_stats_parts(site)}
    </div>
    <aside class="hero-plate" aria-label="Featured lesson figure">
      <div class="plate-bar">
        <span class="micro-label">COVER FIGURE</span>
        <span class="micro-label">CLASS 10 · PHYSICS</span>
      </div>
      <figure class="plate-figure">
        <div class="plate-scroll {
        figure_bucket(width)
    }" tabindex="0" role="group" aria-label="Scrollable figure">
          <div class="plate-canvas">{svg}</div>
        </div>
        <figcaption>{e((diagram.get("spec") or {}).get("caption", ""))}</figcaption>
      </figure>
      <div class="plate-foot">
        <span class="micro-label">Light – Reflection and Refraction</span>
        <a class="plate-link" href="{
        e(featured_href)
    }">Read this edition <span aria-hidden="true">→</span></a>
      </div>
    </aside>
  </div>
</section>

<section class="band band-read" id="read" aria-labelledby="read-title">
  <div class="wrap split-layout">
    <div class="section-intro">
      <p class="section-index" aria-hidden="true">01 / READ</p>
      <h2 id="read-title">The chapter,<br>in full.</h2>
      <p class="lead">Each edition is a complete study sequence. Objectives set the destination; the reading,
        checks, worked examples and simulations carry you there.</p>
      <p class="muted">Worked examples keep their steps under a disclosure. Simulations put the controls in
        your hands. The page stays legible with no voice, audio or account.</p>
      <div class="stat-row">
        <div><b>{
        human_count(counts.get("lesson_blocks", 0))
    }</b><span>blocks</span></div>
        <div><b>{human_count(counts.get("checks", 0))}</b><span>checks</span></div>
        <div><b>{
        human_count(counts.get("worked_examples", 0))
    }</b><span>worked examples</span></div>
        <div><b>{human_count(counts.get("diagrams", 0))}</b><span>diagrams</span></div>
      </div>
    </div>
    <div class="lesson-preview" aria-label="Lesson preview from the Light chapter">
      <div class="preview-top">
        <span class="micro-label">FROM THE CATALOGUE</span>
        <span class="micro-label">CLASS 10 · PHYSICS</span>
      </div>
      <p class="preview-kicker">Light – Reflection and Refraction</p>
      <h3>{e(featured.title_for("en"))}</h3>
      <div class="preview-block">
        <p class="micro-label">{
        e(ui.get("lesson.objectives.heading", "After this lesson you can:"))
    }</p>
        <ul class="tick-list">{
        "".join(f"<li>{e(item)}</li>" for item in objectives[:3])
    }</ul>
      </div>
      <div class="preview-block">
        <p class="micro-label">CONTENTS</p>
        <ol class="preview-contents">{
        "".join(
            f"<li><span>{i + 1:02d}</span>{e(title)}</li>"
            for i, title in enumerate(preview_titles)
        )
    }</ol>
        {
        f'<p class="preview-more">+ {more_sections} more section{"s" if more_sections != 1 else ""} in the full lesson</p>'
        if more_sections
        else ""
    }
      </div>
      <a class="btn btn-check" href="{e(featured_href)}">Open the edition</a>
    </div>
  </div>
</section>

<section class="band band-check" id="check" aria-labelledby="check-title">
  <div class="wrap split-layout split-reverse">
    <div class="section-intro">
      <p class="section-index" aria-hidden="true">02 / CHECK</p>
      <h2 id="check-title">Checks that show<br>their work.</h2>
      <p class="lead">A check isn't a score. Pick an answer, find out what happened, then open the explanation in your own time.
        Retry as often as you like. Nothing is locked and nothing is ranked.</p>
      <p class="muted">This is a real check from the Light chapter, not a sample. Try it here, then open the edition for the rest.</p>
      <a class="text-link" href="{
        e(featured_href)
    }">Open the full edition <span aria-hidden="true">→</span></a>
    </div>
    <div class="check-demo">
      <div class="preview-top"><span class="micro-label">FROM THE LESSON</span><span class="micro-label">CHECK B-32</span></div>
      {check_html}
    </div>
  </div>
</section>

<section class="band band-ask" id="ask" aria-labelledby="ask-title">
  <div class="wrap ask-layout">
    <div class="ask-copy">
      <p class="section-index" aria-hidden="true">03 / ASK</p>
      <h2 id="ask-title">Ask the page.</h2>
      <p class="lead">Hold the mic and ask in your own words. Zivon answers step by step, with the part of the page
        you're reading in view. If voice isn't available, type instead.</p>
      <a class="text-link" href="{
        e(featured_href)
    }">Open an edition to try it <span aria-hidden="true">→</span></a>
    </div>
    <ol class="ask-steps">
      <li><span class="step-num">01</span><div><h3>Stay on the page.</h3><p>The tutor receives the section and block you're on, so the answer starts from where you are.</p></div></li>
      <li><span class="step-num">02</span><div><h3>Hear it or read it.</h3><p>The reply comes back as text, and as speech when the voice service is available.</p></div></li>
      <li><span class="step-num">03</span><div><h3>Return to the working.</h3><p>Ask what you missed, try the check again, or keep reading. The lesson stays open.</p></div></li>
    </ol>
  </div>
</section>

<section class="band band-language" id="languages" aria-labelledby="languages-title">
  <div class="wrap split-layout">
    <div class="section-intro">
      <p class="section-index" aria-hidden="true">04 / LANGUAGES</p>
      <h2 id="languages-title">Three languages.<br>One edition.</h2>
      <p class="lead">Every published chapter has a checked translation in all three. Switch languages without losing
        the edition. The chapter's source, checks, diagrams and worked examples come with it.</p>
      <div class="stat-inline"><b>{stats["lessons"]} chapters</b><span>·</span><b>{
        stats["lesson_pages"]
    } localized lesson pages</b></div>
    </div>
    <ul class="language-editions">
      {
        "".join(
            f'<li><a href="/{e(featured.locale_href(loc).lstrip("/"))}" lang="{e(loc)}" hreflang="{e(loc)}">'
            f'<span class="edition-lang">{e(label)}</span>'
            f'<span class="edition-title">{e(title)}</span>'
            f'<span class="edition-arrow" aria-hidden="true">↗</span></a></li>'
            for loc, label, title in languages
        )
    }
    </ul>
  </div>
</section>

<section class="band band-cta" id="catalogue" aria-labelledby="cta-title">
  <div class="wrap">
    <div class="cta-head">
      <div>
        <p class="section-index" aria-hidden="true">05 / START</p>
        <h2 id="cta-title">Pick a class.<br>Open a cover.</h2>
      </div>
      <div>
        <p class="lead">The current catalogue covers Classes {stats["class_min"]}–{
        stats["class_max"]
    }.
          Each edition is a full reading surface, not a preview.</p>
        <a class="btn btn-ghost" href="/courses/">Browse the editions</a>
      </div>
    </div>
    <div class="class-tiles">{"".join(class_links)}</div>
  </div>
</section>
"""
    return page_shell(
        locale="en",
        page_key="home",
        title="Zivon — Physics, in editions",
        description=(
            "Zivon is a voice-first AI tutor for Physics. Read Class 9–11 chapters as colour-coded editions "
            "with checks, worked examples, diagrams and read-aloud audio in English, Hindi and Hinglish."
        ),
        body_html=body,
        active="",
        connect_allowed=False,
        scripts=["/assets/site.js"],
        canonical=canonical,
    )


# ---------------------------------------------------------------------------
# Catalogue
# ---------------------------------------------------------------------------


def catalogue_page(site: SiteData, *, canonical: str | None = None) -> str:
    stats = site.stats
    groups = grouped_by_class(site.topics)
    class_nav = "".join(
        f'<a class="jump-link" href="#class-{class_level}">Class {class_level}'
        f"<span>{len(topics)}</span></a>"
        for class_level, topics in groups
    )
    sections = []
    for class_level, topics in groups:
        rows = []
        for index, topic in enumerate(topics, start=1):
            chapter_number = topic.chapter_number
            chapter_text = (
                f"Chapter {chapter_number}"
                if chapter_number != ""
                else f"Lesson {index:02d}"
            )
            language_links = []
            for locale in topic.locales:
                href = "/" + topic.locale_href(locale).lstrip("/")
                language_links.append(
                    f'<a href="{e(href)}" lang="{e(locale)}" hreflang="{e(locale)}" '
                    f'title="{e(topic.title_for(locale))}">{e(LOCALE_LABELS[locale])}</a>'
                )
            available_audio = [
                locale for locale in topic.locales if topic.audio_for(locale)
            ]
            audio_marker = (
                f'<span class="row-audio">Audio: {", ".join(LOCALE_LABELS[locale] for locale in available_audio)}</span>'
                if available_audio
                else '<span class="row-audio row-audio-none">No narration yet</span>'
            )
            rows.append(
                f"""<article class="catalogue-row" data-lesson-id="{e(topic.chapter_id)}">
  <div class="row-index"><span class="row-number">{human_count(topic.counts.get("lesson_blocks", 0))}</span><span class="row-unit">blocks</span></div>
  <div class="row-main">
    <p class="row-kicker">{e(chapter_text)} · Class {class_level} · Physics</p>
    <h3><a href="/{e(topic.locale_href("en").lstrip("/"))}">{e(topic.title_for("en"))}</a></h3>
    <p class="row-desc">{_word_count(topic)} · {human_count(topic.counts.get("checks", 0))} checks · {human_count(topic.counts.get("worked_examples", 0))} worked examples · {human_count(topic.counts.get("diagrams", 0))} diagrams</p>
    <p class="row-langs"><span class="micro-label">Languages</span>{" ".join(language_links)}</p>
  </div>
  <div class="row-side">
    {audio_marker}
    <a class="row-open" href="/{e(topic.locale_href("en").lstrip("/"))}">Open lesson <span aria-hidden="true">→</span></a>
  </div>
</article>"""
            )
        sections.append(
            f"""<section class="class-group" id="class-{class_level}" aria-labelledby="class-{class_level}-title">
  <div class="class-head"><h2 id="class-{class_level}-title">Class {class_level}</h2><p>{len(topics)} chapter{"s" if len(topics) != 1 else ""}</p></div>
  <div class="catalogue-list">{"".join(rows)}</div>
</section>"""
        )
    body = f"""
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow">PHYSICS · CLASSES {stats["class_min"]}–{stats["class_max"]} · {human_count(stats["lessons"])} CHAPTERS</p>
    <h1>Editions</h1>
    <p class="page-lead">Choose a chapter and read it end to end. Each edition has its own checks, worked examples,
      diagrams and — where published — read-aloud audio. Every chapter is available in English, हिंदी and Hinglish.</p>
    <div class="page-facts">
      <div><b>{human_count(stats["lessons"])}</b><span>chapters</span></div>
      <div><b>{len(stats["languages"])}</b><span>languages</span></div>
      <div><b>{human_count(stats["checks"])}</b><span>checks</span></div>
      <div><b>{human_count(stats["worked_examples"])}</b><span>worked examples</span></div>
    </div>
    <p class="catalogue-note">This catalogue currently publishes lessons. Practice sets, test series and exam packs
      appear in the app only when the backend has published them.</p>
  </div>
</section>
<div class="wrap">
  <nav class="class-jump" aria-label="Jump to a class">{class_nav}</nav>
  {"".join(sections)}
  <div class="catalogue-end">
    <p>Sources and licences are recorded on every lesson page.</p>
    <a class="btn btn-ghost" href="/">Back to the home page</a>
  </div>
</div>
"""
    return page_shell(
        locale="en",
        page_key="catalogue",
        title="Editions — Zivon Physics",
        description=(
            "Browse Zivon's published Physics chapters for Classes 9–11 as colour-coded editions. Read in "
            "English, Hindi and Hinglish with checks, worked examples and diagrams."
        ),
        body_html=body,
        active="lessons",
        connect_allowed=False,
        scripts=["/assets/site.js"],
        canonical=canonical,
    )


# ---------------------------------------------------------------------------
# Static pages
# ---------------------------------------------------------------------------


def _static_page(
    *,
    page_key: str,
    title: str,
    description: str,
    heading: str,
    kicker: str,
    lead: str,
    sections_html: str,
    active: str = "",
    canonical: str | None = None,
    connect_allowed: bool = False,
    extra_scripts: list[str] | None = None,
) -> str:
    body = f"""
<section class="page-head page-head-compact">
  <div class="wrap narrow">
    <p class="eyebrow">{e(kicker)}</p>
    <h1>{e(heading)}</h1>
    <p class="page-lead">{e(lead)}</p>
  </div>
</section>
<div class="wrap narrow prose-page">{sections_html}</div>
"""
    return page_shell(
        locale="en",
        page_key=page_key,
        title=title,
        description=description,
        body_html=body,
        active=active,
        connect_allowed=connect_allowed,
        scripts=["/assets/site.js"] + (extra_scripts or []),
        canonical=canonical,
    )


def how_it_works_page(site: SiteData, *, canonical: str | None = None) -> str:
    stats = site.stats
    sections = f"""
<section class="prose-section">
  <h2>Read</h2>
  <p>Every lesson opens with what you'll be able to do, then teaches the chapter in order. The text is the
    lesson: checks, worked examples, diagrams and simulations sit next to the idea they test. Reading, checks
    and diagrams work without an account, without voice, and without the app.</p>
</section>
<section class="prose-section">
  <h2>Check</h2>
  <p>Multiple-choice and numeric checks ask you to commit to an answer first. The page then tells you whether
    it was right, and makes a “Why?” explanation available. You can retry as often as you like; there is no score, no
    streak and no ranking.</p>
  <p>There are {human_count(stats["checks"])} checks in the current catalogue. Checks are learning tools, not
    exams; the answer key lives in the page for self-testing.</p>
</section>
<section class="prose-section">
  <h2>Ask</h2>
  <p>On a lesson page, <strong>Ask a doubt</strong> opens the voice panel. Hold the mic to speak, or type if
    you prefer. Zivon receives the section and block you are reading so the answer can start from where
    you are. The reply is shown as text, and played as speech when the voice service is available.</p>
  <p>Voice is an optional layer. If the voice service is unavailable, the lesson still reads, checks and
    simulates normally. If the microphone is blocked, the typed path stays open.</p>
</section>
<section class="prose-section">
  <h2>Languages</h2>
  <p>Every published chapter is available in English, हिंदी and Hinglish. The language tabs keep you in the
    same chapter, and the source language is always named. The lesson chrome and the site navigation follow
    the selected language; source titles remain in their original language.</p>
</section>
<section class="prose-section">
  <h2>Audio</h2>
  <p>Some chapters have pre-generated read-aloud audio for their parts. Where it exists, each part has a
    Listen button and the lesson header can play the whole lesson in sequence. Audio loads only when you
    press play. A chapter without audio says so; it never pretends to have it.</p>
</section>
<section class="prose-section">
  <h2>Built for a phone</h2>
  <p>This frontend ships static HTML pages, one CSS file, a small amount of vanilla JavaScript and locally
    hosted, subsetted fonts. It has no framework runtime, no third-party font request, no analytics script
    and no tracking pixel. Reading, checks and simulations are client-side; the account and voice services
    are reached only when you use them.</p>
</section>
"""
    return _static_page(
        page_key="how",
        title="How it works — Zivon Physics",
        description=(
            "How Zivon lessons work: read the chapter, commit to checks and see why, ask a doubt by voice or "
            "typing, and switch between English, Hindi and Hinglish."
        ),
        heading="How Zivon works",
        kicker="THE METHOD",
        lead="A lesson is a complete study session. The tutor is there when you need a doubt answered.",
        sections_html=sections,
        active="how",
        canonical=canonical,
    )


def about_page(site: SiteData, *, canonical: str | None = None) -> str:
    sections = """
<section class="prose-section">
  <h2>What Zivon is</h2>
  <p>Zivon is a voice-first AI tutor for Physics. The subject scope is Classes 9–12; the published catalogue
    currently covers Classes 9–11. Readings are organised as chapters, not as a feed or a video library.</p>
</section>
<section class="prose-section">
  <h2>Where the lessons come from</h2>
  <p>Lessons are built from NCERT and public-domain sources. Each lesson footer names its source, licence and
    the chapter pages used, and the manifest records the same provenance. Zivon is not affiliated with NCERT
    or CBSE.</p>
  <p>The content factory is separate from this frontend. This site reads the published lesson bundles; it
    does not generate or edit the physics content.</p>
</section>
<section class="prose-section">
  <h2>How the tutor is honest</h2>
  <p>Zivon is an AI tutor. It can make mistakes, so the page says so and asks you to check important answers.
    The voice panel shows the consent notice before the first microphone use, and the transcript is kept
    separately from the raw audio as described in <a href="/privacy/">Privacy</a>.</p>
</section>
<section class="prose-section">
  <h2>Access and privacy</h2>
  <p>Lessons are readable without an account. The account layer is optional and exists for progress,
    practice, speaking attempts, tests, personalized sessions and saved settings. We do not add advertising,
    third-party analytics or social sign-in trackers. See <a href="/privacy/">Privacy</a> and
    <a href="/accessibility/">Accessibility</a>.</p>
</section>
"""
    return _static_page(
        page_key="about",
        title="About — Zivon Physics",
        description=(
            "About Zivon: a voice-first AI Physics tutor for Classes 9–12, built from NCERT and "
            "public-domain sources, with current lessons for Classes 9–11."
        ),
        heading="About Zivon",
        kicker="PHYSICS · CLASSES 9–12",
        lead="A voice-first AI tutor for Physics, built around a complete chapter rather than a feed.",
        sections_html=sections,
        active="about",
        canonical=canonical,
    )


def accessibility_page(site: SiteData, *, canonical: str | None = None) -> str:
    sections = """
<section class="prose-section">
  <h2>Our target</h2>
  <p>This frontend is designed to meet WCAG 2.2 AA. The concept build records its automated contrast,
    heading, label, reflow and keyboard checks with the concept, and the design notes state the limits.
    A formal conformance audit is still a release task.</p>
</section>
<section class="prose-section">
  <h2>What the interface provides</h2>
  <ul class="prose-list">
    <li>A skip link before the header and one clear heading ladder on every page.</li>
    <li>Visible keyboard focus rings on every link, button, input, select and summary.</li>
    <li>Semantic fieldsets and legends for multiple-choice checks; labels for numeric inputs.</li>
    <li>Feedback is announced with a live region and uses text and shape, not colour alone.</li>
    <li>Native details/summary for worked-example steps, method reveals and the report form.</li>
    <li>Diagram SVGs carry a textual label and a visible caption; wide figures scroll inside their own
      container instead of forcing the page sideways.</li>
    <li>Canvas simulations place the controls and computed readouts in the DOM and repeat the default
      behaviour as text. Animation respects <code>prefers-reduced-motion</code>.</li>
    <li>Read-aloud audio is opt-in, with a per-part button and a lesson playlist; nothing is prefetched.</li>
    <li>Voice controls show their state as text, and the typed fallback stays available.</li>
    <li>Reflow is checked at 320 CSS pixels; touch targets are at least 44 CSS pixels where practical.</li>
  </ul>
</section>
<section class="prose-section">
  <h2>Known limits in this build</h2>
  <ul class="prose-list">
    <li>Some wide ray diagrams scroll horizontally in their figure frame at narrow widths. They can be
      scrolled with touch or keyboard arrows and never widen the page.</li>
    <li>The voice tutor needs a microphone, browser media permission, a network connection and a running
      voice service. Without them, the typed path remains the fallback.</li>
    <li>Account screens need JavaScript and the account API. Lessons remain usable without either.</li>
    <li>The voice panel can be used by keyboard, but the hold-to-speak gesture is intentionally a press
      interaction; a typed message is always one disclosure away.</li>
  </ul>
</section>
<section class="prose-section">
  <h2>Tell us about a barrier</h2>
  <p>Use the <strong>Report a problem</strong> disclosure at the bottom of any lesson. Reports carry the page
    id, the category and optional text; the form never asks for a name or contact details.</p>
</section>
"""
    return _static_page(
        page_key="accessibility",
        title="Accessibility — Zivon Physics",
        description=(
            "Accessibility on Zivon: WCAG 2.2 AA design targets, keyboard and screen-reader behaviour, "
            "reduced motion, narrow-screen reflow and the known limits of this build."
        ),
        heading="Accessibility",
        kicker="DESIGNED TO BE USED",
        lead="The physics should be the hard part. The interface should not be.",
        sections_html=sections,
        canonical=canonical,
    )


def privacy_page(site: SiteData, *, canonical: str | None = None) -> str:
    sections = """
<section class="prose-section">
  <h2>What this site is</h2>
  <p>This frontend serves static lesson pages. It includes no advertising, no third-party analytics and no
    social tracking scripts. Lesson pages load only same-origin CSS, JavaScript, fonts, figures and audio.</p>
</section>
<section class="prose-section">
  <h2>Kept on your device</h2>
  <p>The account app stores four local UI preferences in this browser: content language, read-aloud pace,
    tutor depth and data-saver choice. They are not sent to Zivon's servers. The browser's reduced-motion
    preference is read from your operating system and is not stored by Zivon. A random device id is kept
    so voice consent and guest-session requests can be tied together without using your name. The
    voice-consent choice is kept on the device so we do not ask again there.</p>
  <p>None of these local values are sent to third parties. They can be cleared through your browser's site
    settings.</p>
</section>
<section class="prose-section">
  <h2>Account data</h2>
  <p>Signing in uses an HttpOnly session cookie. Account details, progress, bookmarks, practice attempts,
    speaking attempts, test attempts, personalized sessions and settings are held by the Zivon backend and
    reached through the API. You can export your data or delete your account from the account settings in
    the app. Deleting an account is not the same as clearing the browser: the account request is a separate
    action.</p>
</section>
<section class="prose-section">
  <h2>Voice and speaking</h2>
  <p>Voice is off until you grant consent. Before the first microphone use, the page asks a parent or
    guardian to confirm, or you to confirm that you have their permission. Voice use sends your speech to
    Zivon's speech and tutor services. The product retains the transcript for 7 days and does not retain raw
    audio. The conversation is not shown to other students. Declining consent leaves the lesson, checks,
    diagrams and typed doubts usable.</p>
  <p>The speaking-practice screen, where available, uses a temporary audio upload for evaluation; the
    server does not keep the audio file. If you do not want to upload audio, do not start a speaking
    attempt.</p>
</section>
<section class="prose-section">
  <h2>What we never ask of the reader</h2>
  <p>Problem reports do not ask for a name, email, phone number or address. The static reading surface does
    not require an account, a subscription or a marketing identity. The AI tutor identifies itself as an AI
    tutor in the voice panel.</p>
</section>
<section class="prose-section">
  <h2>Questions</h2>
  <p>If something here does not match what the deployed product does, treat the deployed product as the
    record and raise it with the operator. This page describes the concept frontend's behaviour and the
    product's current retention rules; a formal legal review is a release step.</p>
</section>
"""
    return _static_page(
        page_key="privacy",
        title="Privacy — Zivon Physics",
        description=(
            "Privacy on Zivon: local device preferences, HttpOnly account sessions, the voice consent gate, "
            "transcript retention and no third-party trackers."
        ),
        heading="Privacy",
        kicker="DATA, PLAINLY",
        lead="What stays on your device, what goes to the tutor, and what we do not keep.",
        sections_html=sections,
        canonical=canonical,
    )


def not_found_page() -> str:
    body = """
<section class="page-head page-head-compact">
  <div class="wrap narrow">
    <p class="eyebrow">404</p>
    <h1>That page isn't here.</h1>
    <p class="page-lead">The link may be old, or the chapter may have moved. Try the lessons or go back to the start.</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="/courses/">Browse lessons</a>
      <a class="btn btn-ghost" href="/">Go to the home page</a>
    </div>
  </div>
</section>
"""
    return page_shell(
        locale="en",
        page_key="not-found",
        title="Page not found — Zivon Physics",
        description="The requested Zivon page was not found.",
        body_html=body,
        active="",
        connect_allowed=False,
        scripts=["/assets/site.js"],
        noindex=True,
    )


# ---------------------------------------------------------------------------
# Lesson page
# ---------------------------------------------------------------------------


def lesson_page(topic: Topic, locale: str, *, canonical: str | None = None) -> str:
    if locale not in topic.locales:
        raise ValueError(f"{topic.chapter_id} has no {locale} bundle")
    bundle = topic.i18n[locale]
    lesson = bundle.get("lesson") or {}
    ui = topic.ui_for(locale)
    t = lambda key: chrome_text(locale, key)
    audio_meta = topic.audio_for(locale)
    blocks = topic.blocks_for(locale)
    title = topic.title_for(locale)
    locale_lesson_title = topic.title_for(locale)
    badge_kind, verified = topic.verification_badge(locale)

    # Sections are ordered by the localized lesson's section list, but the
    # blocks are authoritative for what belongs to each section.
    section_titles = {
        str(section.get("id")): str(section.get("title") or "")
        for section in (lesson.get("sections") or [])
    }
    section_order: list[str] = []
    for section in lesson.get("sections") or []:
        sid = str(section.get("id") or "")
        if sid and sid not in section_order:
            section_order.append(sid)
    grouped: dict[str, list[dict[str, Any]]] = {}
    for block in blocks:
        sid = str(block.get("section_id") or "")
        if sid not in section_titles:
            raise ValueError(
                f"{topic.chapter_id} {locale}: block {block.get('id')} has unknown section {sid!r}"
            )
        grouped.setdefault(sid, []).append(block)
        if sid not in section_order:
            section_order.append(sid)
    section_order = [sid for sid in section_order if grouped.get(sid)]

    counts = topic.counts
    counts_row = [
        (counts.get("lesson_blocks", 0), t("count_blocks")),
        (counts.get("checks", 0), t("count_checks")),
        (counts.get("worked_examples", 0), t("count_examples")),
        (counts.get("diagrams", 0), t("count_diagrams")),
        (counts.get("simulations", 0), t("count_simulations")),
    ]
    readout = "".join(
        f"<div><b>{human_count(n)}</b><span>{e(label)}</span></div>"
        for n, label in counts_row
        if n
    )

    chapter = topic.manifest.get("chapter") or {}
    pages = chapter.get("pages") or []
    pages_text = ""
    if isinstance(pages, list) and len(pages) >= 2:
        pages_text = f"pp. {pages[0]}–{pages[-1]}"
    elif isinstance(pages, list) and pages:
        pages_text = f"p. {pages[0]}"
    source_title = ""
    if topic.sources:
        source_title = str(topic.sources[0].get("title") or "")
    source_bits = []
    if source_title:
        source_bits.append(f'<span lang="en">{e(source_title)}</span>')
    if pages_text:
        source_bits.append(f'<span lang="en">{e(pages_text)}</span>')
    source_line = (
        f'<p class="source-line"><span class="meta-key">{e(t("sources_label"))}</span> '
        + " · ".join(source_bits)
        + "</p>"
        if source_bits
        else ""
    )

    # Language tabs, translation badge, and the global read-aloud control.
    language_tabs = []
    for loc in topic.locales:
        label = LOCALE_LABELS[loc]
        if loc == locale:
            language_tabs.append(
                f'<a class="lang-tab is-active" href="/{e(topic.locale_href(loc).lstrip("/"))}" '
                f'lang="{e(loc)}" hreflang="{e(loc)}" aria-current="page">{e(label)}</a>'
            )
        else:
            language_tabs.append(
                f'<a class="lang-tab" href="/{e(topic.locale_href(loc).lstrip("/"))}" '
                f'lang="{e(loc)}" hreflang="{e(loc)}">{e(label)}</a>'
            )
    if badge_kind == "source":
        badge = t("translation_source")
    elif verified:
        badge = t("translation_reviewed")
    else:
        badge = t("translation_pending")
    badge_class = "translation-badge is-verified" if verified else "translation-badge"
    badge_html = f'<span class="{badge_class}">{e(badge)}</span>'

    audio_count = len(audio_meta)
    if audio_count:
        listen_html = (
            '<button class="btn btn-audio" type="button" data-audio-all aria-pressed="false" '
            f'data-label-play="{e(t("play"))}" data-label-pause="{e(t("pause"))}">'
            f"{speaker_icon()}"
            f"<span data-audio-all-label>{e(t('listen_lesson'))}</span></button>"
        )
        audio_note = ""
    else:
        listen_html = ""
        audio_note = f'<p class="audio-note">{e(t("audio_none"))}</p>'

    # The hidden b-00-meta audio is the lesson overview; it is included in the
    # DOM at the top so the global playlist starts with it.
    intro_audio = ""
    if "b-00-meta" in audio_meta:
        intro_audio = (
            '<div class="objectives-audio">'
            + audio_element("b-00-meta", str(audio_meta["b-00-meta"]["path"]))
            + audio_button("b-00-meta", locale)
            + "</div>"
        )

    # Section/outline rendering.
    section_html_parts = []
    counters = {"check": 0, "diagram": 0, "worked_example": 0, "simulation": 0}
    outline_items = []
    for section_index, sid in enumerate(section_order, start=1):
        section_title = section_titles.get(sid, "")
        if not section_title:
            raise ValueError(f"{topic.chapter_id} {locale}: section {sid} has no title")
        outline_items.append(
            f'<li><a href="#{e(sid)}"><span class="toc-num">{section_index:02d}</span>'
            f"<span>{e(section_title)}</span></a></li>"
        )
        block_parts = []
        for block in grouped[sid]:
            block_id = str(block["id"])
            block_type = str(block["type"])
            spec = block.get("spec") or {}
            audio_item = audio_meta.get(block_id)
            audio_button_html = audio_button(block_id, locale) if audio_item else ""
            audio_element_html = (
                audio_element(block_id, str(audio_item["path"])) if audio_item else ""
            )
            tool_html = audio_button_html
            if block_type == "text":
                paragraphs = "".join(
                    f"<p>{e(paragraph)}</p>"
                    for paragraph in (spec.get("paragraphs") or [])
                )
                top = f'<div class="block-top">{tool_html}</div>' if tool_html else ""
                block_parts.append(
                    f'<div class="block block-text" data-block-id="{e(block_id)}" data-block-type="text">'
                    f"{top}{audio_element_html}{paragraphs}</div>"
                )
            elif block_type == "check":
                counters["check"] += 1
                eyebrow = f"{t('check_label')} {counters['check']:02d}"
                block_parts.append(render_check(block, topic, locale, eyebrow=eyebrow))
            elif block_type == "worked_example":
                counters["worked_example"] += 1
                example_label = ui.get("lesson.example.heading", "Worked example")
                eyebrow = f"{example_label} {counters['worked_example']:02d}"
                steps = []
                for step in spec.get("steps") or []:
                    steps.append(
                        f"<li><p><strong>{e(step.get('title', ''))}</strong></p>"
                        f"<p>{e(step.get('detail', ''))}</p></li>"
                    )
                answer_label = ui.get("lesson.answer.label", "Answer")
                block_parts.append(
                    f"""<div class="block block-worked" data-block-id="{e(block_id)}" data-block-type="worked_example">
  <div class="block-top"><p class="block-eyebrow">{e(eyebrow)}</p>{tool_html}</div>
  {audio_element_html}
  <p class="worked-problem">{e(spec.get("problem", ""))}</p>
  <details class="worked-steps">
    <summary>{e(t("show_steps"))}</summary>
    <ol class="steps-list">{"".join(steps)}</ol>
    <p class="worked-answer"><span class="micro-label">{e(answer_label)}</span>{e(spec.get("answer", ""))}</p>
  </details>
</div>"""
                )
            elif block_type == "reveal":
                steps = []
                for step in spec.get("steps") or []:
                    steps.append(
                        f"<li><p><strong>{e(step.get('title', ''))}</strong></p>"
                        f"<p>{e(step.get('detail', ''))}</p></li>"
                    )
                block_parts.append(
                    f"""<div class="block block-reveal" data-block-id="{e(block_id)}" data-block-type="reveal">
  {f'<div class="block-top">{tool_html}</div>' if tool_html else ""}
  {audio_element_html}
  <details class="reveal-details">
    <summary><span class="reveal-title">{e(spec.get("title", ""))}</span></summary>
    <ol class="steps-list">{"".join(steps)}</ol>
  </details>
</div>"""
                )
            elif block_type == "diagram":
                counters["diagram"] += 1
                caption = str(spec.get("caption") or "")
                svg, width = render_svg(str(spec.get("svg") or ""), caption)
                block_parts.append(
                    f"""<figure class="block block-diagram" data-block-id="{e(block_id)}" data-block-type="diagram">
  <div class="block-top"><p class="block-eyebrow">{e(t("figure_label"))} {counters["diagram"]:02d}</p>{tool_html}</div>
  {audio_element_html}
  <div class="diagram-scroll {figure_bucket(width)}" tabindex="0" role="group" aria-label="{e(t("scrollable_figure"))}">
    <div class="diagram-plate">{svg}</div>
  </div>
  <figcaption><span class="fig-num">Fig. {counters["diagram"]:02d}</span> {e(caption)}</figcaption>
</figure>"""
                )
            elif block_type == "simulation":
                counters["simulation"] += 1
                controls = spec.get("controls") or []
                config = {"controls": controls}
                default_text = str(spec.get("default_behaviour") or "")
                title_text = str(spec.get("title") or "")
                goal_text = str(spec.get("learning_goal") or "")
                description = str(spec.get("description") or "")
                block_parts.append(
                    f"""<section class="block block-sim" data-block-id="{e(block_id)}" data-block-type="simulation"
         data-sim-config="{jattr(config)}" data-sim-play-label="{e(t("sim_play"))}" data-sim-pause-label="{e(t("sim_pause"))}"
         data-sim-error="{e(t("sim_error"))}">
  <div class="block-top"><p class="block-eyebrow">{e(t("simulation_label"))} {counters["simulation"]:02d}</p>{tool_html}</div>
  {audio_element_html}
  <h3 class="sim-title">{e(title_text)}</h3>
  <p class="sim-description">{e(description)}</p>
  <p class="sim-goal"><span class="micro-label">{e(t("learning_goal_label"))}</span> {e(goal_text)}</p>
  <div class="sim-shell" data-sim-shell>
    <div class="sim-controls" data-sim-controls></div>
    <div class="sim-canvas-wrap">
      <canvas class="sim-canvas" data-sim-canvas role="img" aria-label="{e(title_text)}. {e(default_text)}"></canvas>
    </div>
  </div>
  <p class="sim-readout" data-sim-readout></p>
  <p class="sim-default">{e(default_text)}</p>
  <noscript><p class="noscript-note">{e(t("sim_js_note"))}</p></noscript>
</section>"""
                )
            else:
                raise ValueError(
                    f"{topic.chapter_id}: unsupported block type {block_type!r}"
                )

        section_html_parts.append(
            f"""<section class="lesson-section" id="{e(sid)}" data-section-id="{e(sid)}" aria-labelledby="{e(sid)}-title">
  <header class="section-head"><span class="section-no" aria-hidden="true">{section_index:02d}</span>
    <h2 id="{e(sid)}-title">{e(section_title)}</h2></header>
  {"".join(block_parts)}
</section>"""
        )

    glossary = list(lesson.get("glossary") or [])
    glossary_html = ""
    if glossary:
        items = "".join(
            f"<div><dt>{e(item.get('term', ''))}</dt><dd>{e(item.get('definition', ''))}</dd></div>"
            for item in glossary
        )
        glossary_html = f"""
<section class="lesson-glossary" id="glossary" aria-labelledby="glossary-title">
  <header class="section-head"><span class="section-no section-no-symbol" aria-hidden="true">+</span><h2 id="glossary-title">{e(ui.get("lesson.glossary.heading", "Glossary"))}</h2></header>
  <dl class="glossary-list">{items}</dl>
</section>
"""

    objectives = list(lesson.get("objectives") or [])
    objectives_html = ""
    if objectives:
        objectives_html = f"""
<section class="lesson-objectives" aria-labelledby="objectives-title">
  <header class="section-head"><span class="section-no section-no-symbol" aria-hidden="true">→</span><h2 id="objectives-title">{e(ui.get("lesson.objectives.heading", "After this lesson you can:"))}</h2>{intro_audio}</header>
  <ul class="tick-list">{"".join(f"<li>{e(item)}</li>" for item in objectives)}</ul>
</section>"""

    toc_links = f'<ol class="toc-list">{"".join(outline_items)}</ol>'
    if glossary_html:
        toc_links += (
            '<a class="toc-extra" href="#glossary">'
            + e(ui.get("lesson.glossary.heading", "Glossary"))
            + "</a>"
        )
    mobile_contents = f"""
<details class="lesson-contents-mobile">
  <summary>{e(t("contents"))}</summary>
  <nav aria-label="{e(t("lesson_sections"))}">{toc_links}</nav>
</details>"""
    sidebar = f"""
<aside class="lesson-sidebar">
  <nav class="lesson-outline" aria-labelledby="outline-title">
    <p class="toc-title" id="outline-title">{e(t("on_this_page"))}</p>
    {toc_links}
  </nav>
</aside>"""

    lesson_meta_bits = []
    if topic.class_level:
        lesson_meta_bits.append(f"{e(t('class_label'))} {topic.class_level}")
    lesson_meta_bits.append(e(t("physics_label")))
    if topic.chapter_number != "":
        lesson_meta_bits.append(f"{e(t('chapter_label'))} {e(topic.chapter_number)}")
    kicker = ' <span class="dot" aria-hidden="true">·</span> '.join(lesson_meta_bits)

    audio_toolbar = ""
    if listen_html or audio_note:
        audio_status_id = f"audio-status-{topic.chapter_id}"
        audio_toolbar = (
            f'<div class="lesson-audio-tools">{listen_html}{audio_note}'
            f'<p class="form-status" id="{e(audio_status_id)}" data-audio-status '
            f'data-audio-error="{e(t("audio_error"))}" role="status" aria-live="polite"></p>'
            "</div>"
        )

    header_html = f"""
<header class="lesson-head">
  <a class="back-link" href="/courses/"><span aria-hidden="true">←</span> {e(t("back_to_lessons"))}</a>
  <p class="lesson-kicker">{kicker}</p>
  <h1 class="lesson-title">{e(locale_lesson_title)}</h1>
  <div class="lesson-tools-row">
    <nav class="lang-tabs" aria-label="{e(t("language_label"))}">{"".join(language_tabs)}</nav>
    {badge_html}
  </div>
  {audio_toolbar}
  {source_line}
  <div class="lesson-readout" aria-label="Lesson at a glance">{readout}</div>
</header>"""

    article_inner = f"""
{header_html}
{mobile_contents}
{objectives_html}
{"".join(section_html_parts)}
{glossary_html}
{render_sources(topic, locale)}
"""
    article_open = f'<article class="lesson-article" data-lesson-root {voice_lesson_context(topic, locale)}>'
    body = f"""
<div class="wrap lesson-layout">
  {sidebar}
  {article_open}
    {article_inner}
  </article>
</div>
"""
    # Meta descriptions are intentionally small, localized sentences.
    if locale == "hi":
        desc = f"{title} — Zivon का भौतिकी पाठ: जाँच, हल किए उदाहरण और चित्र" + (
            " और सुनने का ऑडियो।" if audio_count else "।"
        )
    elif locale == "hi-Latn":
        desc = (
            f"{title} — Zivon Physics lesson: checks, solved examples and diagrams"
            + (" with read-aloud audio." if audio_count else ".")
        )
    else:
        desc = (
            f"{title} — a Zivon Physics lesson with checks, worked examples, diagrams"
            + (" and read-aloud audio." if audio_count else ".")
        )

    return page_shell(
        locale=locale,
        page_key="lesson",
        title=f"{title} — Zivon Physics",
        description=desc,
        body_html=body,
        active="lessons",
        connect_allowed=True,
        scripts=["/assets/site.js", "/assets/lesson.js", "/assets/voice.js"],
        canonical=canonical,
        voice_dock=True,
        reading_progress=True,
        body_class=f"lesson-page class-{topic.class_level}",
    )
