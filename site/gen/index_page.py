"""The cover page: an asymmetric cover spread that opens the notebook."""

from __future__ import annotations

import re

from . import data, lessons
from .chrome import Page, esc, eyebrow, url_for

FAQ_TEXT = (
    "Is this for Class 9 or Class 10?As of 16 November 2026, Class 9 and Class 11 have live lessons. "
    "Class 10 and Class 12 pages exist but have no published chapter yet. The catalogue says what is open. "
    "Do I need an account?No. Open a chapter and start. Accounts are not built yet; when they arrive they "
    "are for saving progress across devices, not for reading. "
    "Is it free?Yes during launch. Reading, simulations, checks and typing are free. The voice tutor is in "
    "development; when it ships it will use a small daily voice-credit budget. "
    "Is my voice recorded?Voice is in development. When it ships, no raw audio will be kept: speech will be "
    "transcribed, the recording discarded, and the transcript kept for 7 days and deletable. "
    "Will it just give me the answer?No. It explains the step, points at the page, and asks you to check. "
    "Practice and chapter tests are next; the check is how you prove it today. "
    "Is this CBSE?Lessons are written from NCERT and openly licensed sources. Zivon is not affiliated with "
    "CBSE or NCERT. Exam-pattern practice, when it ships, will say clearly what it is and what it is not."
)


def faq_pairs() -> list[tuple[str, str]]:
    chunks = [c.strip() for c in re.split(r"(?<=\?)(?=[A-Z])", FAQ_TEXT) if c.strip()]
    pairs = []
    for chunk in chunks:
        question, sep, answer = chunk.partition("?")
        if sep:
            pairs.append((question.strip() + "?", answer.strip()))
    return pairs


def cover(ctx) -> str:
    lesson = next((l for l in ctx.lessons if l.topic == "how-forces-affect-motion"), ctx.lessons[0])
    diagram_block = next((b for b in lesson.blocks("en") if b.get("type") == "diagram"), None)
    check_block = next((b for b in lesson.blocks("en") if b.get("id") == "b-07"), None)
    if check_block is None:
        check_block = next((b for b in lesson.blocks("en") if b.get("type") == "check"), None)
    lesson_href = url_for(data.lesson_route(lesson, "en"), "index.html")
    doc = lesson.doc("en")

    figure = ""
    if diagram_block:
        spec = diagram_block.get("spec") or {}
        svg = lessons.prepare_svg(spec.get("svg") or "", spec.get("caption") or "")
        figure = f"""
<figure class="cover-fig">
  <div class="cover-fig-svg">{svg}</div>
  <figcaption>
    <span class="fig-label">Fig. 0.1</span>
    {esc(spec.get("caption") or "")}
    <span style="display:block;margin-top:0.35rem">
      <a class="link" href="{lesson_href}">Class {lesson.klass} · {esc(lesson.title("en"))} · Read the chapter →</a>
    </span>
  </figcaption>
</figure>"""

    check_html = lessons.render_check(check_block, doc, scope="home-") if check_block else ""

    return f"""
<section class="cover">
  <div class="shell">
    <div class="cover-grid">
      <div class="cover-main">
        <div class="cover-kicker"><span>Class 9–12 Physics</span><span>English / हिन्दी / Hinglish</span><span>Field Notes · 01</span></div>
        <h1 class="cover-title">Ask the page. <em>Out loud.</em> In Hinglish.</h1>
        <p class="cover-sub">Zivon is a Physics page with a tutor inside it. Ask about the paragraph you are reading, in the language you think in — it answers, and shows you why.</p>
        <div class="cover-actions">
          <a class="btn btn--primary" href="{url_for('courses/', 'index.html')}">Open a chapter</a>
          <a class="btn btn--ghost" href="{url_for('method/', 'index.html')}">How a page is made</a>
        </div>
        <p class="cover-note">No account. Reading, simulations and checks are free. · NCERT-based · Free during launch</p>
      </div>

      <aside class="cover-aside" aria-label="Sample voice turn">
        <div class="margin-dialogue">
          <p class="margin-dialogue-head">Sample voice turn · Hinglish</p>
          <div class="turn"><span class="turn-who">You</span><span class="turn-said">Sir, net force ka matlab kya hai? Yahan 10 N aur 6 N same direction mein hain.</span></div>
          <div class="turn turn--zivon"><span class="turn-who">Zivon</span><span class="turn-said">Net force is the single force left after adding them. Same direction, so add: 10 + 6 = 16 N to the right. The diagram in this paragraph shows it.</span></div>
          <div class="turn"><span class="turn-who">You</span><span class="turn-said">Toh 16 N right side?</span></div>
          <div class="turn turn--zivon"><span class="turn-who">Zivon</span><span class="turn-said">Haan — 16 N to the right. Now check: what would it be if the 6 N pointed the other way?</span></div>
          <p class="margin-dialogue-foot">Written to show the pattern, not a student testimonial. Not a recording: no student audio is used on this page.</p>
        </div>
        {figure}
        <p class="caption">The turn points at the diagram in the paragraph, not at a generic answer. The transcript is a sample.</p>
      </aside>

      <div class="cover-foot">
        <span><span class="mono">{len(ctx.lessons)}</span> published chapters · <span class="mono">{sum(len(l.i18n) for l in ctx.lessons)}</span> lesson editions · <span class="mono">{len(data.LOCALES)}</span> languages</span>
        <span class="mono">Zivon · Field Notes · 16 Nov 2026</span>
      </div>
    </div>
  </div>
</section>"""


