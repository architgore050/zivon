#!/usr/bin/env python3
"""Katha - the Track B concept build for Zivon.

A modern illustrated storybook / Indian street-poster editorial frontend.
Static site generator: Python 3 standard library only.

Usage:
    python3 site/build.py
    python3 -m http.server 8000 --directory site/dist
"""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DIST = SITE / "dist"
FRONTEND = ROOT / "frontend"
CONTENT = ROOT / "content"
ASSETS = SITE / "assets"

LOCALES = ["en", "hi", "hi-Latn"]
LOCALE_NAMES = {
    "en": "English",
    "hi": "हिन्दी",
    "hi-Latn": "Hinglish",
}
LOCALE_LANG = {"en": "en", "hi": "hi", "hi-Latn": "hi-Latn"}

CLASSES = [9, 10, 11, 12]
COURSES = {n: f"class-{n}-physics" for n in CLASSES}

# Curated palette. Every cream-on-field pair below is WCAG AA (>= 4.5:1);
# saffron is a light field and always carries ink, never cream.
FIELD_COLOURS = ["indigo", "leaf", "clay", "teal", "pink"]
FIELD_HEX = {
    "indigo": "#2B1E5A",
    "leaf": "#2F6B4F",
    "clay": "#A83E28",
    "teal": "#0E5B5B",
    "pink": "#C2185B",
    "saffron": "#E8A020",
}

CHECK_COUNT = {}  # populated while rendering


# --------------------------------------------------------------------------
# small helpers
# --------------------------------------------------------------------------


def esc(value: object) -> str:
    return html.escape(str(value), quote=True)


def read_json(path: Path):
    with path.open(encoding="utf-8") as fh:
        return json.load(fh)


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def slug_topic(topic: dict) -> str:
    return topic["href"].split("/")[2]


def lesson_url(topic: dict, locale: str) -> str:
    return f"lessons/{topic['course_id']}/{slug_topic(topic)}/{locale}/index.html"


def field_for(topic: dict) -> str:
    topics = CATALOGUE["topics"]
    return FIELD_COLOURS[topics.index(topic) % len(FIELD_COLOURS)]


def class_topics(cls: int) -> list[dict]:
    return [t for t in CATALOGUE["topics"] if t["class"] == cls]


def plural(n: int, word: str, suffix: str = "s") -> str:
    return f"{n} {word}{'' if n == 1 else suffix}"


# --------------------------------------------------------------------------
# catalogue + lesson data
# --------------------------------------------------------------------------


def load_catalogue() -> dict:
    return read_json(FRONTEND / "catalogue.json")


CATALOGUE = {}


def topic_i18n(topic: dict, locale: str) -> dict:
    path = (
        FRONTEND
        / "courses"
        / topic["course_id"]
        / slug_topic(topic)
        / "i18n"
        / f"{locale}.json"
    )
    return read_json(path)


def topic_manifest(topic: dict, locale: str) -> dict:
    base = FRONTEND / "courses" / topic["course_id"] / slug_topic(topic)
    path = base / locale / "manifest.json"
    if path.exists():
        return read_json(path)
    return read_json(base / "manifest.json")


def base_manifest(topic: dict) -> dict:
    return read_json(
        FRONTEND / "courses" / topic["course_id"] / slug_topic(topic) / "manifest.json"
    )


def narration_map(topic: dict, locale: str, manifest: dict) -> dict:
    """Per-block narration for this locale, falling back to the base manifest."""
    blocks = {}
    base = base_manifest(topic)
    for source in (base, manifest):
        narration = source.get("narration") or {}
        for block_id, entry in (narration.get("blocks") or {}).items():
            if entry.get("available") and entry.get("path"):
                blocks[block_id] = entry
    return blocks


def audio_href(entry: dict) -> str:
    return "{root}" + entry["path"]


def audio_stats() -> dict:
    audio_dir = FRONTEND / "audio"
    files = list(audio_dir.rglob("*.opus")) if audio_dir.exists() else []
    return {
        "files": len(files),
        "bytes": sum(p.stat().st_size for p in files),
    }


# --------------------------------------------------------------------------
# page shell
# --------------------------------------------------------------------------


def nav_links() -> list[tuple[str, str]]:
    return [
        ("Chapters", "catalogue/index.html"),
        ("Method", "method/index.html"),
        ("About", "about/index.html"),
    ]


def render_header() -> str:
    primary = "".join(
        f'<a href="{{root}}{href}">{esc(label)}</a>' for label, href in nav_links()
    )
    more = [
        ("Practice", "app/practice/index.html"),
        ("Speaking", "app/speaking/index.html"),
        ("Tests", "app/tests/index.html"),
        ("Progress", "app/progress/index.html"),
        ("Settings", "app/settings/index.html"),
        ("Your path", "app/path/index.html"),
        ("Studio (admin)", "admin/index.html"),
        ("Pricing", "pricing/index.html"),
        ("Status", "status/index.html"),
        ("Contact", "contact/index.html"),
        ("Privacy", "privacy/index.html"),
        ("Terms", "terms/index.html"),
        ("Site map", "sitemap.html"),
    ]
    more_html = "".join(
        f'<a href="{{root}}{href}">{esc(label)}</a>' for label, href in more
    )
    return f"""
<header class="masthead">
  <div class="masthead-inner">
    <a class="brand" href="{{root}}index.html" aria-label="Zivon home">
      <span class="brand-mark">Zivon</span>
      <span class="brand-katha" lang="hi">कथा</span>
    </a>
    <nav class="nav-main" aria-label="Primary">
      {primary}
    </nav>
    <details class="nav-more">
      <summary>More</summary>
      <div class="nav-more-panel">
        <p class="nav-more-heading">Study</p>
        <div class="nav-more-links">{more_html}</div>
        <p class="nav-more-heading">Languages</p>
        <div class="nav-more-links">
          <a href="{{root}}hi/index.html" lang="hi">हिन्दी</a>
          <a href="{{root}}hi-Latn/index.html" lang="hi-Latn">Hinglish</a>
          <a href="{{root}}index.html" lang="en">English</a>
        </div>
      </div>
    </details>
  </div>
</header>
"""


def render_footer() -> str:
    cols = [
        (
            "Learn",
            [
                ("Catalogue", "catalogue/index.html"),
                ("Class 9", "class-9-physics/index.html"),
                ("Class 10", "class-10-physics/index.html"),
                ("Class 11", "class-11-physics/index.html"),
                ("Class 12", "class-12-physics/index.html"),
            ],
        ),
        (
            "Study tools",
            [
                ("Practice", "app/practice/index.html"),
                ("Speaking", "app/speaking/index.html"),
                ("Tests", "app/tests/index.html"),
                ("Progress", "app/progress/index.html"),
                ("Your path", "app/path/index.html"),
                ("Settings", "app/settings/index.html"),
            ],
        ),
        (
            "The project",
            [
                ("Method", "method/index.html"),
                ("About", "about/index.html"),
                ("Status", "status/index.html"),
                ("Pricing", "pricing/index.html"),
                ("Contact", "contact/index.html"),
                ("Studio", "admin/index.html"),
            ],
        ),
        (
            "Small print",
            [
                ("Privacy", "privacy/index.html"),
                ("Terms", "terms/index.html"),
                ("Site map", "sitemap.html"),
            ],
        ),
    ]
    col_html = "".join(
        f'<div class="foot-col"><h2>{esc(title)}</h2><ul>'
        + "".join(
            f'<li><a href="{{root}}{href}">{esc(label)}</a></li>'
            for label, href in links
        )
        + "</ul></div>"
        for title, links in cols
    )
    return f"""
<footer class="footer">
  <div class="wrap footer-grid">
    <div class="foot-brand">
      <p class="foot-word">Zivon<span lang="hi">कथा</span></p>
      <p class="foot-line">A Physics page with a tutor inside it.
      Ask the paragraph you are reading, in the language you think in.</p>
      <p class="foot-lang">
        <a href="{{root}}hi/index.html" lang="hi">हिन्दी</a>
        <a href="{{root}}hi-Latn/index.html" lang="hi-Latn">Hinglish</a>
        <a href="{{root}}index.html" lang="en">English</a>
      </p>
    </div>
    {col_html}
  </div>
  <div class="wrap foot-base">
    <p>Built in public by Archit. Not affiliated with CBSE or NCERT.
    Lessons are paraphrased from NCERT and openly licensed sources.</p>
    <p class="foot-concept">Katha · a Track B concept edition · 2026</p>
  </div>
</footer>
"""


def page(
    title: str,
    body: str,
    *,
    lang: str = "en",
    description: str = "",
    body_class: str = "",
    depth: int = 0,
    scripts: str = "",
) -> str:
    root = "../" * depth
    html_doc = f"""<!doctype html>
<html lang="{LOCALE_LANG.get(lang, lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
{f'<meta name="description" content="{esc(description)}">' if description else ''}
<link rel="stylesheet" href="{{root}}assets/site.css">
</head>
<body class="{esc(body_class)}">
<a class="skip" href="#main">Skip to content</a>
{render_header()}
<main id="main" tabindex="-1">
{body}
</main>
{render_footer()}
<script src="{{root}}assets/js/app.js" defer></script>
{scripts}
</body>
</html>
"""
    return html_doc.replace("{root}", root)


def write_page(rel: str, markup: str) -> None:
    path = DIST / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(markup, encoding="utf-8")


# --------------------------------------------------------------------------
# shared components
# --------------------------------------------------------------------------


def sticker(text: str, tone: str = "hot", extra: str = "") -> str:
    return f'<span class="sticker sticker-{tone} {extra}">{esc(text)}</span>'


def section_head(num: str, title: str, kicker: str = "", note: str = "") -> str:
    return f"""
<header class="sec-head">
  <p class="sec-num" aria-hidden="true">{esc(num)}</p>
  <div>
    {f'<p class="kicker">{esc(kicker)}</p>' if kicker else ''}
    <h2>{title}</h2>
    {f'<p class="sec-note">{note}</p>' if note else ''}
  </div>
</header>"""


def marquee(words: list[str], tone: str = "saffron") -> str:
    run = "".join(
        f'<span>{esc(w)}</span><span class="marquee-dot" aria-hidden="true">✳</span>'
        for w in words
    )
    return (
        f'<div class="marquee marquee-{tone}" aria-hidden="true">'
        f'<div class="marquee-track">{run}{run}</div></div>'
    )


def forces_diagram() -> str:
    return """
<svg class="forces-svg" viewBox="0 0 640 360" role="img"
     aria-label="Two forces on one block: 10 N and 6 N in the same direction give a net force of 16 N to the right; 10 N and 6 N in opposite directions give 4 N to the right.">
  <g class="diag-grid">
    <line x1="40" y1="60" x2="600" y2="60"/><line x1="40" y1="300" x2="600" y2="300"/>
  </g>
  <g>
    <text class="diag-label" x="40" y="40">SAME DIRECTION</text>
    <rect class="diag-block" x="250" y="80" width="140" height="80" rx="4"/>
    <line class="diag-arrow" x1="250" y1="100" x2="120" y2="100"/>
    <path class="diag-head" d="M120 100 l18 -9 v18 z"/>
    <text class="diag-value" x="140" y="88">10 N</text>
    <line class="diag-arrow hot" x1="390" y1="140" x2="500" y2="140"/>
    <path class="diag-head hot" d="M500 140 l-18 -9 v18 z"/>
    <text class="diag-value hot" x="410" y="128">6 N</text>
    <line class="diag-net" x1="250" y1="184" x2="540" y2="184"/>
    <path class="diag-head net" d="M540 184 l-20 -10 v20 z"/>
    <text class="diag-net-label" x="250" y="214">Net force = 16 N to the right</text>
  </g>
  <g>
    <text class="diag-label" x="40" y="250">OPPOSITE DIRECTIONS</text>
    <rect class="diag-block" x="250" y="262" width="140" height="64" rx="4"/>
    <line class="diag-arrow" x1="250" y1="280" x2="120" y2="280"/>
    <path class="diag-head" d="M120 280 l18 -9 v18 z"/>
    <text class="diag-value" x="140" y="268">10 N</text>
    <line class="diag-arrow hot" x1="390" y1="310" x2="280" y2="310"/>
    <path class="diag-head hot" d="M280 310 l18 -9 v18 z"/>
    <text class="diag-value hot" x="300" y="334">6 N</text>
    <line class="diag-net" x1="250" y1="342" x2="320" y2="342"/>
    <path class="diag-head net" d="M320 342 l-20 -10 v20 z"/>
    <text class="diag-net-label" x="330" y="346">Net = 4 N right</text>
  </g>
</svg>"""


