/* Circuit — shared browser utilities, local state and API transport. */

export const BASE_URL = new URL('./', document.baseURI);

export function assetUrl(relative) {
  return new URL(relative, BASE_URL).href;
}

export async function fetchJSON(relative, { optional = false } = {}) {
  let response;
  try {
    response = await fetch(assetUrl(relative), { cache: 'no-cache' });
  } catch (error) {
    if (optional) return null;
    throw new Error(`Network error while loading ${relative}`);
  }
  if (!response.ok) {
    if (optional && response.status === 404) return null;
    throw new Error(`Could not load ${relative} (${response.status})`);
  }
  return response.json();
}

/* ---------- DOM helpers ---------- */

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key === 'text') el.textContent = String(value);
    else if (key === 'html') el.innerHTML = value; // only trusted static markup / sanitized SVG
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  appendChildren(el, children);
  return el;
}

export function appendChildren(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function setHTML(el, markup) {
  el.innerHTML = markup;
  return el;
}

export function onReady(fn) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
  else fn();
}

/* ---------- Trusted icon set (no external assets) ---------- */

const ICONS = {
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  pen: '<path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"/><path d="m13.5 7.5 3 3"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="m7 15 4-5 3 3 4-6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrowRight: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  arrowLeft: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  volume: '<path d="M5 10v4h3l4 3V7L8 10H5Z"/><path d="M15 9a4 4 0 0 1 0 6M17.5 6.5a8 8 0 0 1 0 11"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.4 3 7.6 7.5 9.5 4.5-1.9 7.5-5.1 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  download: '<path d="M12 4v11m-4-4 4 4 4-4M5 20h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
  logout: '<path d="M10 5H5v14h5M14 8l4 4-4 4M8 12h10"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  test: '<path d="M8 4h8M9 4v5l-4 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-4-9V4"/><path d="M7.5 14h9"/>',
  home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/>',
  note: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  speaker: '<path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M16 8.5a5 5 0 0 1 0 7"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
};

