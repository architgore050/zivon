/* Circuit — console shell and hash router. */

import {
  h, icon, parseRoute, routeHref, navigate, applyDisplayPreferences, readStore, updateStore,
  api, apiEnabled, clear,
} from './core.js';
import { homeScreen, catalogueScreen, staticScreen, notFoundScreen, loadingElement } from './public-screens.js';
import { practiceScreen, speakingScreen } from './practice-screens.js';
import { loginScreen, signupScreen, forgotPasswordScreen, resetPasswordScreen, verifyEmailScreen } from './auth-screens.js';
import { dashboardScreen, progressScreen, settingsScreen } from './study-screens.js';
import { personalizedHubScreen, personalizedSessionScreen, testsScreen, swotScreen, adminScreen } from './learning-screens.js';
import { loadLesson, renderLessonView } from './lesson.js';

const sideRail = document.getElementById('side-rail');
const topbar = document.getElementById('topbar');
const mainEl = document.getElementById('main');
const footerEl = document.getElementById('site-footer');
const overlayRoot = document.getElementById('nav-console-root');
const announcer = document.getElementById('route-announcer');

let catalogue = null;
let currentCleanup = null;
let renderSeq = 0;
let currentRoute = parseRoute();

const NAV = [
  { key: 'home', label: 'Home', href: routeHref(''), icon: 'home', match: (path) => path === '' },
  { key: 'library', label: 'Library', href: routeHref('catalogue'), icon: 'book', match: (path) => path === 'catalogue' || path.startsWith('catalogue/') || path.startsWith('lesson/') },
  { key: 'practice', label: 'Practice', href: routeHref('practice'), icon: 'target', match: (path) => path === 'practice' },
  { key: 'speaking', label: 'Speaking', href: routeHref('speaking'), icon: 'mic', match: (path) => path === 'speaking' },
  { key: 'tests', label: 'Tests', href: routeHref('tests'), icon: 'test', match: (path) => path === 'tests' },
  { key: 'desk', label: 'Study desk', href: routeHref('dashboard'), icon: 'note', match: (path) => path === 'dashboard' || path.startsWith('personalized') },
  { key: 'personalized', label: 'Personalized', href: routeHref('personalized'), icon: 'spark', match: (path) => path.startsWith('personalized') },
  { key: 'progress', label: 'Progress', href: routeHref('progress'), icon: 'chart', match: (path) => path === 'progress' || path === 'swot' },
  { key: 'settings', label: 'Settings', href: routeHref('settings'), icon: 'settings', match: (path) => path === 'settings' },
];

const ROUTE_LABEL = {
  '': 'HOME', catalogue: 'LIBRARY', lesson: 'LESSON', practice: 'PRACTICE', speaking: 'SPEAKING',
  login: 'SIGN IN', signup: 'NEW ACCOUNT', 'forgot-password': 'RECOVERY', 'reset-password': 'RESET PASSWORD',
  'verify-email': 'VERIFY EMAIL', dashboard: 'STUDY DESK', progress: 'PROGRESS', settings: 'SETTINGS',
  personalized: 'PERSONALIZED', tests: 'TESTS', swot: 'SWOT', admin: 'ADMIN',
  about: 'ABOUT', method: 'METHOD', privacy: 'PRIVACY', terms: 'TERMS', status: 'STATUS',
};

function currentPath() {
  return currentRoute.segments.join('/');
}

function activeKeyFor(path) {
  if (!path) return 'home';
  if (path.startsWith('personalized')) return 'personalized';
  const item = NAV.find((entry) => entry.key !== 'home' && entry.match(path));
  if (item) return item.key;
  if (['about', 'method', 'privacy', 'terms', 'status'].includes(path)) return 'library';
  if (['login', 'signup', 'forgot-password', 'reset-password', 'verify-email'].includes(path)) return 'account';
  if (path === 'admin') return 'admin';
  return '';
}

