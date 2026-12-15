"""App surfaces in the notebook language.

Every surface is a designed, demoable static page. Where a live backend would
be needed, the page shows clearly labelled demo fixtures instead of pretending
to have real user data.
"""

from __future__ import annotations

from . import data
from .chrome import Page, esc, eyebrow, url_for


def demo_banner(route: str) -> str:
    return (
        '<div class="demo-banner"><strong>Demo</strong>'
        "<span>Concept surface with fixture data. The live product has not shipped this yet — see the status page.</span>"
        f'<a class="link" href="{url_for("status/", route)}">Status →</a></div>'
    )


def app_page(route: str, *, title: str, kicker: list[str], h1: str, note: str,
             main: str, side: str, script: str = "app", demo: bool = True) -> Page:
    demo_html = demo_banner(route) if demo else ""
    body = f"""
<div class="shell">
  <header class="app-head">
    {eyebrow(*kicker)}
    <h1>{h1}</h1>
    <p class="app-head-note">{note}</p>
  </header>
  {demo_html}
  <div class="app-layout">
    <main id="main" class="app-main">{main}</main>
    <aside class="app-side" aria-label="Margin notes">{side}</aside>
  </div>
</div>"""
    return Page(route=route, title=f"{title} · Zivon Field Notes", description=note[:160],
                body=body, kind="app", script=script)


def side_card(title: str, inner: str) -> str:
    return f'<div class="side-card"><h2>{esc(title)}</h2>{inner}</div>'


# --------------------------------------------------------------------------
# Hub
# --------------------------------------------------------------------------

def hub(ctx) -> Page:
    cards = [
        ("Practice", "A five-question worksheet checked like a teacher: mark, score, explanation.", "app/practice/", "Worksheet"),
        ("Speaking", "An oral-exam card: prompt, mic states, transcript, rubric.", "app/speaking/", "Oral exam"),
        ("Tests", "Series list and a timed exam runner with an answer sheet.", "app/tests/", "Exam paper"),
        ("Progress", "A report card, a weekly rhythm and an annotated SWOT page.", "app/progress/", "Report card"),
        ("Study plan", "A weekly plan built from the chapters that are actually live.", "app/plan/", "Plan"),
        ("Settings", "Preferences that save on this device only.", "app/settings/", "Preferences"),
        ("Admin", "The register: content ledger, sessions and credits.", "app/admin/", "Register"),
    ]
    grid = "".join(
        f'<a class="hub-card" href="{url_for(route, "app/index.html")}"><span class="tag">{esc(tag)}</span>'
        f"<h2>{esc(name)}</h2><p>{esc(desc)}</p><span class=\"hub-state\">{esc(state)}</span></a>"
        for name, desc, route, tag, state in [(c[0], c[1], c[2], c[3], "Demo surface") for c in cards]
    )
    body = f"""
<div class="shell">
  <header class="app-head">
    {eyebrow("The notebook", "App surfaces")}
    <h1>Beyond the page.</h1>
    <p class="app-head-note">Practice, speaking, tests, progress, plan, settings and the admin register, in the same paper-and-ink language as the lessons. Every surface is a concept demo with clearly labelled fixtures.</p>
  </header>
  <main id="main"><div class="hub-grid">{grid}</div></main>
  <p class="source-note" style="margin-top:1.5rem">The live product ships the lesson reader first. Accounts, practice, chapter tests and test series are not built yet; the status page says so plainly, and these pages do not pretend otherwise.</p>
</div>"""
    return Page(route="app/index.html", title="App · Zivon Field Notes",
                description="Practice, speaking, tests, progress, plan, settings and admin in the Field Notes language.",
                body=body, kind="app")


# --------------------------------------------------------------------------
# Practice worksheet
# --------------------------------------------------------------------------

