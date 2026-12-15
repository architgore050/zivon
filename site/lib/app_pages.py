"""Workbench surfaces: practice, speaking, tests, progress, settings, admin.

Every surface is honest about what is real in a static preview. Real content
comes from the published lessons; anything invented for the preview is a
labelled demo fixture, never presented as a real user or a live service.
"""
from __future__ import annotations

import json
from pathlib import Path

from .data import LOCALE_META, LOCALES
from .lesson_pages import render_check
from .public_pages import pagehead, section_head, shell
from .util import esc, fmt_int, rel


def demo(label="Demo fixture") -> str:
    return f'<span class="tag tag--amber">{esc(label)}</span>'


def live(label="Live content") -> str:
    return f'<span class="tag tag--ok"><span class="lamp lamp--ok" aria-hidden="true"></span>{esc(label)}</span>'


def not_built(label="Not built") -> str:
    return f'<span class="tag"><span class="lamp lamp--idle" aria-hidden="true"></span>{esc(label)}</span>'


def fixture_note(text: str) -> str:
    return f'<p class="fixture-note"><span class="lamp lamp--warn" aria-hidden="true"></span>{esc(text)}</p>'


def checks_of(lesson, limit=5):
    return [b for b in lesson.i18n["en"]["blocks"] if b["type"] == "check"][:limit]


def drill_questions(lesson, limit=5) -> str:
    blocks = checks_of(lesson, limit)
    return "".join(
        f'<div class="drill__item" data-drill-item>{render_check(b, lesson, "en")}</div>'
        for b in blocks
    )


# --- small honest SVG charts -------------------------------------------------

def bar_chart(*, title: str, takeaway: str, labels, values, unit="", color="var(--accent)",
              demo_note=True, table_caption="Values") -> str:
    w, h = 560, 220
    pad = {"l": 40, "r": 12, "t": 16, "b": 46}
    bw, bh = w - pad["l"] - pad["r"], h - pad["t"] - pad["b"]
    vmax = max(values) * 1.15 or 1
    bar_w = bw / (len(values) * 1.6)
    bars, ticks = [], []
    for i in range(5):
        y = pad["t"] + bh - (bh * i) / 4
        ticks.append(f'<line x1="{pad["l"]}" y1="{y:.1f}" x2="{w - pad["r"]}" y2="{y:.1f}" class="chart__grid"/>'
                     f'<text x="{pad["l"] - 6}" y="{y + 3:.1f}" text-anchor="end" class="chart__label">{vmax * i / 4:.0f}</text>')
    for i, (label, value) in enumerate(zip(labels, values)):
        x = pad["l"] + (i + 0.3) * (bw / len(values))
        height = (value / vmax) * bh
        y = pad["t"] + bh - height
        bars.append(
            f'<rect x="{x:.1f}" y="{y:.1f}" width="{bar_w:.1f}" height="{height:.1f}" fill="{color}" opacity="0.85">'
            f'<title>{esc(label)}: {value}{esc(unit)}</title></rect>'
            f'<text x="{x + bar_w / 2:.1f}" y="{pad["t"] + bh + 16}" text-anchor="middle" class="chart__label">{esc(label)}</text>'
            f'<text x="{x + bar_w / 2:.1f}" y="{y - 5:.1f}" text-anchor="middle" class="chart__label" fill="var(--text-dim)">{value}</text>'
        )
    table = "".join(f"<tr><th scope='row'>{esc(l)}</th><td class='num'>{v}{esc(unit)}</td></tr>" for l, v in zip(labels, values))
    return (
        '<figure class="chart">'
        f'<figcaption class="chart__cap"><strong>{esc(takeaway)}</strong>'
        f'<span class="chart__legend">{demo() if demo_note else ""}</span></figcaption>'
        f'<svg viewBox="0 0 {w} {h}" role="img" aria-label="{esc(title)}. {esc(takeaway)}">'
        f'<g class="chart__grid">{"".join(ticks)}</g>'
        f'<line x1="{pad["l"]}" y1="{pad["t"] + bh}" x2="{w - pad["r"]}" y2="{pad["t"] + bh}" class="chart__axis"/>'
        f'{"".join(bars)}</svg>'
        f'<details class="chart__data"><summary class="micro">{esc(table_caption)}</summary>'
        f'<table class="table" style="min-width:0"><tbody>{table}</tbody></table></details>'
        '</figure>'
    )


