/* Zivon Edition — shared public-page behaviour.
   No dependencies, no third-party calls. */
(() => {
  "use strict";

  const doc = document.documentElement;
  doc.classList.remove("no-js");
  doc.classList.add("js");

  const onReady = (fn) => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  };

  const store = {
    get(key) {
      try {
        return window.localStorage.getItem(key);
      } catch (_) {
        return null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch (_) {
        /* storage is optional */
      }
    },
  };

  /* ---------- mobile navigation disclosure ---------- */

  const setupNav = () => {
    const header = document.querySelector("[data-site-header]");
    const toggle = document.querySelector("[data-nav-toggle]");
    const label = document.querySelector("[data-nav-toggle-label]");
    if (!header || !toggle) return;

    const setOpen = (open) => {
      header.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      const nextLabel = open ? toggle.dataset.labelClose : toggle.dataset.labelOpen;
      if (label && nextLabel) label.textContent = nextLabel;
    };

    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    header.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });

    const desktop = window.matchMedia("(min-width: 60.0625rem)");
    const onChange = () => {
      if (desktop.matches) setOpen(false);
    };
    if (desktop.addEventListener) desktop.addEventListener("change", onChange);
  };

  /* ---------- offline status ---------- */

  const setupOffline = () => {
    const chip = document.querySelector("[data-offline-chip]");
    if (!chip) return;
    const update = () => {
      chip.hidden = navigator.onLine;
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
  };

  /* ---------- comprehension checks (client-side, no scoring) ---------- */

  const numberPattern = /[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?/;

  const parseNumber = (value) => {
    const cleaned = String(value || "").trim().replace(/,/g, "");
    const match = cleaned.match(numberPattern);
    if (!match) return null;
    const parsed = Number(match[0]);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const setupChecks = () => {
    document.querySelectorAll("[data-check-form]").forEach((form) => {
      const feedback = form.querySelector("[data-check-feedback]");
      const why = form.querySelector("[data-check-why]");
      const numberInput = form.querySelector("[data-check-number]");
      if (!feedback) return;

      const setState = (state) => {
        form.classList.remove("is-correct", "is-wrong");
        if (state) form.classList.add(state);
      };

      const revealWhy = () => {
        if (why) why.hidden = false;
      };

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const format = form.dataset.checkFormat || "mcq";
        setState("");
        if (numberInput) numberInput.removeAttribute("aria-invalid");

        if (format === "numeric") {
          const parsed = parseNumber(numberInput ? numberInput.value : "");
          if (parsed === null) {
            feedback.textContent = form.dataset.msgNumber || "Enter a number.";
            setState("is-wrong");
            if (numberInput) {
              numberInput.setAttribute("aria-invalid", "true");
              numberInput.focus();
            }
            return;
          }
          const expected = Number(form.dataset.answer);
          const tolerance = Math.max(1e-9, Math.abs(expected) * 1e-9);
          const correct = Number.isFinite(expected) && Math.abs(parsed - expected) <= tolerance;
          setState(correct ? "is-correct" : "is-wrong");
          feedback.textContent = correct
            ? form.dataset.msgCorrect || "Correct."
            : form.dataset.msgWrong || "Not yet.";
          revealWhy();
          return;
        }

        const checked = form.querySelector('input[type="radio"]:checked');
        if (!checked) {
          setState("");
          feedback.textContent = form.dataset.msgPick || "Pick an option first.";
          return;
        }
        const answer = Number(form.dataset.answerIndex);
        const correct = Number(checked.value) === answer;
        setState(correct ? "is-correct" : "is-wrong");
        feedback.textContent = correct
          ? form.dataset.msgCorrect || "Correct."
          : form.dataset.msgWrong || "Not yet.";
        revealWhy();
      });
    });
  };

  /* ---------- problem reports (plain JSON, no PII) ---------- */

  const setupReports = () => {
    document.querySelectorAll("[data-report-form]").forEach((form) => {
      const status = form.querySelector("[data-report-status]");
      const submit = form.querySelector('button[type="submit"]');
      if (!status) return;

      const setStatus = (message, kind) => {
        status.textContent = message;
        status.classList.remove("is-ok", "is-error");
        if (kind) status.classList.add(kind);
      };

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!navigator.onLine) {
          setStatus(form.dataset.msgOffline || "You're offline.", "is-error");
          return;
        }
        const category = form.querySelector('select[name="category"]');
        const text = form.querySelector('textarea[name="text"]');
        const payload = {
          page_id: form.dataset.pageId || "",
          category: category ? category.value : "other",
          class_level: form.dataset.classLevel ? Number(form.dataset.classLevel) : undefined,
        };
        const cleanText = text ? text.value.trim() : "";
        if (cleanText) payload.text = cleanText.slice(0, 500);
        const device = store.get("zivon.deviceId");
        if (device) payload.device_pseudo_id = device;

        if (submit) submit.disabled = true;
        setStatus("", "");
        try {
          const response = await fetch(form.dataset.reportUrl || "/v1/reports", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (!response.ok) throw new Error("report failed");
          setStatus(form.dataset.msgSent || "Report sent.", "is-ok");
          if (text) text.value = "";
        } catch (_) {
          setStatus(form.dataset.msgError || "Could not send the report.", "is-error");
        } finally {
          if (submit) submit.disabled = false;
        }
      });
    });
  };

  onReady(() => {
    setupNav();
    setupOffline();
    setupChecks();
    setupReports();
  });
})();
