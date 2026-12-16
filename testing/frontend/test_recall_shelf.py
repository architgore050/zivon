"""Recall shelf (`ZivonRecall`, device-local spaced review of answered checks).

Contract (`docs/frontend/improvements/recall-shelf.md`,
`docs/specs/frontend/lesson-shell.md` §13):

1. Static: the shell module, the dialog CSS, the bounded store key and the
   clear-data wipe list exist; no factory content under `frontend/courses/`
   was edited to add the feature.
2. An answered check is captured after the normal check flow, without
   changing its feedback text; a correct answer comes back in one day, a
   wrong answer in ten minutes.
3. The shelf has honest empty, nothing-due, due and storage-blocked states.
4. Reviewing a due card hides the explanation until after the check, then
   shows the answer, the explanation and the next interval; a correct review
   advances the stage, a wrong one resets it.
5. The dialog is keyboard-operable (Esc closes, focus returns to the trigger),
   the option groups are labelled, and feedback is announced via aria-live.
6. 360 px: no horizontal overflow; controls meet the touch-target floor;
   the console is clean.

Key-free and offline: the real published lesson is served from `frontend/`.
"""

from __future__ import annotations

import json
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
STORE_KEY = "zivon.recall"


class RecallShelfStaticTests(unittest.TestCase):
    def test_module_css_and_store_contract_exist(self) -> None:
        self.assertIn("window.ZivonRecall = {", ZIVON_JS)
        self.assertIn('var RECALL_STORAGE_KEY = "zivon.recall"', ZIVON_JS)
        self.assertIn("RECALL_INTERVALS_DAYS = [1, 3, 7, 16, 35, 60]", ZIVON_JS)
        self.assertIn("RECALL_RETRY_MINUTES = 10", ZIVON_JS)
        self.assertIn('"zivon.recall"', ZIVON_JS.split("var WIPE_LOCAL_KEYS")[1].split("];")[0])
        self.assertIn(".zn-recall-sheet", ZIVON_CSS)
        self.assertIn("captureAttempt(fieldset, Boolean(correct), attempts)", ZIVON_JS)

    def test_shelf_text_is_rendered_with_text_content_not_markup(self) -> None:
        # The captured question/option/explanation text is public lesson text,
        # but it still crosses a storage boundary: the renderer must never use
        # innerHTML for it.
        recall_block = ZIVON_JS.split("8b. The recall shelf")[1].split("/* --------------- 9. Shell Injection")[0]
        self.assertNotIn("innerHTML", recall_block)

    def test_no_pipeline_or_backend_files_are_required(self) -> None:
        # The rationale records what the factory would need for optional
        # follow-ups; the concept itself is frontend-owned.
        doc = (REPO_ROOT / "docs" / "frontend" / "improvements" / "recall-shelf.md").read_text(encoding="utf-8")
        self.assertIn("Pipeline changes needed later", doc)
        self.assertIn("https://doi.org/10.1111/j.1467-9280.2006.01693.x", doc)
        self.assertIn("https://doi.org/10.1037/0033-2909.132.3.354", doc)