def line_chart(*, title: str, takeaway: str, labels, values, unit="") -> str:
    w, h = 560, 210
    pad = {"l": 40, "r": 16, "t": 16, "b": 40}
    bw, bh = w - pad["l"] - pad["r"], h - pad["t"] - pad["b"]
    vmin, vmax = min(values) - 5, max(values) + 5
    pts = []
    for i, v in enumerate(values):
        x = pad["l"] + (bw * i) / max(1, len(values) - 1)
        y = pad["t"] + bh - ((v - vmin) / (vmax - vmin)) * bh
        pts.append((x, y, v, labels[i]))
    poly = " ".join(f"{x:.1f},{y:.1f}" for x, y, _, _ in pts)
    dots = "".join(
        f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3" class="chart__dot"><title>{esc(l)}: {v}{esc(unit)}</title></circle>'
        for x, y, v, l in pts
    )
    xlabels = "".join(
        f'<text x="{x:.1f}" y="{pad["t"] + bh + 16}" text-anchor="middle" class="chart__label">{esc(l)}</text>'
        for x, _, _, l in pts
    )
    table = "".join(f"<tr><th scope='row'>{esc(l)}</th><td class='num'>{v}{esc(unit)}</td></tr>" for x, y, v, l in pts)
    return (
        '<figure class="chart">'
        f'<figcaption class="chart__cap"><strong>{esc(takeaway)}</strong><span class="chart__legend">{demo()}</span></figcaption>'
        f'<svg viewBox="0 0 {w} {h}" role="img" aria-label="{esc(title)}. {esc(takeaway)}">'
        f'<line x1="{pad["l"]}" y1="{pad["t"] + bh}" x2="{w - pad["r"]}" y2="{pad["t"] + bh}" class="chart__axis"/>'
        f'<polyline points="{poly}" class="chart__series"/>'
        f'{dots}{xlabels}</svg>'
        f'<details class="chart__data"><summary class="micro">Values</summary>'
        f'<table class="table" style="min-width:0"><tbody>{table}</tbody></table></details>'
        '</figure>'
    )


# --- practice -----------------------------------------------------------------

def build_practice(content, out, write):
    lesson = next(l for l in content.lessons if l.block_types("en").get("check", 0) >= 5)
    checks = len(checks_of(lesson, 5))
    body = (
        pagehead("Workbench · Practice", "Drill console.",
                 "The five-question practice API needs an account and a database. This drill uses real checks from a published lesson and grades them in your browser; nothing leaves the page and nothing is saved.")
        + fixture_note("Drill bank drawn from published content · grading in-browser · no account, no storage")
        + '<div class="console-strip">'
        + f'<div><span class="micro">Bank</span><div>Class {lesson.class_no} · {esc(lesson.title_en)}</div></div>'
        + f'<div><span class="micro">Questions</span><div class="mono">{checks} checks</div></div>'
        + '<div><span class="micro">Session</span><div class="mono">In-memory</div></div>'
        + '<div><span class="micro">Score</span><div class="mono" data-practice-score>0 / 0</div></div>'
        + '</div>'
        + '<div class="meter" style="margin:16px 0 32px" data-practice-meter><span class="sr-only">Practice progress</span></div>'
        + '<div class="drill">' + drill_questions(lesson, 5) + '</div>'
        + '<div class="panel" style="margin-top:32px"><div class="panel__head"><span class="micro">Other drill banks</span></div>'
        '<div class="panel__body"><div class="sitemap-list">'
        + "".join(
            f'<a href="{esc(rel("app/practice/", f"lessons/{l.slug}/en/"))}">{esc(l.title_en)} · {l.block_types("en").get("check", 0)} checks</a>'
            for l in content.lessons if l.block_types("en").get("check", 0)
        )
        + '</div><p class="micro" style="margin-top:12px">Chapter links open the lesson reader. The drill above stays on this page.</p></div></div>'
    )
    html = shell(content, "app/practice/", "practice", "Practice drill console — Zivon Bench", body,
                 strip_right="Static drill · no account", path_label="app / practice", status="Preview")
    write(out, "app/practice/", html)


# --- speaking -------------------------------------------------------------------

