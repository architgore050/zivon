/* Margin — slider-driven physics simulations, drawn locally on canvas. */

import { h, icon, t } from './core.js';

const COLORS = {
  paper: '#fbf7ee',
  grid: '#e7dfcf',
  axis: '#46534e',
  ink: '#1d2c28',
  muted: '#5f6b65',
  teal: '#145a51',
  tealSoft: 'rgba(20,90,81,0.16)',
  accent: '#b4491e',
  accentSoft: 'rgba(180,73,30,0.16)',
  gold: '#c58a22',
  blue: '#2f5f9e',
  white: '#fffdf8',
};

const SIM_COPY = {
  readout: { en: 'Live readout', hi: 'लाइव रीडिंग', 'hi-Latn': 'Live reading' },
  tryHeading: { en: 'What you can try', hi: 'आप क्या कर सकते हैं', 'hi-Latn': 'Aap kya try kar sakte hain' },
  goalHeading: { en: 'What to notice', hi: 'किस पर ध्यान दें', 'hi-Latn': 'Kis par dhyan dein' },
  startHeading: { en: 'At the starting values', hi: 'शुरुआती मानों पर', 'hi-Latn': 'Shuruaati values par' },
  play: { en: 'Play motion', hi: 'गति चलाएँ', 'hi-Latn': 'Motion chalayein' },
  pause: { en: 'Pause motion', hi: 'गति रोकें', 'hi-Latn': 'Motion rokein' },
  reset: { en: 'Reset values', hi: 'मान रीसेट करें', 'hi-Latn': 'Values reset karein' },
  speed: { en: 'speed', hi: 'चाल', 'hi-Latn': 'speed' },
  slope: { en: 'slope', hi: 'ढाल', 'hi-Latn': 'slope' },
  area: { en: 'area', hi: 'क्षेत्रफल', 'hi-Latn': 'area' },
  displacement: { en: 'displacement', hi: 'विस्थापन', 'hi-Latn': 'displacement' },
  height: { en: 'max height', hi: 'अधिकतम ऊँचाई', 'hi-Latn': 'max height' },
  range: { en: 'range', hi: 'परास', 'hi-Latn': 'range' },
  flight: { en: 'time of flight', hi: 'उड़ान समय', 'hi-Latn': 'flight time' },
  period: { en: 'period', hi: 'आवर्तकाल', 'hi-Latn': 'period' },
  frequency: { en: 'frequency', hi: 'आवृत्ति', 'hi-Latn': 'frequency' },
};

function sc(lang, key) {
  const item = SIM_COPY[key];
  return item ? (item[lang] ?? item.en) : key;
}

const num = (value, digits = 2) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toFixed(digits).replace(/\.?0+$/, '') || '0';
};

function rangeValue(value) {
  return Number(value);
}

function ctxFont(ctx, size, weight = 600, family = 'Manrope, system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${family}`;
}

function drawPaper(ctx, w, h) {
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const step = 24;
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
}

function axes(ctx, box, xLabel, yLabel) {
  const { x, y, w, h } = box;
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();
  ctx.fillStyle = COLORS.muted;
  ctxFont(ctx, 12, 600);
  ctx.textAlign = 'right';
  ctx.fillText(xLabel, x + w, y + h + 20);
  ctx.textAlign = 'left';
  ctx.fillText(yLabel, x, y - 8);
}

function arrow(ctx, x1, y1, x2, y2, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 7;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45));
  ctx.lineTo(x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45));
  ctx.closePath();
  ctx.fill();
}

