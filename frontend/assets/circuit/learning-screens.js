/* Circuit — personalized study, tests/series, SWOT and admin surfaces. */

import {
  h, icon, readStore, api, apiEnabled, describeApiProblem, apiUrl, navigate, routeHref, langName,
} from './core.js';
import { authProblemText } from './auth-screens.js';
import { topicTitle } from './public-screens.js';

function topicForChapter(catalogue, chapterId) {
  return (catalogue.topics || []).find((topic) => topic.chapter_id === chapterId) || null;
}

function chapterHref(catalogue, chapterId, lang = 'en') {
  const topic = topicForChapter(catalogue, chapterId);
  if (!topic) return null;
  const slug = String(topic.href || '').split('/')[2];
  return slug ? routeHref(`lesson/${topic.course_id}/${slug}`, { lang }) : null;
}

function formatWhen(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
  } catch (_error) {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function spinnerCard(text) {
  return h('div', { class: 'state-card' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('p', { text }));
}

function noticeCard(title, body, links = [], variant = '') {
  return h('div', { class: `state-card ${variant}` },
    h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('info', 20) }),
    h('div', {},
      h('strong', { text: title }),
      h('p', { text: body }),
      links.length ? h('div', { class: 'state-links' }, ...links.map(([label, href]) => h('a', { class: 'text-link', href }, h('span', { text: label }), h('span', { html: icon('arrowRight', 15) })))) : null,
    ),
  );
}

function errorCard(message, retry) {
  const retryBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: 'Try again' });
  retryBtn.addEventListener('click', retry);
  return h('div', { class: 'state-card state-card-error', role: 'alert' },
    h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('info', 20) }),
    h('div', {}, h('strong', { text: 'That did not load.' }), h('p', { text: message }), retryBtn),
  );
}

function signInPrompt(next, title = 'Sign in to continue.') {
  return h('div', { class: 'state-card state-card-signin' },
    h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('user', 20) }),
    h('div', {},
      h('strong', { text: title }),
      h('p', { text: 'This surface is account-scoped. Reading lessons, checks, simulations and practice stay open without signing in.' }),
      h('div', { class: 'state-links' },
        h('a', { class: 'btn btn-primary btn-small', href: routeHref('login', { next }) }, h('span', { text: 'Sign in' })),
        h('a', { class: 'text-link', href: routeHref('catalogue') }, h('span', { text: 'Back to lessons' })),
      ),
    ),
  );
}

function newUuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function privacyLine() {
  return h('p', { class: 'compliance-notice' }, 'Practice questions are AI-generated in the board-exam style. They are not official CBSE questions.');
}

/* ======================================================================
   Personalized hub
   ====================================================================== */