def spectrogram(seed=7, bars=72, width=560, height=140) -> str:
    # deterministic demo bars: a fixture, explicitly labelled as one
    vals, v = [], seed
    for i in range(bars):
        v = (v * 37 + 11) % 101
        vals.append(v)
    rects = []
    for i, v in enumerate(vals):
        h = 6 + (v / 100) * (height - 20)
        x = i * (width / bars)
        rects.append(f'<rect x="{x:.1f}" y="{height - h:.1f}" width="{width / bars - 1.5:.1f}" height="{h:.1f}" fill="var(--cyan)" opacity="{0.25 + (v / 100) * 0.7:.2f}"/>')
    return (
        f'<svg viewBox="0 0 {width} {height}" role="img" aria-label="Demo spectrogram fixture: static bars, not microphone input.">'
        f'<line x1="0" y1="{height - 1}" x2="{width}" y2="{height - 1}" stroke="var(--line-strong)"/>{"".join(rects)}</svg>'
    )


def build_speaking(content, out, write):
    lesson = content.lessons[3]
    concepts = lesson.topic.get("concepts", [])[:3]
    body = (
        pagehead("Workbench · Speaking", "Spectrogram stage.",
                 "Speaking practice records your voice and scores it through the backend. This static preview has no microphone capture, no speech-to-text and no scoring, so it shows the stage and the states rather than pretending to listen.")
        + '<div class="speak-grid">'
        + '<div class="panel panel--accent"><div class="panel__head"><span class="micro">Level stage</span>' + demo("Static fixture") + '</div>'
        '<div class="panel__body">'
        f'<div class="scope scope--large">{spectrogram()}</div>'
        '<div class="comms__states" style="margin-top:12px">'
        '<div class="comms__state" data-on="true"><span class="lamp lamp--accent"></span>Idle</div>'
        '<div class="comms__state"><span class="lamp lamp--cyan"></span>Listen</div>'
        '<div class="comms__state"><span class="lamp lamp--warn"></span>Think</div>'
        '<div class="comms__state"><span class="lamp lamp--ok"></span>Speak</div>'
        '<div class="comms__state"><span class="lamp lamp--idle"></span>No mic</div>'
        '</div>'
        '<button class="ptt" type="button" disabled aria-disabled="true" style="margin-top:12px">◉ Record · unavailable in preview</button>'
        '<p class="comms__note">Microphone capture needs the voice backend. Nothing on this page opens the microphone.</p>'
        '</div></div>'
        '<div class="stack">'
        + '<div class="panel"><div class="panel__head"><span class="micro">Prompt</span>' + live("From a lesson") + '</div><div class="panel__body">'
        + f'<p class="speak-prompt">Explain in your own words: {esc(concepts[0]["title"] if concepts else lesson.title_en)}.</p>'
        + f'<p class="micro">Concept · {esc(lesson.title_en)} · <a href="{esc(rel("app/speaking/", lesson.route("en")))}">open the lesson</a></p>'
        + '</div></div>'
        + '<div class="panel"><div class="panel__head"><span class="micro">What is real here</span></div><div class="panel__body">'
        + '<ul class="checklist"><li>Interface states: idle, listening, thinking, speaking, unsupported.</li>'
        '<li>The prompt is drawn from a published concept map.</li>'
        '<li>What is not real: microphone input, transcription, pronunciation scoring, a saved attempt.</li></ul>'
        + '</div></div></div></div>'
    )
    html = shell(content, "app/speaking/", "speaking", "Speaking practice stage — Zivon Bench", body,
                 strip_right="No mic in preview", path_label="app / speaking", status="Preview")
    write(out, "app/speaking/", html)


# --- tests -----------------------------------------------------------------------

SERIES = [
    ("AI lesson tests", "ai-lesson", "Papers built from lessons you have read.", "Backend required"),
    ("Exam-pattern practice", "pyq-pattern", "Board-style papers with Zivon's own wording.", "Pending content gate"),
    ("Past-year questions (CBSE)", "exact-pyq", "Verbatim past papers.", "Disabled · clearance missing"),
    ("Board practice", "board-practice", "Full-length board-style practice.", "Pending content gate"),
    ("Challenge sets", "challenge", "Harder mixed sets.", "Pending content gate"),
    ("Loop drills", "loop", "Short repeated drills on one idea.", "Pending content gate"),
]


