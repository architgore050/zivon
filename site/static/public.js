/* ==========================================================================
   BENCH / public-site behaviour: live trace, catalogue search & filter
   ========================================================================== */
(function () {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // --- the one live trace on the landing page --------------------------------
  // A real computed projectile for v0 = 20 m/s, theta = 45 deg, g = 9.8.
  // Under prefers-reduced-motion the full curve is drawn as a static frame.
  function initTrace(canvas) {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var v0 = 20, th = (45 * Math.PI) / 180, g = 9.8;
    var vx = v0 * Math.cos(th), vy = v0 * Math.sin(th);
    var T = (2 * vy) / g, R = vx * T, H = (vy * vy) / (2 * g);
    var start = performance.now();
    var raf = null;

    function draw(progress) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.clientWidth || 960, h = canvas.clientHeight || Math.round(w * 300 / 960);
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      var ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var pad = { l: 44, r: 16, t: 16, b: 28 };
      var bw = w - pad.l - pad.r, bh = h - pad.t - pad.b;
      var css = getComputedStyle(canvas);
      var accent = css.getPropertyValue("--accent").trim() || "#C3F53C";
      var cyan = css.getPropertyValue("--cyan").trim() || "#5AD8E6";
      var faint = css.getPropertyValue("--text-faint").trim() || "#7E8882";
      var xMax = Math.ceil(R / 10) * 10 || 10, yMax = Math.ceil(H / 5) * 5 || 5;

      function X(x) { return pad.l + (x / xMax) * bw; }
      function Y(y) { return pad.t + bh - (y / yMax) * bh; }

      ctx.strokeStyle = "rgba(255,255,255,.07)";
      ctx.lineWidth = 1;
      ctx.font = "9px 'Ubuntu Mono', monospace";
      ctx.fillStyle = faint;
      var i;
      for (i = 0; i <= 4; i++) {
        var gx = pad.l + (bw * i) / 4, gy = pad.t + (bh * i) / 4;
        ctx.beginPath(); ctx.moveTo(gx, pad.t); ctx.lineTo(gx, pad.t + bh); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad.l, gy); ctx.lineTo(pad.l + bw, gy); ctx.stroke();
        ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.fillText((xMax * i / 4).toFixed(0) + " m", gx, pad.t + bh + 6);
        ctx.textAlign = "right"; ctx.textBaseline = "middle";
        ctx.fillText((yMax * (4 - i) / 4).toFixed(0) + " m", pad.l - 6, gy);
      }
      ctx.strokeStyle = "rgba(255,255,255,.22)";
      ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + bh); ctx.lineTo(pad.l + bw, pad.t + bh); ctx.stroke();

      // full ghost path
      ctx.beginPath();
      for (i = 0; i <= 120; i++) {
        var tt = (T * i) / 120;
        var px = X(vx * tt), py = Y(vy * tt - 0.5 * g * tt * tt);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "rgba(195,245,60,.2)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // swept path
      var upto = Math.max(0, Math.min(1, progress));
      ctx.beginPath();
      for (i = 0; i <= 120 * upto; i++) {
        var t2 = (T * i) / 120;
        var qx = X(vx * t2), qy = Y(vy * t2 - 0.5 * g * t2 * t2);
        if (i === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.stroke();

      // projectile
      var tc = T * upto;
      var cx = X(vx * tc), cy = Y(vy * tc - 0.5 * g * tc * tc);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();

      // range marker
      ctx.strokeStyle = "rgba(90,216,230,.5)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(X(R), Y(0)); ctx.lineTo(X(R), Y(H)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cyan;
      ctx.textAlign = "right"; ctx.textBaseline = "bottom";
      ctx.fillText("range " + R.toFixed(1) + " m", X(R) - 4, Y(0) - 4);
    }

    function frame(now) {
      var cycle = 4200;
      var progress = ((now - start) % cycle) / cycle;
      draw(progress);
      raf = requestAnimationFrame(frame);
    }

    draw(1);
    if (!reduce.matches) raf = requestAnimationFrame(frame);
    reduce.addEventListener("change", function (e) {
      if (e.matches) {
        if (raf) cancelAnimationFrame(raf);
        draw(1);
      } else if (!raf) {
        start = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (raf) { cancelAnimationFrame(raf); raf = null; }
      } else if (!raf && !reduce.matches) {
        start = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
  }

  // --- catalogue -------------------------------------------------------------
  function initCatalogue(root) {
    var search = $("[data-catalogue-search]", root);
    var rows = $$("#catalogue-table tbody tr", root);
    var count = $("[data-catalogue-count]", root);
    var empty = $("[data-catalogue-empty]", root);
    var classButtons = $$("[data-filter-class]", root);
    var clear = $("[data-clear-search]", root);
    var cls = "all";

    function apply() {
      var q = (search ? search.value : "").trim().toLowerCase();
      var shown = 0;
      rows.forEach(function (row) {
        var matchText = !q || (row.getAttribute("data-search") || "").indexOf(q) !== -1;
        var matchClass = cls === "all" || row.getAttribute("data-class") === cls;
        var show = matchText && matchClass;
        row.hidden = !show;
        if (show) shown++;
      });
      if (count) count.textContent = shown + " chapter" + (shown === 1 ? "" : "s") + " shown";
      if (empty) empty.hidden = shown !== 0;
      classButtons.forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-filter-class") === cls ? "true" : "false");
      });
    }

    if (search) search.addEventListener("input", apply);
    if (clear) clear.addEventListener("click", function () {
      if (search) { search.value = ""; search.focus(); }
      cls = "all";
      apply();
    });
    classButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        cls = btn.getAttribute("data-filter-class");
        apply();
      });
    });
    apply();
  }

  window.BenchPublic = {
    init: function (root) {
      var trace = $("[data-trace-canvas]", root);
      if (trace) initTrace(trace);
      var cat = $("#catalogue-table", root);
      if (cat) initCatalogue(root);
    }
  };
})();