VOICE_TEXT = {
    "en": {
        "you": "You",
        "prompt": "Explain this paragraph simply.",
        "label": "Scripted sample · not a live answer",
        "hint": "In this preview the microphone is not connected, so the orb stays honest: it shows the real states and plays a labelled scripted turn instead.",
        "idle": "Idle · press the orb",
        "listening": "Listening · scripted sample",
        "thinking": "Thinking · scripted sample",
        "speaking": "Speaking · scripted sample",
        "stopped": "Stopped · press the orb to replay the sample",
    },
    "hi": {
        "you": "आप",
        "prompt": "इस paragraph को आसान भाषा में समझाइए।",
        "label": "स्क्रिप्टेड नमूना · लाइव उत्तर नहीं",
        "hint": "इस preview में microphone जुड़ा नहीं है, इसलिए orb सच दिखाता है: असली states और एक साफ़ लेबल वाला स्क्रिप्टेड नमूना, बिना नकली live mic के।",
        "idle": "शांत · orb दबाएँ",
        "listening": "सुन रहा है · स्क्रिप्टेड नमूना",
        "thinking": "सोच रहा है · स्क्रिप्टेड नमूना",
        "speaking": "बोल रहा है · स्क्रिप्टेड नमूना",
        "stopped": "रुका · नमूना दोबारा सुनने के लिए orb दबाएँ",
    },
    "hi-Latn": {
        "you": "You",
        "prompt": "Is paragraph se simple explanation do.",
        "label": "Scripted sample · live answer nahi",
        "hint": "Is preview mein microphone juda nahi hai, isliye orb sach dikhata hai: asli states aur ek saaf label wala scripted sample, bina fake live mic ke.",
        "idle": "Idle · orb dabayein",
        "listening": "Sun raha hai · scripted sample",
        "thinking": "Soch raha hai · scripted sample",
        "speaking": "Bol raha hai · scripted sample",
        "stopped": "Ruka · sample dobara sunne ke liye orb dabayein",
    },
}


def voice_panel(sample: str, label: str = "", compact: bool = False, locale: str = "en") -> str:
    """The companion orb. States are real; the sample turn is clearly labelled."""
    words = VOICE_TEXT.get(locale, VOICE_TEXT["en"])
    label = label or words["label"]
    return f"""
<section class="voice-panel{' voice-compact' if compact else ''}" data-voice
  data-state-idle="{esc(words['idle'])}"
  data-state-listening="{esc(words['listening'])}"
  data-state-thinking="{esc(words['thinking'])}"
  data-state-speaking="{esc(words['speaking'])}"
  data-state-stopped="{esc(words['stopped'])}">
  <div class="voice-stage">
    <button class="orb" type="button" data-orb aria-describedby="voice-hint">
      <span class="orb-core" aria-hidden="true"><span class="orb-pulse"></span></span>
      <span class="sr-only">Talk to the page companion</span>
    </button>
    <p class="voice-state" role="status" data-voice-state>{esc(words['idle'])}</p>
    <p class="voice-hint" id="voice-hint">{esc(words['hint'])}</p>
  </div>
  <div class="voice-transcript" data-voice-transcript aria-live="polite">
    <p class="voice-label">{esc(label)}</p>
    {sample}
  </div>
</section>"""


def bubble(who: str, text: str, side: str = "you") -> str:
    return (
        f'<div class="bubble bubble-{side}"><span class="bubble-who">{esc(who)}</span>'
        f"<p>{text}</p></div>"
    )


# --------------------------------------------------------------------------
# public pages
# --------------------------------------------------------------------------


def build_index() -> None:
    topics = CATALOGUE["topics"]
    first = topics[0]
    live_classes = sorted({t["class"] for t in topics})
    coverage_rows = ""
    for cls in CLASSES:
        items = class_topics(cls)
        if items:
            languages = "English, हिन्दी, Hinglish"
            what = f"{plural(len(items), 'live lesson')} · practice and chapter tests not built"
        else:
            languages = "Lesson pages when a chapter publishes"
            what = "Course page exists · no published chapter yet"
        coverage_rows += (
            f"<tr><th scope='row'>Class {cls}</th><td>{esc(what)}</td>"
            f"<td>{esc(languages)}</td></tr>"
        )

    faq = [
        (
            "Is this for Class 9 or Class 10?",
            "The published catalogue lists live lessons for Class 9, Class 10 and "
            "Class 11. Class 12 has a course page and no published chapter yet. "
            "The catalogue says what is open.",
        ),
        (
            "Do I need an account?",
            "No. Open a chapter and start. Accounts are not built yet; when they "
            "arrive they are for saving progress across devices, not for reading.",
        ),
        (
            "Is it free?",
            "Yes during launch. Reading, simulations, checks and typing are free. "
            "The voice tutor is in development; when it ships it will use a small "
            "daily voice-credit budget.",
        ),
        (
            "Is my voice recorded?",
            "Voice is in development. When it ships, no raw audio will be kept: "
            "speech will be transcribed, the recording discarded, and the "
            "transcript kept for 7 days and deletable.",
        ),
        (
            "Will it just give me the answer?",
            "No. It explains the step, points at the page, and asks you to check. "
            "Practice and chapter tests are next; the check is how you prove it today.",
        ),
        (
            "Is this CBSE?",
            "Lessons are written from NCERT and openly licensed sources. Zivon is "
            "not affiliated with CBSE or NCERT. Exam-pattern practice, when it "
            "ships, will say clearly what it is and what it is not.",
        ),
    ]
    faq_html = "".join(
        f"<details class='faq-item'><summary>{esc(q)}</summary><p>{esc(a)}</p></details>"
        for q, a in faq
    )

    body = f"""
<section class="hero hero-field bleed">
  <div class="hero-inner wrap">
    <p class="kicker kicker-light">Class 9–12 Physics · English / हिन्दी / Hinglish</p>
    <h1 class="hero-title">
      <span class="hero-line">Ask the page.</span>
      <span class="hero-line">Out loud.</span>
      <span class="hero-line hero-line-hot">In Hinglish.</span>
    </h1>
    <div class="hero-foot">
      <p class="hero-lede">Zivon is a Physics page with a tutor inside it. Ask about
      the paragraph you are reading, in the language you think in — it answers,
      and shows you why.</p>
      <div class="hero-actions">
        <a class="btn btn-hot" href="{{root}}catalogue/index.html">Open a chapter</a>
        <a class="btn btn-ghost" href="#voice-sample">See the voice turn</a>
      </div>
    </div>
    <p class="hero-meta">NCERT-based · Free during launch · No account for reading,
    simulations and checks</p>
    {sticker("Class 9–12", "cream", "sticker-tilt")}
  </div>
  {marquee(["Read the page", "Move the idea", "Check yourself", "Ask your doubt", "फिर से पूछो"])}
</section>

<section class="voice-sample bleed" id="voice-sample">
  <div class="wrap">
    <div class="sample-head">
      <p class="kicker">Sample voice turn · Hinglish</p>
      <h2 class="display-m">“Sir, net force ka matlab kya hai?”</h2>
      <p class="sample-note">{sticker("not a recording", "ink", "sticker-tilt")}
      Written to show the pattern, not a student testimonial. No student audio is
      used on this page.</p>
    </div>
    <ol class="story-strip" aria-label="Sample voice conversation">
      <li class="story-panel story-you"><span class="story-tag">You</span>
        <p>Sir, net force ka matlab kya hai?</p></li>
      <li class="story-panel story-zivon"><span class="story-tag">Zivon</span>
        <p><strong>Net force</strong> is the single force left after adding them.
        Same direction, so add: 10 + 6 = 16 N to the right. The diagram in this
        paragraph shows it.</p></li>
      <li class="story-panel story-you"><span class="story-tag">You</span>
        <p>Toh 16 N right side?</p></li>
      <li class="story-panel story-zivon"><span class="story-tag">Zivon</span>
        <p>Haan — 16 N to the right. Now check: what would it be if the 6 N
        pointed the other way?</p></li>
    </ol>
    <p class="sample-foot">The turn points at the diagram in the paragraph, not at
    a generic answer. The transcript is a sample; no student audio is used.</p>
  </div>
</section>

<section class="wrap section split-gap">
  <div class="split">
    <div class="split-main">
      {section_head("01", "The part that does not work", "Why this exists")}
      <p class="lede">A video explains the step. It does not answer <em>your</em>
      version of the question. So you rewind. Or guess. Or wait for tomorrow's
      class.</p>
      <p>The gap is rarely “there is no explanation”. It is that the explanation
      is not for the exact sentence you are stuck on.</p>
    </div>
    <aside class="split-side sticker-card">
      <p class="sticker-card-label">The bet</p>
      <p>A page has a position: a paragraph, a diagram, a check. If the tutor
      knows that position, it can answer your version and point back at the
      evidence.</p>
    </aside>
  </div>
</section>

<section class="wrap section">
  {section_head("02", "The answer is on the page.", "How it works", "Not a chat window beside a PDF. The tutor reads the block you are on, then points back at it.")}
  <ol class="step-cards">
    <li class="step-card"><span class="step-num">01</span><h3>You speak.</h3>
      <p>Your voice becomes text. English, Hindi, or the Hinglish you actually speak.</p></li>
    <li class="step-card"><span class="step-num">02</span><h3>The page is the context.</h3>
      <p>The tutor gets the chapter, the block, and the diagram you are looking at.</p></li>
    <li class="step-card"><span class="step-num">03</span><h3>You hear the step.</h3>
      <p>The answer comes back in your language, with the sentence that matters underlined.</p></li>
  </ol>
</section>

<section class="bleed field field-saffron section field-pad">
  <div class="wrap split">
    <div class="split-main">
      {section_head("03", "The page it points at", "Class 9 · Forces")}
      <p>Two forces act on the same block. In the top picture they point the same
      way; in the bottom picture they oppose each other.</p>
      <p class="small-note">The same diagram pattern as the live lesson. The tutor
      uses it to answer the doubt, not to replace it.</p>
    </div>
    <div class="split-figure paper-card">
      {forces_diagram()}
      <p class="fig-caption">Fig. 1 · Same direction adds; opposite direction subtracts.</p>
    </div>
  </div>
</section>

<section class="wrap section">
  {section_head("04", "Proof, not trust me.", "Sources", "Every explanation can be traced.")}
  <div class="prose-cols">
    <p>Each lesson is written from a named NCERT chapter, and a fact review
    compares the page against that source pack before it publishes. The tutor can
    be wrong — the source pack is recorded with the lesson, and the problem
    report is one tap away.</p>
    <p><strong>Source packs:</strong> NCERT Science, Grade 9 (2025) · NCERT Physics
    Part I, Class XI · a source pack recorded with every lesson.</p>
  </div>
  <p class="fine">Zivon is not affiliated with CBSE or NCERT. Lessons are
  paraphrased from officially free NCERT material and openly licensed sources;
  they are not official textbook reproductions.</p>
</section>

<section class="wrap section">
  {section_head("05", "Read it. Then prove it.", "Check · live lesson pattern")}
  <div class="check-demo paper-card">
    <p class="check-q">A weightlifter lifts a barbell and keeps it steady above her
    head. Which two forces act on the barbell, and are they balanced?</p>
    <p class="check-option is-correct"><span aria-hidden="true">✓</span>
    Upward force of the weightlifter; downward weight of the barbell.</p>
    <p class="check-feedback is-correct">Correct. The barbell is steady, so its
    velocity does not change. Zero net force means the upward force balances the
    weight.</p>
    <details class="check-why" open>
      <summary>Why?</summary>
      <p>A steady object has no acceleration. By Newton's second law, zero
      acceleration needs zero net force, so the two vertical forces must be equal
      and opposite.</p>
    </details>
    <p class="small-note">A real check pattern from the live lesson. The feedback
    names the reasoning, not just the answer.</p>
  </div>
  <p class="after-note">A short check after the paragraph is live now.
  Five-question practice and a chapter test are not built yet; the catalogue
  says what each chapter has instead of pretending. The check is not a score
  badge. It tells you which idea to look at again.</p>
</section>

<section class="bleed field field-indigo section field-pad">
  <div class="wrap">
    {section_head("06", "Start with what is live.", "Coverage", "The catalogue lists a chapter only when its lesson exists. A class with no published chapter says so. It never links to a page that is not there.")}
    <div class="table-wrap">
      <table class="data-table">
        <caption>Classes with live chapters · generated from the published catalogue</caption>
        <thead><tr><th scope="col">Class</th><th scope="col">What is live</th><th scope="col">Languages</th></tr></thead>
        <tbody>{coverage_rows}</tbody>
      </table>
    </div>
    <p class="small-note light">The published catalogue lists live lessons for
    Class 9, Class 10 and Class 11. Class 12 has a course page and names its
    status. <a href="{{root}}catalogue/index.html">Open the catalogue</a> for the
    current list.</p>
  </div>
</section>

<section class="wrap section split-gap">
  <div class="split">
    <div class="split-main">
      {section_head("07", "Your voice is not a recording.", "Privacy")}
      <p>Specific facts, not a shield icon. The voice tutor is in development;
      these are the rules it will follow when it ships.</p>
      <dl class="fact-list">
        <div><dt>Audio</dt><dd>Not kept. Your speech is transcribed and the recording is discarded.</dd></div>
        <div><dt>Transcript</dt><dd>Kept for 7 days server-side, and deletable from the privacy page.</dd></div>
        <div><dt>Who sees it</dt><dd>You. No parent view, no ads, no leaderboard, no sale of data.</dd></div>
      </dl>
      <p><a class="arrow-link" href="{{root}}privacy/index.html">Read the data summary →</a></p>
    </div>
    <aside class="split-side">
      <div class="builder-card">
        <p class="kicker">Built in public</p>
        <h2>One page at a time.</h2>
        <p>I'm Archit. I'm building Zivon from the source pack up: write the page,
        check the physics, translate it, publish it. The log shows what shipped
        and what broke. The pages are the proof.</p>
        <p class="meta">Archit · 16 Nov 2026 ·
        <a href="{{root}}about/index.html">the longer story</a></p>
      </div>
    </aside>
  </div>
</section>

<section class="wrap section">
  <div class="notice-strip">
    <p><strong>Not ready yet:</strong> the voice tutor, accounts, practice and
    chapter tests, and a consented student recording. The transcript above is a
    sample.</p>
  </div>
</section>

<section class="wrap section">
  {section_head("08", "Questions a student actually asks.", "FAQ")}
  <div class="faq">{faq_html}</div>
</section>

<section class="bleed field field-clay closing">
  <div class="wrap closing-inner">
    <p class="kicker kicker-light">One chapter is enough to know.</p>
    <h2 class="display-l">Start with Class 9 · How Forces Affect Motion.
    Ask the first doubt out loud.</h2>
    <div class="hero-actions">
      <a class="btn btn-cream" href="{{root}}{lesson_url(first, 'en')}">Open a chapter</a>
      <a class="btn btn-ghost" href="{{root}}catalogue/index.html">See all chapters</a>
    </div>
    <p class="closing-meta">No account. Free during launch. Audio not kept.</p>
  </div>
</section>
"""
    write_page(
        "index.html",
        page(
            "Zivon — Ask the page. Out loud. In Hinglish.",
            body,
            description="A voice-first Physics page for Class 9–12 Indian learners, in English, Hindi and Hinglish.",
            body_class="page-home",
        ),
    )