def practice(ctx) -> Page:
    lesson = next((l for l in ctx.lessons if l.topic == "motion-in-a-straight-line"), ctx.lessons[0])
    checks = [b for b in lesson.blocks("en") if b.get("type") == "check" and b.get("spec", {}).get("format") == "mcq"][:5]
    questions = []
    for i, block in enumerate(checks, start=1):
        spec = block.get("spec") or {}
        options = "".join(
            f'<label class="qst-option"><input type="radio" name="ws-{i}" value="{j}">'
            f'<span class="opt-key" aria-hidden="true">{chr(65 + j)}</span><span>{esc(opt)}</span></label>'
            for j, opt in enumerate(spec.get("options") or [])
        )
        questions.append(f"""
<article class="qst" data-qst data-answer="{esc(spec.get('answer_index', 0))}">
  <div class="qst-head"><span class="qst-num">{i:02d}</span><span>{esc(lesson.title("en"))} · {esc(block.get("id", ""))}</span></div>
  <p class="qst-q">{esc(spec.get("question", ""))}</p>
  <fieldset class="qst-options"><legend class="sr-only">Choose one answer</legend>{options}</fieldset>
  <p class="qst-feedback" data-qst-feedback role="status" hidden></p>
  <p class="caption" data-qst-expl hidden>{esc(spec.get("explanation", ""))}</p>
</article>""")
    main = f"""
<div class="worksheet" data-worksheet>
  <div class="worksheet-head"><strong>Practice worksheet</strong><span>Set 01 · 5 questions · Class 11 Physics</span></div>
  <p class="caption" style="margin-bottom:0.25rem">Questions are the real in-lesson checks from “{esc(lesson.title("en"))}”. No account, no timer, no score kept anywhere.</p>
  {''.join(questions)}
  <div class="worksheet-foot">
    <button class="btn btn--primary" type="button" data-worksheet-check>Check the worksheet</button>
    <span class="score-stamp" data-worksheet-score hidden aria-live="polite"></span>
    <button class="btn btn--ghost btn--small" type="button" data-worksheet-reset>Clear marks</button>
  </div>
</div>"""
    side = (
        side_card("How this is marked", "<p>One mark per question. The explanation is shown after marking, right or wrong.</p>"
                  "<p class=\"mono\" style=\"margin-top:0.35rem\">mode: chapter drill · demo</p>")
        + side_card("API shape", "<p class=\"mono\" style=\"font-size:0.75rem;line-height:1.5\">POST /v1/practice/sessions<br>GET /v1/practice/sessions/{id}<br>POST …/answers<br>POST …/complete</p>"
                    "<p style=\"margin-top:0.35rem\">Wired to the real endpoints when a backend is present; fixture-marked otherwise.</p>")
        + side_card("Not built yet", "<p>Daily 5, weak-topic drills and retry sets exist in the API plan; this preview shows one chapter drill.</p>")
    )
    return app_page("app/practice/index.html", title="Practice worksheet", kicker=["App", "Practice"],
                    h1="A worksheet, marked like a teacher.", note="Five real checks from one chapter, marked at the end with an explanation per question.",
                    main=main, side=side)


# --------------------------------------------------------------------------
# Speaking
# --------------------------------------------------------------------------