function railBrand() {
  return h('a', { class: 'rail-brand', href: routeHref(''), 'aria-label': 'Zivon Circuit home' },
    h('span', { class: 'rail-logo', 'aria-hidden': 'true', html: '<svg viewBox="0 0 32 32" width="30" height="30" focusable="false" aria-hidden="true"><path d="M5 21h6l2.5-10 4 14 3-9h6.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square"/></svg>' }),
    h('span', { class: 'rail-word' }, h('strong', { text: 'ZIVON' }), h('span', { text: 'CIRCUIT' })),
  );
}

function navLink(entry, active, extraClass = '') {
  const isActive = active === entry.key || (entry.key === 'desk' && active === 'desk');
  return h('a', { class: `rail-link ${extraClass}${isActive ? ' is-active' : ''}`, href: entry.href, 'aria-current': isActive ? 'page' : null },
    h('span', { class: 'rail-link-icon', 'aria-hidden': 'true', html: icon(entry.icon, 19) }),
    h('span', { class: 'rail-link-label', text: entry.label }),
    h('span', { class: 'rail-link-code', 'aria-hidden': 'true', text: String(entry.key === 'home' ? 0 : NAV.findIndex((n) => n.key === entry.key)).padStart(2, '0') }),
  );
}

function renderChrome() {
  const path = currentPath();
  const active = activeKeyFor(path);
  const routeName = path.split('/')[0] || '';
  const signedIn = Boolean(api.session?.authenticated);
  const accountLabel = signedIn ? (api.session?.user?.display_name || 'ACCOUNT') : 'SIGN IN';
  const accountHref = signedIn ? routeHref('dashboard') : routeHref('login');
  const totals = catalogue ? (catalogue.topics || []).length : 0;
  const apiState = apiEnabled() ? (signedIn ? 'API LINKED / SIGNED IN' : 'API LINKED / GUEST') : 'STATIC / DEVICE ONLY';

  /* persistent desktop rail */
  clear(sideRail);
  sideRail.append(
    railBrand(),
    h('div', { class: 'rail-scroll' },
      h('p', { class: 'rail-group-label', text: 'STUDY' }),
      h('nav', { class: 'rail-nav', 'aria-label': 'Study' }, ...NAV.slice(0, 5).map((entry) => navLink(entry, active))),
      h('p', { class: 'rail-group-label', text: 'ACCOUNT' }),
      h('nav', { class: 'rail-nav', 'aria-label': 'Account' },
        navLink(NAV.find((n) => n.key === 'desk'), active),
        navLink(NAV.find((n) => n.key === 'personalized'), active),
        navLink(NAV.find((n) => n.key === 'progress'), active),
        navLink(NAV.find((n) => n.key === 'settings'), active),
      ),
      h('p', { class: 'rail-group-label', text: 'OTHER' }),
      h('nav', { class: 'rail-nav rail-nav-quiet', 'aria-label': 'About and operator' },
        h('a', { class: 'rail-link', href: routeHref('about') }, h('span', { class: 'rail-link-icon', 'aria-hidden': 'true', html: icon('info', 18) }), h('span', { class: 'rail-link-label', text: 'About & method' })),
        h('a', { class: 'rail-link', href: routeHref('admin') }, h('span', { class: 'rail-link-icon', 'aria-hidden': 'true', html: icon('shield', 18) }), h('span', { class: 'rail-link-label', text: 'Admin' })),
      ),
    ),
    h('div', { class: 'rail-foot' },
      h('p', { class: 'sys-label', text: 'SYS // NETWORK' }),
      h('p', { class: 'rail-stat' }, h('span', { class: 'bench-led', 'aria-hidden': 'true' }), h('span', { text: apiState })),
      h('p', { class: 'rail-note', text: `${String(totals).padStart(2, '0')} CHAPTERS / 3 LOCALES / LOCAL AUDIO` }),
      h('a', { class: 'rail-foot-link', href: routeHref('privacy'), text: 'PRIVACY / DATA' }),
    ),
  );

  /* topbar */
  clear(topbar);
  topbar.append(
    h('a', { class: 'top-brand', href: routeHref(''), 'aria-label': 'Zivon Circuit home' },
      h('span', { class: 'rail-logo small', 'aria-hidden': 'true', html: '<svg viewBox="0 0 32 32" width="24" height="24" focusable="false" aria-hidden="true"><path d="M5 21h6l2.5-10 4 14 3-9h6.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square"/></svg>' }),
      h('span', { class: 'top-brand-word', text: 'ZIVON' }), h('span', { class: 'top-brand-slash', text: '/' }), h('span', { class: 'top-brand-sub', text: 'CIRCUIT' }),
    ),
    h('p', { class: 'top-crumb' }, h('span', { class: 'sys-label', text: 'SYS' }), h('span', { class: 'crumb-sep', text: '/' }), h('strong', { text: ROUTE_LABEL[routeName] || 'PAGE' })),
    h('div', { class: 'top-tools' },
      h('span', { class: 'top-status' }, h('span', { class: 'bench-led', 'aria-hidden': 'true' }), h('span', { text: apiEnabled() ? 'API' : 'LOCAL' })),
      h('a', { class: 'top-icon-link', href: routeHref('personalized'), 'aria-label': 'Personalized study', title: 'Personalized study' }, h('span', { html: icon('spark', 19) })),
      h('a', { class: 'top-account', href: accountHref, 'aria-label': signedIn ? `Account: ${accountLabel}` : 'Sign in' }, h('span', { class: 'icon-wrap', html: icon('user', 17) }), h('span', { class: 'top-account-text', text: accountLabel })),
      h('button', { type: 'button', class: 'top-menu-btn', 'aria-label': 'Open navigation console', 'aria-haspopup': 'dialog', onclick: () => openConsole() }, h('span', { html: icon('menu', 21) })),
    ),
  );

  /* overlay dialog + mobile dock */
  overlayRoot.replaceChildren();
  const dialog = h('dialog', { class: 'nav-console', 'aria-labelledby': 'nav-console-title' },
    h('div', { class: 'console-head' },
      railBrand(),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close navigation', html: icon('close', 22), onclick: () => dialog.close() }),
    ),
    h('p', { class: 'sys-label', id: 'nav-console-title', text: 'NAVIGATION CONSOLE // ALL ROUTES' }),
    h('nav', { class: 'console-grid', 'aria-label': 'All sections' },
      ...NAV.map((entry) => h('a', { class: `console-tile${active === entry.key ? ' is-active' : ''}`, href: entry.href, 'aria-current': active === entry.key ? 'page' : null },
        h('span', { class: 'console-tile-icon', 'aria-hidden': 'true', html: icon(entry.icon, 22) }),
        h('strong', { text: entry.label }),
      )),
      ...[
        ['Tests & series', routeHref('tests'), 'test'], ['SWOT', routeHref('swot'), 'chart'],
        ['About', routeHref('about'), 'info'], ['Method', routeHref('method'), 'layers'],
        ['Privacy', routeHref('privacy'), 'shield'], ['Terms', routeHref('terms'), 'note'],
        ['Status', routeHref('status'), 'signal'], ['Admin', routeHref('admin'), 'settings'],
        [signedIn ? accountLabel : 'Sign in', accountHref, 'user'],
      ].map(([label, href, iconName]) => h('a', { class: 'console-tile', href },
        h('span', { class: 'console-tile-icon', 'aria-hidden': 'true', html: icon(iconName === 'signal' ? 'info' : iconName, 22) }),
        h('strong', { text: label }),
      )),
    ),
    h('p', { class: 'sys-label console-foot', text: `${apiState} // ZIVON CIRCUIT` }),
  );
  overlayRoot.append(dialog);
  const previousDock = document.querySelector('.c-dock');
  if (previousDock) previousDock.remove();
  const dock = h('nav', { class: 'c-dock', 'aria-label': 'Primary mobile navigation' },
    ...[
      ['home', 'Home', routeHref(''), 'home'],
      ['library', 'Library', routeHref('catalogue'), 'book'],
      ['practice', 'Practice', routeHref('practice'), 'target'],
      ['desk', 'Desk', routeHref('dashboard'), 'note'],
    ].map(([key, label, href, iconName]) => h('a', { class: `dock-link${active === key ? ' is-active' : ''}`, href, 'aria-current': active === key ? 'page' : null },
      h('span', { class: 'icon-wrap', html: icon(iconName, 20) }), h('span', { text: label }),
    )),
    h('button', { type: 'button', class: 'dock-link', 'aria-label': 'Open navigation console', 'aria-haspopup': 'dialog', onclick: () => dialog.showModal() },
      h('span', { class: 'icon-wrap', html: icon('menu', 20) }), h('span', { text: 'Menu' }),
    ),
  );
  document.body.append(dock);
}