export function icon(name, size = 20) {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

export function iconEl(name, size = 20) {
  const span = document.createElement('span');
  span.className = 'icon-wrap';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = icon(name, size);
  return span;
}

/* ---------- Small UI copy dictionary (lesson strings come from each i18n bundle) ---------- */

const CHROME = {
  skip: { en: 'Skip to content', hi: 'मुख्य सामग्री पर जाएँ', 'hi-Latn': 'Seedha content par jaayein' },
  home: { en: 'Home', hi: 'होम', 'hi-Latn': 'Home' },
  learn: { en: 'Lessons', hi: 'पाठ', 'hi-Latn': 'Lessons' },
  practice: { en: 'Practice', hi: 'अभ्यास', 'hi-Latn': 'Practice' },
  speaking: { en: 'Speaking', hi: 'वाचन', 'hi-Latn': 'Speaking' },
  tests: { en: 'Tests', hi: 'टेस्ट', 'hi-Latn': 'Tests' },
  progress: { en: 'Progress', hi: 'प्रगति', 'hi-Latn': 'Progress' },
  settings: { en: 'Settings', hi: 'सेटिंग्स', 'hi-Latn': 'Settings' },
  signIn: { en: 'Sign in', hi: 'साइन इन', 'hi-Latn': 'Sign in' },
  signOut: { en: 'Sign out', hi: 'साइन आउट', 'hi-Latn': 'Sign out' },
  account: { en: 'Account', hi: 'खाता', 'hi-Latn': 'Account' },
  studio: { en: 'Study desk', hi: 'अध्ययन डेस्क', 'hi-Latn': 'Study desk' },
  more: { en: 'More', hi: 'और', 'hi-Latn': 'Aur' },
  menu: { en: 'Menu', hi: 'मेन्यू', 'hi-Latn': 'Menu' },
  close: { en: 'Close', hi: 'बंद करें', 'hi-Latn': 'Band karein' },
  contents: { en: 'On this page', hi: 'इस पृष्ठ पर', 'hi-Latn': 'Is page par' },
  recap: { en: 'A quick recap of this section', hi: 'इस भाग का संक्षिप्त सार', 'hi-Latn': 'Is bhaag ka quick recap' },
  showSteps: { en: 'Show the worked steps', hi: 'हल के चरण देखें', 'hi-Latn': 'Solved steps dekhein' },
  hideSteps: { en: 'Hide the worked steps', hi: 'हल के चरण छिपाएँ', 'hi-Latn': 'Steps chhupayein' },
  reveal: { en: 'Walk through the thought experiment', hi: 'विचार-प्रयोग पर चलें', 'hi-Latn': 'Soch ka experiment dekhein' },
  hideReveal: { en: 'Hide the thought experiment', hi: 'विचार-प्रयोग छिपाएँ', 'hi-Latn': 'Experiment chhupayein' },
  tryIt: { en: 'Try it', hi: 'आज़माएँ', 'hi-Latn': 'Try karein' },
  listen: { en: 'Listen', hi: 'सुनें', 'hi-Latn': 'Sunein' },
  stop: { en: 'Stop audio', hi: 'ऑडियो रोकें', 'hi-Latn': 'Audio rokein' },
  readAloud: { en: 'Read-aloud', hi: 'पढ़कर सुनें', 'hi-Latn': 'Padhkar sunein' },
  noAudio: { en: 'Read-aloud is not published for this chapter.', hi: 'इस अध्याय के लिए ऑडियो अभी उपलब्ध नहीं है।', 'hi-Latn': 'Is chapter ke liye audio abhi publish nahi hua.' },
  sources: { en: 'Sources', hi: 'स्रोत', 'hi-Latn': 'Sources' },
  report: { en: 'Report an issue', hi: 'समस्या बताएँ', 'hi-Latn': 'Issue report karein' },
  previous: { en: 'Previous lesson', hi: 'पिछला पाठ', 'hi-Latn': 'Pichhla lesson' },
  next: { en: 'Next lesson', hi: 'अगला पाठ', 'hi-Latn': 'Agla lesson' },
  onThisDevice: { en: 'Saved in this browser only', hi: 'केवल इस ब्राउज़र में सहेजा गया', 'hi-Latn': 'Sirf is browser mein saved' },
  correct: { en: 'Correct', hi: 'सही', 'hi-Latn': 'Sahi' },
  notYet: { en: 'Not yet', hi: 'अभी नहीं', 'hi-Latn': 'Abhi nahi' },
  tryAgain: { en: 'Try again', hi: 'फिर कोशिश करें', 'hi-Latn': 'Phir koshish karein' },
  showExplanation: { en: 'Show the explanation', hi: 'व्याख्या देखें', 'hi-Latn': 'Explanation dekhein' },
  hideExplanation: { en: 'Hide the explanation', hi: 'व्याख्या छिपाएँ', 'hi-Latn': 'Explanation chhupayein' },
  chooseOption: { en: 'Choose one option first.', hi: 'पहले एक विकल्प चुनें।', 'hi-Latn': 'Pehle ek option chunein.' },
  enterNumber: { en: 'Enter a number, like 12 or 12.5.', hi: 'संख्या दर्ज करें, जैसे 12 या 12.5।', 'hi-Latn': 'Ek number daalein, jaise 12 ya 12.5.' },
  check: { en: 'Check answer', hi: 'उत्तर जाँचें', 'hi-Latn': 'Answer check karein' },
  yourAnswer: { en: 'Your answer', hi: 'आपका उत्तर', 'hi-Latn': 'Aapka answer' },
  explain: { en: 'Why this is so', hi: 'यह ऐसा क्यों है', 'hi-Latn': 'Yeh aisa kyon hai' },
  explore: { en: 'Explore the simulation', hi: 'सिम्युलेशन जाँचें', 'hi-Latn': 'Simulation try karein' },
  reset: { en: 'Reset', hi: 'रीसेट', 'hi-Latn': 'Reset' },
  backToLessons: { en: 'All lessons', hi: 'सभी पाठ', 'hi-Latn': 'Saare lessons' },
  lessonProgress: { en: 'Your progress in this chapter', hi: 'इस अध्याय में आपकी प्रगति', 'hi-Latn': 'Is chapter mein aapki progress' },
  checkProgress: { en: 'checks answered correctly', hi: 'जाँच सही उत्तर दिए', 'hi-Latn': 'checks sahi hue' },
  studyTools: { en: 'Study tools', hi: 'अध्ययन साधन', 'hi-Latn': 'Study tools' },
  offDeviceNote: { en: 'Answers and reading position are kept on this device until you sign in.', hi: 'साइन इन करने तक उत्तर और पढ़ने की जगह इसी डिवाइस पर रहते हैं।', 'hi-Latn': 'Sign in karne tak answers aur reading position isi device par rehte hain.' },
};

export function t(lang, key, fallback) {
  const entry = CHROME[key];
  if (!entry) return fallback ?? key;
  return entry[lang] ?? entry.en ?? fallback ?? key;
}

export function langName(lang) {
  if (lang === 'hi') return 'हिंदी';
  if (lang === 'hi-Latn') return 'Hinglish';
  return 'English';
}

export function langShort(lang) {
  if (lang === 'hi') return 'हिं';
  if (lang === 'hi-Latn') return 'Hing';
  return 'EN';
}

/* ---------- Persistent local state (device only) ---------- */

const STORE_KEY = 'zivon.circuit.v1';
const STORE_DEFAULTS = Object.freeze({
  version: 1,
  lang: 'en',
  lastLesson: null,
  checks: {},
  practice: {},
  speaking: {},
  lessonsSeen: {},
  ui: { textSize: 'normal', reduceMotion: 'auto' },
});

export function readStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return structuredClone(STORE_DEFAULTS);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(STORE_DEFAULTS),
      ...parsed,
      checks: { ...(parsed.checks || {}) },
      practice: { ...(parsed.practice || {}) },
      speaking: { ...(parsed.speaking || {}) },
      lessonsSeen: { ...(parsed.lessonsSeen || {}) },
      ui: { ...STORE_DEFAULTS.ui, ...(parsed.ui || {}) },
    };
  } catch (_error) {
    return structuredClone(STORE_DEFAULTS);
  }
}

