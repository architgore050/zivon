/* ==========================================================================
   BENCH / simulations
   Every plot is computed in the browser from the physics stated in the lesson
   block. No random numbers, no decorative data.
   ========================================================================== */
(function () {
  "use strict";

  var G = 9.8;

  function style(el) { return getComputedStyle(el); }
  function tok(el, name) { return style(el).getPropertyValue(name).trim() || "#C3F53C"; }
  function fmt(v, d) {
    if (!isFinite(v)) return "—";
    var s = Number(v).toFixed(d == null ? 2 : d);
    return s.replace(/\.?0+$/, function (m) { return m.indexOf(".") === 0 ? "" : m; });
  }

  function setup(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var width = canvas.clientWidth || 640;
    var height = canvas.clientHeight || Math.round(width * 9 / 16);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx: ctx, w: width, h: height };
  }

  function box(w, h, pad) {
    pad = pad || { l: 44, r: 12, t: 14, b: 28 };
    return { x: pad.l, y: pad.t, w: Math.max(10, w - pad.l - pad.r), h: Math.max(10, h - pad.t - pad.b) };
  }

  function niceMax(v) {
    if (!isFinite(v) || v <= 0) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / mag;
    var step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return step * mag;
  }

  function axes(g, b, xd, yd, xlabel, ylabel, colors, opts) {
    opts = opts || {};
    var ctx = g.ctx;
    ctx.save();
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 1;
    ctx.font = "10px 'Ubuntu Mono', monospace";
    ctx.fillStyle = colors.faint;
    var i, x, y;
    // grid
    for (i = 0; i <= 4; i++) {
      x = b.x + (b.w * i) / 4;
      ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke();
      y = b.y + (b.h * i) / 4;
      ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke();
    }
    // frame
    ctx.strokeStyle = colors.axis;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, b.y + b.h); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.stroke();
    // zero line if the domain crosses zero
    if (yd.min < 0) {
      y = b.y + b.h - ((0 - yd.min) / (yd.max - yd.min)) * b.h;
      ctx.strokeStyle = colors.axis;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke();
      ctx.setLineDash([]);
    }
    // tick labels
    ctx.fillStyle = colors.faint;
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (i = 0; i <= 4; i++) {
      var xv = xd.min + ((xd.max - xd.min) * i) / 4;
      ctx.fillText(fmt(xv, opts.xDigits == null ? 0 : opts.xDigits), b.x + (b.w * i) / 4, b.y + b.h + 6);
    }
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (i = 0; i <= 4; i++) {
      var yv = yd.max - ((yd.max - yd.min) * i) / 4;
      ctx.fillText(fmt(yv, opts.yDigits == null ? 0 : opts.yDigits), b.x - 6, b.y + (b.h * i) / 4);
    }
    // axis titles
    ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    ctx.fillText(xlabel, b.x + b.w / 2, b.y + b.h + 24);
    ctx.save();
    ctx.translate(12, b.y + b.h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = "top";
    ctx.fillText(ylabel, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  function mapper(b, xd, yd) {
    return {
      x: function (v) { return b.x + ((v - xd.min) / (xd.max - xd.min)) * b.w; },
      y: function (v) { return b.y + b.h - ((v - yd.min) / (yd.max - yd.min)) * b.h; }
    };
  }

  function plot(g, b, points, xd, yd, colors, opts) {
    opts = opts || {};
    var m = mapper(b, xd, yd);
    var ctx = g.ctx;
    if (opts.area && points.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(m.x(points[0][0]), m.y(0));
      points.forEach(function (p) { ctx.lineTo(m.x(p[0]), m.y(p[1])); });
      ctx.lineTo(m.x(points[points.length - 1][0]), m.y(0));
      ctx.closePath();
      ctx.fillStyle = opts.areaColor || colors.area;
      ctx.globalAlpha = 0.16;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    points.forEach(function (p, i) {
      if (i === 0) ctx.moveTo(m.x(p[0]), m.y(p[1]));
      else ctx.lineTo(m.x(p[0]), m.y(p[1]));
    });
    ctx.strokeStyle = opts.color || colors.accent;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
    return m;
  }

  function dot(g, m, p, color) {
    var ctx = g.ctx;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(m.x(p[0]), m.y(p[1]), 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }

  function colorsFor(canvas) {
    return {
      accent: tok(canvas, "--accent"),
      cyan: tok(canvas, "--cyan"),
      amber: tok(canvas, "--amber"),
      faint: tok(canvas, "--text-faint"),
      line: "rgba(255,255,255,.08)",
      axis: "rgba(255,255,255,.22)",
      area: tok(canvas, "--accent"),
      bg: tok(canvas, "--bg")
    };
  }

  function readouts(el, rows) {
    el.innerHTML = rows.map(function (r) {
      return '<div class="readout-cell"><div class="readout-cell__k">' + r.k + '</div>' +
        '<div class="readout-cell__v">' + r.v + (r.u ? ' <span class="readout-cell__u">' + r.u + '</span>' : '') + '</div></div>';
    }).join("");
  }

  // --- simulation definitions ------------------------------------------------
  // compute(values) -> { points, xd, yd, xlabel, ylabel, readouts, extras }
  var SIMS = {
    "motion-in-a-straight-line:b-05": {
      xlabel: "time t (s)", ylabel: "position x (m)",
      compute: function (v) {
        var t = v.t, pts = [], i;
        for (i = 0; i <= 120; i++) { var tt = (6 * i) / 120; pts.push([tt, 0.08 * tt * tt * tt]); }
        var x = 0.08 * t * t * t, vel = 0.24 * t * t;
        return {
          points: pts, xd: { min: 0, max: 6 }, yd: { min: 0, max: 18 },
          readouts: [{ k: "Time t", v: fmt(t, 1), u: "s" }, { k: "Position x", v: fmt(x, 2), u: "m" }, { k: "Velocity dx/dt", v: fmt(vel, 2), u: "m s⁻¹" }],
          extras: { tangent: { t: t, x: x, slope: vel } }
        };
      },
      drawExtra: function (g, b, d, xd, yd, colors) {
        var m = mapper(b, xd, yd), tg = d.extras.tangent, ctx = g.ctx;
        var t0 = Math.max(0, tg.t - 1), t1 = Math.min(6, tg.t + 1);
        ctx.save(); ctx.strokeStyle = colors.cyan; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(m.x(t0), m.y(tg.x + tg.slope * (t0 - tg.t)));
        ctx.lineTo(m.x(t1), m.y(tg.x + tg.slope * (t1 - tg.t)));
        ctx.stroke(); ctx.restore();
        dot(g, m, [tg.t, tg.x], colors.cyan);
      }
    },
    "motion-in-a-straight-line:b-09": {
      xlabel: "time t (s)", ylabel: "velocity v (m s⁻¹)",
      compute: function (v) {
        var pts = [], i;
        for (i = 0; i <= 60; i++) { var t = (6 * i) / 60; pts.push([t, v.v0 + v.a * t]); }
        var v6 = v.v0 + v.a * 6, disp = v.v0 * 6 + 0.5 * v.a * 36;
        return {
          points: pts, xd: { min: 0, max: 6 }, yd: { min: Math.min(0, v.v0, v6) - 2, max: Math.max(0, v.v0, v6) + 2 },
          readouts: [{ k: "v at 6 s", v: fmt(v6, 1), u: "m s⁻¹" }, { k: "Acceleration", v: fmt(v.a, 1), u: "m s⁻²" }, { k: "Displacement 0–6 s", v: fmt(disp, 1), u: "m" }],
          extras: { area: true }
        };
      },
      drawExtra: function (g, b, d, xd, yd, colors) {
        var m = mapper(b, xd, yd), ctx = g.ctx, p = d.points;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(m.x(p[0][0]), m.y(0));
        p.forEach(function (q) { ctx.lineTo(m.x(q[0]), m.y(q[1])); });
        ctx.lineTo(m.x(p[p.length - 1][0]), m.y(0));
        ctx.closePath();
        ctx.fillStyle = colors.cyan; ctx.globalAlpha = 0.14; ctx.fill(); ctx.restore();
      }
    },
    "motion-in-a-plane:b-24": {
      xlabel: "horizontal x (m)", ylabel: "height y (m)",
      compute: function (v) {
        var th = (v.theta * Math.PI) / 180;
        var vx = v.v0 * Math.cos(th), vy = v.v0 * Math.sin(th);
        var T = (2 * vy) / G, R = vx * T, H = (vy * vy) / (2 * G);
        var pts = [], i;
        for (i = 0; i <= 120; i++) { var t = (T * i) / 120; pts.push([vx * t, vy * t - 0.5 * G * t * t]); }
        return {
          points: pts, xd: { min: 0, max: Math.max(1, R) }, yd: { min: 0, max: Math.max(1, H * 1.1) },
          readouts: [{ k: "Max height", v: fmt(H, 2), u: "m" }, { k: "Range", v: fmt(R, 2), u: "m" }, { k: "Time of flight", v: fmt(T, 2), u: "s" }]
        };
      }
    },
    "units-and-measurement:b-23": {
      xlabel: "length l (m)", ylabel: "period T (s)",
      compute: function (v) {
        var pts = [], i;
        for (i = 0; i <= 100; i++) { var l = 0.1 + (1.9 * i) / 100; pts.push([l, 2 * Math.PI * Math.sqrt(l / G)]); }
        var T = 2 * Math.PI * Math.sqrt(v.length / G);
        return {
          points: pts, xd: { min: 0, max: 2.1 }, yd: { min: 0, max: 3 },
          readouts: [{ k: "Length l", v: fmt(v.length, 1), u: "m" }, { k: "Period T", v: fmt(T, 3), u: "s" }, { k: "g", v: "9.8", u: "m s⁻²" }],
          extras: { marker: [v.length, T] }
        };
      },
      drawExtra: function (g, b, d, xd, yd, colors) {
        if (d.extras.marker) dot(g, mapper(b, xd, yd), d.extras.marker, colors.cyan);
      }
    },
    "laws-of-motion:b-36": {
      xlabel: "turn radius R (m)", ylabel: "max safe speed (m s⁻¹)",
      compute: function (v) {
        var pts = [], i, g = 10;
        for (i = 0; i <= 100; i++) { var R = 5 + (115 * i) / 100; pts.push([R, Math.sqrt(v.mus * R * g)]); }
        var vmax = Math.sqrt(v.mus * v.radius * g);
        return {
          points: pts, xd: { min: 0, max: 120 }, yd: { min: 0, max: Math.sqrt(0.9 * 120 * 10) + 2 },
          readouts: [{ k: "µₛ", v: fmt(v.mus, 2) }, { k: "Radius R", v: fmt(v.radius, 0), u: "m" }, { k: "v max", v: fmt(vmax, 1), u: "m s⁻¹" }],
          extras: { marker: [v.radius, vmax] }
        };
      },
      drawExtra: function (g, b, d, xd, yd, colors) {
        dot(g, mapper(b, xd, yd), d.extras.marker, colors.cyan);
      }
    },
    "electricity:b-12": {
      xlabel: "current I (A)", ylabel: "potential difference V (V)",
      compute: function (v) {
        var V = 1.5 * v.cells, I = V / v.resistance;
        var pts = [], i;
        for (i = 0; i <= 60; i++) { var ii = (6 / v.resistance) * (i / 60); pts.push([ii, v.resistance * ii]); }
        var marks = [1, 2, 3, 4].map(function (c) { var vv = 1.5 * c; return [vv / v.resistance, vv]; });
        return {
          points: pts, xd: { min: 0, max: 6.2 / v.resistance }, yd: { min: 0, max: 6.4 },
          readouts: [{ k: "Voltage V", v: fmt(V, 2), u: "V" }, { k: "Current I", v: fmt(I, 3), u: "A" }, { k: "Ratio V/I", v: fmt(V / I, 1), u: "Ω" }],
          extras: { marks: marks, current: [I, V] }
        };
      },
      drawExtra: function (g, b, d, xd, yd, colors) {
        var m = mapper(b, xd, yd), ctx = g.ctx;
        d.extras.marks.forEach(function (p) {
          ctx.save(); ctx.strokeStyle = colors.faint; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(m.x(p[0]), m.y(p[1]), 4, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        });
        dot(g, m, d.extras.current, colors.cyan);
      }
    },
    "how-forces-affect-motion:b-16": {
      dual: true,
      compute: function (v) {
        return {
          readouts: [{ k: "Speed", v: fmt(v.speed, 0), u: "m s⁻¹" }, { k: "Velocity at 6 s", v: fmt(v.speed, 0), u: "m s⁻¹" }, { k: "Position at 6 s", v: fmt(v.speed * 6, 0), u: "m" }],
          speed: v.speed
        };
      },
      draw: function (g, b, d, colors) {
        var half = { x: b.x, y: b.y, w: b.w, h: b.h * 0.42 };
        var lower = { x: b.x, y: b.y + b.h * 0.58, w: b.w, h: b.h * 0.42 };
        var vd = { min: 0, max: 5 }, pd = { min: 0, max: 30 };
        axes(g, half, { min: 0, max: 6 }, vd, "time (s)", "velocity", colors);
        axes(g, lower, { min: 0, max: 6 }, pd, "time (s)", "position", colors);
        plot(g, half, [[0, d.speed], [6, d.speed]], { min: 0, max: 6 }, vd, colors, { color: colors.accent });
        plot(g, lower, [[0, 0], [6, d.speed * 6]], { min: 0, max: 6 }, pd, colors, { color: colors.cyan });
      }
    },
    "describing-motion-around-us:b-19": {
      xlabel: "time t (s)", ylabel: "position x (m)",
      compute: function (v) {
        return {
          points: [[0, 0], [6, v.velocity * 6]], xd: { min: 0, max: 6 }, yd: { min: 0, max: 180 },
          readouts: [{ k: "Velocity", v: fmt(v.velocity, 0), u: "m s⁻¹" }, { k: "Position at 6 s", v: fmt(v.velocity * 6, 0), u: "m" }, { k: "Slope", v: fmt(v.velocity, 0), u: "m s⁻¹" }]
        };
      }
    },
    "describing-motion-around-us:b-25": {
      xlabel: "time t (s)", ylabel: "velocity v (m s⁻¹)",
      compute: function (v) {
        var pts = [], i;
        for (i = 0; i <= 60; i++) { var t = (30 * i) / 60; pts.push([t, v.initial_velocity + v.acceleration * t]); }
        var vf = v.initial_velocity + v.acceleration * 30;
        var disp = v.initial_velocity * 30 + 0.5 * v.acceleration * 900;
        return {
          points: pts, xd: { min: 0, max: 30 }, yd: { min: Math.min(0, v.initial_velocity, vf), max: Math.max(5, v.initial_velocity, vf) },
          readouts: [{ k: "Final velocity", v: fmt(vf, 1), u: "m s⁻¹" }, { k: "Slope = a", v: fmt(v.acceleration, 1), u: "m s⁻²" }, { k: "Area = displacement", v: fmt(disp, 1), u: "m" }]
        };
      }
    },
    "describing-motion-around-us:b-33": {
      circular: true,
      compute: function (v) {
        var speed = (2 * Math.PI * v.radius) / v.period;
        var ac = (speed * speed) / v.radius;
        return {
          readouts: [{ k: "Speed", v: fmt(speed, 2), u: "m s⁻¹" }, { k: "Centripetal a", v: fmt(ac, 2), u: "m s⁻²" }, { k: "Radius", v: fmt(v.radius, 0), u: "m" }],
          radius: v.radius, period: v.period
        };
      }
    }
  };

  // --- render ---------------------------------------------------------------
  function drawSim(canvas, def, values, colors) {
    var g = setup(canvas);
    var b = box(g.w, g.h);
    var d = def.compute(values);
    if (def.draw) { def.draw(g, b, d, colors); return d; }
    if (def.circular) {
      var ctx = g.ctx;
      var R = Math.min(b.w, b.h) * 0.36;
      var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      ctx.save();
      ctx.strokeStyle = colors.axis; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      var t = (Date.now() / 1000) % d.period;
      var ang = (t / d.period) * Math.PI * 2 - Math.PI / 2;
      var px = cx + R * Math.cos(ang), py = cy + R * Math.sin(ang);
      // tangent direction
      var tx = -Math.sin(ang), ty = Math.cos(ang);
      ctx.strokeStyle = colors.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + tx * 42, py + ty * 42); ctx.stroke();
      // radius
      ctx.strokeStyle = colors.faint; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
      // centripetal arrow
      ctx.strokeStyle = colors.cyan;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(ang) * 34, py - Math.sin(ang) * 34); ctx.stroke();
      ctx.fillStyle = colors.accent;
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = colors.faint;
      ctx.font = "10px 'Ubuntu Mono', monospace";
      ctx.fillText("v tangent", px + 8, py - 8);
      ctx.fillText("a_c inward", px - 78, py + 16);
      ctx.restore();
      return d;
    }
    axes(g, b, d.xd, d.yd, def.xlabel, def.ylabel, colors);
    var m = plot(g, b, d.points, d.xd, d.yd, colors, { area: d.extras && d.extras.area });
    if (def.drawExtra) def.drawExtra(g, b, d, d.xd, d.yd, colors);
    return d;
  }

  function initSim(figure) {
    var canvas = figure.querySelector("canvas");
    var readoutEl = figure.querySelector("[data-sim-readouts]");
    var inputs = Array.prototype.slice.call(figure.querySelectorAll("[data-sim-input]"));
    var def = SIMS[figure.getAttribute("data-sim")];
    if (!canvas || !def) return;
    var colors = colorsFor(canvas);

    function values() {
      var out = {};
      inputs.forEach(function (input) { out[input.getAttribute("data-sim-input")] = parseFloat(input.value); });
      return out;
    }
    function update() {
      inputs.forEach(function (input) {
        var fader = input.closest("[data-fader]");
        var out = fader ? fader.querySelector("[data-fader-value]") : null;
        var pct = ((input.value - input.min) / (input.max - input.min)) * 100;
        input.style.setProperty("--pct", pct + "%");
        if (out) {
          var dec = parseInt(out.getAttribute("data-decimals") || "0", 10);
          out.textContent = fmt(parseFloat(input.value), dec);
        }
      });
      var d = drawSim(canvas, def, values(), colors);
      readouts(readoutEl, d.readouts);
      canvas.setAttribute("aria-label",
        (canvas.getAttribute("data-title") || "Simulation plot") + ". Readouts: " +
        d.readouts.map(function (r) { return r.k + " " + r.v + (r.u ? " " + r.u : ""); }).join(", ") + ".");
    }
    inputs.forEach(function (input) { input.addEventListener("input", update); });
    var reset = figure.querySelector("[data-sim-reset]");
    if (reset) reset.addEventListener("click", function () {
      inputs.forEach(function (input) { input.value = input.getAttribute("value"); });
      update();
    });
    canvas.setAttribute("data-title", figure.querySelector(".sim__title") ? figure.querySelector(".sim__title").textContent : "Simulation plot");
    update();
    if (def.circular) {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (!reduce.matches) setInterval(function () {
        if (!document.hidden) update();
      }, 90);
    }
    window.addEventListener("resize", function () { update(); }, { passive: true });
  }

  window.BenchSims = { init: function (root) {
    (root || document).querySelectorAll("[data-sim]").forEach(initSim);
  } };
})();