def build_tests(content, out, write):
    rows = "".join(
        f'<tr><th scope="row">{esc(label)}</th><td class="mono">{esc(slug)}</td><td>{esc(purpose)}</td>'
        f'<td><span class="tag">{esc(status)}</span></td></tr>'
        for label, slug, purpose, status in SERIES
    )
    chapter_rows = "".join(
        f'<tr><th scope="row"><a href="{esc(rel("app/tests/", l.route("en")))}">{esc(l.title_en)}</a></th>'
        f'<td class="mono">Class {l.class_no}</td><td class="num">{l.block_types("en").get("check", 0)}</td>'
        f'<td class="num">{l.block_types("en").get("simulation", 0)}</td><td><span class="tag tag--ok">Lesson live</span></td></tr>'
        for l in content.lessons
    )
    body = (
        pagehead("Workbench · Tests", "Timed console.",
                 "The test engine needs accounts and the backend. This page lists the six series honestly and offers a local runner built from published checks: it grades in the browser, keeps a real timer, and saves nothing.")
        + '<div class="row" style="margin-bottom:24px">'
        + '<a class="btn btn--primary" href="' + esc(rel("app/tests/", "app/tests/runner/")) + '">Open the local runner</a>'
        + '<span class="micro">No account · no score saved</span></div>'
        + section_head(1, "Series catalogue", "6 series")
        + '<div class="table-wrap"><table class="table"><caption>Series states mirror the backend catalogue policy; the static preview cannot open them.</caption>'
        + '<thead><tr><th scope="col">Series</th><th scope="col">Slug</th><th scope="col">Purpose</th><th scope="col">State</th></tr></thead>'
        + f'<tbody>{rows}</tbody></table></div>'
        + section_head(2, "Chapter tests", f"{len(content.lessons)} chapters")
        + '<div class="table-wrap"><table class="table"><caption>Every published chapter can supply a chapter test bank.</caption>'
        + '<thead><tr><th scope="col">Chapter</th><th scope="col">Class</th><th scope="col" class="num">Checks</th><th scope="col" class="num">Sims</th><th scope="col">Content</th></tr></thead>'
        + f'<tbody>{chapter_rows}</tbody></table></div>'
    )
    html = shell(content, "app/tests/", "tests", "Tests console — Zivon Bench", body,
                 strip_right="6 series · runner local", path_label="app / tests", status="Preview")
    write(out, "app/tests/", html)


def build_runner(content, out, write):
    lesson = next(l for l in content.lessons if l.block_types("en").get("check", 0) >= 6)
    blocks = checks_of(lesson, 6)
    nav = "".join(f'<button class="qnav__btn" type="button" data-qnav="{i}">{i + 1}</button>' for i in range(len(blocks)))
    body = (
        pagehead("Workbench · Tests · Runner", "Chapter drill, timed.",
                 f"Six published checks from {lesson.title_en}. The timer is real. Grading happens in your browser. No attempt is saved and no score leaves this page.")
        + '<div class="runner" data-test-runner data-duration="600">'
        + '<div class="runner__bar">'
        + '<div><span class="micro">Elapsed</span><div class="runner__timer mono" data-runner-timer>00:00</div></div>'
        + '<div><span class="micro">Answered</span><div class="mono" data-runner-answered>0 / ' + str(len(blocks)) + '</div></div>'
        + '<div><span class="micro">Correct</span><div class="mono" data-runner-correct>0</div></div>'
        + '<button class="btn btn--sm" type="button" data-runner-pause aria-pressed="false">Pause</button>'
        + '<button class="btn btn--sm btn--primary" type="button" data-runner-submit>Submit</button>'
        + '</div>'
        + f'<div class="runner__nav" role="group" aria-label="Questions">{nav}</div>'
        + '<div class="drill" data-runner-questions>' + drill_questions(lesson, 6) + '</div>'
        + '<div class="runner__summary" data-runner-summary hidden></div>'
        + '</div>'
    )
    html = shell(content, "app/tests/runner/", "tests", "Timed chapter drill — Zivon Bench", body,
                 strip_right="Local only · 6 checks", path_label="app / tests / runner", status="Preview")
    write(out, "app/tests/runner/", html)


# --- progress (+ SWOT) ------------------------------------------------------------