def topic_title(topic: dict, locale: str = "en") -> str:
    return (topic.get("titles_by_locale") or {}).get(locale) or topic["title"]


def chapter_card(topic: dict, locale: str = "en", *, compact: bool = False) -> str:
    c = topic["counts"]
    field = field_for(topic)
    title = topic_title(topic, locale)
    langs = " · ".join(LOCALE_NAMES[x] for x in topic["languages"]["available"])
    pieces = []
    if c.get("checks"):
        pieces.append(plural(c["checks"], "check"))
    if c.get("diagrams"):
        pieces.append(plural(c["diagrams"], "diagram"))
    if c.get("simulations"):
        pieces.append(plural(c["simulations"], "simulation"))
    if c.get("worked_examples"):
        pieces.append(plural(c["worked_examples"], "worked example"))
    return f"""
<article class="chapter-card field-{field}" data-topic data-class="{topic['class']}"
  data-search="{esc((title + ' ' + topic['lesson_title'] + ' ' + ' '.join(x['title'] for x in topic['concepts'])).lower())}">
  <div class="chapter-spine" aria-hidden="true"><span>{topic['class']:02d}</span></div>
  <div class="chapter-body">
    <p class="chapter-meta">Class {topic['class']} · Physics · Chapter {topic.get('chapter_number', '')}</p>
    <h3 class="chapter-title"><a href="{{root}}{lesson_url(topic, locale)}">{esc(title)}</a></h3>
    {'' if compact else f"<p class=\"chapter-sub\">{esc(topic['lesson_title'])}</p>"}
    <p class="chapter-counts">{esc(' · '.join(pieces))}</p>
    <p class="chapter-langs">{esc(langs)} · <span class="chapter-live">lesson live</span></p>
  </div>
  <a class="chapter-go" href="{{root}}{lesson_url(topic, locale)}" aria-label="Open {esc(title)}">Read →</a>
</article>"""


def build_catalogue() -> None:
    topics = CATALOGUE["topics"]
    groups = ""
    for cls in CLASSES:
        items = class_topics(cls)
        cards = "".join(chapter_card(t) for t in items)
        if not items:
            cards = (
                '<p class="empty-note">No published chapter for Class '
                f"{cls} yet. The course page exists and says so; nothing is hidden "
                "behind a dead link.</p>"
            )
        groups += f"""
<section class="catalogue-group" id="class-{cls}" data-class-group="{cls}">
  <div class="group-head">
    <p class="group-num" aria-hidden="true">{cls:02d}</p>
    <h2>Class {cls}</h2>
    <p class="group-count">{plural(len(items), 'chapter')}</p>
    <a class="group-link" href="{{root}}class-{cls}-physics/index.html">Class {cls} course page →</a>
  </div>
  <div class="chapter-list">{cards}</div>
</section>"""

    body = f"""
<section class="page-hero bleed field field-indigo">
  <div class="wrap">
    <p class="kicker kicker-light">Catalogue · Physics · Class 9–12</p>
    <h1 class="display-xl">Find your<br><em>chapter.</em></h1>
    <p class="page-hero-lede">Every chapter here has a published lesson you can
    open now. A class with no published chapter says so; nothing is hidden
    behind a dead link. No account. Live lessons are in English, हिन्दी and
    Hinglish.</p>
  </div>
</section>

<section class="wrap section">
  <div class="filter-bar" data-filter-bar>
    <label class="search-field" for="catalogue-search">Search chapters and concepts</label>
    <input id="catalogue-search" type="search" placeholder="Try “force”, “motion”, “electricity”" data-catalogue-search autocomplete="off">
    <div class="filter-chips" role="group" aria-label="Filter by class">
      <button type="button" class="chip is-on" data-class-filter="all" aria-pressed="true">All</button>
      <button type="button" class="chip" data-class-filter="9" aria-pressed="false">Class 9</button>
      <button type="button" class="chip" data-class-filter="10" aria-pressed="false">Class 10</button>
      <button type="button" class="chip" data-class-filter="11" aria-pressed="false">Class 11</button>
      <button type="button" class="chip" data-class-filter="12" aria-pressed="false">Class 12</button>
      <button type="button" class="chip chip-clear" data-clear-search>Clear search</button>
    </div>
    <p class="filter-status" role="status" data-catalogue-status>{len(topics)} chapters listed.</p>
    <noscript><p class="small-note">Search and filtering need JavaScript. Every
    published chapter is listed on this page and in the
    <a href="{{root}}sitemap.html">site map</a>, and each class page links its
    own chapters. The lessons themselves are plain pages and need no JavaScript
    to read.</p></noscript>
  </div>
  <p class="no-match" data-no-match hidden>No chapter matches. Try a different
  word, or clear the search.</p>
  <div data-catalogue-list>
    {groups}
  </div>
</section>

<section class="wrap section">
  <div class="promo-card field field-saffron">
    <p class="kicker">Not sure where to start?</p>
    <h2>Class 9, forces, one page.</h2>
    <p>The strongest first chapter is Class 9 · How Forces Affect Motion. Read
    the paragraph on net force, answer the check, then ask the page your own
    version of the doubt.</p>
    <a class="btn btn-ink" href="{{root}}{lesson_url(topics[1], 'en')}">Open How Forces Affect Motion</a>
    <a class="arrow-link" href="{{root}}class-9-physics/index.html">Or see every Class 9 chapter →</a>
  </div>
</section>
"""
    write_page(
        "catalogue/index.html",
        page(
            "Physics catalogue — Zivon",
            body,
            description="Every published Zivon Physics chapter, Class 9–12.",
            body_class="page-catalogue",
            depth=1,
        ),
    )


def build_class_page(cls: int) -> None:
    items = class_topics(cls)
    cards = "".join(chapter_card(t, compact=True) for t in items)
    if not items:
        cards = (
            '<div class="empty-state"><p class="empty-big">Nothing published yet.</p>'
            f"<p>No published chapter for Class {cls} yet. This is the Class {cls} "
            "course page. A chapter appears here only after its lesson passes "
            "review and publishes. The catalogue never lists an unpublished page.</p>"
            f'<a class="arrow-link" href="{{root}}catalogue/index.html">Open the catalogue →</a></div>'
        )
    class_nav = "".join(
        f'<a class="{"is-on" if n == cls else ""}" href="{{root}}class-{n}-physics/index.html">Class {n}</a>'
        for n in CLASSES
    )
    body = f"""
<section class="page-hero bleed field field-{FIELD_COLOURS[cls % 5]}">
  <div class="wrap">
    <p class="kicker kicker-light">Course · Physics · Class {cls}</p>
    <h1 class="display-xl">Class {cls}<br><em>Physics</em></h1>
    <p class="page-hero-lede">Every chapter below has a lesson you can open
    now. Practice and chapter tests are not built yet; each card says so
    instead of offering a dead link.</p>
  </div>
</section>

<section class="wrap section">
  <div class="class-status">
    <span><strong>Lessons</strong> {'Live for every chapter listed' if items else 'No published chapter yet'}</span>
    <span><strong>Practice</strong> Not built yet</span>
    <span><strong>Chapter tests</strong> Not built yet</span>
  </div>
  <h2 class="shelf-head">Class {cls} chapters</h2>
  <div class="chapter-list">{cards}</div>
</section>

<section class="wrap section">
  <div class="split">
    <div class="split-main">
      <h2 class="display-m">Read, move it,<br>check it, ask.</h2>
      <p>A lesson is a full chapter: text, diagrams, at least one simulation,
      worked examples and short checks. Its source pack records the NCERT
      chapter and pages it was written from.</p>
      <a class="arrow-link" href="{{root}}method/index.html">How a page is made →</a>
    </div>
    <aside class="split-side">
      <p class="kicker">Physics by class</p>
      <nav class="class-nav" aria-label="Physics by class">{class_nav}</nav>
    </aside>
  </div>
</section>
"""
    write_page(
        f"class-{cls}-physics/index.html",
        page(
            f"Class {cls} Physics — Zivon",
            body,
            description=f"Zivon Physics chapters for Class {cls}.",
            body_class=f"page-class page-class-{cls}",
            depth=1,
        ),
    )


def build_simple_page(
    slug: str,
    title: str,
    kicker: str,
    heading: str,
    content: str,
    *,
    field: str = "indigo",
    description: str = "",
    display: str = "display-l",
) -> None:
    body = f"""
<section class="page-hero bleed field field-{field}">
  <div class="wrap">
    <p class="kicker kicker-light">{esc(kicker)}</p>
    <h1 class="{display}">{heading}</h1>
  </div>
</section>
<section class="wrap section prose-page">
{content}
</section>
"""
    write_page(
        f"{slug}/index.html",
        page(
            title,
            body,
            description=description,
            body_class=f"page-{slug}",
            depth=1,
        ),
    )


def build_about() -> None:
    content = f"""
<p class="lede">Zivon exists because the gap is rarely “there is no
explanation”. It is that the explanation is not for the exact sentence the
student is stuck on.</p>
<p class="meta">Started 2026 · Built by Archit · Physics, Class 9–12</p>

<h2>Why Physics, and why a page.</h2>
<p>Physics punishes a half-understood sentence. A student can nod through a
paragraph on net force, then meet a numerical and discover the idea never
landed. A video can explain the general case; it cannot see which sentence the
student is actually on. A page can. It has a position, a paragraph, a diagram
and a check. If the tutor knows that position, it can answer the student's
version of the question and point back at the evidence. That is the whole bet.</p>

<h2>What is built.</h2>
<p>Live lessons are generated from NCERT chapters, reviewed against their
source packs, translated into English, Hindi and Hinglish, and published as
static pages. The catalogue lists every published chapter. Class pages exist
for all four classes; a class with no published chapter says so. Reading,
diagrams, simulations and checks work without an account. The voice tutor is
the add-on: speech in, a page-anchored answer, speech out. It is being built;
the <a href="{{root}}status/index.html">status page</a> names exactly what works
today.</p>

<h2>The stack, plainly.</h2>
<dl class="fact-list">
  <div><dt>Voice</dt><dd>Gnani Prisma for speech-to-text and Timbre for text-to-speech, chosen for Indian languages and code-mixed speech.</dd></div>
  <div><dt>Tutor</dt><dd>Gemma 4 via the Gemini API, anchored to the lesson page.</dd></div>
  <div><dt>Content factory</dt><dd>An internal generation pipeline with separate review gates for physics, code, accessibility and performance.</dd></div>
  <div><dt>Site</dt><dd>Static HTML, CSS and vanilla JavaScript. No framework, no CDN, no third-party fonts, no trackers.</dd></div>
</dl>
<p class="small-note">The stack is a current choice, not a permanent identity.
If it changes, the change gets recorded.</p>

<h2>Where it came from.</h2>
<p>Zivon began as a build for the Great Indian AI Internship Challenge by
Gnani AI in 2026. The challenge deadline is gone; the product is now on a
startup track, measured by whether a student can open a page, speak a doubt,
and hear a useful answer on a low-end phone. The build-in-public record is part
of the product, not marketing: what shipped, what broke, and what is still
missing. The source pack is recorded with every lesson for the same reason.</p>

<h2>What is still missing.</h2>
<ul class="plain-list">
  <li>Accounts and cross-device progress.</li>
  <li>Five-question practice, chapter tests and test series.</li>
  <li>A consented student recording to replace the sample transcript on the landing page.</li>
  <li>Class 12 lessons.</li>
  <li>A monitored public support mailbox.</li>
</ul>
<p>Until it exists, the repository issue tracker is the contact channel.</p>
<p><a class="arrow-link" href="{{root}}contact/index.html">Tell us what broke →</a>
<a class="arrow-link" href="{{root}}status/index.html">See what works today →</a></p>
"""
    build_simple_page(
        "about",
        "About — Zivon",
        "About · Build in public",
        "A Physics page that answers where you are reading.",
        content,
        field="leaf",
        description="About Zivon: why a page, what is built, the stack and what is missing.",
        display="display-l",
    )