export function writeStore(next) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch (_error) {
    /* Storage can be unavailable in private contexts; the page still works. */
  }
}

export function updateStore(mutator) {
  const next = readStore();
  mutator(next);
  writeStore(next);
  return next;
}

export function clearLocalStore() {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch (_error) {
    /* no-op when storage is unavailable */
  }
}

export function applyDisplayPreferences() {
  const store = readStore();
  const root = document.documentElement;
  root.dataset.textSize = store.ui.textSize === 'large' ? 'large' : 'normal';
  root.dataset.motion = store.ui.reduceMotion === 'reduce' ? 'reduce' : 'auto';
}

/* ---------- Routing ---------- */

export function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart = '', queryPart = ''] = raw.split('?');
  const segments = pathPart.split('/').filter(Boolean).map((part) => {
    try { return decodeURIComponent(part); } catch (_error) { return part; }
  });
  return { segments, query: new URLSearchParams(queryPart) };
}

export function routeHref(path, params = {}) {
  const clean = String(path).replace(/^#?\/?/, '');
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === '') continue;
    query.set(key, String(value));
  }
  const qs = query.toString();
  return `#/${clean}${qs ? `?${qs}` : ''}`;
}

export function navigate(path, params = {}, { replace = false } = {}) {
  const target = routeHref(path, params);
  if (replace) {
    history.replaceState(null, '', target);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = target;
  }
}

/* ---------- API transport (only active when a deployment attaches one) ---------- */

export function apiConfig() {
  const cfg = window.ZIVON_CONFIG;
  return cfg && typeof cfg === 'object' ? cfg : null;
}

export function apiEnabled() {
  const cfg = apiConfig();
  return Boolean(cfg && typeof cfg.apiBase === 'string');
}

export function apiUrl(path) {
  const cfg = apiConfig();
  const base = String(cfg?.apiBase || '').replace(/\/$/, '');
  return `${base}${path}`;
}

export class ApiProblem extends Error {
  constructor(code, { status = 0, messageKey = '', retryable = false, payload = null, offline = false } = {}) {
    super(code);
    this.name = 'ApiProblem';
    this.code = code;
    this.status = status;
    this.messageKey = messageKey;
    this.retryable = retryable;
    this.payload = payload;
    this.offline = offline;
  }
}