def swot_matrix() -> str:
    cells = [
        ("S", "Strengths", "ok", ["Reflection and mirrors: 82% accuracy", "Diagram reading: 9 of 10 correct"]),
        ("W", "Weaknesses", "bad", ["Units and measurement: 54%", "Sign convention in numericals"]),
        ("O", "Opportunities", "cyan", ["Electricity lesson has 15 checks ready", "Two simulations in Motion in a Straight Line"]),
        ("T", "Threats", "amber", ["Skipping checks after a wrong answer", "Long sessions without a reveal break"]),
    ]
    return '<div class="swot">' + "".join(
        f'<section class="swot__cell swot__cell--{cls}" aria-labelledby="swot-{cls}">'
        f'<div class="swot__head"><span class="swot__letter">{letter}</span><h3 id="swot-{cls}">{title}</h3>{demo()}</div>'
        '<ul>' + "".join(f"<li>{esc(item)}</li>" for item in items) + '</ul></section>'
        for letter, title, cls, items in cells
    ) + '</div>'


def build_progress(content, out, write):
    totals = content.totals()
    body = (
        pagehead("Workbench · Progress", "Readout dashboard.",
                 "Progress is per account and the accounts are not built. The charts below are a labelled demo fixture; the content counters under them are real.")
        + fixture_note("Demo fixture: these charts describe a sample learner, not you. No progress is stored in this build.")
        + '<div class="stat-grid" style="margin-bottom:24px">'
        + f'<div class="stat"><div class="stat__value">{totals["topics"]}</div><div class="stat__label">Published chapters</div></div>'
        + f'<div class="stat"><div class="stat__value">{fmt_int(totals["checks"])}</div><div class="stat__label">Checks in the catalogue</div></div>'
        + f'<div class="stat"><div class="stat__value">{totals["simulations"]}</div><div class="stat__label">Simulations</div></div>'
        + f'<div class="stat"><div class="stat__value">{fmt_int(totals["audio_blocks"])}</div><div class="stat__label">Narration links</div></div>'
        + '</div>'
        + '<div class="chart-grid">'
        + bar_chart(title="Study minutes per day", takeaway="Study time clusters late in the week.",
                    labels=list("Mon Tue Wed Thu Fri Sat Sun".split()), values=[42, 65, 38, 80, 55, 90, 72], unit=" min")
        + bar_chart(title="Accuracy by chapter", takeaway="Units and measurement is the weakest chapter.",
                    labels=["Forces", "Light", "Elec", "Motion", "Units"], values=[85, 78, 64, 71, 54], unit="%",
                    color="var(--cyan)")
        + line_chart(title="Accuracy across recent sessions", takeaway="Accuracy is trending up over eight sessions.",
                     labels=[f"S{i+1}" for i in range(8)], values=[55, 62, 58, 66, 70, 68, 74, 79], unit="%")
        + '</div>'
        + section_head(2, "SWOT", "demo fixture")
        + swot_matrix()
        + '<p class="micro" style="margin-top:12px">In the product this grid comes from <code>GET /v1/swot</code>, computed from your own chapter scores. Here it is a fixture.</p>'
    )
    html = shell(content, "app/progress/", "progress", "Progress and SWOT — Zivon Bench", body,
                 strip_right="Demo data", path_label="app / progress", status="Preview")
    write(out, "app/progress/", html)


# --- settings ---------------------------------------------------------------------

