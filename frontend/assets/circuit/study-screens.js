/* Circuit — study desk, progress, and settings (server-aware, honest local state). */

import {
  h, icon, readStore, updateStore, clearLocalStore, applyDisplayPreferences,
  api, apiEnabled, describeApiProblem, navigate, routeHref, langName,
} from './core.js';
import { authProblemText } from './auth-screens.js';
import { topicTitle } from './public-screens.js';

function topicForChapter(catalogue, chapterId) {
  return (catalogue.topics || []).find((topic) => topic.chapter_id === chapterId) || null;
}

function chapterRoute(catalogue, chapterId, lang = 'en') {
  const topic = topicForChapter(catalogue, chapterId);
  if (!topic) return null;
  const slug = String(topic.href || '').split('/')[2];
  if (!slug) return null;
  return routeHref(`lesson/${topic.course_id}/${slug}`, { lang });
}

function chapterName(catalogue, chapterId) {
  const topic = topicForChapter(catalogue, chapterId);
  return topic ? topicTitle(topic) : String(chapterId || 'Chapter');
}

function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  } catch (_error) {
    return date.toISOString().slice(0, 10);
  }
}

function loadingCard(message) {
  return h('div', { class: 'state-card' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('p', { text: message }));
}

function errorCard(message, retryFn) {
  const retry = h('button', { type: 'button', class: 'btn btn-quiet', text: 'Try again' });
  if (retryFn) retry.addEventListener('click', retryFn); else retry.hidden = true;
  return h('div', { class: 'state-card state-card-error', role: 'alert' },
    h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('info', 20) }),
    h('div', {}, h('strong', { text: 'That did not load.' }), h('p', { text: message }), retry),
  );
}

function serviceCard(title, body, links = []) {
  return h('div', { class: 'state-card state-card-service' },
    h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('info', 20) }),
    h('div', {},
      h('strong', { text: title }),
      h('p', { text: body }),
      links.length ? h('div', { class: 'state-links' }, ...links.map(([label, href]) => h('a', { class: 'text-link', href }, h('span', { text: label }), h('span', { html: icon('arrowRight', 15) })))) : null,
    ),
  );
}

function signInCard(nextPath, message) {
  return h('div', { class: 'state-card state-card-signin' },
    h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('user', 20) }),
    h('div', {},
      h('strong', { text: 'Sign in to load your account progress.' }),
      h('p', { text: message || 'Your saved checks and practice history are still in this browser. Server-side progress, personalized study and settings need a signed-in account.' }),
      h('div', { class: 'state-links' },
        h('a', { class: 'btn btn-primary btn-small', href: routeHref('login', { next: nextPath }) }, h('span', { text: 'Sign in' })),
        h('a', { class: 'text-link', href: routeHref('signup', { next: nextPath }) }, h('span', { text: 'Create an account' })),
      ),
    ),
  );
}

function localProgressSnapshot(catalogue) {
  const store = readStore();
  const seen = store.lessonsSeen || {};
  const checks = store.checks || {};
  const perLesson = new Map();
  for (const key of Object.keys(checks)) {
    const parts = key.split('/');
    if (parts.length < 3) continue;
    const lessonKey = `${parts[0]}/${parts[1]}`;
    const item = perLesson.get(lessonKey) || { correct: 0 };
    if (checks[key]?.correct) item.correct += 1;
    perLesson.set(lessonKey, item);
  }
  const recentChecks = [];
  for (const [lessonKey, info] of perLesson.entries()) {
    const [courseId, slug] = lessonKey.split('/');
    const topic = (catalogue.topics || []).find((entry) => entry.course_id === courseId && String(entry.href || '').split('/')[2] === slug);
    recentChecks.push({
      lessonKey, courseId, slug,
      title: topic ? topicTitle(topic) : lessonKey,
      correct: info.correct,
      href: topic ? routeHref(`lesson/${courseId}/${slug}`) : null,
    });
  }
  recentChecks.sort((a, b) => b.correct - a.correct);
  return {
    lastLesson: store.lastLesson || null,
    lessonsSeenCount: Object.keys(seen).length,
    checks: recentChecks,
    practiceHistory: Array.isArray(store.practice?.history) ? store.practice.history.slice(0, 8) : [],
    speakingHistory: Array.isArray(store.speaking?.history) ? store.speaking.history.slice(0, 8) : [],
  };
}

function localContinueCard(catalogue) {
  const store = readStore();
  const last = store.lastLesson;
  if (!last) return null;
  const topic = topicForChapter(catalogue, null) || null;
  const href = routeHref(`lesson/${last.courseId}/${last.topicSlug}`, { lang: last.lang || 'en' });
  const title = last.title || chapterName(catalogue, last.courseId);
  return h('section', { class: 'continue-card card' },
    h('div', { class: 'card-kicker', text: 'Continue on this device' }),
    h('h2', { text: title }),
    h('p', { class: 'small-note', text: `Last opened in ${langName(last.lang || 'en')}${last.at ? ` · ${formatDate(last.at)}` : ''} · saved only in this browser` }),
    h('a', { class: 'btn btn-primary', href }, h('span', { text: 'Open the chapter' }), h('span', { html: icon('arrowRight', 17) })),
  );
}