def speaking(ctx) -> Page:
    lesson = next((l for l in ctx.lessons if l.topic == "how-forces-affect-motion"), ctx.lessons[0])
    prompt = "Explain, in your own words, what net force means and how you find it when two forces act in opposite directions."
    main = f"""
<div class="exam-card" data-speaking data-state="idle">
  <div class="exam-kicker"><span>Oral exam · Class {lesson.klass}</span><span>Prompt 01 of 03 · 90 s</span></div>
  <p class="exam-prompt">{esc(prompt)}<span class="q-mark" aria-hidden="true"></span></p>
  <p class="caption">Answer out loud, then read the rubric. The question is about {esc(lesson.title("en"))}.</p>
  <div class="mic-stage">
    <button class="mic-big" type="button" data-mic aria-pressed="false" aria-describedby="mic-help">
      <span class="sr-only">Start recording (demo)</span><span class="mic-ripple" aria-hidden="true"></span>
    </button>
    <div class="mic-state-text">
      <strong data-mic-state>Idle</strong>
      <span id="mic-help" data-mic-help>Press to start. No audio leaves this page: speech-to-text is not connected in this preview.</span>
    </div>
  </div>
  <div class="transcript-box" data-transcript aria-live="polite">
    <span class="who">Transcript · scripted sample</span>
    “Net force is the total force after adding all forces. If 10 N and 6 N point the same way, add: 16 N. If they point opposite ways, subtract: 4 N in the direction of the larger force.”
  </div>
  <p class="caption" style="margin-top:0.4rem">The transcript above is a sample, not your speech. When STT is connected, the attempt is transcribed and the recording is discarded.</p>
  <h2 style="font-size:1rem;margin-top:0.9rem">Rubric</h2>
  <ul class="rubric">
    <li>Names what net force means, not just the formula.</li>
    <li>Says “add” for the same direction and “subtract” for opposite directions.</li>
    <li>Keeps the direction of the larger force.</li>
    <li>Uses one concrete example.</li>
  </ul>
  <div class="form-actions" style="margin-top:0.9rem">
    <button class="btn btn--primary" type="button" data-speaking-submit>Submit attempt</button>
    <span class="form-status" data-speaking-status role="status"></span>
  </div>
</div>"""
    side = (
        side_card("Voice states", "<p>The card has real states: idle, listening, thinking, speaking, unsupported. The sample turn is labelled; no fake live mic.</p>")
        + side_card("API shape", "<p class=\"mono\" style=\"font-size:0.75rem;line-height:1.5\">GET /v1/speaking/prompts<br>POST /v1/speaking/attempts<br>PATCH /v1/speaking/attempts/{id}</p>")
        + side_card("Privacy", "<p>Raw audio is never stored. Transcripts keep a 7-day server TTL and are deletable.</p>")
    )
    return app_page("app/speaking/index.html", title="Speaking exam", kicker=["App", "Speaking"],
                    h1="An oral exam card.", note="A prompt, an honest mic, a transcript and a rubric. The real states are shown; the sample answer is labelled.",
                    main=main, side=side)


# --------------------------------------------------------------------------
# Tests: list + runner
# --------------------------------------------------------------------------

SERIES = [
    ("AI lesson tests", "Chapter tests and mixed practice built from the lesson concepts: does the student understand what was just taught?",
     "10–20 questions", "live"),
    ("Exam-pattern practice", "Recurring question shapes mined from the paper design - close to the paper pattern, without pretending to be a real paper.",
     "Full papers", "pending"),
    ("Past-year questions (CBSE)", "Curated past-year Physics questions with the source shown on every question. Dark until a verbatim clearance is recorded.",
     "5 years", "disabled"),
    ("Board practice", "Full-paper rehearsal close to the CBSE paper pattern: same sections, same marks, same time.",
     "Full paper", "pending"),
    ("Challenge sets", "Harder questions drawn from the same chapter concepts, in short sets for stretch practice.",
     "Short sets", "pending"),
    ("Loop drills", "Drill the question shapes that keep appearing across papers, in short repeating sets.",
     "Short sets", "pending"),
]


def tests(ctx) -> Page:
    rows = "".join(
        f'<li class="series-row"><span class="series-name">{esc(name)}</span>'
        f'<span class="series-purpose">{esc(purpose)}</span>'
        f'<span class="series-meta"><span class="tag {"tag--live" if state == "live" else "tag--pending" if state == "pending" else "tag--off"}">{esc(state)}</span>'
        f"<span>{esc(length)}</span></span></li>"
        for name, purpose, length, state in SERIES
    )
    main = f"""
<ul class="series-list">{rows}</ul>
<p class="source-note">The six series come from the test engine's own definitions. Only the AI lesson series has a runner in this preview; the others name their state instead of offering a dead link.</p>
<div class="exam-card" style="margin-top:1.5rem">
  <div class="exam-kicker"><span>Runner · demo paper</span><span>5 questions · 20 min</span></div>
  <p class="exam-prompt" style="font-size:1.3rem">Chapter test · {esc(ctx.lessons[0].title("en"))}</p>
  <p class="caption">Runs in the browser with fixture questions. A real attempt would be created by the API and stored per attempt.</p>
  <p style="margin-top:0.75rem"><a class="btn btn--primary" href="{url_for("app/tests/runner/", "app/tests/index.html")}">Open the runner</a></p>
</div>"""
    side = (
        side_card("Series states", "<p>live · pending · disabled. A disabled series is honest about a missing licence or question bank.</p>")
        + side_card("API shape", "<p class=\"mono\" style=\"font-size:0.75rem;line-height:1.5\">GET /v1/series<br>POST /v1/tests/chapter<br>POST /v1/tests/{{id}}/attempts<br>POST …/submit</p>")
    )
    return app_page("app/tests/index.html", title="Tests", kicker=["App", "Tests"],
                    h1="Exam papers, with the states named.", note="Six series from the test engine, each with an honest live/pending/disabled state.",
                    main=main, side=side)