def build_settings(content, out, write):
    langs = "".join(
        f'<a class="lang-key" href="{esc(rel("app/settings/", f"{loc}/")) if loc != "en" else esc(rel("app/settings/", ""))}"'
        f'{" aria-current=\"true\"" if loc == "en" else ""}>{esc(LOCALE_META[loc]["native"])}</a>'
        for loc in LOCALES
    )
    body = (
        pagehead("Workbench · Settings", "Config panel.",
                 "These switches change this browser only. They are stored in localStorage and can be cleared. Account settings need the auth backend, which is not part of this static build.")
        + '<div class="settings-grid">'
        + '<form class="panel" data-settings aria-labelledby="settings-device"><div class="panel__head"><span class="micro" id="settings-device">This device · works now</span>'
        + live("Local")
        + '</div><div class="panel__body stack">'
        + '<div class="setting-row"><div><label for="set-motion">Reduce motion</label><p class="field__hint">Turns off transitions and the live trace sweep.</p></div>'
        '<input type="checkbox" id="set-motion" data-setting="reducedMotion" class="switch"></div>'
        + '<div class="setting-row"><div><label for="set-contrast">High contrast</label><p class="field__hint">Raises the muted text and rule tokens.</p></div>'
        '<input type="checkbox" id="set-contrast" data-setting="highContrast" class="switch"></div>'
        + '<div class="field"><label class="field__label" for="set-scale">Text scale</label>'
        '<select class="select" id="set-scale" data-setting="textScale"><option value="1">100%</option><option value="1.125">112.5%</option><option value="1.25">125%</option></select></div>'
        + '<div class="field"><span class="field__label">Language</span><div class="langs">' + langs + '</div>'
        '<p class="field__hint">Lesson language is chosen per lesson; this is the site-language index.</p></div>'
        + '<div class="row"><button class="btn btn--sm" type="button" data-settings-reset>Clear this device</button>'
        '<span class="micro" data-settings-status aria-live="polite">Nothing changed yet.</span></div>'
        + '</div></form>'
        + '<div class="panel"><div class="panel__head"><span class="micro">Account · needs the backend</span>' + not_built() + '</div>'
        '<div class="panel__body stack"><p class="dim">Sign-up, login, saved progress across devices, and export or deletion of an account are served by the auth and account APIs. They are not available in a static preview.</p>'
        '<div class="field"><label class="field__label" for="set-email">Email</label><input class="input" id="set-email" type="email" autocomplete="email" placeholder="name@example.com" disabled aria-describedby="set-email-hint"><p class="field__hint" id="set-email-hint">Disabled: there is no server here to accept it.</p></div>'
        '<button class="btn btn--sm" type="button" disabled>Save account settings</button></div></div>'
        + '<div class="panel"><div class="panel__head"><span class="micro">Data</span></div><div class="panel__body">'
        '<p class="dim">This build stores only your local preferences. There is no account, no transcript and no saved score to delete.</p>'
        '<a class="btn btn--sm" href="' + esc(rel("app/settings/", "privacy/")) + '">Open the privacy page</a></div></div>'
        + '</div>'
    )
    html = shell(content, "app/settings/", "settings", "Settings config panel — Zivon Bench", body,
                 strip_right="Local preferences", path_label="app / settings", status="Preview")
    write(out, "app/settings/", html)


# --- personalised learning ----------------------------------------------------------

def build_personalized(content, out, write):
    lesson = content.lessons[2]
    concepts = lesson.topic.get("concepts", [])[:5]
    nodes = []
    for i, c in enumerate(concepts):
        x = 70 + i * 110
        y = 150 - (i % 2) * 50
        state = "ok" if i < 2 else ("warn" if i == 2 else "idle")
        nodes.append(
            f'<g class="traj__node traj__node--{state}"><circle cx="{x}" cy="{y}" r="9"/>'
            f'<text x="{x}" y="{y + 30}" text-anchor="middle" class="chart__label">{i + 1}. {esc(c["title"][:16])}…</text></g>'
        )
    path = " ".join(f"{70 + i * 110},{150 - (i % 2) * 50}" for i in range(len(concepts)))
    body = (
        pagehead("Workbench · Personalised learning", "Trajectory view.",
                 "Personalisation needs a signed-in learner and a session history. This preview shows the trajectory view with a demo fixture and recommends real chapters from the published catalogue.")
        + fixture_note("Demo fixture: the trajectory below is a sample path, not your data. No personalised endpoint is published in this backend snapshot.")
        + '<div class="panel panel--accent"><div class="panel__head"><span class="micro">Concept trajectory · sample learner</span>' + demo() + '</div>'
        '<div class="panel__body">'
        '<svg viewBox="0 0 560 220" class="traj" role="img" aria-label="Demo trajectory: a learner moves from describing position through average speed, acceleration, position-time and velocity-time graphs. Two nodes are complete, one is in progress, two are queued.">'
        f'<polyline points="{path}" class="traj__path"/>'
        '<line x1="40" y1="190" x2="520" y2="190" class="chart__axis"/>'
        '<text x="40" y="208" class="chart__label">start</text><text x="520" y="208" text-anchor="end" class="chart__label">now</text>'
        + "".join(nodes) + '</svg>'
        '<div class="chart__legend" style="margin-top:12px"><span><i></i>Complete</span><span><i class="c"></i>In progress</span><span><i class="a"></i>Queued</span></div>'
        '</div></div>'
        + section_head(2, "Recommended next", "from the real catalogue")
        + '<div class="channel-list">'
        + "".join(
            f'<a class="channel" href="{esc(rel("app/personalized/", l.route("en")))}"><span class="channel__id mono">C{l.class_no}</span>'
            f'<span class="channel__main"><span class="channel__title">{esc(l.title_en)}</span>'
            f'<span class="channel__meta mono">{l.block_count("en")} blocks · {l.block_types("en").get("check", 0)} checks</span></span>'
            f'<span class="tag">Open</span><span class="channel__arrow" aria-hidden="true">→</span></a>'
            for l in content.lessons[:4]
        ) + '</div>'
        + '<div class="panel" style="margin-top:24px"><div class="panel__head"><span class="micro">How personalisation is meant to work</span></div><div class="panel__body prose">'
        + '<ul class="checklist"><li>Recommendations follow your own check attempts and the concepts you have not opened.</li>'
        '<li>Nothing is ranked against other students; there are no leaderboards or streaks.</li>'
        '<li>Session memory is short-lived and clearable; the privacy page names the retention.</li></ul></div></div>'
    )
    html = shell(content, "app/personalized/", "personalized", "Personalised learning trajectory — Zivon Bench", body,
                 strip_right="Demo data", path_label="app / personalized", status="Preview")
    write(out, "app/personalized/", html)


