/* Field Notes · lesson behaviour
   Checks with reasoning feedback, folded "Why?", per-block narration,
   and graph-paper simulations driven by the lesson's own controls. */
(function () {
  "use strict";

  var doc = document;
  var INK = "#1C1B18";
  var SOFT = "#46423A";
  var FAINT = "#6B6456";
  var ANNOT = "#1F3A9E";
  var MARIGOLD = "#8F5A0B";
  var VERM = "#A3341C";
  var PAPER = "#FCF8EF";

  /* ====================================================================
     1. Checks
     ==================================================================== */
  Array.prototype.forEach.call(doc.querySelectorAll("[data-check]"), function (card) {
    var answer = card.getAttribute("data-answer") || "";
    var numeric = card.getAttribute("data-format") === "numeric";
    var inputs = card.querySelectorAll('input[type="radio"]');
    var numInput = card.querySelector("[data-check-input]");
    var submit = card.querySelector("[data-check-submit]");
    var feedback = card.querySelector("[data-check-feedback]");
    var why = card.querySelector("[data-check-details]");
    var options = card.querySelectorAll(".check-option");
    var msgCorrect = card.getAttribute("data-msg-correct") || "Correct.";
    var msgWrong = card.getAttribute("data-msg-wrong") || "Not yet - try again.";
    var msgPick = card.getAttribute("data-msg-pick") || "Pick an option first.";
    var locked = false;

    function chosen() {
      if (numeric) return numInput && numInput.value.trim() !== "" ? numInput.value.trim() : "";
      for (var i = 0; i < inputs.length; i++) {
        if (inputs[i].checked) return inputs[i].value;
      }
      return "";
    }

    function isCorrect(pick) {
      if (!numeric) return pick === answer;
      var expected = parseFloat(answer);
      var given = parseFloat(String(pick).replace(",", "."));
      if (!isFinite(expected) || !isFinite(given)) return false;
      return Math.abs(given - expected) <= Math.max(1e-6, Math.abs(expected) * 1e-4);
    }

    function paint(pick) {
      if (numeric) {
        if (!numInput) return;
        numInput.classList.remove("is-correct", "is-wrong");
        if (pick === "") return;
        numInput.classList.add(isCorrect(pick) ? "is-correct" : "is-wrong");
        numInput.style.borderColor = isCorrect(pick) ? "var(--green)" : "var(--vermilion)";
        return;
      }
      Array.prototype.forEach.call(options, function (opt) {
        var input = opt.querySelector("input");
        var val = input.value;
        opt.classList.remove("is-correct", "is-wrong");
        if (pick === "") return;
        if (val === answer) opt.classList.add("is-correct");
        else if (val === pick) opt.classList.add("is-wrong");
      });
    }

    if (submit) {
      submit.addEventListener("click", function () {
        if (locked) return;
        var pick = chosen();
        if (pick === "") {
          feedback.hidden = false;
          feedback.className = "check-feedback";
          feedback.textContent = msgPick;
          return;
        }
        paint(pick);
        feedback.hidden = false;
        if (isCorrect(pick)) {
          locked = true;
          feedback.className = "check-feedback is-correct";
          feedback.innerHTML = '<span class="verdict verdict--correct">' + msgCorrect + '</span>';
          Array.prototype.forEach.call(inputs, function (i) { i.disabled = true; });
          if (numInput) numInput.disabled = true;
          submit.disabled = true;
          submit.setAttribute("aria-disabled", "true");
        } else {
          feedback.className = "check-feedback is-wrong";
          feedback.innerHTML = '<span class="verdict verdict--wrong">' + msgWrong + '</span>';
        }
        if (why) {
          why.hidden = false;
          why.open = true;
        }
      });
    }
    Array.prototype.forEach.call(inputs, function (input) {
      input.addEventListener("change", function () {
        if (!locked) paint("");
      });
    });
    if (numInput) {
      numInput.addEventListener("input", function () {
        if (!locked) paint("");
      });
    }
  });

  /* ====================================================================
     2. Narration
     ==================================================================== */
  var audio = null;
  var currentButton = null;

  function getAudio() {
    if (!audio) {
      audio = doc.createElement("audio");
      audio.preload = "none";
      audio.addEventListener("ended", resetAudio);
      audio.addEventListener("pause", function () {
        if (currentButton && audio.paused) setPlaying(currentButton, false);
      });
      doc.body.appendChild(audio);
    }
    return audio;
  }

  function setPlaying(button, playing) {
    button.classList.toggle("is-playing", playing);
    button.setAttribute("aria-pressed", String(playing));
    var label = button.querySelector(".audio-label");
    if (label) label.textContent = playing ? "Pause" : "Listen";
  }

  function resetAudio() {
    if (currentButton) setPlaying(currentButton, false);
    currentButton = null;
  }

  Array.prototype.forEach.call(doc.querySelectorAll("[data-audio]"), function (button) {
    button.addEventListener("click", function () {
      var player = getAudio();
      var src = button.getAttribute("data-audio");
      if (currentButton === button && !player.paused) {
        player.pause();
        return;
      }
      if (currentButton && currentButton !== button) setPlaying(currentButton, false);
      if (player.getAttribute("src") !== src) player.setAttribute("src", src);
      currentButton = button;
      var promise = player.play();
      if (promise && promise.catch) promise.catch(function () { setPlaying(button, false); });
      setPlaying(button, true);
    });
  });

  /* ====================================================================
     3. Simulations
     ==================================================================== */
  var NS = "http://www.w3.org/2000/svg";

  function el(name, attrs) {
    var node = doc.createElementNS(NS, name);
    if (attrs) {
      for (var key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key)) node.setAttribute(key, attrs[key]);
      }
    }
    return node;
  }

  function label(g, x, y, str, opts) {
    opts = opts || {};
    var t = el("text", {
      x: x,
      y: y,
      "font-size": opts.size || 10,
      fill: opts.fill || INK,
      "text-anchor": opts.anchor || "start",
      "font-family": "'JetBrains Mono', 'Ubuntu Mono', monospace"
    });
    t.textContent = str;
    g.appendChild(t);
    return t;
  }

  function niceMax(value) {
    if (!isFinite(value) || value <= 0) return 1;
    var power = Math.pow(10, Math.floor(Math.log10(value)));
    var n = value / power;
    var ladder = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    var step = 10;
    for (var i = 0; i < ladder.length; i++) {
      if (n <= ladder[i]) { step = ladder[i]; break; }
    }
    return step * power;
  }

  function fmt(value) {
    if (!isFinite(value)) return "–";
    var abs = Math.abs(value);
    if (abs >= 1000) return value.toFixed(0);
    if (abs >= 100) return value.toFixed(1);
    if (abs >= 10) return value.toFixed(2).replace(/\.?0+$/, "");
    if (abs >= 1) return value.toFixed(3).replace(/\.?0+$/, "");
    return value.toFixed(4).replace(/\.?0+$/, "");
  }

  function plot(g, box, spec) {
    var pad = spec.pad || { l: 36, r: 10, t: 14, b: 26 };
    var ix = box.x + pad.l;
    var iy = box.y + pad.t;
    var iw = box.w - pad.l - pad.r;
    var ih = box.h - pad.t - pad.b;
    var x = spec.x;
    var y = spec.y;

    function sx(v) { return ix + ((v - x.min) / (x.max - x.min)) * iw; }
    function sy(v) { return iy + ih - ((v - y.min) / (y.max - y.min)) * ih; }

    var xAxisY = y.min < 0 && y.max > 0 ? sy(0) : sy(y.min);
    var yAxisX = x.min < 0 && x.max > 0 ? sx(0) : sx(x.min);

    g.appendChild(el("line", { x1: ix, y1: xAxisY, x2: ix + iw + 4, y2: xAxisY, stroke: INK, "stroke-width": 1.2 }));
    g.appendChild(el("line", { x1: yAxisX, y1: iy + ih, x2: yAxisX, y2: iy - 4, stroke: INK, "stroke-width": 1.2 }));
    g.appendChild(el("polygon", {
      points: (ix + iw + 4) + "," + xAxisY + " " + (ix + iw - 3) + "," + (xAxisY - 3) + " " + (ix + iw - 3) + "," + (xAxisY + 3),
      fill: INK
    }));
    g.appendChild(el("polygon", {
      points: yAxisX + "," + (iy - 4) + " " + (yAxisX - 3) + "," + (iy + 3) + " " + (yAxisX + 3) + "," + (iy + 3),
      fill: INK
    }));

    for (var i = 0; i <= 4; i++) {
      var xv = x.min + ((x.max - x.min) * i) / 4;
      var px = sx(xv);
      g.appendChild(el("line", { x1: px, y1: xAxisY, x2: px, y2: xAxisY + 4, stroke: INK, "stroke-width": 1 }));
      label(g, px, xAxisY + 14, fmt(xv), { anchor: "middle", size: 9, fill: FAINT });
      var yv = y.min + ((y.max - y.min) * i) / 4;
      var py = sy(yv);
      g.appendChild(el("line", { x1: yAxisX - 4, y1: py, x2: yAxisX, y2: py, stroke: INK, "stroke-width": 1 }));
      label(g, yAxisX - 6, py + 3, fmt(yv), { anchor: "end", size: 9, fill: FAINT });
    }

    if (x.label) label(g, ix + iw / 2, iy + ih + pad.b - 3, x.label, { anchor: "middle", size: 9.5, fill: SOFT });
    if (y.label) label(g, ix, iy - 5, y.label, { anchor: "start", size: 9.5, fill: SOFT });

    (spec.series || []).forEach(function (s) {
      var pts = s.points || [];
      if (!pts.length) return;
      if (s.kind === "area") {
        var base = sy(Math.max(y.min, Math.min(y.max, 0)));
        var poly = pts.map(function (p) { return sx(p[0]) + "," + sy(p[1]); });
        poly.push(sx(pts[pts.length - 1][0]) + "," + base, sx(pts[0][0]) + "," + base);
        g.appendChild(el("polygon", {
          points: poly.join(" "),
          fill: s.color || ANNOT,
          "fill-opacity": s.opacity || 0.14,
          stroke: "none"
        }));
      }
      if (s.kind === "line" || s.kind === "curve") {
        var d = pts.map(function (p, idx) {
          return (idx === 0 ? "M" : "L") + sx(p[0]) + " " + sy(p[1]);
        }).join(" ");
        g.appendChild(el("path", {
          d: d,
          fill: "none",
          stroke: s.color || INK,
          "stroke-width": s.width || 1.7,
          "stroke-dasharray": s.dash || "none",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        }));
      }
      if (s.kind === "dots") {
        pts.forEach(function (p) {
          g.appendChild(el("circle", {
            cx: sx(p[0]), cy: sy(p[1]), r: s.r || 3.4,
            fill: s.color || ANNOT, stroke: PAPER, "stroke-width": 1
          }));
        });
      }
    });

    if (spec.marker) {
      g.appendChild(el("circle", {
        cx: sx(spec.marker[0]), cy: sy(spec.marker[1]), r: 4.2,
        fill: MARIGOLD, stroke: PAPER, "stroke-width": 1.2
      }));
    }
    return { sx: sx, sy: sy, ix: ix, iy: iy, iw: iw, ih: ih };
  }

  function curve(fn, from, to, count) {
    var pts = [];
    var n = count || 60;
    for (var i = 0; i <= n; i++) {
      var t = from + ((to - from) * i) / n;
      pts.push([t, fn(t)]);
    }
    return pts;
  }

  var MODELS = {
    ohm: function (c) {
      var cells = +c.cells;
      var R = +c.resistance;
      var V = 1.5 * cells;
      var I = V / R;
      var xMax = niceMax(6 / R);
      var points = [];
      for (var k = 1; k <= 4; k++) points.push([1.5 * k / R, 1.5 * k]);
      return {
        x: { min: 0, max: xMax, label: "Current I (A)" },
        y: { min: 0, max: 6, label: "Voltage V (V)" },
        series: [
          { kind: "line", points: [[0, 0], [6 / R, 6]], color: INK, width: 1.4, dash: "5 4" },
          { kind: "dots", points: points }
        ],
        marker: [I, V],
        readout: [
          ["Voltage V", fmt(V) + " V", true],
          ["Current I", fmt(I) + " A"],
          ["Resistance R", fmt(R) + " Ω"]
        ]
      };
    },

    turn: function (c) {
      var mus = +c.mus;
      var R = +c.radius;
      var g = 10;
      var vmax = Math.sqrt(mus * R * g);
      var yMax = niceMax(Math.sqrt(mus * 120 * g) * 1.05);
      return {
        x: { min: 0, max: 120, label: "Turn radius R (m)" },
        y: { min: 0, max: yMax, label: "Max safe speed v (m/s)" },
        series: [{ kind: "curve", points: curve(function (r) { return Math.sqrt(mus * r * g); }, 0, 120), color: INK }],
        marker: [R, vmax],
        readout: [
          ["v_max", fmt(vmax) + " m/s", true],
          ["µ_s R g", fmt(mus * R * g) + " m²/s²"],
          ["Centripetal a", fmt(vmax * vmax / R) + " m/s²"]
        ]
      };
    },

    projectile: function (c) {
      var v0 = +c.v0;
      var theta = (+c.theta * Math.PI) / 180;
      var g = 10;
      var vx = v0 * Math.cos(theta);
      var vy = v0 * Math.sin(theta);
      var flight = (2 * vy) / g;
      var range = vx * flight;
      var height = (vy * vy) / (2 * g);
      return {
        x: { min: 0, max: niceMax(Math.max(range, 1) * 1.05), label: "Horizontal distance x (m)" },
        y: { min: 0, max: niceMax(Math.max(height, 1) * 1.2), label: "Height y (m)" },
        series: [{
          kind: "curve",
          points: curve(function (t) { return [vx * t, vy * t - 0.5 * g * t * t][1]; }, 0, flight).map(function (p) {
            return [vx * p[0], p[1]];
          }),
          color: ANNOT
        }, {
          kind: "line", points: [[0, 0], [range, 0]], color: MARIGOLD, width: 1, dash: "3 3"
        }],
        marker: [range, 0],
        readout: [
          ["Range", fmt(range) + " m", true],
          ["Max height", fmt(height) + " m"],
          ["Flight time", fmt(flight) + " s"]
        ]
      };
    },

    tangent: function (c) {
      var t = +c.t;
      var x = 0.08 * t * t * t;
      var v = 0.24 * t * t;
      var yMax = niceMax(0.08 * 216);
      var t0 = Math.max(0, t - 1.4);
      var t1 = Math.min(6, t + 1.4);
      return {
        x: { min: 0, max: 6, label: "Time t (s)" },
        y: { min: 0, max: yMax, label: "Position x (m)" },
        series: [
          { kind: "curve", points: curve(function (u) { return 0.08 * u * u * u; }, 0, 6), color: INK },
          {
            kind: "line",
            points: [[t0, x + v * (t0 - t)], [t1, x + v * (t1 - t)]],
            color: MARIGOLD,
            width: 1.5,
            dash: "5 3"
          }
        ],
        marker: [t, x],
        readout: [
          ["Position x", fmt(x) + " m", true],
          ["Velocity v", fmt(v) + " m/s"],
          ["Slope dx/dt", fmt(v) + " m/s"]
        ]
      };
    },

    vt_area: function (c) {
      var v0 = +c.v0;
      var a = +c.a;
      var t = 6;
      var v = v0 + a * t;
      var lo = Math.min(0, v0, v);
      var hi = Math.max(1, v0, v);
      var displacement = v0 * t + 0.5 * a * t * t;
      return {
        x: { min: 0, max: t, label: "Time t (s)" },
        y: { min: lo, max: hi, label: "Velocity v (m/s)" },
        series: [
          { kind: "area", points: [[0, v0], [t, v]], color: ANNOT, opacity: 0.16 },
          { kind: "line", points: [[0, v0], [t, v]], color: INK }
        ],
        marker: [t, v],
        readout: [
          ["v at 6 s", fmt(v) + " m/s", true],
          ["Displacement", fmt(displacement) + " m"],
          ["Acceleration", fmt(a) + " m/s²"]
        ]
      };
    },

    pendulum: function (c) {
      var l = +c.length;
      var g = 9.8;
      var T = 2 * Math.PI * Math.sqrt(l / g);
      return {
        x: { min: 0, max: 2, label: "Length l (m)" },
        y: { min: 0, max: niceMax(2 * Math.PI * Math.sqrt(2 / g)), label: "Period T (s)" },
        series: [{ kind: "curve", points: curve(function (u) { return 2 * Math.PI * Math.sqrt(u / g); }, 0.02, 2), color: INK }],
        marker: [l, T],
        readout: [
          ["Period T", fmt(T) + " s", true],
          ["Frequency f", fmt(1 / T) + " Hz"],
          ["T formula", "2π√(l/g)"]
        ]
      };
    },

    uniform: function (c) {
      var v = +c.velocity;
      return {
        x: { min: 0, max: 6, label: "Time t (s)" },
        y: { min: 0, max: niceMax(Math.max(v * 6, 1)), label: "Position x (m)" },
        series: [{ kind: "line", points: [[0, 0], [6, v * 6]], color: INK }],
        marker: [6, v * 6],
        readout: [
          ["x at 6 s", fmt(v * 6) + " m", true],
          ["Velocity", fmt(v) + " m/s"],
          ["Slope", fmt(v) + " m/s"]
        ]
      };
    },

    vt_slope: function (c) {
      var v0 = +c.initial_velocity;
      var a = +c.acceleration;
      var t = 30;
      var v = v0 + a * t;
      var lo = Math.min(0, v0, v);
      var hi = Math.max(1, v0, v);
      return {
        x: { min: 0, max: t, label: "Time t (s)" },
        y: { min: lo, max: hi, label: "Velocity v (m/s)" },
        series: [
          { kind: "area", points: [[0, v0], [t, v]], color: ANNOT, opacity: 0.15 },
          { kind: "line", points: [[0, v0], [t, v]], color: INK }
        ],
        marker: [t, v],
        readout: [
          ["v at 30 s", fmt(v) + " m/s", true],
          ["Displacement", fmt(v0 * t + 0.5 * a * t * t) + " m"],
          ["Slope = a", fmt(a) + " m/s²"]
        ]
      };
    },

    circular: function (c) {
      var R = +c.radius;
      var T = +c.period;
      var v = (2 * Math.PI * R) / T;
      var a = (v * v) / R;
      return {
        readout: [
          ["Speed v", fmt(v) + " m/s", true],
          ["Centripetal a", fmt(a) + " m/s²"],
          ["Circumference", fmt(2 * Math.PI * R) + " m"]
        ],
        custom: function (g, box) {
          var cx = box.x + box.w * 0.42;
          var cy = box.y + box.h * 0.48;
          var r = Math.min(box.w, box.h) * 0.3;
          g.appendChild(el("circle", { cx: cx, cy: cy, r: r, fill: "none", stroke: INK, "stroke-width": 1.2 }));
          g.appendChild(el("line", { x1: cx, y1: cy, x2: cx + r, y2: cy, stroke: FAINT, "stroke-width": 1, "stroke-dasharray": "4 3" }));
          g.appendChild(el("circle", { cx: cx, cy: cy, r: 2, fill: INK }));
          var angle = -Math.PI / 3;
          var px = cx + r * Math.cos(angle);
          var py = cy + r * Math.sin(angle);
          g.appendChild(el("circle", { cx: px, cy: py, r: 5, fill: ANNOT, stroke: PAPER, "stroke-width": 1.2 }));
          var tx = -Math.sin(angle);
          var ty = Math.cos(angle);
          g.appendChild(el("line", { x1: px, y1: py, x2: px + tx * 34, y2: py + ty * 34, stroke: ANNOT, "stroke-width": 1.8 }));
          g.appendChild(el("polygon", {
            points: (px + tx * 38) + "," + (py + ty * 38) + " " + (px + tx * 30 - ty * 4) + "," + (py + ty * 30 + tx * 4) + " " + (px + tx * 30 + ty * 4) + "," + (py + ty * 30 - tx * 4),
            fill: ANNOT
          }));
          label(g, px + tx * 40, py + ty * 40, "v", { fill: ANNOT, size: 11 });
          label(g, cx + r * 0.45, cy + 12, "R", { fill: FAINT, size: 10 });
          label(g, cx + 6, cy - 6, "O", { fill: INK, size: 10 });
          label(g, cx - r, cy + r + 20, "Speed is constant; direction changes", { fill: SOFT, size: 9 });
        }
      };
    },

    zero_force: function (c) {
      var v = +c.speed;
      var yMax = niceMax(Math.max(v * 6, 1));
      return {
        readout: [
          ["Velocity", fmt(v) + " m/s", true],
          ["Net force", "0 N"],
          ["x at 6 s", fmt(v * 6) + " m"]
        ],
        custom: function (g, box) {
          var half = (box.w - 8) / 2;
          var left = { x: box.x, y: box.y, w: half, h: box.h };
          var right = { x: box.x + half + 8, y: box.y, w: half, h: box.h };
          label(g, left.x + 34, 10, "Position–time", { size: 9, fill: SOFT });
          plot(g, left, {
            pad: { l: 30, r: 6, t: 18, b: 24 },
            x: { min: 0, max: 6, label: "t (s)" },
            y: { min: 0, max: yMax, label: "x (m)" },
            series: [{ kind: "line", points: [[0, 0], [6, v * 6]], color: INK }]
          });
          label(g, right.x + 30, 10, "Velocity–time", { size: 9, fill: SOFT });
          plot(g, right, {
            pad: { l: 30, r: 6, t: 18, b: 24 },
            x: { min: 0, max: 6, label: "t (s)" },
            y: { min: 0, max: yMax, label: "v (m/s)" },
            series: [{ kind: "line", points: [[0, v], [6, v]], color: ANNOT }]
          });
        }
      };
    }
  };

  Array.prototype.forEach.call(doc.querySelectorAll("[data-sim]"), function (sim) {
    var modelName = sim.getAttribute("data-model");
    var model = MODELS[modelName];
    if (!model) return;
    var svg = sim.querySelector("svg.sim-plot");
    var group = svg ? svg.querySelector("g") : null;
    var readout = sim.querySelector("[data-readout]");
    var controls = sim.querySelectorAll("[data-control]");

    function values() {
      var out = {};
      Array.prototype.forEach.call(controls, function (input) {
        out[input.getAttribute("data-control")] = input.value;
        var output = input.parentNode.querySelector("output");
        if (output) output.textContent = input.value;
      });
      return out;
    }

    function render() {
      if (!group) return;
      while (group.firstChild) group.removeChild(group.firstChild);
      var result = model(values());
      if (result.custom) {
        result.custom(group, { x: 0, y: 0, w: 380, h: 240 });
      } else {
        plot(group, { x: 0, y: 0, w: 380, h: 240 }, result);
      }
      if (readout && result.readout) {
        readout.innerHTML = result.readout.map(function (row) {
          return '<span class="readout-row"><span class="readout-label">' + row[0] +
            '</span><span class="readout-value' + (row[2] ? " readout-value--accent" : "") + '">' + row[1] + "</span></span>";
        }).join("");
      }
    }

    Array.prototype.forEach.call(controls, function (input) {
      input.addEventListener("input", render);
    });
    render();
  });
})();