def runner(ctx) -> Page:
    lesson = next((l for l in ctx.lessons if l.topic == "describing-motion-around-us"), ctx.lessons[0])
    checks = [b for b in lesson.blocks("en") if b.get("type") == "check" and b.get("spec", {}).get("format") == "mcq"][:5]
    panels = []
    bubbles = []
    for i, block in enumerate(checks, start=1):
        spec = block.get("spec") or {}
        options = "".join(
            f'<label class="qst-option"><input type="radio" name="run-{i}" value="{j}">'
            f'<span class="opt-key" aria-hidden="true">{chr(65 + j)}</span><span>{esc(opt)}</span></label>'
            for j, opt in enumerate(spec.get("options") or [])
        )
        panels.append(
            f'<section class="runner-q" data-runner-q="{i}" data-answer="{esc(spec.get("answer_index", 0))}"{"" if i == 1 else " hidden"}>'
            f'<div class="qst-head"><span class="qst-num">{i:02d}</span><span>Question {i} of {len(checks)} · 1 mark</span></div>'
            f'<p class="qst-q">{esc(spec.get("question", ""))}</p>'
            f'<fieldset class="runner-options"><legend class="sr-only">Choose one answer</legend>{options}</fieldset>'
            f'<p class="qst-feedback" data-runner-feedback hidden></p></section>'
        )
        bubbles.append(
            f'<button class="bubble" type="button" data-bubble="{i}" aria-label="Go to question {i}" data-state="unseen">{i}</button>'
        )
    main = f"""
<div class="runner" data-runner>
  <div class="runner-sheet">
    <div class="runner-top">
      <span>Chapter test · {esc(lesson.title("en"))}</span>
      <span class="timer" data-timer aria-live="off">20:00</span>
    </div>
    {''.join(panels)}
    <div class="runner-nav">
      <button class="btn btn--small" type="button" data-runner-prev>← Previous</button>
      <span class="caption" data-runner-position>Question 1 of {len(checks)}</span>
      <button class="btn btn--small btn--primary" type="button" data-runner-next>Next →</button>
      <button class="btn btn--small btn--ghost" type="button" data-runner-submit>Submit paper</button>
    </div>
    <p class="form-status" data-runner-status role="status" style="margin-top:0.5rem"></p>
  </div>
  <aside class="answer-sheet" aria-label="Answer sheet">
    <h2>Answer sheet</h2>
    <div class="bubble-grid">{''.join(bubbles)}</div>
    <div class="legend"><span class="l-answered">answered</span><span class="l-flagged">flagged</span><span>unseen</span></div>
    <p class="caption" style="margin-top:0.6rem">A real paper is timed and stored per attempt. This runner is a demo: nothing is submitted anywhere.</p>
  </aside>
</div>"""
    return app_page("app/tests/runner/index.html", title="Test runner", kicker=["App", "Tests", "Runner"],
                    h1="The exam paper, with a runner.", note="Timer, question navigation, flagging, an answer sheet and a result. Fixture questions from a live chapter.",
                    main=main, side="")


# --------------------------------------------------------------------------
# Progress + SWOT
# --------------------------------------------------------------------------