# --- admin --------------------------------------------------------------------------

def build_admin(content, out, write):
    catalogue = content.catalogue
    integrity = catalogue.get("integrity", {})
    versions = integrity.get("versions", {})
    topics = content.topics
    audio_files = len(list((content.root / "frontend" / "audio").rglob("*.opus")))
    narration = sum(l.audio_count() for l in content.lessons)
    verified = {loc: sum(1 for l in content.lessons if (l.manifest.get("translation_status") or {}).get(loc, {}).get("status") == "verified") for loc in ("hi", "hi-Latn")}
    sessions = [
        ("s-1c4e", "light-reflection-and-refraction", "10", "hi", "voice", "8", "12:04", "closed"),
        ("s-77a1", "electricity", "10", "en", "read", "3", "06:41", "closed"),
        ("s-90bd", "how-forces-affect-motion", "9", "hi-Latn", "voice", "14", "21:18", "open"),
        ("s-2ff0", "motion-in-a-straight-line", "11", "en", "read", "5", "09:02", "closed"),
        ("s-b3c8", "units-and-measurement", "11", "hi", "voice", "11", "16:37", "closed"),
    ]
    session_rows = "".join(
        f'<tr><td class="mono">{sid}</td><td class="mono">{topic}</td><td class="num">{cls}</td><td class="mono">{lang}</td>'
        f'<td class="mono">{mode}</td><td class="num">{turns}</td><td class="num">{dur}</td><td><span class="tag">{state}</span></td></tr>'
        for sid, topic, cls, lang, mode, turns, dur, state in sessions
    )
    body = (
        pagehead("Workbench · Admin", "Ops console.",
                 "The admin API needs an admin token and a live database. Values marked LIVE are computed from the published content in this repository; the session and credit tables are demo fixtures.")
        + '<div class="stat-grid" style="margin-bottom:24px">'
        + f'<div class="stat"><div class="stat__value">{len(topics)}</div><div class="stat__label">Topics · live</div></div>'
        + f'<div class="stat"><div class="stat__value">{fmt_int(audio_files)}</div><div class="stat__label">Narration files · live</div></div>'
        + f'<div class="stat"><div class="stat__value">{narration}</div><div class="stat__label">Narration links · live</div></div>'
        + f'<div class="stat"><div class="stat__value" style="color:var(--ok)">{esc(str(integrity.get("status", "?")))}</div><div class="stat__label">Catalogue integrity</div></div>'
        + '</div>'
        + '<div class="admin-grid">'
        + '<div class="panel"><div class="panel__head"><span class="micro">Content health</span>' + live() + '</div>'
        + '<div class="table-wrap" style="border:0"><table class="table" style="min-width:0"><tbody>'
        + f'<tr><th scope="row">Pipeline versions</th><td class="mono">{esc(json.dumps(versions))}</td></tr>'
        + f'<tr><th scope="row">Mixed versions</th><td class="mono">{esc(str(integrity.get("mixed_versions", [])))}</td></tr>'
        + f'<tr><th scope="row">Missing versions</th><td class="mono">{esc(str(integrity.get("missing_versions", [])))}</td></tr>'
        + f'<tr><th scope="row">hi translations verified</th><td class="mono">{verified["hi"]} / {len(content.lessons)}</td></tr>'
        + f'<tr><th scope="row">hi-Latn translations verified</th><td class="mono">{verified["hi-Latn"]} / {len(content.lessons)}</td></tr>'
        + f'<tr><th scope="row">Lesson pages</th><td class="mono">{len(content.lessons) * 3}</td></tr>'
        + '</tbody></table></div></div>'
        + '<div class="panel"><div class="panel__head"><span class="micro">Guard & credits</span>' + demo() + '</div><div class="panel__body">'
        + '<div class="readout-cell" style="border:1px solid var(--line)"><div class="readout-cell__k">Guard state</div><div class="readout-cell__v" style="color:var(--ok)">OK</div></div>'
        + '<div class="meter" style="margin:16px 0 8px;--v:36%"><span class="sr-only">Demo credit use 36 percent</span></div>'
        + '<p class="micro">36% of a demo daily credit budget used · STT 0 s · TTS 0 chars · LLM 0 tokens</p>'
        + '<p class="dim" style="margin-top:12px;font-size:var(--fs-small)">The live values come from <code>GET /v1/admin/credits</code> and the guard profile. Nothing here is billed.</p>'
        + '</div></div>'
        + '<div class="panel panel--wide"><div class="panel__head"><span class="micro">Sessions · today</span>' + demo("Demo rows") + '</div>'
        + '<div class="table-wrap" style="border:0"><table class="table"><caption class="sr-only">Demo session rows, no transcripts</caption>'
        + '<thead><tr><th scope="col">Session</th><th scope="col">Topic</th><th scope="col" class="num">Class</th><th scope="col">Lang</th><th scope="col">Mode</th><th scope="col" class="num">Turns</th><th scope="col" class="num">Duration</th><th scope="col">State</th></tr></thead>'
        + f'<tbody>{session_rows}</tbody></table></div>'
        + '<p class="micro" style="padding:8px 16px 16px">Pseudonymous ids only; no transcripts, as the admin API specifies.</p></div>'
        + '<div class="panel"><div class="panel__head"><span class="micro">Open reports</span>' + demo() + '</div><div class="panel__body">'
        + '<div class="table-wrap" style="border:0"><table class="table" style="min-width:0"><tbody>'
        + '<tr><th scope="row">#1042</th><td>Broken diagram link · Light</td><td><span class="tag tag--amber">open</span></td></tr>'
        + '<tr><th scope="row">#1041</th><td>Check marked correct answer wrong · Forces</td><td><span class="tag tag--amber">open</span></td></tr>'
        + '<tr><th scope="row">#1039</th><td>Simulation reset jumps · Motion</td><td><span class="tag">triaged</span></td></tr>'
        + '</tbody></table></div></div></div>'
        + '<div class="panel"><div class="panel__head"><span class="micro">Operator actions</span>' + not_built("Needs the backend") + '</div><div class="panel__body row">'
        + '<button class="btn btn--sm" type="button" disabled>Run tests</button>'
        + '<button class="btn btn--sm" type="button" disabled>Generate topic</button>'
        + '<button class="btn btn--sm" type="button" disabled>Review reports</button>'
        + '<p class="micro">Disabled in the static preview. In the product these are the three admin trigger buttons, permission-gated and audited.</p>'
        + '</div></div>'
        + '</div>'
    )
    html = shell(content, "app/admin/", "admin", "Admin ops console — Zivon Bench", body,
                 strip_right="Ops · demo tables", path_label="app / admin", status="Preview")
    write(out, "app/admin/", html)


# -----------------------------------------------------------------------------------

def build_app_pages(content, out, write) -> int:
    build_practice(content, out, write)
    build_speaking(content, out, write)
    build_tests(content, out, write)
    build_runner(content, out, write)
    build_progress(content, out, write)
    build_settings(content, out, write)
    build_personalized(content, out, write)
    build_admin(content, out, write)
    return 8