def build_method() -> None:
    content = f"""
<p class="lede">Zivon is built around one loop: read the page, see the idea
move, answer a question, and ask your own version of the doubt. This page
explains how that loop is made and where it stops.</p>

<h2>Start from the source.</h2>
<p>Every lesson is written from an NCERT chapter or an openly licensed source,
and its source pack records the book and pages it came from. Sources are not
decoration: the fact review compares the lesson against that pack, block by
block. Lessons are paraphrased, not reproduced. Zivon is not affiliated with
NCERT or CBSE, and a Zivon page is not an official textbook page or an official
exam paper.</p>

<h2>Explain the step, not just the answer.</h2>
<p>The tutor is patient and step-by-step. It points at the paragraph or diagram
the student is looking at, explains the reasoning, and then asks a question
back. It is not designed to hand over a final answer to copy. It can still be
wrong. That is why the source pack is recorded with the lesson and the problem
report is available beside the content. A confident sentence is not proof;
the source is.</p>

<h2>Make the idea move.</h2>
<p>Diagrams are drawn as clean geometry. Simulations compute their numbers from
the equations in the lesson and show their readouts as text, so the page still
makes sense to a screen reader or on a slow phone. Every interactive page has a
performance budget on a low-end Android profile; a pretty simulation that
janks is a defect.</p>

<h2>Ask the student to retrieve.</h2>
<p>Short checks sit after paragraphs. The feedback names the reasoning and
explains the common slip, instead of showing only a tick. A check is not a
score badge; it tells the student which idea to look at again. Five-question
practice, chapter tests and test series are not built yet. The catalogue marks
what a chapter has instead of offering a link that cannot open.</p>

<h2>Voice, in the language the student thinks in.</h2>
<p>When the voice tutor ships, speech will be transcribed, answered, and spoken
back in English, Hindi or Hinglish. The voice tutor is in development; the
<a href="{{root}}status/index.html">status page</a> names exactly what works
today. Raw audio will not be kept. The transcript will have a 7-day server
retention window and can be deleted from the privacy page. Reading,
simulations and checks do not depend on voice or a microphone. Live lessons are
fully translated. A missing translation is a publish failure, not a silent
English fallback.</p>

<h2>How a page is made.</h2>
<ol class="method-steps">
  <li><strong>Curate.</strong> Pick the NCERT chapter and build its source pack.</li>
  <li><strong>Generate.</strong> Turn the chapter into structured text, diagram, simulation and check blocks.</li>
  <li><strong>Build the visuals.</strong> Render the diagrams and simulations as self-contained HTML, SVG and canvas.</li>
  <li><strong>Check the physics.</strong> Recompute the answers and compare the lesson with the source pack.</li>
  <li><strong>Review the code and the page.</strong> No external calls, no broken accessibility, no performance regressions.</li>
  <li><strong>Translate and publish.</strong> English, Hindi and Hinglish, then the published catalogue.</li>
</ol>
<p>This is the pipeline that runs today. It is not a claim that every page is
perfect; it is the reason a page is allowed to be public.</p>

<h2>What we do not claim.</h2>
<ul class="plain-list">
  <li>Zivon is not affiliated with CBSE or NCERT, and no page is an official board paper.</li>
  <li>Zivon does not replace a teacher, a textbook, or solving problems with a pencil.</li>
  <li>We do not promise a marks increase, a rank, or a guaranteed exam result.</li>
  <li>Accounts, practice, chapter tests and test series are not built yet. The status page says so plainly.</li>
</ul>
<p><a class="arrow-link" href="{{root}}catalogue/index.html">Open a chapter →</a>
<a class="arrow-link" href="{{root}}status/index.html">See what works today →</a></p>
"""
    build_simple_page(
        "method",
        "Method — Zivon",
        "Method",
        "A page, a tutor, and a check.",
        content,
        field="teal",
        description="How a Zivon lesson is made: source pack, generation, physics review, translation and publication.",
    )


def build_pricing() -> None:
    content = f"""
<p class="meta">Last updated 16 November 2026</p>
<p class="lede">There is no paid plan, no payment integration and no waitlist
form yet. This page says what is free now and what does not exist, so nobody
has to guess.</p>

<h2>What is free today.</h2>
<ul class="plain-list">
  <li>Every published lesson: text, diagrams, simulations and checks.</li>
  <li>All three languages on a live lesson: English, हिन्दी and Hinglish.</li>
  <li>Reading without an account, on a phone or a laptop.</li>
</ul>
<p>The voice tutor is not part of the public lesson page yet. When it ships it
will be free within a small daily voice-credit budget; reading, simulations,
checks and typing will not use that budget.</p>
<p>There is no card, no trial countdown and no auto-renew. If a paid plan ever
exists, the price and what it includes will be on this page before anyone can
pay it.</p>

<h2>The paid plan is not decided.</h2>
<p>The product plan has a Pro tier and a waitlist. Neither is open. A waitlist
needs accounts and a place to keep the email; accounts are a later wave, so
this page does not show an email field that would go nowhere. When the waitlist
opens, it will say what is being collected, why, and how to leave it. No fake
urgency, no “only 10 seats”, no price that changes when the clock runs out.</p>

<h2>For schools.</h2>
<p>A schools page and a schools waitlist are planned but not open. There is no
teacher dashboard and no school billing. If you are a teacher who wants to use
a live chapter with a class, use the <a href="{{root}}contact/index.html">contact page</a>;
do not wait for a form.</p>

<h2>What happens when you press “Open a chapter”.</h2>
<p>You go to the catalogue. You pick a published chapter and read it. No
account, no card, no trial gate.</p>
<p><a class="arrow-link" href="{{root}}catalogue/index.html">Open a chapter →</a>
Pricing questions: <a href="{{root}}contact/index.html">contact</a> ·
What is built: <a href="{{root}}status/index.html">status</a></p>
"""
    build_simple_page(
        "pricing",
        "Pricing — Zivon",
        "Pricing",
        "Free during launch.",
        content,
        field="saffron",
        description="Zivon pricing during launch: free to read, no paid plan, no payment integration.",
    )


def build_privacy() -> None:
    rows = [
        (
            "Voice audio",
            "Streamed transiently to Gnani Prisma STT only while you press the mic",
            "Raw voice recordings are never stored on Zivon servers or disk",
            "0 days (transient buffer only)",
        ),
        (
            "Voice transcripts &amp; typed doubts",
            "Short text of your Physics doubt and the tutor's answer",
            "Personal names, phone numbers, emails, or off-topic chat",
            "7 days server TTL; cleared on page close or wipe",
        ),
        (
            "Session coverage memory",
            "Block IDs viewed or checked during your current study sitting",
            "No behavioural profiling, difficulty score, or cross-session tracking",
            "24 hours idle TTL; clearable anytime",
        ),
        (
            "Consent &amp; device preferences",
            "Random device pseudonym (UUIDv4), language choice, consent timestamp",
            "No login account yet, no hardware fingerprint, no third-party cookies",
            "Until you press Clear my data",
        ),
        (
            "Read-aloud narration",
            "Static pre-generated lesson audio fetched per paragraph",
            "Zero student speech or personal data sent",
            "Static course asset",
        ),
        (
            "Interaction telemetry (consent only)",
            "Anonymous event names, block IDs, coarse value buckets, device pseudonym — and only after voice consent is granted",
            "No free text, no transcripts, no raw audio, no quiz option text, no behavioural profile; nothing is queued before consent",
            "90 days (usage/telemetry class)",
        ),
    ]
    table_rows = "".join(
        f"<tr><th scope='row'>{a}</th><td>{b}</td><td>{c}</td><td>{d}</td></tr>"
        for a, b, c, d in rows
    )
    content = f"""
<p class="lede">Private by default. No accounts yet, no raw audio kept, and
you can erase everything from this device anytime.</p>
<p class="meta">Last checked 16 November 2026 ·
<a href="{{root}}catalogue/index.html">← Back to courses</a></p>

<h2>Consent, in one line.</h2>
<p class="consent-line">Consent status: <strong data-consent-status>no consent record
on this device</strong>.</p>
<p>The voice tutor is not part of the public lesson page yet. When it is, the
microphone stays off until you grant consent on this device; declining leaves
reading, simulations and checks usable.</p>

<h2>What is stored, and for how long.</h2>
<div class="table-wrap">
<table class="data-table data-table-dense">
  <caption>Data classes, what is collected, what never is, and retention</caption>
  <thead><tr><th scope="col">Data class</th><th scope="col">What is collected</th>
  <th scope="col">What is never collected</th><th scope="col">Retention</th></tr></thead>
  <tbody>{table_rows}</tbody>
</table>
</div>
<p class="small-note">Accounts do not exist yet. When they arrive, they will be
optional, private by default, and this table will name what changes before
anyone signs up.</p>

<h2>Clear this device's data.</h2>
<p>This clears local preferences, consent and the device pseudonym, and asks
the server to delete any transcript tied to that pseudonym. If the server
cannot be reached, the page says so and keeps the local data so you can retry;
it never claims a deletion that did not happen.</p>
<div class="data-actions" data-data-actions>
  <button class="btn btn-ink" type="button" data-clear-data>Clear my data</button>
  <p class="action-status" role="status" data-action-status>Nothing cleared yet.</p>
  <dialog class="confirm-dialog" data-confirm-dialog aria-labelledby="erase-title">
    <h2 id="erase-title">Erase all Zivon data for this device?</h2>
    <p>This clears your local preferences, consent record, and requests
    immediate server-side deletion of any session or transcript records tied to
    this device pseudonym.</p>
    <div class="dialog-actions">
      <button class="btn btn-hot" type="button" data-confirm-erase>Confirm erase</button>
      <button class="btn btn-ghost" type="button" data-cancel-erase>Cancel</button>
    </div>
  </dialog>
</div>
<p class="small-note">In this static preview there is no server: the dialog clears
this browser's local storage only, and says so rather than pretending.</p>

<h2>Questions or a correction.</h2>
<p>Use the <a href="{{root}}contact/index.html">contact page</a>. Do not send a
child's name, phone number, school, or a screenshot with personal details. A
monitored privacy mailbox is not published yet; the public issue tracker is the
contact channel for now.</p>
"""
    build_simple_page(
        "privacy",
        "Privacy & data summary — Zivon",
        "Privacy · Field notes",
        "Privacy &amp; data summary",
        content,
        field="indigo",
        description="What Zivon stores, for how long, what it never collects, and how to clear it.",
    )


def build_terms() -> None:
    content = f"""
<p class="lede">Zivon is a prototype study aid. Use it to learn; do not treat it
as an official textbook, an official exam paper, or a substitute for your
teacher.</p>
<p>These terms are written in plain language and will be replaced by a formal
agreement before accounts open.</p>
<p class="meta">Last updated 16 November 2026</p>

<h2>1. What Zivon is.</h2>
<p>Zivon is a website with interactive Physics lessons for Class 9–12, built
from NCERT and openly licensed sources. Reading, diagrams, simulations and
checks are free during launch. Accounts, paid plans, practice sets and chapter
tests are not built yet.</p>

<h2>2. Accounts and age.</h2>
<p>You do not need an account to read. Accounts are not open. When they arrive,
they will be optional and will follow the children's-data rules on the
<a href="{{root}}privacy/index.html">privacy page</a>: private by default, no ads, no sale
of data, and a deletion path.</p>

<h2>3. Content and sources.</h2>
<p>Lessons are paraphrased from NCERT and openly licensed material. Each lesson
has a source pack that names its source. Zivon is not affiliated with CBSE or
NCERT, and a Zivon page is not an official textbook page, an official exam
paper, or an official marking scheme. Content can contain mistakes. The source
pack and the problem report exist so a mistake can be found and fixed. Do not
rely on a single Zivon page as your only revision for an exam.</p>

<h2>4. Acceptable use.</h2>
<p>Do not scrape, bulk-download, or re-publish the lessons or their audio as
your own product. Do not attempt to break, overload, or bypass the site's
security or rate limits. Do not use the site to harass anyone or to upload
unlawful material. Personal study, classroom demonstration, and linking to a
public lesson are fine.</p>

<h2>5. Your data.</h2>
<p>The <a href="{{root}}privacy/index.html">privacy page</a> is the detailed notice. In
short: when the voice tutor ships, raw voice audio will not be kept,
transcripts will have a 7-day server retention window, there are no third-party
trackers, and the privacy page can clear local data and request server-side
deletion.</p>

<h2>6. Availability and changes.</h2>
<p>The site is free during launch and may change, pause, or stop. There is no
uptime guarantee and no paid contract. Lessons can be corrected or removed
when a source or a review requires it. These terms can change as the product
changes. The date at the top is the version date.</p>

<h2>7. Contact.</h2>
<p>Report a bug, a content error, or a rights concern through the
<a href="{{root}}contact/index.html">contact page</a>. Do not include a child's name,
phone number, school, or a screenshot with personal details.</p>
<p class="fine">These terms are a product notice, not legal advice. A formal
policy will replace them before accounts or payments open.</p>
"""
    build_simple_page(
        "terms",
        "Terms — Zivon",
        "Terms · Prototype",
        "The short version.",
        content,
        field="clay",
        description="Zivon terms: what it is, accounts, content, acceptable use, data, availability and contact.",
    )