def progress(ctx) -> Page:
    rows = [
        ("Motion in a Straight Line", 14, 16, 88, "A"),
        ("Laws of Motion", 11, 16, 69, "B"),
        ("Units and Measurement", 9, 13, 69, "B"),
        ("Motion in a Plane", 6, 12, 50, "C"),
        ("How Forces Affect Motion", 10, 13, 77, "B"),
    ]
    marks = "".join(
        f"<tr><td>{esc(name)}</td><td class=\"num\">{done}/{total}</td>"
        f"<td class=\"num\">{acc}%</td><td class=\"col-bar\"><span class=\"bar\" aria-hidden=\"true\"><span style=\"width:{acc}%\"></span></span></td>"
        f"<td class=\"grade\">{esc(grade)}</td></tr>"
        for name, done, total, acc, grade in rows
    )
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    weekly = "".join(
        f'<div class="{"has-work" if i in (0, 1, 3, 5) else ""}"><span class="day-label">{d}</span>'
        f'<span class="day-mark">{["3 checks", "1 chapter", "", "2 sims", "", "5 checks", ""][i]}</span></div>'
        for i, d in enumerate(days)
    )
    swot = [
        ("S", "Strengths", "High accuracy, ready to build on.", [("Motion in a Straight Line · 88%", "16 checks"), ("How Forces Affect Motion · 77%", "13 checks")]),
        ("W", "Weaknesses", "Low accuracy, needs a re-read.", [("Motion in a Plane · 50%", "12 checks"), ("Kinematic equations · 42%", "5 checks")]),
        ("O", "Opportunities", "Not attempted, high exam weight.", [("Laws of Motion · sec-05", "weight 3"), ("Units and Measurement · sec-02", "weight 2")]),
        ("T", "Threats", "Low accuracy and high exam weight together.", [("Laws of Motion · sec-03", "weight 3"), ("Electricity · b-12", "weight 2")]),
    ]
    cells = "".join(
        f'<div class="swot-cell"><h3><span class="swot-key">{k}</span>{esc(name)}</h3><p>{esc(desc)}</p>'
        f'<ul>{"".join(f"<li><span>{esc(item)}</span><span class=\"mono\">{esc(meta)}</span></li>" for item, meta in items)}</ul></div>'
        for k, name, desc, items in swot
    )
    main = f"""
<div class="report-card">
  <div class="report-head"><h2>Report card</h2><span class="mono">Demo learner · Class 11 · Term 1 · not a real student record</span></div>
  <table class="marks">
    <caption class="sr-only">Chapter marks, demo data</caption>
    <thead><tr><th scope="col">Chapter</th><th scope="col" class="num">Checks</th><th scope="col" class="num">Accuracy</th><th scope="col" class="col-bar"><span class="sr-only">Bar</span></th><th scope="col">Grade</th></tr></thead>
    <tbody>{marks}</tbody>
  </table>
  <div style="margin-top:1rem">
    <h2 style="font-size:1rem">Weekly rhythm</h2>
    <div class="weekly">{weekly}</div>
  </div>
</div>
<div class="swot" style="margin-top:1.5rem" aria-label="SWOT page">
  {cells}
</div>
<p class="caption" style="margin-top:0.5rem">SWOT is four quadrants placed by accuracy and exam weight: a chapter can be a strength on accuracy but a threat if the exam weight is high and the data is thin.</p>"""
    side = (
        side_card("Report card", "<p>Marks, weekly rhythm, chapter states and recent activity come from progress events. This page shows a demo learner.</p>")
        + side_card("SWOT", "<p>S strength · W weakness · O opportunity · T threat. Placement uses accuracy against the median, with exam weight as priority inside each quadrant.</p>")
        + side_card("API shape", "<p class=\"mono\" style=\"font-size:0.75rem;line-height:1.5\">GET /v1/progress/summary<br>GET /v1/progress/chapters/{id}<br>GET /v1/swot<br>GET /v1/swot/explain</p>")
    )
    return app_page("app/progress/index.html", title="Progress & SWOT", kicker=["App", "Progress"],
                    h1="A report card and a SWOT page.", note="Marks, a weekly rhythm and four annotated quadrants. Demo learner, clearly labelled.",
                    main=main, side=side)