def section_problem() -> str:
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("Why", "The part that does not work")}
      <h2 class="spread-title">The explanation is rarely missing. It is just not about your sentence.</h2>
      <p class="spread-note">A margin note on the old way of studying.</p>
    </div>
    <div class="essay-spread">
      <div class="essay-body prose">
        <p>A video explains the step. It does not answer your version of the question. So you rewind. Or guess. Or wait for tomorrow's class.</p>
        <p>Zivon exists because the gap is rarely “there is no explanation”. It is that the explanation is not for the exact sentence the student is stuck on. A video can explain the general case; it cannot see which sentence you are actually on. A page can: it has a position, a paragraph, a diagram and a check.</p>
      </div>
      <aside class="essay-margin" aria-label="Margin notes">
        <p class="note">If the tutor knows that position, it can answer the student's version of the question and point back at the evidence.</p>
        <p class="note note--ink">That is the whole bet.</p>
      </aside>
    </div>
  </div>
</section>"""


def section_how() -> str:
    steps = [
        ("01", "You speak.", "Your voice becomes text. English, Hindi, or the Hinglish you actually speak."),
        ("02", "The page is the context.", "The tutor gets the chapter, the block, and the diagram you are looking at."),
        ("03", "You hear the step.", "The answer comes back in your language, with the sentence that matters underlined."),
    ]
    cards = "".join(
        f'<div class="plan-slip"><p class="plan-when">Step {n}</p><h2>{esc(t)}</h2><p class="small">{esc(d)}</p></div>'
        for n, t, d in steps
    )
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("How it works")}
      <h2 class="spread-title">The answer is on the page. Not a chat window beside a PDF.</h2>
      <p class="spread-note">The tutor reads the block you are on, then points back at it.</p>
    </div>
    <div class="plan-grid">{cards}</div>
  </div>
</section>"""


def section_page(ctx) -> str:
    lesson = next((l for l in ctx.lessons if l.topic == "how-forces-affect-motion"), ctx.lessons[0])
    diagram_block = next((b for b in lesson.blocks("en") if b.get("id") == "b-05"), None)
    if not diagram_block:
        diagram_block = next((b for b in lesson.blocks("en") if b.get("type") == "diagram"), None)
    spec = (diagram_block or {}).get("spec") or {}
    svg = lessons.prepare_svg(spec.get("svg") or "", spec.get("caption") or "")
    href = url_for(data.lesson_route(lesson, "en"), "index.html")
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("The page it points at")}
      <h2 class="spread-title">Class {lesson.klass} · Forces</h2>
      <p class="spread-note">Two forces act on the same block. In the top picture they point the same way; in the bottom picture they oppose each other.</p>
    </div>
    <div class="essay-spread">
      <div class="essay-body">
        <figure class="ink-figure">
          <div class="ink-figure-svg">{svg}</div>
          <figcaption><span class="fig-label">Fig. 0.2</span><span>{esc(spec.get("caption") or "")}</span></figcaption>
        </figure>
      </div>
      <aside class="essay-margin" aria-label="Margin notes">
        <p class="note">The same diagram pattern as the live lesson. The tutor uses it to answer the doubt, not to replace it.</p>
        <dl class="margin-fact"><dt>Try it</dt><dd><a href="{href}">Read the full chapter →</a></dd></dl>
      </aside>
    </div>
  </div>