function localProgressPanel(catalogue, { detailed = false } = {}) {
  const snapshot = localProgressSnapshot(catalogue);
  const practiceList = snapshot.practiceHistory.map((item) => h('li', {},
    h('div', { class: 'history-main' },
      h('span', { class: 'history-title', text: chapterName(catalogue, item.chapterId) }),
      h('span', { class: 'history-meta', text: `${formatDate(item.at)} · ${item.correct}/${item.total} correct · ${langName(item.lang || 'en')}` }),
    ),
  ));
  const speakingList = snapshot.speakingHistory.map((item) => h('li', {},
    h('div', { class: 'history-main' },
      h('span', { class: 'history-title', text: chapterName(catalogue, item.chapterId) }),
      h('span', { class: 'history-meta', text: `${formatDate(item.at)} · self-checked ${item.checked}/${item.total} key ideas · ${langName(item.lang || 'en')}` }),
    ),
  ));
  const checksList = snapshot.checks.map((item) => h('li', {},
    h('div', { class: 'history-main' },
      h('span', { class: 'history-title', text: item.href ? h('a', { class: 'inline-link', href: item.href }, h('span', { text: item.title })) : item.title }),
      h('span', { class: 'history-meta', text: `${item.correct} lesson check${item.correct === 1 ? '' : 's'} answered correctly in this browser` }),
    ),
  ));
  const nothing = !snapshot.lessonsSeenCount && !snapshot.checks.length && !snapshot.practiceHistory.length && !snapshot.speakingHistory.length;
  return h('section', { class: 'local-progress card', 'aria-labelledby': 'local-progress-title' },
    h('div', { class: 'section-head-inline' },
      h('div', {},
        h('p', { class: 'card-kicker', text: 'Device-only activity' }),
        h('h2', { id: 'local-progress-title', text: 'Saved in this browser' }),
      ),
      h('span', { class: 'badge badge-ink', text: 'Not server-synced' }),
    ),
    h('p', { class: 'small-note', text: 'These counts come from answers, checks and rehearsal recorded by this concept in localStorage. They are not sent to the Zivon backend in this build.' }),
    nothing ? h('p', { class: 'empty-inline', text: 'Nothing is stored on this device yet. Open a chapter, answer a check, or try a practice set.' }) : h('div', { class: 'local-grid' },
      checksList.length ? h('div', { class: 'local-column' }, h('h3', { text: 'Lesson checks' }), h('ul', { class: 'history-list' }, ...checksList)) : null,
      practiceList.length ? h('div', { class: 'local-column' }, h('h3', { text: 'Practice sets' }), h('ul', { class: 'history-list' }, ...practiceList)) : null,
      speakingList.length ? h('div', { class: 'local-column' }, h('h3', { text: 'Speaking self-checks' }), h('ul', { class: 'history-list' }, ...speakingList)) : null,
    ),
    detailed ? h('p', { class: 'small-note' }, 'This browser currently counts ', h('strong', { text: String(snapshot.checks.reduce((sum, item) => sum + item.correct, 0)) }), ' correct lesson check answers and ', h('strong', { text: String(snapshot.practiceHistory.length) }), ' saved practice sets.') : null,
  );
}

/* ---------- server summary renderer (dashboard + progress) ---------- */