# --------------------------------------------------------------------------
# Settings
# --------------------------------------------------------------------------

def settings(ctx) -> Page:
    main = """
<form class="pref-form" data-prefs>
  <fieldset class="field" style="border:0;padding:0;margin:0">
    <legend style="font-family:var(--font-sans);font-size:var(--fs-caption);font-weight:600;margin-bottom:0.35rem">Reading language</legend>
    <div class="choice-row">
      <label class="choice"><input type="radio" name="language" value="en" checked> English</label>
      <label class="choice"><input type="radio" name="language" value="hi"> हिन्दी</label>
      <label class="choice"><input type="radio" name="language" value="hi-Latn"> Hinglish</label>
    </div>
    <p class="field-hint">Every lesson is published in all three. This preference is stored on this device.</p>
  </fieldset>
  <div class="field">
    <label for="narration-speed">Narration speed</label>
    <select id="narration-speed" name="narration-speed">
      <option value="0.85">0.85× · slower</option>
      <option value="1" selected>1× · normal</option>
      <option value="1.15">1.15× · faster</option>
      <option value="1.3">1.3× · fastest</option>
    </select>
    <p class="field-hint">Applies to the lesson audio player when narration exists.</p>
  </div>
  <div class="field">
    <label for="text-size">Text size</label>
    <select id="text-size" name="text-size">
      <option value="16">Standard</option>
      <option value="17" selected>Comfortable (17px)</option>
      <option value="19">Large</option>
    </select>
    <p class="field-hint">The page never drops below 16px, and the layout survives 200% zoom.</p>
  </div>
  <div>
    <div class="switch-row"><span class="switch-label"><strong>Reduce motion</strong><span>Page settle, underline draw and ink ripple are switched off.</span></span>
      <button class="switch" type="button" role="switch" aria-checked="false" data-pref="reduced-motion" aria-label="Reduce motion"></button></div>
    <div class="switch-row"><span class="switch-label"><strong>Autoplay narration</strong><span>Play a block's audio when it scrolls into view.</span></span>
      <button class="switch" type="button" role="switch" aria-checked="false" data-pref="autoplay-audio" aria-label="Autoplay narration"></button></div>
    <div class="switch-row"><span class="switch-label"><strong>Strong focus ring</strong><span>A thicker annotation-blue focus ring on every control.</span></span>
      <button class="switch" type="button" role="switch" aria-checked="false" data-pref="strong-focus" aria-label="Strong focus ring"></button></div>
  </div>
  <div class="form-actions">
    <button class="btn btn--primary" type="submit">Save preferences</button>
    <button class="btn btn--ghost" type="button" data-prefs-clear>Clear this device's data</button>
    <span class="form-status" data-prefs-status role="status"></span>
  </div>
</form>
<div class="margin-panel" style="margin-top:1.5rem;border-top:1px solid var(--rule-strong);padding-top:0.75rem">
  <h2>What this page can actually do</h2>
  <p class="small">Preferences here are saved in this browser's local storage. There is no account, so nothing follows you to another device. Clearing it removes the preferences, the consent record and the device pseudonym.</p>
</div>"""
    side = (
        side_card("No account", "<p>Settings are device-local. Accounts are not built yet; when they arrive, this page will name what syncs.</p>")
        + side_card("What is stored", "<p>Language, speed, text size, motion preference, autoplay, focus style. Nothing is sent anywhere by this preview.</p>")
    )
    return app_page("app/settings/index.html", title="Settings", kicker=["App", "Settings"],
                    h1="Preferences, on this device.", note="A preferences page that saves locally and says so. No fake account fields.",
                    main=main, side=side)


# --------------------------------------------------------------------------
# Study plan
# --------------------------------------------------------------------------

