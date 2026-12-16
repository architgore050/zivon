/* Zivon Edition — lesson page behaviour: read-aloud, reading progress, contents
   scrollspy and the client-side simulations. No dependencies, no network calls
   beyond same-origin audio files. */
(() => {
  "use strict";

  const onReady = (fn) => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  };

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* -------------------------------------------------------------------------
     Read-aloud audio
     ------------------------------------------------------------------------- */

  function setupAudio() {
    const audioEls = Array.from(document.querySelectorAll("audio.block-audio[data-audio-block]"));
    if (!audioEls.length) return;

    const audioByBlock = new Map();
    audioEls.forEach((audio) => {
      const id = audio.dataset.audioBlock;
      if (id) audioByBlock.set(id, audio);
    });

    const blockButtons = Array.from(document.querySelectorAll("[data-audio-button]"));
    const globalButton = document.querySelector("[data-audio-all]");
    const globalLabel = document.querySelector("[data-audio-all-label]");
    const status = document.querySelector("[data-audio-status]");
    const list = audioEls.slice();

    blockButtons.forEach((button) => {
      button.dataset.labelListen = button.getAttribute("aria-label") || "";
    });
    if (globalButton && globalLabel) {
      globalButton.dataset.labelListen = globalLabel.textContent || "";
    }

    const state = { mode: "idle", current: null };

    const setStatus = (message) => {
      if (!status) return;
      status.textContent = message || "";
      status.classList.remove("is-error", "is-ok");
      if (message) status.classList.add("is-error");
    };

    const ensureSource = (audio) => {
      if (!audio.src && audio.dataset.audioSrc) audio.src = audio.dataset.audioSrc;
    };

    const setButtonState = (button, playing) => {
      if (!button) return;
      button.setAttribute("aria-pressed", String(playing));
      const label = playing
        ? button.dataset.labelPause || "Pause"
        : button.dataset.labelListen || button.dataset.labelPlay || "Listen";
      if (label) button.setAttribute("aria-label", label);
    };

    const syncButtons = () => {
      blockButtons.forEach((button) => {
        const audio = audioByBlock.get(button.dataset.audioBlock);
        const playing = Boolean(audio && audio === state.current && !audio.paused);
        setButtonState(button, playing);
      });
      if (globalButton) {
        const playlistPlaying =
          state.mode === "playlist" && state.current && !state.current.paused;
        const playlistPaused = state.mode === "playlist" && state.current && state.current.paused;
        globalButton.setAttribute("aria-pressed", String(Boolean(playlistPlaying)));
        if (globalLabel) {
          if (playlistPlaying) globalLabel.textContent = globalButton.dataset.labelPause || "Pause";
          else if (playlistPaused) globalLabel.textContent = globalButton.dataset.labelPlay || "Play";
          else globalLabel.textContent = globalButton.dataset.labelListen || "Listen";
        }
        const label = playlistPlaying
          ? globalButton.dataset.labelPause || "Pause"
          : playlistPaused
            ? globalButton.dataset.labelPlay || "Play"
            : globalButton.dataset.labelListen || "Listen";
        globalButton.setAttribute("aria-label", label);
      }
    };

    const pauseAll = (except) => {
      list.forEach((audio) => {
        if (audio !== except) audio.pause();
      });
    };

    const fail = () => {
      setStatus(status && status.dataset.audioError ? status.dataset.audioError : "Audio unavailable.");
    };

    const playAudio = (audio, mode) => {
      if (!audio) return;
      ensureSource(audio);
      pauseAll(audio);
      state.mode = mode;
      state.current = audio;
      setStatus("");
      const attempt = audio.play();
      if (attempt && typeof attempt.catch === "function") {
        attempt.catch(() => {
          fail();
          syncButtons();
        });
      }
      syncButtons();
    };

    list.forEach((audio) => {
      ensureSource(audio);
      audio.addEventListener("ended", () => {
        if (state.current !== audio) return;
        if (state.mode === "playlist") {
          const index = list.indexOf(audio);
          const next = index >= 0 ? list[index + 1] : null;
          if (next) {
            state.current = next;
            playAudio(next, "playlist");
            return;
          }
        }
        state.mode = "idle";
        state.current = null;
        syncButtons();
      });
      audio.addEventListener("pause", () => {
        if (state.current === audio) syncButtons();
      });
      audio.addEventListener("play", () => {
        if (state.current === audio) syncButtons();
      });
      audio.addEventListener("error", () => {
        if (state.current === audio) {
          fail();
          state.mode = "idle";
          state.current = null;
          syncButtons();
        }
      });
    });

    blockButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const audio = audioByBlock.get(button.dataset.audioBlock);
        if (!audio) return;
        if (!audio.paused && state.current === audio) {
          audio.pause();
          syncButtons();
          return;
        }
        if (audio.ended) audio.currentTime = 0;
        playAudio(audio, "single");
      });
    });

    if (globalButton) {
      globalButton.addEventListener("click", () => {
        if (state.mode === "playlist" && state.current) {
          if (state.current.paused) {
            const attempt = state.current.play();
            if (attempt && typeof attempt.catch === "function") {
              attempt.catch(() => {
                fail();
                syncButtons();
              });
            }
          } else {
            state.current.pause();
          }
          syncButtons();
          return;
        }
        const first = list[0];
        if (first) {
          if (first.ended) first.currentTime = 0;
          playAudio(first, "playlist");
        }
      });
    }

    syncButtons();
  }

  /* -------------------------------------------------------------------------
     Reading progress + contents scrollspy
     ------------------------------------------------------------------------- */

  function setupReadingChrome() {
    const bar = document.querySelector("[data-reading-progress]");
    const sections = Array.from(document.querySelectorAll(".lesson-section[id]"));
    const tocLinks = Array.from(document.querySelectorAll('a[href^="#sec-"]'));
    let scheduled = false;

    const update = () => {
      scheduled = false;
      if (bar) {
        const root = document.documentElement;
        const max = root.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        bar.style.transform = `scaleX(${p})`;
      }
      if (sections.length && tocLinks.length) {
        const marker = window.scrollY + Math.max(120, window.innerHeight * 0.28);
        let active = sections[0];
        for (const section of sections) {
          const top = section.getBoundingClientRect().top + window.scrollY;
          if (top <= marker) active = section;
        }
        const activeId = active ? active.id : "";
        tocLinks.forEach((link) => {
          const on = link.getAttribute("href") === `#${activeId}`;
          link.classList.toggle("is-active", on);
          if (on) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      }
    };

    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    update();
  }

  /* -------------------------------------------------------------------------
     Simulations
     ------------------------------------------------------------------------- */

  const PLATE = {
    bg: "#ffffff",
    ink: "#111111",
    muted: "#4d515b",
    grid: "#e2e5eb",
    axis: "#8b909b",
    blue: "#1f3cff",
    coral: "#e5482e",
    blueFill: "rgba(31, 60, 255, 0.12)",
    coralFill: "rgba(229, 72, 46, 0.12)",
  };

  const FONT = '"Archivo", "Noto Sans Devanagari", ui-sans-serif, system-ui, sans-serif';

  const fmt = (value, digits = 1) => {
    if (!Number.isFinite(value)) return "—";
    const rounded = Number(value.toFixed(digits));
    return String(rounded);
  };

  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  const controlDigits = (step) => {
    const text = String(step);
    if (text.includes("e-")) return Math.min(4, Number(text.split("e-")[1]) || 0);
    const dot = text.indexOf(".");
    return dot >= 0 ? Math.min(4, text.length - dot - 1) : 0;
  };

  const formatControl = (value, step) => {
    const digits = controlDigits(step);
    return fmt(value, digits);
  };

  const tickLabel = (value, step) => {
    const digits = controlDigits(step);
    return fmt(value, Math.max(0, digits));
  };

  const niceStep = (range, count) => {
    const safeRange = range > 0 ? range : 1;
    const raw = safeRange / Math.max(1, count - 1);
    const mag = 10 ** Math.floor(Math.log10(raw));
    const norm = raw / mag;
    const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
    return mult * mag;
  };

  const makeTicks = (min, max, count = 5) => {
    const step = niceStep(max - min, count);
    const start = Math.ceil((min - step * 1e-9) / step) * step;
    const ticks = [];
    for (let value = start; value <= max + step * 1e-9 && ticks.length < 40; value += step) {
      ticks.push(Number(value.toFixed(10)));
    }
    return { ticks, step: step || 1 };
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const areaFor = (w, h, margins = { l: 46, r: 16, t: 24, b: 34 }) => ({
    x: margins.l,
    y: margins.t,
    w: Math.max(40, w - margins.l - margins.r),
    h: Math.max(40, h - margins.t - margins.b),
  });

  const miniArea = (offsetX, w, h) => ({
    x: offsetX + 30,
    y: 20,
    w: Math.max(30, w - 38),
    h: Math.max(40, h - 42),
  });

  const drawAxes = (ctx, area, xMin, xMax, yMin, yMax, options = {}) => {
    const {
      xTicks,
      yTicks,
      xStep = 1,
      yStep = 1,
      xLabel = "",
      yLabel = "",
      fontSize = 11,
      grid = true,
    } = options;
    const xSpan = xMax - xMin || 1;
    const ySpan = yMax - yMin || 1;
    const mapX = (value) => area.x + ((value - xMin) / xSpan) * area.w;
    const mapY = (value) => area.y + area.h - ((value - yMin) / ySpan) * area.h;

    ctx.save();
    ctx.font = `${fontSize}px ${FONT}`;
    ctx.textBaseline = "middle";
    ctx.lineWidth = 1;

    if (grid) {
      ctx.strokeStyle = PLATE.grid;
      yTicks.forEach((tick) => {
        const y = mapY(tick);
        if (y < area.y - 0.5 || y > area.y + area.h + 0.5) return;
        ctx.beginPath();
        ctx.moveTo(area.x, y);
        ctx.lineTo(area.x + area.w, y);
        ctx.stroke();
      });
      xTicks.forEach((tick) => {
        const x = mapX(tick);
        if (x < area.x - 0.5 || x > area.x + area.w + 0.5) return;
        ctx.beginPath();
        ctx.moveTo(x, area.y);
        ctx.lineTo(x, area.y + area.h);
        ctx.stroke();
      });
    }

    ctx.strokeStyle = PLATE.axis;
    ctx.beginPath();
    ctx.moveTo(area.x, area.y);
    ctx.lineTo(area.x, area.y + area.h);
    ctx.lineTo(area.x + area.w, area.y + area.h);
    ctx.stroke();

    ctx.fillStyle = PLATE.muted;
    ctx.textAlign = "right";
    yTicks.forEach((tick) => {
      const y = mapY(tick);
      if (y < area.y - 2 || y > area.y + area.h + 2) return;
      ctx.fillText(tickLabel(tick, yStep), area.x - 6, y);
    });

    ctx.textAlign = "center";
    xTicks.forEach((tick) => {
      const x = mapX(tick);
      if (x < area.x - 2 || x > area.x + area.w + 2) return;
      ctx.fillText(tickLabel(tick, xStep), x, area.y + area.h + 14);
    });

    if (yLabel) {
      ctx.textAlign = "left";
      ctx.fillStyle = PLATE.muted;
      ctx.fillText(yLabel, 6, 13);
    }
    if (xLabel) {
      ctx.textAlign = "right";
      ctx.fillStyle = PLATE.muted;
      ctx.fillText(xLabel, area.x + area.w, area.y - 10);
    }
    ctx.restore();
    return { mapX, mapY };
  };

  const drawLine = (ctx, points, color, width = 2, dash = []) => {
    if (!points.length) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
    ctx.restore();
  };

  const drawDot = (ctx, x, y, color = PLATE.blue, r = 4) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };

  const drawArrow = (ctx, x1, y1, x2, y2, color, width = 2, head = 7) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - head * Math.cos(angle - Math.PI / 7),
      y2 - head * Math.sin(angle - Math.PI / 7)
    );
    ctx.lineTo(
      x2 - head * Math.cos(angle + Math.PI / 7),
      y2 - head * Math.sin(angle + Math.PI / 7)
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const clipped = (ctx, area, fn) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.clip();
    fn();
    ctx.restore();
  };

  const simPositionTime = (ctx, w, h, values, helpers) => {
    const area = areaFor(w, h);
    const xTicks = w < 390 ? [0, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6];
    const yTicks = [0, 60, 120, 180];
    const { mapX, mapY } = drawAxes(ctx, area, 0, 6, 0, 180, {
      xTicks,
      yTicks,
      xStep: 1,
      yStep: 60,
      xLabel: "t (s)",
      yLabel: "x (m)",
    });
    const end = { x: mapX(6), y: mapY(values.velocity * 6) };
    drawLine(ctx, [[mapX(0), mapY(0)], [end.x, end.y]], PLATE.blue, 2.2);
    drawDot(ctx, end.x, end.y, PLATE.coral, 4.5);
    helpers.setReadout(
      `v = ${fmt(values.velocity, 1)} m s⁻¹ · x(6 s) = ${fmt(values.velocity * 6, 0)} m`
    );
  };

  const simVelocityTimeArea = (ctx, w, h, values, helpers) => {
    const T = 30;
    const vEnd = values.initial_velocity + values.acceleration * T;
    const yMin = Math.min(0, values.initial_velocity, vEnd);
    const yMax = Math.max(5, values.initial_velocity, vEnd);
    const y = makeTicks(yMin, yMax, 5);
    const x = w < 390 ? [0, 10, 20, 30] : [0, 5, 10, 15, 20, 25, 30];
    const area = areaFor(w, h);
    const { mapX, mapY } = drawAxes(ctx, area, 0, T, yMin, yMax, {
      xTicks: x,
      yTicks: y.ticks,
      xStep: 5,
      yStep: y.step,
      xLabel: "t (s)",
      yLabel: "v (m s⁻¹)",
    });
    clipped(ctx, area, () => {
      ctx.beginPath();
      ctx.moveTo(mapX(0), mapY(0));
      ctx.lineTo(mapX(0), mapY(values.initial_velocity));
      ctx.lineTo(mapX(T), mapY(vEnd));
      ctx.lineTo(mapX(T), mapY(0));
      ctx.closePath();
      ctx.fillStyle = PLATE.blueFill;
      ctx.fill();
      drawLine(
        ctx,
        [
          [mapX(0), mapY(values.initial_velocity)],
          [mapX(T), mapY(vEnd)],
        ],
        PLATE.blue,
        2.2
      );
    });
    drawDot(ctx, mapX(T), mapY(vEnd), PLATE.coral, 4.2);
    const displacement =
      values.initial_velocity * T + 0.5 * values.acceleration * T * T;
    helpers.setReadout(
      `v(30 s) = ${fmt(vEnd, 1)} m s⁻¹ · Δx(0–30 s) = ${fmt(displacement, 1)} m`
    );
  };

  const drawUcmFrame = (ctx, w, h, values, helpers) => {
    ctx.fillStyle = PLATE.bg;
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.46;
    const cy = h * 0.52;
    const maxR = Math.min(w * 0.3, h * 0.34);
    const radiusPx = maxR * (0.28 + 0.72 * (values.radius / 10));
    const angle = helpers.angle || 0;
    const px = cx + radiusPx * Math.cos(angle);
    const py = cy - radiusPx * Math.sin(angle);

    ctx.save();
    ctx.strokeStyle = PLATE.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);

    drawDot(ctx, cx, cy, PLATE.muted, 3.2);
    drawDot(ctx, px, py, PLATE.coral, 5.2);

    const dirX = -Math.sin(angle);
    const dirY = -Math.cos(angle);
    const vLen = Math.min(radiusPx * 0.64, 56);
    drawArrow(
      ctx,
      px,
      py,
      px + dirX * vLen,
      py + dirY * vLen,
      PLATE.blue,
      2,
      7
    );

    const toCentreX = cx - px;
    const toCentreY = cy - py;
    const centreLen = Math.hypot(toCentreX, toCentreY) || 1;
    const aLen = Math.min(radiusPx * 0.44, 38);
    drawArrow(
      ctx,
      px,
      py,
      px + (toCentreX / centreLen) * aLen,
      py + (toCentreY / centreLen) * aLen,
      PLATE.coral,
      1.6,
      6
    );

    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PLATE.muted;
    ctx.textAlign = "left";
    ctx.fillText("C", cx + 8, cy + 15);
    ctx.fillText("P", px + 7, py - 8);
    ctx.fillText("v", px + dirX * vLen + 5, py + dirY * vLen - 3);
    ctx.fillText("R", (cx + px) / 2, (cy + py) / 2 - 9);
    ctx.restore();

    const speed = (2 * Math.PI * values.radius) / Math.max(0.1, values.period);
    const acceleration = (speed * speed) / Math.max(0.1, values.radius);
    helpers.setReadout(
      `R = ${fmt(values.radius, 0)} m · T = ${fmt(values.period, 0)} s · v = ${fmt(speed, 2)} m s⁻¹ · a_c = ${fmt(acceleration, 2)} m s⁻²`
    );
  };

  const simZeroNetForce = (ctx, w, h, values, helpers) => {
    const T = 6;
    const gap = 10;
    const half = (w - gap) / 2;
    const left = miniArea(0, half, h);
    const right = miniArea(half + gap, half, h);

    const leftAxes = drawAxes(ctx, left, 0, T, 0, 30, {
      xTicks: [0, 3, 6],
      yTicks: [0, 10, 20, 30],
      xStep: 1,
      yStep: 10,
      xLabel: "t",
      yLabel: "x (m)",
      fontSize: 9.5,
    });
    drawLine(
      ctx,
      [
        [leftAxes.mapX(0), leftAxes.mapY(0)],
        [leftAxes.mapX(T), leftAxes.mapY(Math.min(30, values.speed * T))],
      ],
      PLATE.blue,
      2
    );

    const rightAxes = drawAxes(ctx, right, 0, T, 0, 5, {
      xTicks: [0, 3, 6],
      yTicks: [0, 1, 2, 3, 5],
      xStep: 1,
      yStep: 1,
      xLabel: "t",
      yLabel: "v",
      fontSize: 9.5,
    });
    drawLine(
      ctx,
      [
        [rightAxes.mapX(0), rightAxes.mapY(values.speed)],
        [rightAxes.mapX(T), rightAxes.mapY(values.speed)],
      ],
      PLATE.coral,
      2
    );
    helpers.setReadout(
      `v = ${fmt(values.speed, 1)} m s⁻¹ · x(6 s) = ${fmt(values.speed * T, 0)} m`
    );
  };

  const simVI = (ctx, w, h, values, helpers) => {
    const area = areaFor(w, h);
    const resistance = Math.max(0.01, values.resistance);
    const { mapX, mapY } = drawAxes(ctx, area, 0, 6, 0, 6, {
      xTicks: [0, 2, 4, 6],
      yTicks: [0, 2, 4, 6],
      xStep: 1,
      yStep: 1,
      xLabel: "I (A)",
      yLabel: "V (V)",
    });
    clipped(ctx, area, () => {
      drawLine(
        ctx,
        [
          [mapX(0), mapY(0)],
          [mapX(6 / resistance), mapY(6)],
        ],
        PLATE.blue,
        2,
        [6, 5]
      );
      const points = [];
      for (let cells = 1; cells <= values.cells; cells += 1) {
        const voltage = 1.5 * cells;
        points.push([mapX(voltage / resistance), mapY(voltage)]);
      }
      if (points.length > 1) drawLine(ctx, points, PLATE.blue, 2);
      points.forEach(([x, y], index) => {
        drawDot(
          ctx,
          x,
          y,
          index === points.length - 1 ? PLATE.coral : PLATE.blue,
          index === points.length - 1 ? 4.5 : 3.5
        );
      });
    });
    const highestVoltage = 1.5 * values.cells;
    const current = highestVoltage / resistance;
    helpers.setReadout(
      `V = ${fmt(highestVoltage, 1)} V · I = ${fmt(current, 3)} A · V/I = ${fmt(resistance, 0)} Ω`
    );
  };

  const simPendulum = (ctx, w, h, values, helpers) => {
    const area = areaFor(w, h);
    const g = 9.8;
    const periodFor = (length) => 2 * Math.PI * Math.sqrt(Math.max(0.001, length) / g);
    const { mapX, mapY } = drawAxes(ctx, area, 0, 2, 0, 3, {
      xTicks: [0, 0.5, 1, 1.5, 2],
      yTicks: [0, 1, 2, 3],
      xStep: 0.5,
      yStep: 1,
      xLabel: "l (m)",
      yLabel: "T (s)",
    });
    const points = [];
    for (let i = 0; i <= 80; i += 1) {
      const length = (i / 80) * 2;
      points.push([mapX(length), mapY(periodFor(length))]);
    }
    clipped(ctx, area, () => {
      drawLine(ctx, points, PLATE.blue, 2.1);
    });
    const x = mapX(values.length);
    const y = mapY(periodFor(values.length));
    clipped(ctx, area, () => {
      drawLine(ctx, [[x, area.y], [x, y]], PLATE.axis, 1, [3, 4]);
    });
    drawDot(ctx, x, y, PLATE.coral, 4.4);
    helpers.setReadout(
      `l = ${fmt(values.length, 1)} m · T = ${fmt(periodFor(values.length), 2)} s · g = 9.8 m s⁻²`
    );
  };

  const simTangent = (ctx, w, h, values, helpers) => {
    const area = areaFor(w, h);
    const t = clamp(values.t, 0, 6);
    const xOf = (time) => 0.08 * time * time * time;
    const vOf = (time) => 0.24 * time * time;
    const { mapX, mapY } = drawAxes(ctx, area, 0, 6, 0, 18, {
      xTicks: w < 390 ? [0, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6],
      yTicks: [0, 6, 12, 18],
      xStep: 1,
      yStep: 6,
      xLabel: "t (s)",
      yLabel: "x (m)",
    });
    const curve = [];
    for (let i = 0; i <= 90; i += 1) {
      const time = (i / 90) * 6;
      curve.push([mapX(time), mapY(xOf(time))]);
    }
    clipped(ctx, area, () => {
      drawLine(ctx, curve, PLATE.blue, 2.2);
      const x0 = xOf(t);
      const slope = vOf(t);
      const tA = t - 3;
      const tB = t + 3;
      drawLine(
        ctx,
        [
          [mapX(tA), mapY(x0 + slope * (tA - t))],
          [mapX(tB), mapY(x0 + slope * (tB - t))],
        ],
        PLATE.coral,
        1.8,
        [7, 5]
      );
    });
    const x = mapX(t);
    const y = mapY(xOf(t));
    drawDot(ctx, x, y, PLATE.coral, 4.6);
    helpers.setReadout(
      `t = ${fmt(t, 1)} s · x = ${fmt(xOf(t), 2)} m · dx/dt = ${fmt(vOf(t), 2)} m s⁻¹`
    );
  };

  const simVTClass11 = (ctx, w, h, values, helpers) => {
    const T = 6;
    const vEnd = values.v0 + values.a * T;
    const yMin = Math.min(0, values.v0, vEnd);
    const yMax = Math.max(5, values.v0, vEnd);
    const y = makeTicks(yMin, yMax, 5);
    const area = areaFor(w, h);
    const { mapX, mapY } = drawAxes(ctx, area, 0, T, yMin, yMax, {
      xTicks: [0, 2, 4, 6],
      yTicks: y.ticks,
      xStep: 1,
      yStep: y.step,
      xLabel: "t (s)",
      yLabel: "v (m s⁻¹)",
    });
    clipped(ctx, area, () => {
      ctx.beginPath();
      ctx.moveTo(mapX(0), mapY(0));
      ctx.lineTo(mapX(0), mapY(values.v0));
      ctx.lineTo(mapX(T), mapY(vEnd));
      ctx.lineTo(mapX(T), mapY(0));
      ctx.closePath();
      ctx.fillStyle = PLATE.blueFill;
      ctx.fill();
      drawLine(
        ctx,
        [
          [mapX(0), mapY(values.v0)],
          [mapX(T), mapY(vEnd)],
        ],
        PLATE.blue,
        2.2
      );
    });
    drawDot(ctx, mapX(T), mapY(vEnd), PLATE.coral, 4.2);
    const displacement = values.v0 * T + 0.5 * values.a * T * T;
    helpers.setReadout(
      `v(6 s) = ${fmt(vEnd, 1)} m s⁻¹ · Δx(0–6 s) = ${fmt(displacement, 1)} m`
    );
  };

  const simProjectile = (ctx, w, h, values, helpers) => {
    const g = 9.8;
    const speed = values.v0;
    const theta = toRadians(values.theta);
    const flight = (2 * speed * Math.sin(theta)) / g;
    const range = speed * Math.cos(theta) * flight;
    const height = (speed * speed * Math.sin(theta) * Math.sin(theta)) / (2 * g);
    const plotW = Math.max(40, w - 62);
    const plotH = Math.max(40, h - 58);
    const degenerate = range < 1e-6 && height < 1e-6;
    const unit = degenerate
      ? plotW / 10
      : Math.min(plotW / Math.max(range, 1e-6), plotH / Math.max(height, 1e-6));
    const safeUnit = Number.isFinite(unit) && unit > 0 ? unit : 1;
    const xMax = plotW / safeUnit;
    const yMax = plotH / safeUnit;
    const area = areaFor(w, h);
    const xAxis = makeTicks(0, xMax, 4);
    const yAxis = makeTicks(0, yMax, 4);
    const { mapX, mapY } = drawAxes(ctx, area, 0, xMax, 0, yMax, {
      xTicks: xAxis.ticks,
      yTicks: yAxis.ticks,
      xStep: xAxis.step,
      yStep: yAxis.step,
      xLabel: "x (m)",
      yLabel: "y (m)",
    });
    clipped(ctx, area, () => {
      const points = [];
      if (flight > 0) {
        for (let i = 0; i <= 90; i += 1) {
          const time = (i / 90) * flight;
          const x = speed * Math.cos(theta) * time;
          const y = speed * Math.sin(theta) * time - 0.5 * g * time * time;
          points.push([mapX(x), mapY(Math.max(0, y))]);
        }
        drawLine(ctx, points, PLATE.blue, 2.2);
      }
      drawLine(
        ctx,
        [[mapX(0), mapY(0)], [mapX(Math.max(range, 0)), mapY(0)]],
        PLATE.axis,
        1,
        [2, 5]
      );
    });
    drawDot(ctx, mapX(0), mapY(0), PLATE.coral, 4);
    if (flight > 0) drawDot(ctx, mapX(range), mapY(0), PLATE.coral, 4);
    helpers.setReadout(
      `H = ${fmt(height, 1)} m · R = ${fmt(range, 1)} m · T = ${fmt(flight, 1)} s · g = 9.8 m s⁻²`
    );
  };

  const simSafeSpeed = (ctx, w, h, values, helpers) => {
    const area = areaFor(w, h);
    const g = 10;
    const { mapX, mapY } = drawAxes(ctx, area, 0, 120, 0, 35, {
      xTicks: [0, 30, 60, 90, 120],
      yTicks: [0, 10, 20, 30],
      xStep: 30,
      yStep: 10,
      xLabel: "R (m)",
      yLabel: "v_max (m s⁻¹)",
    });
    const curve = [];
    for (let i = 0; i <= 90; i += 1) {
      const radius = (i / 90) * 120;
      const speed = Math.sqrt(values.mus * radius * g);
      curve.push([mapX(radius), mapY(speed)]);
    }
    clipped(ctx, area, () => {
      drawLine(ctx, curve, PLATE.blue, 2.2);
    });
    const speed = Math.sqrt(values.mus * values.radius * g);
    const x = mapX(values.radius);
    const y = mapY(speed);
    clipped(ctx, area, () => {
      drawLine(ctx, [[x, area.y], [x, y]], PLATE.axis, 1, [3, 4]);
      drawLine(ctx, [[area.x, y], [x, y]], PLATE.axis, 1, [3, 4]);
    });
    drawDot(ctx, x, y, PLATE.coral, 4.4);
    helpers.setReadout(
      `v_max = ${fmt(speed, 1)} m s⁻¹ · g = 10 m s⁻²`
    );
  };

  const SIMULATORS = {
    "class-9-describing-motion-around-us:b-19": {
      draw: simPositionTime,
      controls: { velocity: { min: 0, max: 30, step: 1, initial: 20 } },
      aria: "Position-time graph",
    },
    "class-9-describing-motion-around-us:b-25": {
      draw: simVelocityTimeArea,
      controls: { initial_velocity: { min: 0, max: 20, step: 1, initial: 0 }, acceleration: { min: -2, max: 2, step: 0.5, initial: 0.5 } },
      aria: "Velocity-time graph",
    },
    "class-9-describing-motion-around-us:b-33": {
      draw: drawUcmFrame,
      controls: { radius: { min: 1, max: 10, step: 1, initial: 5 }, period: { min: 2, max: 20, step: 1, initial: 10 } },
      aria: "Uniform circular motion",
      circular: true,
    },
    "class-9-how-forces-affect-motion:b-16": {
      draw: simZeroNetForce,
      controls: { speed: { min: 0, max: 5, step: 1, initial: 2 } },
      aria: "Graphs with no net force",
    },
    "class-10-electricity:b-12": {
      draw: simVI,
      controls: { cells: { min: 1, max: 4, step: 1, initial: 1 }, resistance: { min: 1, max: 10, step: 1, initial: 4 } },
      aria: "V-I graph",
    },
    "class-11-units-and-measurement:b-23": {
      draw: simPendulum,
      controls: { length: { min: 0.1, max: 2, step: 0.1, initial: 1 } },
      aria: "Pendulum period graph",
    },
    "class-11-motion-in-a-straight-line:b-05": {
      draw: simTangent,
      controls: { t: { min: 0, max: 6, step: 0.1, initial: 4 } },
      aria: "Position-time graph and tangent",
    },
    "class-11-motion-in-a-straight-line:b-09": {
      draw: simVTClass11,
      controls: { v0: { min: -10, max: 10, step: 1, initial: 5 }, a: { min: -5, max: 5, step: 0.5, initial: 2 } },
      aria: "Velocity-time graph and area",
    },
    "class-11-motion-in-a-plane:b-24": {
      draw: simProjectile,
      controls: { v0: { min: 5, max: 40, step: 1, initial: 20 }, theta: { min: 0, max: 90, step: 1, initial: 45 } },
      aria: "Projectile trajectory",
    },
    "class-11-laws-of-motion:b-36": {
      draw: simSafeSpeed,
      controls: { mus: { min: 0.05, max: 0.9, step: 0.05, initial: 0.5 }, radius: { min: 5, max: 120, step: 5, initial: 30 } },
      aria: "Safe speed on a turn",
    },
  };

  function showSimError(block, readout, canvas, message) {
    if (readout) readout.textContent = message;
    if (canvas) canvas.setAttribute("aria-label", message);
  }

  function setupSimulation(block, chapterId) {
    if (!block || block.dataset.simReady === "1") return;
    block.dataset.simReady = "1";
    const blockId = block.dataset.blockId || "";
    const key = `${chapterId}:${blockId}`;
    const definition = SIMULATORS[key];
    const canvas = block.querySelector("[data-sim-canvas]");
    const readout = block.querySelector("[data-sim-readout]");
    const controlsHost = block.querySelector("[data-sim-controls]");
    const titleEl = block.querySelector(".sim-title");
    const title = titleEl ? titleEl.textContent.trim() : definition ? definition.aria : "Simulation";
    const errorMessage = block.dataset.simError || "This figure could not be drawn.";
    if (!canvas || !readout || !controlsHost) return;
    if (!definition) {
      showSimError(block, readout, canvas, errorMessage);
      controlsHost.replaceChildren();
      return;
    }

    readout.id = `sim-${blockId}-readout`;
    let config = { controls: [] };
    try {
      config = JSON.parse(block.dataset.simConfig || "{}");
    } catch (_) {
      config = { controls: [] };
    }
    const controls = Array.isArray(config.controls) ? config.controls : [];
    const values = {};
    const outputs = {};

    const helpers = {
      angle: 0,
      setReadout(text) {
        readout.textContent = text;
        canvas.setAttribute("aria-label", `${title}. ${text}`);
      },
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = rect.width > 0 ? rect.width : 320;
      const cssH = rect.height > 0 ? rect.height : cssW * 0.625;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(cssW * dpr);
      const height = Math.round(cssH * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2d context unavailable");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = PLATE.bg;
      ctx.fillRect(0, 0, cssW, cssH);
      definition.draw(ctx, cssW, cssH, values, helpers);
    };

    const safeDraw = () => {
      try {
        draw();
      } catch (error) {
        // Keep the page usable if a drawing call fails.
        showSimError(block, readout, canvas, errorMessage);
        // eslint-disable-next-line no-console
        if (window.console && console.error) console.error(error);
      }
    };

    controlsHost.replaceChildren();
    controls.forEach((control) => {
      if (!control || !control.id) return;
      const inputId = `sim-${blockId}-${control.id}`;
      const wrapper = document.createElement("div");
      wrapper.className = "sim-control";
      const head = document.createElement("div");
      head.className = "sim-control-head";
      const label = document.createElement("label");
      label.className = "sim-control-label";
      label.htmlFor = inputId;
      label.textContent = control.label || control.id;
      const output = document.createElement("output");
      output.className = "sim-control-value";
      output.setAttribute("for", inputId);
      head.append(label, output);

      const input = document.createElement("input");
      input.type = "range";
      input.id = inputId;
      input.min = String(control.min);
      input.max = String(control.max);
      input.step = String(control.step);
      input.value = String(control.initial);
      input.setAttribute("data-sim-control", control.id);
      input.setAttribute("aria-describedby", readout.id);
      const initial = Number(control.initial);
      values[control.id] = Number.isFinite(initial) ? initial : Number(control.min) || 0;
      outputs[control.id] = { output, step: Number(control.step) || 1 };
      output.textContent = formatControl(values[control.id], Number(control.step) || 1);

      input.addEventListener("input", () => {
        const next = Number(input.value);
        values[control.id] = Number.isFinite(next) ? next : values[control.id];
        const view = outputs[control.id];
        if (view) view.output.textContent = formatControl(values[control.id], view.step);
        safeDraw();
      });

      wrapper.append(head, input);
      controlsHost.append(wrapper);
    });

    let circular = null;
    const reduced = prefersReducedMotion();
    if (definition.circular) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "btn btn-small";
      toggle.setAttribute("data-sim-toggle", "");
      const setToggleLabel = () => {
        if (!circular) return;
        const label = circular.animating
          ? block.dataset.simPauseLabel || "Pause"
          : block.dataset.simPlayLabel || "Play";
        toggle.textContent = label;
        toggle.setAttribute("aria-label", label);
        toggle.setAttribute("aria-pressed", String(circular.animating));
      };
      toggle.addEventListener("click", () => {
        if (!circular) return;
        circular.animating = !circular.animating;
        circular.userStarted = true;
        if (circular.animating) circular.start();
        else circular.stop();
        setToggleLabel();
        safeDraw();
      });
      controlsHost.append(toggle);
      circular = {
        angle: 0,
        animating: !reduced,
        userStarted: false,
        raf: 0,
        last: 0,
        visible: true,
        stop() {
          if (this.raf) window.cancelAnimationFrame(this.raf);
          this.raf = 0;
        },
        start() {
          if (this.raf || !this.animating || !this.visible || document.hidden) return;
          this.last = 0;
          const loop = (time) => {
            if (!this.animating || !this.visible || document.hidden) {
              this.raf = 0;
              return;
            }
            if (!this.last) this.last = time;
            const dt = Math.min(0.05, (time - this.last) / 1000);
            this.last = time;
            const period = Math.max(0.1, Number(values.period) || 10);
            this.angle = (this.angle + (2 * Math.PI * dt) / period) % (2 * Math.PI);
            helpers.angle = this.angle;
            safeDraw();
            this.raf = window.requestAnimationFrame(loop);
          };
          this.raf = window.requestAnimationFrame(loop);
        },
      };
      setToggleLabel();
      if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            circular.visible = entry.isIntersecting;
            if (circular.visible) circular.start();
            else circular.stop();
          },
          { threshold: 0.05 }
        );
        observer.observe(block);
      }
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) circular.stop();
        else circular.start();
      });
      const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (motionQuery && motionQuery.addEventListener) {
        motionQuery.addEventListener("change", (event) => {
          if (!circular.userStarted) {
            circular.animating = !event.matches;
            if (circular.animating) circular.start();
            else circular.stop();
            setToggleLabel();
            safeDraw();
          }
        });
      }
    }

    if (block.dataset.simMount === undefined) {
      block.dataset.simMount = "1";
      if ("ResizeObserver" in window) {
        const observer = new ResizeObserver(() => safeDraw());
        observer.observe(canvas);
      } else {
        window.addEventListener("resize", safeDraw);
      }
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => safeDraw()).catch(() => {});
    }
    safeDraw();
    if (circular) circular.start();
  }

  function setupSimulations() {
    const root = document.querySelector("[data-lesson-root]");
    if (!root) return;
    const chapterId = root.dataset.chapterId || "";
    document.querySelectorAll(".block-sim").forEach((block) => {
      setupSimulation(block, chapterId);
    });
  }

  onReady(() => {
    setupAudio();
    setupReadingChrome();
    setupSimulations();
  });
})();