function openConsole() {
  const dialog = overlayRoot.querySelector('dialog.nav-console');
  if (dialog) dialog.showModal();
}

function renderFooter() {
  footerEl.replaceChildren(
    h('div', { class: 'c-footer-inner' },
      h('div', { class: 'c-footer-brand' },
        h('span', { class: 'sys-label', text: 'ZIVON // CIRCUIT' }),
        h('p', { text: 'Instrument-style Physics study for Classes 9–12. Reading, probes and benches work without an account; the connected backend adds sync, tutoring and evaluation.' }),
      ),
      h('nav', { class: 'c-footer-links', 'aria-label': 'Footer' },
        h('a', { href: routeHref('catalogue'), text: 'Library' }),
        h('a', { href: routeHref('about'), text: 'About' }),
        h('a', { href: routeHref('method'), text: 'Method' }),
        h('a', { href: routeHref('privacy'), text: 'Privacy' }),
        h('a', { href: routeHref('terms'), text: 'Terms' }),
        h('a', { href: routeHref('status'), text: 'Status' }),
        h('a', { href: routeHref('admin'), text: 'Admin' }),
      ),
      h('p', { class: 'c-footer-legal', text: 'Zivon is independent and is not affiliated with or endorsed by CBSE or NCERT. Sources are named on every lesson page. No fabricated proofs or metrics.' }),
    ),
    h('div', { class: 'c-footer-base' },
      h('span', { text: '© Zivon prototype · Circuit frontend concept' }),
      h('span', { text: '10 chapters / 3 locales / 437 blocks per locale' }),
    ),
  );
}