def plan(ctx) -> Page:
    blocks = [
        ("Week 1 · Mon–Wed", "Re-read and drill", [("Motion in a Straight Line", "Class 11", "read + 8 checks"), ("How Forces Affect Motion", "Class 9", "read + sim")]),
        ("Week 1 · Thu–Fri", "Weak spots", [("Kinematic equations", "Class 11", "5 checks"), ("Units and Measurement", "Class 11", "re-read sec-02")]),
        ("Week 2 · Mon–Tue", "New chapter", [("Laws of Motion", "Class 11", "read sec-01–03"), ("Describing Motion", "Class 9", "sim + checks")]),
        ("Week 2 · Wed–Fri", "Test yourself", [("Chapter test · Motion", "Class 11", "10 questions"), ("Practice set · Forces", "Class 9", "5 questions")]),
    ]
    slips = "".join(
        f'<div class="plan-slip"><p class="plan-when">{esc(when)}</p><h2>{esc(name)}</h2>'
        f'<ul>{"".join(f"<li><span>{esc(item)}</span><span class=\"mono\">{esc(klass)}</span><span class=\"mono\">{esc(what)}</span></li>" for item, klass, what in items)}</ul></div>'
        for when, name, items in blocks
    )
    main = f"""
<div class="plan-grid">{slips}</div>
<p class="source-note">A plan is a schedule over the chapters that actually exist. This demo builds one from the ten live chapters; weak areas come from the SWOT quadrants when real progress data exists.</p>
<h2 style="font-size:1.1rem;margin-top:1.5rem">This plan's assumptions</h2>
<dl class="glossary">
  <dt>Goal</dt><dd>Finish one chapter a week and re-check weak concepts.</dd>
  <dt>Time</dt><dd>About 30 minutes a day, five days a week.</dd>
  <dt>Source</dt><dd>Published catalogue + demo SWOT entries.</dd>
  <dt>Not included</dt><dd>Test series dates, school exam dates, or a parent view.</dd>
</dl>"""
    side = (
        side_card("Plan logic", "<p>Weak areas first, then new chapters, then a test. Each slip names the chapter, the class and the work.</p>")
        + side_card("API shape", "<p class=\"mono\" style=\"font-size:0.75rem;line-height:1.5\">GET /v1/swot<br>GET /v1/progress/summary<br>…/personalized plan</p>")
    )
    return app_page("app/plan/index.html", title="Study plan", kicker=["App", "Personalized learning"],
                    h1="A study plan you can read.", note="A weekly schedule built from live chapters and demo weak areas. No streaks, no guilt, no invented predictions.",
                    main=main, side=side)


# --------------------------------------------------------------------------
# Admin register
# --------------------------------------------------------------------------

