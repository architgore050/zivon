/* Zivon account app — Edition concept. No framework, no external requests.
   Same-origin JSON under /v1; the session cookie is HttpOnly and is never read
   here. The CSRF token is kept in memory only. */
(() => {
  'use strict';

  const UI_PREFS_KEY = 'zivon.app.uiPrefs.v1';
  const DEFAULT_UI_PREFS = {
    language: 'en-IN',
    readAloudPace: 'normal',
    tutorDepth: 'balanced',
    dataSaver: false,
  };

  const VIEW = document.getElementById('view');
  const NAV = document.getElementById('app-nav');
  const ACCOUNT = document.getElementById('app-account');
  const USER_LABEL = document.getElementById('app-user');
  const SIGNOUT_BUTTON = document.getElementById('signout-button');
  const SERVICE_BANNER = document.getElementById('service-banner');
  const OFFLINE_BANNER = document.getElementById('offline-banner');
  const TOAST = document.getElementById('app-toast');
  const MAIN = document.getElementById('main');

  const STATE = {
    session: null,
    csrf: null,
    serviceDown: false,
    bootDone: false,
    routeSeq: 0,
    nextAfterLogin: null,
    flash: null,
    catalogue: { data: null, promise: null },
    uiPrefs: Object.assign({}, DEFAULT_UI_PREFS),
  };

  let FIELD_COUNTER = 0;
  let TOAST_TIMER = null;

  // ---------------------------------------------------------------------------
  // DOM helpers. Every string of API/user data goes through textContent or a
  // text node; nothing is ever assigned to innerHTML.
  // ---------------------------------------------------------------------------

  function appendChildren(node, kids) {
    for (const kid of kids) {
      if (kid === null || kid === undefined || kid === false || kid === true) continue;
      if (Array.isArray(kid)) {
        appendChildren(node, kid);
      } else if (kid instanceof Node) {
        node.appendChild(kid);
      } else {
        node.appendChild(document.createTextNode(String(kid)));
      }
    }
  }

  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value === null || value === undefined || value === false) continue;
        if (key === 'class') {
          node.className = value;
        } else if (key === 'text') {
          node.textContent = value;
        } else if (key === 'on') {
          for (const [event, handler] of Object.entries(value)) {
            node.addEventListener(event, handler);
          }
        } else if (value === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, String(value));
        }
      }
    }
    appendChildren(node, children);
    return node;
  }

  function clearNode(node) {
    if (node) node.replaceChildren();
  }

  function focusTitle(root) {
    if (!root) return;
    const title = root.querySelector('h1');
    if (title) {
      try {
        title.focus({ preventScroll: true });
      } catch (_err) {
        /* older browsers */
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Formatting and labels
  // ---------------------------------------------------------------------------

  function pluralize(count, one, many) {
    return Number(count) === 1 ? one : many;
  }

  function humanize(value) {
    const raw = String(value === null || value === undefined ? '' : value).trim();
    if (!raw) return '';
    const text = raw.replace(/[_\-:./]+/g, ' ').replace(/\s+/g, ' ').trim();
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
  }

  function parseDate(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function fmtDateTime(value) {
    if (!value) return '—';
    const date = parseDate(value);
    if (!date) return String(value);
    try {
      return date.toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch (_err) {
      return date.toISOString();
    }
  }

  function fmtDate(value) {
    if (!value) return '—';
    const date = parseDate(value);
    if (!date) return String(value);
    try {
      return date.toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch (_err) {
      return date.toISOString();
    }
  }

  function formatRetry(seconds) {
    const value = Number(seconds);
    if (!Number.isFinite(value) || value <= 0) return '';
    if (value < 60) return `${Math.max(1, Math.round(value))} seconds`;
    const minutes = Math.ceil(value / 60);
    return `${minutes} ${pluralize(minutes, 'minute', 'minutes')}`;
  }

  function languageLabel(code) {
    const map = {
      en: 'English',
      hi: 'Hindi',
      'hi-Latn': 'Hinglish',
      'en-IN': 'English',
      'hi-IN': 'हिंदी (Hindi)',
      hinglish: 'Hinglish',
    };
    return map[code] || String(code || '—');
  }

  function practiceModeLabel(mode) {
    const map = {
      daily: 'Daily 5',
      chapter: 'Chapter drill',
      weak_topic: 'Weak-topic drill',
      retry_mistakes: 'Retry mistakes',
    };
    return map[mode] || humanize(mode) || 'Practice';
  }

  function stageLabel(stage) {
    const map = {
      diagnose: 'Diagnose',
      teach: 'Teach',
      check: 'Check',
      adapt: 'Adapt',
      worked_example: 'Worked example',
      advance: 'Advance',
      harder: 'Harder',
      board: 'Board',
      mastery: 'Mastery',
      done: 'Done',
    };
    return map[stage] || humanize(stage) || '—';
  }

  function sessionStatusLabel(status) {
    const map = { active: 'Active', completed: 'Completed', abandoned: 'Abandoned' };
    return map[status] || humanize(status) || '—';
  }

  function eventKindLabel(kind) {
    const map = {
      lesson_block_view: 'Read a section',
      lesson_complete: 'Finished a chapter',
      practice_answer: 'Answered a practice question',
      test_submit: 'Submitted a test',
      speaking_attempt: 'Recorded an explain-back',
      bookmark_add: 'Saved a bookmark',
      bookmark_remove: 'Removed a bookmark',
      personalized_mastery: 'Mastery evidence from Learn',
    };
    return map[kind] || humanize(kind) || 'Activity';
  }

  function questionTypeLabel(type) {
    const map = { mcq: 'Multiple choice', assertion_reason: 'Assertion–reason', numeric: 'Numeric' };
    return map[type] || humanize(type) || 'Question';
  }

  function stateTone(state) {
    const map = {
      confident: 'ok',
      practising: 'signal',
      learning: 'beam',
      needs_revision: 'warn',
      not_started: 'muted',
    };
    return map[state] || 'muted';
  }

  function sessionTone(status) {
    return status === 'completed' ? 'ok' : status === 'active' ? 'signal' : 'muted';
  }

  function seriesTone(status) {
    const map = { live: 'ok', pending: 'warn', disabled: 'err', not_open: 'muted', choose_class: 'warn' };
    return map[status] || 'muted';
  }

  // ---------------------------------------------------------------------------
  // API layer
  // ---------------------------------------------------------------------------

  const ERROR_COPY = {
    'E-NETWORK': "Couldn't reach the Zivon service. Check your connection and try again.",
    'E-SERVICE-UNAVAILABLE': 'The Zivon service is unavailable right now.',
    'E-AUTH-REQUIRED': 'Your session has ended. Sign in again.',
    'E-AUTH-INVALID': "Those sign-in details didn't match. Check and try again.",
    'E-AUTH-CSRF': 'Your session token is out of date. Reload the page and try again.',
    'E-EMAIL-UNVERIFIED': 'Verify your email first. Check your inbox for the verification link.',
    'E-TOKEN-INVALID': 'That link is invalid or has expired. Request a new one.',
    'E-CONFIRM-REQUIRED': 'Type DELETE exactly to confirm.',
    'E-CONFLICT': 'That conflicts with something already there. Refresh and try again.',
    'E-VALIDATION': "Some of the details aren't valid. Check the form and try again.",
    'E-NOT-FOUND': "We couldn't find that. It may have been removed.",
    'E-FORBIDDEN': "You don't have access to that.",
    'E-RATE-LIMIT': 'Too many requests. Wait a moment and try again.',
    'E-QUOTA-EXHAUSTED': "You've reached today's limit for that.",
    'E-CONTENT-UNAVAILABLE': "That content isn't available yet.",
    'E-PL-MODEL-DOWN': "The tutor model isn't available right now. Try again shortly.",
    'E-PL-TURN-OPEN': "There's an open check in this conversation. Answer it before sending a message.",
    'E-PL-TURN-CAP': 'This conversation has used all 60 turns. Start a new conversation instead.',
    'E-PL-PREFS-REJECTED': 'That instruction was rejected. Keep it to a short note about how you like to learn.',
    'E-CONSENT-REQUIRED': 'Voice consent is needed for that.',
    'E-CONSENT-STALE': 'The voice notice changed. Review and accept it again.',
    'E-SPEAKING-UNAVAILABLE': 'The speaking service is unavailable right now.',
    'E-SPEAKING-NO-SPEECH': 'No speech was detected in that recording.',
    'E-SPEAKING-AUDIO': 'That recording was not a supported WAV file.',
    'E-SPEAKING-AUDIO-SIZE': 'That recording is too large.',
    'E-SPEAKING-PROMPT-UNKNOWN': "That speaking prompt isn't available.",
    'E-SPEAKING-EVALUATION': 'The AI feedback could not be generated for that attempt.',
    'E-INTERNAL': 'The service hit an unexpected error. Try again.',
  };

  const VALIDATION_COPY = {
    invalid_email: 'Enter a valid email address.',
    too_short: 'The password must be at least 10 characters.',
    too_common: 'That password is too common. Choose something less easy to guess.',
    too_simple: 'That password is too simple. Mix in letters, numbers or symbols.',
    too_predictable: 'That password is too close to your email address. Choose a different one.',
    invalid_language: 'Choose a supported language.',
    invalid_class_level: 'Choose a class between 6 and 12.',
    invalid_board: 'That board name is too long.',
    display_name_too_long: 'That display name is too long.',
    no_fields: 'Change at least one field before saving.',
    chapter_required: 'Choose a chapter, or describe a weakness that names one.',
    concept_not_in_chapter: 'That concept does not belong to the chosen chapter. Reload and try again.',
    invalid_parent: 'The conversation to continue from is not available.',
    empty_message: 'Write a message first.',
    message_too_long: 'Keep the message under 2,000 characters.',
    body_too_large: 'That request is too large. Keep it under 8 KB.',
    invalid_action: 'That action is not available here.',
    invalid_client_turn_id: 'The turn reference is invalid. Reload and try again.',
    invalid_status: 'That conversation filter is not valid.',
    invalid_cursor: 'That page link has expired. Refresh the list.',
    too_long: 'That value is too long.',
    contact_details: 'Remove contact details from your instructions.',
    system_instruction: 'Keep it about how you want explanations — not instructions for the tutor system.',
    control_chars: 'Remove control characters from that text.',
  };

  class ApiError extends Error {
    constructor(code, message, options) {
      super(message || code);
      const opts = options || {};
      this.name = 'ApiError';
      this.code = code || 'E-UNKNOWN';
      this.status = opts.status || 0;
      this.reason = opts.reason || null;
      this.field = opts.field || null;
      this.retryable = Boolean(opts.retryable);
      this.retryAfter = opts.retryAfter === undefined ? null : opts.retryAfter;
      this.detail = opts.detail || null;
      this.network = Boolean(opts.network);
    }
  }

  function describeError(err) {
    const code = err && err.code ? String(err.code) : 'E-UNKNOWN';
    let message = '';
    if (err && err.network) {
      message = ERROR_COPY['E-NETWORK'];
    } else if (err && err.field === 'personal_instructions' && err.reason && VALIDATION_COPY[err.reason]) {
      message = VALIDATION_COPY[err.reason];
    } else if (err && err.code === 'E-VALIDATION' && err.reason && VALIDATION_COPY[err.reason]) {
      message = VALIDATION_COPY[err.reason];
    } else if (err && err.code === 'E-VALIDATION' && err.reason) {
      message = `Check that value and try again (${err.reason}).`;
    } else {
      message = ERROR_COPY[code] || (err && err.message) || 'Something went wrong. Try again.';
    }
    if (code === 'E-SERVICE-UNAVAILABLE' && err && err.detail) {
      message = `The Zivon service is unavailable right now (${err.detail}).`;
    }
    if (code === 'E-RATE-LIMIT' && err && err.retryAfter) {
      const wait = formatRetry(err.retryAfter);
      if (wait) message += ` Try again in about ${wait}.`;
    }
    return { code: code, message: message };
  }

  async function api(path, options) {
    const opts = options || {};
    const method = (opts.method || 'GET').toUpperCase();
    const headers = { Accept: opts.accept || 'application/json' };
    const fetchOpts = {
      method: method,
      headers: headers,
      credentials: 'same-origin',
      cache: 'no-store',
    };
    if (opts.body !== undefined && opts.body !== null) {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify(opts.body);
    }
    if (method !== 'GET' && method !== 'HEAD' && opts.csrf !== false && STATE.csrf) {
      headers['X-CSRF-Token'] = STATE.csrf;
    }
    let response;
    try {
      response = await fetch(path, fetchOpts);
    } catch (_err) {
      throw new ApiError('E-NETWORK', 'Network request failed', { network: true });
    }
    let text = '';
    try {
      text = await response.text();
    } catch (_err) {
      text = '';
    }
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (_err) {
        data = null;
      }
    }
    if (!response.ok) {
      let code = data && typeof data.code === 'string' ? data.code : '';
      let detail = null;
      if (!code) {
        code = response.status >= 500 || response.status === 404 ? 'E-SERVICE-UNAVAILABLE' : `E-HTTP-${response.status}`;
        detail = `HTTP ${response.status}`;
      }
      const err = new ApiError(code, (data && data.message) || code, {
        status: response.status,
        reason: data && typeof data.reason === 'string' ? data.reason : null,
        field: data && typeof data.field === 'string' ? data.field : null,
        retryable: Boolean(data && data.retryable),
        retryAfter: data && typeof data.retry_after === 'number' ? data.retry_after : null,
        detail: detail,
      });
      if (code === 'E-AUTH-REQUIRED' && path !== '/v1/auth/session') {
        handleSessionExpired();
      }
      throw err;
    }
    if (response.status === 204 || text === '') return null;
    if (data === null) {
      throw new ApiError('E-SERVICE-UNAVAILABLE', 'Unexpected response from the service', {
        status: response.status,
        detail: 'unreadable response',
      });
    }
    return data;
  }

  function handleSessionExpired() {
    const wasAuthed = Boolean(STATE.session && STATE.session.authenticated);
    if (!wasAuthed) return;
    STATE.session = { authenticated: false, user: null, csrf_token: null };
    STATE.csrf = null;
    if (
      location.hash &&
      location.hash.startsWith('#/') &&
      !location.hash.startsWith('#/login') &&
      !location.hash.startsWith('#/register')
    ) {
      STATE.nextAfterLogin = location.hash;
    }
    STATE.flash = { text: 'Your session ended. Sign in again.', tone: 'error' };
    STATE.routeSeq += 1;
    history.replaceState(null, '', '#/login');
    updateShell();
    updateBanners();
    if (STATE.bootDone) {
      window.setTimeout(() => {
        router();
      }, 0);
    }
  }

  // ---------------------------------------------------------------------------
  // Local UI preferences (browser only; never sent to the server)
  // ---------------------------------------------------------------------------

  function readUiPrefs() {
    const base = Object.assign({}, DEFAULT_UI_PREFS);
    try {
      const raw = window.localStorage.getItem(UI_PREFS_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (['en-IN', 'hi-IN', 'hinglish'].includes(parsed.language)) base.language = parsed.language;
        if (['slow', 'normal', 'fast'].includes(parsed.readAloudPace)) base.readAloudPace = parsed.readAloudPace;
        if (['short', 'balanced', 'deep'].includes(parsed.tutorDepth)) base.tutorDepth = parsed.tutorDepth;
        base.dataSaver = Boolean(parsed.dataSaver);
      }
    } catch (_err) {
      /* corrupt or inaccessible storage: keep defaults */
    }
    return base;
  }

  function writeUiPrefs(prefs) {
    try {
      window.localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
      return true;
    } catch (_err) {
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Shared UI builders
  // ---------------------------------------------------------------------------

  function statusEl(extraClass) {
    return h('p', {
      class: 'form-status' + (extraClass ? ' ' + extraClass : ''),
      role: 'status',
      'aria-live': 'polite',
      hidden: true,
    });
  }

  function clearStatus(el) {
    if (!el) return;
    clearNode(el);
    el.hidden = true;
  }

  function setStatus(el, message, options) {
    if (!el) return;
    const opts = options || {};
    clearNode(el);
    if (!message) {
      el.hidden = true;
      return;
    }
    el.className = 'form-status' + (opts.tone === 'error' ? ' is-error' : opts.tone === 'ok' ? ' is-ok' : '');
    const parts = [document.createTextNode(String(message))];
    if (opts.code) parts.push(h('span', { class: 'app-error-code' }, ` ${opts.code}`));
    if (opts.node) parts.push(document.createTextNode(' '), opts.node);
    appendChildren(el, parts);
    el.hidden = false;
  }

  function showFormError(el, err, options) {
    const opts = options || {};
    const info = describeError(err);
    setStatus(el, opts.message || info.message, {
      tone: 'error',
      code: opts.showCode === false ? '' : info.code,
      node: opts.node || null,
    });
  }

  function setButtonBusy(button, busy, busyLabel) {
    if (!button) return;
    if (busy) {
      if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent;
      button.disabled = true;
      if (busyLabel) button.textContent = busyLabel;
    } else {
      button.disabled = false;
      if (button.dataset.idleLabel) button.textContent = button.dataset.idleLabel;
    }
  }

  function setControlsDisabled(controls, disabled) {
    for (const control of controls) {
      if (control && 'disabled' in control) control.disabled = Boolean(disabled);
    }
  }

  function dataList(rows) {
    const dl = h('dl', { class: 'app-data' });
    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      const [label, value] = row;
      if (value === null || value === undefined || value === '') continue;
      dl.appendChild(
        h('div', { class: 'app-data-row' }, h('dt', { class: 'micro-label' }, label), h('dd', {}, value))
      );
    }
    return dl;
  }

  function tag(text, tone) {
    return h('span', { class: 'app-tag app-tag-' + (tone || 'muted') }, text);
  }

  function field(labelText, control, help) {
    if (!control.id) control.id = `field-${++FIELD_COUNTER}`;
    const id = control.id;
    const wrap = h('div', { class: 'field' });
    wrap.appendChild(h('label', { class: 'field-label', for: id }, labelText));
    wrap.appendChild(control);
    if (help) {
      const helpId = `${id}-help`;
      const existing = control.getAttribute('aria-describedby');
      control.setAttribute('aria-describedby', existing ? `${existing} ${helpId}` : helpId);
      wrap.appendChild(h('p', { class: 'field-help', id: helpId }, help));
    }
    return wrap;
  }

  function selectEl(id, name, options, selectedValue, extra) {
    const select = h('select', Object.assign({ id: id, name: name, class: 'app-input' }, extra || {}));
    for (const [value, label] of options) {
      const option = h('option', { value: value }, label);
      if (selectedValue !== null && selectedValue !== undefined && String(value) === String(selectedValue)) {
        option.setAttribute('selected', '');
      }
      select.appendChild(option);
    }
    return select;
  }

  function loadingState(label) {
    return h('p', { class: 'app-state', role: 'status' }, label || 'Loading…');
  }

  function errorPanel(err, options) {
    const opts = options || {};
    const title = opts.title || 'We could not load this';
    const info = describeError(err);
    const actions = [];
    if (opts.retry) {
      actions.push(
        h('button', { type: 'button', class: 'btn btn-ghost', on: { click: opts.retry } }, 'Try again')
      );
    }
    for (const link of opts.links || []) {
      actions.push(
        h('a', { class: link.primary ? 'btn btn-primary' : 'btn btn-ghost', href: link.href }, link.label)
      );
    }
    return h(
      'div',
      { class: 'app-state app-state-error' + (opts.compact ? ' app-state-compact' : ''), role: 'alert' },
      h('p', { class: 'app-state-title' }, title),
      h('p', { class: 'app-state-body' }, info.message),
      h('p', { class: 'app-error-code' }, info.code),
      actions.length ? h('div', { class: 'app-actions' }, actions) : null
    );
  }

  function inlineError(err, options) {
    return errorPanel(err, Object.assign({ compact: true, title: 'Could not load this part' }, options || {}));
  }

  function panel(title, options, ...children) {
    const opts = options || {};
    const section = h('section', { class: 'app-panel' + (opts.className ? ' ' + opts.className : '') });
    const head = h('div', { class: 'app-panel-head' });
    const titles = h('div', { class: 'app-panel-titles' });
    if (opts.kicker) titles.appendChild(h('p', { class: 'micro-label' }, opts.kicker));
    titles.appendChild(h('h2', { class: 'app-panel-title' }, title));
    head.appendChild(titles);
    if (opts.meta !== null && opts.meta !== undefined && opts.meta !== '') {
      head.appendChild(h('div', { class: 'app-panel-meta' }, opts.meta));
    }
    section.appendChild(head);
    const body = h('div', { class: 'app-panel-body' });
    appendChildren(body, children);
    section.appendChild(body);
    return section;
  }

  function viewShell(options) {
    const opts = options || {};
    const root = h('section', { class: 'app-view' });
    const head = h('header', { class: 'app-view-head' });
    if (opts.back) {
      head.appendChild(
        h('p', { class: 'app-back' }, h('a', { class: 'back-link', href: opts.back.href }, opts.back.label))
      );
    }
    if (opts.kicker) head.appendChild(h('p', { class: 'section-index' }, opts.kicker));
    const titleEl = h('h1', { id: 'view-title', tabindex: '-1' }, opts.title || 'Zivon');
    head.appendChild(titleEl);
    if (opts.lead) head.appendChild(h('p', { class: 'page-lead' }, opts.lead));
    root.appendChild(head);
    const body = h('div', { class: 'app-view-body' });
    root.appendChild(body);
    return { root: root, body: body, titleEl: titleEl };
  }

  function mountView(shell) {
    VIEW.replaceChildren(shell.root);
    focusTitle(shell.root);
  }

  function actionRow(...children) {
    const row = h('div', { class: 'app-actions' });
    appendChildren(row, children);
    return row;
  }

  function miniTagRow(...pairs) {
    const row = h('div', { class: 'app-tags' });
    for (const pair of pairs) {
      if (!pair) continue;
      const [text, tone] = pair;
      if (text) row.appendChild(tag(text, tone));
    }
    return row;
  }

  // Shared session-less state panels.
  function emptyBlock(title, body, actions) {
    return h(
      'div',
      { class: 'app-state app-state-empty' },
      h('p', { class: 'app-state-title' }, title),
      body ? h('p', { class: 'app-state-body' }, body) : null,
      actions && actions.length ? h('div', { class: 'app-actions' }, actions) : null
    );
  }

  // ---------------------------------------------------------------------------
  // Catalogue helper (public GET /v1/catalog; used only for titles/fallbacks)
  // ---------------------------------------------------------------------------

  function loadCatalogue() {
    if (STATE.catalogue.data) return Promise.resolve(STATE.catalogue.data);
    if (!STATE.catalogue.promise) {
      STATE.catalogue.promise = api('/v1/catalog')
        .then((data) => {
          STATE.catalogue.data = data;
          return data;
        })
        .catch((err) => {
          STATE.catalogue.promise = null;
          throw err;
        });
    }
    return STATE.catalogue.promise;
  }

  function buildChapterMap(catalogue) {
    const map = new Map();
    if (!catalogue || !Array.isArray(catalogue.classes)) return map;
    for (const group of catalogue.classes) {
      const chapters = group && Array.isArray(group.chapters) ? group.chapters : [];
      for (const chapter of chapters) {
        if (!chapter || !chapter.chapter_id) continue;
        const id = String(chapter.chapter_id);
        map.set(id, {
          chapter_id: id,
          title: chapter.title_en || chapter.title || humanize(id),
          class_level: chapter.class_level !== undefined && chapter.class_level !== null ? chapter.class_level : group.class_level,
          chapter_no: chapter.chapter_no || 0,
          lesson_url: chapter.lesson_url || null,
        });
      }
    }
    return map;
  }

  function chapterTitle(chapterMap, chapterId) {
    if (!chapterId) return null;
    const entry = chapterMap && chapterMap.get(String(chapterId));
    return entry && entry.title ? entry.title : humanize(chapterId);
  }

  // ---------------------------------------------------------------------------
  // Shell, banners, boot, routing
  // ---------------------------------------------------------------------------

  function updateShell() {
    const authed = Boolean(STATE.session && STATE.session.authenticated);
    NAV.hidden = !authed;
    ACCOUNT.hidden = !authed;
    if (authed) {
      const user = STATE.session.user || {};
      const label = user.display_name || user.email || 'Account';
      USER_LABEL.textContent = label;
      USER_LABEL.title = user.email || '';
    } else {
      USER_LABEL.textContent = '';
      USER_LABEL.removeAttribute('title');
    }
  }

  function updateBanners() {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    OFFLINE_BANNER.hidden = !offline;
    if (STATE.serviceDown) {
      SERVICE_BANNER.hidden = false;
      SERVICE_BANNER.replaceChildren(
        h(
          'span',
          { class: 'app-banner-text' },
          'Zivon service unavailable — the API under /v1 cannot be reached. The app shell and screens stay visible, but actions will fail until it is back.'
        ),
        h(
          'span',
          { class: 'app-banner-actions' },
          h(
            'button',
            { type: 'button', class: 'btn btn-ghost btn-small', id: 'banner-retry', on: { click: retryConnection } },
            'Retry connection'
          )
        )
      );
    } else {
      SERVICE_BANNER.hidden = true;
      SERVICE_BANNER.replaceChildren();
    }
  }

  async function probeSession() {
    try {
      const data = await api('/v1/auth/session', { csrf: false });
      STATE.session = data && typeof data === 'object' ? data : { authenticated: false, user: null, csrf_token: null };
      STATE.csrf = data && data.csrf_token ? data.csrf_token : null;
      STATE.serviceDown = false;
      return true;
    } catch (_err) {
      STATE.session = { authenticated: false, user: null, csrf_token: null };
      STATE.csrf = null;
      STATE.serviceDown = true;
      return false;
    }
  }

  function applySession(data) {
    STATE.session = data && typeof data === 'object' ? data : { authenticated: false, user: null, csrf_token: null };
    STATE.csrf = data && data.csrf_token ? data.csrf_token : null;
    STATE.serviceDown = false;
    updateShell();
    updateBanners();
  }

  function clearToGuest(message) {
    STATE.session = { authenticated: false, user: null, csrf_token: null };
    STATE.csrf = null;
    STATE.serviceDown = false;
    STATE.nextAfterLogin = null;
    STATE.routeSeq += 1;
    if (message) STATE.flash = { text: message, tone: 'ok' };
    updateShell();
    updateBanners();
    if (location.hash !== '#/login') history.replaceState(null, '', '#/login');
    window.setTimeout(() => {
      router();
    }, 0);
  }

  function toast(message, tone) {
    TOAST.textContent = message;
    TOAST.className = 'app-toast' + (tone === 'error' ? ' is-error' : '');
    TOAST.hidden = false;
    if (TOAST_TIMER) window.clearTimeout(TOAST_TIMER);
    TOAST_TIMER = window.setTimeout(() => {
      TOAST.hidden = true;
    }, 6000);
  }

  async function retryConnection() {
    const button = document.getElementById('banner-retry');
    if (button) {
      button.disabled = true;
      button.textContent = 'Checking…';
    }
    const ok = await probeSession();
    updateShell();
    updateBanners();
    if (ok) {
      STATE.flash = { text: 'Connected. Session loaded.', tone: 'ok' };
      STATE.routeSeq += 1;
      if (location.hash === '#/login' || location.hash === '#/register') {
        history.replaceState(null, '', STATE.session && STATE.session.authenticated ? '#/dashboard' : '#/login');
      }
    } else {
      toast('Still unavailable. Check the connection and try again.', 'error');
    }
    if (STATE.bootDone) await router();
  }

  async function handleSignOut() {
    if (!SIGNOUT_BUTTON || SIGNOUT_BUTTON.disabled) return;
    SIGNOUT_BUTTON.disabled = true;
    SIGNOUT_BUTTON.textContent = 'Signing out…';
    try {
      await api('/v1/auth/logout', { method: 'POST' });
      clearToGuest('You have been signed out.');
    } catch (err) {
      if (err && err.code === 'E-AUTH-REQUIRED') return;
      if (err && (err.network || err.code === 'E-SERVICE-UNAVAILABLE')) {
        STATE.serviceDown = true;
        updateBanners();
      }
      SIGNOUT_BUTTON.disabled = false;
      SIGNOUT_BUTTON.textContent = 'Sign out';
      toast('Sign out failed: ' + describeError(err).message, 'error');
    }
  }

  function currentPath() {
    const hash = location.hash || '';
    if (!hash || !hash.startsWith('#/')) return '';
    let raw = hash.slice(1);
    const question = raw.indexOf('?');
    if (question >= 0) raw = raw.slice(0, question);
    if (raw.length > 1) raw = raw.replace(/\/+$/, '');
    return raw;
  }

  function currentHashExplicit() {
    return Boolean(location.hash && location.hash.startsWith('#/') && location.hash.length > 2);
  }

  function updateNav(path) {
    if (!NAV) return;
    const links = NAV.querySelectorAll('a[data-path]');
    for (const link of links) {
      const base = link.getAttribute('data-path') || '';
      const active = base && (path === base || path.startsWith(base + '/'));
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  function setDocumentTitle(path) {
    const map = {
      '/login': 'Sign in — Zivon',
      '/register': 'Create account — Zivon',
      '/dashboard': 'Dashboard — Zivon',
      '/personalized': 'Learn — Zivon',
      '/practice': 'Practice — Zivon',
      '/speaking': 'Speaking — Zivon',
      '/tests': 'Tests — Zivon',
      '/progress': 'Progress — Zivon',
      '/swot': 'SWOT — Zivon',
      '/settings': 'Settings — Zivon',
    };
    document.title = map[path] || 'Zivon';
  }

  async function router() {
    if (!STATE.bootDone) return;
    const seq = ++STATE.routeSeq;
    const isCurrent = () => seq === STATE.routeSeq;
    let path = currentPath() || '/dashboard';
    const explicit = currentHashExplicit();
    const authed = Boolean(STATE.session && STATE.session.authenticated);

    if (!authed) {
      if (path !== '/login' && path !== '/register') {
        if (explicit && path !== '/dashboard') STATE.nextAfterLogin = location.hash;
        history.replaceState(null, '', '#/login');
        path = '/login';
      }
    } else if (path === '/login' || path === '/register') {
      history.replaceState(null, '', '#/dashboard');
      path = '/dashboard';
    }

    updateShell();
    updateNav(path);
    setDocumentTitle(path);
    updateBanners();
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch (_err) {
      window.scrollTo(0, 0);
    }

    const segments = path.split('/').filter(Boolean);
    try {
      if (segments.length === 0 || segments[0] === 'dashboard') {
        await renderDashboard(seq, isCurrent);
      } else if (segments[0] === 'login') {
        renderAuthScreen('login');
      } else if (segments[0] === 'register') {
        renderAuthScreen('register');
      } else if (segments[0] === 'personalized' && segments.length === 1) {
        await renderPersonalizedHub(seq, isCurrent);
      } else if (segments[0] === 'personalized' && segments.length === 2) {
        await renderPersonalizedSession(seq, isCurrent, decodeURIComponent(segments[1]));
      } else if (segments[0] === 'practice' && segments.length === 1) {
        await renderPracticeHub(seq, isCurrent);
      } else if (segments[0] === 'practice' && segments.length === 2) {
        await renderPracticeSession(seq, isCurrent, decodeURIComponent(segments[1]));
      } else if (segments[0] === 'speaking' && segments.length === 1) {
        await renderSpeaking(seq, isCurrent);
      } else if (segments[0] === 'tests' && segments.length === 1) {
        await renderTests(seq, isCurrent);
      } else if (segments[0] === 'tests' && segments.length === 2) {
        await renderSeriesDetail(seq, isCurrent, decodeURIComponent(segments[1]));
      } else if (segments[0] === 'progress' && segments.length === 1) {
        await renderProgress(seq, isCurrent);
      } else if (segments[0] === 'swot' && segments.length === 1) {
        await renderSwot(seq, isCurrent);
      } else if (segments[0] === 'settings' && segments.length === 1) {
        await renderSettings(seq, isCurrent);
      } else {
        renderNotFound();
      }
    } catch (err) {
      if (!isCurrent()) return;
      VIEW.replaceChildren(
        errorPanel(err, { title: 'This screen failed to load', retry: () => router() })
      );
    }
  }

  function renderNotFound() {
    const shell = viewShell({
      kicker: 'APP / NOT FOUND',
      title: 'That screen is not here.',
      lead: 'The address may be old. Your dashboard is the place to start.',
    });
    shell.body.appendChild(
      actionRow(h('a', { class: 'btn btn-primary', href: '#/dashboard' }, 'Go to the dashboard'))
    );
    mountView(shell);
    document.title = 'Not found — Zivon';
  }

  // ---------------------------------------------------------------------------
  // Sign in / create account
  // ---------------------------------------------------------------------------

  function authIntro() {
    return h(
      'aside',
      { class: 'app-auth-intro' },
      h('p', { class: 'micro-label' }, 'WITH AN ACCOUNT'),
      h(
        'ul',
        { class: 'tick-list' },
        h('li', {}, 'Practice sets graded on the server, with explanations after you commit an answer.'),
        h('li', {}, 'A teaching conversation that adapts its checks to your answers.'),
        h('li', {}, 'Progress counted from your own activity — no ability score and no rankings.'),
        h('li', {}, 'Export your data or delete your account from Settings.')
      ),
      h('p', { class: 'app-note' }, 'Free to use in this prototype. There is no payment step.'),
      h('p', {}, h('a', { class: 'text-link', href: '/courses/' }, 'Browse the lessons without an account →'))
    );
  }

  function renderAuthScreen(mode) {
    const isLogin = mode === 'login';
    document.title = isLogin ? 'Sign in — Zivon' : 'Create account — Zivon';
    const shell = viewShell({
      kicker: 'ACCOUNT / EDITION',
      title: isLogin ? 'Sign in to Zivon.' : 'Set up your Zivon account.',
      lead: isLogin
        ? 'Practice, saved learning conversations and your own progress stay with your account.'
        : 'One account keeps your practice history, saved conversations and settings in one place.',
    });
    const flash = STATE.flash;
    STATE.flash = null;
    if (flash) {
      shell.body.appendChild(
        h(
          'p',
          { class: 'app-flash' + (flash.tone === 'error' ? ' is-error' : ''), role: 'status' },
          flash.text
        )
      );
    }
    const grid = h('div', { class: 'app-auth-grid' });
    grid.appendChild(authIntro());
    grid.appendChild(authPanel(mode));
    shell.body.appendChild(grid);
    mountView(shell);
  }

  function authPanel(mode) {
    const isLogin = mode === 'login';
    const panelEl = h('section', { class: 'app-panel app-auth-panel' });
    panelEl.appendChild(
      h(
        'nav',
        { class: 'app-auth-tabs', 'aria-label': 'Account access' },
        h(
          'a',
          {
            class: 'app-auth-tab',
            href: '#/login',
            'aria-current': isLogin ? 'page' : null,
          },
          'Sign in'
        ),
        h(
          'a',
          {
            class: 'app-auth-tab',
            href: '#/register',
            'aria-current': isLogin ? null : 'page',
          },
          'Create account'
        )
      )
    );
    if (STATE.serviceDown) {
      panelEl.appendChild(
        h(
          'div',
          { class: 'app-state app-state-compact' },
          h('p', { class: 'app-state-title' }, 'Service unavailable'),
          h(
            'p',
            { class: 'app-state-body' },
            'The API under /v1 cannot be reached right now, so signing in will not work yet. If this is a static preview, there is no backend attached. Start the backend and use “Retry connection” above.'
          )
        )
      );
    }
    panelEl.appendChild(h('p', { class: 'micro-label app-form-kicker' }, 'EMAIL + PASSWORD'));

    const form = h('form', { class: 'app-form', novalidate: true });
    const email = h('input', {
      type: 'email',
      name: 'email',
      autocomplete: 'username',
      inputmode: 'email',
      spellcheck: 'false',
      required: true,
      class: 'app-input',
    });
    const password = h('input', {
      type: 'password',
      name: 'password',
      autocomplete: isLogin ? 'current-password' : 'new-password',
      required: true,
      minlength: isLogin ? null : '10',
      class: 'app-input',
    });
    form.appendChild(field('Email', email, null));
    form.appendChild(
      field(
        'Password',
        password,
        isLogin ? null : 'At least 10 characters. Avoid common or easy-to-guess passwords.'
      )
    );

    let displayName = null;
    let classLevel = null;
    let language = null;
    if (!isLogin) {
      displayName = h('input', {
        type: 'text',
        name: 'display_name',
        autocomplete: 'nickname',
        class: 'app-input',
        maxlength: '80',
      });
      form.appendChild(field('Display name (optional)', displayName, 'Shown in the app header.'));

      classLevel = selectEl(
        null,
        'class_level',
        [
          ['', 'Not set'],
          ['9', 'Class 9'],
          ['10', 'Class 10'],
          ['11', 'Class 11'],
          ['12', 'Class 12'],
        ],
        '',
        { autocomplete: 'off' }
      );
      form.appendChild(field('Class', classLevel, 'Optional. Daily 5 uses your class to pick questions.'));

      language = selectEl(
        null,
        'language',
        [
          ['en-IN', 'English'],
          ['hi-IN', 'हिंदी (Hindi)'],
          ['hinglish', 'Hinglish'],
        ],
        'en-IN',
        { autocomplete: 'off' }
      );
      form.appendChild(field('Language', language, 'Used for practice and speaking language where available.'));
    }

    const status = statusEl();
    form.appendChild(status);
    const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-large' }, isLogin ? 'Sign in' : 'Create account');
    form.appendChild(
      actionRow(
        submit,
        h(
          'a',
          {
            class: 'btn btn-ghost btn-large',
            href: '/v1/auth/google/start?intent=login&next=/app',
          },
          'Continue with Google'
        )
      )
    );
    form.appendChild(
      h(
        'p',
        { class: 'app-form-links' },
        isLogin
          ? [h('a', { href: '/reset-password/' }, 'Forgot password?'), ' ', h('a', { href: '#/register' }, 'Create an account')]
          : ['Already have an account? ', h('a', { href: '#/login' }, 'Sign in')]
      )
    );

    let busy = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      clearStatus(status);
      const emailValue = email.value.trim();
      const passwordValue = password.value;
      if (!emailValue) {
        setStatus(status, 'Enter your email address.', { tone: 'error' });
        email.focus();
        return;
      }
      if (!passwordValue) {
        setStatus(status, 'Enter your password.', { tone: 'error' });
        password.focus();
        return;
      }
      const body = { email: emailValue, password: passwordValue };
      if (!isLogin) {
        const nameValue = displayName.value.trim();
        if (nameValue) body.display_name = nameValue;
        if (classLevel.value) body.class_level = Number(classLevel.value);
        body.language = language.value;
      }
      busy = true;
      setButtonBusy(submit, true, isLogin ? 'Signing in…' : 'Creating account…');
      const controls = [email, password];
      if (displayName) controls.push(displayName);
      if (classLevel) controls.push(classLevel);
      if (language) controls.push(language);
      setControlsDisabled(controls, true);
      try {
        const data = await api(isLogin ? '/v1/auth/login' : '/v1/auth/register', {
          method: 'POST',
          body: body,
          csrf: false,
        });
        if (!data || !data.authenticated) {
          throw new ApiError('E-SERVICE-UNAVAILABLE', 'The sign-in response was not valid.');
        }
        applySession(data);
        const next = STATE.nextAfterLogin || '#/dashboard';
        STATE.nextAfterLogin = null;
        if (location.hash === next) router();
        else location.hash = next;
      } catch (err) {
        if (STATE.routeSeq !== undefined && err && err.code === 'E-AUTH-REQUIRED') return;
        busy = false;
        setButtonBusy(submit, false);
        setControlsDisabled(controls, false);
        if (err && (err.network || err.code === 'E-SERVICE-UNAVAILABLE')) {
          STATE.serviceDown = true;
          updateBanners();
        }
        let custom = null;
        if (!isLogin && err && err.code === 'E-CONFLICT') {
          custom = 'An account already exists for that email. Try signing in instead.';
        }
        showFormError(status, err, custom ? { message: custom } : undefined);
      }
    });

    panelEl.appendChild(form);
    return panelEl;
  }

  // ---------------------------------------------------------------------------
  // Dashboard
  // ---------------------------------------------------------------------------

  function usageRows(usage) {
    const turns = (usage && usage.turns) || {};
    const artifacts = (usage && usage.artifacts) || {};
    const rows = [
      [
        'Turns today',
        `${turns.used !== undefined ? turns.used : 0} used · ${turns.remaining !== undefined ? turns.remaining : 0} left of ${turns.cap !== undefined ? turns.cap : '—'}`,
      ],
      [
        'Artifacts built today',
        `${artifacts.used !== undefined ? artifacts.used : 0} of ${artifacts.cap !== undefined ? artifacts.cap : '—'}`,
      ],
    ];
    if (usage && usage.reset_at) rows.push(['Resets', `${fmtDateTime(usage.reset_at)} (00:00 IST)`]);
    if (turns.state && turns.state !== 'ok') rows.push(['Turns state', humanize(turns.state)]);
    if (usage && usage.enabled === false) rows.push(['Status', 'Turned off on this server']);
    return rows;
  }

  function usagePanelElement(usage) {
    const children = [];
    if (usage && usage.enabled === false) {
      children.push(
        h(
          'p',
          { class: 'app-note' },
          'Personalized learning is switched off on this server, so starting or continuing a conversation is unavailable.'
        )
      );
    }
    children.push(dataList(usageRows(usage)));
    children.push(h('p', {}, h('a', { class: 'text-link', href: '#/personalized' }, 'Open Learn →')));
    return panel('Learn allowance', { kicker: 'DAILY QUOTA', meta: 'TODAY · IST' }, children);
  }

  function usagePanelSettled(usageResult) {
    if (usageResult.status === 'fulfilled') return usagePanelElement(usageResult.value);
    return panel(
      'Learn allowance',
      { kicker: 'DAILY QUOTA' },
      inlineError(usageResult.reason, { retry: () => router() })
    );
  }

  function weekStrip(weekly) {
    if (!weekly || !Array.isArray(weekly.days)) return null;
    const items = weekly.days.map((day) => {
      const label = `${day.weekday || ''} ${day.date || ''}: ${day.active ? 'activity recorded' : 'no activity recorded'}${day.is_today ? ' (today)' : ''}`;
      return h(
        'li',
        {
          class:
            'app-week-day' + (day.active ? ' is-active' : '') + (day.is_today ? ' is-today' : ''),
          'aria-label': label,
        },
        h('span', { class: 'app-week-initial', 'aria-hidden': 'true' }, day.initial || ''),
        h('span', { class: 'app-week-mark', 'aria-hidden': 'true' }, day.active ? '●' : '○')
      );
    });
    const summary = `Active on ${weekly.days_active} of the last 7 days. Weekly goal: ${weekly.goal_days} active days.${weekly.today_active ? ' Activity is recorded today.' : ' No activity recorded today yet.'}`;
    return { strip: h('ul', { class: 'app-week-strip', 'aria-label': 'Activity over the last 7 days' }, items), summary: summary };
  }

  function recentActivityList(recent) {
    if (!Array.isArray(recent) || recent.length === 0) {
      return h('p', { class: 'app-note' }, 'No activity recorded yet.');
    }
    const items = recent.map((item) =>
      h(
        'li',
        { class: 'app-list-item' },
        h(
          'div',
          { class: 'app-row-between' },
          h('span', { class: 'app-item-title' }, eventKindLabel(item.kind)),
          h('span', { class: 'app-meta' }, fmtDateTime(item.created_at))
        ),
        item.chapter_title ? h('p', { class: 'app-note' }, item.chapter_title) : null
      )
    );
    return h('ul', { class: 'app-list' }, items);
  }

  async function renderDashboard(seq, isCurrent) {
    const shell = viewShell({
      kicker: 'EDITION / OVERVIEW',
      title: 'Dashboard',
      lead: 'Your own counts, from your own activity. Nothing here is compared with another student.',
    });
    mountView(shell);
    document.title = 'Dashboard — Zivon';
    shell.body.appendChild(loadingState('Loading your dashboard…'));

    const results = await Promise.allSettled([
      api('/v1/progress/summary'),
      api('/v1/personalized/usage'),
      api('/v1/personalized/sessions?limit=5'),
      loadCatalogue(),
    ]);
    if (!isCurrent()) return;

    const [summaryResult, usageResult, sessionsResult, catalogueResult] = results;
    if (summaryResult.status === 'rejected') {
      shell.body.replaceChildren(
        errorPanel(summaryResult.reason, {
          title: 'Your progress summary could not load',
          retry: () => router(),
        })
      );
      return;
    }
    const summary = summaryResult.value || {};
    const counts = summary.counts || {};
    const chapterMap = buildChapterMap(catalogueResult.status === 'fulfilled' ? catalogueResult.value : null);

    const layout = h('div', { class: 'app-layout' });
    const mainCol = h('div', { class: 'app-col' });
    const sideCol = h('aside', { class: 'app-col', 'aria-label': 'Personalized learning summary' });

    if (summary.is_new) {
      mainCol.appendChild(
        panel(
          'Nothing recorded yet',
          { kicker: 'NEW ACCOUNT' },
          h(
            'p',
            {},
            'Your counts start after you open a lesson, read a section or answer a question in Practice. Nothing is filled in until then.'
          ),
          actionRow(
            h('a', { class: 'btn btn-primary', href: '/courses/' }, 'Open a lesson'),
            h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Start a practice set')
          )
        )
      );
    }

    // Continue
    if (summary.continue) {
      const cont = summary.continue;
      const sectionLine =
        cont.sections_seen !== undefined || cont.sections_total !== undefined
          ? `Sections seen: ${cont.sections_seen !== undefined ? cont.sections_seen : 0}${cont.sections_total !== undefined && cont.sections_total !== null ? ' of ' + cont.sections_total : ''}`
          : null;
      mainCol.appendChild(
        panel(
          'Continue where you left off',
          { kicker: 'CONTINUE' },
          h('h3', { class: 'app-item-title' }, cont.title || 'Chapter'),
          dataList([
            ['Class', cont.class_level !== undefined && cont.class_level !== null ? `Class ${cont.class_level}` : null],
            ['Sections', sectionLine],
            ['Last activity', cont.last_activity_at ? fmtDateTime(cont.last_activity_at) : null],
          ]),
          actionRow(
            cont.lesson_url
              ? h('a', { class: 'btn btn-primary', href: cont.lesson_url }, 'Continue reading')
              : null,
            h('a', { class: 'btn btn-ghost', href: '#/progress' }, 'See chapter states')
          )
        )
      );
    } else {
      mainCol.appendChild(
        panel(
          'Continue where you left off',
          { kicker: 'CONTINUE' },
          h('p', { class: 'app-note' }, 'No chapter is in progress right now. Continue appears after you open a lesson or finish a section.'),
          actionRow(h('a', { class: 'btn btn-ghost', href: '/courses/' }, 'Browse lessons'))
        )
      );
    }

    // Counts
    const stats = [
      ['Chapters started', counts.chapters_started],
      ['Chapters finished', counts.chapters_completed],
      ['Practice answers · last 7 days', counts.practice_answers_7d],
      ['Active days · last 7 days', counts.active_days_7d],
      ['Bookmarks', counts.bookmarks],
    ];
    const statEls = stats.map(([label, value]) =>
      h('div', { class: 'app-stat' }, h('b', {}, value === undefined || value === null ? '—' : value), h('span', {}, label))
    );
    mainCol.appendChild(
      panel(
        'Your counts',
        { kicker: 'REAL NUMBERS', meta: summary.generated_at ? `Generated ${fmtDateTime(summary.generated_at)}` : null },
        h('div', { class: 'app-stats' }, statEls),
        actionRow(h('a', { class: 'text-link', href: '#/progress' }, 'Open full progress →'))
      )
    );

    // Weekly rhythm
    const weekly = weekStrip(summary.weekly);
    if (weekly) {
      mainCol.appendChild(
        panel(
          'Last 7 days',
          { kicker: 'RHYTHM', meta: summary.weekly.goal_days ? `Goal: ${summary.weekly.goal_days} active days` : null },
          weekly.strip,
          h('p', { class: 'app-note' }, weekly.summary)
        )
      );
    }

    // Recent activity
    mainCol.appendChild(
      panel('Recent activity', { kicker: 'LATEST' }, recentActivityList(summary.recent))
    );

    // Side: usage and conversations
    sideCol.appendChild(usagePanelSettled(usageResult));

    if (sessionsResult.status === 'fulfilled') {
      const items = sessionsResult.value && Array.isArray(sessionsResult.value.items) ? sessionsResult.value.items : [];
      const children = [];
      if (items.length === 0) {
        children.push(
          h('p', { class: 'app-note' }, 'No saved conversations yet. Start one in Learn.'),
          actionRow(h('a', { class: 'btn btn-ghost', href: '#/personalized' }, 'Open Learn'))
        );
      } else {
        const list = h(
          'ul',
          { class: 'app-list' },
          items.map((item) =>
            h(
              'li',
              { class: 'app-list-item' },
              h(
                'a',
                { class: 'app-item-title app-item-link', href: '#/personalized/' + encodeURIComponent(String(item.session_id)) },
                item.title || 'Conversation'
              ),
              miniTagRow(
                [sessionStatusLabel(item.status), sessionTone(item.status)],
                [stageLabel(item.stage), 'muted']
              ),
              h(
                'p',
                { class: 'app-meta' },
                `${item.turn_count || 0} ${pluralize(item.turn_count || 0, 'turn', 'turns')} · updated ${fmtDateTime(item.updated_at)}${item.chapter_id ? ' · ' + chapterTitle(chapterMap, item.chapter_id) : ''}`
              )
            )
          )
        );
        children.push(list, actionRow(h('a', { class: 'text-link', href: '#/personalized' }, 'See all conversations →')));
      }
      sideCol.appendChild(panel('Conversations', { kicker: 'LEARN' }, children));
    } else {
      sideCol.appendChild(
        panel(
          'Conversations',
          { kicker: 'LEARN' },
          inlineError(sessionsResult.reason, { retry: () => router() })
        )
      );
    }

    layout.appendChild(mainCol);
    layout.appendChild(sideCol);
    shell.body.replaceChildren(layout);
  }

  // ---------------------------------------------------------------------------
  // Personalized learning: hub
  // ---------------------------------------------------------------------------

  function usageKicker(usage) {
    if (!usage || !usage.turns) return null;
    return `${usage.turns.remaining !== undefined ? usage.turns.remaining : 0} turns left`;
  }

  function prefsPanel(prefsResult) {
    if (prefsResult.status !== 'fulfilled') {
      return panel(
        'Tutor instructions',
        { kicker: 'PERSONAL' },
        inlineError(prefsResult.reason, { retry: () => router() })
      );
    }
    const prefs = prefsResult.value || {};
    const count = typeof prefs.personal_instructions === 'string' ? prefs.personal_instructions.length : 0;
    return panel(
      'Tutor instructions',
      { kicker: 'PERSONAL' },
      dataList([
        ['Instructions', count > 0 ? `Saved (${count} characters)` : 'Not set'],
        ['Updated', prefs.updated_at ? fmtDateTime(prefs.updated_at) : 'Never'],
        ['Availability', prefs.available === false ? 'Turned off on this server' : 'Available'],
      ]),
      h('p', {}, h('a', { class: 'text-link', href: '#/settings' }, 'Edit in Settings →'))
    );
  }

  function startSessionPanel(options) {
    const catalogResult = options.catalogResult;
    const usage = options.usage;
    const chapterMap = options.chapterMap;
    const seq = options.seq;
    const isCurrent = options.isCurrent;
    const disabled = Boolean(usage && usage.enabled === false);
    const panelEl = h('section', { class: 'app-panel' });

    const head = h('div', { class: 'app-panel-head' });
    const titles = h('div', { class: 'app-panel-titles' });
    titles.appendChild(h('p', { class: 'micro-label' }, 'NEW SESSION'));
    titles.appendChild(h('h2', { class: 'app-panel-title' }, 'Start a conversation'));
    head.appendChild(titles);
    const meta = usageKicker(usage);
    if (meta) head.appendChild(h('div', { class: 'app-panel-meta' }, meta));
    panelEl.appendChild(head);

    const body = h('div', { class: 'app-panel-body' });

    // Work out chapter choices: personalized index first, public catalogue fallback.
    const entries = [];
    let optionsNote = '';
    const catalogOk = catalogResult.status === 'fulfilled';
    const catalogData = catalogOk ? catalogResult.value : null;
    const indexed = catalogData && Array.isArray(catalogData.chapters) ? catalogData.chapters : [];
    if (indexed.length > 0) {
      for (const chapter of indexed) {
        const id = String(chapter.chapter_id || '');
        if (!id) continue;
        const mapped = chapterMap.get(id);
        const title = mapped ? mapped.title : humanize(id);
        const level = chapter.class_level !== undefined && chapter.class_level !== null ? chapter.class_level : mapped ? mapped.class_level : null;
        entries.push([id, `${title}${level !== null && level !== undefined ? ' · Class ' + level : ''}`]);
      }
      optionsNote = `Content index${catalogData.index_version ? ' ' + catalogData.index_version : ''} · ${entries.length} ${pluralize(entries.length, 'chapter', 'chapters')} indexed.`;
    } else if (chapterMap.size > 0) {
      for (const chapter of chapterMap.values()) {
        entries.push([
          chapter.chapter_id,
          `${chapter.title}${chapter.class_level !== null && chapter.class_level !== undefined ? ' · Class ' + chapter.class_level : ''}`,
        ]);
      }
      if (catalogOk) {
        optionsNote = 'No chapters are indexed for personalized learning yet, so this list comes from the public catalogue. Starting may be unavailable until the index is ready.';
      } else {
        const info = describeError(catalogResult.reason);
        optionsNote = `The personalized chapter list could not load (${info.code}), so this list comes from the public catalogue. Starting may be unavailable until the index is ready.`;
      }
    } else if (!catalogOk) {
      const info = describeError(catalogResult.reason);
      optionsNote = `The chapter list could not load (${info.code}). You can still describe what you want to work on below.`;
    } else {
      optionsNote = 'No chapters are available yet. You can still describe what you want to work on below.';
    }

    if (optionsNote) body.appendChild(h('p', { class: 'app-note' }, optionsNote));

    if (disabled) {
      body.appendChild(
        h(
          'p',
          { class: 'app-state app-state-compact' },
          'Personalized learning is turned off on this server right now. The form stays visible, but a conversation cannot start.'
        )
      );
    }

    const form = h('form', { class: 'app-form', novalidate: true });
    const fieldset = h(
      'fieldset',
      disabled ? { class: 'app-fieldset', disabled: true } : { class: 'app-fieldset' }
    );
    let chapterSelect = null;
    if (entries.length > 0) {
      chapterSelect = selectEl('start-chapter', 'chapter_id', [['', 'No chapter selected']].concat(entries), '', {
        autocomplete: 'off',
      });
      fieldset.appendChild(
        field('Chapter', chapterSelect, 'Choose a chapter, or leave this blank and describe a weakness below.')
      );
    }
    const weakness = h('textarea', {
      id: 'start-weakness',
      name: 'weakness_text',
      rows: '3',
      maxlength: '500',
      class: 'app-input',
    });
    fieldset.appendChild(
      field(
        'What is confusing? (optional)',
        weakness,
        'Your own words, up to 500 characters. If no chapter is selected, Zivon tries to match this text to one; if it cannot, you will be asked to choose a chapter.'
      )
    );
    const skipBox = h('input', { type: 'checkbox', id: 'start-skip', name: 'skip_diagnostic' });
    fieldset.appendChild(
      h(
        'div',
        { class: 'app-checkbox' },
        skipBox,
        h('label', { for: 'start-skip' }, 'Skip the short diagnostic and start teaching'),
        h('p', { class: 'field-help' }, 'The diagnostic is a few questions that help pick a starting level.')
      )
    );
    form.appendChild(fieldset);
    const status = statusEl();
    form.appendChild(status);
    const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-large' }, 'Start conversation');
    if (disabled) submit.disabled = true;
    form.appendChild(actionRow(submit));

    let busy = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy || disabled) return;
      clearStatus(status);
      const selected = chapterSelect ? chapterSelect.value : '';
      const words = weakness.value.trim();
      if (!selected && !words) {
        setStatus(status, 'Choose a chapter, or describe what you want to work on.', { tone: 'error' });
        if (chapterSelect) chapterSelect.focus();
        else weakness.focus();
        return;
      }
      if (words.length > 500) {
        setStatus(status, 'Keep the description under 500 characters.', { tone: 'error' });
        weakness.focus();
        return;
      }
      const payload = {};
      if (selected) payload.chapter_id = selected;
      if (words) payload.weakness_text = words;
      if (skipBox.checked) payload.skip_diagnostic = true;
      busy = true;
      setButtonBusy(submit, true, 'Starting…');
      const controls = [weakness, skipBox];
      if (chapterSelect) controls.push(chapterSelect);
      setControlsDisabled(controls, true);
      try {
        const data = await api('/v1/personalized/sessions', { method: 'POST', body: payload });
        if (!isCurrent()) return;
        if (data && data.session_id) {
          location.hash = '#/personalized/' + encodeURIComponent(String(data.session_id));
        } else {
          busy = false;
          setButtonBusy(submit, false);
          setControlsDisabled(controls, false);
          setStatus(status, 'The conversation started but no id came back. Check your saved conversations.', { tone: 'error' });
        }
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        busy = false;
        setButtonBusy(submit, false);
        setControlsDisabled(controls, false);
        let custom = null;
        if (err && err.code === 'E-QUOTA-EXHAUSTED') {
          custom = "You've reached today's limit for starting conversations.";
          if (usage && usage.reset_at) custom += ' It resets ' + fmtDateTime(usage.reset_at) + ' (00:00 IST).';
        } else if (err && err.code === 'E-CONTENT-UNAVAILABLE') {
          custom = "That chapter's personalized content isn't available yet.";
        } else if (err && err.code === 'E-VALIDATION' && err.reason === 'chapter_required') {
          custom = 'Choose a chapter, or describe a weakness that clearly names one.';
        }
        showFormError(status, err, custom ? { message: custom } : undefined);
      }
    });
    body.appendChild(form);
    panelEl.appendChild(body);
    return panelEl;
  }

  function personalizedSessionRow(item, chapterMap, seq, isCurrent, onResume) {
    const tags = miniTagRow(
      [sessionStatusLabel(item.status), sessionTone(item.status)],
      [stageLabel(item.stage), 'muted']
    );
    const status = statusEl('app-row-status');
    const open = h(
      'a',
      {
        class: 'btn btn-ghost btn-small',
        href: '#/personalized/' + encodeURIComponent(String(item.session_id)),
      },
      'Open'
    );
    const actions = h('div', { class: 'app-actions' }, open);
    if (item.status === 'completed') {
      const resumeButton = h('button', { type: 'button', class: 'btn btn-primary btn-small' }, 'Resume');
      resumeButton.addEventListener('click', () => {
        resumePersonalizedSession(item.session_id, resumeButton, status, seq, isCurrent, onResume);
      });
      actions.appendChild(resumeButton);
    }
    return h(
      'li',
      { class: 'app-list-item app-session-item' },
      h(
        'div',
        { class: 'app-row-between' },
        h(
          'div',
          { class: 'app-item-main' },
          h(
            'h3',
            { class: 'app-item-title' },
            h(
              'a',
              {
                class: 'app-item-link',
                href: '#/personalized/' + encodeURIComponent(String(item.session_id)),
              },
              item.title || 'Conversation'
            )
          ),
          tags
        ),
        actions
      ),
      h(
        'p',
        { class: 'app-meta' },
        `${item.turn_count || 0} ${pluralize(item.turn_count || 0, 'turn', 'turns')} · updated ${fmtDateTime(item.updated_at)}${item.chapter_id ? ' · ' + chapterTitle(chapterMap, item.chapter_id) : ''}`
      ),
      item.deletes_at ? h('p', { class: 'app-meta' }, `Auto-deletes ${fmtDateTime(item.deletes_at)}`) : null,
      status
    );
  }

  async function resumePersonalizedSession(sessionId, button, status, seq, isCurrent, onDone) {
    clearStatus(status);
    setButtonBusy(button, true, 'Resuming…');
    try {
      await api('/v1/personalized/sessions/' + encodeURIComponent(String(sessionId)) + '/resume', {
        method: 'POST',
      });
      if (!isCurrent()) return;
      if (onDone) onDone();
      else location.hash = '#/personalized/' + encodeURIComponent(String(sessionId));
    } catch (err) {
      if (err && err.code === 'E-AUTH-REQUIRED') return;
      if (!isCurrent()) return;
      setButtonBusy(button, false);
      if (err && err.code === 'E-CONFLICT') {
        location.hash = '#/personalized/' + encodeURIComponent(String(sessionId));
        return;
      }
      let message = null;
      if (err && err.code === 'E-PL-TURN-CAP') {
        message = 'This conversation has used all 60 turns, so it cannot resume. Start a new conversation instead.';
      }
      showFormError(status, err, message ? { message: message } : undefined);
    }
  }

  async function renderPersonalizedHub(seq, isCurrent) {
    const shell = viewShell({
      kicker: 'LEARN / PERSONALIZED',
      title: 'A teaching conversation that adapts.',
      lead: 'Pick a chapter or describe what is confusing. The tutor teaches, checks, and adapts. Conversations save to your account.',
    });
    mountView(shell);
    document.title = 'Learn — Zivon';
    shell.body.appendChild(loadingState('Loading your learning conversations…'));

    const results = await Promise.allSettled([
      api('/v1/personalized/catalog'),
      api('/v1/personalized/sessions?limit=20'),
      api('/v1/personalized/usage'),
      api('/v1/me/preferences'),
      loadCatalogue(),
    ]);
    if (!isCurrent()) return;
    const [catalogResult, sessionsResult, usageResult, prefsResult, catalogueResult] = results;
    const usage = usageResult.status === 'fulfilled' ? usageResult.value : null;
    const chapterMap = buildChapterMap(catalogueResult.status === 'fulfilled' ? catalogueResult.value : null);

    const layout = h('div', { class: 'app-layout' });
    const mainCol = h('div', { class: 'app-col' });
    const sideCol = h('aside', { class: 'app-col', 'aria-label': 'Allowance and preferences' });

    mainCol.appendChild(
      startSessionPanel({
        catalogResult: catalogResult,
        usage: usage,
        chapterMap: chapterMap,
        seq: seq,
        isCurrent: isCurrent,
      })
    );

    // Sessions
    if (sessionsResult.status !== 'fulfilled') {
      mainCol.appendChild(
        panel(
          'Saved conversations',
          { kicker: 'YOUR SESSIONS' },
          inlineError(sessionsResult.reason, { retry: () => router() })
        )
      );
    } else {
      const data = sessionsResult.value || {};
      const items = Array.isArray(data.items) ? data.items.slice() : [];
      let nextCursor = data.next || null;
      const sessionPanel = panel(
        'Saved conversations',
        {
          kicker: 'YOUR SESSIONS',
          meta: `${items.length} ${pluralize(items.length, 'conversation', 'conversations')}${nextCursor ? '+' : ''}`,
        }
      );
      const list = h('ul', { class: 'app-list' });
      const moreStatus = statusEl();
      const appendItems = (listItems) => {
        for (const item of listItems) {
          list.appendChild(personalizedSessionRow(item, chapterMap, seq, isCurrent));
        }
      };
      if (items.length === 0) {
        sessionPanel.querySelector('.app-panel-body').appendChild(
          h('p', { class: 'app-note' }, 'No saved conversations yet. Start one above.')
        );
      } else {
        appendItems(items);
        sessionPanel.querySelector('.app-panel-body').appendChild(list);
      }
      if (nextCursor) {
        const moreButton = h(
          'button',
          { type: 'button', class: 'btn btn-ghost btn-small' },
          'Load older conversations'
        );
        moreButton.addEventListener('click', async () => {
          if (moreButton.disabled) return;
          clearStatus(moreStatus);
          setButtonBusy(moreButton, true, 'Loading…');
          try {
            const page = await api(
              '/v1/personalized/sessions?limit=20&cursor=' + encodeURIComponent(String(nextCursor))
            );
            if (!isCurrent()) return;
            appendItems(page && Array.isArray(page.items) ? page.items : []);
            nextCursor = page && page.next ? page.next : null;
            setButtonBusy(moreButton, false);
            if (!nextCursor) moreButton.remove();
          } catch (err) {
            if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
            setButtonBusy(moreButton, false);
            showFormError(moreStatus, err);
          }
        });
        sessionPanel.querySelector('.app-panel-body').appendChild(actionRow(moreButton));
      }
      sessionPanel.querySelector('.app-panel-body').appendChild(moreStatus);
      mainCol.appendChild(sessionPanel);
    }

    sideCol.appendChild(usagePanelSettled(usageResult));
    sideCol.appendChild(prefsPanel(prefsResult));

    layout.appendChild(mainCol);
    layout.appendChild(sideCol);
    shell.body.replaceChildren(layout);
  }

  // ---------------------------------------------------------------------------
  // Personalized learning: session
  // ---------------------------------------------------------------------------

  function newTurnId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return 'c-' + window.crypto.randomUUID();
    }
    return 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function eventErrorCopy(payload) {
    const code = payload && payload.code ? String(payload.code) : 'E-PL-MODEL-DOWN';
    return { code: code, message: ERROR_COPY[code] || 'The tutor could not finish that turn.' };
  }

  async function renderPersonalizedSession(seq, isCurrent, sessionId) {
    const shell = viewShell({
      kicker: 'LEARN / CONVERSATION',
      title: 'Conversation',
      lead: 'A saved teaching conversation. The tutor asks for one check at a time; answer it to move on.',
      back: { href: '#/personalized', label: '← Learn' },
    });
    mountView(shell);
    document.title = 'Conversation — Zivon';
    let busy = false;
    let data = null;

    const load = async (options) => {
      const opts = options || {};
      if (!isCurrent()) return;
      if (!opts.fromInitial) shell.body.replaceChildren(loadingState('Loading conversation…'));
      try {
        const result = await api('/v1/personalized/sessions/' + encodeURIComponent(sessionId));
        if (!isCurrent()) return;
        data = result;
        render(result, opts.focus);
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        if (err && err.code === 'E-NOT-FOUND') {
          shell.body.replaceChildren(
            errorPanel(err, {
              title: 'Conversation not found',
              links: [{ href: '#/personalized', label: 'Back to Learn', primary: true }],
            })
          );
          return;
        }
        shell.body.replaceChildren(
          errorPanel(err, { title: 'Could not load this conversation', retry: () => load({}) })
        );
      }
    };

    const runTurn = async (payload, status, controls) => {
      if (busy) return;
      busy = true;
      setControlsDisabled(controls, true);
      setStatus(status, 'Sending to the tutor…', { tone: 'muted' });
      try {
        const result = await api(
          '/v1/personalized/sessions/' + encodeURIComponent(sessionId) + '/turns',
          { method: 'POST', body: payload, accept: 'application/json' }
        );
        if (!isCurrent()) return;
        const events = result && Array.isArray(result.events) ? result.events : [];
        const errorEvent = events.find((item) => item && item.event === 'turn.error');
        if (errorEvent) {
          busy = false;
          setControlsDisabled(controls, false);
          const info = eventErrorCopy(errorEvent.payload);
          const isRetryDecide =
            errorEvent.payload && errorEvent.payload.retry_action === 'retry_decide';
          setStatus(status, info.message, {
            tone: 'error',
            code: info.code,
            node: isRetryDecide
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-ghost btn-small',
                    on: {
                      click: () => {
                        runTurn(
                          {
                            client_turn_id: payload.client_turn_id,
                            action: 'retry_decide',
                          },
                          status,
                          controls
                        );
                      },
                    },
                  },
                  'Retry the check'
                )
              : null,
          });
          return;
        }
        busy = false;
        await load({ focus: 'conversation' });
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        busy = false;
        setControlsDisabled(controls, false);
        let message = describeError(err).message;
        if (err && err.code === 'E-QUOTA-EXHAUSTED' && data && data.quota && data.quota.reset_at) {
          message += ' It resets ' + fmtDateTime(data.quota.reset_at) + ' (00:00 IST).';
        }
        if (err && err.code === 'E-PL-TURN-OPEN') {
          message = 'There is an open check in this conversation. Answer it before sending a new message.';
        }
        setStatus(status, message, { tone: 'error', code: err ? err.code : 'E-UNKNOWN' });
      }
    };

    const render = (result, focusAfter) => {
      const session = (result && result.session) || {};
      const messages = result && Array.isArray(result.messages) ? result.messages : [];
      const quota = (result && result.quota) || {};
      const chapterMap = buildChapterMap(STATE.catalogue.data);
      shell.titleEl.textContent = session.title || 'Conversation';
      document.title = (session.title || 'Conversation') + ' — Zivon';

      const lastCheck = session.state && session.state.last_check && typeof session.state.last_check === 'object'
        ? session.state.last_check
        : null;
      const openCheckId = lastCheck && lastCheck.open ? String(lastCheck.check_id || '') : '';
      const closedCheckIds = new Set();
      for (const message of messages) {
        if (message && message.kind === 'check_result' && message.payload && message.payload.check_id) {
          closedCheckIds.add(String(message.payload.check_id));
        }
      }
      const openCheckInMessages =
        openCheckId &&
        messages.some(
          (message) =>
            message &&
            message.kind === 'check' &&
            message.payload &&
            String(message.payload.check_id || '') === openCheckId &&
            !closedCheckIds.has(openCheckId)
        );
      const turnsRemaining =
        quota && typeof quota.turns_remaining === 'number' ? quota.turns_remaining : null;
      const outOfTurns = turnsRemaining !== null && turnsRemaining <= 0;

      const layout = h('div', { class: 'app-layout' });
      const mainCol = h('div', { class: 'app-col' });
      const sideCol = h('aside', { class: 'app-col', 'aria-label': 'Conversation details and actions' });

      if (session.status === 'completed') {
        mainCol.appendChild(
          h(
            'div',
            { class: 'app-state' },
            h('p', { class: 'app-state-title' }, 'This conversation is complete.'),
            h(
              'p',
              { class: 'app-state-body' },
              'Resume it to keep teaching, or start a new conversation. A conversation that has used all 60 turns cannot be resumed.'
            )
          )
        );
      } else if (session.status === 'abandoned') {
        mainCol.appendChild(
          h(
            'div',
            { class: 'app-state' },
            h('p', { class: 'app-state-title' }, 'This conversation is closed.'),
            h('p', { class: 'app-state-body' }, 'Start a new conversation to keep learning.')
          )
        );
      }

      // Message list
      const msgList = h('ol', { class: 'app-msg-list' });
      let unknownOpenCheck = Boolean(openCheckId) && !openCheckInMessages;

      const renderCheckMessage = (message, index) => {
        const payload = message.payload || {};
        const checkId = String(payload.check_id || '');
        const interactive =
          session.status === 'active' &&
          openCheckId &&
          checkId === openCheckId &&
          !closedCheckIds.has(checkId) &&
          !outOfTurns;
        const question = String(payload.question || 'Check your understanding');
        const kind = String(payload.kind || 'mcq');
        const options = Array.isArray(payload.options) ? payload.options : [];
        const checkedOptions = [];

        const item = h('li', { class: 'app-msg app-msg-check' });
        item.appendChild(h('p', { class: 'micro-label' }, `Check · ${humanize(payload.concept_id || '') || 'Concept'} · Level ${payload.level !== undefined ? payload.level : '—'}`));
        if (interactive) {
          const form = h('form', { class: 'check-form', novalidate: true });
          form.appendChild(h('p', { class: 'check-question' }, question));
          if (kind === 'mcq') {
            const optionsWrap = h('div', { class: 'check-options', role: 'radiogroup', 'aria-label': question });
            for (const option of options) {
              const value = String(option && option.id !== undefined ? option.id : '');
              const radio = h('input', {
                type: 'radio',
                name: `answer-${checkId}`,
                value: value,
              });
              checkedOptions.push(radio);
              optionsWrap.appendChild(
                h(
                  'label',
                  { class: 'check-option' },
                  radio,
                  h('span', { class: 'check-option-key', 'aria-hidden': 'true' }, value),
                  h('span', { class: 'check-option-text' }, String(option && option.text !== undefined ? option.text : ''))
                )
              );
            }
            form.appendChild(optionsWrap);
          } else {
            const numericInput = h('input', {
              type: 'text',
              inputmode: 'decimal',
              autocomplete: 'off',
              class: 'check-number',
              'aria-label': 'Numeric answer',
              placeholder: payload.unit ? `Answer in ${payload.unit}` : 'Type a number',
            });
            checkedOptions.push(numericInput);
            form.appendChild(
              h(
                'label',
                { class: 'check-answer-label' },
                `Your answer${payload.unit ? ' (' + payload.unit + ')' : ''}`
              )
            );
            form.appendChild(numericInput);
          }
          const status = statusEl();
          const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Submit answer');
          const controls = checkedOptions.concat([submit]);
          form.appendChild(status);
          form.appendChild(actionRow(submit));
          form.addEventListener('submit', (event) => {
            event.preventDefault();
            if (busy) return;
            clearStatus(status);
            let answer = '';
            if (kind === 'mcq') {
              const chosen = checkedOptions.find((radio) => radio.checked);
              if (!chosen) {
                setStatus(status, 'Choose an option first.', { tone: 'error' });
                return;
              }
              answer = chosen.value;
            } else {
              const raw = checkedOptions[0].value.trim();
              if (!raw) {
                setStatus(status, 'Type a number first.', { tone: 'error' });
                checkedOptions[0].focus();
                return;
              }
              answer = raw;
            }
            runTurn(
              {
                client_turn_id: newTurnId(),
                action: 'answer',
                check_id: checkId,
                answer: answer,
              },
              status,
              controls
            );
          });
          item.appendChild(form);
        } else {
          item.appendChild(h('p', { class: 'check-question' }, question));
          if (kind === 'mcq' && options.length) {
            item.appendChild(
              h(
                'ol',
                { class: 'app-static-options' },
                options.map((option) =>
                  h(
                    'li',
                    {},
                    h('span', { class: 'app-option-key' }, String(option && option.id !== undefined ? option.id : '')),
                    h('span', {}, String(option && option.text !== undefined ? option.text : ''))
                  )
                )
              )
            );
          }
          if (!interactive && !closedCheckIds.has(checkId) && session.status === 'active') {
            item.appendChild(h('p', { class: 'app-note' }, 'This check is closed.'));
          }
        }
        if (index === messages.length - 1) item.setAttribute('data-last-message', 'true');
        return item;
      };

      const renderCheckResult = (message, index) => {
        const payload = message.payload || {};
        const correct = payload.correct === true;
        const item = h(
          'li',
          { class: 'app-msg app-msg-check-result' + (correct ? ' is-correct' : ' is-wrong') },
          h('p', { class: 'micro-label' }, correct ? 'Check result · Correct' : 'Check result · Not quite'),
          dataList([
            ['Correct answer', payload.expected !== undefined && payload.expected !== null ? String(payload.expected) : null],
            ['Unit hint', payload.unit_hint],
            ['Explanation', payload.explanation],
            ['Misconception', payload.misconception],
          ])
        );
        if (index === messages.length - 1) item.setAttribute('data-last-message', 'true');
        return item;
      };

      const renderTutorText = (message, index) => {
        const payload = message.payload || {};
        const item = h('li', { class: 'app-msg app-msg-tutor' });
        item.appendChild(h('p', { class: 'micro-label' }, 'Tutor'));
        const text = message.text;
        if (text) {
          item.appendChild(h('p', { class: 'app-msg-text' }, text));
        } else if (payload.teaching && typeof payload.teaching === 'object') {
          const paragraphs = Array.isArray(payload.teaching.paragraphs)
            ? payload.teaching.paragraphs
            : [];
          for (const paragraph of paragraphs) item.appendChild(h('p', { class: 'app-msg-text' }, String(paragraph)));
          if (payload.teaching.key_statement) {
            item.appendChild(h('p', { class: 'app-key-statement' }, String(payload.teaching.key_statement)));
          }
        }
        if (payload.ungrounded === true) {
          item.appendChild(h('p', { class: 'app-note' }, 'This reply was marked as not grounded in a retrieved lesson excerpt.'));
        }
        if (Array.isArray(payload.citations) && payload.citations.length > 0) {
          const rows = payload.citations.map((citation) =>
            h('li', {}, String(citation && citation.label !== undefined ? citation.label : citation && citation.chunk_id ? citation.chunk_id : 'Source'))
          );
          item.appendChild(
            h(
              'details',
              { class: 'app-sources' },
              h('summary', {}, `Sources (${payload.citations.length})`),
              h('ul', { class: 'app-source-list' }, rows)
            )
          );
        }
        if (index === messages.length - 1) item.setAttribute('data-last-message', 'true');
        return item;
      };

      const renderSummary = (message, index) => {
        const payload = message.payload || {};
        const mastery = Array.isArray(payload.mastery) ? payload.mastery : [];
        const children = [];
        if (mastery.length === 0) {
          children.push(h('p', { class: 'app-note' }, 'No concept evidence was recorded.'));
        } else {
          children.push(
            h(
              'ul',
              { class: 'app-list' },
              mastery.map((entry) =>
                h(
                  'li',
                  { class: 'app-list-item' },
                  h('h3', { class: 'app-item-title' }, humanize(entry.concept_id)),
                  h(
                    'p',
                    { class: 'app-meta' },
                    `${humanize(entry.status || 'not_yet')} · ${entry.attempts || 0} ${pluralize(entry.attempts || 0, 'attempt', 'attempts')} · first try correct ${entry.first_try_correct || 0}`
                  )
                )
              )
            )
          );
        }
        const item = h(
          'li',
          { class: 'app-msg app-msg-summary' },
          h('p', { class: 'micro-label' }, 'Session summary'),
          children
        );
        if (index === messages.length - 1) item.setAttribute('data-last-message', 'true');
        return item;
      };

      messages.forEach((message, index) => {
        if (!message) return;
        const role = message.role;
        const kind = message.kind;
        let item;
          if (role === 'student' && kind === 'text') {
            item = h(
              'li',
              { class: 'app-msg app-msg-student' },
              h('p', { class: 'micro-label' }, 'You'),
              h('p', { class: 'app-msg-text' }, String(message.text || ''))
            );
            if (index === messages.length - 1) item.setAttribute('data-last-message', 'true');
          } else if (role === 'tutor' && kind === 'text') {
            item = renderTutorText(message, index);
          } else if (role === 'tutor' && kind === 'check') {
            item = renderCheckMessage(message, index);
          } else if (role === 'tutor' && kind === 'check_result') {
            item = renderCheckResult(message, index);
          } else if (role === 'tutor' && kind === 'summary') {
            item = renderSummary(message, index);
          } else if (role === 'system_event') {
            const payload = message.payload || {};
            const stageText =
              payload.from || payload.to
                ? `Stage: ${stageLabel(payload.from)} → ${stageLabel(payload.to)}`
                : 'Stage changed';
            item = h('li', { class: 'app-msg app-msg-system' }, h('p', { class: 'micro-label' }, stageText));
            if (index === messages.length - 1) item.setAttribute('data-last-message', 'true');
          } else {
            const text = message.text || `${humanize(kind) || 'Message'} from ${humanize(role) || 'conversation'}`;
            item = h(
              'li',
              { class: 'app-msg app-msg-system' },
              h('p', { class: 'app-note' }, `${String(text)}`),
              h('p', { class: 'app-meta' }, `Unsupported message type: ${kind || 'unknown'}.`)
            );
            if (index === messages.length - 1) item.setAttribute('data-last-message', 'true');
          }
        msgList.appendChild(item);
      });

      let conversationPanel;
      if (messages.length === 0) {
        conversationPanel = panel(
          'Conversation',
          { kicker: 'TRANSCRIPT', meta: 'No messages yet' },
          h(
            'p',
            { class: 'app-note' },
            'No messages yet. Send a message below, or press Continue to let the tutor start teaching.'
          ),
          h('div', { class: 'app-msg-anchor', id: 'conversation-anchor', tabindex: '-1' })
        );
      } else {
        conversationPanel = panel(
          'Conversation',
          {
            kicker: 'TRANSCRIPT',
            meta: `${messages.length} ${pluralize(messages.length, 'message', 'messages')}`,
          },
          msgList,
          h('div', { class: 'app-msg-anchor', id: 'conversation-anchor', tabindex: '-1' })
        );
      }
      mainCol.appendChild(conversationPanel);

      if (unknownOpenCheck) {
        mainCol.appendChild(
          h(
            'div',
            { class: 'app-state' },
            h('p', { class: 'app-state-title' }, 'A check is open from earlier in this conversation.'),
            h(
              'p',
              { class: 'app-state-body' },
              'Only the latest messages are shown here. The check may be older than this view; refresh after the conversation moves on, or start a new conversation if it cannot be reached.'
            )
          )
        );
      }

      // Composer or honest gate
      if (session.status === 'active') {
        if (openCheckId) {
          if (!unknownOpenCheck) {
            mainCol.appendChild(
              panel(
                'One check at a time',
                { kicker: 'COMPOSER' },
                h(
                  'p',
                  { class: 'app-note' },
                  'Answer the open check above. You can send a new message after the check is scored.'
                )
              )
            );
          }
        } else if (outOfTurns) {
          mainCol.appendChild(
            panel(
              'Composer',
              { kicker: 'TUTOR TURNS' },
              h(
                'div',
                { class: 'app-state app-state-compact' },
                h('p', { class: 'app-state-title' }, 'No tutor turns left today.'),
                h(
                  'p',
                  { class: 'app-state-body' },
                  `Your allowance resets ${fmtDateTime(quota.reset_at)} (00:00 IST). The conversation is saved.`
                )
              )
            )
          );
        } else {
          const composerForm = h('form', { class: 'app-form', novalidate: true });
          const textarea = h('textarea', {
            id: 'composer-message',
            name: 'message',
            rows: '3',
            maxlength: '2000',
            class: 'app-input',
          });
          composerForm.appendChild(
            field(
              'Message the tutor',
              textarea,
              'A follow-up question is not graded. Press Enter for a new line, then use Send message.'
            )
          );
          const status = statusEl();
          composerForm.appendChild(status);
          const sendButton = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Send message');
          const continueButton = h('button', { type: 'button', class: 'btn btn-ghost' }, 'Continue');
          composerForm.appendChild(actionRow(sendButton, continueButton));
          const controls = [textarea, sendButton, continueButton];
          composerForm.addEventListener('submit', (event) => {
            event.preventDefault();
            if (busy) return;
            clearStatus(status);
            const text = textarea.value.trim();
            if (!text) {
              setStatus(status, 'Write a message first.', { tone: 'error' });
              textarea.focus();
              return;
            }
            if (text.length > 2000) {
              setStatus(status, 'Keep the message under 2,000 characters.', { tone: 'error' });
              return;
            }
            runTurn(
              { client_turn_id: newTurnId(), action: 'message', text: text },
              status,
              controls
            );
          });
          continueButton.addEventListener('click', () => {
            if (busy) return;
            clearStatus(status);
            runTurn({ client_turn_id: newTurnId(), action: 'continue' }, status, controls);
          });
          mainCol.appendChild(panel('Composer', { kicker: 'TUTOR' }, composerForm));
        }
      }

      // Session details and actions
      const chapterName = chapterTitle(chapterMap, session.chapter_id);
      const detailRows = [
        ['Chapter', chapterName],
        ['Class', session.class_level !== undefined && session.class_level !== null ? `Class ${session.class_level}` : null],
        ['Mode', humanize(session.mode)],
        ['Stage', stageLabel(session.stage)],
        ['Status', sessionStatusLabel(session.status)],
        ['Turns used', session.turn_count !== undefined ? session.turn_count : null],
        ['Turns left today', quota.turns_remaining !== undefined ? quota.turns_remaining : null],
        ['Allowance resets', quota.reset_at ? `${fmtDateTime(quota.reset_at)} (00:00 IST)` : null],
        ['Started', fmtDateTime(session.created_at)],
        ['Last turn', session.last_turn_at ? fmtDateTime(session.last_turn_at) : 'No turn yet'],
      ];
      const actionStatus = statusEl();
      const actions = h('div', { class: 'app-actions app-actions-wrap' });
      const refreshButton = h('button', { type: 'button', class: 'btn btn-ghost btn-small' }, 'Refresh');
      refreshButton.addEventListener('click', () => {
        load({ focus: 'none' });
      });
      actions.appendChild(refreshButton);
      if (session.status === 'completed') {
        const resumeButton = h('button', { type: 'button', class: 'btn btn-primary btn-small' }, 'Resume');
        resumeButton.addEventListener('click', () =>
          resumePersonalizedSession(sessionId, resumeButton, actionStatus, seq, isCurrent, () =>
            load({ focus: 'none' })
          )
        );
        actions.appendChild(resumeButton);
      } else if (session.status === 'active') {
        const endButton = h('button', { type: 'button', class: 'btn btn-ghost btn-small' }, 'End conversation');
        endButton.addEventListener('click', async () => {
          if (busy) return;
          if (typeof window.confirm === 'function' && !window.confirm('End this conversation? You can resume it later if it has not used all 60 turns.')) {
            return;
          }
          busy = true;
          clearStatus(actionStatus);
          setButtonBusy(endButton, true, 'Ending…');
          try {
            await api(
              '/v1/personalized/sessions/' + encodeURIComponent(sessionId) + '/end',
              { method: 'POST' }
            );
            if (!isCurrent()) return;
            busy = false;
            await load({ focus: 'none' });
          } catch (err) {
            if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
            busy = false;
            setButtonBusy(endButton, false);
            showFormError(actionStatus, err);
          }
        });
        actions.appendChild(endButton);
      }
      actions.appendChild(
        h(
          'a',
          {
            class: 'btn btn-ghost btn-small',
            href: '/v1/personalized/sessions/' + encodeURIComponent(sessionId) + '/export',
            download: '',
          },
          'Export JSON'
        )
      );
      actions.appendChild(h('a', { class: 'btn btn-ghost btn-small', href: '#/personalized' }, 'New conversation'));
      sideCol.appendChild(
        panel(
          'Conversation details',
          { kicker: 'SESSION' },
          dataList(detailRows),
          h('div', { class: 'app-actions app-actions-wrap' }, actions),
          actionStatus
        )
      );

      layout.appendChild(mainCol);
      layout.appendChild(sideCol);
      shell.body.replaceChildren(layout);

      if (focusAfter === 'conversation') {
        const last = shell.body.querySelector('[data-last-message]');
        if (last) {
          last.setAttribute('tabindex', '-1');
          try {
            last.focus({ preventScroll: true });
            last.scrollIntoView({ block: 'nearest' });
          } catch (_err) {
            /* ignore */
          }
        } else {
          const anchor = shell.body.querySelector('#conversation-anchor');
          if (anchor) anchor.focus({ preventScroll: true });
        }
      }
    };

    await load({});
  }

  // ---------------------------------------------------------------------------
  // Practice: hub and player
  // ---------------------------------------------------------------------------

  async function renderPracticeHub(seq, isCurrent) {
    const shell = viewShell({
      kicker: 'PRACTICE / DRILLS',
      title: 'Practice that grades what you commit.',
      lead: 'Questions come from the chapter banks. The answer key stays on the server until you submit an answer.',
    });
    mountView(shell);
    document.title = 'Practice — Zivon';
    shell.body.appendChild(loadingState('Loading practice…'));

    const results = await Promise.allSettled([
      api('/v1/practice/history'),
      api('/v1/me'),
      loadCatalogue(),
    ]);
    if (!isCurrent()) return;
    const [historyResult, profileResult, catalogueResult] = results;
    const chapterMap = buildChapterMap(catalogueResult.status === 'fulfilled' ? catalogueResult.value : null);
    const profile = profileResult.status === 'fulfilled' ? profileResult.value : null;
    const user = profile && profile.user ? profile.user : STATE.session ? STATE.session.user || {} : {};

    const layout = h('div', { class: 'app-layout' });
    const mainCol = h('div', { class: 'app-col' });
    const sideCol = h('aside', { class: 'app-col', 'aria-label': 'How practice works' });

    // Start form
    const startPanel = h('section', { class: 'app-panel' });
    const head = h('div', { class: 'app-panel-head' });
    const titles = h('div', { class: 'app-panel-titles' });
    titles.appendChild(h('p', { class: 'micro-label' }, 'NEW SET'));
    titles.appendChild(h('h2', { class: 'app-panel-title' }, 'Start a drill'));
    head.appendChild(titles);
    startPanel.appendChild(head);
    const body = h('div', { class: 'app-panel-body' });
    const form = h('form', { class: 'app-form', novalidate: true });
    const modes = [
      ['daily', 'Daily 5', 'Five questions mixed across your class chapters. Needs your class set in your profile.'],
      ['chapter', 'Chapter drill', 'Up to ten questions from one chapter, interleaved easy to hard.'],
      ['weak_topic', 'Weak-topic drill', 'Concepts in one chapter that you have answered incorrectly before.'],
      ['retry_mistakes', 'Retry mistakes', 'Still-unresolved questions you have missed before.'],
    ];
    const modeSet = h('fieldset', { class: 'app-fieldset' });
    modeSet.appendChild(h('legend', { class: 'field-label' }, 'Mode'));
    for (const [value, label, help] of modes) {
      const input = h('input', { type: 'radio', name: 'mode', value: value, checked: value === 'chapter' });
      modeSet.appendChild(
        h(
          'label',
          { class: 'app-radio app-radio-row' },
          input,
          h('span', {}, h('b', {}, label), h('span', { class: 'app-radio-help' }, help))
        )
      );
    }
    form.appendChild(modeSet);

    const chapterOptions = [['', 'Choose a chapter']];
    for (const chapter of chapterMap.values()) {
      chapterOptions.push([
        chapter.chapter_id,
        `${chapter.title}${chapter.class_level !== null && chapter.class_level !== undefined ? ' · Class ' + chapter.class_level : ''}`,
      ]);
    }
    const chapterField = h('div', { class: 'field' });
    let chapterSelect = null;
    if (chapterOptions.length > 1) {
      chapterSelect = selectEl('practice-chapter', 'chapter_id', chapterOptions, '', { autocomplete: 'off' });
      chapterField.appendChild(h('label', { class: 'field-label', for: 'practice-chapter' }, 'Chapter'));
      chapterField.appendChild(chapterSelect);
      chapterField.appendChild(
        h('p', { class: 'field-help' }, 'Required for a chapter drill or a weak-topic drill. Not used by Daily 5 or Retry mistakes.')
      );
    } else {
      chapterField.appendChild(
        h('p', { class: 'app-note' }, 'The chapter list could not load right now, so chapter and weak-topic drills may not start. Daily 5 and Retry mistakes do not need it.')
      );
    }
    form.appendChild(chapterField);

    if (!user || user.class_level === null || user.class_level === undefined) {
      form.appendChild(
        h(
          'p',
          { class: 'app-note' },
          'Daily 5 needs your class. Set it in Settings first; the other modes do not need it.'
        )
      );
    }

    const status = statusEl();
    form.appendChild(status);
    const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-large' }, 'Start drill');
    form.appendChild(actionRow(submit));
    let busy = false;

    const selectedMode = () => {
      const checked = form.querySelector('input[name="mode"]:checked');
      return checked ? checked.value : '';
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      clearStatus(status);
      const mode = selectedMode();
      if (!mode) {
        setStatus(status, 'Choose a mode first.', { tone: 'error' });
        return;
      }
      const needsChapter = mode === 'chapter' || mode === 'weak_topic';
      if (needsChapter && chapterSelect && !chapterSelect.value) {
        setStatus(status, 'Choose a chapter for this mode.', { tone: 'error' });
        chapterSelect.focus();
        return;
      }
      if (mode === 'daily' && (user.class_level === null || user.class_level === undefined)) {
        setStatus(status, 'Set your class in Settings before using Daily 5.', { tone: 'error' });
        return;
      }
      const payload = { mode: mode };
      if (needsChapter && chapterSelect && chapterSelect.value) payload.chapter_id = chapterSelect.value;
      busy = true;
      setButtonBusy(submit, true, 'Starting…');
      const controls = [chapterSelect].filter(Boolean);
      if (chapterSelect) chapterSelect.disabled = true;
      try {
        const data = await api('/v1/practice/sessions', { method: 'POST', body: payload });
        if (!isCurrent()) return;
        if (data && data.session && data.session.session_id) {
          location.hash = '#/practice/' + encodeURIComponent(String(data.session.session_id));
        } else {
          busy = false;
          setButtonBusy(submit, false);
          setControlsDisabled(controls, false);
          setStatus(status, 'The drill started but no session id came back. Check your practice history.', { tone: 'error' });
        }
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        busy = false;
        setButtonBusy(submit, false);
        setControlsDisabled(controls, false);
        let custom = null;
        if (err && err.code === 'E-CONTENT-UNAVAILABLE') {
          if (mode === 'retry_mistakes') custom = 'No unresolved mistakes to retry yet. Answer some practice questions first and wrong ones will appear here.';
          else if (mode === 'weak_topic') custom = 'No weak-topic questions are available for that chapter yet.';
          else custom = 'No questions are available for that chapter in your language yet.';
        } else if (err && err.code === 'E-VALIDATION') {
          custom = 'Check the drill settings and try again. The server rejected the request.';
        }
        showFormError(status, err, custom ? { message: custom } : undefined);
      }
    });
    body.appendChild(form);
    startPanel.appendChild(body);
    mainCol.appendChild(startPanel);

    // History
    if (historyResult.status !== 'fulfilled') {
      mainCol.appendChild(
        panel('Practice history', { kicker: 'RECENT' }, inlineError(historyResult.reason, { retry: () => router() }))
      );
    } else {
      const items = historyResult.value && Array.isArray(historyResult.value.items) ? historyResult.value.items : [];
      const histPanel = panel('Practice history', { kicker: 'RECENT', meta: `${items.length} ${pluralize(items.length, 'set', 'sets')}` });
      const histBody = histPanel.querySelector('.app-panel-body');
      if (items.length === 0) {
        histBody.appendChild(h('p', { class: 'app-note' }, 'No practice sets yet. Start one above and it will appear here.'));
      } else {
        histBody.appendChild(
          h(
            'ul',
            { class: 'app-list' },
            items.map((item) =>
              h(
                'li',
                { class: 'app-list-item' },
                h(
                  'div',
                  { class: 'app-row-between' },
                  h(
                    'a',
                    {
                      class: 'app-item-title app-item-link',
                      href: '#/practice/' + encodeURIComponent(String(item.session_id)),
                    },
                    `${practiceModeLabel(item.mode)}${item.chapter_id ? ' · ' + chapterTitle(chapterMap, item.chapter_id) : ''}`
                  ),
                  miniTagRow(
                    item.completed_at
                      ? ['Completed', 'ok']
                      : ['In progress', 'signal'],
                    item.score !== null && item.score !== undefined ? [`${item.score}%`, 'beam'] : null
                  )
                ),
                h(
                  'p',
                  { class: 'app-meta' },
                  `${item.question_count || 0} ${pluralize(item.question_count || 0, 'question', 'questions')} · started ${fmtDateTime(item.started_at)}${item.completed_at ? ' · finished ' + fmtDateTime(item.completed_at) : ''}`
                )
              )
            )
          )
        );
      }
      mainCol.appendChild(histPanel);
    }

    sideCol.appendChild(
      panel(
        'How practice works',
        { kicker: 'THE RULES' },
        h(
          'ul',
          { class: 'tick-list' },
          h('li', {}, 'The answer key stays on the server until you commit an answer.'),
          h('li', {}, 'Each answer gets a deterministic verdict and an explanation from the stored key.'),
          h('li', {}, 'Questions are interleaved easy to hard; a thin chapter serves what it has.'),
          h('li', {}, 'If your saved language has no question, the set is served in English and the set says so.')
        ),
        h('p', {}, h('a', { class: 'text-link', href: '#/progress' }, 'See chapter states in Progress →'))
      )
    );

    layout.appendChild(mainCol);
    layout.appendChild(sideCol);
    shell.body.replaceChildren(layout);
  }

  function practiceFeedbackPanel(question, feedback) {
    const type = question ? question.type : '';
    const answer = feedback && feedback.answer ? feedback.answer : {};
    let expectedText = '';
    if (type === 'mcq' || type === 'assertion_reason') {
      const index = answer && typeof answer.index === 'number' ? answer.index : null;
      const options = question && Array.isArray(question.options) ? question.options : [];
      if (index !== null && options[index] !== undefined) {
        expectedText = `${String.fromCharCode(65 + index)}. ${String(options[index])}`;
      } else if (index !== null) {
        expectedText = `Option ${index + 1}`;
      }
    } else if (answer && answer.value !== undefined) {
      expectedText = String(answer.value) + (question && question.unit ? ' ' + question.unit : '');
    }
    const correct = Boolean(feedback && feedback.correct);
    return h(
      'div',
      { class: 'app-feedback ' + (correct ? 'is-correct' : 'is-wrong'), role: 'status', 'aria-live': 'polite' },
      h('p', { class: 'app-feedback-title' }, correct ? 'Correct' : 'Not yet'),
      dataList([
        ['Correct answer', expectedText || null],
        ['Explanation', feedback && feedback.explanation ? String(feedback.explanation) : null],
        ['Misconception', feedback && feedback.misconception ? String(feedback.misconception) : null],
      ])
    );
  }

  function practiceQuestionForm(question, options) {
    // Returns { form, controls, readAnswer }
    const type = question.type || '';
    const form = h('form', { class: 'check-form', novalidate: true });
    form.appendChild(h('p', { class: 'check-question' }, String(question.prompt || 'Question')));
    const controls = [];
    let readAnswer = null;
    if (type === 'mcq' || type === 'assertion_reason') {
      const optionsList = Array.isArray(question.options) ? question.options : [];
      const wrap = h('div', {
        class: 'check-options',
        role: 'radiogroup',
        'aria-label': 'Answer options',
      });
      const radios = [];
      optionsList.forEach((optionText, index) => {
        const radio = h('input', {
          type: 'radio',
          name: 'practice-answer',
          value: String(index),
        });
        radios.push(radio);
        wrap.appendChild(
          h(
            'label',
            { class: 'check-option' },
            radio,
            h('span', { class: 'check-option-key', 'aria-hidden': 'true' }, String.fromCharCode(65 + index)),
            h('span', { class: 'check-option-text' }, String(optionText))
          )
        );
      });
      controls.push(...radios);
      readAnswer = () => {
        const picked = radios.find((radio) => radio.checked);
        if (!picked) return { error: 'Choose an option first.' };
        return { value: { index: Number(picked.value) } };
      };
      form.appendChild(wrap);
    } else if (type === 'numeric') {
      const input = h('input', {
        type: 'text',
        inputmode: 'decimal',
        autocomplete: 'off',
        class: 'check-number',
        placeholder: 'Type a number',
        'aria-label': 'Your answer',
      });
      controls.push(input);
      readAnswer = () => {
        const raw = input.value.trim();
        if (!raw) return { error: 'Type a number first.' };
        const number = Number(raw);
        if (!Number.isFinite(number)) return { error: 'That is not a number. Type a number, like 12.5.' };
        return { value: { value: number } };
      };
      form.appendChild(h('label', { class: 'check-answer-label' }, 'Your answer'));
      form.appendChild(input);
    } else {
      form.appendChild(
        h('p', { class: 'app-note' }, `This question type (${type || 'unknown'}) is not supported by this practice screen yet.`)
      );
    }
    return { form: form, controls: controls, readAnswer: readAnswer };
  }

  async function renderPracticeSession(seq, isCurrent, sessionId) {
    const shell = viewShell({
      kicker: 'PRACTICE / SET',
      title: 'Practice set',
      lead: 'Answer each question once, see the feedback, then move to the next.',
      back: { href: '#/practice', label: '← Practice' },
    });
    mountView(shell);
    document.title = 'Practice set — Zivon';
    shell.body.appendChild(loadingState('Loading your practice set…'));

    let state = null;
    let lastFeedback = null;
    let lastQuestion = null;
    let summary = null;
    let loadError = null;
    let questionStartedAt = Date.now();

    const loadState = async () => {
      if (!isCurrent()) return;
      try {
        state = await api('/v1/practice/sessions/' + encodeURIComponent(sessionId));
        loadError = null;
        if (state && state.question && !lastFeedback) questionStartedAt = Date.now();
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        loadError = err;
      }
      if (!isCurrent()) return;
      render();
    };

    const submitAnswer = async (question, answer, controls, status, submitButton) => {
      setControlsDisabled(controls.concat([submitButton]).filter(Boolean), true);
      setStatus(status, 'Checking your answer…', { tone: 'muted' });
      try {
        const response = await api(
          '/v1/practice/sessions/' + encodeURIComponent(sessionId) + '/answers',
          {
            method: 'POST',
            body: {
              question_id: question.question_id,
              answer: answer,
              time_ms: Math.min(3600000, Math.max(0, Date.now() - questionStartedAt)),
              hints_used: 0,
            },
          }
        );
        if (!isCurrent()) return;
        lastFeedback = {
          feedback: response && response.feedback ? response.feedback : null,
          completeAvailable: Boolean(response && response.complete_available),
          answeredCount: response && response.answered_count,
          correctCount: response && response.correct_count,
          questionCount: response && response.question_count,
        };
        lastQuestion = question;
        render();
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        setControlsDisabled(controls.concat([submitButton]).filter(Boolean), false);
        let message = describeError(err).message;
        if (err && err.code === 'E-CONFLICT') {
          message = 'This set is already closed. Reload to see its summary.';
        }
        if (err && err.code === 'E-CONTENT-UNAVAILABLE') {
          message = 'The question content for this set is unavailable.';
        }
        setStatus(status, message, { tone: 'error', code: err ? err.code : 'E-UNKNOWN' });
      }
    };

    const finishSet = async (status, button) => {
      if (button) setButtonBusy(button, true, 'Finishing…');
      clearStatus(status);
      try {
        const response = await api(
          '/v1/practice/sessions/' + encodeURIComponent(sessionId) + '/complete',
          { method: 'POST' }
        );
        if (!isCurrent()) return;
        summary = response && response.summary ? response.summary : null;
        lastFeedback = null;
        lastQuestion = null;
        await loadState();
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        if (button) setButtonBusy(button, false);
        showFormError(status, err);
      }
    };

    const render = () => {
      if (!isCurrent()) return;
      shell.body.replaceChildren();
      if (loadError) {
        shell.body.appendChild(
          errorPanel(loadError, {
            title: 'This practice set could not load',
            retry: () => loadState(),
            links: [{ href: '#/practice', label: 'Back to Practice' }],
          })
        );
        return;
      }
      if (!state) {
        shell.body.appendChild(loadingState('Loading your practice set…'));
        return;
      }
      const session = state.session || {};
      const question = state.question || null;
      const completed = Boolean(state.completed);
      const completeAvailable = Boolean(state.complete_available);
      const typeLabel = question ? questionTypeLabel(question.type) : '';
      shell.titleEl.textContent = `${practiceModeLabel(session.mode)}${session.chapter_id ? ' · ' + chapterTitle(buildChapterMap(STATE.catalogue.data), session.chapter_id) : ''}`;
      document.title = 'Practice set — Zivon';

      const layout = h('div', { class: 'app-layout' });
      const mainCol = h('div', { class: 'app-col' });
      const sideCol = h('aside', { class: 'app-col', 'aria-label': 'Set details' });

      if (state.language_fallback) {
        mainCol.appendChild(
          h(
            'div',
            { class: 'app-state app-state-compact' },
            h('p', { class: 'app-state-title' }, 'Language fallback'),
            h(
              'p',
              { class: 'app-state-body' },
              `These questions are in ${languageLabel(state.questions_language)}, not your saved language, because that bank has no items yet.`
            )
          )
        );
      }

      if (completed) {
        const score = session.score;
        const answered = state.answered_count !== undefined ? state.answered_count : 0;
        const correct = state.correct_count !== undefined ? state.correct_count : 0;
        const total = state.question_count !== undefined ? state.question_count : 0;
        const detailRows = [
          ['Score', score !== null && score !== undefined ? `${score}%` : null],
          ['Correct', `${correct} of ${answered} answered`],
          ['Questions in set', total],
        ];
        if (summary) {
          detailRows.push(['First-attempt accuracy', summary.first_attempt_accuracy_pct !== null && summary.first_attempt_accuracy_pct !== undefined ? `${summary.first_attempt_accuracy_pct}%` : null]);
          detailRows.push(['Time', summary.time_ms !== undefined ? `${Math.round((summary.time_ms || 0) / 1000)} s` : null]);
          detailRows.push(['Hints used', summary.hints_used]);
        }
        const finishPanel = panel(
          'Set complete',
          { kicker: 'SUMMARY', meta: `${practiceModeLabel(session.mode)}` },
          h('p', {}, 'This set is closed. The score above is from your latest attempt at each question.'),
          dataList(detailRows)
        );
        if (summary && Array.isArray(summary.concepts) && summary.concepts.length > 0) {
          finishPanel.querySelector('.app-panel-body').appendChild(
            h(
              'ul',
              { class: 'app-list' },
              summary.concepts.map((concept) =>
                h(
                  'li',
                  { class: 'app-list-item' },
                  h('h3', { class: 'app-item-title' }, humanize(concept.concept_id)),
                  h(
                    'p',
                    { class: 'app-meta' },
                    `${concept.correct || 0} of ${concept.answered || 0} correct${concept.accuracy_pct !== null && concept.accuracy_pct !== undefined ? ' · ' + concept.accuracy_pct + '%' : ''}`
                  )
                )
              )
            )
          );
        }
        finishPanel.querySelector('.app-panel-body').appendChild(
          actionRow(
            h('a', { class: 'btn btn-primary', href: '#/practice' }, 'Start another drill'),
            h('a', { class: 'btn btn-ghost', href: '#/progress' }, 'See chapter states')
          )
        );
        mainCol.appendChild(finishPanel);
      } else if (question) {
        mainCol.appendChild(
          panel(
            'Question',
            {
              kicker: `PROGRESS ${state.answered_count !== undefined ? state.answered_count : 0} / ${state.question_count !== undefined ? state.question_count : 0}`,
              meta: `${typeLabel}${question.difficulty ? ' · ' + humanize(question.difficulty) : ''}${question.marks !== undefined ? ' · ' + question.marks + ' ' + pluralize(question.marks, 'mark', 'marks') : ''}`,
            },
            h('p', { class: 'app-note' }, `Answered ${state.answered_count !== undefined ? state.answered_count : 0} of ${state.question_count !== undefined ? state.question_count : 0}.`),
            lastFeedback ? practiceFeedbackPanel(lastQuestion || question, lastFeedback.feedback) : null,
            lastFeedback
              ? actionRow(
                  lastFeedback.completeAvailable
                    ? (() => {
                        const status = statusEl();
                        const button = h('button', { type: 'button', class: 'btn btn-primary' }, 'Finish set');
                        button.addEventListener('click', () => finishSet(status, button));
                        return h('div', {}, actionRow(button), status);
                      })()
                    : (() => {
                        const nextButton = h('button', { type: 'button', class: 'btn btn-primary' }, 'Next question');
                        nextButton.addEventListener('click', () => {
                          lastFeedback = null;
                          lastQuestion = null;
                          loadState();
                        });
                        return nextButton;
                      })()
                )
              : (() => {
                  if (!state.question) return null;
                  const built = practiceQuestionForm(question, state);
                  const status = statusEl();
                  const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Check answer');
                  if (built.readAnswer) {
                    built.form.appendChild(status);
                    built.form.appendChild(actionRow(submit));
                    built.form.addEventListener('submit', (event) => {
                      event.preventDefault();
                      if (!built.readAnswer) return;
                      clearStatus(status);
                      const result = built.readAnswer();
                      if (result.error) {
                        setStatus(status, result.error, { tone: 'error' });
                        return;
                      }
                      submitAnswer(question, result.value, built.controls, status, submit);
                    });
                    return built.form;
                  }
                  return built.form;
                })()
          )
        );
      } else if (completeAvailable) {
        const status = statusEl();
        const button = h('button', { type: 'button', class: 'btn btn-primary' }, 'Finish set');
        button.addEventListener('click', () => finishSet(status, button));
        mainCol.appendChild(
          panel(
            'All questions answered',
            { kicker: 'READY TO FINISH' },
            h('p', {}, 'You have committed an answer to every question in this set. Finish it to store the score and close the set.'),
            actionRow(button),
            status
          )
        );
      } else if (state.session && state.session.completed_at) {
        mainCol.appendChild(
          panel('Set complete', { kicker: 'SUMMARY' }, h('p', {}, 'This set is closed.'))
        );
      } else {
        mainCol.appendChild(
          emptyBlock('No question to show', 'This set has no current question. The server may still be preparing it; try refreshing.', [
            h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Back to Practice'),
          ])
        );
      }

      // Side details
      const detailRows = [
        ['Mode', practiceModeLabel(session.mode)],
        ['Chapter', session.chapter_id ? chapterTitle(buildChapterMap(STATE.catalogue.data), session.chapter_id) : null],
        ['Questions', state.question_count],
        ['Answered', state.answered_count],
        ['Correct so far', state.correct_count],
        ['Language', state.questions_language ? languageLabel(state.questions_language) : null],
        ['Requested language', state.requested_language ? languageLabel(state.requested_language) : null],
      ];
      sideCol.appendChild(
        panel(
          'Set details',
          { kicker: 'PRACTICE' },
          dataList(detailRows),
          actionRow(h('button', { type: 'button', class: 'btn btn-ghost btn-small', on: { click: () => loadState() } }, 'Refresh set'))
        )
      );
      layout.appendChild(mainCol);
      layout.appendChild(sideCol);
      shell.body.replaceChildren(layout);
    };

    await loadState();
  }

  // ---------------------------------------------------------------------------
  // Speaking (prompts + saved attempts; recording is an honest gap here)
  // ---------------------------------------------------------------------------

  function speakingLanguageDefault() {
    const pref = STATE.uiPrefs && STATE.uiPrefs.language;
    if (pref === 'hi-IN') return 'hi';
    if (pref === 'hinglish') return 'hi-Latn';
    return 'en';
  }

  function renderPromptList(container, data, language) {
    clearNode(container);
    const items = data && Array.isArray(data.items) ? data.items : [];
    if (items.length === 0) {
      container.appendChild(
        h('p', { class: 'app-note' }, `No explain-back prompts are published for ${languageLabel(language)} yet.`)
      );
      return;
    }
    const list = h('ul', { class: 'app-list' });
    for (const prompt of items) {
      const promptId = String(prompt.prompt_id || '');
      list.appendChild(
        h(
          'li',
          { class: 'app-list-item' },
          h('p', { class: 'app-item-title' }, String(prompt.prompt || 'Prompt')),
          miniTagRow(
            [languageLabel(prompt.language), 'beam'],
            [chapterTitle(buildChapterMap(STATE.catalogue.data), prompt.chapter_id) || humanize(prompt.chapter_id), 'muted']
          ),
          h(
            'p',
            { class: 'app-meta' },
            `${prompt.key_idea_count !== undefined ? prompt.key_idea_count : 0} key ${pluralize(prompt.key_idea_count || 0, 'idea', 'ideas')} · prompt ${promptId}`
          ),
          actionRow(
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-ghost btn-small',
                disabled: true,
                'aria-describedby': 'speaking-record-gap',
              },
              'Record answer (unavailable)'
            )
          )
        )
      );
    }
    container.appendChild(list);
  }

  function renderAttemptList(container, data) {
    clearNode(container);
    const items = data && Array.isArray(data.items) ? data.items : [];
    if (items.length === 0) {
      container.appendChild(
        h('p', { class: 'app-note' }, 'No explain-back attempts are saved on this account yet.')
      );
      return;
    }
    const list = h('ul', { class: 'app-list' });
    for (const attempt of items) {
      const feedback = attempt.feedback && typeof attempt.feedback === 'object' ? attempt.feedback : {};
      const rows = [];
      if (attempt.transcript) rows.push(['Transcript', String(attempt.transcript)]);
      rows.push([
        'Score',
        attempt.score !== null && attempt.score !== undefined ? `${attempt.score}%${feedback.band ? ' · ' + humanize(feedback.band) : ''}` : 'No score saved',
      ]);
      if (feedback.label) rows.push(['Feedback label', String(feedback.label)]);
      if (feedback.what_went_well) rows.push(['What went well', String(feedback.what_went_well)]);
      if (feedback.next_step) rows.push(['Next step', String(feedback.next_step)]);
      if (attempt.self_check && attempt.self_check.choice) rows.push(['Your self-check', humanize(attempt.self_check.choice)]);
      const rubric = attempt.rubric_scores && typeof attempt.rubric_scores === 'object' ? attempt.rubric_scores : null;
      const rubricRows = rubric
        ? Object.entries(rubric)
            .filter(([, value]) => typeof value !== 'object' || value === null)
            .map(([key, value]) => [humanize(key), String(value)])
        : [];
      list.appendChild(
        h(
          'li',
          { class: 'app-list-item' },
          h(
            'div',
            { class: 'app-row-between' },
            h('span', { class: 'app-item-title' }, `Prompt ${attempt.prompt_id || '—'}`),
            h('span', { class: 'app-meta' }, fmtDateTime(attempt.created_at))
          ),
          miniTagRow(
            [languageLabel(attempt.language), 'beam'],
            [attempt.duration_ms ? `${Math.round(attempt.duration_ms / 1000)} s` : 'Duration not saved', 'muted']
          ),
          dataList(rows.concat(rubricRows))
        )
      );
    }
    container.appendChild(list);
  }

  async function renderSpeaking(seq, isCurrent) {
    const shell = viewShell({
      kicker: 'SPEAKING / EXPLAIN-BACK',
      title: 'Explain it in your own words.',
      lead: 'Read a prompt, say the idea aloud, and get a transcript and rubric. Audio is not stored — saved attempts hold text only.',
    });
    mountView(shell);
    document.title = 'Speaking — Zivon';
    shell.body.appendChild(loadingState('Loading speaking prompts…'));

    const layout = h('div', { class: 'app-layout' });
    const mainCol = h('div', { class: 'app-col' });
    const sideCol = h('aside', { class: 'app-col', 'aria-label': 'Recording status' });
    layout.appendChild(mainCol);
    layout.appendChild(sideCol);

    sideCol.appendChild(
      panel(
        'Recording in this build',
        { kicker: 'KNOWN GAP', id: 'speaking-gap' },
        h(
          'p',
          { class: 'app-state app-state-compact', id: 'speaking-record-gap' },
          'Recording and uploading a new explain-back is not available in this app build yet. Prompts and your saved attempts are shown here; no audio or evaluation is faked.'
        ),
        h('p', { class: 'app-note' }, 'Saved attempts below are real responses from the Zivon service.')
      )
    );

    // Prompts panel with language selector
    const promptPanel = panel('Prompts', { kicker: 'CHOOSE ONE', meta: 'TEXT PROMPTS' });
    const promptBody = promptPanel.querySelector('.app-panel-body');
    const languageSelect = selectEl(
      'speaking-language',
      'language',
      [
        ['en', 'English'],
        ['hi', 'Hindi'],
        ['hi-Latn', 'Hinglish'],
      ],
      speakingLanguageDefault(),
      { autocomplete: 'off' }
    );
    const promptStatus = statusEl();
    const promptList = h('div', {});
    promptBody.appendChild(
      field('Prompt language', languageSelect, 'Prompts are published per language. Switching reloads the list.')
    );
    promptBody.appendChild(promptStatus);
    promptBody.appendChild(promptList);
    promptList.appendChild(loadingState('Loading prompts…'));
    mainCol.appendChild(promptPanel);

    const promptSeq = { token: 0 };
    const loadPrompts = async () => {
      const token = ++promptSeq.token;
      clearStatus(promptStatus);
      promptList.replaceChildren(loadingState('Loading prompts…'));
      try {
        const data = await api(
          '/v1/speaking/prompts?language=' + encodeURIComponent(languageSelect.value)
        );
        if (!isCurrent() || token !== promptSeq.token) return;
        renderPromptList(promptList, data, languageSelect.value);
      } catch (err) {
        if (!isCurrent() || token !== promptSeq.token || (err && err.code === 'E-AUTH-REQUIRED')) return;
        promptList.replaceChildren(
          inlineError(err, { title: 'Prompt list could not load', retry: () => loadPrompts() })
        );
      }
    };
    languageSelect.addEventListener('change', () => {
      loadPrompts();
    });

    // Attempts panel
    const attemptsPanel = panel('Saved attempts', { kicker: 'YOUR EXPLAIN-BACKS' });
    const attemptsBody = attemptsPanel.querySelector('.app-panel-body');
    const attemptsList = h('div', {});
    attemptsBody.appendChild(attemptsList);
    attemptsList.appendChild(loadingState('Loading saved attempts…'));
    mainCol.appendChild(attemptsPanel);

    const [promptResult, attemptsResult] = await Promise.allSettled([
      api('/v1/speaking/prompts?language=' + encodeURIComponent(speakingLanguageDefault())),
      api('/v1/speaking/attempts?limit=20'),
    ]);
    if (!isCurrent()) return;
    if (promptResult.status === 'fulfilled') {
      renderPromptList(promptList, promptResult.value, speakingLanguageDefault());
    } else if (!(promptResult.reason && promptResult.reason.code === 'E-AUTH-REQUIRED')) {
      promptList.replaceChildren(
        inlineError(promptResult.reason, { title: 'Prompt list could not load', retry: () => loadPrompts() })
      );
    }
    if (attemptsResult.status === 'fulfilled') {
      renderAttemptList(attemptsList, attemptsResult.value);
    } else if (!(attemptsResult.reason && attemptsResult.reason.code === 'E-AUTH-REQUIRED')) {
      attemptsList.replaceChildren(
        inlineError(attemptsResult.reason, {
          title: 'Saved attempts could not load',
          retry: () => router(),
        })
      );
    }
    shell.body.replaceChildren(layout);
  }

  // ---------------------------------------------------------------------------
  // Tests / series (catalogue and detail; taking a paper is an honest gap)
  // ---------------------------------------------------------------------------

  async function renderTests(seq, isCurrent) {
    const shell = viewShell({
      kicker: 'TESTS / SERIES',
      title: 'The six series, honestly stated.',
      lead: 'Each series shows whether its content has passed its gate. Nothing is shown that is not ready.',
    });
    mountView(shell);
    document.title = 'Tests — Zivon';
    shell.body.appendChild(loadingState('Loading test series…'));
    let data;
    try {
      data = await api('/v1/series');
    } catch (err) {
      if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
      shell.body.replaceChildren(
        errorPanel(err, { title: 'The series catalogue could not load', retry: () => router() })
      );
      return;
    }
    if (!isCurrent()) return;
    const wrap = h('div', { class: 'app-col' });
    if (data.notice) {
      wrap.appendChild(h('div', { class: 'app-notice' }, h('p', {}, String(data.notice))));
    }
    const cards = Array.isArray(data.cards) ? data.cards : [];
    const list = h('div', { class: 'app-series-grid' });
    for (const card of cards) {
      const panelEl = h('section', { class: 'app-panel app-series-card' });
      const head = h('div', { class: 'app-panel-head' });
      const titles = h('div', { class: 'app-panel-titles' });
      titles.appendChild(h('p', { class: 'micro-label' }, String(card.kind || '')));
      titles.appendChild(h('h2', { class: 'app-panel-title' }, card.label || 'Series'));
      head.appendChild(titles);
      head.appendChild(
        h('div', { class: 'app-panel-meta' }, tag(card.status_label || humanize(card.status), seriesTone(card.status)))
      );
      panelEl.appendChild(head);
      const body = h('div', { class: 'app-panel-body' });
      if (card.purpose) body.appendChild(h('p', {}, String(card.purpose)));
      if (card.blurb) body.appendChild(h('p', { class: 'app-note' }, String(card.blurb)));
      if (card.reason) body.appendChild(h('p', { class: 'app-note' }, String(card.reason)));
      body.appendChild(
        dataList([
          ['Coverage', card.coverage],
          ['Length', card.length],
          ['Languages', card.language_label],
          ['Published papers', card.paper_count !== undefined ? card.paper_count : null],
          ['Approved minimum', card.minimum],
        ])
      );
      body.appendChild(
        actionRow(
          h(
            'a',
            { class: 'btn btn-ghost', href: '#/tests/' + encodeURIComponent(String(card.slug || '')), 'aria-label': `Open ${card.label || 'series'}` },
            'Open series'
          )
        )
      );
      panelEl.appendChild(body);
      list.appendChild(panelEl);
    }
    wrap.appendChild(list);
    wrap.appendChild(
      h(
        'p',
        { class: 'app-note' },
        'Starting, submitting and reviewing a timed paper is not available in this app build yet. This screen lists the real series states and papers.'
      )
    );
    shell.body.replaceChildren(wrap);
  }

  async function renderSeriesDetail(seq, isCurrent, slug) {
    const shell = viewShell({
      kicker: 'TESTS / SERIES',
      title: 'Series',
      lead: 'A series and its published papers.',
      back: { href: '#/tests', label: '← Tests' },
    });
    mountView(shell);
    document.title = 'Series — Zivon';
    shell.body.appendChild(loadingState('Loading series…'));
    let data;
    try {
      data = await api('/v1/series/' + encodeURIComponent(slug));
    } catch (err) {
      if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
      if (err && err.code === 'E-NOT-FOUND') {
        shell.body.replaceChildren(
          errorPanel(err, {
            title: 'Series not found',
            links: [{ href: '#/tests', label: 'Back to Tests', primary: true }],
          })
        );
        return;
      }
      shell.body.replaceChildren(
        errorPanel(err, { title: 'This series could not load', retry: () => router() })
      );
      return;
    }
    if (!isCurrent()) return;
    shell.titleEl.textContent = data.label || 'Series';
    document.title = `${data.label || 'Series'} — Zivon`;
    const wrap = h('div', { class: 'app-col' });
    wrap.appendChild(
      h(
        'div',
        { class: 'app-row app-row-wrap' },
        tag(data.status_label || humanize(data.status), seriesTone(data.status)),
        data.class_level !== null && data.class_level !== undefined ? tag('Class ' + data.class_level, 'muted') : null
      )
    );
    if (data.purpose) wrap.appendChild(h('p', {}, String(data.purpose)));
    if (data.blurb) wrap.appendChild(h('p', { class: 'app-note' }, String(data.blurb)));
    if (data.reason) wrap.appendChild(h('div', { class: 'app-state app-state-compact' }, h('p', { class: 'app-state-body' }, String(data.reason))));
    if (data.notice) wrap.appendChild(h('div', { class: 'app-notice' }, h('p', {}, String(data.notice))));
    wrap.appendChild(
      panel(
        'Series facts',
        { kicker: 'DEFINITION' },
        dataList([
          ['Coverage', data.coverage],
          ['Length', data.length],
          ['Languages', data.language_label],
          ['Language note', data.language_note],
          ['Published papers', data.paper_count],
          ['Approved minimum', data.minimum],
        ])
      )
    );
    const papers = Array.isArray(data.papers) ? data.papers : [];
    const papersChildren = [];
    if (papers.length === 0) {
      papersChildren.push(
        h('p', { class: 'app-note' }, 'No papers are published for this series yet. They appear only after the content gate passes.')
      );
    } else {
      papersChildren.push(
        h(
          'ul',
          { class: 'app-list' },
          papers.map((paper) =>
            h(
              'li',
              { class: 'app-list-item' },
              h(
                'div',
                { class: 'app-row-between' },
                h('span', { class: 'app-item-title' }, paper.title || 'Paper'),
                miniTagRow(
                  paper.recommended ? ['Recommended', 'signal'] : null,
                  paper.live_attempt_id ? ['Attempt in progress', 'beam'] : null
                )
              ),
              h(
                'p',
                { class: 'app-meta' },
                `${paper.question_count !== undefined ? paper.question_count : 0} ${pluralize(paper.question_count || 0, 'question', 'questions')} · ${paper.duration_min !== undefined ? paper.duration_min : '—'} min${paper.status ? ' · ' + humanize(paper.status) : ''}`
              )
            )
          )
        )
      );
    }
    papersChildren.push(
      h(
        'p',
        { class: 'app-note' },
        'Taking, submitting and reviewing a timed paper is not available in this app build yet. The papers listed here are the real published rows.'
      )
    );
    wrap.appendChild(panel('Papers', { kicker: 'PUBLISHED' }, papersChildren));
    shell.body.replaceChildren(wrap);
  }

  // ---------------------------------------------------------------------------
  // Progress
  // ---------------------------------------------------------------------------

  function stateTag(chapter) {
    return tag(chapter.state_label || humanize(chapter.state), stateTone(chapter.state));
  }

  function chapterEvidenceLine(chapter) {
    const evidence = chapter.evidence || {};
    const parts = [];
    if (evidence.practice_answers) {
      parts.push(
        `${evidence.practice_answers} ${pluralize(evidence.practice_answers, 'practice answer', 'practice answers')}${evidence.accuracy_pct !== null && evidence.accuracy_pct !== undefined ? ' · ' + evidence.accuracy_pct + '% correct' : ''}`
      );
    }
    if (evidence.concepts_touched) {
      parts.push(`${evidence.concepts_touched} ${pluralize(evidence.concepts_touched, 'concept', 'concepts')} touched`);
    }
    if (chapter.blocks_seen || chapter.blocks_total) {
      parts.push(
        `${chapter.blocks_seen || 0}${chapter.blocks_total !== null && chapter.blocks_total !== undefined ? ' of ' + chapter.blocks_total : ''} sections seen`
      );
    }
    if (evidence.last_activity_at) parts.push(`last activity ${fmtDateTime(evidence.last_activity_at)}`);
    if (parts.length === 0) return chapter.state === 'not_started' ? 'No activity recorded yet.' : 'No evidence recorded yet.';
    return parts.join(' · ');
  }

  function progressClassesBlock(data) {
    const classes = Array.isArray(data.classes) ? data.classes : [];
    if (classes.length === 0) {
      return h('p', { class: 'app-note' }, 'No chapters are in the catalogue yet, so there are no chapter states to show.');
    }
    const wrap = h('div', { class: 'app-col' });
    for (const group of classes) {
      const heading =
        group.class_level !== null && group.class_level !== undefined
          ? `Class ${group.class_level}`
          : 'Other recorded activity';
      const chapters = Array.isArray(group.chapters) ? group.chapters : [];
      const list = h('ul', { class: 'app-list' });
      for (const chapter of chapters) {
        list.appendChild(
          h(
            'li',
            { class: 'app-list-item app-chapter-item' },
            h(
              'div',
              { class: 'app-row-between' },
              h(
                'div',
                { class: 'app-item-main' },
                h('h3', { class: 'app-item-title' }, chapter.title || humanize(chapter.chapter_id)),
                h(
                  'p',
                  { class: 'app-meta' },
                  [chapter.chapter_no ? `Ch. ${chapter.chapter_no}` : null, chapter.slug || null, chapter.status && chapter.status !== 'unmatched' ? humanize(chapter.status) : null]
                    .filter(Boolean)
                    .join(' · ')
                )
              ),
              stateTag(chapter)
            ),
            h('p', { class: 'app-meta' }, chapterEvidenceLine(chapter)),
            chapter.lesson_url
              ? h('p', {}, h('a', { class: 'text-link', href: chapter.lesson_url }, 'Open lesson →'))
              : null
          )
        );
      }
      wrap.appendChild(panel(heading, { kicker: 'CHAPTER STATES' }, list));
    }
    return wrap;
  }

  function progressRulesDetails(data) {
    const rules = data.rules && typeof data.rules === 'object' ? data.rules : {};
    const items = [];
    if (rules.confident_min_answers !== undefined) {
      items.push(
        `Confident: at least ${rules.confident_min_answers} practice answers, ${rules.confident_min_accuracy_pct}% or higher accuracy, and at least ${rules.confident_recent_min_correct} of the last ${rules.confident_recent_window} correct.`
      );
    }
    if (rules.revision_min_answers !== undefined) {
      items.push(
        `Needs revision: at least ${rules.revision_min_answers} practice answers with accuracy under ${rules.revision_max_accuracy_pct}%.`
      );
    }
    if (rules.weekly_goal_days !== undefined) {
      items.push(`Weekly goal: ${rules.weekly_goal_days} active days.`);
    }
    items.push(
      'Not started: no activity on the chapter. Learning: lesson activity only. Practising: practice, test or explain-back activity before the confident or needs-revision thresholds.'
    );
    items.push(
      'Only practice answers carry a correct/incorrect bit today; tests and explain-backs count as practice activity without moving the accuracy figure. There is no ability score, ranking, or comparison with another student.'
    );
    return h(
      'details',
      { class: 'app-disclosure' },
      h('summary', {}, 'How these states are worked out'),
      h('ul', { class: 'app-bullet-list' }, items.map((text) => h('li', {}, text))),
      rules.version !== undefined ? h('p', { class: 'app-meta' }, `Rules version ${rules.version}`) : null
    );
  }

  async function renderProgress(seq, isCurrent) {
    const shell = viewShell({
      kicker: 'PROGRESS / CHAPTERS',
      title: 'States from your own events.',
      lead: 'Five states, computed from your own activity. No ability score, no ranking, no comparison with other students.',
    });
    mountView(shell);
    document.title = 'Progress — Zivon';
    shell.body.appendChild(loadingState('Loading your progress…'));
    let data;
    try {
      data = await api('/v1/progress/summary');
    } catch (err) {
      if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
      shell.body.replaceChildren(
        errorPanel(err, { title: 'Your progress could not load', retry: () => router() })
      );
      return;
    }
    if (!isCurrent()) return;
    const wrap = h('div', { class: 'app-col' });
    if (data.is_new) {
      wrap.appendChild(
        emptyBlock(
          'Your progress starts with your first activity.',
          'Open a lesson, read a section or answer a practice question. Chapter states and counts will show here after that.',
          [
            h('a', { class: 'btn btn-primary', href: '/courses/' }, 'Open a lesson'),
            h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Start a practice set'),
          ]
        )
      );
    }
    const counts = data.counts || {};
    const stats = [
      ['Chapters started', counts.chapters_started],
      ['Chapters finished', counts.chapters_completed],
      ['Practice answers · last 7 days', counts.practice_answers_7d],
      ['Active days · last 7 days', counts.active_days_7d],
      ['Bookmarks', counts.bookmarks],
    ];
    wrap.appendChild(
      panel(
        'Counts',
        { kicker: 'REAL NUMBERS', meta: data.generated_at ? `Generated ${fmtDateTime(data.generated_at)}` : null },
        h(
          'div',
          { class: 'app-stats' },
          stats.map(([label, value]) =>
            h('div', { class: 'app-stat' }, h('b', {}, value === undefined || value === null ? '—' : value), h('span', {}, label))
          )
        ),
        progressRulesDetails(data)
      )
    );
    wrap.appendChild(progressClassesBlock(data));
    if (Array.isArray(data.recent) && data.recent.length > 0) {
      wrap.appendChild(panel('Recent activity', { kicker: 'LATEST' }, recentActivityList(data.recent)));
    }
    shell.body.replaceChildren(wrap);
  }

  // ---------------------------------------------------------------------------
  // SWOT
  // ---------------------------------------------------------------------------

  const SWOT_QUADRANTS = [
    ['strength', 'Strengths', 'Solid work on chapters you have covered. Keep them warm.'],
    ['weakness', 'Weaknesses', 'Covered chapters where results trail the effort. Worth another pass.'],
    ['opportunity', 'Opportunities', 'Chapters where you do well but have not covered much ground yet.'],
    ['threat', 'Threats', 'Watch-outs: little coverage and low results so far. Start small, soon.'],
  ];

  function swotUrlApp(href) {
    if (typeof href !== 'string') return null;
    if (href.startsWith('/app/practice')) return '#/practice';
    if (href.startsWith('/app/progress')) return '#/progress';
    if (href.startsWith('/app/')) return '#/' + href.slice('/app/'.length);
    if (href.startsWith('/')) return href;
    return null;
  }

  function swotChapterCard(entry) {
    const metrics = entry.metrics || {};
    const evidence = Array.isArray(entry.evidence) ? entry.evidence : [];
    const rows = [
      ['Weighted accuracy', metrics.weighted_accuracy_pct !== null && metrics.weighted_accuracy_pct !== undefined ? metrics.weighted_accuracy_pct + '%' : 'Not enough data'],
      ['Coverage', metrics.coverage_pct !== null && metrics.coverage_pct !== undefined ? metrics.coverage_pct + '%' : 'Unknown'],
      ['Scored items', metrics.scored_items],
      ['Confidence', metrics.confidence ? humanize(metrics.confidence) : null],
    ];
    const next = entry.next_action && entry.next_action.text ? entry.next_action : null;
    const nextHref = next ? swotUrlApp(next.url) : null;
    const children = [
      h(
        'div',
        { class: 'app-row-between' },
        h('h3', { class: 'app-item-title' }, entry.title || humanize(entry.chapter_id)),
        miniTagRow(entry.exam_priority ? ['IMP', 'signal'] : null)
      ),
      h('p', { class: 'app-meta' }, `${entry.class_level !== null && entry.class_level !== undefined ? 'Class ' + entry.class_level + ' · ' : ''}${entry.rated ? 'Placed' : 'Unrated'}`),
      dataList(rows),
    ];
    if (evidence.length) children.push(h('ul', { class: 'app-bullet-list' }, evidence.map((line) => h('li', {}, String(line)))));
    if (entry.unrated_reason) children.push(h('p', { class: 'app-note' }, String(entry.unrated_reason)));
    if (next) {
      children.push(
        nextHref
          ? h('p', {}, h('a', { class: 'text-link', href: nextHref }, String(next.text)))
          : h('p', { class: 'app-note' }, String(next.text))
      );
    }
    return h('li', { class: 'app-list-item' }, children);
  }

  async function renderSwot(seq, isCurrent) {
    const shell = viewShell({
      kicker: 'SWOT / YOUR CHAPTERS',
      title: 'Where your effort is landing.',
      lead: 'A grid of your own chapters, placed by your own evidence. The method is shown exactly as the server computed it.',
    });
    mountView(shell);
    document.title = 'SWOT — Zivon';
    shell.body.appendChild(loadingState('Loading your SWOT…'));
    let data;
    try {
      data = await api('/v1/swot');
    } catch (err) {
      if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
      shell.body.replaceChildren(
        errorPanel(err, { title: 'Your SWOT could not load', retry: () => router() })
      );
      return;
    }
    if (!isCurrent()) return;
    const wrap = h('div', { class: 'app-col' });

    if (!data.enough_data) {
      const children = [];
      if (data.is_new) {
        children.push(
          emptyBlock(
            'Nothing to place yet.',
            'Answer some practice questions or record explain-backs. Your own chapters will be placed here after enough evidence.',
            [
              h('a', { class: 'btn btn-primary', href: '#/practice' }, 'Start practice'),
              h('a', { class: 'btn btn-ghost', href: '#/progress' }, 'See progress'),
            ]
          )
        );
      } else {
        children.push(
          emptyBlock(
            `Not enough evidence to place yet: ${data.rated_chapter_count || 0} of ${data.rated_min_chapters || 3} rated chapters.`,
            'Chapters with less evidence wait in their own row below. Nothing is guessed to fill a box.',
            [h('a', { class: 'btn btn-primary', href: '#/practice' }, 'Add practice evidence')]
          )
        );
      }
      wrap.appendChild(panel('Placement gate', { kicker: 'ENOUGH DATA' }, children));
      if (Array.isArray(data.unrated) && data.unrated.length > 0) {
        wrap.appendChild(
          panel(
            'Waiting for evidence',
            { kicker: 'UNRATED CHAPTERS' },
            h('ul', { class: 'app-list' }, data.unrated.map(swotChapterCard))
          )
        );
      }
    } else {
      const quadrants = data.quadrants && typeof data.quadrants === 'object' ? data.quadrants : {};
      const grid = h('div', { class: 'app-swot-grid' });
      for (const [key, label, blurb] of SWOT_QUADRANTS) {
        const entries = Array.isArray(quadrants[key]) ? quadrants[key] : [];
        const bodyChildren = [];
        if (entries.length === 0) {
          bodyChildren.push(h('p', { class: 'app-note' }, 'No chapters placed here yet.'));
        } else {
          bodyChildren.push(h('ul', { class: 'app-list' }, entries.map(swotChapterCard)));
        }
        grid.appendChild(
          panel(label, { kicker: 'SWOT', meta: `${entries.length} ${pluralize(entries.length, 'chapter', 'chapters')}` }, h('p', { class: 'app-note' }, blurb), bodyChildren)
        );
      }
      wrap.appendChild(grid);
      if (Array.isArray(data.unrated) && data.unrated.length > 0) {
        wrap.appendChild(
          panel(
            'Waiting for evidence',
            { kicker: 'UNRATED CHAPTERS' },
            h('ul', { class: 'app-list' }, data.unrated.map(swotChapterCard))
          )
        );
      }
    }

    // Method (GET /v1/swot/explain), loaded on demand so the grid arrives first.
    const methodPanel = panel('How this was computed', { kicker: 'METHOD' });
    const methodBody = methodPanel.querySelector('.app-panel-body');
    const explainButton = h(
      'button',
      { type: 'button', class: 'btn btn-ghost' },
      'Show the method and my numbers'
    );
    const methodStatus = statusEl();
    methodBody.appendChild(actionRow(explainButton));
    methodBody.appendChild(methodStatus);
    explainButton.addEventListener('click', async () => {
      if (explainButton.disabled) return;
      clearStatus(methodStatus);
      setButtonBusy(explainButton, true, 'Loading method…');
      try {
        const explain = await api('/v1/swot/explain');
        if (!isCurrent()) return;
        explainButton.remove();
        const children = [];
        if (Array.isArray(explain.method) && explain.method.length > 0) {
          children.push(h('ul', { class: 'app-bullet-list' }, explain.method.map((line) => h('li', {}, String(line)))));
        }
        if (Array.isArray(explain.metric_definitions) && explain.metric_definitions.length > 0) {
          children.push(
            h(
              'div',
              { class: 'app-col app-col-tight' },
              explain.metric_definitions.map((def) =>
                h('div', { class: 'app-metric-def' }, h('p', { class: 'micro-label' }, String(def.name || '')), h('p', {}, String(def.plain || '')))
              )
            )
          );
        }
        if (Array.isArray(explain.chapters) && explain.chapters.length > 0) {
          children.push(
            h(
              'ul',
              { class: 'app-list' },
              explain.chapters.map((entry) =>
                h(
                  'li',
                  { class: 'app-list-item' },
                  h('h3', { class: 'app-item-title' }, entry.title || humanize(entry.chapter_id)),
                  h(
                    'p',
                    { class: 'app-meta' },
                    `${entry.rated ? 'Placed: ' + humanize(entry.quadrant) : 'Unrated'}${entry.metrics && entry.metrics.weighted_accuracy_pct !== null && entry.metrics && entry.metrics.weighted_accuracy_pct !== undefined ? ' · accuracy ' + entry.metrics.weighted_accuracy_pct + '%' : ''}${entry.metrics && entry.metrics.coverage_pct !== null && entry.metrics && entry.metrics.coverage_pct !== undefined ? ' · coverage ' + entry.metrics.coverage_pct + '%' : ''}`
                  ),
                  entry.unrated_reason ? h('p', { class: 'app-note' }, String(entry.unrated_reason)) : null
                )
              )
            )
          );
        }
        methodBody.appendChild(h('div', { class: 'app-method' }, children));
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        setButtonBusy(explainButton, false);
        showFormError(methodStatus, err);
      }
    });
    wrap.appendChild(methodPanel);
    shell.body.replaceChildren(wrap);
  }

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------

  function localPrefsPanel() {
    const prefs = STATE.uiPrefs || Object.assign({}, DEFAULT_UI_PREFS);
    const panelEl = panel(
      'This browser only',
      { kicker: 'LOCAL UI PREFERENCES' },
      h(
        'p',
        { class: 'app-note' },
        'These four preferences are stored in this browser (localStorage). They are not sent to the server and are not tied to your account.'
      )
    );
    const body = panelEl.querySelector('.app-panel-body');
    const form = h('form', { class: 'app-form', novalidate: true });
    const language = selectEl(
      'pref-language',
      'pref_language',
      [
        ['en-IN', 'English'],
        ['hi-IN', 'हिंदी (Hindi)'],
        ['hinglish', 'Hinglish'],
      ],
      prefs.language,
      { autocomplete: 'off' }
    );
    const pace = selectEl(
      'pref-pace',
      'pref_pace',
      [
        ['slow', 'Slow'],
        ['normal', 'Normal'],
        ['fast', 'Fast'],
      ],
      prefs.readAloudPace,
      { autocomplete: 'off' }
    );
    const depth = selectEl(
      'pref-depth',
      'pref_depth',
      [
        ['short', 'Short'],
        ['balanced', 'Balanced'],
        ['deep', 'Deep'],
      ],
      prefs.tutorDepth,
      { autocomplete: 'off' }
    );
    const dataSaver = h('input', {
      type: 'checkbox',
      id: 'pref-data-saver',
      name: 'data_saver',
    });
    dataSaver.checked = Boolean(prefs.dataSaver);
    form.appendChild(field('Language', language, 'Default language preference on this device.'));
    form.appendChild(field('Read-aloud pace', pace, 'Preferred pace for read-aloud on this device.'));
    form.appendChild(field('Tutor depth', depth, 'Preferred amount of detail from the tutor on this device.'));
    form.appendChild(
      h(
        'div',
        { class: 'app-checkbox' },
        dataSaver,
        h('label', { for: 'pref-data-saver' }, 'Data saver'),
        h('p', { class: 'field-help' }, 'A local preference for lighter loading where the app supports it.')
      )
    );
    const status = statusEl();
    form.appendChild(status);
    const save = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Save local preferences');
    form.appendChild(actionRow(save));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      clearStatus(status);
      const next = {
        language: language.value,
        readAloudPace: pace.value,
        tutorDepth: depth.value,
        dataSaver: Boolean(dataSaver.checked),
      };
      STATE.uiPrefs = next;
      const saved = writeUiPrefs(next);
      if (saved) setStatus(status, 'Saved in this browser.', { tone: 'ok' });
      else setStatus(status, 'Could not write to this browser storage. The change is active for this page only.', { tone: 'error' });
    });
    body.appendChild(form);
    return panelEl;
  }

  function settingsProfilePanel(profileData) {
    const user = profileData && profileData.user ? profileData.user : {};
    const panelEl = panel(
      'Account profile',
      { kicker: 'ACCOUNT' },
      dataList([
        ['Email', user.email],
        ['Email verified', user.email_verified === true ? 'Yes' : 'Not yet'],
        ['Role', user.role],
        ['Password sign-in', profileData && profileData.password_set ? 'Set' : 'Not set'],
        ['Google sign-in', profileData && profileData.google_linked ? 'Linked' : 'Not linked'],
        ['Account created', user.created_at ? fmtDateTime(user.created_at) : null],
      ])
    );
    const body = panelEl.querySelector('.app-panel-body');
    const form = h('form', { class: 'app-form', novalidate: true });
    const displayName = h('input', {
      type: 'text',
      name: 'display_name',
      autocomplete: 'nickname',
      class: 'app-input',
      maxlength: '80',
    });
    displayName.value = user.display_name || '';
    const classLevel = selectEl(
      'profile-class',
      'class_level',
      [
        ['', 'Not set'],
        ['9', 'Class 9'],
        ['10', 'Class 10'],
        ['11', 'Class 11'],
        ['12', 'Class 12'],
      ],
      user.class_level === null || user.class_level === undefined ? '' : String(user.class_level),
      { autocomplete: 'off' }
    );
    const board = h('input', {
      type: 'text',
      name: 'board',
      class: 'app-input',
      maxlength: '40',
      autocomplete: 'off',
    });
    board.value = user.board || 'CBSE';
    const language = selectEl(
      'profile-language',
      'language',
      [
        ['en-IN', 'English'],
        ['hi-IN', 'हिंदी (Hindi)'],
        ['hinglish', 'Hinglish'],
      ],
      user.language || 'en-IN',
      { autocomplete: 'off' }
    );
    form.appendChild(field('Display name', displayName, 'Shown in the app header.'));
    form.appendChild(field('Class', classLevel, 'Used by Daily 5 and class-specific series.'));
    form.appendChild(field('Board', board, 'For example CBSE. Stored on your profile.'));
    form.appendChild(field('Language', language, 'Used for question and speaking language where available.'));
    const status = statusEl();
    form.appendChild(status);
    const save = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Save profile');
    form.appendChild(actionRow(save));
    let busy = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      clearStatus(status);
      const payload = {
        display_name: displayName.value.trim() || null,
        class_level: classLevel.value ? Number(classLevel.value) : null,
        board: board.value.trim() || 'CBSE',
        language: language.value,
      };
      busy = true;
      setButtonBusy(save, true, 'Saving…');
      setControlsDisabled([displayName, classLevel, board, language], true);
      try {
        const data = await api('/v1/me', { method: 'PATCH', body: payload });
        busy = false;
        setButtonBusy(save, false);
        setControlsDisabled([displayName, classLevel, board, language], false);
        const updatedUser = data && data.user ? data.user : null;
        if (updatedUser && STATE.session) {
          STATE.session.user = updatedUser;
          updateShell();
        }
        setStatus(status, 'Profile updated.', { tone: 'ok' });
      } catch (err) {
        if (err && err.code === 'E-AUTH-REQUIRED') return;
        busy = false;
        setButtonBusy(save, false);
        setControlsDisabled([displayName, classLevel, board, language], false);
        showFormError(status, err);
      }
    });
    body.appendChild(form);
    return panelEl;
  }

  function settingsPreferencesPanel(prefsData) {
    const prefs = prefsData || {};
    const maxChars = prefs.max_chars || 500;
    const unavailable = prefs.available === false;
    const panelEl = panel(
      'Personal instructions',
      { kicker: 'TUTOR PREFERENCES' },
      h(
        'p',
        { class: 'app-note' },
        'Tell the tutor how you like to be taught, in your own words. Applies from your next question. The server rejects contact details and system-style instructions.'
      )
    );
    const body = panelEl.querySelector('.app-panel-body');
    if (unavailable) {
      body.appendChild(
        h('p', { class: 'app-state app-state-compact' }, 'Personal instructions are turned off on this server right now. The saved value is read-only here.')
      );
    }
    const form = h('form', { class: 'app-form', novalidate: true });
    const textarea = h('textarea', {
      id: 'prefs-instructions',
      name: 'personal_instructions',
      rows: '4',
      maxlength: String(maxChars),
      class: 'app-input',
    });
    textarea.value = typeof prefs.personal_instructions === 'string' ? prefs.personal_instructions : '';
    const counter = h('p', { class: 'field-help' }, '');
    const updateCounter = () => {
      counter.textContent = `${textarea.value.length} of ${maxChars} characters${prefs.updated_at ? ' · last saved ' + fmtDateTime(prefs.updated_at) : ''}`;
    };
    textarea.addEventListener('input', updateCounter);
    updateCounter();
    const fieldEl = field('Instructions for the tutor', textarea, null);
    fieldEl.appendChild(counter);
    if (unavailable) {
      textarea.disabled = true;
    }
    form.appendChild(fieldEl);
    const status = statusEl();
    form.appendChild(status);
    const save = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Save instructions');
    const clear = h('button', { type: 'button', class: 'btn btn-ghost' }, 'Clear instructions');
    if (unavailable) {
      save.disabled = true;
      clear.disabled = true;
    }
    form.appendChild(actionRow(save, clear));
    let busy = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      clearStatus(status);
      busy = true;
      setButtonBusy(save, true, 'Saving…');
      setControlsDisabled([textarea], true);
      try {
        const data = await api('/v1/me/preferences', {
          method: 'PUT',
          body: { personal_instructions: textarea.value },
        });
        busy = false;
        setButtonBusy(save, false);
        setControlsDisabled([textarea], false);
        if (data && typeof data.personal_instructions === 'string') textarea.value = data.personal_instructions;
        updateCounter();
        setStatus(status, 'Instructions saved. They apply from your next question.', { tone: 'ok' });
      } catch (err) {
        if (err && err.code === 'E-AUTH-REQUIRED') return;
        busy = false;
        setButtonBusy(save, false);
        setControlsDisabled([textarea], false);
        let custom = null;
        if (err && err.code === 'E-VALIDATION' && err.reason === 'too_long') {
          custom = `Keep instructions to ${maxChars} characters or fewer.`;
        } else if (err && err.code === 'E-VALIDATION' && err.reason === 'contact_details') {
          custom = 'Remove contact details. Instructions should only describe how you want to be taught.';
        } else if (err && err.code === 'E-VALIDATION' && err.reason === 'system_instruction') {
          custom = 'Keep it about how you want explanations — do not write instructions for the tutor system.';
        }
        showFormError(status, err, custom ? { message: custom } : undefined);
      }
    });
    clear.addEventListener('click', async () => {
      if (busy) return;
      if (typeof window.confirm === 'function' && !window.confirm('Clear your personal instructions?')) return;
      clearStatus(status);
      busy = true;
      setButtonBusy(clear, true, 'Clearing…');
      setControlsDisabled([textarea], true);
      try {
        await api('/v1/me/preferences', { method: 'DELETE' });
        busy = false;
        setButtonBusy(clear, false);
        setControlsDisabled([textarea], false);
        textarea.value = '';
        updateCounter();
        setStatus(status, 'Instructions cleared.', { tone: 'ok' });
      } catch (err) {
        if (err && err.code === 'E-AUTH-REQUIRED') return;
        busy = false;
        setButtonBusy(clear, false);
        setControlsDisabled([textarea], false);
        showFormError(status, err);
      }
    });
    body.appendChild(form);
    return panelEl;
  }

  async function renderSettings(seq, isCurrent) {
    const shell = viewShell({
      kicker: 'ACCOUNT / SETTINGS',
      title: 'Your account, your data.',
      lead: 'Profile and tutor instructions live on the server. Four local UI preferences stay in this browser.',
    });
    mountView(shell);
    document.title = 'Settings — Zivon';
    shell.body.appendChild(loadingState('Loading your account…'));

    const [profileResult, prefsResult] = await Promise.allSettled([api('/v1/me'), api('/v1/me/preferences')]);
    if (!isCurrent()) return;
    const stack = h('div', { class: 'app-col' });

    stack.appendChild(localPrefsPanel());

    if (profileResult.status === 'fulfilled') {
      stack.appendChild(settingsProfilePanel(profileResult.value));
    } else if (!(profileResult.reason && profileResult.reason.code === 'E-AUTH-REQUIRED')) {
      stack.appendChild(
        panel('Account profile', { kicker: 'ACCOUNT' }, inlineError(profileResult.reason, { retry: () => router() }))
      );
    }

    if (prefsResult.status === 'fulfilled') {
      stack.appendChild(settingsPreferencesPanel(prefsResult.value));
    } else if (!(prefsResult.reason && prefsResult.reason.code === 'E-AUTH-REQUIRED')) {
      stack.appendChild(
        panel(
          'Personal instructions',
          { kicker: 'TUTOR PREFERENCES' },
          inlineError(prefsResult.reason, { retry: () => router() })
        )
      );
    }

    // Account actions: export, sign out, delete
    const actionPanel = panel(
      'Account data and access',
      { kicker: 'DATA & SECURITY' },
      h(
        'p',
        { class: 'app-note' },
        'Export downloads your account data as JSON. Signing out ends this browser session. Deleting your account is permanent; it removes your account, sessions, progress and saved conversations.'
      )
    );
    const actionBody = actionPanel.querySelector('.app-panel-body');
    const actionStatus = statusEl();
    const exportButton = h('button', { type: 'button', class: 'btn btn-ghost' }, 'Export account data (JSON)');
    exportButton.addEventListener('click', async () => {
      if (exportButton.disabled) return;
      clearStatus(actionStatus);
      setButtonBusy(exportButton, true, 'Preparing export…');
      try {
        const data = await api('/v1/me/export');
        if (!isCurrent()) return;
        setButtonBusy(exportButton, false);
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'zivon-export.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus(actionStatus, 'Export downloaded.', { tone: 'ok' });
      } catch (err) {
        if (!isCurrent() || (err && err.code === 'E-AUTH-REQUIRED')) return;
        setButtonBusy(exportButton, false);
        showFormError(actionStatus, err);
      }
    });
    const signOutButton = h('button', { type: 'button', class: 'btn btn-ghost' }, 'Sign out');
    signOutButton.addEventListener('click', () => {
      handleSignOut();
    });
    actionBody.appendChild(actionRow(exportButton, signOutButton));
    actionBody.appendChild(actionStatus);

    // Delete account, behind a disclosure and typed confirmation
    const deleteDetails = h('details', { class: 'app-danger' });
    deleteDetails.appendChild(h('summary', {}, 'Delete account'));
    deleteDetails.appendChild(
      h(
        'p',
        { class: 'app-note' },
        'This is permanent. Your account, progress, practice history, saved conversations, personal instructions and exports are removed. Type DELETE to confirm.'
      )
    );
    const deleteForm = h('form', { class: 'app-form', novalidate: true });
    const confirmInput = h('input', {
      type: 'text',
      name: 'confirm',
      autocomplete: 'off',
      class: 'app-input',
      maxlength: '16',
    });
    const deletePassword = h('input', {
      type: 'password',
      name: 'password',
      autocomplete: 'current-password',
      class: 'app-input',
    });
    deleteForm.appendChild(field('Type DELETE to confirm', confirmInput, 'Exactly DELETE, in capitals.'));
    deleteForm.appendChild(
      field(
        'Password (if you sign in with one)',
        deletePassword,
        'Google-only accounts can leave this blank. Password accounts must enter the current password.'
      )
    );
    const deleteStatus = statusEl();
    deleteForm.appendChild(deleteStatus);
    const deleteButton = h(
      'button',
      { type: 'submit', class: 'btn btn-primary app-btn-danger' },
      'Delete account permanently'
    );
    deleteForm.appendChild(actionRow(deleteButton));
    let deleting = false;
    deleteForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (deleting) return;
      clearStatus(deleteStatus);
      if (confirmInput.value.trim() !== 'DELETE') {
        setStatus(deleteStatus, 'Type DELETE exactly to confirm.', { tone: 'error' });
        confirmInput.focus();
        return;
      }
      deleting = true;
      setButtonBusy(deleteButton, true, 'Deleting…');
      setControlsDisabled([confirmInput, deletePassword], true);
      try {
        const body = { confirm: confirmInput.value.trim() };
        if (deletePassword.value) body.password = deletePassword.value;
        await api('/v1/me/delete', { method: 'POST', body: body });
        clearToGuest('Your account and its data were deleted.');
      } catch (err) {
        if (err && err.code === 'E-AUTH-REQUIRED') return;
        deleting = false;
        setButtonBusy(deleteButton, false);
        setControlsDisabled([confirmInput, deletePassword], false);
        let custom = null;
        if (err && err.code === 'E-AUTH-INVALID') custom = "That password didn't match. The account was not deleted.";
        if (err && err.code === 'E-CONFIRM-REQUIRED') custom = 'Type DELETE exactly to confirm.';
        showFormError(deleteStatus, err, custom ? { message: custom } : undefined);
      }
    });
    deleteDetails.appendChild(deleteForm);
    actionBody.appendChild(deleteDetails);

    stack.appendChild(actionPanel);

    // A small build note keeps the known gaps honest without hiding them.
    stack.appendChild(
      panel(
        'Not in this build',
        { kicker: 'KNOWN LIMITS' },
        h(
          'ul',
          { class: 'app-bullet-list' },
          h('li', {}, 'Admin tools are not part of this app.'),
          h('li', {}, 'Recording explain-backs is not available; saved attempts are shown read-only.'),
          h('li', {}, 'Starting, submitting and reviewing a timed test paper is not available; series and papers are listed read-only.')
        )
      )
    );

    shell.body.replaceChildren(stack);
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------

  async function boot() {
    try {
      document.documentElement.classList.remove('no-js');
      document.documentElement.classList.add('js');
    } catch (_err) {
      /* ignore */
    }
    STATE.uiPrefs = readUiPrefs();

    const skip = document.querySelector('[data-skip-link]');
    if (skip) {
      skip.addEventListener('click', (event) => {
        event.preventDefault();
        if (MAIN) MAIN.focus();
      });
    }
    if (SIGNOUT_BUTTON) SIGNOUT_BUTTON.addEventListener('click', handleSignOut);
    window.addEventListener('hashchange', () => {
      const hash = location.hash || '';
      if (hash && !hash.startsWith('#/')) return; // in-page anchors such as #main
      router();
    });
    window.addEventListener('online', updateBanners);
    window.addEventListener('offline', updateBanners);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') updateBanners();
    });

    VIEW.replaceChildren(loadingState('Loading your Zivon…'));
    updateBanners();
    await probeSession();
    STATE.bootDone = true;
    updateShell();
    if (!location.hash || !location.hash.startsWith('#/')) {
      history.replaceState(null, '', '#/dashboard');
    }
    updateBanners();
    await router();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