export const api = {
  session: null,

  async request(path, { method = 'GET', body, csrf = false, headers: extraHeaders = {} } = {}) {
    if (!apiEnabled()) {
      throw new ApiProblem('E-BACKEND-UNAVAILABLE', {
        offline: true,
        messageKey: 'error.service_unavailable',
      });
    }
    const cfg = apiConfig();
    const base = String(cfg.apiBase || '').replace(/\/$/, '');
    const headers = { Accept: 'application/json', ...extraHeaders };
    const init = { method, headers, credentials: 'include' };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    if (csrf) {
      const token = this.session?.csrf_token;
      if (token) headers['X-CSRF-Token'] = token;
    }
    let response;
    try {
      response = await fetch(`${base}${path}`, init);
    } catch (_error) {
      throw new ApiProblem('E-NETWORK', { offline: true, retryable: true, messageKey: 'error.service_unavailable' });
    }
    const contentType = response.headers.get('content-type') || '';
    let payload = null;
    if (response.status !== 204 && contentType.includes('json')) {
      try { payload = await response.json(); } catch (_error) { payload = null; }
    }
    if (!response.ok) {
      if (!payload || typeof payload !== 'object' || !payload.code) {
        throw new ApiProblem('E-BACKEND-UNAVAILABLE', {
          status: response.status,
          offline: response.status === 404 || response.status >= 500,
          retryable: response.status >= 500,
          messageKey: 'error.service_unavailable',
        });
      }
      throw new ApiProblem(payload.code, {
        status: response.status,
        messageKey: payload.message_key || '',
        retryable: Boolean(payload.retryable),
        payload,
      });
    }
    return payload;
  },

  async refreshSession() {
    if (!apiEnabled()) {
      this.session = { authenticated: false, user: null, csrf_token: null };
      return this.session;
    }
    const result = await this.request('/v1/auth/session');
    this.session = result;
    return result;
  },

  forgetSession() {
    this.session = { authenticated: false, user: null, csrf_token: null };
  },
};

export function describeApiProblem(problem) {
  if (!problem) return 'Something went wrong. Please try again.';
  if (problem.code === 'E-BACKEND-UNAVAILABLE' || problem.code === 'E-NETWORK') {
    return 'The Zivon account service is not connected to this frontend build. You can still read every lesson and use the on-device practice tools.';
  }
  const messages = {
    'E-AUTH-REQUIRED': 'Sign in to use this screen.',
    'E-AUTH-INVALID': 'That email and password did not match. Check them and try again.',
    'E-AUTH-CSRF': 'Your session needs a refresh. Reload the page and try again.',
    'E-EMAIL-UNVERIFIED': 'Verify your email before continuing.',
    'E-VALIDATION': 'Some details need attention. Check the fields and try again.',
    'E-CONFLICT': 'An account with that email already exists. Sign in instead.',
    'E-TOKEN-INVALID': 'That link or code is not valid. Request a fresh one.',
    'E-NOT-FOUND': 'We could not find that item.',
    'E-FORBIDDEN': 'You do not have access to that area.',
    'E-CONTENT-UNAVAILABLE': 'That content has not been published yet.',
    'E-QUOTA-EXHAUSTED': 'You have reached today’s limit. Try again tomorrow.',
    'E-PL-MODEL-DOWN': 'The teaching model is not configured on this deployment yet.',
    'E-PL-TURN-OPEN': 'This session has an open turn. Reload the session and try again.',
    'E-PL-TURN-CAP': 'This session has reached its turn limit. Start a new session.',
    'E-CONSENT-REQUIRED': 'Consent is required before this voice feature can start.',
    'E-RATE-LIMIT': 'Too many requests. Wait a moment and try again.',
  };
  if (messages[problem.code]) return messages[problem.code];
  if (problem.retryable) return 'The service had a temporary problem. Try again in a moment.';
  return 'The request could not be completed. Please try again.';
}

export function debounce(fn, ms = 150) {
  let timer = 0;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  };
}