def admin(ctx) -> Page:
    register_rows = []
    for lesson in ctx.lessons:
        counts = lesson.counts()
        register_rows.append(
            f"<tr><td>{esc(lesson.lesson_id)}</td><td class=\"num\">{lesson.klass}</td>"
            f"<td class=\"num\">{counts.get('lesson_blocks', 0)}</td><td class=\"num\">{counts.get('checks', 0)}</td>"
            f"<td class=\"num\">{counts.get('simulations', 0)}</td><td class=\"num\">{counts.get('diagrams', 0)}</td>"
            f"<td class=\"mono\">{len([l for l in data.LOCALES if l in lesson.i18n])} locales</td>"
            f"<td><span class=\"tag tag--live\">published</span></td></tr>"
        )
    sessions = [
        ("demo-s-0001", "class-11-motion-in-a-straight-line", "11", "hi-Latn", "voice", 7, "09:12"),
        ("demo-s-0002", "class-9-how-forces-affect-motion", "9", "en", "read", 3, "10:04"),
        ("demo-s-0003", "class-11-laws-of-motion", "11", "hi", "voice", 12, "11:40"),
        ("demo-s-0004", "class-10-electricity", "10", "en", "read", 2, "14:18"),
    ]
    credits = [
        ("prisma", "stt", 1240, 980, "-21%"),
        ("timbre", "tts", 860, 790, "-8%"),
        ("gemma_gpu", "llm", 340, 305, "-10%"),
    ]
    stats = [
        ("Chapters", str(len(ctx.lessons)), "published"),
        ("Editions", f"{sum(len(l.i18n) for l in ctx.lessons)}", "locales"),
        ("Blocks", str(sum(len(l.blocks('en')) for l in ctx.lessons)), "English"),
        ("Audio", str(sum(len(l.narration()) for l in ctx.lessons)), "narrated blocks (English)"),
    ]
    main = f"""
<dl class="stat-row">{''.join(f'<div class="stat"><dt>{esc(k)}</dt><dd>{esc(v)} <small>{esc(s)}</small></dd></div>' for k, v, s in stats)}</dl>

<section class="admin-section">
  <div class="admin-section-head"><h2>Content register</h2><p>Generated from the manifest of every published chapter. This is the real ledger, not a fixture.</p></div>
  <div class="table-scroll" tabindex="0" role="region" aria-label="Scrollable table"><table class="ledger">
    <caption>Published chapters · manifest counts</caption>
    <thead><tr><th scope="col">Lesson</th><th scope="col" class="num">Class</th><th scope="col" class="num">Blocks</th><th scope="col" class="num">Checks</th><th scope="col" class="num">Sims</th><th scope="col" class="num">Diagrams</th><th scope="col">Languages</th><th scope="col">State</th></tr></thead>
    <tbody>{''.join(register_rows)}</tbody>
  </table></div>
</section>

<section class="admin-section">
  <div class="admin-section-head"><h2>Sessions</h2><p>Pseudonymous rows: id, topic, duration, turns. Zero transcripts. Fixture rows, labelled demo.</p></div>
  <div class="table-scroll" tabindex="0" role="region" aria-label="Scrollable table"><table class="ledger">
    <caption>Today · demo fixtures</caption>
    <thead><tr><th scope="col">Session</th><th scope="col">Topic</th><th scope="col" class="num">Class</th><th scope="col">Lang</th><th scope="col">Mode</th><th scope="col" class="num">Turns</th><th scope="col">Started</th></tr></thead>
    <tbody>{''.join(f'<tr><td class="mono">{esc(a)}</td><td>{esc(b)}</td><td class="num">{esc(c)}</td><td class="mono">{esc(d)}</td><td>{esc(e)}</td><td class="num">{f}</td><td class="mono">{esc(g)}</td></tr>' for a, b, c, d, e, f, g in sessions)}</tbody>
  </table></div>
</section>

<section class="admin-section">
  <div class="admin-section-head"><h2>Credits</h2><p>Ledger totals and reconciliation drift. Fixture numbers, labelled demo.</p></div>
  <div class="table-scroll" tabindex="0" role="region" aria-label="Scrollable table"><table class="ledger">
    <caption>Today · demo fixtures</caption>
    <thead><tr><th scope="col">Model</th><th scope="col">Use</th><th scope="col" class="num">Used</th><th scope="col" class="num">Budget</th><th scope="col" class="num">Drift</th></tr></thead>
    <tbody>{''.join(f'<tr><td class="mono">{esc(a)}</td><td>{esc(b)}</td><td class="num">{c}</td><td class="num">{d}</td><td class="num">{esc(e)}</td></tr>' for a, b, c, d, e in credits)}</tbody>
  </table></div>
</section>"""
    side = (
        side_card("Register", "<p>The content table is generated from the published manifests. The session and credit tables are clearly labelled demo fixtures.</p>")
        + side_card("Zero transcripts", "<p>Admin sees session metadata only: id, topic, class, language, mode, turns, times. Never transcript text.</p>")
        + side_card("API shape", "<p class=\"mono\" style=\"font-size:0.75rem;line-height:1.5\">GET /admin/summary<br>GET /admin/sessions<br>GET /admin/credits<br>GET /admin/guard</p>")
    )
    return app_page("app/admin/index.html", title="Admin register", kicker=["Admin", "Register"],
                    h1="The register and the ledger.", note="A content register built from real manifests, plus clearly labelled demo session and credit tables.",
                    main=main, side=side)


# --------------------------------------------------------------------------

def build(ctx) -> list[Page]:
    return [hub(ctx), practice(ctx), speaking(ctx), tests(ctx), runner(ctx), progress(ctx), settings(ctx), plan(ctx), admin(ctx)]