def build_contact() -> None:
    content = f"""
<p class="lede">A wrong equation, a broken link, a simulation that will not
move, a check that marks a correct answer wrong. Those reports are how the
pages get better.</p>
<p>There is no contact form yet. This page will not show a form that cannot
send.</p>

<h2>Report a bug or a content error.</h2>
<p>Open an issue on the public repository at
<a href="https://github.com/architgore050/zivon/issues">github.com/architgore050/zivon/issues</a>.
The tracker is the monitored channel until a support mailbox is published.</p>
<p>Include:</p>
<ul class="plain-list">
  <li>the page URL and the block, diagram or check number if you can see one;</li>
  <li>what you expected and what happened;</li>
  <li>the phone or browser, and whether JavaScript was on;</li>
  <li>a screenshot only if it contains no personal information.</li>
</ul>
<p>Please do not include a student's name, phone number, school, or home
address. The report does not need any of them.</p>

<h2>Privacy or data request.</h2>
<p>The <a href="{{root}}privacy/index.html">privacy page</a> clears local preferences,
consent and the device pseudonym, and asks the server to delete any transcript
tied to that pseudonym. Use it first; it is the fastest path and the one that
does not require sending anyone your data. A monitored privacy mailbox is not
published yet. Until it is, use the issue tracker and say only “privacy
request”; do not paste personal data into an issue.</p>

<h2>Rights holders and takedowns.</h2>
<p>No third-party exam-paper content is published on Zivon today. Before any
exam-pattern content ships, this page will carry the approved takedown notice
and a monitored email address. If you believe a lesson reproduces your work,
open an issue with the page URL and your relationship to the work; we will
review it.</p>

<h2>For schools and teachers.</h2>
<p>A schools page and a schools waitlist are planned, not open. If you want to
use a live chapter with a class, open an issue with the class and chapter;
there is no teacher dashboard yet.</p>

<h2>What we will not ask for.</h2>
<ul class="plain-list">
  <li>Your name, phone number, school, or address.</li>
  <li>A password or a one-time code.</li>
  <li>Payment details. There is no payment integration.</li>
  <li>Voice recordings. The product does not keep raw audio.</li>
</ul>
<p class="small-note">This page is static. It does not send anything by itself;
it sends you to a channel that is actually monitored.</p>
"""
    build_simple_page(
        "contact",
        "Contact — Zivon",
        "Contact",
        "Tell us what broke.",
        content,
        field="pink",
        description="How to report a Zivon bug, content error, privacy request or rights concern.",
    )


def build_status() -> None:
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
    table = "".join(
        f"<tr><th scope='row'>{esc(a)}</th><td><span class='status-pill status-{esc(b).replace(' ', '-')}'>{esc(b)}</span></td><td>{esc(c)}</td></tr>"
        for a, b, c in rows
    )
    content = f"""
<p class="lede">A static list of what is built, not an uptime dashboard.
There are no percentage claims and no incident history to perform.</p>
<p class="meta">Last checked 16 November 2026</p>
<div class="table-wrap">
<table class="data-table">
  <caption>Zivon surfaces · 16 Nov 2026</caption>
  <thead><tr><th scope="col">Surface</th><th scope="col">Status</th><th scope="col">What that means</th></tr></thead>
  <tbody>{table}</tbody>
</table>
</div>
<p class="notice-line">If a page is broken, the status table will not know. Report
it on the <a href="{{root}}contact/index.html">contact page</a>; that is how it gets fixed.</p>
<p>Class 12 has a course page but no published chapter yet. Its page names
that state instead of showing an empty list.</p>
<h2>The shortest honest answer.</h2>
<p>Live lessons are usable today. The voice tutor, accounts, practice and tests
are not. The catalogue and the status page will change when they do.</p>
<p><a class="arrow-link" href="{{root}}catalogue/index.html">Open a chapter →</a></p>
"""
    build_simple_page(
        "status",
        "Status — Zivon",
        "Status",
        "What works today.",
        content,
        field="teal",
        description="An honest, static status list for Zivon: what is live, what is in development and what is not built.",
    )


def build_404() -> None:
    body = f"""
<section class="page-hero bleed field field-clay">
  <div class="wrap">
    <p class="kicker kicker-light">404 · Field notes</p>
    <h1 class="display-xl">Page<br><em>not found.</em></h1>
    <p class="page-hero-lede">The lesson or page at this address is not in the
    published catalogue. It may have been renamed, or the link may be older
    than the current catalogue.</p>
  </div>
</section>
<section class="wrap section">
  <p>If a link from a Zivon page brought you here, report it on the
  <a href="{{root}}contact/index.html">contact page</a> so the page that points at
  nothing can be fixed.</p>
  <p><a class="btn btn-ink" href="{{root}}index.html">Back to courses</a>
  <a class="btn btn-ghost" href="{{root}}catalogue/index.html">Open the catalogue</a></p>
</section>
"""
    write_page(
        "404.html",
        page(
            "Page not found — Zivon",
            body,
            body_class="page-404",
            description="This page is not in the Zivon catalogue.",
        ),
    )


def build_locale_hubs() -> None:
    for locale in ("hi", "hi-Latn"):
        name = LOCALE_NAMES[locale]
        topics = [t for t in CATALOGUE["topics"] if locale in t["languages"]["available"]]
        cards = "".join(chapter_card(t, locale, compact=True) for t in topics)
        body = f"""
<section class="page-hero bleed field field-leaf">
  <div class="wrap" lang="{LOCALE_LANG[locale]}">
    <p class="kicker kicker-light">Zivon · {esc(name)}</p>
    <h1 class="display-xl">{'पाठ्यक्रम' if locale == 'hi' else 'Courses'}<br><em>{'(Courses)' if locale == 'hi' else '(Paathyakram)'}</em></h1>
    <p class="page-hero-lede">{'हर प्रकाशित अध्याय खुला है। कोई खाता ज़रूरी नहीं।' if locale == 'hi' else 'Har published chapter khula hai. Koi account zaroori nahi.'}</p>
  </div>
</section>
<section class="wrap section" lang="{LOCALE_LANG[locale]}">
  <div class="notice-strip">
    <p>{'इस भाषा के पुराने पृष्ठ पर लिखा था: “No topics published yet.” नीचे अब उपलब्ध अध्याय हैं।' if locale == 'hi' else 'Is bhasha ke purane page par likha tha: “No topics published yet.” Neeche ab uplabdh chapters hain.'}</p>
  </div>
  <h2>{'उपलब्ध अध्याय' if locale == 'hi' else 'Uplabdh chapters'}</h2>
  <div class="chapter-list">{cards}</div>
  <p class="small-note">{'Zivon कंटेंट फ़ैक्टरी द्वारा निर्मित। स्रोत कोर्स इंडेक्स में सूचीबद्ध हैं।' if locale == 'hi' else 'Zivon content factory dwara nirmit. Sources course index mein listed hain.'}</p>
</section>
"""
        write_page(
            f"{locale}/index.html",
            page(
                f"Courses ({name}) - Zivon",
                body,
                lang=locale,
                body_class=f"page-locale page-locale-{locale}",
                depth=1,
            ),
        )
        for cls in CLASSES:
            items = [t for t in class_topics(cls) if locale in t["languages"]["available"]]
            cards = "".join(chapter_card(t, locale, compact=True) for t in items)
            if not items:
                cards = (
                    f"<p class='empty-note'>{'इस कक्षा के लिए अभी कोई अध्याय प्रकाशित नहीं है।' if locale == 'hi' else 'Is class ke liye abhi koi chapter publish nahi hai.'}</p>"
                )
            body = f"""
<section class="page-hero bleed field field-{FIELD_COLOURS[cls % 5]}">
  <div class="wrap" lang="{LOCALE_LANG[locale]}">
    <p class="kicker kicker-light">{esc(name)} · Class {cls} · Physics</p>
    <h1 class="display-l">Class {cls} {'भौतिकी' if locale == 'hi' else 'Physics'}</h1>
    <p class="page-hero-lede">{'हर अध्याय अंग्रेज़ी, हिन्दी और Hinglish में उपलब्ध है जहाँ पाठ प्रकाशित है।' if locale == 'hi' else 'Har chapter English, Hindi aur Hinglish mein uplabdh hai jahan lesson published hai.'}</p>
  </div>
</section>
<section class="wrap section" lang="{LOCALE_LANG[locale]}">
  <h2>{'अध्याय' if locale == 'hi' else 'Chapters'}</h2>
  <div class="chapter-list">{cards}</div>
</section>
"""
            write_page(
                f"{locale}/class-{cls}-physics/index.html",
                page(
                    f"Class {cls} Physics ({name}) - Zivon",
                    body,
                    lang=locale,
                    body_class=f"page-locale page-locale-{locale}",
                    depth=2,
                ),
            )


def build_sitemap() -> None:
    all_pages = sorted(
        str(p.relative_to(DIST)) for p in DIST.rglob("*.html")
    )
    groups: dict[str, list[str]] = {}
    for rel in all_pages:
        top = rel.split("/")[0] if "/" in rel else "root"
        groups.setdefault(top, []).append(rel)
    rows = ""
    for top in sorted(groups):
        label = "Top level" if top == "root" else top
        rows += f"<h2>{esc(label)}</h2><ul class='sitemap-list'>"
        for rel in groups[top]:
            rows += (
                f'<li><a href="{{root}}{rel}">{esc(rel)}</a></li>'
            )
        rows += "</ul>"
    body = f"""
<section class="page-hero bleed field field-saffron">
  <div class="wrap"><p class="kicker">Site map</p>
  <h1 class="display-l">Every page,<br><em>listed.</em></h1>
  <p class="page-hero-lede">A plain index of the static build. Nothing is hidden
  behind a dead link.</p></div>
</section>
<section class="wrap section sitemap">{rows}</section>
"""
    write_page(
        "sitemap.html",
        page("Site map — Zivon", body, body_class="page-sitemap"),
    )
    xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for rel in all_pages:
        xml.append(f"  <url><loc>/{esc(rel)}</loc></url>")
    xml.append("</urlset>")
    (DIST / "sitemap.xml").write_text("\n".join(xml) + "\n", encoding="utf-8")


def first_paragraph(i18n: dict) -> str:
    for block in i18n["blocks"]:
        if block["type"] == "text":
            paras = block["spec"].get("paragraphs") or []
            if paras:
                return paras[0]
    return i18n["lesson"].get("title", "")


def split_sentence(text: str, limit: int = 190) -> str:
    """First sentence or two, cut on a word boundary."""
    text = re.sub(r"\s+", " ", text).strip()
    match = re.match(r"(.+?[.!?])\s", text)
    candidate = match.group(1) if match else text
    if len(candidate) > limit:
        candidate = candidate[:limit].rsplit(" ", 1)[0] + "…"
    return candidate


def audio_button(entry: dict, label: str = "Listen") -> str:
    href = "{root}" + entry["path"]
    return f"""
<span class="audio-slot">
  <button class="audio-btn" type="button" data-audio="{esc(href)}"
          aria-label="Play narration for this block">
    <span class="audio-icon" aria-hidden="true">▶</span>
    <span class="audio-label">{esc(label)}</span>
  </button>
  <noscript><a href="{esc(href)}">Narration audio</a></noscript>
</span>"""


