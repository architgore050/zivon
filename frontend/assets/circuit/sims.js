/* Circuit — dark oscilloscope-style simulation benches. */

import { h, icon, readStore } from './core.js';

const P = {
  bg: '#07110f',
  panel: '#0b1a16',
  grid: '#153029',
  gridMajor: '#1d3d35',
  axis: '#6f9084',
  ink: '#e8f4ee',
  muted: '#93aa9f',
  lime: '#c7f465',
  cyan: '#63d8ee',
  amber: '#ffb65c',
  red: '#ff7b6d',
  limeFill: 'rgba(199,244,101,0.17)',
  cyanFill: 'rgba(99,216,238,0.14)',
  amberFill: 'rgba(255,182,92,0.15)',
};

const COPY = {
  live: { en: 'Live bench', hi: 'लाइव बेंच', 'hi-Latn': 'Live bench' },
  readout: { en: 'Telemetry', hi: 'टेलीमेट्री', 'hi-Latn': 'Telemetry' },
  tryHeading: { en: 'Operate', hi: 'चलाइए', 'hi-Latn': 'Operate karein' },
  goalHeading: { en: 'Watch for', hi: 'ध्यान दें', 'hi-Latn': 'Watch for' },
  startHeading: { en: 'Initial state', hi: 'प्रारंभिक अवस्था', 'hi-Latn': 'Initial state' },
  play: { en: 'Run', hi: 'चलाएँ', 'hi-Latn': 'Run' },
  pause: { en: 'Pause', hi: 'रोकें', 'hi-Latn': 'Pause' },
  reset: { en: 'Reset', hi: 'रीसेट', 'hi-Latn': 'Reset' },
  reduced: { en: 'Motion is off (reduced-motion preference). Sliders still redraw the bench.', hi: 'गति बंद है (कम-गति वरीयता)। स्लाइडर से बेंच फिर भी बदलता है।', 'hi-Latn': 'Motion off hai (reduced-motion preference). Sliders se bench phir bhi badalta hai.' },
};

function sc(lang, key) {
  return COPY[key]?.[lang] ?? COPY[key]?.en ?? key;
}

function num(value, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toFixed(digits).replace(/\.?0+$/, '') || '0';
}

function font(ctx, size, weight = 500, family = 'IBM Plex Mono, ui-monospace, monospace') {
  ctx.font = `${weight} ${size}px ${family}`;
}

function background(ctx, w, h) {
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, w, h);
  const step = 22;
  ctx.lineWidth = 1;
  for (let x = 0, i = 0; x <= w; x += step, i += 1) {
    ctx.strokeStyle = i % 4 === 0 ? P.gridMajor : P.grid;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0, i = 0; y <= h; y += step, i += 1) {
    ctx.strokeStyle = i % 4 === 0 ? P.gridMajor : P.grid;
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
}