</section>"""


def section_proof(ctx) -> str:
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("Proof, not trust me")}
      <h2 class="spread-title">Every explanation can be traced.</h2>
      <p class="spread-note">Source packs: NCERT Science, Grade 9 (2025) · NCERT Physics Part I, Class XI · a source pack recorded with every lesson.</p>
    </div>
    <div class="essay-spread">
      <div class="essay-body prose">
        <p>Each lesson is written from a named NCERT chapter, and a fact review compares the page against that source pack before it publishes.</p>
        <p>The tutor can be wrong — the source pack is recorded with the lesson, and the problem report is one tap away.</p>
        <p class="caption" style="margin-top:1rem">Zivon is not affiliated with CBSE or NCERT. Lessons are paraphrased from officially free NCERT material and openly licensed sources; they are not official textbook reproductions.</p>
        <p style="margin-top:1rem"><a class="btn" href="{url_for('method/', 'index.html')}">How a page is made →</a></p>
      </div>
      <aside class="essay-margin" aria-label="Margin notes">
        <p class="note">A confident sentence is not proof; the source is.</p>
        <dl class="margin-fact"><dt>Pipeline</dt><dd>Curate → generate → build visuals → check the physics → review code and page → translate and publish.</dd></dl>
      </aside>
    </div>
  </div>
</section>"""


def section_check(check_html: str) -> str:
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("After the paragraph")}
      <h2 class="spread-title">Read it. Then prove it.</h2>
      <p class="spread-note">A short check after the paragraph is live now. Five-question practice and a chapter test are not built yet; the catalogue says what each chapter has instead of pretending.</p>
    </div>
    <div class="essay-spread">
      <div class="essay-body">
        <p class="caption" style="margin-bottom:0.5rem">Check · live lesson pattern · one of the real checks in Class 9 · How Forces Affect Motion</p>
        {check_html}
      </div>
      <aside class="essay-margin" aria-label="Margin notes">
        <p class="note">The check is not a score badge. It tells you which idea to look at again.</p>
        <dl class="margin-fact"><dt>Feedback</dt><dd>Names the reasoning, not just the answer. “Why?” unfolds the explanation and what the question checks.</dd></dl>
      </aside>
    </div>
  </div>
</section>"""


def section_coverage(ctx) -> str:
    rows = []
    for klass in data.CLASSES:
        items = ctx.classes.get(klass, [])
        if items:
            rows.append(
                f"<tr><th scope=\"row\">Class {klass}</th><td>{len(items)} chapter(s) · reading, diagrams, simulations, checks</td>"
                "<td class=\"mono\">EN · हिं · Hinglish</td></tr>"
            )
        else:
            rows.append(
                f"<tr><th scope=\"row\">Class {klass}</th><td>Course page only · no published chapter yet</td>"
                "<td class=\"mono\">—</td></tr>"
            )
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("Coverage")}
      <h2 class="spread-title">Start with what is live.</h2>
      <p class="spread-note">The catalogue lists a chapter only when its lesson exists. A class with no published chapter says so. It never links to a page that is not there.</p>
    </div>
    <div class="essay-spread">
      <div class="essay-body">
        <div class="table-scroll"><table class="ledger">
          <caption>Classes with live chapters · generated from the published catalogue</caption>
          <thead><tr><th scope="col">Class</th><th scope="col">What is live</th><th scope="col">Languages</th></tr></thead>
          <tbody>{''.join(rows)}</tbody>
        </table></div>
        <p class="small" style="margin-top:0.75rem">As of 16 November 2026, Class 9 and Class 11 have live lessons. Class 10 and Class 12 pages exist and name their status. Open the catalogue for the current list.</p>
        <p style="margin-top:0.75rem"><a class="btn" href="{url_for('catalogue/', 'index.html')}">Open the catalogue</a></p>
      </div>
      <aside class="essay-margin" aria-label="Margin notes">
        <p class="note">A class with no published chapter says so; nothing is hidden behind a dead link.</p>
      </aside>
    </div>
  </div>
</section>"""


