#!/usr/bin/env node
/* Key-free smoke, DOM-parity and headless-Chrome QA for the Circuit concept. */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONCEPT = 'circuit';
const OUT_DIR = path.join(ROOT, 'docs', 'frontend', 'concepts', CONCEPT, 'screenshots');
const REPORT_PATH = path.join(ROOT, 'docs', 'frontend', 'concepts', CONCEPT, 'qa-report.json');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.opus': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const assert = (condition, message) => {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
};
const gzipSize = (file) => zlib.gzipSync(fs.readFileSync(file)).length;

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        let pathname = decodeURIComponent(url.pathname);
        if (pathname === '/') {
          res.writeHead(302, { Location: '/frontend/' });
          res.end();
          return;
        }
        if (pathname.endsWith('/')) pathname += 'index.html';
        const filePath = path.resolve(ROOT, `.${pathname}`);
        if (!filePath.startsWith(ROOT + path.sep)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not found');
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch (error) {
        res.writeHead(500);
        res.end(String(error));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function launchChrome() {
  return new Promise((resolve, reject) => {
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zivon-circuit-qa-'));
    const chrome = spawn('/usr/bin/google-chrome', [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`,
      '--no-first-run', '--no-default-browser-check', 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => reject(new Error(`Chrome did not expose DevTools in time. stderr: ${stderr.slice(-500)}`)), 15000);
    chrome.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match && !chrome.__resolved) {
        chrome.__resolved = true;
        clearTimeout(timer);
        resolve({ chrome, profileDir, port: Number(match[1]) });
      }
    });
    chrome.on('exit', (code) => {
      if (!chrome.__resolved) {
        clearTimeout(timer);
        reject(new Error(`Chrome exited early (${code}). stderr: ${stderr.slice(-500)}`));
      }
    });
  });
}

async function pageTarget(port) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === 'page');
      if (page?.webSocketDebuggerUrl) return page;
    } catch (_error) { /* retry */ }
    await sleep(80);
  }
  throw new Error('No page target exposed by Chrome');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.handlers = new Map();
    this.errors = [];
    this.ws.addEventListener('message', (event) => {
      let message;
      try { message = JSON.parse(event.data); } catch (_error) { return; }
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result);
      } else if (message.method) {
        for (const handler of this.handlers.get(message.method) || []) handler(message.params || {});
      }
    });
    this.opened = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve(), { once: true });
      this.ws.addEventListener('error', (error) => reject(error), { once: true });
    });
  }

  async send(method, params = {}) {
    await this.opened;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`${method}: timed out`));
        }
      }, 30000);
    });
  }

  on(method, handler) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(handler);
  }

  async evaluate(expression, { awaitPromise = true } = {}) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
    if (result.exceptionDetails) {
      const details = result.exceptionDetails;
      throw new Error(`Runtime exception: ${details.exception?.description || details.text || 'unknown'}`);
    }
    return result.result?.value;
  }
}

function expectedByType(i18n) {
  const counts = {};
  for (const block of i18n.blocks || []) counts[block.type] = (counts[block.type] || 0) + 1;
  return counts;
}

function readJson(relative) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relative), 'utf8'));
}

function expectedAudioCount(topic, course, slug, lang, i18n) {
  const manifest = readJson(`frontend/courses/${course}/${slug}/manifest.json`);
  const blocks = lang === 'en'
    ? manifest.narration?.blocks || {}
    : (() => {
      const p = `frontend/courses/${course}/${slug}/${lang}/manifest.json`;
      if (!fs.existsSync(path.join(ROOT, p))) return {};
      return readJson(p).narration?.blocks || {};
    })();
  const ids = new Set((i18n.blocks || []).map((block) => block.id));
  return Object.entries(blocks).filter(([blockId, item]) => ids.has(blockId) && item?.available && item?.path).length;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const report = {
    concept: CONCEPT,
    generatedBy: 'scripts/frontend-qa-circuit.mjs',
    checks: {},
    budgets: {},
    a11y: {},
    interactions: {},
    consoleErrors: [],
  };
  const server = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}/frontend/`;
  const { chrome, profileDir, port } = await launchChrome();
  let cdp;
  let exitCode = 0;
  try {
    const target = await pageTarget(port);
    cdp = new CDP(target.webSocketDebuggerUrl);
    await cdp.opened;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    cdp.on('Runtime.exceptionThrown', (params) => {
      const details = params.exceptionDetails || {};
      cdp.errors.push(`exception: ${details.text || details.exception?.description || 'unknown'}`);
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' ');
        cdp.errors.push(`console.error: ${text}`);
      }
    });
    cdp.on('Log.entryAdded', (params) => {
      const entry = params.entry || {};
      if (entry.level === 'error') cdp.errors.push(`log.error: ${entry.text || entry.url || ''}`);
    });

    let viewport = { width: 1440, height: 900, mobile: false };
    const setViewport = async (width, height, mobile = false) => {
      viewport = { width, height, mobile };
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height,
      });
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await sleep(40);
    };

    const navigate = async (hash, { timeout = 12000 } = {}) => {
      const expectedHash = hash;
      try { await cdp.evaluate('window.__ZIVON_READY__ = null'); } catch (_error) { /* first navigation */ }
      await cdp.send('Page.navigate', { url: `${baseUrl}${hash}` });
      const deadline = Date.now() + timeout;
      while (Date.now() < deadline) {
        await sleep(60);
        const state = await cdp.evaluate(`(() => {
          const ready = window.__ZIVON_READY__;
          return {
            ready: ready ? { path: ready.path, hash: ready.hash } : null,
            hash: location.hash,
            error: (document.querySelector('main .c-error, main .c-notfound') || {}).innerText || '',
          };
        })()`);
        if (state.ready && state.hash === expectedHash) return state.ready;
        if (state.error && !state.ready) {
          throw new Error(`Route ${hash} rendered an error: ${state.error.slice(0, 200)}`);
        }
      }
      const snapshot = await cdp.evaluate('({ hash: location.hash, title: document.title, main: (document.querySelector("main")?.innerText || "").slice(0, 500) })');
      throw new Error(`Route ${hash} did not become ready: ${JSON.stringify(snapshot)}`);
    };

    const waitFor = async (expression, { timeout = 8000, description = expression } = {}) => {
      const deadline = Date.now() + timeout;
      while (Date.now() < deadline) {
        const value = await cdp.evaluate(expression);
        if (value) return value;
        await sleep(80);
      }
      throw new Error(`Timed out waiting for ${description}`);
    };

    const screenshot = async (name) => {
      await cdp.evaluate('document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true');
      await sleep(120);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
      fs.writeFileSync(path.join(OUT_DIR, name), Buffer.from(data, 'base64'));
    };

    const scrollToSelector = async (selector, offset = 82) => {
      await cdp.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) throw new Error('No element for scroll: ' + ${JSON.stringify(selector)});
        const top = el.getBoundingClientRect().top + window.scrollY - ${offset};
        window.scrollTo({ top, behavior: 'instant' });
        return true;
      })()`);
      await sleep(140);
    };

    const catalog = readJson('frontend/catalogue.json');

    /* ---------- 1. screenshots ---------- */
    await setViewport(1440, 900, false);
    await navigate('#/');
    await screenshot('home-desktop.png');

    await navigate('#/catalogue');
    await screenshot('catalogue-desktop.png');

    await navigate('#/lesson/class-9-physics/how-forces-affect-motion');
    await waitFor("!!document.querySelector('#lesson-title')", { description: 'lesson title' });
    await screenshot('lesson-desktop.png');

    /* interactive check */
    await cdp.evaluate(`(() => {
      const block = document.querySelector('#block-b-03');
      if (!block) throw new Error('missing b-03');
      block.scrollIntoView({ block: 'center', behavior: 'instant' });
      const input = block.querySelector('input[type="radio"][value="1"]');
      if (!input) throw new Error('missing check option');
      input.click();
      const submit = block.querySelector('.check-actions .btn-primary');
      if (!submit) throw new Error('missing check submit');
      submit.click();
      return true;
    })()`);
    await waitFor("!!document.querySelector('#block-b-03.is-correct')", { description: 'check b-03 solved' });
    await scrollToSelector('#block-b-03', 130);
    await screenshot('lesson-check-desktop.png');
    report.interactions.lessonCheck = await cdp.evaluate(`(() => {
      const block = document.querySelector('#block-b-03');
      return {
        solved: block.classList.contains('is-correct'),
        feedback: block.querySelector('.check-feedback')?.textContent || '',
        explanationVisible: !block.querySelector('.check-explanation')?.hidden,
        stored: !!JSON.parse(localStorage.getItem('zivon.circuit.v1') || '{}').checks,
        progressText: document.querySelector('[data-progress-kind="total"]')?.textContent || '',
      };
    })()`);
    assert(report.interactions.lessonCheck.solved, 'lesson check should be marked solved');
    assert(/correct/i.test(report.interactions.lessonCheck.feedback), 'lesson check feedback should confirm correctness');
    assert(report.interactions.lessonCheck.explanationVisible, 'explanation should unlock after correct answer');
    assert(report.interactions.lessonCheck.progressText.startsWith('1/'), 'in-page check progress should update immediately');

    /* interactive simulation */
    await scrollToSelector('#block-b-16', 110);
    const simBefore = await cdp.evaluate("document.querySelector('#block-b-16 .bench-readout')?.textContent || ''");
    await cdp.evaluate(`(() => {
      const block = document.querySelector('#block-b-16');
      const range = block.querySelector('input[type="range"]');
      if (!range) throw new Error('missing simulator control');
      range.value = '4';
      range.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await sleep(160);
    const simAfter = await cdp.evaluate("document.querySelector('#block-b-16 .bench-readout')?.textContent || ''");
    report.interactions.simulation = { before: simBefore, after: simAfter, changed: simBefore !== simAfter };
    assert(report.interactions.simulation.changed, 'simulation readout should react to slider');
    await scrollToSelector('#block-b-16', 110);
    await screenshot('lesson-simulation-desktop.png');

    /* worked / reveal disclosures and a light schematic plate */
    report.interactions.workedReveal = await cdp.evaluate(`(() => {
      const worked = document.querySelector('.block-worked');
      const reveal = document.querySelector('.block-reveal');
      const wd = worked?.querySelector('details');
      const rd = reveal?.querySelector('details');
      if (wd) wd.open = true;
      if (rd) rd.open = true;
      return {
        workedSteps: worked?.querySelectorAll('.worked-steps li').length || 0,
        workedAnswer: worked?.querySelector('.worked-answer p')?.textContent || '',
        revealSteps: reveal?.querySelectorAll('.thought-steps li').length || 0,
      };
    })()`);
    assert(report.interactions.workedReveal.workedSteps > 0, 'worked example should expose authored steps when opened');
    assert(report.interactions.workedReveal.revealSteps > 0, 'thought-lab reveal should expose authored steps when opened');
    const diagramId = await cdp.evaluate("document.querySelector('.block-diagram')?.id || ''");
    if (diagramId) {
      await scrollToSelector(`#${diagramId}`, 110);
      await screenshot('lesson-diagram-desktop.png');
    }

    await navigate('#/practice');
    await waitFor("!!document.querySelector('#practice-chapter')", { description: 'practice setup' });
    await waitFor("!document.querySelector('.setup-actions .btn-primary')?.disabled", { description: 'practice bank loaded' });
    await screenshot('practice-desktop.png');

    await navigate('#/speaking');
    await waitFor("!!document.querySelector('.speaking-prompt')", { description: 'speaking prompt', timeout: 8000 });
    await screenshot('speaking-desktop.png');

    await setViewport(390, 844, true);
    await navigate('#/');
    await screenshot('home-mobile.png');

    await navigate('#/lesson/class-9-physics/how-forces-affect-motion');
    await waitFor("!!document.querySelector('#lesson-title')", { description: 'mobile lesson' });
    await screenshot('lesson-mobile.png');

    await navigate('#/lesson/class-9-physics/how-forces-affect-motion?lang=hi');
    await waitFor("document.querySelector('.lesson-page')?.getAttribute('lang') === 'hi'", { description: 'Hindi lesson' });
    await screenshot('lesson-hi-mobile.png');

    await navigate('#/login');
    await waitFor("!!document.querySelector('#login-email')", { description: 'login form' });
    await screenshot('login-mobile.png');

    /* ---------- 2. DOM parity for all 30 lesson/locale pages ---------- */
    await setViewport(1440, 900, false);
    const parity = { pages: 0, blocks: 0, byType: {}, byLocale: {}, audioButtons: 0, diagramsInSvgNamespace: 0, diagramGeometryNodes: 0, mismatches: [] };
    for (const topic of catalog.topics) {
      const [, course, slug] = topic.href.split('/');
      const manifest = readJson(`frontend/courses/${course}/${slug}/manifest.json`);
      for (const lang of topic.languages.available) {
        const i18n = readJson(`frontend/courses/${course}/${slug}/i18n/${lang}.json`);
        const hash = `#/lesson/${course}/${slug}?lang=${lang}`;
        await navigate(hash);
        const dom = await cdp.evaluate(`(() => {
          const blocks = [...document.querySelectorAll('.lesson-page [data-block-id][data-block-type]')];
          const byType = {};
          for (const block of blocks) byType[block.dataset.blockType] = (byType[block.dataset.blockType] || 0) + 1;
          return {
            lang: document.querySelector('.lesson-page')?.getAttribute('lang'),
            blockCount: blocks.length,
            byType,
            unknown: document.querySelectorAll('.block-unknown').length,
            audioButtons: document.querySelectorAll('.listen-btn').length,
            simWidgets: document.querySelectorAll('.sim-widget').length,
            diagramSvgs: document.querySelectorAll('.block-diagram svg').length,
            diagramNsOk: [...document.querySelectorAll('.block-diagram svg')].filter((svg) => svg.namespaceURI === 'http://www.w3.org/2000/svg' && svg.childElementCount > 0).length,
            diagramGeometryNodes: [...document.querySelectorAll('.block-diagram svg')].reduce((count, svg) => count + svg.querySelectorAll('rect, line, path, polygon, polyline, circle, ellipse, text').length, 0),
            missingSvgs: document.querySelectorAll('.diagram-missing').length,
            checks: document.querySelectorAll('.block-check').length,
            simulations: document.querySelectorAll('.block-simulation').length,
            worked: document.querySelectorAll('.block-worked').length,
            reveals: document.querySelectorAll('.block-reveal').length,
            title: document.querySelector('#lesson-title')?.textContent || '',
          };
        })()`);
        const expectedTypes = expectedByType(i18n);
        const expectedAudio = expectedAudioCount(topic, course, slug, lang, i18n);
        const problems = [];
        if (dom.lang !== lang) problems.push(`lang ${dom.lang} !== ${lang}`);
        if (dom.blockCount !== i18n.blocks.length) problems.push(`blockCount ${dom.blockCount} !== ${i18n.blocks.length}`);
        if (dom.unknown !== 0) problems.push(`unknown blocks: ${dom.unknown}`);
        if (JSON.stringify(dom.byType) !== JSON.stringify(expectedTypes)) problems.push(`types ${JSON.stringify(dom.byType)} !== ${JSON.stringify(expectedTypes)}`);
        if (dom.audioButtons !== expectedAudio) problems.push(`audioButtons ${dom.audioButtons} !== ${expectedAudio}`);
        if (dom.missingSvgs !== 0) problems.push(`missing diagrams: ${dom.missingSvgs}`);
        if (dom.diagramSvgs !== (expectedTypes.diagram || 0)) problems.push(`diagramSvgs ${dom.diagramSvgs} !== ${expectedTypes.diagram || 0}`);
        if (dom.diagramNsOk !== (expectedTypes.diagram || 0)) problems.push(`diagramSvgs not in SVG namespace: ${dom.diagramNsOk} !== ${expectedTypes.diagram || 0}`);
        if (dom.simWidgets !== (expectedTypes.simulation || 0)) problems.push(`simWidgets ${dom.simWidgets}`);
        if (!dom.title.trim()) problems.push('empty title');
        if (problems.length) parity.mismatches.push({ hash, problems });
        parity.pages += 1;
        parity.blocks += dom.blockCount;
        parity.audioButtons += dom.audioButtons;
        parity.diagramsInSvgNamespace += dom.diagramNsOk;
        parity.diagramGeometryNodes += dom.diagramGeometryNodes;
        parity.byLocale[lang] = (parity.byLocale[lang] || 0) + dom.blockCount;
        for (const [type, count] of Object.entries(dom.byType)) parity.byType[type] = (parity.byType[type] || 0) + count;
      }
    }
    report.checks.domParity = parity;
    assert(parity.mismatches.length === 0, `DOM parity mismatches: ${JSON.stringify(parity.mismatches.slice(0, 3))}`);
    assert(parity.pages === 30, `expected 30 lesson/locale pages, got ${parity.pages}`);
    assert(parity.blocks === 1311, `expected 1311 block instances, got ${parity.blocks}`);
    assert(parity.byLocale.en === 437 && parity.byLocale.hi === 437 && parity.byLocale['hi-Latn'] === 437, 'each locale should have 437 blocks');
    assert(parity.diagramsInSvgNamespace === 81, `expected all 81 diagrams in the SVG namespace, got ${parity.diagramsInSvgNamespace}`);
    assert(parity.diagramGeometryNodes > 81, 'diagram figures should contain rendered geometry, not flattened text');

    /* ---------- 3. mobile overflow, accessible names, target sizes ---------- */
    await setViewport(390, 844, true);
    const a11yRoutes = [
      '#/', '#/catalogue', '#/lesson/class-9-physics/how-forces-affect-motion',
      '#/lesson/class-10-physics/electricity?lang=hi', '#/practice', '#/speaking',
      '#/login', '#/signup', '#/dashboard', '#/progress', '#/settings', '#/personalized',
      '#/tests', '#/swot', '#/admin', '#/about', '#/privacy',
    ];
    const mobileAudit = { routes: a11yRoutes.length, overflow: [], missingNames: [], smallTargets: [], perRoute: {} };
    const auditScript = `(() => {
      const visible = (el) => {
        if (!el) return false;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const nameOf = (el) => {
        const aria = el.getAttribute('aria-label');
        if (aria && aria.trim()) return aria.trim();
        const labelledby = el.getAttribute('aria-labelledby');
        if (labelledby) {
          const text = labelledby.split(/\\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ').trim();
          if (text) return text;
        }
        if (el.labels && el.labels.length) {
          const text = [...el.labels].map((label) => label.textContent || '').join(' ').trim();
          if (text) return text;
        }
        const text = (el.textContent || '').trim();
        if (text) return text;
        return (el.getAttribute('title') || el.getAttribute('placeholder') || '').trim();
      };
      const controls = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [role="button"], [role="tab"]')]
        .filter((el) => visible(el) || (['radio', 'checkbox'].includes(el.type) && el.labels && el.labels.length));
      const missing = [];
      for (const el of controls) {
        const kind = el.tagName.toLowerCase() + (el.type ? ':' + el.type : '');
        if (!nameOf(el)) {
          missing.push({ kind, html: el.outerHTML.slice(0, 160) });
        }
      }
      const small = [];
      const targetControls = [...document.querySelectorAll('button, select, textarea, input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]), summary, a.btn, a.filter-chip, a.lang-chip, a.dock-link, a.console-tile, a.matrix-cell, a.pager-link, a.back-link, .channel-link, .bench-btn, .listen-btn, .rail-link')]
        .filter(visible).filter((el) => {
          const style = getComputedStyle(el);
          if (style.position === 'absolute' && style.opacity === '0') return false;
          return true;
        });
      for (const el of targetControls) {
        const rect = el.getBoundingClientRect();
        if (rect.height < 24 || rect.width < 24) {
          small.push({ kind: el.tagName.toLowerCase(), text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 60), w: Math.round(rect.width), h: Math.round(rect.height) });
        }
      }
      return {
        missing,
        small,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        title: document.title,
      };
    })()`;
    for (const hash of a11yRoutes) {
      await navigate(hash);
      await sleep(80);
      await cdp.evaluate('document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true');
      const audit = await cdp.evaluate(auditScript);
      mobileAudit.perRoute[hash] = { overflow: audit.overflow, missing: audit.missing.length, small: audit.small.length };
      if (audit.overflow > 1) mobileAudit.overflow.push({ hash, overflow: audit.overflow });
      for (const item of audit.missing) mobileAudit.missingNames.push({ hash, ...item });
      for (const item of audit.small) mobileAudit.smallTargets.push({ hash, ...item });
    }
    report.a11y.mobile = mobileAudit;
    assert(mobileAudit.overflow.length === 0, `mobile horizontal overflow: ${JSON.stringify(mobileAudit.overflow)}`);
    assert(mobileAudit.missingNames.length === 0, `controls missing accessible names: ${JSON.stringify(mobileAudit.missingNames.slice(0, 5))}`);
    assert(mobileAudit.smallTargets.length === 0, `interactive targets under 24px: ${JSON.stringify(mobileAudit.smallTargets.slice(0, 8))}`);

    /* ---------- 4. interaction tests: catalogue, practice, speaking ---------- */
    await setViewport(1440, 900, false);
    await navigate('#/catalogue');
    const catalogueCheck = await cdp.evaluate(`(() => {
      const input = document.querySelector('#lesson-search');
      input.value = 'electricity';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const visibleCards = [...document.querySelectorAll('.lesson-card')].filter((card) => card.offsetParent !== null).length;
      input.value = 'zzzz-no-match';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const emptyVisible = !document.querySelector('.empty-state')?.hidden;
      document.querySelector('.empty-state .btn-primary')?.click();
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const restoredCards = [...document.querySelectorAll('.lesson-card')].filter((card) => card.offsetParent !== null).length;
      return { visibleForElectricity: visibleCards, emptyVisible, restoredCards };
    })()`);
    report.interactions.catalogueSearch = catalogueCheck;
    assert(catalogueCheck.visibleForElectricity >= 1 && catalogueCheck.visibleForElectricity < 10, 'catalogue search should filter the cards');
    assert(catalogueCheck.emptyVisible, 'catalogue search should show the empty state');
    assert(catalogueCheck.restoredCards === 10, 'clearing filters should restore all ten chapters');

    await navigate('#/practice');
    await waitFor("!!document.querySelector('#practice-chapter')", { description: 'practice setup' });
    await waitFor("!document.querySelector('.setup-actions .btn-primary')?.disabled", { description: 'practice bank loaded' });
    await cdp.evaluate("document.querySelector('.setup-actions .btn-primary').click()");
    await waitFor("!!document.querySelector('.practice-question')", { description: 'first practice question' });
    const practiceInteraction = await cdp.evaluate(`(() => {
      const card = document.querySelector('.practice-question');
      const radio = card.querySelector('input[type="radio"]');
      const numeric = card.querySelector('.numeric-input');
      if (radio) radio.click();
      if (numeric) { numeric.value = '1'; numeric.dispatchEvent(new Event('input', { bubbles: true })); }
      const submit = card.querySelector('.practice-actions .btn-primary');
      submit.click();
      return { hadRadio: !!radio, hadNumeric: !!numeric };
    })()`);
    await waitFor("!!document.querySelector('.feedback-card')", { description: 'practice feedback after submit' });
    const feedback = await cdp.evaluate(`(() => {
      const card = document.querySelector('.feedback-card');
      const next = [...document.querySelectorAll('.practice-actions .btn-primary')].find((button) => !button.hidden);
      return {
        exists: !!card,
        correct: card?.classList.contains('is-correct') || card?.classList.contains('is-wrong'),
        hasExplanation: !!card?.querySelector('.feedback-explanation'),
        nextLabel: next?.textContent?.trim() || '',
        storedHistory: Array.isArray((JSON.parse(localStorage.getItem('zivon.circuit.v1') || '{}').practice || {}).history),
      };
    })()`);
    report.interactions.practice = { ...practiceInteraction, ...feedback };
    assert(feedback.exists && feedback.correct, 'practice feedback should render after a committed answer');
    assert(feedback.hasExplanation, 'practice feedback should expose the explanation after submission');
    for (let index = 0; index < 4; index += 1) {
      await cdp.evaluate("document.querySelector('.practice-actions .btn-primary:not([hidden])').click()");
      await waitFor("!!document.querySelector('.practice-question')", { description: `practice question ${index + 2}` });
      await cdp.evaluate(`(() => {
        const card = document.querySelector('.practice-question');
        const radio = card.querySelector('input[type="radio"]');
        const numeric = card.querySelector('.numeric-input');
        if (radio) radio.click();
        if (numeric) { numeric.value = '1'; numeric.dispatchEvent(new Event('input', { bubbles: true })); }
        card.querySelector('.practice-actions .btn-primary').click();
        return true;
      })()`);
      await waitFor("!!document.querySelector('.feedback-card')", { description: `practice feedback ${index + 2}` });
    }
    await cdp.evaluate("document.querySelector('.practice-actions .btn-primary:not([hidden])').click()");
    await waitFor("!!document.querySelector('.practice-summary')", { description: 'practice summary' });
    const summaryState = await cdp.evaluate(`(() => {
      const store = JSON.parse(localStorage.getItem('zivon.circuit.v1') || '{}');
      return {
        heading: document.querySelector('.practice-summary h2')?.textContent || '',
        reviewCount: document.querySelectorAll('.review-item').length,
        storedHistory: Array.isArray(store.practice?.history) && store.practice.history.length > 0,
        historyCount: Array.isArray(store.practice?.history) ? store.practice.history.length : 0,
      };
    })()`);
    report.interactions.practice.summary = summaryState;
    assert(summaryState.storedHistory, 'practice summary should be saved to local history');
    assert(summaryState.reviewCount === 5, 'practice review should list all five questions');

    await navigate('#/speaking');
    await waitFor("!!document.querySelector('.speaking-prompt')", { description: 'speaking prompt' });
    await cdp.evaluate(`(() => {
      const button = document.querySelector('.speaking-tools > button');
      if (!button) throw new Error('missing reveal key ideas control');
      button.click();
      return true;
    })()`);
    await waitFor("!!document.querySelector('.reveal-panel:not([hidden]) .key-idea')", { description: 'speaking key ideas' });
    const speakingState = await cdp.evaluate(`(() => {
      const ideas = [...document.querySelectorAll('.reveal-panel .key-idea')];
      ideas[0]?.querySelector('input')?.click();
      return {
        ideaCount: ideas.length,
        checkedText: document.querySelector('.checked-count')?.textContent || '',
        hasModelAnswer: !!document.querySelector('.model-answer'),
        hasRecordButton: !!document.querySelector('.record-controls button'),
        hasAudioPlayback: !!document.querySelector('.record-playback audio'),
      };
    })()`);
    report.interactions.speaking = speakingState;
    assert(speakingState.ideaCount > 0, 'speaking prompt should reveal real key ideas');
    assert(speakingState.checkedText.includes('1'), 'speaking self-check count should update');

    /* ---------- 5. budget and pass criteria ---------- */
    const cssPath = path.join(ROOT, 'frontend', 'assets', CONCEPT, `${CONCEPT}.css`);
    const htmlPath = path.join(ROOT, 'frontend', 'index.html');
    const jsFiles = fs.readdirSync(path.join(ROOT, 'frontend', 'assets', CONCEPT)).filter((name) => name.endsWith('.js'));
    const jsGzip = jsFiles.reduce((sum, name) => sum + gzipSize(path.join(ROOT, 'frontend', 'assets', CONCEPT, name)), 0);
    const fontsDir = path.join(ROOT, 'frontend', 'assets', CONCEPT, 'fonts');
    const fontBytes = fs.readdirSync(fontsDir).filter((name) => name.endsWith('.woff2')).reduce((sum, name) => sum + fs.statSync(path.join(fontsDir, name)).size, 0);
    report.budgets = {
      cssGzipBytes: gzipSize(cssPath),
      jsGzipBytes: jsGzip,
      jsFiles: jsFiles.length,
      htmlGzipBytes: gzipSize(htmlPath),
      fontsBytes: fontBytes,
      softBudgetCss: '<= 50 KB gzip',
      softBudgetJs: '<= 150 KB gzip',
      budgetPass: gzipSize(cssPath) <= 50 * 1024 && jsGzip <= 150 * 1024,
    };
    assert(report.budgets.budgetPass, 'soft CSS/JS gzip budgets exceeded');
    report.consoleErrors = [...cdp.errors];
    assert(report.consoleErrors.length === 0, `console/runtime errors: ${JSON.stringify(report.consoleErrors.slice(0, 5))}`);

    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify({
      ok: true,
      parity: { pages: parity.pages, blocks: parity.blocks, byType: parity.byType, byLocale: parity.byLocale, audioButtons: parity.audioButtons, diagramsInSvgNamespace: parity.diagramsInSvgNamespace, diagramGeometryNodes: parity.diagramGeometryNodes },
      budgets: report.budgets,
      mobile: { routes: mobileAudit.routes, overflow: mobileAudit.overflow.length, missingNames: mobileAudit.missingNames.length, smallTargets: mobileAudit.smallTargets.length },
      interactions: { check: report.interactions.lessonCheck, simulation: report.interactions.simulation.changed, practice: report.interactions.practice, speaking: report.interactions.speaking, catalogue: report.interactions.catalogueSearch },
      consoleErrors: report.consoleErrors,
      screenshots: fs.readdirSync(OUT_DIR).filter((name) => name.endsWith('.png')).length,
    }, null, 2));
  } catch (error) {
    exitCode = 1;
    console.error(error.stack || error.message || String(error));
    try { if (cdp) report.consoleErrors = cdp.errors; } catch (_error2) { /* no-op */ }
    try { fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n'); } catch (_error3) { /* no-op */ }
  } finally {
    try { cdp?.ws.close(); } catch (_error) { /* no-op */ }
    try { chrome.kill('SIGTERM'); } catch (_error) { /* no-op */ }
    server.close();
    await sleep(200);
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (_error) { /* no-op */ }
    process.exitCode = exitCode;
  }
}

main();
