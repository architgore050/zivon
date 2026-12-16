"""How sure? — check confidence, explanation gating and error correction.

Contract (`docs/frontend/improvements/how-sure.md`,
`docs/specs/frontend/spec.md` §5 check row):

1. Static: the kit adds the confidence row, the explanation gate and the
   end-of-lesson session line; the rationale doc cites its sources.
2. The authored "Why?" explanation is hidden until the first Check; after
   the first wrong attempt it is visible (collapsed); after a second miss it
   opens for the student with a one-line hint.
3. The confidence row is hidden until the student commits to an answer, is an
   optional radiogroup (Check never blocks on it), resets when the answer
   changes, and appends a calibration sentence without changing the base
   feedback text ("✓ Correct." / "✗ Not yet - try again.").
4. The end-of-lesson session summary reports tried, first-try right,
   confidence-rated and "sure" counts; it is hidden before any attempt.
5. Numeric checks reveal the row when a number is typed.
6. 360 px: no horizontal overflow; the confidence targets are >= 40 px; the
   console is clean.

Key-free and offline; the real published lesson is served from `frontend/`.
"""

from __future__ import annotations

import unittest
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

import testing.frontend  # noqa: F401 - loud Playwright import guard
from testing.frontend import serve_static

REPO_ROOT = Path(__file__).resolve().parents[2]
FRONTEND = REPO_ROOT / "frontend"
ZIVON_JS = (FRONTEND / "assets" / "zivon.js").read_text(encoding="utf-8")
ZIVON_CSS = (FRONTEND / "assets" / "zivon.css").read_text(encoding="utf-8")
LESSON_URL = "/courses/class-9-physics/how-forces-affect-motion/index.html"


class HowSureStaticTests(unittest.TestCase):
    def test_kit_contract_strings_exist(self) -> None:
        self.assertIn("How sure are you?", ZIVON_JS)
        self.assertIn("checkBuildSureRow", ZIVON_JS)
        self.assertIn("checkConfidenceSentence", ZIVON_JS)
        self.assertIn("why.hidden = true", ZIVON_JS)
        self.assertIn("checkSessionStats", ZIVON_JS)
        self.assertIn(".zn-sure-opt", ZIVON_CSS)
        self.assertIn(".zn-next-checks", ZIVON_CSS)
        self.assertIn('id: "zn-check-summary"', ZIVON_JS)
        # The row is a radiogroup built with DOM calls, never markup injection.
        block = ZIVON_JS.split("function checkBuildSureRow")[1].split("function updateCheckSessionSummary")[0]
        self.assertNotIn("innerHTML", block)
        self.assertIn('row.setAttribute("role", "radiogroup")', block)

    def test_rationale_doc_and_public_copy_exist(self) -> None:
        doc = (REPO_ROOT / "docs" / "frontend" / "improvements" / "how-sure.md").read_text(encoding="utf-8")
        for url in (
            "https://doi.org/10.1037/0278-7393.27.6.1491",  # Butterfield & Metcalfe 2001
            "https://doi.org/10.3102/0034654307313795",  # Shute 2008
            "https://doi.org/10.1037/a0015729",  # Kornell, Hays & Bjork 2009
            "https://doi.org/10.3102/00346543073003277",  # Aleven et al. 2003
        ):
            self.assertIn(url, doc)
        method = (FRONTEND / "method" / "index.html").read_text(encoding="utf-8")
        self.assertIn("how sure you are", method)
        self.assertIn("after a second miss it opens for you", method)