export function personalizedHubScreen({ catalogue }) {
  const page = h('div', { class: 'page page-personalized' });
  const header = h('header', { class: 'page-head' },
    h('p', { class: 'eyebrow', text: 'Personalized study' }),
    h('h1', { text: 'A tutor that starts from one chapter and one doubt.' }),
    h('p', { class: 'page-lede', text: 'A personalized session teaches a small slice, asks one check at a time, and adapts its next step to your answer. Sessions are saved to your account and require the Zivon teaching service.' }),
  );
  const root = h('div', { class: 'personalized-root' });
  page.append(header, root);
  let destroyed = false;
  let statusMessage = '';

  function renderGuest() {
    root.replaceChildren(
      signInPrompt('personalized', 'Sign in to start personalized study.'),
      privacyLine(),
    );
  }

  function renderOffline() {
    root.replaceChildren(
      noticeCard(
        'Personalized teaching needs the Zivon backend.',
        'This static preview has no account or teaching service attached, so there are no saved sessions to invent. The backend exposes session create, turn, resume, export and delete endpoints; this screen is wired for them.',
        [['Read lessons while offline', routeHref('catalogue')], ['Try reviewed practice', routeHref('practice')]],
      ),
      privacyLine(),
    );
  }

  async function loadHub() {
    if (destroyed) return;
    root.replaceChildren(spinnerCard('Loading personalized study…'));
    const [usageResult, sessionsResult] = await Promise.allSettled([
      api.request('/v1/personalized/usage'),
      api.request('/v1/personalized/sessions?limit=20'),
    ]);
    if (destroyed) return;
    const usage = usageResult.status === 'fulfilled' ? usageResult.value : null;
    const usageProblem = usageResult.status === 'rejected' ? usageResult.reason : null;
    const sessions = sessionsResult.status === 'fulfilled' ? sessionsResult.value : null;
    const sessionsProblem = sessionsResult.status === 'rejected' ? sessionsResult.reason : null;
    if (!usage && !sessions && usageProblem?.code === 'E-AUTH-REQUIRED') {
      api.forgetSession();
      window.dispatchEvent(new CustomEvent('zivon:auth'));
      renderGuest();
      return;
    }
    root.replaceChildren();

    if (usageProblem || sessionsProblem) {
      const problem = usageProblem || sessionsProblem;
      if (problem?.code === 'E-AUTH-REQUIRED' || problem?.code === 'E-AUTH-INVALID') {
        api.forgetSession();
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        renderGuest();
        return;
      }
      root.append(noticeCard(
        'Personalized study is not ready on this deployment.',
        describeApiProblem(problem),
        [['Retry', 'javascript:void(0)']].length ? [] : [],
      ));
      // Still show the form so a retry after backend configuration is one reload away.
    }

    if (usage) {
      const turns = usage.turns || {};
      const artifacts = usage.artifacts || {};
      root.append(h('section', { class: 'quota-card card', 'aria-label': 'Personalized study allowance' },
        h('div', { class: 'quota-item' }, h('span', { class: 'card-kicker', text: 'Turns remaining' }), h('strong', { text: turns.remaining == null ? '—' : String(turns.remaining) }), h('span', { class: 'small-note', text: turns.cap != null ? `cap ${turns.cap}` : 'account allowance' })),
        h('div', { class: 'quota-item' }, h('span', { class: 'card-kicker', text: 'Session turn limit' }), h('strong', { text: '60' }), h('span', { class: 'small-note', text: 'hard cap per session' })),
        h('div', { class: 'quota-item' }, h('span', { class: 'card-kicker', text: 'Artifacts left' }), h('strong', { text: artifacts.remaining == null ? '—' : String(artifacts.remaining) }), h('span', { class: 'small-note', text: artifacts.cap != null ? `cap ${artifacts.cap}` : 'when enabled' })),
        h('div', { class: 'quota-item' }, h('span', { class: 'card-kicker', text: 'Resets' }), h('strong', { class: 'quota-date', text: usage.reset_at ? formatWhen(usage.reset_at) : '—' }), h('span', { class: 'small-note', text: '00:00 IST daily quota' })),
        usage.enabled === false ? h('p', { class: 'notice', text: 'Personalized features are disabled by deployment configuration.' }) : null,
      ));
    }

    /* create a session */
    const chapterSelect = h('select', { id: 'pl-chapter' },
      h('option', { value: '', text: 'Let my doubt pick the chapter' }),
      ...(catalogue.topics || []).map((topic) => h('option', { value: topic.chapter_id, text: `Class ${topic.class} · ${topicTitle(topic)}` })),
    );
    const conceptSelect = h('select', { id: 'pl-concept', disabled: true });
    const updateConcepts = () => {
      const topic = topicForChapter(catalogue, chapterSelect.value);
      conceptSelect.replaceChildren(h('option', { value: '', text: 'Whole chapter' }));
      if (topic?.concepts?.length) {
        for (const concept of topic.concepts) {
          conceptSelect.append(h('option', { value: concept.concept_id, text: concept.title || concept.concept_id }));
        }
        conceptSelect.disabled = false;
      } else {
        conceptSelect.disabled = true;
      }
    };
    chapterSelect.addEventListener('change', updateConcepts);
    const weakness = h('textarea', { id: 'pl-weakness', rows: 3, maxlength: 500, placeholder: 'What feels shaky? Example: I lose marks when the circuit has two bulbs in series.' });
    const weaknessCount = h('span', { class: 'char-count', text: '0/500' });
    weakness.addEventListener('input', () => { weaknessCount.textContent = `${weakness.value.length}/500`; });
    const skipDiagnostic = h('input', { type: 'checkbox', id: 'pl-skip-diagnostic' });
    const formStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const startBtn = h('button', { type: 'submit', class: 'btn btn-primary btn-large' }, h('span', { text: 'Start a personalized session' }), h('span', { html: icon('arrowRight', 18) }));
    const createForm = h('form', { class: 'personalized-form card' },
      h('p', { class: 'card-kicker', text: 'New session' }),
      h('h2', { text: 'What should we work on?' }),
      h('div', { class: 'field-row' },
        h('div', { class: 'field' }, h('label', { for: 'pl-chapter', text: 'Chapter' }), chapterSelect, h('p', { class: 'field-hint', text: 'Leave this blank only if your doubt names one chapter clearly.' })),
        h('div', { class: 'field' }, h('label', { for: 'pl-concept', text: 'Focus concept (optional)' }), conceptSelect),
      ),
      h('div', { class: 'field' },
        h('label', { for: 'pl-weakness', text: 'What feels shaky? (optional)' }),
        weakness, weaknessCount,
        h('p', { class: 'field-hint', text: 'Do not include your name, phone number, email or school. A sentence about the physics is enough.' }),
      ),
      h('label', { class: 'check-toggle', for: 'pl-skip-diagnostic' }, skipDiagnostic, h('span', { text: 'Skip the quick diagnostic and start teaching' })),
      formStatus,
      h('div', { class: 'form-actions' }, startBtn),
    );
    createForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const weaknessText = weakness.value.trim();
      if (!chapterSelect.value && !weaknessText) {
        formStatus.className = 'form-status is-error';
        formStatus.textContent = 'Choose a chapter or describe what you want to work on.';
        chapterSelect.focus();
        return;
      }
      startBtn.disabled = true;
      formStatus.className = 'form-status';
      formStatus.textContent = 'Starting the session…';
      try {
        const body = {
          chapter_id: chapterSelect.value || undefined,
          concept_ids: conceptSelect.value ? [conceptSelect.value] : undefined,
          weakness_text: weaknessText || undefined,
          skip_diagnostic: skipDiagnostic.checked,
        };
        const result = await api.request('/v1/personalized/sessions', { method: 'POST', csrf: true, body });
        if (result?.session_id) {
          navigate(`personalized/session/${encodeURIComponent(result.session_id)}`);
        } else {
          formStatus.className = 'form-status is-error';
          formStatus.textContent = 'The service replied without a session id. Try again.';
          startBtn.disabled = false;
        }
      } catch (problem) {
        formStatus.className = 'form-status is-error';
        formStatus.textContent = describeApiProblem(problem);
        startBtn.disabled = false;
      }
    });

    /* saved sessions */
    const items = Array.isArray(sessions?.items) ? sessions.items : [];
    const sessionsStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite', text: statusMessage });
    const list = h('div', { class: 'saved-sessions' });
    const renderList = () => {
      list.replaceChildren();
      if (sessionsProblem) {
        list.append(h('p', { class: 'small-note', text: 'Saved sessions could not be loaded right now.' }));
        return;
      }
      if (!items.length) {
        list.append(h('div', { class: 'empty-state empty-inline' },
          h('h3', { text: 'No saved personalized sessions yet.' }),
          h('p', { text: 'Start one above. Sessions are saved to the account and can be exported or deleted from here.' }),
        ));
        return;
      }
      for (const item of items) {
        const href = routeHref(`personalized/session/${encodeURIComponent(item.session_id)}`);
        const topic = topicForChapter(catalogue, item.chapter_id);
        const rowStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
        const openLink = h('a', { class: 'btn btn-primary btn-small', href }, h('span', { text: 'Open' }));
        const resumeBtn = item.status === 'completed' ? h('button', { type: 'button', class: 'btn btn-quiet btn-small', text: 'Resume' }) : null;
        if (resumeBtn) resumeBtn.addEventListener('click', async () => {
          resumeBtn.disabled = true;
          rowStatus.textContent = 'Reopening…';
          try {
            const resumed = await api.request(`/v1/personalized/sessions/${encodeURIComponent(item.session_id)}/resume`, { method: 'POST', csrf: true });
            if (resumed?.status) {
              $navigateSession(item.session_id);
            }
          } catch (problem) {
            rowStatus.className = 'form-status is-error';
            rowStatus.textContent = problem.code === 'E-PL-TURN-CAP'
              ? 'This session used its 60-turn limit. Start a new session instead.'
              : describeApiProblem(problem);
            resumeBtn.disabled = false;
          }
        });
        const exportLink = h('a', { class: 'btn btn-quiet btn-small', href: apiUrl(`/v1/personalized/sessions/${encodeURIComponent(item.session_id)}/export`), download: `zivon-session-${item.session_id}.json`, text: 'Export' });
        const deleteBtn = h('button', { type: 'button', class: 'btn btn-quiet btn-small', text: 'Delete' });
        const confirmBox = h('div', { class: 'confirm-box', hidden: true },
          h('p', { text: 'Delete this saved session and its messages? This cannot be undone.' }),
          h('div', { class: 'dialog-actions' },
            h('button', { type: 'button', class: 'btn btn-quiet btn-small', text: 'Cancel', onclick: () => { confirmBox.hidden = true; } }),
            h('button', { type: 'button', class: 'btn btn-danger btn-small', text: 'Delete session', onclick: async () => {
              try {
                await api.request(`/v1/personalized/sessions/${encodeURIComponent(item.session_id)}`, { method: 'DELETE', csrf: true });
                list.querySelector(`[data-session-row="${CSS.escape(item.session_id)}"]`)?.remove();
                if (!list.querySelector('.session-row')) {
                  list.append(h('p', { class: 'small-note', text: 'No saved personalized sessions left.' }));
                }
              } catch (problem) {
                rowStatus.className = 'form-status is-error';
                rowStatus.textContent = describeApiProblem(problem);
                confirmBox.hidden = true;
              }
            } }),
          ),
        );
        deleteBtn.addEventListener('click', () => { confirmBox.hidden = false; });
        list.append(h('article', { class: 'session-row card', dataset: { sessionRow: item.session_id } },
          h('div', { class: 'session-row-main' },
            h('div', { class: 'session-row-title' },
              h('h3', {}, h('a', { class: 'inline-link', href }, h('span', { text: item.title || (topic ? topicTitle(topic) : 'Personalized session') }))),
              h('span', { class: `pill ${item.status === 'completed' ? 'pill-neutral' : 'pill-good'}`, text: String(item.status || 'session').replace(/_/g, ' ') }),
            ),
            h('p', { class: 'session-row-meta', text: `${topic ? `Class ${topic.class} · ` : ''}${item.stage || 'stage'} · ${item.turn_count ?? 0} turns · ${item.updated_at || item.last_turn_at ? `updated ${formatWhen(item.last_turn_at || item.updated_at)}` : 'not started'}` }),
            h('p', { class: 'session-row-meta', text: item.deletes_at ? `Scheduled deletion ${formatWhen(item.deletes_at)}` : 'Retention schedule not returned by the API.' }),
          ),
          h('div', { class: 'session-row-actions' }, openLink, resumeBtn, exportLink, deleteBtn),
          rowStatus,
          confirmBox,
        ));
      }
    };
    renderList();
    root.append(
      createForm,
      h('section', { class: 'saved-sessions-section', 'aria-labelledby': 'saved-sessions-title' },
        h('div', { class: 'section-head-inline' },
          h('div', {}, h('p', { class: 'card-kicker', text: 'Saved conversations' }), h('h2', { id: 'saved-sessions-title', text: 'Pick up an earlier session' })),
          h('a', { class: 'text-link', href: routeHref('settings') }, h('span', { text: 'Personal instructions' }), h('span', { html: icon('arrowRight', 15) })),
        ),
        sessionsStatus,
        list,
      ),
    );
    root.append(privacyLine());
  }

  function $navigateSession(sessionId) {
    navigate(`personalized/session/${encodeURIComponent(sessionId)}`);
  }

  async function init() {
    if (!apiEnabled()) { renderOffline(); return; }
    root.replaceChildren(spinnerCard('Checking your account…'));
    try {
      const session = await api.refreshSession();
      if (destroyed) return;
      if (!session.authenticated) { renderGuest(); return; }
      await loadHub();
    } catch (problem) {
      if (destroyed) return;
      root.replaceChildren(errorCard(describeApiProblem(problem), init));
    }
  }
  init();
  return { element: page, cleanup() { destroyed = true; } };
}