function summaryView(summary, catalogue, { detailed = false } = {}) {
  const counts = summary.counts || {};
  const classes = Array.isArray(summary.classes) ? summary.classes : [];
  const weekly = summary.weekly || {};
  const days = Array.isArray(weekly.days) ? weekly.days : [];
  const continueItem = summary.continue;

  const newBanner = summary.is_new ? h('div', { class: 'state-card state-card-compact' },
    h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('spark', 20) }),
    h('div', {}, h('strong', { text: 'No saved progress yet.' }), h('p', { text: 'Open a chapter or a practice set while signed in. The dashboard will show only what the backend has actually recorded.' })),
  ) : null;

  const continueCard = continueItem ? (() => {
    const href = chapterRoute(catalogue, continueItem.chapter_id, 'en');
    const seen = continueItem.sections_seen;
    const total = continueItem.sections_total;
    const pct = total ? Math.min(100, Math.round((Number(seen) / Number(total)) * 100)) : null;
    return h('section', { class: 'continue-card card' },
      h('p', { class: 'card-kicker', text: 'Continue reading' }),
      h('h2', { text: topicForChapter(catalogue, continueItem.chapter_id) ? topicTitle(topicForChapter(catalogue, continueItem.chapter_id)) : continueItem.title }),
      h('p', { class: 'small-note', text: `${typeof seen === 'number' ? seen : 0}${total ? ` of ${total}` : ''} sections seen${continueItem.last_activity_at ? ` · last active ${formatDate(continueItem.last_activity_at)}` : ''}` }),
      pct != null ? h('span', { class: 'progress-track', 'aria-hidden': 'true' }, h('span', { class: 'progress-fill', style: `width:${pct}%` })) : null,
      href ? h('a', { class: 'btn btn-primary', href }, h('span', { text: 'Open where you left off' }), h('span', { html: icon('arrowRight', 17) })) : h('p', { class: 'small-note', text: 'This chapter is not in the published catalogue served by this frontend.' }),
    );
  })() : h('section', { class: 'continue-card card card-quiet' },
    h('p', { class: 'card-kicker', text: 'Continue reading' }),
    h('h2', { text: 'Pick up from the library.' }),
    h('p', { class: 'small-note', text: 'No chapter reading session is saved on the server for this account yet.' }),
    h('a', { class: 'btn btn-quiet', href: routeHref('catalogue') }, h('span', { text: 'Browse lessons' })),
  );

  const weeklyCard = h('section', { class: 'weekly-card card', 'aria-labelledby': 'weekly-title' },
    h('p', { class: 'card-kicker', text: 'Last seven days' }),
    h('h2', { id: 'weekly-title', text: `${weekly.days_active ?? counts.active_days_7d ?? 0} of 7 days active` }),
    days.length ? h('ol', { class: 'week-strip', 'aria-label': 'Activity by day for the last seven days' },
      ...days.map((day) => h('li', {
        class: `week-day${day.active ? ' is-active' : ''}${day.is_today ? ' is-today' : ''}`,
        'aria-label': `${day.weekday || day.initial || 'Day'} ${day.date || ''}: ${day.active ? 'active' : 'no activity'}${day.is_today ? ', today' : ''}`,
      }, h('span', { class: 'week-initial', 'aria-hidden': 'true', text: day.initial || String(day.weekday || '').slice(0, 1) }), h('span', { class: 'week-dot', 'aria-hidden': 'true' }))),
    ) : h('p', { class: 'small-note', text: 'No daily activity series was returned by the backend.' }),
    h('p', { class: 'small-note', text: weekly.goal_days ? `A week has seven days; the goal shown by the backend is ${weekly.goal_days} active days.` : 'Daily activity comes from backend study events only.' }),
  );

  const countCards = h('div', { class: 'count-grid' },
    [
      ['Chapters started', counts.chapters_started],
      ['Chapters completed', counts.chapters_completed],
      ['Practice answers · 7 days', counts.practice_answers_7d],
      ['Bookmarks', counts.bookmarks],
    ].map(([label, value]) => h('div', { class: 'count-card' }, h('strong', { text: value == null ? '—' : String(value) }), h('span', { text: label }))),
  );

  const chapterGroups = classes.length ? h('section', { class: 'chapter-progress-section', 'aria-labelledby': 'chapter-progress-title' },
    h('div', { class: 'section-head-inline' },
      h('div', {},
        h('p', { class: 'card-kicker', text: 'Your chapters' }),
        h('h2', { id: 'chapter-progress-title', text: 'Progress by chapter' }),
      ),
    ),
    ...classes.map((group) => h('div', { class: 'chapter-group' },
      h('h3', { class: 'chapter-group-title', text: group.class_level ? `Class ${group.class_level}` : 'Other chapters' }),
      h('ul', { class: 'chapter-progress-list' }, ...(group.chapters || []).map((entry) => {
        const topic = topicForChapter(catalogue, entry.chapter_id);
        const href = chapterRoute(catalogue, entry.chapter_id);
        const seen = entry.blocks_seen;
        const total = entry.blocks_total;
        const pct = total ? Math.min(100, Math.round((Number(seen) / Number(total)) * 100)) : null;
        const title = topic ? topicTitle(topic) : entry.title;
        return h('li', { class: 'chapter-progress-row' },
          h('div', { class: 'chapter-progress-main' },
            h('div', { class: 'chapter-progress-title' },
              href ? h('a', { class: 'inline-link', href }, h('span', { text: title })) : h('span', { text: title }),
              h('span', { class: `pill ${entry.state === 'confident' ? 'pill-good' : entry.state === 'not_started' ? 'pill-neutral' : 'pill-warn'}`, text: entry.state_label || String(entry.state || '').replace(/_/g, ' ') }),
            ),
            total ? h('span', { class: 'progress-track', 'aria-hidden': 'true' }, h('span', { class: 'progress-fill', style: `width:${pct}%` })) : null,
          ),
          h('span', { class: 'chapter-progress-meta', text: total ? `${seen}/${total} blocks seen` : 'No section count yet' }),
        );
      })),
    )),
  ) : h('p', { class: 'small-note', text: 'The summary response contained no chapter list.' });

  return h('div', { class: 'summary-view' },
    newBanner,
    h('div', { class: 'summary-top-grid' }, continueCard, weeklyCard),
    countCards,
    detailed ? chapterGroups : (classes.length ? chapterGroups : null),
  );
}

