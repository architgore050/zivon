/* Katha · Zivon concept frontend
   Vanilla JS, progressive enhancement. Every feature guards for its DOM. */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  /* ------------------------------------------------------------------ */
  /* Motion preference + local data                                     */
  /* ------------------------------------------------------------------ */
  var MOTION_KEY = "zivon-motion";

  function applyMotion(value) {
    if (value === "reduce") {
      document.documentElement.setAttribute("data-motion", "reduce");
    } else {
      document.documentElement.removeAttribute("data-motion");
    }
  }

  try { applyMotion(localStorage.getItem(MOTION_KEY) || ""); } catch (e) {}

  var motionToggle = $("[data-motion-toggle]");
  if (motionToggle) {
    var motionStatus = $("[data-motion-status]");
    var stored = "";
    try { stored = localStorage.getItem(MOTION_KEY) || ""; } catch (e) {}
    motionToggle.checked = stored === "reduce";
    if (motionStatus) {
      motionStatus.textContent = stored === "reduce"
        ? "Reduced motion is on for this browser."
        : "Following the system setting.";
    }
    motionToggle.addEventListener("change", function () {
      var value = motionToggle.checked ? "reduce" : "";
      applyMotion(value);
      try {
        if (value) { localStorage.setItem(MOTION_KEY, value); }
        else { localStorage.removeItem(MOTION_KEY); }
      } catch (e) {}
      if (motionStatus) {
        motionStatus.textContent = motionToggle.checked
          ? "Reduced motion is on for this browser."
          : "Following the system setting.";
      }
    });
  }

  $$("[data-clear-local]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      try { localStorage.clear(); } catch (e) {}
      applyMotion("");
      if (motionToggle) { motionToggle.checked = false; }
      var status = $("[data-local-status]");
      if (status) { status.textContent = "Local data cleared from this browser."; }
    });
  });

  /* Privacy page: confirm dialog, honestly local. */
  var clearData = $("[data-clear-data]");
  if (clearData) {
    var dialog = $("[data-confirm-dialog]");
    var actionStatus = $("[data-action-status]");
    clearData.addEventListener("click", function () {
      if (dialog && typeof dialog.showModal === "function") {
        dialog.showModal();
      } else if (actionStatus) {
        actionStatus.textContent = "This browser cannot open the confirmation. No data was cleared.";
      }
    });
    var confirmErase = $("[data-confirm-erase]");
    if (confirmErase) {
      confirmErase.addEventListener("click", function () {
        try { localStorage.clear(); } catch (e) {}
        if (dialog) { dialog.close(); }
        if (actionStatus) {
          actionStatus.textContent = "Local data cleared. This static preview has no server, so no server-side deletion was requested.";
        }
      });
    }
    var cancelErase = $("[data-cancel-erase]");
    if (cancelErase) {
      cancelErase.addEventListener("click", function () {
        if (dialog) { dialog.close(); }
        if (actionStatus) { actionStatus.textContent = "Nothing was cleared."; }
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Lesson checks                                                      */
  /* ------------------------------------------------------------------ */
  $$("[data-check]").forEach(function (card) {
    var form = $(".check-form", card);
    var feedback = $(".check-feedback", card);
    var whyBtn = $(".check-why-btn", card);
    var why = $(".check-why", card);
    if (!form) { return; }
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var chosen = $("input:checked", form);
      if (!chosen) {
        if (feedback) {
          feedback.hidden = false;
          feedback.className = "check-feedback is-wrong";
          feedback.textContent = form.dataset.pickMsg || "Pick an option first.";
        }
        return;
      }
      var option = chosen.closest(".check-option");
      var correct = option && option.dataset.correct === "true";
      $$(".check-option", form).forEach(function (label) {
        label.classList.remove("is-correct", "is-wrong");
      });
      if (option) { option.classList.add(correct ? "is-correct" : "is-wrong"); }
      if (correct) {
        $$(".check-option", form).forEach(function (label) {
          if (label.dataset.correct === "true") { label.classList.add("is-correct"); }
        });
      }
      if (feedback) {
        feedback.hidden = false;
        feedback.className = "check-feedback " + (correct ? "is-correct" : "is-wrong");
        feedback.textContent = correct
          ? (form.dataset.correctMsg || "Correct.")
          : (form.dataset.wrongMsg || "Not yet - try again.");
      }
      if (whyBtn) { whyBtn.hidden = false; }
      if (correct && whyBtn) { whyBtn.focus({ preventScroll: true }); }
    });
    if (whyBtn) {
      whyBtn.addEventListener("click", function () {
        if (!why) { return; }
        why.hidden = !why.hidden;
        whyBtn.setAttribute("aria-expanded", String(!why.hidden));
        if (!why.hidden) { why.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Narration audio                                                    */
  /* ------------------------------------------------------------------ */
  var audioEl = null;
  var audioOwner = null;
  $$("[data-audio]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var src = btn.getAttribute("data-audio");
      if (!src) { return; }
      var label = btn.querySelector(".audio-label");
      var icon = btn.querySelector(".audio-icon");
      if (audioOwner === btn && audioEl && !audioEl.paused) {
        audioEl.pause();
        btn.classList.remove("is-playing");
        if (icon) { icon.textContent = "▶"; }
        if (label) { label.textContent = "Listen"; }
        return;
      }
      if (audioEl) { audioEl.pause(); }
      if (audioOwner && audioOwner !== btn) {
        audioOwner.classList.remove("is-playing");
        var oldIcon = audioOwner.querySelector(".audio-icon");
        var oldLabel = audioOwner.querySelector(".audio-label");
        if (oldIcon) { oldIcon.textContent = "▶"; }
        if (oldLabel) { oldLabel.textContent = "Listen"; }
      }
      if (!audioEl) { audioEl = new Audio(); }
      audioOwner = btn;
      audioEl.src = src;
      audioEl.play().then(function () {
        btn.classList.add("is-playing");
        if (icon) { icon.textContent = "❚❚"; }
        if (label) { label.textContent = "Playing"; }
      }).catch(function () {
        if (label) { label.textContent = "Audio unavailable"; }
      });
      audioEl.onended = function () {
        btn.classList.remove("is-playing");
        if (icon) { icon.textContent = "▶"; }
        if (label) { label.textContent = "Listen"; }
      };
    });
  });

  /* ------------------------------------------------------------------ */
  /* Simulations                                                        */
  /* ------------------------------------------------------------------ */
  var SVGNS = "http://www.w3.org/2000/svg";

  function el(name, attrs) {
    var node = document.createElementNS(SVGNS, name);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }

  function txt(x, y, value, attrs) {
    var node = el("text", Object.assign({ x: x, y: y, "font-size": 12, fill: "#1E1B18" }, attrs || {}));
    node.textContent = value;
    return node;
  }

  function axes(svg, box, xLabel, yLabel) {
    var x0 = box[0], y0 = box[1], x1 = box[2], y1 = box[3];
    svg.appendChild(el("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "#1E1B18", "stroke-width": 1.5 }));
    svg.appendChild(el("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "#1E1B18", "stroke-width": 1.5 }));
    svg.appendChild(txt(x1 - 4, y1 + 18, xLabel, { "text-anchor": "end" }));
    svg.appendChild(txt(x0 - 8, y0 + 10, yLabel, { "text-anchor": "middle", transform: "rotate(-90 " + (x0 - 8) + " " + (y0 + 10) + ")" }));
  }

  function polyline(points, color, width) {
    return el("polyline", {
      points: points.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "),
      fill: "none",
      stroke: color || "#2B1E5A",
      "stroke-width": width || 2.5,
      "stroke-linejoin": "round",
      "stroke-linecap": "round"
    });
  }

  function dot(x, y, color, r) {
    return el("circle", { cx: x, cy: y, r: r || 4.5, fill: color || "#C2185B" });
  }

  function scale(value, min, max, outMin, outMax) {
    return outMin + ((value - min) / ((max - min) || 1)) * (outMax - outMin);
  }

  function fmt(value, digits) {
    if (!isFinite(value)) { return "–"; }
    return Number(value).toFixed(digits === undefined ? 2 : digits).replace(/\.00$/, "");
  }

  function drawOhm(svg, v) {
    var box = [48, 24, 398, 238];
    var V = 1.5 * v.cells;
    var I = V / v.resistance;
    var maxI = 1.6, maxV = 6.4;
    axes(svg, box, "I (A)", "V (V)");
    var x = function (val) { return scale(val, 0, maxI, box[0], box[2]); };
    var y = function (val) { return scale(val, 0, maxV, box[3], box[1]); };
    svg.appendChild(polyline([[x(0), y(0)], [x(maxI), y(maxI * v.resistance)]], "#2B1E5A", 2));
    svg.appendChild(dot(x(I), y(V), "#C2185B", 6));
    svg.appendChild(txt(x(I) + 9, y(V) - 7, "(" + fmt(I) + ", " + fmt(V) + ")", { fill: "#C2185B", "font-weight": 700 }));
    return [
      ["Potential difference V", fmt(V) + " V"],
      ["Current I", fmt(I, 3) + " A"],
      ["Ratio V / I", fmt(V / I, 2) + " Ω"]
    ];
  }

  function drawFriction(svg, v) {
    var box = [48, 24, 398, 238];
    var mu = v.mus, R = v.radius;
    var vmax = Math.sqrt(mu * R * 10);
    var top = Math.sqrt(mu * 120 * 10);
    axes(svg, box, "R (m)", "v max (m/s)");
    var x = function (val) { return scale(val, 5, 120, box[0], box[2]); };
    var y = function (val) { return scale(val, 0, Math.max(14, Math.sqrt(0.9 * 120 * 10)), box[3], box[1]); };
    var pts = [];
    for (var r = 5; r <= 120; r += 5) { pts.push([x(r), y(Math.sqrt(mu * r * 10))]); }
    svg.appendChild(polyline(pts, "#2F6B4F", 2.5));
    svg.appendChild(el("line", { x1: x(R), y1: box[3], x2: x(R), y2: y(vmax), stroke: "#C2185B", "stroke-dasharray": "4 4" }));
    svg.appendChild(dot(x(R), y(vmax), "#C2185B", 6));
    return [
      ["Coefficient µs", fmt(mu)],
      ["Radius R", fmt(R) + " m"],
      ["Maximum safe speed", fmt(vmax) + " m/s"],
      ["Line up to 120 m", fmt(top) + " m/s"]
    ];
  }

  function drawProjectile(svg, v) {
    var box = [48, 24, 398, 238];
    var v0 = v.v0, th = v.theta * Math.PI / 180;
    var vx = v0 * Math.cos(th), vy0 = v0 * Math.sin(th);
    var flight = 2 * vy0 / 9.8;
    var maxH = vy0 * vy0 / (2 * 9.8);
    var range = vx * flight;
    axes(svg, box, "x (m)", "y (m)");
    var x = function (val) { return scale(val, 0, 175, box[0], box[2]); };
    var y = function (val) { return scale(val, 0, 88, box[3], box[1]); };
    var pts = [];
    for (var i = 0; i <= 60; i++) {
      var t = (flight * i) / 60;
      pts.push([x(vx * t), y(vy0 * t - 4.9 * t * t)]);
    }
    svg.appendChild(polyline(pts, "#A83E28", 2.5));
    svg.appendChild(dot(x(range), y(0), "#2B1E5A", 5));
    svg.appendChild(dot(x(range / 2), y(maxH), "#C2185B", 5));
    svg.appendChild(txt(x(range / 2) + 6, y(maxH) - 7, "h = " + fmt(maxH) + " m", { fill: "#C2185B" }));
    return [
      ["Initial speed v0", fmt(v0) + " m/s"],
      ["Angle θ0", fmt(v.theta, 0) + "°"],
      ["Maximum height", fmt(maxH) + " m"],
      ["Range", fmt(range) + " m"],
      ["Time of flight", fmt(flight) + " s"]
    ];
  }

  function drawTangent(svg, v) {
    var box = [48, 24, 398, 238];
    var t = v.t;
    var xAt = 0.08 * t * t * t;
    var vel = 0.24 * t * t;
    axes(svg, box, "t (s)", "x (m)");
    var x = function (val) { return scale(val, 0, 6, box[0], box[2]); };
    var y = function (val) { return scale(val, 0, 17.3, box[3], box[1]); };
    var pts = [];
    for (var s = 0; s <= 6; s += 0.1) { pts.push([x(s), y(0.08 * s * s * s)]); }
    svg.appendChild(polyline(pts, "#2B1E5A", 2.5));
    var dx = 1.1;
    svg.appendChild(el("line", {
      x1: x(Math.max(0, t - dx)), y1: y(xAt - vel * dx),
      x2: x(Math.min(6, t + dx)), y2: y(xAt + vel * dx),
      stroke: "#C2185B", "stroke-width": 2, "stroke-dasharray": "5 4"
    }));
    svg.appendChild(dot(x(t), y(xAt), "#C2185B", 6));
    return [
      ["Time t", fmt(t) + " s"],
      ["Position x", fmt(xAt) + " m"],
      ["Velocity (slope)", fmt(vel) + " m/s"]
    ];
  }

  function drawVtArea(svg, v) {
    var box = [48, 24, 398, 238];
    var v0 = v.v0, a = v.a, tEnd = 6;
    var vEnd = v0 + a * tEnd;
    var lo = Math.min(0, v0, vEnd), hi = Math.max(v0, vEnd, 1);
    axes(svg, box, "t (s)", "v (m/s)");
    var x = function (val) { return scale(val, 0, tEnd, box[0], box[2]); };
    var y = function (val) { return scale(val, lo, hi, box[3], box[1]); };
    var zeroY = y(0);
    var poly = [[x(0), zeroY], [x(0), y(v0)], [x(tEnd), y(vEnd)], [x(tEnd), zeroY]];
    svg.appendChild(el("polygon", {
      points: poly.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "),
      fill: "rgba(232,160,32,0.36)", stroke: "none"
    }));
    svg.appendChild(el("line", { x1: x(0), y1: zeroY, x2: x(tEnd), y2: zeroY, stroke: "#1E1B18", "stroke-width": 1 }));
    svg.appendChild(el("line", { x1: x(0), y1: y(v0), x2: x(tEnd), y2: y(vEnd), stroke: "#2B1E5A", "stroke-width": 3 }));
    var disp = v0 * tEnd + 0.5 * a * tEnd * tEnd;
    return [
      ["Initial velocity", fmt(v0) + " m/s"],
      ["Acceleration (slope)", fmt(a) + " m/s²"],
      ["Velocity at 6 s", fmt(vEnd) + " m/s"],
      ["Displacement (area)", fmt(disp) + " m"]
    ];
  }

  function drawPendulum(svg, v) {
    var box = [48, 24, 398, 238];
    var l = v.length;
    var T = 2 * Math.PI * Math.sqrt(l / 9.8);
    var pivot = [210, 40];
    var len = scale(l, 0.1, 2, 40, 180);
    var bx = pivot[0] + len * Math.sin(0.5), by = pivot[1] + len * Math.cos(0.5);
    svg.appendChild(el("line", { x1: pivot[0] - 50, y1: pivot[1], x2: pivot[0] + 50, y2: pivot[1], stroke: "#1E1B18", "stroke-width": 3 }));
    svg.appendChild(el("line", { x1: pivot[0], y1: pivot[1], x2: bx, y2: by, stroke: "#2B1E5A", "stroke-width": 2 }));
    svg.appendChild(dot(bx, by, "#C2185B", 13));
    svg.appendChild(txt(bx + 20, by + 4, "l = " + fmt(l, 1) + " m", { fill: "#C2185B" }));
    svg.appendChild(txt(pivot[0] + 60, pivot[1] + 24, "T = " + fmt(T) + " s", { "font-size": 14, "font-weight": 700 }));
    return [
      ["Length l", fmt(l, 1) + " m"],
      ["g", "9.8 m/s²"],
      ["Period T", fmt(T) + " s"]
    ];
  }

  function drawPtLine(svg, v) {
    var box = [48, 24, 398, 238];
    var speed = v.velocity;
    axes(svg, box, "t (s)", "x (m)");
    var x = function (val) { return scale(val, 0, 6, box[0], box[2]); };
    var y = function (val) { return scale(val, 0, 180, box[3], box[1]); };
    svg.appendChild(polyline([[x(0), y(0)], [x(6), y(speed * 6)]], "#2F6B4F", 3));
    svg.appendChild(dot(x(6), y(speed * 6), "#C2185B", 5));
    return [
      ["Velocity", fmt(speed) + " m/s"],
      ["Position at 6 s", fmt(speed * 6) + " m"],
      ["Slope", fmt(speed) + " m/s"]
    ];
  }

  function drawVtSlope(svg, v) {
    var box = [48, 24, 398, 238];
    var u = v.initial_velocity, a = v.acceleration, tEnd = 30;
    var vEnd = u + a * tEnd;
    var lo = Math.min(0, u, vEnd), hi = Math.max(u, vEnd, 1);
    axes(svg, box, "t (s)", "v (m/s)");
    var x = function (val) { return scale(val, 0, tEnd, box[0], box[2]); };
    var y = function (val) { return scale(val, lo, hi, box[3], box[1]); };
    svg.appendChild(el("polygon", {
      points: [[x(0), y(0)], [x(0), y(u)], [x(tEnd), y(vEnd)], [x(tEnd), y(0)]]
        .map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "),
      fill: "rgba(194,24,91,0.18)"
    }));
    svg.appendChild(el("line", { x1: x(0), y1: y(u), x2: x(tEnd), y2: y(vEnd), stroke: "#2B1E5A", "stroke-width": 3 }));
    var disp = u * tEnd + 0.5 * a * tEnd * tEnd;
    return [
      ["Initial velocity", fmt(u) + " m/s"],
      ["Acceleration (slope)", fmt(a) + " m/s²"],
      ["Velocity at 30 s", fmt(vEnd) + " m/s"],
      ["Displacement (area)", fmt(disp) + " m"]
    ];
  }

  function drawCircular(svg, v) {
    var R = v.radius, T = v.period;
    var speed = (2 * Math.PI * R) / T;
    var cx = 210, cy = 140, rad = scale(R, 1, 10, 40, 105);
    svg.appendChild(el("circle", { cx: cx, cy: cy, r: rad, fill: "none", stroke: "#1E1B18", "stroke-width": 2, "stroke-dasharray": "5 4" }));
    var px = cx + rad, py = cy;
    svg.appendChild(dot(px, py, "#C2185B", 8));
    svg.appendChild(el("line", { x1: px, y1: py, x2: px, y2: py - 55, stroke: "#2F6B4F", "stroke-width": 3 }));
    svg.appendChild(el("polygon", { points: (px) + "," + (py - 62) + " " + (px - 7) + "," + (py - 48) + " " + (px + 7) + "," + (py - 48), fill: "#2F6B4F" }));
    svg.appendChild(txt(px + 10, py - 64, "v", { fill: "#2F6B4F", "font-weight": 700 }));
    svg.appendChild(txt(cx - rad, cy + rad + 24, "R = " + fmt(R, 1) + " m", { fill: "#1E1B18" }));
    return [
      ["Radius", fmt(R, 1) + " m"],
      ["Period", fmt(T, 1) + " s"],
      ["Speed", fmt(speed) + " m/s"],
      ["Direction", "changes continuously"]
    ];
  }

  function drawConstant(svg, v) {
    var boxL = [48, 24, 210, 238];
    var boxR = [246, 24, 398, 238];
    var s = v.speed;
    axes(svg, boxL, "t (s)", "v (m/s)");
    axes(svg, boxR, "t (s)", "x (m)");
    var vmax = Math.max(s, 1);
    svg.appendChild(el("line", {
      x1: scale(0, 0, 6, boxL[0], boxL[2]), y1: scale(s, 0, vmax, boxL[3], boxL[1]),
      x2: scale(6, 0, 6, boxL[0], boxL[2]), y2: scale(s, 0, vmax, boxL[3], boxL[1]),
      stroke: "#2B1E5A", "stroke-width": 3
    }));
    svg.appendChild(el("line", {
      x1: scale(0, 0, 6, boxR[0], boxR[2]), y1: scale(0, 0, Math.max(s * 6, 1), boxR[3], boxR[1]),
      x2: scale(6, 0, 6, boxR[0], boxR[2]), y2: scale(s * 6, 0, Math.max(s * 6, 1), boxR[3], boxR[1]),
      stroke: "#2F6B4F", "stroke-width": 3
    }));
    svg.appendChild(txt(boxL[0] + 6, boxL[1] + 14, "v–t", { "font-weight": 700 }));
    svg.appendChild(txt(boxR[0] + 6, boxR[1] + 14, "x–t", { "font-weight": 700 }));
    return [
      ["Speed", fmt(s) + " m/s"],
      ["Position at 6 s", fmt(s * 6) + " m"],
      ["Net force", "0 N"],
      ["Acceleration", "0 m/s²"]
    ];
  }

  var DRAW = {
    ohm: drawOhm,
    friction: drawFriction,
    projectile: drawProjectile,
    tangent: drawTangent,
    vtarea: drawVtArea,
    pendulum: drawPendulum,
    ptline: drawPtLine,
    vtslope: drawVtSlope,
    circular: drawCircular,
    constant: drawConstant
  };

  function modelFor(ids) {
    var has = function (id) { return ids.indexOf(id) !== -1; };
    if (has("cells") && has("resistance")) { return "ohm"; }
    if (has("mus") && has("radius")) { return "friction"; }
    if (has("v0") && has("theta")) { return "projectile"; }
    if (has("t") && !has("theta")) { return "tangent"; }
    if (has("v0") && has("a")) { return "vtarea"; }
    if (has("length")) { return "pendulum"; }
    if (has("velocity")) { return "ptline"; }
    if (has("initial_velocity") && has("acceleration")) { return "vtslope"; }
    if (has("radius") && has("period")) { return "circular"; }
    if (has("speed")) { return "constant"; }
    return null;
  }

  $$("[data-sim]").forEach(function (sim) {
    var inputs = $$("input[type=range]", sim);
    var svg = $(".sim-plot", sim);
    var readout = $("[data-sim-readout]", sim);
    var ids = inputs.map(function (input) { return input.getAttribute("data-control"); });
    var model = modelFor(ids);
    if (!svg || !model) { return; }
    var values = {};
    inputs.forEach(function (input) {
      values[input.getAttribute("data-control")] = parseFloat(input.value);
      input.addEventListener("input", function () {
        values[input.getAttribute("data-control")] = parseFloat(input.value);
        var out = $("[data-output='" + input.getAttribute("data-control") + "']", sim);
        if (out) { out.textContent = input.value; }
        updateSim();
      });
    });
    function updateSim() {
      while (svg.firstChild) { svg.removeChild(svg.firstChild); }
      var rows = DRAW[model](svg, values) || [];
      if (readout) {
        readout.innerHTML = "";
        rows.forEach(function (row) {
          var div = document.createElement("div");
          var dt = document.createElement("dt");
          var dd = document.createElement("dd");
          dt.textContent = row[0];
          dd.textContent = row[1];
          div.appendChild(dt);
          div.appendChild(dd);
          readout.appendChild(div);
        });
      }
      svg.setAttribute("aria-label", "Simulation readout: " + rows.map(function (r) { return r[0] + " " + r[1]; }).join(", "));
    }
    updateSim();
  });

  /* ------------------------------------------------------------------ */
  /* Voice companion                                                    */
  /* ------------------------------------------------------------------ */
  $$("[data-voice]").forEach(function (panel) {
    var orb = $("[data-orb]", panel);
    var stateEl = $("[data-voice-state]", panel);
    var timers = [];
    var speaking = false;
    var words = {
      idle: panel.getAttribute("data-state-idle") || "Idle · press the orb",
      listening: panel.getAttribute("data-state-listening") || "Listening · scripted sample",
      thinking: panel.getAttribute("data-state-thinking") || "Thinking · scripted sample",
      speaking: panel.getAttribute("data-state-speaking") || "Speaking · scripted sample",
      stopped: panel.getAttribute("data-state-stopped") || "Stopped · press the orb to replay the sample"
    };

    function setState(state, label) {
      if (!orb) { return; }
      orb.className = "orb" + (state ? " is-" + state : "");
      orb.setAttribute("aria-pressed", state ? "true" : "false");
      if (stateEl) { stateEl.textContent = label; }
    }

    function clear() {
      timers.forEach(function (t) { clearTimeout(t); });
      timers = [];
      if (speaking && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      speaking = false;
    }

    function play() {
      clear();
      setState("listening", words.listening);
      timers.push(setTimeout(function () {
        setState("thinking", words.thinking);
      }, 1000));
      timers.push(setTimeout(function () {
        setState("speaking", words.speaking);
        var zivon = $(".bubble-zivon p", panel);
        var line = zivon ? zivon.textContent : "";
        if (window.speechSynthesis && line) {
          try {
            var utter = new SpeechSynthesisUtterance(line);
            utter.rate = 0.98;
            utter.onend = function () { setState("", words.idle); };
            speechSynthesis.speak(utter);
            speaking = true;
          } catch (e) {}
        }
        timers.push(setTimeout(function () {
          setState("", words.idle);
        }, 4200));
      }, 2100));
    }

    if (orb) {
      orb.addEventListener("click", function () {
        var busy = orb.className.indexOf("is-listening") !== -1 ||
          orb.className.indexOf("is-thinking") !== -1 ||
          orb.className.indexOf("is-speaking") !== -1;
        if (busy) {
          clear();
          setState("", words.stopped);
        } else {
          play();
        }
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Catalogue search + class filter                                    */
  /* ------------------------------------------------------------------ */
  var catSearch = $("[data-catalogue-search]");
  var catStatus = $("[data-catalogue-status]");
  var noMatch = $("[data-no-match]");
  var groups = $$("[data-class-group]");
  var classFilter = "all";

  if (catSearch || groups.length) {
    var applyCatalogue = function () {
      var query = (catSearch ? catSearch.value : "").trim().toLowerCase();
      var shown = 0;
      groups.forEach(function (group) {
        var cards = $$("[data-topic]", group);
        var visible = 0;
        cards.forEach(function (card) {
          var hay = card.getAttribute("data-search") || "";
          var classOk = classFilter === "all" || card.getAttribute("data-class") === classFilter;
          var searchOk = !query || hay.indexOf(query) !== -1;
          card.hidden = !(classOk && searchOk);
          if (!card.hidden) { visible += 1; }
        });
        group.hidden = visible === 0;
        shown += visible;
      });
      if (catStatus) {
        catStatus.textContent = shown + (shown === 1 ? " chapter listed." : " chapters listed.");
      }
      if (noMatch) { noMatch.hidden = shown !== 0; }
    };
    if (catSearch) { catSearch.addEventListener("input", applyCatalogue); }
    $$("[data-class-filter]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        classFilter = chip.getAttribute("data-class-filter");
        $$("[data-class-filter]").forEach(function (c) {
          c.classList.toggle("is-on", c === chip);
          c.setAttribute("aria-pressed", c === chip ? "true" : "false");
        });
        applyCatalogue();
      });
    });
    $$("[data-clear-search]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (catSearch) { catSearch.value = ""; }
        classFilter = "all";
        $$("[data-class-filter]").forEach(function (c) {
          var on = c.getAttribute("data-class-filter") === "all";
          c.classList.toggle("is-on", on);
          c.setAttribute("aria-pressed", on ? "true" : "false");
        });
        applyCatalogue();
        if (catSearch) { catSearch.focus(); }
      });
    });
    applyCatalogue();
  }

  /* ------------------------------------------------------------------ */
  /* Practice quest                                                     */
  /* ------------------------------------------------------------------ */
  function readData(id) {
    var node = document.getElementById(id);
    if (!node) { return null; }
    try { return JSON.parse(node.textContent); } catch (e) { return null; }
  }

  var practiceRoot = $("[data-practice]");
  var practiceData = readData("practice-data");
  if (practiceRoot && practiceData && practiceData.length) {
    var pStage = $("[data-practice-stage]", practiceRoot);
    var pProgress = $("[data-practice-progress]", practiceRoot);
    var pPips = $$("[data-practice-pips] span", practiceRoot);
    var pDone = $("[data-practice-done]", practiceRoot);
    var pScore = $("[data-practice-score]", practiceRoot);
    var pIndex = 0;
    var pScoreValue = 0;

    function renderPractice() {
      if (pIndex >= practiceData.length) {
        if (pStage) { pStage.hidden = true; }
        if (pDone) { pDone.hidden = false; }
        if (pScore) { pScore.textContent = pScoreValue + " / " + practiceData.length; }
        if (pProgress) { pProgress.textContent = "Complete"; }
        return;
      }
      var q = practiceData[pIndex];
      if (pProgress) { pProgress.textContent = "Question " + (pIndex + 1) + " of " + practiceData.length; }
      if (!pStage) { return; }
      pStage.innerHTML = "";
      var lesson = document.createElement("p");
      lesson.className = "quest-lesson";
      lesson.textContent = q.lesson + " · " + q.block;
      var head = document.createElement("h2");
      head.className = "quest-q";
      head.textContent = q.question;
      var options = document.createElement("div");
      options.className = "quest-options";
      var feedback = document.createElement("p");
      feedback.className = "quest-feedback";
      feedback.setAttribute("role", "status");
      var foot = document.createElement("div");
      foot.className = "quest-foot";
      var next = document.createElement("button");
      next.type = "button";
      next.className = "btn btn-ink";
      next.textContent = "Next question";
      next.hidden = true;
      var answered = false;

      q.options.forEach(function (option, index) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quest-option";
        var letter = document.createElement("span");
        letter.className = "option-letter";
        letter.textContent = String.fromCharCode(65 + index);
        var text = document.createElement("span");
        text.textContent = option;
        btn.appendChild(letter);
        btn.appendChild(text);
        btn.addEventListener("click", function () {
          if (answered) { return; }
          answered = true;
          var correct = index === q.answer;
          if (correct) { pScoreValue += 1; }
          $$(".quest-option", options).forEach(function (b, i) {
            if (i === q.answer) { b.classList.add("is-correct"); }
            else if (i === index) { b.classList.add("is-wrong"); }
          });
          feedback.classList.add(correct ? "is-correct" : "is-wrong");
          feedback.textContent = (correct ? "Correct. " : "Not this one. ") + q.explanation;
          next.hidden = false;
          next.focus();
          if (pPips[pIndex]) { pPips[pIndex].className = correct ? "is-done" : "is-miss"; }
          next.scrollIntoView({ block: "nearest", behavior: "smooth" });
        });
        options.appendChild(btn);
      });

      next.addEventListener("click", function () {
        pIndex += 1;
        renderPractice();
      });

      pStage.appendChild(lesson);
      pStage.appendChild(head);
      pStage.appendChild(options);
      pStage.appendChild(feedback);
      foot.appendChild(next);
      pStage.appendChild(foot);
    }

    var restart = $("[data-practice-restart]", practiceRoot);
    if (restart) {
      restart.addEventListener("click", function () {
        pIndex = 0;
        pScoreValue = 0;
        pPips.forEach(function (pip) { pip.className = ""; });
        if (pDone) { pDone.hidden = true; }
        if (pStage) { pStage.hidden = false; }
        renderPractice();
      });
    }
    renderPractice();
  }

  /* ------------------------------------------------------------------ */
  /* Test runner                                                        */
  /* ------------------------------------------------------------------ */
  var runner = $("[data-test-runner]");
  var runnerData = readData("runner-data");
  if (runner && runnerData && runnerData.length) {
    var rStage = $("[data-test-stage]", runner);
    var rPalette = $("[data-test-palette]", runner);
    var rCount = $("[data-test-count]", runner);
    var rClock = $("[data-test-clock]", runner);
    var rReview = $("[data-test-review]", runner);
    var rSubmit = $("[data-test-submit]", runner);
    var answers = runnerData.map(function () { return null; });
    var flags = runnerData.map(function () { return false; });
    var current = 0;
    var seconds = 0;
    var finished = false;
    var timer = setInterval(function () {
      if (finished) { return; }
      seconds += 1;
      var m = String(Math.floor(seconds / 60)).padStart(2, "0");
      var s = String(seconds % 60).padStart(2, "0");
      if (rClock) { rClock.textContent = m + ":" + s; }
    }, 1000);

    function renderPalette() {
      if (!rPalette) { return; }
      rPalette.innerHTML = "";
      runnerData.forEach(function (q, i) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "palette-btn";
        btn.textContent = i + 1;
        if (answers[i] !== null) { btn.classList.add("is-answered"); }
        if (flags[i]) { btn.classList.add("is-flagged"); }
        if (i === current) { btn.classList.add("is-current"); }
        btn.setAttribute("aria-label", "Question " + (i + 1) + (answers[i] !== null ? ", answered" : ", not answered") + (flags[i] ? ", flagged" : ""));
        btn.addEventListener("click", function () { current = i; renderRunner(); });
        rPalette.appendChild(btn);
      });
    }

    function renderRunner() {
      if (!rStage || finished) { return; }
      var q = runnerData[current];
      rStage.innerHTML = "";
      var lesson = document.createElement("p");
      lesson.className = "quest-lesson";
      lesson.textContent = q.lesson + " · " + q.block;
      var head = document.createElement("h2");
      head.className = "runner-q";
      head.textContent = q.question;
      var options = document.createElement("div");
      options.className = "runner-options";
      q.options.forEach(function (option, index) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "runner-option";
        btn.setAttribute("aria-pressed", answers[current] === index ? "true" : "false");
        var letter = document.createElement("span");
        letter.className = "option-letter";
        letter.textContent = String.fromCharCode(65 + index);
        var text = document.createElement("span");
        text.textContent = option;
        btn.appendChild(letter);
        btn.appendChild(text);
        btn.addEventListener("click", function () {
          answers[current] = index;
          renderRunner();
        });
        options.appendChild(btn);
      });
      var actions = document.createElement("div");
      actions.className = "runner-actions";
      var prev = document.createElement("button");
      prev.type = "button";
      prev.className = "btn btn-ghost";
      prev.textContent = "← Previous";
      prev.disabled = current === 0;
      prev.addEventListener("click", function () { current -= 1; renderRunner(); });
      var next = document.createElement("button");
      next.type = "button";
      next.className = "btn btn-ink";
      next.textContent = "Next →";
      next.disabled = current === runnerData.length - 1;
      next.addEventListener("click", function () { current += 1; renderRunner(); });
      var flag = document.createElement("button");
      flag.type = "button";
      flag.className = "btn btn-ghost";
      flag.textContent = flags[current] ? "Unflag" : "Flag for review";
      flag.addEventListener("click", function () { flags[current] = !flags[current]; renderRunner(); });
      actions.appendChild(prev);
      actions.appendChild(next);
      actions.appendChild(flag);
      rStage.appendChild(lesson);
      rStage.appendChild(head);
      rStage.appendChild(options);
      rStage.appendChild(actions);
      if (rCount) { rCount.textContent = (current + 1) + " / " + runnerData.length; }
      renderPalette();
    }

    if (rSubmit) {
      rSubmit.addEventListener("click", function () {
        finished = true;
        clearInterval(timer);
        var score = 0;
        runnerData.forEach(function (q, i) { if (answers[i] === q.answer) { score += 1; } });
        if (!rReview) { return; }
        rReview.hidden = false;
        rReview.innerHTML = "";
        var title = document.createElement("h2");
        title.textContent = "Review · " + score + " / " + runnerData.length + " correct";
        rReview.appendChild(title);
        var note = document.createElement("p");
        note.className = "small-note";
        note.textContent = "This paper is a preview: nothing was submitted or saved.";
        rReview.appendChild(note);
        runnerData.forEach(function (q, i) {
          var row = document.createElement("div");
          row.className = "review-row";
          var mark = document.createElement("p");
          mark.className = "review-mark " + (answers[i] === q.answer ? "is-right" : "is-wrong");
          mark.textContent = "Question " + (i + 1) + " · " + (answers[i] === q.answer ? "correct" : (answers[i] === null ? "skipped" : "wrong"));
          var h = document.createElement("h3");
          h.textContent = q.question;
          var your = document.createElement("p");
          your.textContent = "Your answer: " + (answers[i] === null ? "—" : q.options[answers[i]]);
          var right = document.createElement("p");
          right.textContent = "Correct answer: " + q.options[q.answer];
          var why = document.createElement("p");
          why.className = "small-note";
          why.textContent = q.explanation;
          row.appendChild(mark);
          row.appendChild(h);
          row.appendChild(your);
          row.appendChild(right);
          row.appendChild(why);
          rReview.appendChild(row);
        });
        rReview.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    renderRunner();
  }

  /* ------------------------------------------------------------------ */
  /* Admin filter                                                       */
  /* ------------------------------------------------------------------ */
  var adminFilter = $("[data-admin-filter]");
  if (adminFilter) {
    var adminStatus = $("[data-admin-status]");
    var adminRows = $$("[data-admin-row]");
    adminFilter.addEventListener("input", function () {
      var q = adminFilter.value.trim().toLowerCase();
      var shown = 0;
      adminRows.forEach(function (row) {
        var match = !q || (row.getAttribute("data-search") || "").indexOf(q) !== -1;
        row.hidden = !match;
        if (match) { shown += 1; }
      });
      if (adminStatus) { adminStatus.textContent = "Showing " + shown + " of " + adminRows.length + " rows."; }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Path filter                                                        */
  /* ------------------------------------------------------------------ */
  var pathNodes = $$("[data-path-node]");
  $$("[data-path-filter]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var tag = btn.getAttribute("data-path-filter");
      $$("[data-path-filter]").forEach(function (b) {
        b.classList.toggle("is-on", b === btn);
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      pathNodes.forEach(function (node) {
        var tags = " " + (node.getAttribute("data-tags") || "") + " ";
        node.hidden = tag !== "all" && tags.indexOf(" " + tag + " ") === -1;
      });
    });
  });

  /* ------------------------------------------------------------------ */
  /* Speaking self-check                                                */
  /* ------------------------------------------------------------------ */
  var selfCheckStatus = $("[data-self-check-status]");
  $$(".self-check .chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      $$(".self-check .chip").forEach(function (c) { c.classList.remove("is-on"); });
      chip.classList.add("is-on");
      if (selfCheckStatus) {
        selfCheckStatus.textContent = "Marked yourself: " + chip.textContent + ". This is a demo; nothing was saved.";
      }
    });
  });
})();