/* ======================================================================
   Personalized session
   ====================================================================== */

export function personalizedSessionScreen({ catalogue, route }) {
  const sessionId = route.segments[2] || '';
  const page = h('div', { class: 'page page-personalized-session' });
  const root = h('div', { class: 'session-root' });
  page.append(root);
  let destroyed = false;
  let detail = null;
  let messages = [];
  let flash = '';
  let busy = false;
  let showDeleteConfirm = false;

  function backHeader() {
    return h('a', { class: 'back-link', href: routeHref('personalized') }, h('span', { html: icon('arrowLeft', 16) }), h('span', { text: 'All personalized sessions' }));
  }

  async function loadSession({ keepFlash = false } = {}) {
    if (destroyed) return;
    if (!sessionId) {
      root.replaceChildren(noticeCard('No session was named.', 'Go back to personalized study and choose a session.', [['Personalized study', routeHref('personalized')]]));
      return;
    }
    if (!apiEnabled()) {
      page.prepend(backHeader());
      root.replaceChildren(noticeCard(
        'Personalized sessions need the Zivon backend.',
        'This static preview has no personalized teaching service attached. There is no fake transcript or model reply here.',
        [['Read a lesson', routeHref('catalogue')]],
      ));
      return;
    }
    if (!keepFlash) flash = '';
    if (!detail) root.replaceChildren(spinnerCard('Checking your account…'));
    try {
      const sess = await api.refreshSession();
      if (destroyed) return;
      if (!sess.authenticated) {
        page.prepend(backHeader());
        root.replaceChildren(signInPrompt('personalized', 'Sign in to open a personalized session.'));
        return;
      }
      if (!detail) root.replaceChildren(spinnerCard('Loading the session…'));
      const payload = await api.request(`/v1/personalized/sessions/${encodeURIComponent(sessionId)}`);
      if (destroyed) return;
      detail = payload;
      messages = Array.isArray(payload.messages) ? [...payload.messages] : [];
      renderSession();
    } catch (problem) {
      if (destroyed) return;
      if (problem.code === 'E-AUTH-REQUIRED' || problem.code === 'E-AUTH-INVALID') {
        api.forgetSession();
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        root.replaceChildren(signInPrompt('personalized'));
        return;
      }
      if (problem.code === 'E-NOT-FOUND') {
        root.replaceChildren(noticeCard('That session was not found.', 'It may have been deleted, or it belong to another account.', [['Back to personalized study', routeHref('personalized')]]));
        return;
      }
      root.replaceChildren(errorCard(describeApiProblem(problem), () => loadSession()));
    }
  }

  const STATUS_PILL = (status) => `pill ${status === 'active' ? 'pill-good' : status === 'completed' ? 'pill-neutral' : 'pill-warn'}`;

  function sortedMessages() {
    return [...messages].sort((a, b) => {
      const ta = Number(a.turn_index ?? 0);
      const tb = Number(b.turn_index ?? 0);
      return ta - tb;
    });
  }

  function findOpenCheck() {
    const last = detail?.session?.state?.last_check;
    if (!last || !last.open) return null;
    const fromMessages = messages.find((message) => message.kind === 'check' && message.payload?.check_id === last.check_id);
    return fromMessages ? { check: fromMessages.payload, meta: last } : null;
  }

  async function sendTurn(payload, onErrorButton) {
    if (busy) return;
    busy = true;
    flash = '';
    if (onErrorButton) onErrorButton.disabled = true;
    try {
      const response = await api.request(`/v1/personalized/sessions/${encodeURIComponent(sessionId)}/turns`, {
        method: 'POST', csrf: true, headers: { Accept: 'application/json' },
        body: { client_turn_id: newUuid(), ...payload },
      });
      if (destroyed) return;
      const errorEvent = (response?.events || []).find((event) => event.event === 'turn.error');
      if (errorEvent) {
        const ep = errorEvent.payload || {};
        const text = describeApiProblem({ code: ep.code, retryable: ep.retryable, payload: ep });
        await loadSession({ keepFlash: true });
        if (!destroyed) {
          flash = text;
          renderSession();
        }
        return;
      }
      const done = (response?.events || []).find((event) => event.event === 'turn.done');
      const quotaLine = done?.payload?.quota?.remaining != null ? ` · ${done.payload.quota.remaining} turns left today` : '';
      flash = `Turn complete${quotaLine}.`;
      await loadSession({ keepFlash: true });
    } catch (problem) {
      if (destroyed) return;
      flash = describeApiProblem(problem);
      renderSession();
    } finally {
      busy = false;
      if (onErrorButton) onErrorButton.disabled = false;
    }
  }

  async function loadEarlier() {
    const ordered = sortedMessages();
    if (!ordered.length) return;
    const before = ordered[0].turn_index;
    try {
      const payload = await api.request(`/v1/personalized/sessions/${encodeURIComponent(sessionId)}/messages?before=${encodeURIComponent(before)}&limit=50`);
      const older = Array.isArray(payload?.items) ? payload.items : [];
      const known = new Set(messages.map((message) => message.message_id));
      const fresh = older.filter((message) => !known.has(message.message_id));
      if (fresh.length) {
        messages = [...fresh, ...messages];
        renderSession();
      } else {
        flash = 'No earlier messages were returned.';
        renderSession();
      }
    } catch (problem) {
      flash = describeApiProblem(problem);
      renderSession();
    }
  }

  async function endSession() {
    if (busy) return;
    busy = true;
    flash = '';
    try {
      await api.request(`/v1/personalized/sessions/${encodeURIComponent(sessionId)}/end`, { method: 'POST', csrf: true });
      flash = 'Session ended. You can resume it later while under the turn cap.';
      await loadSession({ keepFlash: true });
    } catch (problem) {
      flash = describeApiProblem(problem);
      renderSession();
    } finally { busy = false; }
  }

  async function resumeSession() {
    if (busy) return;
    busy = true;
    flash = '';
    try {
      await api.request(`/v1/personalized/sessions/${encodeURIComponent(sessionId)}/resume`, { method: 'POST', csrf: true });
      flash = 'Session reopened. Continue where you left off.';
      await loadSession({ keepFlash: true });
    } catch (problem) {
      flash = problem.code === 'E-PL-TURN-CAP'
        ? 'This session used its 60-turn limit. Start a new session instead of resuming.'
        : describeApiProblem(problem);
      renderSession();
    } finally { busy = false; }
  }

  async function deleteSession() {
    if (busy) return;
    busy = true;
    try {
      await api.request(`/v1/personalized/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE', csrf: true });
      navigate('personalized');
    } catch (problem) {
      flash = describeApiProblem(problem);
      showDeleteConfirm = false;
      renderSession();
    } finally { busy = false; }
  }

  function renderMessage(message) {
    if (!message) return null;
    if (message.kind === 'check') return null;
    if (message.kind === 'artifact_ref') {
      return h('div', { class: 'message message-system' }, h('p', { text: 'This turn referenced a generated interactive artifact. Artifact rendering is not implemented in this concept.' }));
    }
    const text = message.text || message.payload?.explanation || message.payload?.text || '';
    if (!text) return null;
    const isUser = message.role === 'student' || message.role === 'user';
    const citations = Array.isArray(message.payload?.citations) ? message.payload.citations.length : 0;
    return h('article', { class: `message ${isUser ? 'message-user' : 'message-tutor'}` },
      h('div', { class: 'message-meta' },
        h('span', { class: 'message-role', text: isUser ? 'You' : 'Zivon' }),
        message.kind === 'feedback' ? h('span', { class: 'pill pill-neutral', text: 'Feedback' }) : null,
        message.kind === 'teach' ? h('span', { class: 'pill pill-neutral', text: 'Teaching' }) : null,
      ),
      h('div', { class: 'message-text prose' }, ...String(text).split(/\n{2,}/).filter(Boolean).map((para) => h('p', { text: para }))),
      citations ? h('p', { class: 'small-note', text: `${citations} source citation${citations === 1 ? '' : 's'} attached in the backend payload.` }) : null,
    );
  }

  function renderSession() {
    if (!detail) return;
    const { session, quota } = detail;
    const topic = topicForChapter(catalogue, session.chapter_id);
    const lessonLink = chapterHref(catalogue, session.chapter_id);
    const openState = findOpenCheck();
    const completed = session.status === 'completed' || session.status === 'ended';
    const active = !completed;
    const turnCount = Number(session.turn_count || 0);
    const atCap = turnCount >= 60;
    const ordered = sortedMessages();
    const openCheckMeta = detail.session?.state?.last_check;

    const transcript = h('section', { class: 'transcript card', 'aria-labelledby': 'transcript-title' },
      h('div', { class: 'section-head-inline' },
        h('div', {}, h('p', { class: 'card-kicker', text: 'Conversation' }), h('h2', { id: 'transcript-title', text: 'Teaching slices and feedback' })),
        messages.length >= 50 ? h('button', { type: 'button', class: 'btn btn-quiet btn-small', text: 'Load earlier messages', onclick: loadEarlier }) : null,
      ),
      ordered.length ? h('div', { class: 'message-list' }, ...ordered.map(renderMessage).filter(Boolean))
        : h('p', { class: 'empty-inline', text: 'No messages are stored for this session yet. Continue to let the tutor begin.' }),
    );

    /* current check or continue */
    let interaction = null;
    if (active && atCap) {
      interaction = noticeCard('This session has reached its 60-turn cap.', 'The cap is never bypassed by resuming. Start a new session to keep going.', [['Start a new session', routeHref('personalized')]], 'state-card-compact');
    } else if (active && openState) {
      const check = openState.check;
      const kind = check.kind === 'numeric' ? 'numeric' : 'mcq';
      const checkQuestion = check.question || 'Your next check';
      const options = Array.isArray(check.options) ? check.options : [];
      const feedback = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
      const answerControls = [];
      let formBody;
      if (kind === 'numeric') {
        const input = h('input', { type: 'text', id: 'pl-answer', class: 'numeric-input', inputmode: 'decimal', autocomplete: 'off' });
        answerControls.push(input);
        formBody = h('div', { class: 'field' },
          h('label', { for: 'pl-answer', text: 'Your answer' }),
          input,
          check.unit ? h('p', { class: 'field-hint', text: `Give the number in ${check.unit}.` }) : null,
        );
      } else {
        const name = `pl-check-${check.check_id}`;
        formBody = h('fieldset', { class: 'check-options' },
          h('legend', { class: 'sr-only', text: checkQuestion }),
          ...options.map((option, index) => {
            const optionId = option?.id ?? String.fromCharCode(65 + index);
            const text = option?.text ?? option?.label ?? String(option);
            const id = `${name}-${index}`;
            const input = h('input', { type: 'radio', name, id, value: String(optionId) });
            answerControls.push(input);
            return h('label', { class: 'option-row', for: id },
              input,
              h('span', { class: 'option-radio', 'aria-hidden': 'true' }),
              h('span', { class: 'option-letter', text: String(optionId) }),
              h('span', { class: 'option-text', text }),
            );
          }),
        );
      }
      const submit = h('button', { type: 'submit', class: 'btn btn-primary', text: 'Submit answer' });
      const answerForm = h('form', { class: 'pl-check-form' },
        h('p', { class: 'card-kicker', text: 'One check at a time' }),
        h('h2', { text: checkQuestion }),
        check.level ? h('p', { class: 'small-note', text: `Level ${check.level}${check.unit ? ` · ${check.unit}` : ''}` }) : null,
        formBody, feedback,
        h('div', { class: 'form-actions' }, submit),
      );
      answerForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const chosen = answerControls.find((input) => input.type === 'radio' && input.checked);
        const raw = kind === 'numeric' ? answerControls[0].value.trim() : (chosen?.value || '');
        if (!raw) {
          feedback.className = 'form-status is-error';
          feedback.textContent = kind === 'numeric' ? 'Enter a number first.' : 'Choose an option first.';
          return;
        }
        await sendTurn({ action: 'answer', check_id: check.check_id, answer: raw }, submit);
      });
      interaction = h('section', { class: 'pl-interaction card' }, answerForm);
    } else if (active) {
      const continueBtn = h('button', { type: 'button', class: 'btn btn-primary btn-large' },
        h('span', { text: session.stage === 'diagnose' ? 'Continue with the diagnostic' : 'Continue with Zivon' }),
        h('span', { html: icon('arrowRight', 18) }),
      );
      continueBtn.addEventListener('click', () => sendTurn({ action: 'continue' }, continueBtn));
      const followup = h('input', { type: 'text', id: 'pl-message', maxlength: 1000, placeholder: 'Ask a follow-up about this step…' });
      const followupBtn = h('button', { type: 'submit', class: 'btn btn-quiet', text: 'Send message' });
      const followupForm = h('form', { class: 'pl-followup' },
        h('label', { class: 'sr-only', for: 'pl-message', text: 'Follow-up message' }),
        followup, followupBtn,
      );
      followupForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const text = followup.value.trim();
        if (!text) return;
        await sendTurn({ action: 'message', text }, followupBtn);
      });
      interaction = h('section', { class: 'pl-interaction card' },
        h('p', { class: 'card-kicker', text: session.stage === 'diagnose' ? 'Quick diagnostic' : 'Next step' }),
        h('h2', { text: session.stage === 'diagnose' ? 'Let Zivon see what you already know.' : 'Ready for the next teaching slice.' }),
        h('p', { class: 'small-note', text: 'Zivon will teach a small piece, then ask one check based on this lesson. Answers are scored by the backend, not by the browser.' }),
        h('div', { class: 'form-actions' }, continueBtn),
        h('div', { class: 'pl-followup-wrap' }, followupForm),
      );
    } else {
      interaction = h('section', { class: 'pl-interaction card' },
        h('p', { class: 'card-kicker', text: 'Session ended' }),
        h('h2', { text: 'This session is complete.' }),
        h('p', { class: 'small-note', text: 'Completed sessions can be reopened with Resume while under the 60-turn cap. Their messages are retained according to the backend retention policy.' }),
        h('div', { class: 'form-actions' }, h('button', { type: 'button', class: 'btn btn-primary', text: 'Resume session', onclick: resumeSession })),
      );
    }

    const actions = h('div', { class: 'session-actions' },
      lessonLink ? h('a', { class: 'btn btn-quiet', href: lessonLink }, h('span', { text: 'Open this chapter' })) : null,
      h('a', { class: 'btn btn-quiet', href: apiUrl(`/v1/personalized/sessions/${encodeURIComponent(sessionId)}/export`), download: `zivon-session-${sessionId}.json` }, h('span', { text: 'Export session' })),
      active ? h('button', { type: 'button', class: 'btn btn-quiet', text: 'End session', onclick: endSession }) : null,
      h('button', { type: 'button', class: 'btn btn-quiet', text: 'Delete session', onclick: () => { showDeleteConfirm = true; renderSession(); } }),
    );

    root.replaceChildren(
      h('div', { class: 'session-top' }, backHeader()),
      h('header', { class: 'session-head' },
        h('div', {},
          h('p', { class: 'eyebrow', text: 'Personalized study' }),
          h('h1', { text: session.title || (topic ? topicTitle(topic) : 'Personalized session') }),
          h('div', { class: 'lesson-badges' },
            h('span', { class: STATUS_PILL(session.status), text: session.status || 'session' }),
            h('span', { class: 'badge badge-ink', text: `Stage: ${String(session.stage || '—').replace(/_/g, ' ')}` }),
            h('span', { class: 'badge badge-ink', text: `Turns used: ${turnCount} / 60` }),
            topic ? h('span', { class: 'badge badge-teal', text: `Class ${topic.class} Physics` }) : null,
          ),
        ),
        h('div', { class: 'session-quota' },
          h('span', { class: 'card-kicker', text: 'Today’s allowance' }),
          h('strong', { text: quota?.turns_remaining == null ? '—' : `${quota.turns_remaining} turns left` }),
          quota?.reset_at ? h('span', { class: 'small-note', text: `Resets ${formatWhen(quota.reset_at)}` }) : null,
        ),
      ),
      flash ? h('p', { class: 'form-status session-flash', role: 'status', 'aria-live': 'polite', text: flash }) : null,
      h('div', { class: 'session-grid' },
        h('div', { class: 'session-main' }, interaction, transcript),
        h('aside', { class: 'session-aside' },
          h('section', { class: 'card session-facts' },
            h('p', { class: 'card-kicker', text: 'This session' }),
            h('dl', { class: 'fact-list' },
              h('dt', { text: 'Chapter' }), h('dd', { text: topic ? topicTitle(topic) : session.chapter_id || '—' }),
              h('dt', { text: 'Mode' }), h('dd', { text: session.mode || 'learning' }),
              h('dt', { text: 'Status' }), h('dd', { text: session.status || '—' }),
              h('dt', { text: 'Stage' }), h('dd', { text: session.stage || '—' }),
              session.created_at ? h('dt', { text: 'Started' }) : null, session.created_at ? h('dd', { text: formatWhen(session.created_at) }) : null,
            ),
          ),
          h('section', { class: 'card' },
            h('p', { class: 'card-kicker', text: 'Retention & data' }),
            h('p', { class: 'small-note', text: 'Personalized sessions are stored by the backend so you can resume them. Export or delete this session above. Personal instructions are managed in Settings.' }),
            h('a', { class: 'text-link', href: routeHref('settings') }, h('span', { text: 'Open settings' }), h('span', { html: icon('arrowRight', 15) })),
          ),
          h('section', { class: 'card' },
            h('p', { class: 'card-kicker', text: 'Questions' }),
            h('p', { class: 'small-note', text: 'This screen shows only backend-returned transcript text and checks. It does not invent a reply when the model is unavailable.' }),
          ),
        ),
      ),
      h('div', { class: 'session-footer-actions' }, actions),
      showDeleteConfirm ? h('div', { class: 'confirm-box' },
        h('p', { text: 'Delete this session and all of its messages? This is permanent.' }),
        h('div', { class: 'dialog-actions' },
          h('button', { type: 'button', class: 'btn btn-quiet', text: 'Cancel', onclick: () => { showDeleteConfirm = false; renderSession(); } }),
          h('button', { type: 'button', class: 'btn btn-danger', text: 'Delete permanently', onclick: deleteSession }),
        ),
      ) : null,
      h('div', { class: 'compliance-footer' }, privacyLine()),
    );
  }

  loadSession();
  return { element: page, cleanup() { destroyed = true; } };
}

/* ======================================================================
   Tests / series
   ====================================================================== */

export function testsScreen({ catalogue }) {
  const page = h('div', { class: 'page page-tests' });
  void catalogue;
  page.append(h('header', { class: 'page-head' },
    h('p', { class: 'eyebrow', text: 'Tests & series' }),
    h('h1', { text: 'Exam-pattern practice, labelled for what it is.' }),
    h('p', { class: 'page-lede', text: 'Series and tests are generated by the Zivon backend from reviewed question banks. This concept shows only what the backend publishes — no invented papers, ranks or predicted marks.' }),
  ));
  const root = h('div', { class: 'tests-root' });
  page.append(root);
  let destroyed = false;

  async function load() {
    if (!apiEnabled()) {
      root.replaceChildren(
        noticeCard(
          'Tests and series need the Zivon backend.',
          'This static build has no test engine attached. Use reviewed practice on this device, or connect the backend to list live series and your test history.',
          [['Open practice', routeHref('practice')], ['Open lessons', routeHref('catalogue')]],
        ),
      );
      return;
    }
    root.replaceChildren(spinnerCard('Loading tests and series…'));
    try {
      const session = await api.refreshSession();
      if (destroyed) return;
      if (!session.authenticated) {
        root.replaceChildren(signInPrompt('tests', 'Sign in to see test series and history.'));
        return;
      }
      const [seriesPayload, historyPayload] = await Promise.all([
        api.request('/v1/series'),
        api.request('/v1/tests/history').catch((problem) => ({ __problem: problem })),
      ]);
      if (destroyed) return;
      renderSeries(seriesPayload, historyPayload);
    } catch (problem) {
      if (destroyed) return;
      if (problem.code === 'E-AUTH-REQUIRED' || problem.code === 'E-AUTH-INVALID') {
        api.forgetSession();
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        root.replaceChildren(signInPrompt('tests', 'Your session expired. Sign in again.'));
        return;
      }
      root.replaceChildren(errorCard(describeApiProblem(problem), load));
    }
  }

  function renderSeries(payload, historyPayload) {
    const cards = Array.isArray(payload?.cards) ? payload.cards : [];
    const seriesNotice = payload?.notice;
    const history = historyPayload && !historyPayload.__problem ? historyPayload : null;
    const historyProblem = historyPayload?.__problem || null;
    const items = Array.isArray(history?.items) ? history.items : [];
    root.replaceChildren();
    if (cards.length) {
      root.append(h('section', { class: 'series-section', 'aria-labelledby': 'series-title' },
        h('div', { class: 'section-head-inline' },
          h('div', {}, h('p', { class: 'card-kicker', text: 'Series' }), h('h2', { id: 'series-title', text: `Series for ${payload.class_level ? `Class ${payload.class_level}` : 'this account'}` })),
          h('span', { class: 'small-note', text: `${payload.status_counts?.live ?? 0} live · ${payload.status_counts?.pending ?? 0} pending` }),
        ),
        seriesNotice ? h('p', { class: 'compliance-notice', text: typeof seriesNotice === 'string' ? seriesNotice : (seriesNotice.en || '') }) : null,
        h('div', { class: 'series-grid' }, ...cards.map((card) => h('article', { class: `series-card card series-${card.status || 'pending'}` },
          h('div', { class: 'series-card-head' },
            h('h3', { text: card.label || card.kind }),
            h('span', { class: `pill ${card.status === 'live' ? 'pill-good' : card.status === 'disabled' ? 'pill-bad' : 'pill-neutral'}`, text: card.status_label || card.status || 'pending' }),
          ),
          h('p', { text: card.purpose || '' }),
          card.blurb ? h('p', { class: 'small-note', text: card.blurb }) : null,
          h('p', { class: 'series-meta', text: [card.coverage, card.length, card.language_label, `${card.paper_count ?? 0} paper${(card.paper_count ?? 0) === 1 ? '' : 's'}`].filter(Boolean).join(' · ') }),
          card.reason ? h('p', { class: 'small-note', text: card.reason }) : null,
        ))),
      ));
    } else {
      root.append(h('p', { class: 'empty-inline', text: 'The backend returned no series for this account.' }));
    }
    root.append(h('p', { class: 'small-note tests-gap-note', text: 'This concept renders the series catalogue and test history. Starting and sitting a generated test is left to the next backend-integration pass; it is not faked here.' }));
    root.append(h('section', { class: 'test-history card', 'aria-labelledby': 'test-history-title' },
      h('p', { class: 'card-kicker', text: 'Your attempts' }),
      h('h2', { id: 'test-history-title', text: 'Test history' }),
      historyProblem ? h('p', { class: 'form-status is-error', text: describeApiProblem(historyProblem) }) : items.length ? h('ul', { class: 'history-list' },
        ...items.map((item) => h('li', { class: 'history-row' },
          h('div', { class: 'history-main' },
            h('span', { class: 'history-title', text: item.title || 'Test' }),
            h('span', { class: 'history-meta', text: [item.series_label || item.kind_label, item.status_label, item.question_count != null ? `${item.question_count} questions` : null, item.total_marks != null ? `${item.total_marks} marks` : null, item.started_at ? formatWhen(item.started_at) : null].filter(Boolean).join(' · ') }),
          ),
        )),
      ) : h('p', { class: 'empty-inline', text: 'No test attempts are saved for this account yet.' }),
    ));
  }

  load();
  return { element: page, cleanup() { destroyed = true; } };
}

/* ======================================================================
   SWOT
   ====================================================================== */

const QUADRANTS = [
  ['strength', 'Strengths', 'Topics where your own recency-weighted performance and coverage are above your middle.'],
  ['weakness', 'Weaknesses', 'Topics where performance is below your middle while coverage is above it.'],
  ['opportunity', 'Opportunities', 'Topics where coverage is below your middle and performance is not yet rated.'],
  ['threat', 'Threats', 'Topics below your middle on both performance and coverage — the first places to spend time.'],
];

export function swotScreen() {
  const page = h('div', { class: 'page page-swot' });
  page.append(h('header', { class: 'page-head' },
    h('p', { class: 'eyebrow', text: 'SWOT' }),
    h('h1', { text: 'A mirror of your own evidence.' }),
    h('p', { class: 'page-lede', text: 'SWOT here means your own study strengths, weaknesses, opportunities and threats — computed by the backend from your progress, practice, speaking and test evidence. It never compares you with other students.' }),
  ));
  const root = h('div', { class: 'swot-root' });
  page.append(root);
  let destroyed = false;
  let explainOpen = false;

  async function load() {
    if (!apiEnabled()) {
      root.replaceChildren(noticeCard(
        'SWOT needs the Zivon backend.',
        'There is no progress evidence to analyse in this static preview, so no quadrant is filled with invented data. When the backend is attached, this screen reads /v1/swot and /v1/swot/explain.',
        [['Open the study desk', routeHref('dashboard')]],
      ));
      return;
    }
    root.replaceChildren(spinnerCard('Computing your SWOT view…'));
    try {
      const session = await api.refreshSession();
      if (destroyed) return;
      if (!session.authenticated) { root.replaceChildren(signInPrompt('swot', 'Sign in to see your SWOT analysis.')); return; }
      const [payload, explain] = await Promise.all([
        api.request('/v1/swot'),
        explainOpen ? api.request('/v1/swot/explain').catch(() => null) : Promise.resolve(null),
      ]);
      if (destroyed) return;
      renderSwot(payload, explain);
    } catch (problem) {
      if (destroyed) return;
      if (problem.code === 'E-AUTH-REQUIRED' || problem.code === 'E-AUTH-INVALID') {
        api.forgetSession();
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        root.replaceChildren(signInPrompt('swot', 'Your session expired. Sign in again.'));
        return;
      }
      root.replaceChildren(errorCard(describeApiProblem(problem), load));
    }
  }

  function renderSwot(payload, explain) {
    const quadrants = payload.quadrants || {};
    const unrated = Array.isArray(payload.unrated) ? payload.unrated : [];
    const enough = Boolean(payload.enough_data);
    root.replaceChildren();
    if (payload.is_new) {
      root.append(noticeCard('There is no evidence to map yet.', 'Answer lesson checks, complete practice sets and speak an explain-back while signed in. The backend needs rated chapters before it can place anything.', [['Open lessons', routeHref('catalogue')]], 'state-card-compact'));
    } else if (!enough) {
      root.append(noticeCard(
        'Not enough rated chapters yet.',
        `You have ${payload.rated_chapter_count ?? 0} rated chapter${(payload.rated_chapter_count ?? 0) === 1 ? '' : 's'}; the backend waits for at least ${payload.rated_min_chapters ?? 3} before placing a chapter in the SWOT grid. Unrated chapters are listed below with the reason.`,
        [['Open practice', routeHref('practice')]],
        'state-card-compact',
      ));
    }
    root.append(h('p', { class: 'small-note swot-meta', text: `Mode: ${payload.mode || 'relative'} · rated chapters: ${payload.rated_chapter_count ?? 0} of ${payload.rated_chapter_count != null && payload.rated_chapter_count >= 0 ? (payload.rated_chapter_count + unrated.length) : '—'} · generated ${formatWhen(payload.generated_at)}` }));
    root.append(h('div', { class: 'swot-grid' }, ...QUADRANTS.map(([key, label, description]) => {
      const entries = Array.isArray(quadrants[key]) ? quadrants[key] : [];
      return h('section', { class: `swot-quadrant card swot-${key}`, 'aria-labelledby': `swot-${key}-title` },
        h('p', { class: 'card-kicker', text: `${entries.length} chapter${entries.length === 1 ? '' : 's'}` }),
        h('h2', { id: `swot-${key}-title`, text: label }),
        h('p', { class: 'small-note', text: description }),
        entries.length ? h('ul', { class: 'swot-list' }, ...entries.map(metricCardSwot)) : h('p', { class: 'empty-inline', text: 'Nothing placed here yet.' }),
      );
    })));
    if (unrated.length) {
      root.append(h('section', { class: 'swot-unrated card', 'aria-labelledby': 'swot-unrated-title' },
        h('p', { class: 'card-kicker', text: 'Waiting for more evidence' }),
        h('h2', { id: 'swot-unrated-title', text: 'Unrated chapters' }),
        h('ul', { class: 'swot-list' }, ...unrated.map(metricCardSwot)),
      ));
    }
    const explainBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: explainOpen ? 'Hide method' : 'How is this calculated?' });
    explainBtn.addEventListener('click', () => { explainOpen = !explainOpen; load(); });
    root.append(h('div', { class: 'swot-method' }, explainBtn));
    if (explain?.method) {
      root.append(h('section', { class: 'card swot-method-card' },
        h('h2', { text: 'How this is calculated' }),
        h('ol', { class: 'method-list' }, ...explain.method.map((line) => h('li', { text: line }))),
        Array.isArray(explain.chapters) && explain.chapters.length ? h('p', { class: 'small-note', text: `${explain.chapters.length} chapter evidence records were considered, including the unrated ones.` }) : null,
      ));
    }
  }

  function metricCardSwot(entry) {
    if (!entry || typeof entry !== 'object') return h('li', { class: 'swot-entry', text: String(entry) });
    const metrics = entry.metrics && typeof entry.metrics === 'object' ? entry.metrics : {};
    const rows = Object.entries(metrics).filter(([, value]) => ['number', 'string', 'boolean'].includes(typeof value)).slice(0, 5);
    return h('li', { class: 'swot-entry' },
      h('strong', { text: entry.title || entry.chapter_id || 'Chapter' }),
      entry.unrated_reason ? h('span', { class: 'small-note', text: entry.unrated_reason }) : null,
      rows.length ? h('dl', { class: 'metric-list' }, ...rows.flatMap(([key, value]) => [h('dt', { text: String(key).replace(/_/g, ' ') }), h('dd', { text: typeof value === 'number' ? String(Math.round(value * 100) / 100) : String(value) })])) : null,
    );
  }

  load();
  return { element: page, cleanup() { destroyed = true; } };
}

/* ======================================================================
   Admin
   ====================================================================== */

const ADMIN_TOKEN_KEY = 'zivon.circuit.adminToken';

export function adminScreen({ catalogue }) {
  const page = h('div', { class: 'page page-admin' });
  page.append(h('header', { class: 'page-head' },
    h('p', { class: 'eyebrow', text: 'Admin' }),
    h('h1', { text: 'A small, honest operations view.' }),
    h('p', { class: 'page-lede', text: 'The admin API requires an operator token. This screen shows only backend-returned summary and report data and never requests student free-text beyond the reports already raised.' }),
  ));
  const root = h('div', { class: 'admin-root' });
  page.append(root);
  let destroyed = false;

  function renderOffline() {
    root.replaceChildren(noticeCard('Admin needs the Zivon backend.', 'This static preview carries no admin data. The backend requires an admin token configured by the deployment.', []));
  }

  function tokenForm() {
    let saved = '';
    try { saved = sessionStorage.getItem(ADMIN_TOKEN_KEY) || ''; } catch (_error) { /* no-op */ }
    const tokenInput = h('input', { id: 'admin-token', type: 'password', autocomplete: 'off', value: saved, placeholder: 'Admin bearer token' });
    const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const submit = h('button', { type: 'submit', class: 'btn btn-primary', text: 'Open admin summary' });
    const form = h('form', { class: 'card admin-auth-card' },
      h('p', { class: 'card-kicker', text: 'Admin gate' }),
      h('h2', { text: 'Enter the deployment’s admin token.' }),
      h('p', { class: 'small-note', text: 'The token is kept in this tab’s sessionStorage only and sent in the X-Admin-Token header. Do not use a shared or personal password here; use the deployment’s configured admin credential.' }),
      h('div', { class: 'field' }, h('label', { for: 'admin-token', text: 'Admin token' }), tokenInput),
      status, h('div', { class: 'form-actions' }, submit),
    );
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const token = tokenInput.value.trim();
      if (!token) { status.className = 'form-status is-error'; status.textContent = 'Enter the admin token.'; return; }
      submit.disabled = true;
      status.className = 'form-status';
      status.textContent = 'Checking the admin token…';
      try {
        await api.request('/v1/admin/summary', { headers: { 'X-Admin-Token': token } });
        try { sessionStorage.setItem(ADMIN_TOKEN_KEY, token); } catch (_error) { /* no-op */ }
        await loadAdmin(token);
      } catch (problem) {
        status.className = 'form-status is-error';
        status.textContent = problem.code === 'E-UNAUTHORIZED' ? 'That admin token was not accepted.' : describeApiProblem(problem);
        submit.disabled = false;
      }
    });
    return form;
  }

  async function loadAdmin(token) {
    if (destroyed) return;
    root.replaceChildren(spinnerCard('Loading admin summary…'));
    try {
      const [summary, reports] = await Promise.all([
        api.request('/v1/admin/summary', { headers: { 'X-Admin-Token': token } }),
        api.request('/v1/admin/reports?status=open', { headers: { 'X-Admin-Token': token } }),
      ]);
      if (destroyed) return;
      const credits = summary.credit_burn || {};
      const engagement = summary.engagement || {};
      const rows = Array.isArray(reports?.reports) ? reports.reports : [];
      const statusLine = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
      const signOut = h('button', { type: 'button', class: 'btn btn-quiet btn-small', text: 'Forget admin token in this tab' });
      signOut.addEventListener('click', () => {
        try { sessionStorage.removeItem(ADMIN_TOKEN_KEY); } catch (_error) { /* no-op */ }
        root.replaceChildren(tokenForm());
      });
      const reportList = h('ul', { class: 'admin-report-list' });
      if (!rows.length) reportList.append(h('li', { class: 'empty-inline', text: 'No open problem reports.' }));
      for (const report of rows) {
        const markFixed = h('button', { type: 'button', class: 'btn btn-quiet btn-small', text: 'Mark fixed' });
        markFixed.addEventListener('click', async () => {
          markFixed.disabled = true;
          statusLine.textContent = 'Updating report…';
          try {
            await api.request(`/v1/admin/reports/${encodeURIComponent(report.report_id)}`, { method: 'PATCH', headers: { 'X-Admin-Token': token }, body: { status: 'fixed' } });
            reportList.querySelector(`[data-report-id="${CSS.escape(report.report_id)}"]`)?.remove();
            statusLine.textContent = 'Report marked fixed.';
            if (!reportList.querySelector('.admin-report')) reportList.append(h('li', { class: 'empty-inline', text: 'No open problem reports.' }));
          } catch (problem) {
            statusLine.className = 'form-status is-error';
            statusLine.textContent = describeApiProblem(problem);
            markFixed.disabled = false;
          }
        });
        reportList.append(h('li', { class: 'admin-report card', dataset: { reportId: report.report_id } },
          h('div', { class: 'admin-report-head' },
            h('strong', { text: `${report.category || 'report'} · ${report.course_id || ''}${report.block_id ? ` · ${report.block_id}` : ''}` }),
            h('span', { class: 'small-note', text: formatWhen(report.created_at) }),
          ),
          report.text ? h('p', { text: report.text }) : h('p', { class: 'small-note', text: 'No free-text note supplied.' }),
          h('div', { class: 'form-actions' }, markFixed),
        ));
      }
      root.replaceChildren(
        h('div', { class: 'admin-head-actions' }, h('span', { class: 'small-note', text: `Data day: ${summary.day || '—'} · guard profile: ${summary.guard_profile_mode || '—'}` }), signOut),
        statusLine,
        h('div', { class: 'count-grid' },
          [['Sessions today', summary.sessions_today], ['Turns today', engagement.turns_today], ['Events today', engagement.events_today], ['Open reports', summary.open_reports_count]].map(([label, value]) => h('div', { class: 'count-card' }, h('strong', { text: value == null ? '—' : String(value) }), h('span', { text: label }))),
        ),
        h('section', { class: 'card' },
          h('p', { class: 'card-kicker', text: 'Credits & guard' }),
          h('h2', { text: 'Usage recorded by the backend' }),
          h('dl', { class: 'fact-list' },
            h('dt', { text: 'Guard state' }), h('dd', { text: summary.guard_state || '—' }),
            h('dt', { text: 'Guard mode' }), h('dd', { text: summary.guard_profile_mode || '—' }),
            h('dt', { text: 'STT seconds' }), h('dd', { text: credits.stt_seconds == null ? '—' : String(credits.stt_seconds) }),
            h('dt', { text: 'TTS characters' }), h('dd', { text: credits.tts_chars == null ? '—' : String(credits.tts_chars) }),
            h('dt', { text: 'LLM tokens' }), h('dd', { text: credits.llm_tokens == null ? '—' : String(credits.llm_tokens) }),
            h('dt', { text: 'Credits used' }), h('dd', { text: credits.credits_used == null ? '—' : String(credits.credits_used) }),
          ),
        ),
        h('section', { class: 'card' },
          h('div', { class: 'section-head-inline' },
            h('div', {}, h('p', { class: 'card-kicker', text: 'Problem reports' }), h('h2', { text: 'Open reports' })),
            h('span', { class: 'small-note', text: `${rows.length} open` }),
          ),
          reportList,
        ),
        h('p', { class: 'small-note', text: 'This admin view covers summary, credits, guard state and open report triage. Run/topic trigger controls and log streaming are not implemented in this concept; they remain backend-operator actions.' }),
      );
    } catch (problem) {
      if (destroyed) return;
      root.replaceChildren(errorCard(describeApiProblem(problem), () => loadAdmin(token)));
    }
  }

  async function init() {
    if (!apiEnabled()) { renderOffline(); return; }
    let saved = '';
    try { saved = sessionStorage.getItem(ADMIN_TOKEN_KEY) || ''; } catch (_error) { /* no-op */ }
    if (saved) await loadAdmin(saved);
    else root.replaceChildren(tokenForm());
  }
  init();
  return { element: page, cleanup() { destroyed = true; } };
}