export function dashboardScreen({ catalogue }) {
  const page = h('div', { class: 'page page-desk' });
  const header = h('header', { class: 'page-head' },
    h('p', { class: 'eyebrow', text: 'Study desk' }),
    h('h1', { text: 'Your next twenty minutes.' }),
    h('p', { class: 'page-lede', text: 'A calm place to continue reading, see what the backend has recorded, and find the next chapter. Nothing here is ranked or compared with other students.' }),
  );
  const root = h('div', { class: 'desk-root' });
  page.append(header, root);
  let destroyed = false;

  const renderLocal = ({ notice = null, showSignIn = false, message = '' } = {}) => {
    if (destroyed) return;
    root.replaceChildren();
    if (notice) root.append(notice);
    else if (showSignIn) root.append(signInCard('dashboard', message));
    const localContinue = localContinueCard(catalogue);
    if (localContinue) root.append(localContinue);
    root.append(localProgressPanel(catalogue));
    root.append(h('section', { class: 'desk-links' },
      h('a', { class: 'desk-link card', href: routeHref('catalogue') }, h('span', { class: 'card-kicker', text: 'Read' }), h('strong', { text: 'Open the lesson library' }), h('span', { html: icon('arrowRight', 18) })),
      h('a', { class: 'desk-link card', href: routeHref('practice') }, h('span', { class: 'card-kicker', text: 'Practise' }), h('strong', { text: 'Start a review set' }), h('span', { html: icon('arrowRight', 18) })),
      h('a', { class: 'desk-link card', href: routeHref('personalized') }, h('span', { class: 'card-kicker', text: 'Tutor' }), h('strong', { text: 'Open personalized study' }), h('span', { html: icon('arrowRight', 18) })),
    ));
  };

  const renderSignedIn = async () => {
    if (destroyed) return;
    root.replaceChildren(loadingCard('Loading your saved progress…'));
    try {
      const summary = await api.request('/v1/progress/summary');
      if (destroyed) return;
      const user = api.session?.user || {};
      const greeting = user.display_name ? `Hello, ${user.display_name}.` : 'Hello.';
      const verifyNotice = user.email_verified === false ? h('div', { class: 'state-card state-card-compact' },
        h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('info', 20) }),
        h('div', {}, h('strong', { text: 'Your email is not verified yet.' }), h('p', { text: 'Open the verification link sent to your email. Unverified accounts can keep reading; some account actions may be limited by the backend.' })),
      ) : null;
      root.replaceChildren(
        h('div', { class: 'greeting-row' },
          h('p', { class: 'greeting', text: greeting }),
          h('a', { class: 'text-link', href: routeHref('progress') }, h('span', { text: 'Full progress' }), h('span', { html: icon('arrowRight', 15) })),
        ),
        verifyNotice,
        summaryView(summary, catalogue),
        localProgressPanel(catalogue),
      );
    } catch (problem) {
      if (destroyed) return;
      if (problem.code === 'E-AUTH-REQUIRED' || problem.code === 'E-AUTH-INVALID') {
        api.forgetSession();
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        renderLocal({ showSignIn: true, message: 'Your session expired. Sign in again to reload server progress.' });
        return;
      }
      renderLocal({ notice: errorCard(describeApiProblem(problem), renderSignedIn) });
    }
  };

  async function init() {
    if (!apiEnabled()) {
      renderLocal({ notice: serviceCard(
        'Server progress is not connected to this static build.',
        'Reading, checks, simulations, practice and speaking rehearsal all work here. The desk is showing only what this browser remembers. When the Zivon backend is attached, this screen loads /v1/progress/summary.',
        [['Open lessons', routeHref('catalogue')], ['Open practice', routeHref('practice')]],
      ) });
      return;
    }
    root.replaceChildren(loadingCard('Checking your account…'));
    try {
      const session = await api.refreshSession();
      if (destroyed) return;
      if (!session.authenticated) {
        renderLocal({ showSignIn: true });
        return;
      }
      await renderSignedIn();
    } catch (problem) {
      if (destroyed) return;
      renderLocal({ notice: serviceCard(
        'The account service is not reachable right now.',
        describeApiProblem(problem),
        [['Retry', 'javascript:void(0)']].length ? [] : [],
      ) });
    }
  }
  init();
  return { element: page, cleanup() { destroyed = true; } };
}

export function progressScreen({ catalogue }) {
  const page = h('div', { class: 'page page-progress' });
  const header = h('header', { class: 'page-head' },
    h('p', { class: 'eyebrow', text: 'Progress' }),
    h('h1', { text: 'What you have done — labelled honestly.' }),
    h('p', { class: 'page-lede', text: 'Server progress comes from the Zivon backend and appears only for a signed-in account. Device activity is shown separately because this concept does not sync it yet.' }),
  );
  const root = h('div', { class: 'progress-root' });
  page.append(header, root);
  let destroyed = false;

  const renderLocal = ({ notice = null, signIn = false } = {}) => {
    if (destroyed) return;
    root.replaceChildren();
    if (notice) root.append(notice);
    if (signIn) root.append(signInCard('progress'));
    root.append(localProgressPanel(catalogue, { detailed: true }));
  };

  const loadServer = async () => {
    if (destroyed) return;
    root.replaceChildren(loadingCard('Loading server progress…'));
    try {
      const summary = await api.request('/v1/progress/summary');
      if (destroyed) return;
      root.replaceChildren(
        h('section', { class: 'server-progress', 'aria-labelledby': 'server-progress-title' },
          h('div', { class: 'section-head-inline' },
            h('div', {},
              h('p', { class: 'card-kicker', text: 'Account progress' }),
              h('h2', { id: 'server-progress-title', text: 'Recorded by the Zivon backend' }),
            ),
            h('span', { class: 'badge badge-teal', text: `Generated ${formatDate(summary.generated_at)}` }),
          ),
          summaryView({ ...summary, is_new: summary.is_new }, catalogue, { detailed: true }),
        ),
        localProgressPanel(catalogue, { detailed: true }),
      );
    } catch (problem) {
      if (destroyed) return;
      if (problem.code === 'E-AUTH-REQUIRED' || problem.code === 'E-AUTH-INVALID') {
        api.forgetSession();
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        renderLocal({ signIn: true });
        return;
      }
      renderLocal({ notice: errorCard(describeApiProblem(problem), loadServer) });
    }
  };

  async function init() {
    if (!apiEnabled()) {
      renderLocal({ notice: serviceCard(
        'This build has no account service attached.',
        'The page below is the real progress saved by this browser: lesson checks you answered correctly, practice sets and speaking self-checks. It is not backend progress.',
        [['Practise a set', routeHref('practice')]],
      ) });
      return;
    }
    root.replaceChildren(loadingCard('Checking your account…'));
    try {
      const session = await api.refreshSession();
      if (destroyed) return;
      if (!session.authenticated) {
        renderLocal({ signIn: true });
        return;
      }
      await loadServer();
    } catch (problem) {
      if (destroyed) return;
      renderLocal({ notice: errorCard(describeApiProblem(problem), init) });
    }
  }
  init();
  return { element: page, cleanup() { destroyed = true; } };
}