def render_block(block: dict, ctx: dict) -> str:
    kind = block["type"]
    spec = block.get("spec") or {}
    ui = ctx["ui"]
    audio = ""
    if block["id"] in ctx["narration"]:
        audio = audio_button(ctx["narration"][block["id"]], ctx.get("listen_label", "Listen"))

    if kind == "text":
        paras = spec.get("paragraphs") or []
        inner = "".join(f"<p>{esc(p)}</p>" for p in paras)
        return f"""
<article class="block block-text" id="{esc(block['id'])}" data-block-id="{esc(block['id'])}" data-block-type="text">
  <div class="block-body prose-lesson">{inner}</div>
  {audio}
</article>"""

    if kind == "diagram":
        count = ctx["counts"].get("diagram", 0) + 1
        ctx["counts"]["diagram"] = count
        svg = spec.get("svg", "")
        # The inline SVG is trusted repository content. Make it responsive and
        # give it a role if it has none; never inject it inside text content.
        svg = svg.replace("<svg", '<svg class="lesson-svg"', 1)
        caption = spec.get("caption", "")
        head = svg.split(">", 1)[0]
        if "role=" not in head:
            svg = svg.replace('<svg class="lesson-svg"', '<svg class="lesson-svg" role="img"', 1)
        if "aria-label" not in head and caption:
            label = esc(caption if len(caption) <= 180 else caption[:177] + "…")
            svg = svg.replace('<svg class="lesson-svg"', f'<svg class="lesson-svg" aria-label="{label}"', 1)
        return f"""
<figure class="block block-diagram" id="{esc(block['id'])}" data-block-id="{esc(block['id'])}" data-block-type="diagram">
  <div class="diagram-frame">{svg}</div>
  <figcaption class="fig-caption"><span class="fig-num">Fig. {count}</span> {esc(caption)}</figcaption>
  {audio}
</figure>"""

    if kind == "check":
        count = ctx["counts"].get("check", 0) + 1
        ctx["counts"]["check"] = count
        total = ctx["totals"].get("checks", "")
        options = ""
        for idx, option in enumerate(spec.get("options") or []):
            letter = chr(65 + idx)
            correct = idx == spec.get("answer_index")
            options += f"""
<label class="check-option" data-correct="{'true' if correct else 'false'}">
  <input type="radio" name="{esc(block['id'])}" value="{idx}">
  <span class="option-letter" aria-hidden="true">{letter}</span>
  <span class="option-text">{esc(option)}</span>
</label>"""
        why = spec.get("explanation", "")
        expected = spec.get("expected_understanding", "")
        return f"""
<section class="block block-check" id="{esc(block['id'])}" data-block-id="{esc(block['id'])}" data-block-type="check" data-check>
  <div class="check-card">
    <div class="check-top">
      <p class="check-tag">{esc(ui.get('lesson.check.label', 'Check'))} {count:02d} <span>/ {esc(total)}</span></p>
      {audio}
    </div>
    <h3 class="check-q">{esc(spec.get('question', ''))}</h3>
    <form class="check-form" data-correct-msg="{esc(ui.get('lesson.check.correct', 'Correct.'))}"
      data-wrong-msg="{esc(ui.get('lesson.check.wrong', 'Not yet - try again.'))}"
      data-pick-msg="{esc(ui.get('lesson.check.pick_first', 'Pick an option first.'))}">
      <fieldset class="check-options">
        <legend class="sr-only">Choose one answer</legend>
        {options}
      </fieldset>
      <div class="check-actions">
        <button class="btn btn-ink check-submit" type="submit">{esc(ui.get('lesson.check.submit', 'Check'))}</button>
        <button class="btn btn-ghost check-why-btn" type="button" hidden>{esc(ui.get('lesson.check.why', 'Why?'))}</button>
      </div>
    </form>
    <p class="check-feedback" role="status" hidden></p>
    <div class="check-why" hidden>
      <p class="why-label">{esc(ui.get('lesson.check.why', 'Why?'))}</p>
      <p>{esc(why)}</p>
      {f'<p class="check-expected"><strong>What this checks:</strong> {esc(expected)}</p>' if expected else ''}
    </div>
  </div>
</section>"""

    if kind == "worked_example":
        count = ctx["counts"].get("worked_example", 0) + 1
        ctx["counts"]["worked_example"] = count
        total = ctx["totals"].get("worked_examples", "")
        steps = "".join(
            f"<li><h4>{esc(s.get('title', ''))}</h4><p>{esc(s.get('detail', ''))}</p></li>"
            for s in spec.get("steps") or []
        )
        return f"""
<article class="block block-worked" id="{esc(block['id'])}" data-block-id="{esc(block['id'])}" data-block-type="worked_example">
  <div class="worked-card">
    <div class="worked-top">
      <p class="worked-tag">{esc(ui.get('lesson.example.heading', 'Worked example'))} {count:02d} <span>/ {esc(total)}</span></p>
      {audio}
    </div>
    <p class="worked-problem">{esc(spec.get('problem', ''))}</p>
    <ol class="worked-steps">{steps}</ol>
    <p class="worked-answer"><span>{esc(ui.get('lesson.answer.label', 'Answer'))}</span> {esc(spec.get('answer', ''))}</p>
  </div>
</article>"""

    if kind == "reveal":
        count = ctx["counts"].get("reveal", 0) + 1
        ctx["counts"]["reveal"] = count
        steps = "".join(
            f"<li><h4>{esc(s.get('title', ''))}</h4><p>{esc(s.get('detail', ''))}</p></li>"
            for s in spec.get("steps") or []
        )
        return f"""
<details class="block block-reveal unfold" id="{esc(block['id'])}" data-block-id="{esc(block['id'])}" data-block-type="reveal">
  <summary>
    <span class="unfold-num" aria-hidden="true">{count:02d}</span>
    <span class="unfold-title">{esc(spec.get('title', ''))}</span>
    <span class="unfold-cue">Unfold <span aria-hidden="true">＋</span></span>
  </summary>
  <ol class="unfold-steps">{steps}</ol>
  {audio}
</details>"""

    if kind == "simulation":
        count = ctx["counts"].get("simulation", 0) + 1
        ctx["counts"]["simulation"] = count
        controls = ""
        for c in spec.get("controls") or []:
            cid = c["id"]
            controls += f"""
<div class="sim-control">
  <label for="sim-{esc(block['id'])}-{esc(cid)}">{esc(c['label'])}</label>
  <div class="sim-control-row">
    <input id="sim-{esc(block['id'])}-{esc(cid)}" type="range" min="{c['min']}" max="{c['max']}"
      step="{c['step']}" value="{c['initial']}" data-control="{esc(cid)}"
      data-initial="{c['initial']}">
    <output for="sim-{esc(block['id'])}-{esc(cid)}" data-output="{esc(cid)}">{c['initial']}</output>
  </div>
</div>"""
        return f"""
<figure class="block block-sim" id="{esc(block['id'])}" data-block-id="{esc(block['id'])}" data-block-type="simulation"
  data-sim data-sim-id="{esc(block['id'])}">
  <div class="sim-card">
    <div class="sim-top">
      <p class="sim-tag">Simulation {count:02d}</p>
      {audio}
    </div>
    <h3 class="sim-title">{esc(spec.get('title', ''))}</h3>
    <p class="sim-desc">{esc(spec.get('description', ''))}</p>
    <p class="sim-goal"><span>Goal</span> {esc(spec.get('learning_goal', ''))}</p>
    <div class="sim-body">
      <div class="sim-stage">
        <svg class="sim-plot" viewBox="0 0 420 280" role="img" aria-label="Live simulation readout"></svg>
        <dl class="sim-readout" aria-live="polite" data-sim-readout>
          <div><dt>Readout</dt><dd>Move a control to see the numbers.</dd></div>
        </dl>
      </div>
      <div class="sim-controls">{controls}</div>
    </div>
    <p class="sim-default"><span>Default behaviour</span> {esc(spec.get('default_behaviour', ''))}</p>
    <noscript><p class="small-note">The controls need JavaScript. The description,
    goal and default behaviour above still explain the simulation.</p></noscript>
  </div>
</figure>"""

    return f'<div class="block block-unknown" id="{esc(block["id"])}">Unsupported block type: {esc(kind)}</div>'


def lesson_language_switcher(topic: dict, locale: str) -> str:
    links = []
    for loc in LOCALES:
        if loc not in topic["languages"]["available"]:
            continue
        current = loc == locale
        links.append(
            f'<a href="{{root}}{lesson_url(topic, loc)}" lang="{LOCALE_LANG[loc]}"'
            f'{" aria-current=\"page\"" if current else ""}>{LOCALE_NAMES[loc]}</a>'
        )
    return (
        '<nav class="lang-switch" aria-label="Lesson language">'
        + "".join(links)
        + "</nav>"
    )


def build_lesson(topic: dict, locale: str) -> None:
    i18n = topic_i18n(topic, locale)
    manifest = topic_manifest(topic, locale)
    base = base_manifest(topic)
    lesson = i18n["lesson"]
    ui = i18n.get("ui_strings", {})
    counts = manifest.get("counts") or topic["counts"]
    narration = narration_map(topic, locale, manifest)
    field = field_for(topic)
    cls = topic["class"]
    chapter = topic.get("chapter") or {}
    chapter_no = topic.get("chapter_number") or ""
    title = lesson["title"]
    objectives = lesson.get("objectives") or []
    translation_status = (manifest.get("translation_status") or {}).get(locale) or {}
    fallback = translation_status.get("fallback_blocks") or i18n.get("fallback_blocks") or []
    badge = ui.get("lesson.trans.badge", "")
    untranslated = ui.get("lesson.untranslated.block_notice", "")

    sections_meta = manifest.get("sections") or []
    if not sections_meta:
        sections_meta = [{"id": s["id"], "title": s["title"]} for s in lesson.get("sections", [])]
    by_section: dict[str, list[dict]] = {}
    for block in i18n["blocks"]:
        by_section.setdefault(block.get("section_id", "sec-00"), []).append(block)

    ctx = {
        "ui": ui,
        "locale": locale,
        "narration": narration,
        "totals": {
            "checks": counts.get("checks", 0),
            "worked_examples": counts.get("worked_examples", 0),
            "diagrams": counts.get("diagrams", 0),
            "simulations": counts.get("simulations", 0),
            "reveals": counts.get("reveals", 0),
        },
        "counts": {},
        "listen_label": {"en": "Listen", "hi": "सुनें", "hi-Latn": "Suno"}.get(locale, "Listen"),
    }

    toc = "".join(
        f'<li><a href="#{esc(s["id"])}"><span class="toc-num">{i:02d}</span>'
        f'<span class="toc-title">{esc(s["title"])}</span>'
        f'<span class="toc-count">{len(by_section.get(s["id"], []))}</span></a></li>'
        for i, s in enumerate(sections_meta, 1)
    )

    sections_html = ""
    voice_inserted = False
    for i, sec in enumerate(sections_meta, 1):
        blocks = by_section.get(sec["id"], [])
        blocks_html = "".join(render_block(b, ctx) for b in blocks)
        voice = ""
        if not voice_inserted and blocks:
            reply = split_sentence(first_paragraph(i18n))
            words = VOICE_TEXT.get(locale, VOICE_TEXT["en"])
            sample = bubble(words["you"], esc(words["prompt"]), "you") + bubble(
                "Zivon", esc(reply), "zivon"
            )
            voice = voice_panel(sample, locale=locale)
            voice_inserted = True
        sections_html += f"""
<section class="lesson-section" id="{esc(sec['id'])}" data-section>
  <header class="lesson-sec-head">
    <p class="lesson-sec-num" aria-hidden="true">{i:02d}</p>
    <h2>{esc(sec['title'])}</h2>
    <p class="lesson-sec-count">{plural(len(blocks), 'block')}</p>
  </header>
  {blocks_html}
  {voice}
</section>"""

    objectives_html = "".join(f"<li>{esc(o)}</li>" for o in objectives)
    glossary = lesson.get("glossary") or []
    glossary_html = "".join(
        f"<div class=\"gloss-card\"><dt>{esc(g.get('term', ''))}</dt><dd>{esc(g.get('definition', ''))}</dd></div>"
        for g in glossary
    )
    sources = manifest.get("sources") or base.get("sources") or []
    sources_html = "".join(
        f"<li>{esc(s.get('title', s.get('id', '')))} <span>{esc(s.get('license', ''))}</span></li>"
        for s in sources
    )
    topics = CATALOGUE["topics"]
    pos = topics.index(topic)
    prev_t = topics[pos - 1] if pos > 0 else None
    next_t = topics[pos + 1] if pos < len(topics) - 1 else None
    prev_html = (
        f'<a class="pn-link pn-prev" href="{{root}}{lesson_url(prev_t, locale)}"><span>Previous chapter</span>'
        f'<strong>{esc(topic_title(prev_t, locale))}</strong></a>'
        if prev_t
        else '<span class="pn-empty">Start of the catalogue</span>'
    )
    next_html = (
        f'<a class="pn-link pn-next" href="{{root}}{lesson_url(next_t, locale)}"><span>Next chapter</span>'
        f'<strong>{esc(topic_title(next_t, locale))}</strong></a>'
        if next_t
        else '<span class="pn-empty">End of the catalogue</span>'
    )
    notice = ""
    if fallback:
        notice = f'<p class="lesson-notice">{esc(untranslated)} ({len(fallback)} blocks)</p>'
    elif i18n.get("status") not in ("verified", None) and locale != "en":
        notice = f'<p class="lesson-notice">{esc(untranslated)}</p>'

    body = f"""
<header class="lesson-hero field field-{field} bleed">
  <div class="wrap">
    <p class="kicker kicker-light">Chapter {chapter_no} · Class {cls} Physics · {esc(chapter.get('book', 'NCERT'))}</p>
    <p class="lesson-bignum" aria-hidden="true">{int(chapter_no) if str(chapter_no).isdigit() else chapter_no:02d}</p>
    <h1 class="lesson-title">{esc(title)}</h1>
    <p class="lesson-chapter-name">{esc(chapter.get('title', topic['lesson_title']))}</p>
    <div class="lesson-head-row">
      {lesson_language_switcher(topic, locale)}
      <span class="badge badge-cream" lang="{LOCALE_LANG[locale]}">{esc(badge)}</span>
      <span class="badge badge-line">{len(i18n['blocks'])} blocks · {esc(counts.get('checks', 0))} checks</span>
    </div>
    {notice}
  </div>
</header>

<div class="lesson-shell wrap">
  <nav class="lesson-toc" aria-label="Chapter contents">
    <p class="toc-head">In this chapter</p>
    <ol>{toc}</ol>
    <p class="toc-foot"><a href="#lesson-end">Glossary &amp; sources ↓</a></p>
  </nav>
  <article class="lesson-article">
    <section class="objectives-card" aria-labelledby="objectives-head">
      <h2 id="objectives-head">{esc(ui.get('lesson.objectives.heading', 'After this lesson you can:'))}</h2>
      <ul>{objectives_html}</ul>
    </section>
    {sections_html}
    <footer class="lesson-end" id="lesson-end">
      <section class="glossary" aria-labelledby="glossary-head">
        <h2 id="glossary-head">{esc(ui.get('lesson.glossary.heading', 'Glossary'))}</h2>
        <dl class="gloss-grid">{glossary_html}</dl>
      </section>
      <section class="sources" aria-labelledby="sources-head">
        <h2 id="sources-head">Sources</h2>
        <ul>{sources_html}</ul>
        <p class="small-note">{esc(ui.get('lesson.sources.footer', 'Sources are listed in the course index.'))}</p>
      </section>
      <nav class="prev-next" aria-label="Previous and next chapter">
        {prev_html}{next_html}
      </nav>
      <p class="lesson-report"><a href="{{root}}contact/index.html">Report a problem with this page →</a>
      <a href="{{root}}class-{cls}-physics/index.html">All Class {cls} chapters</a></p>
    </footer>
  </article>
</div>
"""
    write_page(
        lesson_url(topic, locale),
        page(
            f"{title} — Zivon",
            body,
            lang=locale,
            description=f"{topic['lesson_title']} · Class {cls} Physics lesson in {LOCALE_NAMES[locale]}.",
            body_class=f"page-lesson lesson-{field} locale-{locale}",
            depth=4,
        ),
    )