def section_privacy() -> str:
    facts = [
        ("Audio", "Not kept.", "Your speech is transcribed and the recording is discarded."),
        ("Transcript", "Kept for 7 days server-side,", "and deletable from the privacy page."),
        ("Who sees it", "You.", "No parent view, no ads, no leaderboard, no sale of data."),
    ]
    rows = "".join(
        f'<dl class="margin-fact"><dt>{esc(k)}</dt><dd><strong>{esc(v)}</strong> {esc(rest)}</dd></dl>'
        for k, v, rest in facts
    )
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("Privacy")}
      <h2 class="spread-title">Your voice is not a recording.</h2>
      <p class="spread-note">Specific facts, not a shield icon. The voice tutor is in development; these are the rules it will follow when it ships.</p>
    </div>
    <div class="essay-spread">
      <div class="essay-body prose">
        <p>No accounts yet. No raw audio kept. And you can erase everything from this device anytime.</p>
        <p>The microphone stays off until you grant consent on this device; declining leaves reading, simulations and checks usable.</p>
        <p><a class="btn" href="{url_for('privacy/', 'index.html')}">Read the data summary →</a></p>
      </div>
      <aside class="essay-margin" aria-label="Margin notes">{rows}</aside>
    </div>
  </div>
</section>"""


def section_built() -> str:
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("Built in public")}
      <h2 class="spread-title">Built in public, one page at a time.</h2>
      <p class="spread-note">Archit · 16 Nov 2026 · <a class="link" href="{url_for('about/', 'index.html')}">the longer story</a></p>
    </div>
    <div class="essay-spread">
      <div class="essay-body prose">
        <p>I'm Archit. I'm building Zivon from the source pack up: write the page, check the physics, translate it, publish it. The log shows what shipped and what broke. The pages are the proof.</p>
        <p class="caption" style="margin-top:0.75rem">Not ready yet: the voice tutor, accounts, practice and chapter tests, and a consented student recording. The transcript above is a sample.</p>
      </div>
      <aside class="essay-margin" aria-label="Margin notes">
        <p class="note note--ink">Started 2026 · Physics, Class 9–12 · built in public.</p>
      </aside>
    </div>
  </div>
</section>"""


def section_faq() -> str:
    pairs = faq_pairs()
    items = "".join(
        f'<details class="reveal" style="margin-top:0.5rem"><summary><span class="reveal-title">{esc(q)}</span>'
        f'<span class="reveal-hint">answer</span></summary><div class="reveal-body"><p>{esc(a)}</p></div></details>'
        for q, a in pairs
    )
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("Questions", "Still wondering")}
      <h2 class="spread-title">Questions a student actually asks.</h2>
      <p class="spread-note">Answers in plain language, including the ones about what does not exist yet.</p>
    </div>
    <div class="essay-spread">
      <div class="essay-body">{items}</div>
      <aside class="essay-margin" aria-label="Margin notes">
        <p class="note">If a page is broken, the status table will not know. Report it on the contact page; that is how it gets fixed.</p>
      </aside>
    </div>
  </div>
</section>"""


def section_close() -> str:
    return f"""
<section class="section">
  <div class="shell">
    <div class="spread-head">
      {eyebrow("Start")}
      <h2 class="spread-title">One chapter is enough to know.</h2>
      <p class="spread-note">Start with Class 9 · How Forces Affect Motion. Ask the first doubt out loud.</p>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:1rem;align-items:center;justify-content:space-between;border-top:3px double var(--ink);padding-top:1rem">
      <div style="display:flex;flex-wrap:wrap;gap:0.75rem">
        <a class="btn btn--primary" href="{url_for('courses/', 'index.html')}">Open a chapter</a>
        <a class="btn" href="{url_for('status/', 'index.html')}">See what works today</a>
      </div>
      <p class="caption">No account. Free during launch. Audio not kept.</p>
    </div>
  </div>
</section>"""


def build_index(ctx) -> Page:
    lesson = next((l for l in ctx.lessons if l.topic == "how-forces-affect-motion"), ctx.lessons[0])
    check_block = next((b for b in lesson.blocks("en") if b.get("id") == "b-07"), None)
    if check_block is None:
        check_block = next((b for b in lesson.blocks("en") if b.get("type") == "check"), None)
    check_html = lessons.render_check(check_block, lesson.doc("en"), scope="home-") if check_block else ""
    body = (
        cover(ctx)
        + section_problem()
        + section_how()
        + section_page(ctx)
        + section_proof(ctx)
        + section_check(check_html)
        + section_coverage(ctx)
        + section_privacy()
        + section_built()
        + section_faq()
        + section_close()
    )
    return Page(
        route="index.html",
        title="Zivon — Ask the page. Out loud. In Hinglish.",
        description="A Physics page with a tutor inside it. Class 9–12, in English, Hindi and Hinglish.",
        body=f'<main id="main">{body}</main>',
        script="lesson",
        kind="public",
    )