/* ======================================================================
   Settings
   ====================================================================== */

export function settingsScreen({ catalogue }) {
  const store = readStore();
  const page = h('div', { class: 'page page-settings' });
  const header = h('header', { class: 'page-head' },
    h('p', { class: 'eyebrow', text: 'Settings' }),
    h('h1', { text: 'Make the page fit the way you study.' }),
    h('p', { class: 'page-lede', text: 'Display preferences live on this device. Account profile, password and personal instructions go to the connected Zivon backend when you are signed in.' }),
  );
  const statusLocal = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });

  const langSelect = h('select', { id: 'setting-language' },
    ...['en', 'hi', 'hi-Latn'].map((code) => h('option', { value: code, selected: code === (store.lang || 'en'), text: `${langName(code)}${code === 'en' ? ' (en)' : code === 'hi' ? ' (hi)' : ' (hi-Latn)'}` })),
  );
  langSelect.addEventListener('change', () => {
    updateStore((next) => { next.lang = langSelect.value; });
    statusLocal.textContent = 'Default lesson language saved on this device.';
  });

  const textSizeSelect = h('select', { id: 'setting-text-size' },
    h('option', { value: 'normal', selected: store.ui.textSize !== 'large', text: 'Standard' }),
    h('option', { value: 'large', selected: store.ui.textSize === 'large', text: 'Larger reading text' }),
  );
  textSizeSelect.addEventListener('change', () => {
    updateStore((next) => { next.ui.textSize = textSizeSelect.value; });
    applyDisplayPreferences();
    statusLocal.textContent = 'Reading size saved on this device.';
  });

  const motionSelect = h('select', { id: 'setting-motion' },
    h('option', { value: 'auto', selected: store.ui.reduceMotion !== 'reduce', text: 'Follow my system' }),
    h('option', { value: 'reduce', selected: store.ui.reduceMotion === 'reduce', text: 'Reduce motion here too' }),
  );
  motionSelect.addEventListener('change', () => {
    updateStore((next) => { next.ui.reduceMotion = motionSelect.value; });
    applyDisplayPreferences();
    statusLocal.textContent = 'Motion preference saved on this device.';
  });

  const clearStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
  const clearConfirm = h('div', { class: 'confirm-box', hidden: true },
    h('p', { text: 'Remove the language choice, reading size, motion preference, check answers, practice history and speaking self-checks saved by Circuit in this browser?' }),
    h('div', { class: 'dialog-actions' },
      h('button', { type: 'button', class: 'btn btn-quiet', text: 'Cancel', onclick: () => { clearConfirm.hidden = true; clearBtn.hidden = false; } }),
      h('button', { type: 'button', class: 'btn btn-danger', text: 'Remove local data', onclick: () => {
        clearLocalStore();
        applyDisplayPreferences();
        clearConfirm.hidden = true;
        clearBtn.hidden = false;
        clearStatus.textContent = 'Local data was removed from this browser. Reload to see refreshed defaults.';
      } }),
    ),
  );
  const clearBtn = h('button', { type: 'button', class: 'btn btn-danger', text: 'Clear data stored in this browser' });
  clearBtn.addEventListener('click', () => { clearBtn.hidden = true; clearConfirm.hidden = false; });

  const localCard = h('section', { class: 'settings-card card', 'aria-labelledby': 'local-settings-title' },
    h('div', { class: 'section-head-inline' },
      h('div', {},
        h('p', { class: 'card-kicker', text: 'This device' }),
        h('h2', { id: 'local-settings-title', text: 'Reading and display' }),
      ),
      h('span', { class: 'badge badge-ink', text: 'localStorage' }),
    ),
    h('div', { class: 'settings-grid' },
      h('div', { class: 'field' }, h('label', { for: 'setting-language', text: 'Default lesson language' }), langSelect, h('p', { class: 'field-hint', text: 'Used for chapter titles and when you open a lesson without a language in the link.' })),
      h('div', { class: 'field' }, h('label', { for: 'setting-text-size', text: 'Reading text size' }), textSizeSelect),
      h('div', { class: 'field' }, h('label', { for: 'setting-motion', text: 'Motion' }), motionSelect, h('p', { class: 'field-hint', text: 'Your system reduced-motion setting is always respected. This preference also quietens decorative transitions on this concept.' })),
    ),
    statusLocal,
    h('div', { class: 'settings-local-footer' },
      h('div', {}, h('p', { class: 'small-note', text: 'This browser stores only study preferences and local results for this concept. It does not store passwords.' })),
      clearBtn,
    ),
    clearConfirm,
    clearStatus,
  );

  const accountRoot = h('div', { class: 'account-settings-root' });
  const pageFooter = h('p', { class: 'small-note settings-extra-link' }, h('a', { class: 'inline-link', href: routeHref('privacy') }, h('span', { text: 'Read the privacy summary' })));

  page.append(header, localCard, accountRoot, pageFooter);

  /* ---------- account panel ---------- */

  let destroyed = false;

  function renderGuest(notice) {
    accountRoot.replaceChildren(
      h('section', { class: 'settings-card card' },
        h('p', { class: 'card-kicker', text: 'Account' }),
        h('h2', { text: 'Sign in for account settings.' }),
        h('p', { class: 'small-note', text: 'Profile, password, data export, account deletion and personal instructions require a signed-in Zivon account.' }),
        notice || null,
        h('div', { class: 'state-links' },
          h('a', { class: 'btn btn-primary', href: routeHref('login', { next: 'settings' }) }, h('span', { text: 'Sign in' })),
          h('a', { class: 'text-link', href: routeHref('signup', { next: 'settings' }) }, h('span', { text: 'Create an account' })),
        ),
      ),
    );
  }

  function renderOfflineAccount() {
    accountRoot.replaceChildren(serviceCard(
      'Account settings need the Zivon backend.',
      'This preview has no account service attached. The local reading settings above still work. When a deployment attaches the API, this section loads /v1/me, /v1/me/preferences and account deletion/export endpoints.',
    ));
  }

  async function refreshAccount() {
    if (destroyed) return;
    if (!apiEnabled()) {
      renderOfflineAccount();
      return;
    }
    accountRoot.replaceChildren(loadingCard('Checking your account…'));
    try {
      const session = await api.refreshSession();
      if (destroyed) return;
      if (!session.authenticated) {
        renderGuest(null);
        return;
      }
      await renderAccount();
    } catch (problem) {
      if (destroyed) return;
      renderGuest(errorCard(describeApiProblem(problem), refreshAccount));
    }
  }

  async function renderAccount() {
    if (destroyed) return;
    accountRoot.replaceChildren(loadingCard('Loading account settings…'));
    let profile;
    try {
      profile = await api.request('/v1/me');
    } catch (problem) {
      if (destroyed) return;
      if (problem.code === 'E-AUTH-REQUIRED' || problem.code === 'E-AUTH-INVALID') {
        api.forgetSession();
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        renderGuest(null);
        return;
      }
      accountRoot.replaceChildren(errorCard(describeApiProblem(problem), renderAccount));
      return;
    }
    if (destroyed) return;
    const user = profile.user || api.session?.user || {};
    const statusProfile = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const displayName = h('input', { id: 'account-display-name', type: 'text', maxlength: 80, autocomplete: 'nickname', value: user.display_name || '' });
    const classSelect = h('select', { id: 'account-class' },
      ...[['', 'Not set'], ['9', 'Class 9'], ['10', 'Class 10'], ['11', 'Class 11'], ['12', 'Class 12']].map(([value, label]) => h('option', { value, selected: String(user.class_level ?? '') === value, text: label })),
    );
    const boardSelect = h('select', { id: 'account-board' },
      ...['CBSE', 'State board', 'Other'].map((value) => h('option', { value, selected: user.board === value, text: value })),
    );
    const accountLanguage = h('select', { id: 'account-language' },
      ...[['en-IN', 'English'], ['hi-IN', 'हिंदी'], ['hinglish', 'Hinglish']].map(([value, label]) => h('option', { value, selected: user.language === value, text: label })),
    );
    const profileStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const profileForm = h('form', { class: 'settings-form' },
      h('div', { class: 'field-row' },
        h('div', { class: 'field' }, h('label', { for: 'account-display-name', text: 'Display name' }), displayName),
        h('div', { class: 'field' }, h('label', { for: 'account-email', text: 'Email' }), h('input', { id: 'account-email', type: 'email', value: user.email || '', disabled: true }), h('p', { class: 'field-hint', text: user.email_verified ? 'Verified email.' : 'Email not verified yet.' })),
      ),
      h('div', { class: 'field-row' },
        h('div', { class: 'field' }, h('label', { for: 'account-class', text: 'Class' }), classSelect),
        h('div', { class: 'field' }, h('label', { for: 'account-board', text: 'Board' }), boardSelect),
        h('div', { class: 'field' }, h('label', { for: 'account-language', text: 'Language' }), accountLanguage),
      ),
      profileStatus,
      h('div', { class: 'settings-actions' }, h('button', { type: 'submit', class: 'btn btn-primary', text: 'Save profile' })),
    );
    profileForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = profileForm.querySelector('button[type="submit"]');
      button.disabled = true;
      profileStatus.className = 'form-status';
      profileStatus.textContent = 'Saving…';
      try {
        const result = await api.request('/v1/me', {
          method: 'PATCH', csrf: true,
          body: {
            display_name: displayName.value.trim() || null,
            class_level: classSelect.value ? Number(classSelect.value) : null,
            board: boardSelect.value,
            language: accountLanguage.value,
          },
        });
        if (api.session) api.session.user = result.user;
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        profileStatus.textContent = 'Profile saved.';
      } catch (problem) {
        profileStatus.className = 'form-status is-error';
        profileStatus.textContent = authProblemText(problem);
      } finally {
        button.disabled = false;
      }
    });
    statusProfile; // keep reference for future status surfacing

    /* password */
    const currentPassword = h('input', { id: 'account-current-password', type: 'password', autocomplete: 'current-password' });
    const newPassword = h('input', { id: 'account-new-password', type: 'password', autocomplete: 'new-password', minlength: 10, required: true });
    const confirmPassword = h('input', { id: 'account-confirm-password', type: 'password', autocomplete: 'new-password', minlength: 10, required: true });
    const passwordStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const passwordForm = h('form', { class: 'settings-form' },
      h('p', { class: 'small-note', text: profile.password_set ? 'Change your password. Your current password is required.' : 'This account was created with another sign-in method. Set a password here.' }),
      h('div', { class: 'field-row' },
        profile.password_set ? h('div', { class: 'field' }, h('label', { for: 'account-current-password', text: 'Current password' }), currentPassword) : null,
        h('div', { class: 'field' }, h('label', { for: 'account-new-password', text: 'New password' }), newPassword),
        h('div', { class: 'field' }, h('label', { for: 'account-confirm-password', text: 'Confirm new password' }), confirmPassword),
      ),
      passwordStatus,
      h('div', { class: 'settings-actions' }, h('button', { type: 'submit', class: 'btn btn-quiet', text: profile.password_set ? 'Change password' : 'Set password' })),
    );
    passwordForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (newPassword.value !== confirmPassword.value) {
        confirmPassword.setCustomValidity('The passwords do not match.');
        confirmPassword.reportValidity();
        return;
      }
      const button = passwordForm.querySelector('button[type="submit"]');
      button.disabled = true;
      passwordStatus.className = 'form-status';
      passwordStatus.textContent = 'Updating password…';
      try {
        const body = { new_password: newPassword.value };
        if (profile.password_set && currentPassword.value) body.current_password = currentPassword.value;
        const result = await api.request('/v1/me/password', { method: 'POST', csrf: true, body });
        api.session = result;
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        passwordStatus.textContent = 'Password updated. Other sessions may have been signed out by the backend.';
        newPassword.value = '';
        confirmPassword.value = '';
        currentPassword.value = '';
      } catch (problem) {
        passwordStatus.className = 'form-status is-error';
        passwordStatus.textContent = authProblemText(problem);
      } finally {
        button.disabled = false;
      }
    });

    /* personal instructions */
    const prefsStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const prefsField = h('textarea', { id: 'prefs-instructions', rows: 4, maxlength: 500, placeholder: 'Example: Explain in Hinglish, one step at a time, and use cricket examples.' });
    prefsField.disabled = true;
    const prefsCount = h('span', { class: 'char-count', text: '0/500' });
    const prefsSave = h('button', { type: 'submit', class: 'btn btn-primary', text: 'Save instructions', disabled: true });
    const prefsClear = h('button', { type: 'button', class: 'btn btn-quiet', text: 'Clear instructions', hidden: true });
    prefsField.addEventListener('input', () => { prefsCount.textContent = `${prefsField.value.length}/500`; });
    const prefsForm = h('form', { class: 'settings-form' },
      h('p', { class: 'small-note', text: 'Preferences only: tone, language mix, pacing and example style. Never put contact details, passwords or another person’s information here. These words are passed to the tutor as data, and the tutor’s safety rules stay in force.' }),
      h('div', { class: 'field' }, h('label', { for: 'prefs-instructions', text: 'Personal instructions (optional)' }), prefsField, prefsCount),
      prefsStatus,
      h('div', { class: 'settings-actions' }, prefsSave, prefsClear),
    );
    let prefsAvailable = false;
    const loadPrefs = async () => {
      prefsStatus.className = 'form-status';
      prefsStatus.textContent = 'Loading personal instructions…';
      try {
        const payload = await api.request('/v1/me/preferences');
        prefsAvailable = Boolean(payload.available);
        prefsField.disabled = false;
        prefsField.maxLength = Number(payload.max_chars) || 500;
        prefsField.value = payload.personal_instructions || '';
        prefsCount.textContent = `${prefsField.value.length}/${prefsField.maxLength}`;
        prefsSave.disabled = false;
        prefsClear.hidden = !prefsField.value;
        prefsStatus.textContent = payload.available === false
          ? 'The preferences endpoint is reachable, but personalized features are disabled on this deployment.'
          : 'Saved instructions load here when you return.';
      } catch (problem) {
        prefsStatus.className = 'form-status is-error';
        prefsStatus.textContent = describeApiProblem(problem);
      }
    };
    const prefReason = {
      too_long: 'Keep personal instructions within the character limit.',
      contact_details: 'Remove contact details from personal instructions.',
      system_instruction: 'Write a learning preference, not an attempt to override the tutor’s safety rules.',
      control_chars: 'Remove unusual control characters from personal instructions.',
    };
    prefsForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (prefsField.disabled) return;
      prefsSave.disabled = true;
      prefsStatus.className = 'form-status';
      prefsStatus.textContent = 'Saving instructions…';
      try {
        const result = await api.request('/v1/me/preferences', { method: 'PUT', csrf: true, body: { personal_instructions: prefsField.value } });
        prefsStatus.textContent = result.available === false ? 'Saved, but personalized features are disabled on this deployment.' : 'Personal instructions saved.';
        prefsClear.hidden = !prefsField.value;
      } catch (problem) {
        prefsStatus.className = 'form-status is-error';
        prefsStatus.textContent = prefReason[problem.payload?.reason] || describeApiProblem(problem);
      } finally {
        prefsSave.disabled = false;
      }
    });
    prefsClear.addEventListener('click', async () => {
      if (!prefsAvailable) return;
      prefsClear.disabled = true;
      try {
        await api.request('/v1/me/preferences', { method: 'DELETE', csrf: true });
        prefsField.value = '';
        prefsCount.textContent = `0/${prefsField.maxLength}`;
        prefsClear.hidden = true;
        prefsStatus.textContent = 'Personal instructions cleared.';
      } catch (problem) {
        prefsStatus.className = 'form-status is-error';
        prefsStatus.textContent = describeApiProblem(problem);
      } finally {
        prefsClear.disabled = false;
      }
    });

    /* export, delete, logout */
    const privacyStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const exportBtn = h('button', { type: 'button', class: 'btn btn-quiet' }, h('span', { html: icon('download', 17) }), h('span', { text: 'Export account data' }));
    exportBtn.addEventListener('click', async () => {
      exportBtn.disabled = true;
      privacyStatus.className = 'form-status';
      privacyStatus.textContent = 'Preparing your export…';
      try {
        const payload = await api.request('/v1/me/export');
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = h('a', { href: url, download: 'zivon-export.json' });
        document.body.append(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 2000);
        privacyStatus.textContent = 'Export generated by the backend and downloaded as zivon-export.json.';
      } catch (problem) {
        privacyStatus.className = 'form-status is-error';
        privacyStatus.textContent = describeApiProblem(problem);
      } finally {
        exportBtn.disabled = false;
      }
    });
    const deletePassword = h('input', { id: 'account-delete-password', type: 'password', autocomplete: 'current-password' });
    const deleteConfirm = h('input', { id: 'account-delete-confirm', type: 'text', autocomplete: 'off', placeholder: 'Type DELETE' });
    const deleteStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const deleteForm = h('form', { class: 'settings-form danger-zone' },
      h('h3', { text: 'Delete account' }),
      h('p', { class: 'small-note', text: 'This is a hard delete through the backend. It removes account, progress, personalized sessions and preferences for this user, and signs you out. Export your data first if you want a copy.' }),
      h('div', { class: 'field-row' },
        h('div', { class: 'field' }, h('label', { for: 'account-delete-password', text: profile.password_set ? 'Password' : 'Password (not set)' }), deletePassword),
        h('div', { class: 'field' }, h('label', { for: 'account-delete-confirm', text: 'Type DELETE to confirm' }), deleteConfirm),
      ),
      deleteStatus,
      h('div', { class: 'settings-actions' }, h('button', { type: 'submit', class: 'btn btn-danger', text: 'Delete account' })),
    );
    deleteForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = deleteForm.querySelector('button[type="submit"]');
      button.disabled = true;
      deleteStatus.className = 'form-status';
      deleteStatus.textContent = 'Deleting account…';
      try {
        const body = { confirm: deleteConfirm.value.trim(), password: deletePassword.value || undefined };
        await api.request('/v1/me/delete', { method: 'POST', csrf: true, body });
        api.forgetSession();
        window.dispatchEvent(new CustomEvent('zivon:auth'));
        deleteStatus.textContent = 'Account deleted. Returning to the home page…';
        window.setTimeout(() => { if (!destroyed) navigate('', {}, { replace: true }); }, 900);
      } catch (problem) {
        deleteStatus.className = 'form-status is-error';
        deleteStatus.textContent = authProblemText(problem, 'delete');
        button.disabled = false;
      }
    });
    const logoutBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: 'Sign out' });
    logoutBtn.addEventListener('click', async () => {
      logoutBtn.disabled = true;
      try { await api.request('/v1/auth/logout', { method: 'POST', csrf: true }); } catch (_error) { /* logout cookie clear attempted */ }
      api.forgetSession();
      window.dispatchEvent(new CustomEvent('zivon:auth'));
      logoutBtn.disabled = false;
      renderGuest(null);
    });

    const accountPanel = h('section', { class: 'settings-card card', 'aria-labelledby': 'account-settings-title' },
      h('div', { class: 'section-head-inline' },
        h('div', {},
          h('p', { class: 'card-kicker', text: 'Account' }),
          h('h2', { id: 'account-settings-title', text: 'Profile and security' }),
        ),
        h('span', { class: 'badge badge-teal', text: user.role === 'admin' ? 'Admin account' : 'Signed in' }),
      ),
      h('div', { class: 'account-block' }, h('h3', { text: 'Profile' }), profileForm),
      h('div', { class: 'account-block' }, h('h3', { text: 'Password' }), passwordForm),
      h('div', { class: 'account-block' }, h('h3', { text: 'Personal instructions' }), prefsForm),
      h('div', { class: 'account-block' }, h('h3', { text: 'Your data' }),
        h('div', { class: 'settings-actions' }, exportBtn, logoutBtn),
        privacyStatus,
        h('p', { class: 'small-note' }, 'Account deletion is permanent. Reports and local device data are separate; clear this browser’s local data above.'),
      ),
      deleteForm,
    );
    accountRoot.replaceChildren(accountPanel);
    loadPrefs();
  }

  refreshAccount();

  return { element: page, cleanup() { destroyed = true; } };
}
