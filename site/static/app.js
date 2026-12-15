/* ==========================================================================
   BENCH / workbench behaviour: practice score, timed runner
   ========================================================================== */
(function () {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function initPractice(root) {
    var score = $("[data-practice-score]", root);
    var meter = $("[data-practice-meter]", root);
    if (!score) return;
    var answered = 0, correct = 0;
    document.addEventListener("bench:check", function (e) {
      if (!e.detail || !e.detail.answered) return;
      answered += 1;
      if (e.detail.correct) correct += 1;
      score.textContent = correct + " / " + answered;
      if (meter) meter.style.setProperty("--v", Math.round((answered / 5) * 100) + "%");
    });
  }

  function fmtTime(seconds) {
    var m = Math.floor(seconds / 60), s = seconds % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function initRunner(root) {
    var runner = $("[data-test-runner]", root);
    if (!runner) return;
    var timerEl = $("[data-runner-timer]", runner);
    var answeredEl = $("[data-runner-answered]", runner);
    var correctEl = $("[data-runner-correct]", runner);
    var pauseBtn = $("[data-runner-pause]", runner);
    var submitBtn = $("[data-runner-submit]", runner);
    var summary = $("[data-runner-summary]", runner);
    var navs = $$("[data-qnav]", runner);
    var items = $$("[data-drill-item]", runner);
    var elapsed = 0, ticks = null, paused = false, submitted = false;
    var answered = 0, correct = 0;

    function tick() {
      if (paused || submitted) return;
      elapsed += 1;
      timerEl.textContent = fmtTime(elapsed);
      if (elapsed >= 600) submit();
    }
    ticks = setInterval(tick, 1000);

    document.addEventListener("bench:check", function (e) {
      if (submitted || !e.detail || !e.detail.answered) return;
      answered += 1;
      if (e.detail.correct) correct += 1;
      answeredEl.textContent = answered + " / " + items.length;
      correctEl.textContent = correct;
      navs.forEach(function (btn) {
        var item = items[parseInt(btn.getAttribute("data-qnav"), 10)];
        var check = item ? $("[data-check]", item) : null;
        var submit = check ? $("[data-check-submit]", check) : null;
        if (submit && submit.disabled) btn.setAttribute("data-answered", "true");
      });
    });

    navs.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var item = items[parseInt(btn.getAttribute("data-qnav"), 10)];
        if (item) {
          item.scrollIntoView({ behavior: "smooth", block: "start" });
          var first = $("input[data-check-option]", item);
          if (first) first.focus({ preventScroll: true });
        }
      });
    });

    function submit() {
      if (submitted) return;
      submitted = true;
      clearInterval(ticks);
      submitBtn.disabled = true;
      pauseBtn.disabled = true;
      var pct = answered ? Math.round((correct / answered) * 100) : 0;
      summary.hidden = false;
      summary.innerHTML =
        "<h3>Attempt summary · not saved</h3>" +
        '<div class="stat-grid" style="margin:12px 0">' +
        '<div class="stat"><div class="stat__value">' + fmtTime(elapsed) + '</div><div class="stat__label">Time</div></div>' +
        '<div class="stat"><div class="stat__value">' + answered + " / " + items.length + '</div><div class="stat__label">Answered</div></div>' +
        '<div class="stat"><div class="stat__value">' + correct + '</div><div class="stat__label">Correct</div></div>' +
        '<div class="stat"><div class="stat__value">' + pct + '%</div><div class="stat__label">Accuracy</div></div>' +
        '</div>' +
        '<p class="micro">This attempt lives in the page only. There is no account, no submission endpoint and no stored score.</p>';
      summary.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    pauseBtn.addEventListener("click", function () {
      paused = !paused;
      pauseBtn.setAttribute("aria-pressed", paused ? "true" : "false");
      pauseBtn.textContent = paused ? "Resume clock" : "Pause";
      runner.classList.toggle("runner--paused", paused);
    });
    submitBtn.addEventListener("click", submit);
  }

  window.BenchApp = {
    init: function (root) {
      initPractice(root);
      initRunner(root);
    }
  };
})();