function setTitle(text) {
  document.title = text ? `${text} · Zivon Circuit` : 'Zivon Circuit · Physics is a live system';
}

function announce(text) {
  if (!announcer) return;
  announcer.textContent = '';
  window.setTimeout(() => { announcer.textContent = text; }, 20);
}

function errorPage(error) {
  const retry = h('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onclick: () => route() });
  return h('div', { class: 'page c-error' },
    h('p', { class: 'sys-label', text: 'ERROR // CONTENT LINK' }),
    h('h1', { text: 'The page could not be loaded.' }),
    h('p', { class: 'c-lede', text: error?.message || 'The content request failed.' }),
    h('div', { class: 'c-hero-actions' }, retry, h('a', { class: 'btn btn-quiet', href: routeHref('catalogue') }, h('span', { text: 'Back to the library' }))),
  );
}

async function route() {
  const seq = ++renderSeq;
  window.__ZIVON_READY__ = null;
  currentRoute = parseRoute();
  const path = currentPath();
  const routeName = path.split('/')[0] || '';
  if (currentCleanup) {
    try { currentCleanup(); } catch (_error) { /* noop */ }
    currentCleanup = null;
  }
  renderChrome();
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

  if (!catalogue) {
    mainEl.replaceChildren(loadingElement());
    try {
      const response = await fetch(new URL('catalogue.json', document.baseURI).href, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`Catalogue request failed (${response.status})`);
      catalogue = await response.json();
    } catch (error) {
      if (seq !== renderSeq) return;
      mainEl.replaceChildren(errorPage(error));
      setTitle('Content error');
      return;
    }
    if (seq !== renderSeq) return;
    renderChrome();
  }

  let view = null;
  setTitle('');
  try {
    if (!path) {
      view = homeScreen({ catalogue, route: currentRoute }); setTitle('Physics is a live system');
    } else if (routeName === 'catalogue') {
      view = catalogueScreen({ catalogue, route: currentRoute }); setTitle('Library');
    } else if (routeName === 'lesson') {
      const courseId = currentRoute.segments[1];
      const slug = currentRoute.segments[2];
      if (!courseId || !slug) { view = notFoundScreen({ requested: `/${path}` }); setTitle('Lesson not found'); }
      else {
        mainEl.replaceChildren(loadingElement());
        const requestedLang = currentRoute.query.get('lang') || readStore().lang || 'en';
        const data = await loadLesson(catalogue, courseId, slug, requestedLang);
        if (seq !== renderSeq) return;
        view = renderLessonView(data, {
          catalogue,
          onLanguageChange: (nextLang) => { updateStore((next) => { next.lang = nextLang; }); navigate(`lesson/${courseId}/${slug}`, { lang: nextLang }, { replace: true }); },
        });
        setTitle(data.i18n.lesson?.title || data.topic.title);
      }
    } else if (routeName === 'practice') {
      view = practiceScreen({ catalogue, route: currentRoute }); setTitle('Practice');
    } else if (routeName === 'speaking') {
      view = speakingScreen({ catalogue, route: currentRoute }); setTitle('Speaking');
    } else if (routeName === 'login') {
      view = loginScreen({ route: currentRoute }); setTitle('Sign in');
    } else if (routeName === 'signup') {
      view = signupScreen({ route: currentRoute }); setTitle('Create account');
    } else if (routeName === 'forgot-password') {
      view = forgotPasswordScreen(); setTitle('Recover account');
    } else if (routeName === 'reset-password') {
      view = resetPasswordScreen({ route: currentRoute }); setTitle('Reset password');
    } else if (routeName === 'verify-email') {
      view = verifyEmailScreen({ route: currentRoute }); setTitle('Verify email');
    } else if (routeName === 'dashboard') {
      view = dashboardScreen({ catalogue, route: currentRoute }); setTitle('Study desk');
    } else if (routeName === 'progress') {
      view = progressScreen({ catalogue, route: currentRoute }); setTitle('Progress');
    } else if (routeName === 'settings') {
      view = settingsScreen({ catalogue, route: currentRoute }); setTitle('Settings');
    } else if (routeName === 'personalized') {
      if (path.startsWith('personalized/session/')) { view = personalizedSessionScreen({ catalogue, route: currentRoute }); setTitle('Personalized session'); }
      else { view = personalizedHubScreen({ catalogue, route: currentRoute }); setTitle('Personalized study'); }
    } else if (routeName === 'tests') {
      view = testsScreen({ catalogue, route: currentRoute }); setTitle('Tests & series');
    } else if (routeName === 'swot') {
      view = swotScreen({ catalogue, route: currentRoute }); setTitle('SWOT');
    } else if (routeName === 'admin') {
      view = adminScreen({ catalogue, route: currentRoute }); setTitle('Admin');
    } else if (['about', 'method', 'privacy', 'terms', 'status'].includes(routeName)) {
      view = staticScreen({ route: currentRoute, catalogue }); setTitle(routeName.charAt(0).toUpperCase() + routeName.slice(1));
    } else {
      view = notFoundScreen({ requested: `/${path}` }); setTitle('Not found');
    }
    if (seq !== renderSeq) return;
    currentCleanup = view.cleanup || null;
    mainEl.replaceChildren(view.element);
    mainEl.focus({ preventScroll: true });
    announce(document.title.replace(' · Zivon Circuit', ''));
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    window.__ZIVON_READY__ = { path, hash: location.hash, at: Date.now() };
  } catch (error) {
    if (seq !== renderSeq) return;
    if (String(error?.message || '').includes('not in the published catalogue')) {
      mainEl.replaceChildren(notFoundScreen({ requested: `/${path}` }).element);
      setTitle('Lesson not found');
    } else {
      mainEl.replaceChildren(errorPage(error));
      setTitle('Content error');
    }
  }
}

function boot() {
  window.__ZIVON_CONCEPT__ = 'circuit';
  applyDisplayPreferences();
  renderFooter();
  window.addEventListener('hashchange', route);
  window.addEventListener('zivon:auth', renderChrome);
  if (!location.hash) {
    try { history.replaceState(null, '', '#/'); } catch (_error) { location.hash = '#/'; }
  }
  if (apiEnabled()) {
    api.refreshSession().then(() => renderChrome()).catch(() => renderChrome());
  } else {
    api.forgetSession();
  }
  route();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