function dot(ctx, x, y, r, fill, stroke = COLORS.white) {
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

function drawGraph(ctx, box, specs) {
  axes(ctx, box, specs.xLabel, specs.yLabel);
  const mapX = (value) => box.x + (value / specs.xMax) * box.w;
  const mapY = (value) => box.y + box.h - ((value - specs.yMin) / (specs.yMax - specs.yMin)) * box.h;
  if (specs.zeroY != null) {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(box.x, mapY(specs.zeroY));
    ctx.lineTo(box.x + box.w, mapY(specs.zeroY));
    ctx.stroke();
  }
  for (const tick of specs.xTicks || []) {
    const px = mapX(tick);
    ctx.fillStyle = COLORS.muted;
    ctxFont(ctx, 11, 600);
    ctx.textAlign = 'center';
    ctx.fillText(String(tick), px, box.y + box.h + 16);
  }
  for (const tick of specs.yTicks || []) {
    const py = mapY(tick);
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(box.x, py);
    ctx.lineTo(box.x + box.w, py);
    ctx.stroke();
    ctx.fillStyle = COLORS.muted;
    ctxFont(ctx, 11, 600);
    ctx.textAlign = 'right';
    ctx.fillText(String(tick), box.x - 6, py + 4);
  }
  return { mapX, mapY };
}

function line(ctx, points, color, width = 2.5) {
  if (!points.length) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}

/* ---------- renderer definitions ---------- */

const SIM_DEFS = {
  'how-forces-affect-motion:b-16': {
    draw(ctx, w, h, v) {
      const speed = v.speed;
      const left = { x: 50, y: 32, w: w / 2 - 70, h: h - 78 };
      const right = { x: w / 2 + 46, y: 32, w: w / 2 - 74, h: h - 78 };
      const x = drawGraph(ctx, left, { xLabel: 't (s)', yLabel: 'x (m)', xMax: 5, yMax: 25, yMin: 0, xTicks: [0, 5], yTicks: [0, 10, 20] });
      line(ctx, [[x.mapX(0), x.mapY(0)], [x.mapX(5), x.mapY(speed * 5)]], COLORS.teal, 3);
      dot(ctx, x.mapX(5), x.mapY(speed * 5), 5, COLORS.teal);
      ctx.fillStyle = COLORS.muted;
      ctxFont(ctx, 12, 700);
      ctx.textAlign = 'center';
      ctx.fillText('x–t', left.x + left.w / 2, 18);
      const p = drawGraph(ctx, right, { xLabel: 't (s)', yLabel: 'v (m/s)', xMax: 5, yMax: 6, yMin: 0, xTicks: [0, 5], yTicks: [0, 2, 4] });
      line(ctx, [[p.mapX(0), p.mapY(speed)], [p.mapX(5), p.mapY(speed)]], COLORS.accent, 3);
      dot(ctx, p.mapX(5), p.mapY(speed), 5, COLORS.accent);
      ctx.fillStyle = COLORS.muted;
      ctxFont(ctx, 12, 700);
      ctx.textAlign = 'center';
      ctx.fillText('v–t', right.x + right.w / 2, 18);
      if (speed === 0) {
        ctx.fillStyle = COLORS.ink;
        ctxFont(ctx, 12, 600);
        ctx.textAlign = 'center';
        ctx.fillText('net force = 0 → stays at rest', w / 2, h - 12);
      } else {
        ctx.fillStyle = COLORS.ink;
        ctxFont(ctx, 12, 600);
        ctx.textAlign = 'center';
        ctx.fillText('net force = 0 → velocity does not change', w / 2, h - 12);
      }
    },
    readout(v) {
      return `Fnet = 0 N · v = ${num(v.speed)} m/s · x(5 s) = ${num(v.speed * 5)} m`;
    },
  },

  'describing-motion-around-us:b-19': {
    draw(ctx, w, h, v) {
      const speed = v.velocity;
      const graph = { x: 54, y: 30, w: w - 92, h: h - 110 };
      const g = drawGraph(ctx, graph, { xLabel: 't (s)', yLabel: 'x (m)', xMax: 6, yMax: 180, yMin: 0, xTicks: [0, 2, 4, 6], yTicks: [0, 60, 120, 180] });
      line(ctx, [[g.mapX(0), g.mapY(0)], [g.mapX(6), g.mapY(speed * 6)]], COLORS.teal, 3);
      dot(ctx, g.mapX(6), g.mapY(speed * 6), 5, COLORS.accent);
      const laneY = h - 34;
      const laneX = 54;
      const laneW = w - 92;
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(laneX, laneY);
      ctx.lineTo(laneX + laneW, laneY);
      ctx.stroke();
      const xAt6 = Math.min(1, (speed * 6) / 180);
      dot(ctx, laneX + laneW * xAt6, laneY, 6, COLORS.accent);
      ctx.fillStyle = COLORS.muted;
      ctxFont(ctx, 11, 600);
      ctx.textAlign = 'left';
      ctx.fillText('0 m', laneX, laneY + 18);
      ctx.textAlign = 'right';
      ctx.fillText('at 6 s: ' + num(speed * 6) + ' m', laneX + laneW, laneY + 18);
    },
    readout(v) {
      return `v = ${num(v.velocity)} m/s · x = v·t · x(6 s) = ${num(v.velocity * 6)} m`;
    },
  },

  'describing-motion-around-us:b-25': {
    draw(ctx, w, h, v) {
      const v0 = v.initial_velocity;
      const a = v.acceleration;
      const T = 30;
      const vMax = Math.max(20, v0 + Math.max(0, a) * T);
      const vMin = Math.min(0, v0 + Math.min(0, a) * T);
      const graph = { x: 56, y: 30, w: w - 92, h: h - 96 };
      const g = drawGraph(ctx, graph, {
        xLabel: 't (s)', yLabel: 'v (m/s)', xMax: T, yMin: Math.min(-5, vMin),
        yMax: Math.ceil(vMax / 5) * 5, xTicks: [0, 10, 20, 30],
        yTicks: [0, Math.round(vMax / 2 / 5) * 5, Math.round(vMax / 5) * 5],
      });
      const pts = [];
      for (let i = 0; i <= 60; i += 1) {
        const time = (i / 60) * T;
        pts.push([g.mapX(time), g.mapY(v0 + a * time)]);
      }
      const zeroY = g.mapY(0);
      ctx.beginPath();
      ctx.moveTo(g.mapX(0), zeroY);
      for (const [px, py] of pts) ctx.lineTo(px, py);
      ctx.lineTo(g.mapX(T), zeroY);
      ctx.closePath();
      ctx.fillStyle = COLORS.tealSoft;
      ctx.fill();
      line(ctx, pts, COLORS.teal, 3);
      line(ctx, [[g.mapX(0), g.mapY(v0)], [g.mapX(T), g.mapY(v0 + a * T)]], COLORS.accent, 1.5);
      dot(ctx, g.mapX(T), g.mapY(v0 + a * T), 5, COLORS.accent);
    },
    readout(v) {
      const v0 = v.initial_velocity;
      const a = v.acceleration;
      const T = 30;
      const vEnd = v0 + a * T;
      const disp = v0 * T + 0.5 * a * T * T;
      return `v0 = ${num(v0)} m/s · a = ${num(a)} m/s² · v(30 s) = ${num(vEnd)} m/s · s = ${num(disp)} m`;
    },
  },

  'describing-motion-around-us:b-33': {
    animatable: true,
    draw(ctx, w, h, v, time) {
      const radius = v.radius;
      const period = v.period;
      const cx = w * 0.42;
      const cy = h * 0.52;
      const R = Math.min(w * 0.22, h * 0.32);
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      const theta = (2 * Math.PI * time) / period - Math.PI / 2;
      const px = cx + R * Math.cos(theta);
      const py = cy + R * Math.sin(theta);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.setLineDash([]);
      dot(ctx, cx, cy, 3, COLORS.axis, null);
      dot(ctx, px, py, 7, COLORS.accent);
      const speed = (2 * Math.PI * radius) / period;
      arrow(ctx, px, py, px + 46 * Math.cos(theta + Math.PI / 2), py + 46 * Math.sin(theta + Math.PI / 2), COLORS.teal, 2.5);
      ctx.fillStyle = COLORS.muted;
      ctxFont(ctx, 11, 600);
      ctx.textAlign = 'left';
      ctx.fillText('v tangent', Math.min(w - 86, px + 12), Math.min(h - 12, Math.max(18, py - 10)));
      ctx.fillStyle = COLORS.ink;
      ctxFont(ctx, 15, 700, 'Newsreader, Georgia, serif');
      ctx.textAlign = 'right';
      ctx.fillText(`v = ${num(speed)} m/s`, w - 18, 28);
      ctxFont(ctx, 11, 600, 'Manrope, system-ui, sans-serif');
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(`r = ${num(radius)} m   T = ${num(period)} s`, w - 18, 46);
    },
    readout(v) {
      const speed = (2 * Math.PI * v.radius) / v.period;
      return `r = ${num(v.radius)} m · T = ${num(v.period)} s · v = 2πr/T = ${num(speed)} m/s`;
    },
  },

  'units-and-measurement:b-23': {
    animatable: true,
    draw(ctx, w, h, v, time) {
      const L = v.length;
      const period = 2 * Math.PI * Math.sqrt(L / 9.8);
      const pivotX = w * 0.32;
      const pivotY = 26;
      const lengthPx = Math.min(h - 78, 170);
      const maxAngle = 0.32;
      const angle = maxAngle * Math.cos((2 * Math.PI * time) / period);
      const bx = pivotX + Math.sin(angle) * lengthPx;
      const by = pivotY + Math.cos(angle) * lengthPx;
      ctx.fillStyle = COLORS.axis;
      ctx.fillRect(pivotX - 34, pivotY - 9, 68, 5);
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bx, by);
      ctx.stroke();
      dot(ctx, bx, by, 12, COLORS.accent);
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX, pivotY + lengthPx);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctxFont(ctx, 12, 600);
      ctx.textAlign = 'left';
      ctx.fillText(`l = ${num(L)} m`, pivotX + 20, pivotY + lengthPx * 0.55);
      const gx = w * 0.61;
      const gy = 48;
      const gw = w - gx - 24;
      const gh = h - 98;
      ctx.strokeStyle = COLORS.axis;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctxFont(ctx, 11, 600);
      ctx.textAlign = 'right';
      ctx.fillText('l (m)', gx + gw, gy + gh + 18);
      ctx.fillText('T (s)', gx - 4, gy - 10);
      const Tmax = 3;
      const pts = [];
      for (let i = 0; i <= 30; i += 1) {
        const length = 0.1 + (i / 30) * 1.9;
        const T = 2 * Math.PI * Math.sqrt(length / 9.8);
        pts.push([gx + (length / 2) * gw, gy + gh - (T / Tmax) * gh]);
      }
      line(ctx, pts, COLORS.teal, 2.5);
      dot(ctx, gx + (L / 2) * gw, gy + gh - (period / Tmax) * gh, 5, COLORS.accent);
      ctx.fillStyle = COLORS.ink;
      ctxFont(ctx, 14, 700, 'Newsreader, Georgia, serif');
      ctx.textAlign = 'right';
      ctx.fillText(`T = ${num(period)} s`, w - 20, 26);
    },
    readout(v) {
      const period = 2 * Math.PI * Math.sqrt(v.length / 9.8);
      return `l = ${num(v.length)} m · T = 2π√(l/g) = ${num(period)} s · f = ${num(1 / period)} Hz`;
    },
  },

  'motion-in-a-straight-line:b-05': {
    draw(ctx, w, h, v) {
      const time = v.t;
      const xFn = (tt) => 0.08 * Math.pow(tt, 3);
      const vFn = (tt) => 0.24 * tt * tt;
      const graph = { x: 58, y: 28, w: w - 96, h: h - 88 };
      const g = drawGraph(ctx, graph, { xLabel: 't (s)', yLabel: 'x (m)', xMax: 6, yMax: 18, yMin: 0, xTicks: [0, 2, 4, 6], yTicks: [0, 6, 12, 18] });
      const pts = [];
      for (let i = 0; i <= 64; i += 1) {
        const tt = (i / 64) * 6;
        pts.push([g.mapX(tt), g.mapY(xFn(tt))]);
      }
      line(ctx, pts, COLORS.teal, 3);
      const x0 = xFn(time);
      const slope = vFn(time);
      const t1 = Math.max(0, time - 0.85);
      const t2 = Math.min(6, time + 0.85);
      line(ctx, [[g.mapX(t1), g.mapY(xFn(time) + slope * (t1 - time))], [g.mapX(t2), g.mapY(xFn(time) + slope * (t2 - time))]], COLORS.accent, 2);
      dot(ctx, g.mapX(time), g.mapY(x0), 5, COLORS.accent);
      ctx.fillStyle = COLORS.ink;
      ctxFont(ctx, 14, 700, 'Newsreader, Georgia, serif');
      ctx.textAlign = 'right';
      ctx.fillText(`slope = ${num(slope)} m/s`, w - 20, 28);
    },
    readout(v) {
      const x = 0.08 * Math.pow(v.t, 3);
      const slope = 0.24 * v.t * v.t;
      return `t = ${num(v.t)} s · x = 0.08t³ = ${num(x)} m · dx/dt = 0.24t² = ${num(slope)} m/s`;
    },
  },

  'motion-in-a-straight-line:b-09': {
    draw(ctx, w, h, v) {
      const v0 = v.v0;
      const a = v.a;
      const T = 5;
      const vEnd = v0 + a * T;
      const yMin = Math.min(-14, Math.floor((v0 + Math.min(0, a) * T - 2) / 5) * 5);
      const yMax = Math.max(14, Math.ceil((v0 + Math.max(0, a) * T + 2) / 5) * 10);
      const graph = { x: 58, y: 28, w: w - 96, h: h - 88 };
      const g = drawGraph(ctx, graph, {
        xLabel: 't (s)', yLabel: 'v (m/s)', xMax: T, yMin, yMax,
        xTicks: [0, 1, 2, 3, 4, 5], yTicks: [0, Math.round(yMax / 2), yMax],
      });
      const zeroY = g.mapY(0);
      ctx.beginPath();
      ctx.moveTo(g.mapX(0), zeroY);
      ctx.lineTo(g.mapX(0), g.mapY(v0));
      ctx.lineTo(g.mapX(T), g.mapY(vEnd));
      ctx.lineTo(g.mapX(T), zeroY);
      ctx.closePath();
      ctx.fillStyle = COLORS.tealSoft;
      ctx.fill();
      line(ctx, [[g.mapX(0), g.mapY(v0)], [g.mapX(T), g.mapY(vEnd)]], COLORS.teal, 3);
      dot(ctx, g.mapX(T), g.mapY(vEnd), 5, COLORS.accent);
      ctx.fillStyle = COLORS.ink;
      ctxFont(ctx, 13, 700, 'Newsreader, Georgia, serif');
      ctx.textAlign = 'right';
      ctx.fillText(`area (0–5 s) = ${num(v0 * T + 0.5 * a * T * T)} m`, w - 18, 24);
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
      const g = 10;
      const speed = v.v0;
      const theta = (v.theta * Math.PI) / 180;
      const vx = speed * Math.cos(theta);
      const vy = speed * Math.sin(theta);
      const flight = (2 * vy) / g;
      const range = vx * flight;
      const height = (vy * vy) / (2 * g);
      const graph = { x: 58, y: 30, w: w - 96, h: h - 86 };
      const xMax = Math.max(10, Math.ceil(range * 1.15 / 10) * 10);
      const yMax = Math.max(5, Math.ceil(height * 1.2 / 5) * 5);
      const gr = drawGraph(ctx, graph, {
        xLabel: 'x (m)', yLabel: 'y (m)', xMax, yMax, yMin: 0,
        xTicks: [0, Math.round(xMax / 2), xMax], yTicks: [0, Math.round(yMax / 2), yMax],
      });
      const pts = [];
      for (let i = 0; i <= 80; i += 1) {
        const t = (i / 80) * Math.max(flight, 0.001);
        pts.push([gr.mapX(vx * t), gr.mapY(vy * t - 0.5 * g * t * t)]);
      }
      line(ctx, pts, COLORS.teal, 3);
      const t = flight > 0 ? Math.min(flight, (time % (flight + 1.5))) : 0;
      const px = vx * t;
      const py = vy * t - 0.5 * g * t * t;
      dot(ctx, gr.mapX(px), gr.mapY(Math.max(0, py)), 6, COLORS.accent);
      ctx.fillStyle = COLORS.ink;
      ctxFont(ctx, 13, 700, 'Newsreader, Georgia, serif');
      ctx.textAlign = 'right';
      ctx.fillText(`R = ${num(range, 1)} m   H = ${num(height, 1)} m   T = ${num(flight, 2)} s`, w - 16, 22);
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
      const graph = { x: 58, y: 28, w: w - 96, h: h - 88 };
      const gr = drawGraph(ctx, graph, { xLabel: 'R (m)', yLabel: 'vmax (m/s)', xMax: 120, yMax: 30, yMin: 0, xTicks: [0, 30, 60, 90, 120], yTicks: [0, 10, 20, 30] });
      const pts = [];
      for (let i = 0; i <= 60; i += 1) {
        const R = (i / 60) * 120;
        pts.push([gr.mapX(R), gr.mapY(Math.sqrt(v.mus * R * g))]);
      }
      line(ctx, pts, COLORS.teal, 3);
      const vmax = Math.sqrt(v.mus * v.radius * g);
      dot(ctx, gr.mapX(v.radius), gr.mapY(vmax), 6, COLORS.accent);
      ctx.fillStyle = COLORS.ink;
      ctxFont(ctx, 14, 700, 'Newsreader, Georgia, serif');
      ctx.textAlign = 'right';
      ctx.fillText(`vmax = ${num(vmax, 1)} m/s`, w - 18, 24);
    },
    readout(v) {
      const vmax = Math.sqrt(v.mus * v.radius * 10);
      return `μs = ${num(v.mus)} · R = ${num(v.radius)} m · vmax = √(μs·R·g) = ${num(vmax, 2)} m/s`;
    },
  },

  'electricity:b-12': {
    draw(ctx, w, h, v) {
      const cells = v.cells;
      const R = v.resistance;
      const V = 1.5 * cells;
      const I = V / R;
      const graph = { x: 58, y: 28, w: w - 96, h: h - 88 };
      const iMax = 6;
      const vMax = 6;
      const gr = drawGraph(ctx, graph, { xLabel: 'I (A)', yLabel: 'V (V)', xMax: iMax, yMax: vMax, yMin: 0, xTicks: [0, 2, 4, 6], yTicks: [0, 2, 4, 6] });
      line(ctx, [[gr.mapX(0), gr.mapY(0)], [gr.mapX(iMax), gr.mapY(Math.min(vMax, R * iMax))]], COLORS.teal, 3);
      for (let n = 1; n <= 4; n += 1) {
        const pointV = 1.5 * n;
        const pointI = pointV / R;
        const px = gr.mapX(pointI);
        const py = gr.mapY(pointV);
        dot(ctx, px, py, n === cells ? 7 : 4, n === cells ? COLORS.accent : COLORS.muted);
      }
      ctx.fillStyle = COLORS.ink;
      ctxFont(ctx, 13, 700, 'Newsreader, Georgia, serif');
      ctx.textAlign = 'right';
      ctx.fillText(`V = ${num(V)} V   I = ${num(I)} A   V/I = ${num(R)} Ω`, w - 16, 22);
    },
    readout(v) {
      const V = 1.5 * v.cells;
      const I = V / v.resistance;
      return `cells = ${num(v.cells)} → V = ${num(V)} V · R = ${num(v.resistance)} Ω · I = V/R = ${num(I, 3)} A · V/I = ${num(V / I)} Ω`;
    },
  },
};