class HowSureBrowserTests(unittest.TestCase):
    _pw: Any
    _browser: Any
    _server: Any
    _base_url: str

    @classmethod
    def setUpClass(cls) -> None:
        cls._pw = sync_playwright().start()
        cls._browser = cls._pw.chromium.launch(headless=True)
        cls._server = serve_static(FRONTEND)
        cls._base_url = cls._server.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls._server.__exit__(None, None, None)
        cls._browser.close()
        cls._pw.stop()

    def _open_lesson(self, *, viewport: dict[str, int] | None = None) -> tuple[Any, Page, list[str]]:
        context = self._browser.new_context(viewport=viewport or {"width": 1280, "height": 900})
        context.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
        page = context.new_page()
        errors: list[str] = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("try { localStorage.setItem('zivon.consent', 'declined'); } catch (e) {}")
        page.goto(f"{self._base_url}{LESSON_URL}", wait_until="load")
        page.wait_for_function(
            "() => document.body.getAttribute('data-zn-lessonshell-mounted') === 'true'",
            timeout=5000,
        )
        page.wait_for_timeout(120)
        return context, page, errors

    def _pick(self, page: Page, fieldset: str, value: str) -> None:
        page.check(f"{fieldset} input[type='radio'][value='{value}']")
        page.wait_for_timeout(40)

    # -- 1. explanation gating ------------------------------------------

    def test_explanation_is_hidden_until_first_check_then_opens_after_a_second_miss(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            why = page.locator("#b-08 .zn-check-why")
            self.assertTrue(why.is_hidden(), "Why? must not be readable before an attempt")
            self.assertTrue(page.locator("#b-08 .zn-sure").is_hidden())

            self._pick(page, "#b-08", "0")  # b-08 answer index is 1
            self.assertFalse(page.locator("#b-08 .zn-sure").is_hidden())
            page.click("#b-08 .zn-check-btn")
            self.assertIn("✗ Not yet - try again.", page.inner_text("#b-08 .zn-check-feedback"))
            self.assertFalse(why.is_hidden(), "the explanation is available after the first attempt")
            self.assertFalse(why.evaluate("el => el.open"), "it stays collapsed after one miss")

            page.click("#b-08 .zn-check-btn")
            self.assertIn(
                "The explanation is open below \u2014 read it, then try once more.",
                page.inner_text("#b-08 .zn-check-feedback"),
            )
            self.assertTrue(why.evaluate("el => el.open"), "second miss opens the explanation")
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 2. confidence row ----------------------------------------------

    def test_confidence_is_optional_keyboard_operable_and_changes_feedback(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self.assertTrue(page.locator("#b-03 .zn-sure").is_hidden())
            self._pick(page, "#b-03", "0")  # wrong; answer index is 1
            self.assertFalse(page.locator("#b-03 .zn-sure").is_hidden())
            group = page.locator("#b-03 .zn-sure-row")
            self.assertEqual(group.get_attribute("role"), "radiogroup")
            self.assertEqual(
                group.get_attribute("aria-labelledby"),
                page.locator("#b-03 .zn-sure-q").get_attribute("id"),
            )

            # Check without a confidence tap still works and keeps the base text.
            page.click("#b-03 .zn-check-btn")
            fb = page.inner_text("#b-03 .zn-check-feedback")
            self.assertEqual(fb, "✗ Not yet - try again.")

            # Pick "Sure"; keyboard arrows follow the language-bar roving pattern.
            first = page.locator("#b-03 .zn-sure-opt").nth(0)
            first.focus()
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(60)
            sure_states = page.eval_on_selector_all(
                "#b-03 .zn-sure-opt",
                "els => els.map(e => [e.getAttribute('aria-checked'), e.getAttribute('tabindex')])",
            )
            self.assertEqual(sure_states, [["false", "-1"], ["true", "0"], ["false", "-1"]])
            self.assertEqual(page.evaluate("document.activeElement.getAttribute('data-sure')"), "1")

            # The aria-checked state maps to the calibration sentence.
            page.click("#b-03 .zn-sure-opt[data-sure='2']")
            page.click("#b-03 .zn-check-btn")
            fb = page.inner_text("#b-03 .zn-check-feedback")
            self.assertTrue(fb.startswith("✗ Not yet - try again."), fb)
            self.assertIn("You were sure, so read the explanation carefully.", fb)
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    def test_correct_answer_with_confidence_and_reset_on_answer_change(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self._pick(page, "#b-07", "0")  # correct; answer index is 0
            page.click("#b-07 .zn-sure-opt[data-sure='1']")
            page.click("#b-07 .zn-check-btn")
            self.assertEqual(
                page.inner_text("#b-07 .zn-check-feedback"),
                "✓ Correct. Right, and close to what you thought.",
            )
            # Changing the chosen answer resets the confidence rating.
            self._pick(page, "#b-07", "1")
            states = page.eval_on_selector_all(
                "#b-07 .zn-sure-opt", "els => els.map(e => e.getAttribute('aria-checked'))"
            )
            self.assertEqual(states, ["false", "false", "false"])
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 3. numeric -----------------------------------------------------

    def test_numeric_field_reveals_confidence_when_a_number_is_typed(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self.assertTrue(page.locator("#b-38 .zn-sure").is_hidden())
            page.fill("#b-38 .zn-numeric-input", "18000")
            page.wait_for_timeout(80)
            self.assertFalse(page.locator("#b-38 .zn-sure").is_hidden())
            page.click("#b-38 .zn-sure-opt[data-sure='2']")
            page.click("#b-38 .zn-check-btn")
            fb = page.inner_text("#b-38 .zn-check-feedback")
            self.assertTrue(fb.startswith("✓ Correct."), fb)
            self.assertIn("Right, and you were sure.", fb)
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 4. session summary ---------------------------------------------

    def test_end_of_lesson_summary_reports_session_checks(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            summary = page.locator("#zn-check-summary")
            self.assertTrue(summary.is_hidden())
            # b-03 correct + sure
            self._pick(page, "#b-03", "1")
            page.click("#b-03 .zn-sure-opt[data-sure='2']")
            page.click("#b-03 .zn-check-btn")
            # b-07 wrong + sure
            self._pick(page, "#b-07", "1")
            page.click("#b-07 .zn-sure-opt[data-sure='2']")
            page.click("#b-07 .zn-check-btn")
            # b-08 wrong, then right, no confidence
            self._pick(page, "#b-08", "0")
            page.click("#b-08 .zn-check-btn")
            self._pick(page, "#b-08", "1")
            page.click("#b-08 .zn-check-btn")
            text = summary.inner_text()
            self.assertEqual(
                text,
                "Checks this session: 3. Right on the first try: 1. "
                "Confidence tapped on 2: 1 right. You were sure on 2: 1 right. "
                "The misses are worth a slow re-read.",
            )
            self.assertFalse(summary.is_hidden())
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 5. 360 px frame -------------------------------------------------

    def test_360_confidence_and_summary_fit_without_overflow(self) -> None:
        context, page, errors = self._open_lesson(viewport={"width": 360, "height": 740})
        try:
            self._pick(page, "#b-03", "0")
            page.click("#b-03 .zn-sure-opt[data-sure='2']")
            page.click("#b-03 .zn-check-btn")
            self.assertEqual(
                page.evaluate("document.documentElement.scrollWidth - window.innerWidth"), 0
            )
            for selector in ("#b-03 .zn-sure-opt", "#b-03 .zn-check-btn"):
                height = page.locator(selector).first.evaluate("el => el.getBoundingClientRect().height")
                self.assertGreaterEqual(height, 36, f"{selector} target is too short")
            self.assertGreaterEqual(
                page.locator("#b-03 .zn-sure-opt").first.evaluate("el => el.getBoundingClientRect().height"), 40
            )
            summary = page.locator("#zn-check-summary")
            self.assertFalse(summary.is_hidden())
            self.assertGreaterEqual(summary.bounding_box()["width"], 1)
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()


if __name__ == "__main__":
    unittest.main()