function cornerFrame(ctx, w, h) {
  ctx.strokeStyle = P.axis;
  ctx.lineWidth = 1.5;
  const t = 12;
  for (const [x, y, dx, dy] of [[9, 9, 1, 1], [w - 9, 9, -1, 1], [9, h - 9, 1, -1], [w - 9, h - 9, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * t, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * t);
    ctx.stroke();
  }
}

function axes(ctx, box, xLabel, yLabel) {
  const { x, y, w, h } = box;
  ctx.strokeStyle = P.axis;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();
  ctx.fillStyle = P.muted;
  font(ctx, 11, 500);
  ctx.textAlign = 'center';
  ctx.fillText(xLabel, x + w / 2, y + h + 31);
  ctx.textAlign = 'left';
  ctx.fillText(yLabel, x, y - 8);
}

function plotFrame(ctx, box, opts) {
  axes(ctx, box, opts.xLabel, opts.yLabel);
  const mapX = (value) => box.x + (value / opts.xMax) * box.w;
  const mapY = (value) => box.y + box.h - ((value - opts.yMin) / (opts.yMax - opts.yMin)) * box.h;
  if (opts.zeroY != null) {
    ctx.strokeStyle = P.axis;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(box.x, mapY(opts.zeroY));
    ctx.lineTo(box.x + box.w, mapY(opts.zeroY));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const tick of opts.xTicks || []) {
    ctx.fillStyle = P.muted;
    font(ctx, 10, 500);
    ctx.textAlign = 'center';
    ctx.fillText(String(tick), mapX(tick), box.y + box.h + 16);
  }
  for (const tick of opts.yTicks || []) {
    const py = mapY(tick);
    ctx.strokeStyle = P.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(box.x, py);
    ctx.lineTo(box.x + box.w, py);
    ctx.stroke();
    ctx.fillStyle = P.muted;
    font(ctx, 10, 500);
    ctx.textAlign = 'right';
    ctx.fillText(String(tick), box.x - 6, py + 4);
  }
  return { mapX, mapY };
}

function line(ctx, points, color, width = 2.5, dash = []) {
  if (!points.length) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function point(ctx, x, y, r, fill, stroke = P.bg) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function arrow(ctx, x1, y1, x2, y2, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = 7;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
  ctx.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
  ctx.closePath();
  ctx.fill();
}

function tag(ctx, text, x, y, align = 'left', color = P.ink, size = 13) {
  ctx.fillStyle = color;
  font(ctx, size, 600, 'Space Grotesk, IBM Plex Sans, sans-serif');
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

const LABS = {
  'how-forces-affect-motion:b-16': {
    draw(ctx, w, h, v) {
      const speed = v.speed;
      const gap = 38;
      const usable = w - 68 - gap;
      const left = { x: 46, y: 34, w: usable / 2, h: h - 90 };
      const right = { x: 46 + usable / 2 + gap, y: 34, w: usable / 2, h: h - 90 };
      const gx = plotFrame(ctx, left, { xLabel: 't (s)', yLabel: 'x (m)', xMax: 5, yMin: 0, yMax: 25, xTicks: [0, 5], yTicks: [0, 10, 20] });
      line(ctx, [[gx.mapX(0), gx.mapY(0)], [gx.mapX(5), gx.mapY(speed * 5)]], P.lime, 3);
      point(ctx, gx.mapX(5), gx.mapY(speed * 5), 5, P.lime);
      tag(ctx, 'x–t', left.x + left.w / 2, 18, 'center', P.muted, 11);
      const gv = plotFrame(ctx, right, { xLabel: 't (s)', yLabel: 'v (m/s)', xMax: 5, yMin: 0, yMax: 6, xTicks: [0, 5], yTicks: [0, 2, 4] });
      line(ctx, [[gv.mapX(0), gv.mapY(speed)], [gv.mapX(5), gv.mapY(speed)]], P.cyan, 3);
      point(ctx, gv.mapX(5), gv.mapY(speed), 5, P.cyan);
      tag(ctx, 'v–t', right.x + right.w / 2, 18, 'center', P.muted, 11);
      tag(ctx, speed === 0 ? 'Fnet = 0 → rest' : 'Fnet = 0 → v constant', w / 2, h - 14, 'center', P.lime, 12);
    },
    readout(v) { return `Fnet = 0 N · v = ${num(v.speed)} m/s · x(5 s) = ${num(v.speed * 5)} m`; },
  },
  'describing-motion-around-us:b-19': {
    draw(ctx, w, h, v) {
      const speed = v.velocity;
      const box = { x: 48, y: 30, w: w - 82, h: h - 112 };
      const g = plotFrame(ctx, box, { xLabel: 't (s)', yLabel: 'x (m)', xMax: 6, yMin: 0, yMax: 180, xTicks: [0, 2, 4, 6], yTicks: [0, 60, 120, 180] });
      line(ctx, [[g.mapX(0), g.mapY(0)], [g.mapX(6), g.mapY(speed * 6)]], P.cyan, 3);
      point(ctx, g.mapX(6), g.mapY(speed * 6), 5, P.lime);
      const laneY = h - 30;
      const laneX = 48;
      const laneW = w - 82;
      ctx.strokeStyle = P.axis;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(laneX, laneY);
      ctx.lineTo(laneX + laneW, laneY);
      ctx.stroke();
      const xAt6 = Math.min(1, (speed * 6) / 180);
      point(ctx, laneX + laneW * xAt6, laneY, 6, P.amber);
      tag(ctx, '0 m', laneX, laneY + 18, 'left', P.muted, 10);
      tag(ctx, `x(6 s) = ${num(speed * 6)} m`, laneX + laneW, laneY + 18, 'right', P.muted, 10);
    },
    readout(v) { return `v = ${num(v.velocity)} m/s · x = v·t · x(6 s) = ${num(v.velocity * 6)} m`; },
  },
  'describing-motion-around-us:b-25': {
    draw(ctx, w, h, v) {
      const v0 = v.initial_velocity;
      const a = v.acceleration;
      const T = 30;
      const vMax = Math.max(20, v0 + Math.max(0, a) * T);
      const vMin = Math.min(0, v0 + Math.min(0, a) * T);
      const box = { x: 52, y: 30, w: w - 84, h: h - 96 };
      const g = plotFrame(ctx, box, {
        xLabel: 't (s)', yLabel: 'v (m/s)', xMax: T, yMin: Math.min(-5, vMin),
        yMax: Math.ceil(vMax / 5) * 5, xTicks: [0, 10, 20, 30],
        yTicks: [0, Math.round(vMax / 2 / 5) * 5, Math.round(vMax / 5) * 5],
      });
      const pts = [];
      for (let i = 0; i <= 60; i += 1) {
        const t = (i / 60) * T;
        pts.push([g.mapX(t), g.mapY(v0 + a * t)]);
      }
      ctx.beginPath();
      ctx.moveTo(g.mapX(0), g.mapY(0));
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(g.mapX(T), g.mapY(0));
      ctx.closePath();
      ctx.fillStyle = a >= 0 ? P.cyanFill : P.amberFill;
      ctx.fill();
      line(ctx, pts, P.cyan, 3);
      point(ctx, g.mapX(T), g.mapY(v0 + a * T), 5, P.lime);
    },
    readout(v) {
      const T = 30;
      const vEnd = v.initial_velocity + v.acceleration * T;
      const s = v.initial_velocity * T + 0.5 * v.acceleration * T * T;
      return `v0 = ${num(v.initial_velocity)} m/s · a = ${num(v.acceleration)} m/s² · v(30 s) = ${num(vEnd)} m/s · s = ${num(s)} m`;
    },
  },
  'describing-motion-around-us:b-33': {
    animatable: true,
    draw(ctx, w, h, v, time) {
      background(ctx, w, h);
      const period = v.period;
      const cx = w * 0.42;
      const cy = h * 0.52;
      const R = Math.min(w * 0.22, h * 0.32);
      ctx.strokeStyle = P.gridMajor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      const theta = (2 * Math.PI * time) / period - Math.PI / 2;
      const px = cx + R * Math.cos(theta);
      const py = cy + R * Math.sin(theta);
      line(ctx, [[cx, cy], [px, py]], P.axis, 1, [3, 4]);
      point(ctx, cx, cy, 3, P.axis, null);
      point(ctx, px, py, 7, P.lime);
      const speed = (2 * Math.PI * v.radius) / period;
      arrow(ctx, px, py, px + 48 * Math.cos(theta + Math.PI / 2), py + 48 * Math.sin(theta + Math.PI / 2), P.cyan, 2.5);
      tag(ctx, 'v tangent', Math.min(w - 92, px + 10), Math.max(18, py - 12), 'left', P.muted, 10);
      tag(ctx, `v = ${num(speed)} m/s`, w - 18, 28, 'right', P.lime, 16);
      tag(ctx, `r = ${num(v.radius)} m  T = ${num(period)} s`, w - 18, 47, 'right', P.muted, 11);
      cornerFrame(ctx, w, h);
    },
    readout(v) {
      const speed = (2 * Math.PI * v.radius) / v.period;
      return `r = ${num(v.radius)} m · T = ${num(v.period)} s · v = 2πr/T = ${num(speed)} m/s`;
    },
  },
  'units-and-measurement:b-23': {
    animatable: true,
    draw(ctx, w, h, v, time) {
      background(ctx, w, h);
      const length = v.length;
      const period = 2 * Math.PI * Math.sqrt(length / 9.8);
      const px = w * 0.3;
      const py = 24;
      const lengthPx = Math.min(h - 82, 168);
      const angle = 0.32 * Math.cos((2 * Math.PI * time) / period);
      const bx = px + Math.sin(angle) * lengthPx;
      const by = py + Math.cos(angle) * lengthPx;
      ctx.strokeStyle = P.axis;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 34, py - 8);
      ctx.lineTo(px + 34, py - 8);
      ctx.stroke();
      line(ctx, [[px, py], [bx, by]], P.axis, 2);
      line(ctx, [[px, py], [px, py + lengthPx]], P.gridMajor, 1, [3, 5]);
      point(ctx, bx, by, 12, P.lime);
      tag(ctx, `l = ${num(length)} m`, px + 14, py + lengthPx * 0.58, 'left', P.muted, 11);
      const gx = w * 0.58;
      const gy = 48;
      const gw = w - gx - 22;
      const gh = h - 98;
      ctx.strokeStyle = P.axis;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      tag(ctx, 'l (m)', gx + gw, gy + gh + 18, 'right', P.muted, 10);
      const Tmax = 3;
      const pts = [];
      for (let i = 0; i <= 30; i += 1) {
        const l = 0.1 + (i / 30) * 1.9;
        const T = 2 * Math.PI * Math.sqrt(l / 9.8);
        pts.push([gx + (l / 2) * gw, gy + gh - (T / Tmax) * gh]);
      }
      line(ctx, pts, P.cyan, 2.5);
      point(ctx, gx + (length / 2) * gw, gy + gh - (period / Tmax) * gh, 5, P.lime);
      tag(ctx, `T = ${num(period)} s`, w - 20, 27, 'right', P.lime, 16);
      cornerFrame(ctx, w, h);
    },
    readout(v) {
      const period = 2 * Math.PI * Math.sqrt(v.length / 9.8);
      return `l = ${num(v.length)} m · T = 2π√(l/g) = ${num(period)} s · f = ${num(1 / period)} Hz`;
    },
  },
  'motion-in-a-straight-line:b-05': {
    draw(ctx, w, h, v) {
      const t = v.t;
      const xFn = (tt) => 0.08 * Math.pow(tt, 3);
      const vFn = (tt) => 0.24 * tt * tt;
      const box = { x: 52, y: 30, w: w - 84, h: h - 88 };
      const g = plotFrame(ctx, box, { xLabel: 't (s)', yLabel: 'x (m)', xMax: 6, yMin: 0, yMax: 18, xTicks: [0, 2, 4, 6], yTicks: [0, 6, 12, 18] });
      const pts = [];
      for (let i = 0; i <= 64; i += 1) {
        const tt = (i / 64) * 6;
        pts.push([g.mapX(tt), g.mapY(xFn(tt))]);
      }
      line(ctx, pts, P.cyan, 3);
      const slope = vFn(t);
      const t1 = Math.max(0, t - 0.85);
      const t2 = Math.min(6, t + 0.85);
      line(ctx, [[g.mapX(t1), g.mapY(xFn(t) + slope * (t1 - t))], [g.mapX(t2), g.mapY(xFn(t) + slope * (t2 - t))]], P.amber, 2);
      point(ctx, g.mapX(t), g.mapY(xFn(t)), 5, P.lime);
      tag(ctx, `slope = ${num(slope)} m/s`, w - 20, 26, 'right', P.lime, 15);
    },
    readout(v) {
      const x = 0.08 * Math.pow(v.t, 3);
      const slope = 0.24 * v.t * v.t;
      return `t = ${num(v.t)} s · x = 0.08t³ = ${num(x)} m · dx/dt = 0.24t² = ${num(slope)} m/s`;
    },
  },
  'motion-in-a-straight-line:b-09': {
    draw(ctx, w, h, v) {
      const T = 5;
      const vEnd = v.v0 + v.a * T;
      const yMin = Math.min(-14, Math.floor((v.v0 + Math.min(0, v.a) * T - 2) / 5) * 5);
      const yMax = Math.max(14, Math.ceil((v.v0 + Math.max(0, v.a) * T + 2) / 5) * 10);
      const box = { x: 52, y: 30, w: w - 84, h: h - 88 };
      const g = plotFrame(ctx, box, { xLabel: 't (s)', yLabel: 'v (m/s)', xMax: T, yMin, yMax, xTicks: [0, 1, 2, 3, 4, 5], yTicks: [0, Math.round(yMax / 2), yMax] });
      ctx.beginPath();
      ctx.moveTo(g.mapX(0), g.mapY(0));
      ctx.lineTo(g.mapX(0), g.mapY(v.v0));
      ctx.lineTo(g.mapX(T), g.mapY(vEnd));
      ctx.lineTo(g.mapX(T), g.mapY(0));
      ctx.closePath();
      ctx.fillStyle = P.limeFill;
      ctx.fill();
      line(ctx, [[g.mapX(0), g.mapY(v.v0)], [g.mapX(T), g.mapY(vEnd)]], P.lime, 3);
      point(ctx, g.mapX(T), g.mapY(vEnd), 5, P.cyan);
      tag(ctx, `area (0–5 s) = ${num(v.v0 * T + 0.5 * v.a * T * T)} m`, w - 16, 24, 'right', P.lime, 13);
    },
    readout(v) {
      const T = 5;
      const vEnd = v.v0 + v.a * T;
      const area = v.v0 * T + 0.5 * v.a * T * T;
      return `v0 = ${num(v.v0)} m/s · a = slope = ${num(v.a)} m/s² · v(5 s) = ${num(vEnd)} m/s · area = s = ${num(area)} m`;
    },
  },
  'motion-in-a-plane:b-24': {
    animatable: true,
    draw(ctx, w, h, v, time) {
      background(ctx, w, h);
      const g = 10;
      const theta = (v.theta * Math.PI) / 180;
      const vx = v.v0 * Math.cos(theta);
      const vy = v.v0 * Math.sin(theta);
      const flight = (2 * vy) / g;
      const range = vx * flight;
      const height = (vy * vy) / (2 * g);
      const box = { x: 52, y: 30, w: w - 84, h: h - 86 };
      const xMax = Math.max(10, Math.ceil(range * 1.15 / 10) * 10);
      const yMax = Math.max(5, Math.ceil(height * 1.2 / 5) * 5);
      const gr = plotFrame(ctx, box, { xLabel: 'x (m)', yLabel: 'y (m)', xMax, yMax, yMin: 0, xTicks: [0, Math.round(xMax / 2), xMax], yTicks: [0, Math.round(yMax / 2), yMax] });
      const pts = [];
      for (let i = 0; i <= 80; i += 1) {
        const t = (i / 80) * Math.max(flight, 0.001);
        pts.push([gr.mapX(vx * t), gr.mapY(vy * t - 0.5 * g * t * t)]);
      }
      line(ctx, pts, P.lime, 2.5);
      const t = flight > 0 ? Math.min(flight, time % (flight + 1.5)) : 0;
      point(ctx, gr.mapX(vx * t), gr.mapY(Math.max(0, vy * t - 0.5 * g * t * t)), 6, P.amber);
      tag(ctx, `R = ${num(range, 1)} m   H = ${num(height, 1)} m   T = ${num(flight, 2)} s`, w - 16, 24, 'right', P.lime, 13);
      cornerFrame(ctx, w, h);
    },
    readout(v) {
      const g = 10;
      const theta = (v.theta * Math.PI) / 180;
      const flight = (2 * v.v0 * Math.sin(theta)) / g;
      const range = v.v0 * Math.cos(theta) * flight;
      const height = Math.pow(v.v0 * Math.sin(theta), 2) / (2 * g);
      return `v0 = ${num(v.v0)} m/s · θ = ${num(v.theta)}° · R = ${num(range, 1)} m · H = ${num(height, 1)} m · T = ${num(flight, 2)} s`;
    },
  },
  'laws-of-motion:b-36': {
    draw(ctx, w, h, v) {
      const g = 10;
      const box = { x: 52, y: 30, w: w - 84, h: h - 88 };
      const gr = plotFrame(ctx, box, { xLabel: 'R (m)', yLabel: 'vmax (m/s)', xMax: 120, yMax: 30, yMin: 0, xTicks: [0, 30, 60, 90, 120], yTicks: [0, 10, 20, 30] });
      const pts = [];
      for (let i = 0; i <= 60; i += 1) {
        const R = (i / 60) * 120;
        pts.push([gr.mapX(R), gr.mapY(Math.sqrt(v.mus * R * g))]);
      }
      line(ctx, pts, P.cyan, 3);
      const vmax = Math.sqrt(v.mus * v.radius * g);
      point(ctx, gr.mapX(v.radius), gr.mapY(vmax), 6, P.lime);
      tag(ctx, `vmax = ${num(vmax, 1)} m/s`, w - 18, 26, 'right', P.lime, 15);
    },
    readout(v) { return `μs = ${num(v.mus)} · R = ${num(v.radius)} m · vmax = √(μs·R·g) = ${num(Math.sqrt(v.mus * v.radius * 10), 2)} m/s`; },
  },
  'electricity:b-12': {
    draw(ctx, w, h, v) {
      const V = 1.5 * v.cells;
      const I = V / v.resistance;
      const box = { x: 52, y: 30, w: w - 84, h: h - 88 };
      const gr = plotFrame(ctx, box, { xLabel: 'I (A)', yLabel: 'V (V)', xMax: 6, yMax: 6, yMin: 0, xTicks: [0, 2, 4, 6], yTicks: [0, 2, 4, 6] });
      line(ctx, [[gr.mapX(0), gr.mapY(0)], [gr.mapX(6), gr.mapY(Math.min(6, v.resistance * 6))]], P.cyan, 3);
      for (let n = 1; n <= 4; n += 1) {
        const pv = 1.5 * n;
        const pi = pv / v.resistance;
        point(ctx, gr.mapX(pi), gr.mapY(pv), n === v.cells ? 7 : 4, n === v.cells ? P.lime : P.muted);
      }
      tag(ctx, `V = ${num(V)} V   I = ${num(I)} A   V/I = ${num(v.resistance)} Ω`, w - 16, 24, 'right', P.lime, 13);
    },
    readout(v) {
      const V = 1.5 * v.cells;
      const I = V / v.resistance;
      return `cells = ${num(v.cells)} → V = ${num(V)} V · R = ${num(v.resistance)} Ω · I = V/R = ${num(I, 3)} A · V/I = ${num(V / I)} Ω`;
    },
  },
};

const FALLBACK = {
  draw(ctx, w, h, v) {
    background(ctx, w, h);
    tag(ctx, 'SLIDER BENCH', w / 2, h / 2 - 8, 'center', P.ink, 16);
    tag(ctx, Object.entries(v).map(([k, val]) => `${k}=${num(val)}`).join('  '), w / 2, h / 2 + 18, 'center', P.muted, 11);
  },
  readout(v) { return Object.entries(v).map(([k, val]) => `${k} = ${num(val)}`).join(' · '); },
};

export function knownBenchCount() {
  return Object.keys(LABS).length;
}

export function createSimulation(spec, { courseId, topicSlug, blockId, lang }) {
  const key = `${topicSlug}:${blockId}`;
  const lab = LABS[key] || FALLBACK;
  const controls = Array.isArray(spec.controls) ? spec.controls : [];
  const initial = {};
  for (const control of controls) {
    initial[control.id] = Number.isFinite(Number(control.initial)) ? Number(control.initial) : Number(control.min);
  }
  const values = { ...initial };
  const uid = `bench-${courseId}-${topicSlug}-${blockId}`.replace(/[^a-zA-Z0-9_-]/g, '-');
  const reduced = readStore().ui.reduceMotion === 'reduce'
    || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const canvas = h('canvas', {
    class: 'bench-canvas', role: 'img', 'aria-label': `${spec.title || 'Simulation'} — adjust the sliders to redraw the bench.`,
  });
  const readout = h('p', { class: 'bench-readout', 'aria-live': 'polite' });
  const controlGrid = h('div', { class: 'bench-controls' });
  const controlRefs = [];

  const drawNow = (time = 0) => {
    const ctx = canvas.getContext('2d');
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!ctx || !width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(width * dpr);
    const th = Math.round(height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!['describing-motion-around-us:b-33', 'units-and-measurement:b-23', 'motion-in-a-plane:b-24'].includes(key)) background(ctx, width, height);
    ctx.save();
    lab.draw(ctx, width, height, values, time);
    ctx.restore();
    if (!['describing-motion-around-us:b-33', 'units-and-measurement:b-23', 'motion-in-a-plane:b-24'].includes(key)) cornerFrame(ctx, width, height);
  };

  const updateReadout = () => {
    const line = lab.readout(values);
    readout.textContent = `${sc(lang, 'readout')}:// ${line}`;
    canvas.setAttribute('aria-label', `${spec.title || 'Simulation'}. ${spec.description || ''} ${line}`);
  };
  const redraw = (time = 0) => { drawNow(time); updateReadout(); };

  let playButton = null;
  let rafId = 0;
  let startedAt = 0;
  let elapsed = 0;
  let playing = false;
  let destroyed = false;

  const setLabel = (button, isPlaying) => {
    button.innerHTML = `${icon(isPlaying ? 'pause' : 'play', 15)}<span>${sc(lang, isPlaying ? 'pause' : 'play')}</span>`;
    button.setAttribute('aria-pressed', String(isPlaying));
  };
  const tick = (now) => {
    if (!playing || destroyed) return;
    elapsed = (now - startedAt) / 1000;
    drawNow(elapsed);
    rafId = requestAnimationFrame(tick);
  };
  const setPlaying = (next) => {
    playing = next;
    if (playButton) setLabel(playButton, playing);
    if (playing) {
      startedAt = performance.now() - elapsed * 1000;
      rafId = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(rafId);
    }
  };

  for (const control of controls) {
    const id = `${uid}-${control.id}`;
    const output = h('output', { for: id, class: 'bench-value', text: num(values[control.id]) });
    const input = h('input', {
      id, type: 'range', min: control.min, max: control.max, step: control.step, value: values[control.id],
      'aria-describedby': `${uid}-readout`,
    });
    input.addEventListener('input', () => {
      values[control.id] = Number(input.value);
      output.textContent = num(values[control.id]);
      elapsed = 0;
      if (playing) startedAt = performance.now();
      redraw(0);
    });
    controlGrid.append(h('div', { class: 'bench-control' },
      h('div', { class: 'bench-control-head' }, h('label', { for: id, text: control.label }), output), input,
    ));
    controlRefs.push({ control, input, output });
  }
  readout.id = `${uid}-readout`;

  const actions = h('div', { class: 'bench-actions' });
  if (lab.animatable) {
    if (reduced) {
      actions.append(h('span', { class: 'bench-reduced', text: sc(lang, 'reduced') }));
    } else {
      playButton = h('button', { type: 'button', class: 'bench-btn' });
      setLabel(playButton, false);
      playButton.addEventListener('click', () => setPlaying(!playing));
      actions.append(playButton);
    }
  }
  const resetBtn = h('button', { type: 'button', class: 'bench-btn' }, h('span', { class: 'icon-wrap', html: icon('arrowLeft', 15) }), h('span', { text: sc(lang, 'reset') }));
  resetBtn.addEventListener('click', () => {
    Object.assign(values, initial);
    for (const { control, input, output } of controlRefs) {
      input.value = values[control.id];
      output.textContent = num(values[control.id]);
    }
    elapsed = 0;
    if (playing) startedAt = performance.now();
    redraw(0);
  });
  actions.append(resetBtn);

  const element = h('div', { class: 'bench-widget', dataset: { bench: key } },
    h('div', { class: 'bench-bar' },
      h('span', { class: 'bench-live' }, h('span', { class: 'bench-led', 'aria-hidden': 'true' }), h('span', { text: sc(lang, 'live') }), h('code', { text: `// ${blockId}` })),
      actions,
    ),
    h('div', { class: 'bench-screen' }, canvas, readout),
    controls.length ? controlGrid : null,
    h('div', { class: 'bench-notes' },
      h('div', {}, h('h4', { text: sc(lang, 'tryHeading') }), h('p', { text: spec.description || '' })),
      h('div', {}, h('h4', { text: sc(lang, 'goalHeading') }), h('p', { text: spec.learning_goal || '' })),
      h('div', {}, h('h4', { text: sc(lang, 'startHeading') }), h('p', { text: spec.default_behaviour || '' })),
    ),
  );

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => redraw(playing ? elapsed : 0)) : null;
  ro?.observe(canvas);
  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
      const visible = entries[0]?.isIntersecting ?? true;
      if (!visible && playing) setPlaying(false);
    }, { threshold: 0.05 })
    : null;
  io?.observe(canvas);
  const onHidden = () => { if (document.hidden && playing) setPlaying(false); };
  document.addEventListener('visibilitychange', onHidden);
  requestAnimationFrame(() => redraw(0));

  return {
    element,
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onHidden);
    },
  };
}