class RecallShelfBrowserTests(unittest.TestCase):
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

    # -- helpers ---------------------------------------------------------

    def _new_page(
        self,
        *,
        viewport: dict[str, int] | None = None,
        consent: str = "declined",
    ) -> tuple[Any, Page, list[str]]:
        context = self._browser.new_context(
            viewport=viewport or {"width": 1280, "height": 900},
        )
        context.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
        page = context.new_page()
        errors: list[str] = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        if consent:
            page.add_init_script(
                "try { localStorage.setItem('zivon.consent', '" + consent + "'); } catch (e) {}"
            )
        return context, page, errors

    def _open_lesson(self, **kwargs: Any) -> tuple[Any, Page, list[str]]:
        context, page, errors = self._new_page(**kwargs)
        page.goto(f"{self._base_url}{LESSON_URL}", wait_until="load")
        page.wait_for_function(
            "() => document.body.getAttribute('data-zn-lessonshell-mounted') === 'true'",
            timeout=5000,
        )
        page.wait_for_timeout(120)
        return context, page, errors

    def _answer_check(self, page: Page, block_id: str, value: str) -> None:
        page.evaluate(
            """([id, value]) => {
                const f = document.getElementById(id);
                const input = f.querySelector('input[type="radio"][value="' + value + '"]')
                    || f.querySelector('.zn-numeric-input');
                if (input.type === 'radio') input.checked = true;
                else input.value = value;
                f.querySelector('.zn-check-btn').click();
            }""",
            [block_id, value],
        )
        page.wait_for_timeout(80)

    def _recall_store(self, page: Page) -> dict[str, Any]:
        raw = page.evaluate(f"localStorage.getItem('{STORE_KEY}')")
        return json.loads(raw) if raw else {"v": 1, "cards": {}}

    # -- 1. empty state + trigger ---------------------------------------

    def test_empty_shelf_is_honest_and_the_trigger_is_in_the_appbar(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self.assertEqual(errors, [], f"clean load expected, got {errors}")
            self.assertEqual(page.locator("#zn-recall-toggle").count(), 1)
            self.assertTrue(page.locator("#zn-recall-toggle .zn-recall-count").is_hidden())
            page.click("#zn-recall-toggle")
            page.wait_for_selector("#zn-recall-sheet[open]")
            self.assertIn("No recall cards yet.", page.inner_text(".zn-recall-body"))
            self.assertIn("Kept on this device only", page.inner_text(".zn-recall-foot"))
            self.assertEqual(
                page.get_attribute("#zn-recall-sheet", "aria-labelledby"), "zn-recall-title"
            )
            page.keyboard.press("Escape")
            page.wait_for_function("() => !document.querySelector('#zn-recall-sheet').open")
            self.assertEqual(page.evaluate("document.activeElement.id"), "zn-recall-toggle")
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 2. capture + schedule ------------------------------------------

    def test_answered_check_is_captured_without_changing_its_feedback(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self._answer_check(page, "b-03", "1")  # correct (answer index 1)
            self.assertEqual(page.inner_text("#b-03 .zn-check-feedback"), "✓ Correct.")
            card = self._recall_store(page)["cards"]["class-9-physics/how-forces-affect-motion:b-03"]
            self.assertEqual(card["answer_index"], 1)
            self.assertEqual(card["format"], "mcq")
            self.assertEqual(len(card["options"]), 4)
            self.assertIn("Which statement about force is correct?", card["question"])
            self.assertTrue(card["explanation"])
            self.assertEqual(card["last_result"], True)
            self.assertEqual(card["attempts"], 1)
            self.assertEqual(card["lang"], "en")
            days = (card["due_at"] - card["updated_at"]) / 86400000
            self.assertAlmostEqual(days, 1.0, places=2)

            # A wrong answer returns in ten minutes and resets the stage.
            self._answer_check(page, "b-07", "1")  # b-07 answer index is 0
            self.assertEqual(page.inner_text("#b-07 .zn-check-feedback"), "✗ Not yet - try again.")
            wrong = self._recall_store(page)["cards"]["class-9-physics/how-forces-affect-motion:b-07"]
            self.assertEqual(wrong["last_result"], False)
            self.assertEqual(wrong["stage"], 0)
            minutes = (wrong["due_at"] - wrong["updated_at"]) / 60000
            self.assertAlmostEqual(minutes, 10.0, places=1)
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 3. nothing due -------------------------------------------------

    def test_nothing_due_state_names_the_next_recall(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self._answer_check(page, "b-03", "1")
            page.click("#zn-recall-toggle")
            page.wait_for_selector("#zn-recall-sheet[open]")
            self.assertIn("Nothing due right now.", page.inner_text(".zn-recall-summary"))
            self.assertIn("Next recall:", page.inner_text(".zn-recall-summary"))
            self.assertIn("You are caught up.", page.inner_text(".zn-recall-body"))
            self.assertEqual(page.locator(".zn-recall-card").count(), 0)
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 4. due review --------------------------------------------------

    def _make_due(self, page: Page) -> None:
        page.evaluate(
            """() => {
                const store = JSON.parse(localStorage.getItem('zivon.recall'));
                Object.values(store.cards).forEach((c) => { c.due_at = Date.now() - 1000; });
                localStorage.setItem('zivon.recall', JSON.stringify(store));
                window.ZivonRecall.refresh();
            }"""
        )

    def test_due_card_hides_explanation_then_advances_stage_on_correct(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self._answer_check(page, "b-03", "1")
            page.click("#zn-recall-toggle")
            page.wait_for_selector("#zn-recall-sheet[open]")
            page.keyboard.press("Escape")
            page.wait_for_function("() => !document.querySelector('#zn-recall-sheet').open")

            self._make_due(page)
            self.assertEqual(page.locator("#zn-recall-toggle .zn-recall-count").inner_text(), "1")
            page.click("#zn-recall-toggle")
            page.wait_for_selector("#zn-recall-sheet[open]")
            self.assertEqual(page.locator(".zn-recall-card").count(), 1)
            self.assertTrue(page.locator(".zn-recall-why").is_hidden())
            self.assertEqual(page.get_attribute(".zn-recall-opts", "role"), "radiogroup")
            self.assertEqual(
                page.get_attribute(".zn-recall-feedback", "aria-live"), "polite"
            )
            # Answer from memory; explanation is only revealed after Check.
            page.locator(".zn-recall-card input[value='1']").check()
            page.click(".zn-recall-card .zn-recall-check")
            page.wait_for_selector(".zn-recall-why:not([hidden])")
            self.assertIn("✓ Correct.", page.inner_text(".zn-recall-feedback"))
            self.assertIn("Next recall: in 3 days.", page.inner_text(".zn-recall-feedback"))
            self.assertIn("Your answer:", page.inner_text(".zn-recall-answer"))
            self.assertTrue(page.locator(".zn-recall-explanation").inner_text())
            card = self._recall_store(page)["cards"]["class-9-physics/how-forces-affect-motion:b-03"]
            self.assertEqual(card["stage"], 1)
            days = (card["due_at"] - card["last_reviewed_at"]) / 86400000
            self.assertAlmostEqual(days, 3.0, places=2)
            # Reviewing twice in one open card is blocked; the button is disabled.
            self.assertTrue(page.locator(".zn-recall-card .zn-recall-check").is_disabled())
            page.click(".zn-recall-close")
            page.wait_for_function("() => !document.querySelector('#zn-recall-sheet').open")
            self.assertEqual(page.evaluate("document.activeElement.id"), "zn-recall-toggle")
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    def test_wrong_review_resets_stage_and_shows_the_answer(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self._answer_check(page, "b-03", "1")
            self._make_due(page)
            page.click("#zn-recall-toggle")
            page.wait_for_selector("#zn-recall-sheet[open]")
            page.locator(".zn-recall-card input[value='0']").check()
            page.click(".zn-recall-card .zn-recall-check")
            page.wait_for_selector(".zn-recall-why:not([hidden])")
            self.assertIn("✗ Not yet.", page.inner_text(".zn-recall-feedback"))
            self.assertIn("Next recall: in about 10 minutes.", page.inner_text(".zn-recall-feedback"))
            self.assertIn("The answer:", page.inner_text(".zn-recall-answer"))
            self.assertIn("Force needs a direction", page.inner_text(".zn-recall-answer"))
            card = self._recall_store(page)["cards"]["class-9-physics/how-forces-affect-motion:b-03"]
            self.assertEqual(card["stage"], 0)
            self.assertEqual(card["last_result"], False)
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    def test_numeric_check_round_trips_through_the_shelf(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self._answer_check(page, "b-38", "18000")  # numeric expected 18000
            self.assertEqual(page.inner_text("#b-38 .zn-check-feedback"), "✓ Correct.")
            card = self._recall_store(page)["cards"]["class-9-physics/how-forces-affect-motion:b-38"]
            self.assertEqual(card["format"], "numeric")
            self.assertEqual(card["answer"], "18000")
            self._make_due(page)
            page.click("#zn-recall-toggle")
            page.wait_for_selector("#zn-recall-sheet[open]")
            page.fill(".zn-recall-num", "18001")  # outside the 1% tolerance? 1/18000 < 1% -> accepted
            page.click(".zn-recall-check")
            page.wait_for_selector(".zn-recall-why:not([hidden])")
            self.assertIn("✓ Correct.", page.inner_text(".zn-recall-feedback"))
            self.assertIn("The answer: 18000", page.inner_text(".zn-recall-answer"))
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 5. storage blocked ---------------------------------------------

    def test_blocked_storage_shows_the_off_state_and_checks_still_work(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            page.evaluate(
                """() => {
                    const original = Storage.prototype.setItem;
                    window.__restoreSetItem = () => { Storage.prototype.setItem = original; };
                    Storage.prototype.setItem = function (key, value) {
                        if (String(key).indexOf('zivon.recall') === 0) throw new Error('blocked');
                        return original.call(this, key, value);
                    };
                }"""
            )
            self._answer_check(page, "b-03", "1")
            self.assertEqual(page.inner_text("#b-03 .zn-check-feedback"), "✓ Correct.")
            page.click("#zn-recall-toggle")
            page.wait_for_selector("#zn-recall-sheet[open]")
            self.assertIn("cannot save on this device", page.inner_text(".zn-recall-summary"))
            self.assertIn("The shelf is off in this browser.", page.inner_text(".zn-recall-body"))
            self.assertEqual(page.locator(".zn-recall-card").count(), 0)
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 6. 360 px frame -------------------------------------------------

    def test_mobile_360_has_no_overflow_and_targets_are_touch_sized(self) -> None:
        context, page, errors = self._open_lesson(viewport={"width": 360, "height": 740})
        try:
            self._answer_check(page, "b-03", "1")
            self._make_due(page)
            page.click("#zn-recall-toggle")
            page.wait_for_selector("#zn-recall-sheet[open]")
            self.assertEqual(
                page.evaluate("document.documentElement.scrollWidth - window.innerWidth"), 0
            )
            box = page.locator("#zn-recall-sheet").bounding_box()
            assert box is not None
            self.assertLessEqual(box["x"] + box["width"], 360)
            self.assertGreaterEqual(box["x"], 0)
            for selector in (".zn-recall-close", ".zn-recall-check", ".zn-recall-opt"):
                height = page.locator(selector).first.evaluate("el => el.getBoundingClientRect().height")
                self.assertGreaterEqual(height, 40, f"{selector} target is too short")
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()

    # -- 7. end-of-lesson row -------------------------------------------

    def test_end_of_lesson_row_reports_the_due_count(self) -> None:
        context, page, errors = self._open_lesson()
        try:
            self._answer_check(page, "b-03", "1")
            self._make_due(page)
            self.assertIn("Review 1 due check", page.inner_text("#zn-next-recall-btn"))
            self.assertIn("1 ready now", page.inner_text("#zn-next-recall-note"))
            page.locator("#zn-next-recall-btn").scroll_into_view_if_needed()
            page.click("#zn-next-recall-btn")
            page.wait_for_selector("#zn-recall-sheet[open]")
            self.assertEqual(errors, [], f"console/page errors: {errors}")
        finally:
            context.close()


if __name__ == "__main__":
    unittest.main()
