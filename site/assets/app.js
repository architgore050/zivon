/* Field Notes · app surface behaviour
   Worksheet marking, the exam runner, the speaking card and device-local
   preferences. Every surface states when it is a demo. */
(function () {
  "use strict";

  var doc = document;

  /* ====================================================================
     Practice worksheet
     ==================================================================== */
  var worksheet = doc.querySelector("[data-worksheet]");
  if (worksheet) {
    var checkBtn = worksheet.querySelector("[data-worksheet-check]");
    var resetBtn = worksheet.querySelector("[data-worksheet-reset]");
    var stamp = worksheet.querySelector("[data-worksheet-score]");

    checkBtn.addEventListener("click", function () {
      var questions = worksheet.querySelectorAll("[data-qst]");
      var score = 0;
      Array.prototype.forEach.call(questions, function (q) {
        var answer = parseInt(q.getAttribute("data-answer"), 10);
        var pick = -1;
        Array.prototype.forEach.call(q.querySelectorAll('input[type="radio"]'), function (input) {
          if (input.checked) pick = parseInt(input.value, 10);
        });
        var feedback = q.querySelector("[data-qst-feedback]");
        var explanation = q.querySelector("[data-qst-expl]");
        feedback.hidden = false;
        if (pick === -1) {
          feedback.textContent = "Not answered.";
          feedback.style.color = "var(--ink-faint)";
          return;
        }
        Array.prototype.forEach.call(q.querySelectorAll(".qst-option"), function (opt) {
          var value = parseInt(opt.querySelector("input").value, 10);
          opt.classList.toggle("is-correct", value === answer);
          opt.classList.toggle("is-wrong", value === pick && pick !== answer);
        });
        if (pick === answer) {
          score += 1;
          feedback.textContent = "✓ Correct.";
          feedback.style.color = "var(--green)";
        } else {
          feedback.textContent = "✗ Not quite. The correct option is marked.";
          feedback.style.color = "var(--vermilion)";
        }
        if (explanation) explanation.hidden = false;
      });
      stamp.hidden = false;
      stamp.textContent = score + " / " + questions.length;
      stamp.classList.toggle("is-pass", score >= questions.length * 0.6);
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        Array.prototype.forEach.call(worksheet.querySelectorAll('input[type="radio"]'), function (i) { i.checked = false; });
        Array.prototype.forEach.call(worksheet.querySelectorAll(".qst-option"), function (o) {
          o.classList.remove("is-correct", "is-wrong");
        });
        Array.prototype.forEach.call(worksheet.querySelectorAll("[data-qst-feedback], [data-qst-expl]"), function (n) { n.hidden = true; });
        stamp.hidden = true;
      });
    }
  }

  /* ====================================================================
     Exam runner
     ==================================================================== */
  var runner = doc.querySelector("[data-runner]");
  if (runner) {
    var questions = runner.querySelectorAll("[data-runner-q]");
    var bubbles = runner.querySelectorAll("[data-bubble]");
    var timerEl = runner.querySelector("[data-timer]");
    var position = runner.querySelector("[data-runner-position]");
    var status = runner.querySelector("[data-runner-status]");
    var prevBtn = runner.querySelector("[data-runner-prev]");
    var nextBtn = runner.querySelector("[data-runner-next]");
    var submitBtn = runner.querySelector("[data-runner-submit]");
    var current = 0;
    var flagged = {};
    var remaining = 20 * 60;
    var ended = false;
    var timer = null;

    function answered(i) {
      var q = questions[i];
      return !!q.querySelector("input:checked");
    }

    function pad(n) { return (n < 10 ? "0" : "") + n; }

    function tick() {
      if (ended) return;
      remaining -= 1;
      if (timerEl) {
        timerEl.textContent = pad(Math.floor(remaining / 60)) + ":" + pad(remaining % 60);
        timerEl.classList.toggle("is-low", remaining <= 120);
      }
      if (remaining <= 0) submit();
    }

    function paint() {
      Array.prototype.forEach.call(questions, function (q, i) {
        q.hidden = i !== current;
      });
      Array.prototype.forEach.call(bubbles, function (b, i) {
        b.classList.toggle("is-current", i === current);
        if (flagged[i]) b.setAttribute("data-state", "flagged");
        else if (answered(i)) b.setAttribute("data-state", "answered");
        else b.removeAttribute("data-state");
      });
      if (position) position.textContent = "Question " + (current + 1) + " of " + questions.length;
      if (prevBtn) prevBtn.disabled = current === 0;
    }

    function go(i) {
      current = Math.max(0, Math.min(questions.length - 1, i));
      paint();
    }

    function submit() {
      if (ended) return;
      ended = true;
      window.clearInterval(timer);
      var score = 0;
      Array.prototype.forEach.call(questions, function (q, i) {
        var answer = parseInt(q.getAttribute("data-answer"), 10);
        var pick = -1;
        Array.prototype.forEach.call(q.querySelectorAll("input"), function (input) {
          input.disabled = true;
          if (input.checked) pick = parseInt(input.value, 10);
        });
        Array.prototype.forEach.call(q.querySelectorAll(".qst-option"), function (opt) {
          var value = parseInt(opt.querySelector("input").value, 10);
          opt.classList.toggle("is-correct", value === answer);
          opt.classList.toggle("is-wrong", value === pick && pick !== answer);
        });
        var feedback = q.querySelector("[data-runner-feedback]");
        feedback.hidden = false;
        if (pick === answer) { score += 1; feedback.textContent = "✓ Correct."; feedback.style.color = "var(--green)"; }
        else if (pick === -1) { feedback.textContent = "Not answered. Correct option marked."; feedback.style.color = "var(--ink-faint)"; }
        else { feedback.textContent = "✗ Wrong. Correct option marked."; feedback.style.color = "var(--vermilion)"; }
      });
      if (status) status.textContent = "Paper submitted · " + score + " / " + questions.length + " · demo result, nothing was stored.";
      if (submitBtn) submitBtn.disabled = true;
      go(0);
    }

    prevBtn.addEventListener("click", function () { go(current - 1); });
    nextBtn.addEventListener("click", function () { go(current + 1); });
    submitBtn.addEventListener("click", submit);
    Array.prototype.forEach.call(bubbles, function (b, i) {
      b.addEventListener("click", function () { go(i); });
    });
    Array.prototype.forEach.call(questions, function (q) {
      q.addEventListener("change", paint);
    });
    timer = window.setInterval(tick, 1000);
    paint();
  }

  /* ====================================================================
     Speaking card
     ==================================================================== */
  var speaking = doc.querySelector("[data-speaking]");
  if (speaking) {
    var mic = speaking.querySelector("[data-mic]");
    var micState = speaking.querySelector("[data-mic-state]");
    var micHelp = speaking.querySelector("[data-mic-help]");
    var submit = speaking.querySelector("[data-speaking-submit]");
    var speakStatus = speaking.querySelector("[data-speaking-status]");
    var timers = [];
    var supported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

    function clearTimers() {
      timers.forEach(function (t) { window.clearTimeout(t); });
      timers = [];
    }

    function state(name) {
      speaking.setAttribute("data-state", name);
      if (mic) mic.setAttribute("data-state", name);
      if (micState) micState.textContent = name.charAt(0).toUpperCase() + name.slice(1);
      if (mic) mic.setAttribute("aria-pressed", String(name === "listening"));
    }

    function start() {
      clearTimers();
      if (!supported) {
        state("unsupported");
        if (micHelp) micHelp.textContent = "This browser has no microphone API. The scripted transcript below shows the intended turn.";
        return;
      }
      state("listening");
      if (micHelp) micHelp.textContent = "Listening (demo). No audio is captured or sent in this preview.";
    }

    function stop() {
      if (speaking.getAttribute("data-state") !== "listening") return;
      state("thinking");
      timers.push(window.setTimeout(function () {
        state("speaking");
        if (micHelp) micHelp.textContent = "Speaking the scripted evaluation. Press the mic to interrupt.";
        timers.push(window.setTimeout(function () {
          state("idle");
          if (micHelp) micHelp.textContent = "Press to start. No audio leaves this page: speech-to-text is not connected in this preview.";
        }, 2400));
      }, 700));
    }

    mic.addEventListener("pointerdown", function (e) { e.preventDefault(); start(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (k) { mic.addEventListener(k, stop); });
    mic.addEventListener("keydown", function (e) {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); start(); }
    });
    mic.addEventListener("keyup", function (e) {
      if (e.key === " " || e.key === "Enter") stop();
    });

    if (submit) {
      submit.addEventListener("click", function () {
        if (speakStatus) speakStatus.textContent = "Attempt saved (demo). Evaluation is a fixture; a real attempt returns a rubric score per criterion.";
        submit.disabled = true;
      });
    }

    if (!supported) {
      state("unsupported");
      if (micHelp) micHelp.textContent = "This browser has no microphone API. The scripted transcript below shows the intended turn.";
    }
  }

  /* ====================================================================
     Device-local preferences
     ==================================================================== */
  var prefsForm = doc.querySelector("[data-prefs]");
  var STORE = "fn-prefs";
  var KEY_SEEN = ["language", "narration-speed", "text-size"];

  function readPrefs() {
    try { return JSON.parse(window.localStorage.getItem(STORE) || "{}"); } catch (e) { return {}; }
  }

  function applyPrefs(prefs) {
    if (prefs["text-size"]) {
      document.documentElement.style.fontSize = (parseFloat(prefs["text-size"]) / 16 * 100).toFixed(2) + "%";
    }
    document.documentElement.classList.toggle("force-reduce-motion", !!prefs["reduced-motion"]);
  }

  if (prefsForm) {
    var saved = readPrefs();
    KEY_SEEN.forEach(function (key) {
      if (saved[key] === undefined) return;
      Array.prototype.forEach.call(prefsForm.querySelectorAll('[name="' + key + '"]'), function (input) {
        if (input.type === "radio") input.checked = input.value === String(saved[key]);
        else input.value = String(saved[key]);
      });
    });
    applyPrefs(saved);

    prefsForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var prefs = {};
      KEY_SEEN.forEach(function (key) {
        var input = prefsForm.querySelector('[name="' + key + '"]:checked') || prefsForm.querySelector('[name="' + key + '"]');
        if (input) prefs[key] = input.value;
      });
      Array.prototype.forEach.call(prefsForm.querySelectorAll("[data-pref]"), function (sw) {
        prefs[sw.getAttribute("data-pref")] = sw.getAttribute("aria-checked") === "true";
      });
      try { window.localStorage.setItem(STORE, JSON.stringify(prefs)); } catch (e) { /* no storage */ }
      applyPrefs(prefs);
      var status = prefsForm.querySelector("[data-prefs-status]");
      if (status) status.textContent = "Saved on this device · " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    });

    var clear = prefsForm.querySelector("[data-prefs-clear]");
    if (clear) {
      clear.addEventListener("click", function () {
        try {
          Object.keys(window.localStorage).forEach(function (key) {
            if (key.indexOf("fn-") === 0) window.localStorage.removeItem(key);
          });
        } catch (e) { /* no storage */ }
        document.documentElement.style.fontSize = "";
        document.documentElement.classList.remove("force-reduce-motion");
        var status = prefsForm.querySelector("[data-prefs-status]");
        if (status) status.textContent = "Cleared this device's Field Notes data.";
      });
    }
  }
})();