const FALLBACK_DEF = {
  draw(ctx, w, h, v) {
    drawPaper(ctx, w, h);
    ctx.fillStyle = COLORS.ink;
    ctxFont(ctx, 16, 700, 'Newsreader, Georgia, serif');
    ctx.textAlign = 'center';
    ctx.fillText('Move the sliders to explore this system', w / 2, h / 2 - 8);
    ctxFont(ctx, 12, 600);
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(Object.entries(v).map(([k, val]) => `${k} = ${num(val)}`).join('   '), w / 2, h / 2 + 18);
  },
  readout(v) {
    return Object.entries(v).map(([k, val]) => `${k} = ${num(val)}`).join(' · ');
  },
};

export function simKey(courseId, topicSlug, blockId) {
  return `${topicSlug}:${blockId}`;
}

export function knownSimCount() {
  return Object.keys(SIM_DEFS).length;
}

export function createSimulation(spec, { courseId, topicSlug, blockId, lang }) {
  const key = simKey(courseId, topicSlug, blockId);
  const def = SIM_DEFS[key] || FALLBACK_DEF;
  const controls = Array.isArray(spec.controls) ? spec.controls : [];
  const initial = {};
  const setters = new Map();
  for (const control of controls) {
    const value = Number.isFinite(Number(control.initial)) ? Number(control.initial) : Number(control.min);
    initial[control.id] = value;
    setters.set(control.id, value);
  }
  const values = { ...initial };
  const uid = `sim-${courseId}-${topicSlug}-${blockId}`.replace(/[^a-zA-Z0-9_-]/g, '-');

  const canvas = h('canvas', {
    class: 'sim-canvas',
    role: 'img',
    'aria-label': `${spec.title || 'Interactive simulation'} — move the controls to update the drawing.`,
  });
  const readout = h('p', { class: 'sim-readout', 'aria-live': 'polite' });
  const controlsWrap = h('div', { class: 'sim-controls' });

  const drawNow = (time = 0) => {
    const ctx = canvas.getContext('2d');
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!ctx || !width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    def.draw(ctx, width, height, values, time);
    ctx.restore();
  };

  const updateReadout = () => {
    const line = def.readout(values);
    readout.textContent = `${sc(lang, 'readout')}: ${line}`;
    const summary = `${spec.title || 'Simulation'}. ${spec.description || ''} ${line}`;
    canvas.setAttribute('aria-label', summary);
  };

  const redraw = (time = 0) => {
    drawNow(time);
    updateReadout();
  };

  let playButton = null;
  let rafId = 0;
  let startedAt = 0;
  let elapsed = 0;
  let playing = false;
  let visible = true;
  let destroyed = false;

  const setPlaying = (next) => {
    playing = next;
    if (playButton) {
      playButton.setAttribute('aria-pressed', String(playing));
      playButton.innerHTML = `${icon(playing ? 'pause' : 'play', 16)}<span>${sc(lang, playing ? 'pause' : 'play')}</span>`;
    }
    if (playing) {
      startedAt = performance.now() - elapsed * 1000;
      rafId = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(rafId);
    }
  };

  const tick = (now) => {
    if (!playing || destroyed) return;
    elapsed = (now - startedAt) / 1000;
    drawNow(elapsed);
    rafId = requestAnimationFrame(tick);
  };

  for (const control of controls) {
    const id = `${uid}-${control.id}`;
    const output = h('output', { for: id, class: 'sim-value', text: num(values[control.id], 2) });
    const input = h('input', {
      id,
      type: 'range',
      min: control.min,
      max: control.max,
      step: control.step,
      value: values[control.id],
      'aria-describedby': `${uid}-readout`,
    });
    input.addEventListener('input', () => {
      const next = rangeValue(input.value);
      values[control.id] = next;
      output.textContent = num(next, 2);
      elapsed = 0;
      if (playing) startedAt = performance.now();
      redraw(0);
    });
    controlsWrap.append(
      h('div', { class: 'sim-control' },
        h('div', { class: 'sim-control-head' }, h('label', { for: id, text: control.label }), output),
        input,
      ),
    );
  }

  const reset = () => {
    Object.assign(values, initial);
    for (const control of controls) {
      const input = controlsWrap.querySelector(`#${CSS.escape(`${uid}-${control.id}`)}`);
      if (input) input.value = values[control.id];
      const output = input?.closest('.sim-control')?.querySelector('output');
      if (output) output.textContent = num(values[control.id], 2);
    }
    elapsed = 0;
    if (playing) startedAt = performance.now();
    redraw(0);
  };

  readout.id = `${uid}-readout`;

  const actions = h('div', { class: 'sim-actions' });
  if (def.animatable) {
    playButton = h('button', { class: 'sim-action', type: 'button', 'aria-pressed': 'false' });
    playButton.addEventListener('click', () => setPlaying(!playing));
    actions.append(playButton);
    setPlayingButtonLabel(playButton, lang, false);
  }
  const resetButton = h('button', { class: 'sim-action', type: 'button' },
    h('span', { class: 'sim-action-icon', html: icon('arrowLeft', 16) }),
    h('span', { text: sc(lang, 'reset') }),
  );
  resetButton.addEventListener('click', reset);
  actions.append(resetButton);

  const orbit = h('div', { class: 'sim-orbit-wrap' }, canvas);
  const element = h('div', { class: 'sim-widget', dataset: { sim: key } },
    h('div', { class: 'sim-stage' }, orbit, actions),
    controls.length ? controlsWrap : null,
    readout,
    h('div', { class: 'sim-notes' },
      h('div', {}, h('h4', { text: sc(lang, 'tryHeading') }), h('p', { text: spec.description || '' })),
      h('div', {}, h('h4', { text: sc(lang, 'goalHeading') }), h('p', { text: spec.learning_goal || '' })),
      h('div', { class: 'sim-start' }, h('h4', { text: sc(lang, 'startHeading') }), h('p', { text: spec.default_behaviour || '' })),
    ),
  );

  const ro = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => redraw(playing ? elapsed : 0))
    : null;
  ro?.observe(canvas);

  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (!visible && playing) setPlaying(false);
    }, { threshold: 0.05 })
    : null;
  io?.observe(canvas);

  const onVisibility = () => {
    if (document.hidden && playing) setPlaying(false);
  };
  document.addEventListener('visibilitychange', onVisibility);

  requestAnimationFrame(() => redraw(0));

  return {
    element,
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}

function setPlayingButtonLabel(button, lang, playing) {
  button.setAttribute('aria-pressed', String(playing));
  button.innerHTML = `${icon(playing ? 'pause' : 'play', 16)}<span>${sc(lang, playing ? 'pause' : 'play')}</span>`;
}
