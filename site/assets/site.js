/* Field Notes · site behaviour
   Progressive enhancement only: the pages read without JavaScript.
   Nav disclosure, the margin voice dock, and preference switches. */
(function () {
  "use strict";

  var doc = document;

  /* ---- mobile navigation ------------------------------------------------ */
  var toggle = doc.querySelector(".nav-toggle");
  var nav = doc.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
      if (!open) {
        var first = nav.querySelector("a, summary");
        if (first) first.focus();
      }
    });
    nav.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
    doc.addEventListener("click", function (event) {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---- close the "More" menu on an outside click ------------------------ */
  Array.prototype.forEach.call(doc.querySelectorAll(".nav-more"), function (more) {
    doc.addEventListener("click", function (event) {
      if (more.open && !more.contains(event.target)) more.open = false;
    });
  });

  /* ---- catalogue search and class filter ------------------------------- */
  var search = doc.getElementById("catalogue-search");
  var field = doc.querySelector("[data-catalogue-field]");
  if (search && field) {
    var cards = field.querySelectorAll(".index-card[data-class]");
    var filterTabs = doc.querySelectorAll("[data-filter]");
    var catalogueStatus = doc.querySelector("[data-catalogue-status]");
    var emptyMessage = doc.querySelector("[data-catalogue-empty]");
    var activeClass = "0";

    var apply = function () {
      var query = search.value.trim().toLowerCase();
      var shown = 0;
      Array.prototype.forEach.call(cards, function (card) {
        var classOk = activeClass === "0" || card.getAttribute("data-class") === activeClass;
        var textOk = !query || (card.getAttribute("data-search") || "").indexOf(query) >= 0;
        var show = classOk && textOk;
        card.hidden = !show;
        if (show) shown += 1;
      });
      Array.prototype.forEach.call(doc.querySelectorAll("[data-group]"), function (group) {
        group.hidden = !group.querySelector(".index-card:not([hidden])");
      });
      if (emptyMessage) emptyMessage.hidden = shown > 0;
      if (catalogueStatus) {
        catalogueStatus.textContent = shown + " of " + cards.length + " chapters shown" +
          (query ? " for “" + search.value + "”" : "") + ".";
      }
    };

    search.addEventListener("input", apply);
    Array.prototype.forEach.call(filterTabs, function (tab) {
      tab.addEventListener("click", function () {
        activeClass = tab.getAttribute("data-filter");
        Array.prototype.forEach.call(filterTabs, function (other) {
          var on = other === tab;
          other.setAttribute("aria-pressed", String(on));
          other.classList.toggle("is-active", on);
        });
        apply();
      });
    });
    apply();
  }

  /* ---- preference switches (device-local, honest about storage) --------- */
  var sw = doc.querySelectorAll('[role="switch"][data-pref]');
  Array.prototype.forEach.call(sw, function (button) {
    var key = "fn-pref-" + button.getAttribute("data-pref");
    var stored = null;
    try { stored = window.localStorage.getItem(key); } catch (e) { stored = null; }
    if (stored !== null) button.setAttribute("aria-checked", stored === "1" ? "true" : "false");
    button.addEventListener("click", function () {
      var next = button.getAttribute("aria-checked") !== "true";
      button.setAttribute("aria-checked", String(next));
      try { window.localStorage.setItem(key, next ? "1" : "0"); } catch (e) { /* no storage */ }
    });
  });

  /* ---- the margin voice dock ------------------------------------------- */
  var dock = doc.querySelector("[data-voice-dock]");
  if (!dock) return;

  var mic = dock.querySelector("[data-voice-mic]");
  var stateEl = dock.querySelector("[data-voice-state]");
  var annotation = dock.querySelector("[data-voice-annotation]");
  var hint = dock.querySelector("[data-voice-hint]");
  var label = { idle: "Idle", listening: "Listening", thinking: "Thinking", speaking: "Speaking", unsupported: "Unsupported" };
  try {
    var localised = JSON.parse(dock.getAttribute("data-labels") || "{}");
    Object.keys(localised).forEach(function (key) { label[key] = localised[key]; });
  } catch (e) { /* keep the English defaults */ }
  var timers = [];
  var supported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var canSpeak = "speechSynthesis" in window;

  function clearTimers() {
    timers.forEach(function (t) { window.clearTimeout(t); });
    timers = [];
    if (canSpeak && window.speechSynthesis) window.speechSynthesis.cancel();
  }

  function setState(state) {
    dock.setAttribute("data-state", state);
    if (stateEl) stateEl.textContent = label[state] || state;
    if (mic) mic.setAttribute("aria-pressed", state === "listening" ? "true" : "false");
  }

  function speakAnswer() {
    if (!canSpeak || !annotation) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var answer = annotation.querySelector("[data-voice-answer]");
    if (!answer || !window.speechSynthesis) return;
    var utter = new SpeechSynthesisUtterance(answer.textContent.replace(/\s+/g, " ").trim());
    utter.lang = doc.documentElement.lang || "en";
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  }

  function startListening() {
    if (!mic || mic.disabled) return;
    clearTimers();
    if (!supported) {
      setState("unsupported");
      if (annotation) annotation.hidden = false;
      return;
    }
    setState("listening");
    if (annotation) annotation.hidden = true;
  }

  function stopListening() {
    if (!mic || mic.disabled) return;
    if (dock.getAttribute("data-state") !== "listening") return;
    setState("thinking");
    timers.push(window.setTimeout(function () {
      if (annotation) annotation.hidden = false;
      setState("speaking");
      speakAnswer();
      timers.push(window.setTimeout(function () { setState("idle"); }, canSpeak ? 3200 : 1600));
    }, 550));
  }

  ["pointerdown", "keydown"].forEach(function (kind) {
    mic.addEventListener(kind, function (event) {
      if (kind === "keydown" && !(event.key === " " || event.key === "Enter")) return;
      if (kind === "pointerdown" && event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      startListening();
    });
  });
  ["pointerup", "pointercancel", "pointerleave", "keyup", "blur"].forEach(function (kind) {
    mic.addEventListener(kind, function (event) {
      if (kind === "keyup" && !(event.key === " " || event.key === "Enter")) return;
      stopListening();
    });
  });
  mic.addEventListener("click", function (event) {
    /* keyboard/AT activation that never fired keydown */
    if (event.detail === 0 && dock.getAttribute("data-state") === "idle") {
      startListening();
      timers.push(window.setTimeout(stopListening, 1200));
    }
  });

  if (!supported) {
    setState("unsupported");
    if (hint) hint.setAttribute("data-unsupported", "true");
    mic.setAttribute("aria-disabled", "true");
  } else {
    setState("idle");
  }

  var sampleButton = dock.querySelector("[data-voice-sample]");
  if (sampleButton && annotation) {
    sampleButton.addEventListener("click", function () {
      annotation.hidden = !annotation.hidden;
      sampleButton.setAttribute("aria-expanded", String(!annotation.hidden));
    });
  }
})();