def build_lessons() -> None:
    for topic in CATALOGUE["topics"]:
        for locale in LOCALES:
            build_lesson(topic, locale)


def json_script(element_id: str, data) -> str:
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    return f'<script type="application/json" id="{element_id}">{payload}</script>'


def collect_questions(count: int = 5, *, locale: str = "en", lesson_limit: int | None = None) -> list[dict]:
    out = []
    topics = CATALOGUE["topics"][: lesson_limit or len(CATALOGUE["topics"])]
    for topic in topics:
        i18n = topic_i18n(topic, locale)
        for block in i18n["blocks"]:
            if block["type"] != "check":
                continue
            spec = block["spec"]
            out.append(
                {
                    "id": f"{topic['lesson_id']}-{block['id']}",
                    "lesson": topic["title"],
                    "lessonUrl": lesson_url(topic, locale),
                    "block": block["id"],
                    "question": spec["question"],
                    "options": spec.get("options") or [],
                    "answer": spec.get("answer_index", 0),
                    "explanation": spec.get("explanation", ""),
                }
            )
            if len(out) >= count:
                return out
    return out


def app_hero(kicker: str, title: str, lede: str, field: str, tag: str) -> str:
    light = field not in ("saffron",)
    return f"""
<section class="page-hero bleed field field-{field} app-hero">
  <div class="wrap">
    <p class="kicker {'kicker-light' if light else ''}">{esc(kicker)}</p>
    <h1 class="display-xl">{title}</h1>
    <p class="page-hero-lede">{esc(lede)}</p>
    {sticker(tag, 'cream' if light else 'ink', 'sticker-tilt')}
  </div>
</section>"""


def demo_notice(text: str) -> str:
    return f'<p class="demo-notice"><span>Demo</span> {esc(text)}</p>'


def build_practice() -> None:
    questions = collect_questions(5, lesson_limit=3)
    static = "".join(
        f"<details class='static-q'><summary>{i:02d} · {esc(q['question'])}</summary>"
        f"<p class='static-lesson'>{esc(q['lesson'])} · {esc(q['block'])}</p>"
        f"<p><strong>Answer:</strong> {esc(q['options'][q['answer']])}</p>"
        f"<p>{esc(q['explanation'])}</p></details>"
        for i, q in enumerate(questions, 1)
    )
    body = f"""
{app_hero("Study tool · Practice", "A drill,<br><em>as a quest.</em>", "Five questions, one at a time, with the reasoning named after each answer. This preview runs the drill in your browser; progress is not saved.", "clay", "demo drill")}
<section class="wrap section app-shell">
  {demo_notice("Questions are real checks from live lessons. Answers are graded in your browser. There is no account, no saved streak and no server call.")}
  <div class="mode-row" role="list">
    <div class="mode-card is-on" role="listitem"><p class="mode-tag">Chapter drill</p><h2>5 questions</h2><p>Mixed from three live chapters.</p><p class="mode-state">Open in this demo</p></div>
    <div class="mode-card" role="listitem"><p class="mode-tag">Daily 5</p><h2>Daily 5</h2><p>One small set a day, tuned to what you missed.</p><p class="mode-state">Needs accounts · not built</p></div>
    <div class="mode-card" role="listitem"><p class="mode-tag">Weak topics</p><h2>Weak-topic drill</h2><p>Questions from the ideas you keep missing.</p><p class="mode-state">Needs accounts · not built</p></div>
  </div>

  <div class="quest" data-practice>
    <div class="quest-head">
      <p class="quest-label">Quest · chapter drill</p>
      <p class="quest-progress" data-practice-progress>Question 1 of {len(questions)}</p>
      <div class="quest-pips" data-practice-pips aria-hidden="true">{''.join('<span></span>' for _ in questions)}</div>
    </div>
    <div data-practice-stage>
      <noscript><p>This drill needs JavaScript. The same questions, with answers, are listed below.</p></noscript>
    </div>
    <div class="quest-done" data-practice-done hidden>
      <p class="quest-done-num" data-practice-score>0 / 5</p>
      <h2>Drill complete.</h2>
      <p>Nothing was saved. A real practice session would keep the streak and the mistakes for the next set; this demo forgets them on reload.</p>
      <button class="btn btn-ink" type="button" data-practice-restart>Run it again</button>
    </div>
  </div>

  <section class="static-questions">
    <h2>Without JavaScript</h2>
    <p>The same questions, answers and reasoning, as plain pages:</p>
    {static}
  </section>
</section>
{json_script('practice-data', questions)}
"""
    write_page(
        "app/practice/index.html",
        page(
            "Practice — Zivon",
            body,
            body_class="page-app page-practice",
            depth=2,
            description="A five-question Zivon practice drill demo built from real lesson checks.",
        ),
    )


def build_speaking() -> None:
    topic = CATALOGUE["topics"][4]
    i18n = topic_i18n(topic, "en")
    worked = next((b for b in i18n["blocks"] if b["type"] == "worked_example"), None)
    prompt = worked["spec"]["problem"] if worked else "Explain what net force means."
    sample = (
        bubble("You", "I would explain it like this: “Net force is the one force left after we add all the forces on an object. If two forces point the same way we add them; if they oppose we subtract.”", "you")
        + bubble("Coach (scripted)", "Good start. Name the direction too, and say what happens when the net force is zero. Could you add that?", "zivon")
    )
    body = f"""
{app_hero("Study tool · Speaking", "Say it<br><em>out loud.</em>", "Explain a physics idea in your own words. The real product listens, transcribes and gives rubric feedback; this preview does not open a microphone.", "pink", "no mic in preview")}
<section class="wrap section app-shell">
  {demo_notice("No microphone is opened on this page. The orb shows its real states and the transcript below is a clearly labelled scripted sample, not a live answer.")}
  <div class="speaking-stage">
    {voice_panel(sample, label="Scripted explanation sample")}
    <div class="speaking-prompt paper-card">
      <p class="kicker">Prompt · explain back</p>
      <h2>{esc(prompt)}</h2>
      <p class="small-note">From {esc(topic['title'])} · {esc(worked['id'] if worked else '')}</p>
      <div class="self-check" role="group" aria-label="Self check">
        <p class="self-check-head">When the real feedback arrives, you also mark yourself:</p>
        <button type="button" class="chip">Explained fully</button>
        <button type="button" class="chip">Missed a part</button>
        <button type="button" class="chip">Practise again</button>
        <p class="action-status" role="status" data-self-check-status></p>
      </div>
    </div>
  </div>
  <section class="rubric">
    <h2>What the real feedback measures</h2>
    <div class="rubric-grid">
      <div><p class="rubric-band">Understanding</p><p>Did the explanation name the idea and its condition, not just the formula?</p></div>
      <div><p class="rubric-band">Completeness</p><p>Was every part of the prompt answered?</p></div>
      <div><p class="rubric-band">Clarity</p><p>Could a classmate follow it once, without the diagram?</p></div>
    </div>
    <p class="small-note">Bands are the design; scores are not generated in this preview. Nothing here is a real assessment.</p>
  </section>
  <section class="privacy-strip">
    <h2>When the voice tutor ships</h2>
    <ul class="plain-list">
      <li>Raw audio is not kept: it is streamed for transcription and dropped.</li>
      <li>The transcript is kept 7 days server-side and can be deleted.</li>
      <li>The microphone stays off until you consent on this device.</li>
    </ul>
    <a class="arrow-link" href="{{root}}privacy/index.html">Read the data summary →</a>
  </section>
</section>
"""
    write_page(
        "app/speaking/index.html",
        page(
            "Speaking — Zivon",
            body,
            body_class="page-app page-speaking",
            depth=2,
            description="A Zivon explain-back speaking demo with the companion orb and an honest scripted sample.",
        ),
    )


def build_tests() -> None:
    questions = collect_questions(5, lesson_limit=4)
    body = f"""
{app_hero("Study tool · Tests", "Bold exam cards,<br><em>honest states.</em>", "A chapter test, a paper you compose yourself, and the exam series. Only the demo chapter test is open here.", "indigo", "one runner")}
<section class="wrap section app-shell">
  {demo_notice("This is a demo runner with real lesson checks. There is no account, no score history and no exam-pattern paper in this build.")}
  <div class="test-grid">
    <article class="test-card field-indigo">
      <p class="test-tag">Chapter test · demo</p>
      <h2>Mixed chapters</h2>
      <p>5 questions · timer in the runner · review after submit</p>
      <a class="btn btn-cream" href="{{root}}app/tests/runner/index.html">Open the runner</a>
    </article>
    <article class="test-card test-card-muted">
      <p class="test-tag">Custom paper</p>
      <h2>Compose your own</h2>
      <p>Choose chapters, count, difficulty and duration.</p>
      <p class="test-state">Needs accounts · not built</p>
    </article>
    <article class="test-card test-card-muted">
      <p class="test-tag">Exam series</p>
      <h2>Series papers</h2>
      <p>Six series with live, pending and disabled states once the catalogue opens.</p>
      <p class="test-state">Not built</p>
    </article>
  </div>
  <section class="history-table">
    <h2>Attempt history</h2>
    <div class="table-wrap"><table class="data-table">
      <caption>Empty in this preview</caption>
      <thead><tr><th scope="col">Paper</th><th scope="col">Score</th><th scope="col">When</th><th scope="col">Review</th></tr></thead>
      <tbody><tr><td colspan="4" class="table-empty">No attempts yet. The runner does not save results.</td></tr></tbody>
    </table></div>
  </section>
</section>
{json_script('test-data', questions)}
"""
    write_page(
        "app/tests/index.html",
        page("Tests — Zivon", body, body_class="page-app page-tests", depth=2,
             description="Zivon tests demo: chapter test runner, custom paper and series states."),
    )

    runner = f"""
{app_hero("Tests · Runner", "Chapter test.<br><em>Demo paper.</em>", "Five questions from live lessons. Flag what you want to revisit, submit once, then read the review.", "indigo", "5 questions")}
<section class="wrap section app-shell">
  {demo_notice("A preview runner: answers are graded in the browser and nothing is submitted to a server.")}
  <div class="test-runner" data-test-runner>
    <div class="runner-head">
      <p class="runner-title">Mixed chapters · demo</p>
      <p class="runner-clock" data-test-clock aria-live="off">00:00</p>
      <p class="runner-count" data-test-count>1 / 5</p>
    </div>
    <div class="runner-body">
      <div class="runner-main" data-test-stage></div>
      <nav class="runner-palette" aria-label="Question palette">
        <p class="palette-head">Questions</p>
        <div class="palette-grid" data-test-palette></div>
        <button class="btn btn-hot" type="button" data-test-submit>Submit paper</button>
        <p class="small-note">Unanswered questions count as skipped.</p>
      </nav>
    </div>
    <div class="runner-review" data-test-review hidden></div>
  </div>
</section>
{json_script('runner-data', questions)}
"""
    write_page(
        "app/tests/runner/index.html",
        page("Test runner — Zivon", runner, body_class="page-app page-runner", depth=3,
             description="A Zivon demo chapter-test runner with palette, flag and review."),
    )


def progress_rows() -> list[tuple[dict, int, str]]:
    demo = [72, 48, 61, 35, 80, 22, 55, 40, 18, 64]
    return [(t, demo[i % len(demo)], FIELD_COLOURS[i % 5]) for i, t in enumerate(CATALOGUE["topics"])]


