/* ==========================================================================
   BENCH / core interactions: checks, comms dock, focus mode, tabs
   Progressive enhancement: every page is complete without this file.
   ========================================================================== */
(function () {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true }));
  }

  // --- checks ---------------------------------------------------------------
  function initCheck(check) {
    var options = $$("[data-check-option]", check);
    var numericInput = $("[data-check-numeric]", check);
    var numericAnswer = parseFloat(check.getAttribute("data-numeric-answer"));
    var isNumeric = check.getAttribute("data-format") === "numeric";
    var submit = $("[data-check-submit]", check);
    var why = $("[data-check-why]", check);
    var feedback = $("[data-check-feedback]", check);
    var template = $("[data-check-explanation]", check);
    var answer = parseInt(check.getAttribute("data-answer-index"), 10) || 0;
    var head = check.previousElementSibling;
    var lamp = head ? $("[data-verdict-lamp]", head) : null;
    var label = head ? $("[data-verdict-label]", head) : null;
    var answered = false;
    var correct = false;

    function setLamp(state, text) {
      if (lamp) {
        lamp.className = "lamp " + (state === "ok" ? "lamp--ok" : state === "bad" ? "lamp--bad" : state === "warn" ? "lamp--warn" : "lamp--idle");
      }
      if (label) label.textContent = text;
    }

    function selected() {
      if (isNumeric) {
        if (!numericInput || numericInput.value.trim() === "") return -1;
        var v = parseFloat(numericInput.value.replace(",", "."));
        return isNaN(v) ? -2 : v;
      }
      for (var i = 0; i < options.length; i++) if (options[i].checked) return parseInt(options[i].value, 10);
      return -1;
    }

    function revealExplanation() {
      if (!template) return;
      var holder = document.createElement("div");
      holder.innerHTML = template.innerHTML;
      feedback.appendChild(holder);
      feedback.hidden = false;
    }

    function grade() {
      var pick = selected();
      if (pick === -1 || pick === -2) {
        feedback.hidden = false;
        feedback.innerHTML = '<div class="logline"><span class="logline__key">Input</span><span class="check__explain">' +
          (pick === -2 ? "Enter a number, for example 19.6."
            : (check.getAttribute("data-msg-pick") || "Pick an option first.")) + "</span></div>";
        setLamp("warn", "No input");
        return;
      }
      if (answered) return;
      answered = true;
      if (isNumeric) {
        var tol = Math.max(0.01, Math.abs(numericAnswer) * 0.01);
        correct = Math.abs(pick - numericAnswer) <= tol;
        if (numericInput) numericInput.disabled = true;
      } else {
        correct = pick === answer;
      }
      options.forEach(function (opt) {
        opt.disabled = true;
        var row = opt.closest(".option");
        if (!row) return;
        if (parseInt(opt.value, 10) === answer) row.classList.add("option--correct");
        else if (parseInt(opt.value, 10) === pick) row.classList.add("option--wrong");
        else row.classList.add("option--muted");
      });
      feedback.innerHTML = "";
      var verdict = document.createElement("div");
      verdict.className = "check__verdict " + (correct ? "check__verdict--ok" : "check__verdict--bad");
      verdict.innerHTML = '<span class="lamp ' + (correct ? "lamp--ok" : "lamp--bad") + '" aria-hidden="true"></span>' +
        (correct ? "Correct · answer committed" : "Not yet · read the trace below");
      feedback.appendChild(verdict);
      revealExplanation();
      setLamp(correct ? "ok" : "bad", correct ? "Correct" : "Incorrect");
      if (submit) submit.disabled = true;
      emit("bench:check", { id: check.closest("[data-block-id]") ? check.closest("[data-block-id]").getAttribute("data-block-id") : "", correct: correct, answered: true });
    }

    if (submit) submit.addEventListener("click", grade);
    options.forEach(function (opt) {
      opt.addEventListener("change", function () {
        setLamp("idle", "Ready");
        feedback.hidden = true;
      });
    });
    if (numericInput) numericInput.addEventListener("input", function () {
      setLamp("idle", "Ready");
      feedback.hidden = true;
    });
    if (why) why.addEventListener("click", function () {
      var open = why.getAttribute("aria-expanded") === "true";
      why.setAttribute("aria-expanded", open ? "false" : "true");
      if (open) { feedback.hidden = true; return; }
      feedback.innerHTML = "";
      if (!answered) {
        var note = document.createElement("div");
        note.className = "logline";
        note.innerHTML = '<span class="logline__key">Note</span><span class="check__explain">Explanation shown before answering.</span>';
        feedback.appendChild(note);
      }
      revealExplanation();
      feedback.hidden = false;
    });
  }

  // --- comms / voice dock ---------------------------------------------------
  function drawScope(canvas, active) {
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth || 280, h = 64;
    canvas.width = w * dpr; canvas.height = h * dpr;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var css = getComputedStyle(canvas);
    var accent = css.getPropertyValue("--accent").trim() || "#C3F53C";
    var faint = css.getPropertyValue("--text-faint").trim() || "#7E8882";
    ctx.strokeStyle = "rgba(255,255,255,.06)";
    for (var gx = 0; gx < w; gx += 16) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    ctx.beginPath();
    for (var x = 0; x < w; x++) {
      var env = Math.sin((x / w) * Math.PI);
      var y = h / 2 + Math.sin(x * 0.32) * 9 * env * (active ? 1.6 : 0.55);
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = active ? accent : faint;
    ctx.globalAlpha = active ? 0.95 : 0.5;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = faint;
    ctx.font = "9px 'Ubuntu Mono', monospace";
    ctx.fillText(active ? "SIGNAL · SCRIPTED" : "IDLE CARRIER · NO MIC", 6, 12);
  }

  function setCommsState(dock, state) {
    $$("[data-comms-states] .comms__state", dock).forEach(function (el) {
      el.setAttribute("data-on", el.getAttribute("data-state") === state ? "true" : "false");
    });
    var scope = $("[data-comms-scope]", dock);
    drawScope(scope, state === "listening" || state === "speaking");
  }

  function initComms(dock) {
    var ptt = $("[data-ptt]", dock);
    var demo = $("[data-comms-demo]", dock);
    var tag = $("[data-comms-tag]", dock);
    setCommsState(dock, "idle");
    var timers = [];
    function stopDemo() {
      timers.forEach(clearTimeout);
      timers = [];
      demo.removeAttribute("data-running");
    }
    if (ptt) {
      ptt.setAttribute("data-state", "unsupported");
      ptt.addEventListener("click", function () {
        var running = demo && demo.getAttribute("data-running") === "true";
        if (running) {
          // barge-in: the key interrupts the turn, as it would in the product
          stopDemo();
          setCommsState(dock, "offline");
          if (tag) tag.textContent = "Interrupted";
          var line = document.createElement("div");
          line.className = "turn turn--zivon";
          line.innerHTML = '<span class="turn__who">System</span><span class="turn__text">Scripted turn interrupted (barge-in). Microphone capture is unavailable in this preview.</span>';
          var t = $("[data-comms-transcript]", dock);
          if (t) t.appendChild(line);
          return;
        }
        setCommsState(dock, "offline");
        ptt.textContent = "Microphone unavailable in preview";
        if (tag) tag.textContent = "No mic";
      });
    }
    if (demo) {
      demo.addEventListener("click", function () {
        if (demo.getAttribute("data-running") === "true") return;
        demo.setAttribute("data-running", "true");
        if (tag) tag.textContent = "Scripted";
        var steps = [["listening", 700], ["thinking", 900], ["speaking", 1100], ["idle", 0]];
        (function next(i) {
          if (i >= steps.length) { demo.removeAttribute("data-running"); return; }
          setCommsState(dock, steps[i][0]);
          if (steps[i][1]) timers.push(setTimeout(function () { next(i + 1); }, steps[i][1]));
        })(0);
      });
    }
  }

  // --- focus mode -------------------------------------------------------------
  function initFocus() {
    $$("[data-focus-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var on = document.body.classList.toggle("focus-mode");
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.textContent = on ? "Exit focus mode" : "Focus mode";
      });
    });
  }

  // --- tabs -------------------------------------------------------------------
  function initTabs() {
    $$("[data-tabs]").forEach(function (group) {
      var tabs = $$("[data-tab]", group);
      tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
          tabs.forEach(function (t) {
            t.setAttribute("aria-selected", t === tab ? "true" : "false");
            t.setAttribute("tabindex", t === tab ? "0" : "-1");
          });
          $$("[data-tabpanel]", group).forEach(function (panel) {
            panel.hidden = panel.id !== tab.getAttribute("aria-controls");
          });
        });
        tab.addEventListener("keydown", function (e) {
          var i = tabs.indexOf(tab);
          if (e.key === "ArrowRight") { tabs[(i + 1) % tabs.length].focus(); }
          if (e.key === "ArrowLeft") { tabs[(i - 1 + tabs.length) % tabs.length].focus(); }
        });
      });
    });
  }

  // --- settings that can be honoured locally ------------------------------------
  var SETTINGS_KEY = "zivon.bench.settings";
  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"); } catch (e) { return {}; }
  }
  function saveSettings(obj) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(obj)); } catch (e) { /* storage may be blocked */ }
  }
  function applySettings(settings) {
    document.documentElement.classList.toggle("force-reduced-motion", !!settings.reducedMotion);
    document.documentElement.classList.toggle("high-contrast", !!settings.highContrast);
    if (settings.textScale) document.documentElement.style.fontSize = (16 * settings.textScale) + "px";
  }
  function initSettings() {
    var form = $("[data-settings]");
    if (!form) return;
    var settings = loadSettings();
    applySettings(settings);
    $$("[data-setting]", form).forEach(function (input) {
      var key = input.getAttribute("data-setting");
      if (input.type === "checkbox") input.checked = !!settings[key];
      else if (settings[key] != null) input.value = settings[key];
      input.addEventListener("change", function () {
        settings[key] = input.type === "checkbox" ? input.checked : input.value;
        saveSettings(settings);
        applySettings(settings);
        var out = $("[data-settings-status]", form);
        if (out) out.textContent = "Saved on this device · " + key;
      });
    });
    var reset = $("[data-settings-reset]", form);
    if (reset) reset.addEventListener("click", function () {
      settings = {};
      saveSettings(settings);
      applySettings(settings);
      $$("[data-setting]", form).forEach(function (input) {
        if (input.type === "checkbox") input.checked = false;
        else input.value = input.getAttribute("value") || "";
      });
      var out = $("[data-settings-status]", form);
      if (out) out.textContent = "Cleared on this device.";
    });
  }

  // --- boot -------------------------------------------------------------------
  function guard(name, fn) { try { fn(); } catch (e) { console.error("BOOTFAIL", name, e.stack); } }
  function boot() {
    guard("check", function () { $$("[data-check]").forEach(initCheck); });
    guard("comms", function () { $$("[data-comms]").forEach(initComms); });
    guard("focus", initFocus);
    guard("tabs", initTabs);
    guard("settings", initSettings);
    guard("sims", function () { if (window.BenchSims) window.BenchSims.init(document); });
    guard("public", function () { if (window.BenchPublic) window.BenchPublic.init(document); });
    guard("app", function () { if (window.BenchApp) window.BenchApp.init(document); });
    window.addEventListener("resize", function () {
      $$("[data-comms]").forEach(function (dock) {
        var on = $("[data-comms-states] .comms__state[data-on='true']", dock);
        drawScope($("[data-comms-scope]", dock), on && (on.getAttribute("data-state") === "listening" || on.getAttribute("data-state") === "speaking"));
      });
    }, { passive: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

/* ==========================================================================
   QA harness (only with ?qa=1): reports overflow, targets, labels and
   contrast violations as JSON in the DOM so headless Chrome can read them.
   ========================================================================== */
(function () {
  "use strict";
  if (location.search.indexOf("qa=") === -1) return;
  var errors = [];
  window.addEventListener("error", function (e) { errors.push(String(e.message || e.error)); });
  window.addEventListener("unhandledrejection", function (e) { errors.push("promise: " + String(e.reason)); });

  function lum(rgb) {
    var m = rgb.match(/[\d.]+/g);
    if (!m) return null;
    var c = m.slice(0, 3).map(function (v) {
      v = parseFloat(v) / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) {
    if (a == null || b == null) return null;
    var hi = Math.max(a, b), lo = Math.min(a, b);
    return (hi + 0.05) / (lo + 0.05);
  }
  function bgOf(el) {
    var node = el;
    while (node && node !== document.documentElement) {
      var bg = getComputedStyle(node).backgroundColor;
      var m = bg.match(/rgba?\(([^)]+)\)/);
      if (m && !/rgba\([^)]*,\s*0\s*\)/.test(bg)) {
        var parts = m[1].split(",");
        if (parts.length < 4 || parseFloat(parts[3]) > 0.5) return bg;
      }
      node = node.parentElement;
    }
    return getComputedStyle(document.body).backgroundColor;
  }

  function exercise() {
    var out = {};
    var c = document.querySelector("[data-check]");
    if (c) {
      var o = c.querySelector("[data-check-option]");
      if (o) { o.checked = true; o.dispatchEvent(new Event("change", { bubbles: true })); }
      var b = c.querySelector("[data-check-submit]");
      if (b) b.click();
      var f = c.querySelector("[data-check-feedback]");
      out.checkFeedbackShown = !!(f && !f.hidden && f.textContent.trim().length > 10);
      out.checkLamp = (c.previousElementSibling && c.previousElementSibling.querySelector("[data-verdict-lamp]") || {}).className || null;
    }
    var num = document.querySelector('[data-format="numeric"]');
    if (num) {
      var ni = num.querySelector("[data-check-numeric]");
      var nb = num.querySelector("[data-check-submit]");
      if (ni && nb) {
        ni.value = num.getAttribute("data-numeric-answer");
        ni.dispatchEvent(new Event("input", { bubbles: true }));
        nb.click();
        var nf = num.querySelector("[data-check-feedback]");
        out.numericCheck = nf && !nf.hidden ? nf.textContent.trim().slice(0, 80) : "no feedback";
      }
    }
    var sim = document.querySelector("[data-sim]");
    if (sim) {
      out.simReadouts = sim.querySelectorAll(".readout-cell").length;
      out.simReadoutText = (sim.querySelector("[data-sim-readouts]") || {}).textContent || "";
      var input = sim.querySelector("[data-sim-input]");
      if (input) { input.value = input.max; input.dispatchEvent(new Event("input", { bubbles: true })); }
      out.simReadoutTextAfter = (sim.querySelector("[data-sim-readouts]") || {}).textContent || "";
    }
    var search = document.querySelector("[data-catalogue-search]");
    if (search) {
      search.value = "electric";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      out.catalogueVisible = document.querySelectorAll("#catalogue-table tbody tr:not([hidden])").length;
      var cls = document.querySelector('[data-filter-class="9"]');
      if (cls) cls.click();
      out.catalogueAfterClass = document.querySelectorAll("#catalogue-table tbody tr:not([hidden])").length;
    }
    var setting = document.querySelector('[data-setting="highContrast"]');
    if (setting) {
      setting.checked = true;
      setting.dispatchEvent(new Event("change", { bubbles: true }));
      out.settingApplied = document.documentElement.classList.contains("high-contrast");
      setting.checked = false;
      setting.dispatchEvent(new Event("change", { bubbles: true }));
    }
    var runnerSubmit = document.querySelector("[data-runner-submit]");
    if (runnerSubmit) {
      runnerSubmit.click();
      out.runnerSummary = !document.querySelector("[data-runner-summary]").hidden;
    }
    var dock = document.querySelector("[data-comms]");
    if (dock) {
      var ptt = dock.querySelector("[data-ptt]");
      if (ptt) ptt.click();
      out.commsState = (dock.querySelector("[data-comms-states] .comms__state[data-on='true']") || {}).getAttribute ? dock.querySelector("[data-comms-states] .comms__state[data-on='true']").getAttribute("data-state") : null;
    }
    return out;
  }

  function run() {
    try { runInner(); } catch (err) {
      var n = document.createElement("script"); n.type = "application/json"; n.id = "qa-report";
      n.textContent = JSON.stringify({ url: location.pathname, viewport: innerWidth, overflow: false, offenders: [], smallTargets: [], unlabeled: [], contrast: [], errors: errors.concat(["QA: " + err.message + " @ " + (err.stack || "").split("\n")[1]]), h1: 0, landmarks: {}, skip: true, title: document.title });
      document.body.appendChild(n); document.title = "QA ERROR";
    }
  }
  function runInner() {
    var vw = window.innerWidth, report = {
      url: location.pathname + location.search,
      viewport: vw,
      scrollWidth: document.documentElement.scrollWidth,
      overflow: document.documentElement.scrollWidth > vw + 1,
      offenders: [], smallTargets: [], unlabeled: [], contrast: [],
      errors: errors.slice(0),
      h1: document.querySelectorAll("h1").length,
      landmarks: {
        main: document.querySelectorAll("main").length,
        nav: document.querySelectorAll("nav").length,
        header: document.querySelectorAll("header").length,
        footer: document.querySelectorAll("footer").length
      },
      skip: !!document.querySelector(".skip-link"),
      title: document.title,
      interactions: exercise()
    };
    Array.prototype.forEach.call(document.querySelectorAll("body *"), function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") return;
      if (r.right > vw + 1 || r.left < -1) {
        if (!el.closest(".table-wrap") && !el.closest("table") && !el.closest(".rail") && !el.closest(".mobilenav__panel")) {
          report.offenders.push(el.tagName.toLowerCase() + "." + (el.className && el.className.baseVal == null ? String(el.className).split(" ")[0] : "") + " [" + Math.round(r.left) + "," + Math.round(r.right) + "]");
        }
      }
      if (/^(A|BUTTON|INPUT|SELECT|SUMMARY|TEXTAREA)$/.test(el.tagName)) {
        var inline = el.tagName === "A" && el.closest("p, li, h1, h2, h3, td, .prose");
        if ((r.width < 24 || r.height < 24) && !inline && !el.closest(".table")) {
          report.smallTargets.push(el.tagName.toLowerCase() + " " + Math.round(r.width) + "x" + Math.round(r.height));
        }
      }
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== "hidden" && el.type !== "range" && el.type !== "checkbox" && el.type !== "radio") {
        var label = el.id && document.querySelector('label[for="' + el.id + '"]');
        if (!label && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby")) report.unlabeled.push(el.tagName.toLowerCase() + "#" + el.id);
      }
      var hasText = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim().length > 1; });
      if (!hasText) return;
      var fs = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight, 10) || 400;
      var large = fs >= 24 || (fs >= 18.66 && fw >= 700);
      var cr = ratio(lum(cs.color), lum(bgOf(el)));
      if (cr != null && cr < (large ? 3 : 4.5)) {
        report.contrast.push(el.tagName.toLowerCase() + " " + cr.toFixed(2) + " :: " + el.textContent.trim().slice(0, 40) + " :: " + cs.color + " on " + bgOf(el));
      }
    });
    var node = document.createElement("script");
    node.type = "application/json";
    node.id = "qa-report";
    node.textContent = JSON.stringify(report);
    document.body.appendChild(node);
    document.title = "QA " + (report.overflow ? "OVERFLOW" : "ok") + " " + vw;
  }
  window.addEventListener("load", function () { setTimeout(run, 250); });
})();