def build_progress() -> None:
    rows = progress_rows()
    nodes = "".join(
        f"""<li class="map-node field-{field}">
  <a href="{{root}}{lesson_url(t, 'en')}">
    <span class="map-class">Class {t['class']}</span>
    <span class="map-title">{esc(t['title'])}</span>
    <span class="map-bar"><span style="--pct:{pct}%"></span></span>
    <span class="map-pct">{pct}%</span>
  </a>
</li>"""
        for t, pct, field in rows
    )
    body = f"""
{app_hero("Study tool · Progress", "Your story,<br><em>as a map.</em>", "Where you are, what you finished, and what to read next. In this preview the map is filled with labelled demo progress.", "teal", "demo progress")}
<section class="wrap section app-shell">
  {demo_notice("No real learner data is shown. The percentages are demo fixtures; the chapters are real.")}
  <div class="progress-stats">
    <div><p class="stat-num">3</p><p class="stat-label">chapters started</p></div>
    <div><p class="stat-num">1</p><p class="stat-label">chapter finished</p></div>
    <div><p class="stat-num">12</p><p class="stat-label">checks answered</p></div>
    <div><a class="stat-link" href="{{root}}app/progress/swot/index.html">Open SWOT →</a><p class="stat-label">four quadrants, explained</p></div>
  </div>
  <h2 class="shelf-head">Chapter map</h2>
  <ol class="story-map">{nodes}</ol>
  <p class="small-note">Progress would sync across devices once accounts exist. Today there is no account and no saved progress.</p>
</section>
"""
    write_page(
        "app/progress/index.html",
        page("Progress — Zivon", body, body_class="page-app page-progress", depth=2,
             description="A Zivon progress story map (demo data) plus the SWOT page."),
    )

    quadrants = [
        (
            "Strengths",
            "What you already answer correctly, consistently.",
            ["Force and motion checks · 9 of 10", "Light reflection · steady"],
            "strong",
        ),
        (
            "Weaknesses",
            "Where the same idea keeps slipping.",
            ["Parallel resistance · 3 misses", "Unit conversion · 2 misses"],
            "weak",
        ),
        (
            "Opportunities",
            "Chapters you have not opened that build on what you know.",
            ["Motion in a Plane · not started", "Units and Measurement · not started"],
            "open",
        ),
        (
            "Threats",
            "Habits that would cost marks if left alone.",
            ["Skipping the ‘why’ after a wrong check", "Guessing without reading the diagram"],
            "risk",
        ),
    ]
    quad_html = "".join(
        f"""<section class="quad quad-{kind}">
  <p class="quad-letter" aria-hidden="true">{title[0]}</p>
  <h2>{title}</h2><p class="quad-def">{defn}</p>
  <ul>{''.join(f'<li>{esc(item)}</li>' for item in items)}</ul>
</section>"""
        for title, defn, items, kind in quadrants
    )
    body = f"""
{app_hero("Progress · SWOT", "Four quadrants,<br><em>one next step.</em>", "Strengths, Weaknesses, Opportunities and Threats, drawn from what you answered and what you have not opened.", "clay", "demo data")}
<section class="wrap section app-shell">
  {demo_notice("The SWOT computation needs a signed-in learner. This page shows the layout with clearly labelled demo entries.")}
  <div class="swot-grid">{quad_html}</div>
  <section class="swot-explain">
    <h2>How the real SWOT is built</h2>
    <p>The backend reads your practice and test history and the catalogue, then separates what you know (S), what you miss (W), what is open to you next (O) and what could hurt you if ignored (T). It is a study snapshot, not a personality test, and it never leaves your account for a parent view, ad or leaderboard.</p>
    <p class="small-note">Enough data is required before a quadrant is rated; the real page says when it has too little.</p>
  </section>
</section>
"""
    write_page(
        "app/progress/swot/index.html",
        page("SWOT — Zivon", body, body_class="page-app page-swot", depth=3,
             description="The Zivon SWOT four-quadrant study snapshot (demo layout)."),
    )


def build_settings() -> None:
    body = f"""
{app_hero("Study tool · Settings", "Simple cards.<br><em>Real switches.</em>", "Language, motion, local data. The motion switch and the data wipe work on this device; account settings wait for accounts.", "leaf", "works locally")}
<section class="wrap section app-shell">
  <div class="settings-grid">
    <section class="setting-card">
      <h2>Language</h2>
      <p>The lesson language is chosen on each lesson; these hubs are the same choice at site level.</p>
      <div class="lang-switch lang-switch-static">
        <a href="{{root}}index.html" lang="en" aria-current="true">English</a>
        <a href="{{root}}hi/index.html" lang="hi">हिन्दी</a>
        <a href="{{root}}hi-Latn/index.html" lang="hi-Latn">Hinglish</a>
      </div>
    </section>
    <section class="setting-card">
      <h2>Motion</h2>
      <p>Reduce the storybook transitions and stop the marquee. Follows your system setting by default.</p>
      <label class="switch-row" for="motion-toggle"><span>Reduce motion</span>
      <input id="motion-toggle" type="checkbox" role="switch" data-motion-toggle></label>
      <p class="action-status" role="status" data-motion-status>Following the system setting.</p>
    </section>
    <section class="setting-card">
      <h2>Voice &amp; data</h2>
      <p>The microphone is never opened in this preview. When voice ships: consent first, raw audio dropped, transcript kept 7 days.</p>
      <a class="arrow-link" href="{{root}}privacy/index.html">Read the data summary →</a>
    </section>
    <section class="setting-card">
      <h2>Local data</h2>
      <p>These pages keep only your motion choice in this browser. Clear it any time.</p>
      <button class="btn btn-ink" type="button" data-clear-local>Clear local data</button>
      <p class="action-status" role="status" data-local-status>Nothing stored yet.</p>
    </section>
    <section class="setting-card setting-muted">
      <h2>Account</h2>
      <p>Profile, password, devices, export and delete.</p>
      <p class="setting-state">Not built · accounts are a later wave</p>
    </section>
    <section class="setting-card setting-muted">
      <h2>Consent</h2>
      <p>Voice consent is per device and off by default.</p>
      <p class="setting-state">Not available in this preview</p>
    </section>
  </div>
</section>
"""
    write_page(
        "app/settings/index.html",
        page("Settings — Zivon", body, body_class="page-app page-settings", depth=2,
             description="Zivon settings: language, motion, local data and honest account states."),
    )


def build_path() -> None:
    topics = CATALOGUE["topics"]
    nodes = "".join(
        f"""<li class="path-node {'is-next' if i == 2 else ''} field-{FIELD_COLOURS[i % 5]}" data-path-node data-tags="{'force motion' if t['class'] == 9 else ('electricity light' if t['class'] == 10 else 'motion units laws')}">
  <span class="path-step">{i + 1:02d}</span>
  <span class="path-body"><span class="path-class">Class {t['class']}</span>
  <a href="{{root}}{lesson_url(t, 'en')}">{esc(t['title'])}</a>
  <span class="path-note">{'Next up · builds on your last drill' if i == 2 else ('Read next' if i < 2 else 'Later in the path')}</span></span>
  {'<span class="path-badge">Next</span>' if i == 2 else ''}
</li>"""
        for i, t in enumerate(topics)
    )
    body = f"""
{app_hero("Study tool · Your path", "One path,<br><em>your order.</em>", "A map of what to read next, shaped by your interests and what you have already opened. In this preview the ordering rule is simple and visible.", "saffron", "rule-based demo")}
<section class="wrap section app-shell">
  {demo_notice("No model and no learner history: pick an interest and the path re-orders with a visible, rule-based sort. Nothing is saved.")}
  <div class="interest-row" role="group" aria-label="Interests">
    <p class="interest-head">What do you want to work on?</p>
    <button class="chip is-on" type="button" data-path-filter="all" aria-pressed="true">Everything</button>
    <button class="chip" type="button" data-path-filter="force" aria-pressed="false">Forces</button>
    <button class="chip" type="button" data-path-filter="motion" aria-pressed="false">Motion</button>
    <button class="chip" type="button" data-path-filter="electricity" aria-pressed="false">Electricity</button>
    <button class="chip" type="button" data-path-filter="light" aria-pressed="false">Light</button>
  </div>
  <ol class="path-map" data-path-map>{nodes}</ol>
  <p class="small-note">A real personalised path would use practice history and the SWOT snapshot, with the student able to inspect and change the order.</p>
</section>
"""
    write_page(
        "app/path/index.html",
        page("Your path — Zivon", body, body_class="page-app page-path", depth=2,
             description="Zivon personalised learning as a visible, rule-based path map (demo)."),
    )


def prepare_dist() -> None:
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True)
    shutil.copytree(ASSETS, DIST / "assets")
    audio = FRONTEND / "audio"
    if audio.exists():
        os.symlink(os.path.relpath(audio, DIST), DIST / "audio")


def build_all() -> None:
    global CATALOGUE
    CATALOGUE = load_catalogue()
    prepare_dist()
    build_index()
    build_catalogue()
    for cls in CLASSES:
        build_class_page(cls)
    build_about()
    build_method()
    build_pricing()
    build_privacy()
    build_terms()
    build_contact()
    build_status()
    build_404()
    build_locale_hubs()
    build_lessons()
    build_practice()
    build_speaking()
    build_tests()
    build_progress()
    build_settings()
    build_path()
    build_admin()
    build_sitemap()


def build_admin() -> None:
    topics = CATALOGUE["topics"]
    totals = {
        "lessons": len(topics),
        "lesson_pages": len(topics) * len(LOCALES),
        "blocks": sum(t["counts"]["lesson_blocks"] for t in topics),
        "checks": sum(t["counts"]["checks"] for t in topics),
        "worked": sum(t["counts"]["worked_examples"] for t in topics),
        "diagrams": sum(t["counts"]["diagrams"] for t in topics),
        "sims": sum(t["counts"]["simulations"] for t in topics),
        "reveals": sum(t["counts"]["reveals"] for t in topics),
    }
    audio = audio_stats()
    pages = len(list(DIST.rglob("*.html")))
    rows = ""
    for t in topics:
        m = base_manifest(t)
        narr = (m.get("narration") or {}).get("blocks") or {}
        rows += (
            f"<tr data-admin-row data-search=\"{esc((t['title'] + ' class ' + str(t['class'])).lower())}\">"
            f"<td>{esc(t['title'])}</td><td>{t['class']}</td>"
            f"<td>{t['counts']['lesson_blocks']}</td><td>{t['counts']['checks']}</td>"
            f"<td>{t['counts']['simulations']}</td>"
            f"<td>{len(narr)}</td>"
            f"<td><span class=\"status-pill status-live\">live</span></td></tr>"
        )
    trans_rows = ""
    for t in topics:
        for loc in LOCALES:
            i18n = topic_i18n(t, loc)
            status = i18n.get("status", "unknown")
            alias = {"en": "english", "hi": "hindi हिन्दी", "hi-Latn": "hinglish hi-latn"}[loc]
            trans_rows += (
                f"<tr data-admin-row data-search=\"{esc((t['title'] + ' ' + loc + ' ' + alias).lower())}\">"
                f"<td>{esc(t['title'])}</td><td>{esc(LOCALE_NAMES[loc])}</td>"
                f"<td>{len(i18n['blocks'])}</td>"
                f"<td><span class=\"status-pill status-{esc(status)}\">{esc(status)}</span></td>"
                f"<td>{len(i18n.get('fallback_blocks') or [])}</td></tr>"
            )
    body = f"""
<section class="page-hero bleed field field-indigo app-hero">
  <div class="wrap">
    <p class="kicker kicker-light">Studio · Admin</p>
    <h1 class="display-l">The studio,<br><em>in plain sight.</em></h1>
    <p class="page-hero-lede">A read-only sketch of the operational view: what is published, what is translated, what has narration. The real admin is authenticated and quiet; this one is a static demo of its shape.</p>
    {sticker("read-only demo", "cream", "sticker-tilt")}
  </div>
</section>
<section class="wrap section admin-shell">
  {demo_notice("Every number below is generated from this build's real content files. There are no users, sessions, credits or runs on this page because no server is connected.")}
  <div class="admin-stats">
    <div><p class="stat-num">{totals['lessons']}</p><p class="stat-label">lessons</p></div>
    <div><p class="stat-num">{totals['lesson_pages']}</p><p class="stat-label">lesson-locale pages</p></div>
    <div><p class="stat-num">{totals['blocks']}</p><p class="stat-label">blocks per locale</p></div>
    <div><p class="stat-num">{audio['files']}</p><p class="stat-label">narration files</p></div>
    <div><p class="stat-num">{pages}+</p><p class="stat-label">HTML pages in this build</p></div>
  </div>
  <div class="admin-toolbar">
    <label for="admin-filter">Filter both tables</label>
    <input id="admin-filter" type="search" data-admin-filter placeholder="Class 10, Hindi, electricity…">
    <p class="action-status" role="status" data-admin-status>Showing all rows.</p>
  </div>
  <section class="admin-table-block">
    <div class="admin-table-head"><h2>Lessons</h2><p>Published lesson files and their narration coverage.</p></div>
    <div class="table-wrap"><table class="data-table">
      <caption>Lesson inventory</caption>
      <thead><tr><th scope="col">Lesson</th><th scope="col">Class</th><th scope="col">Blocks</th><th scope="col">Checks</th><th scope="col">Sims</th><th scope="col">Audio blocks</th><th scope="col">State</th></tr></thead>
      <tbody>{rows}</tbody>
    </table></div>
  </section>
  <section class="admin-table-block">
    <div class="admin-table-head"><h2>Translations</h2><p>One row per lesson and locale, from the i18n JSON status.</p></div>
    <div class="table-wrap"><table class="data-table">
      <caption>Translation status</caption>
      <thead><tr><th scope="col">Lesson</th><th scope="col">Locale</th><th scope="col">Blocks</th><th scope="col">Status</th><th scope="col">Fallbacks</th></tr></thead>
      <tbody>{trans_rows}</tbody>
    </table></div>
  </section>
  <section class="admin-note">
    <h2>What the real studio adds</h2>
    <p>Auth and roles, generation runs with logs, guard and credit controls, audit history, and report triage. Those are server concerns; this page deliberately does not invent them.</p>
  </section>
</section>
"""
    write_page(
        "admin/index.html",
        page("Studio — Zivon", body, body_class="page-admin", depth=1,
             description="A read-only Zivon studio demo with real build statistics and translation tables."),
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Build the Katha static site into site/dist/")
    parser.add_argument("--quiet", action="store_true", help="Only print the summary")
    args = parser.parse_args()
    build_all()
    pages = len(list(DIST.rglob("*.html")))
    lessons = len(CATALOGUE["topics"]) * len(LOCALES)
    blocks = sum(len(topic_i18n(t, 'en')["blocks"]) for t in CATALOGUE["topics"])
    print(f"Katha built: {pages} HTML pages · {lessons} lesson-locale pages · {blocks} blocks per locale")
    print(f"Output: {DIST}")
    print("Preview: python3 -m http.server 8000 --directory site/dist")


if __name__ == "__main__":
    main()

