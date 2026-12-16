/* Margin — application shell and hash router. */

import {
  h, icon, parseRoute, routeHref, navigate, applyDisplayPreferences, readStore, updateStore,
  api, apiEnabled, t, clear,
} from './core.js';
import { homeScreen, catalogueScreen, staticScreen, notFoundScreen, homeLoaderElement } from './public-screens.js';
import { practiceScreen, speakingScreen } from './practice-screens.js';
import { loginScreen, signupScreen, forgotPasswordScreen, resetPasswordScreen, verifyEmailScreen } from './auth-screens.js';
import { dashboardScreen, progressScreen, settingsScreen } from './study-screens.js';
import { personalizedHubScreen, personalizedSessionScreen, testsScreen, swotScreen, adminScreen } from './learning-screens.js';
import { loadLesson, renderLessonView } from './lesson.js';

const headerEl = document.getElementById('site-header');
const footerEl = document.getElementById('site-footer');
const mainEl = document.getElementById('main');
const announcer = document.getElementById('route-announcer');

let catalogue = null;
let currentCleanup = null;
let renderSeq = 0;
let currentRoute = parseRoute();

const NAV_ITEMS = [
  { key: 'home', labelKey: 'home', href: routeHref(''), icon: 'home', match: (path) => path === '' },
  { key: 'learn', label: 'Lessons', labelKey: 'learn', href: routeHref('catalogue'), icon: 'book', match: (path) => path === 'catalogue' || path.startsWith('catalogue/') || path.startsWith('lesson/') },
  { key: 'practice', labelKey: 'practice', href: routeHref('practice'), icon: 'target', match: (path) => path === 'practice' },
  { key: 'speaking', labelKey: 'speaking', href: routeHref('speaking'), icon: 'mic', match: (path) => path === 'speaking' },
  { key: 'tests', labelKey: 'tests', href: routeHref('tests'), icon: 'test', match: (path) => path === 'tests' },
  { key: 'desk', label: 'Study desk', labelKey: 'studio', href: routeHref('dashboard'), icon: 'note', match: (path) => path === 'dashboard' || path.startsWith('personalized') },
  { key: 'progress', labelKey: 'progress', href: routeHref('progress'), icon: 'chart', match: (path) => path === 'progress' || path === 'swot' },
  { key: 'settings', labelKey: 'settings', href: routeHref('settings'), icon: 'settings', match: (path) => path === 'settings' },
];

const MOBILE_PRIMARY = [
  { label: 'Home', labelKey: 'home', href: routeHref(''), icon: 'home', match: (path) => path === '' },
  { label: 'Lessons', labelKey: 'learn', href: routeHref('catalogue'), icon: 'book', match: (path) => path === 'catalogue' || path.startsWith('catalogue/') },
  { label: 'Practice', labelKey: 'practice', href: routeHref('practice'), icon: 'target', match: (path) => path === 'practice' },
  { label: 'Desk', label: 'Desk', href: routeHref('dashboard'), icon: 'note', match: (path) => path === 'dashboard' || path.startsWith('personalized') },
];

function currentPath() {
  return currentRoute.segments.join('/');
}

function activeKeyFor(path) {
  const item = NAV_ITEMS.find((nav) => nav.key !== 'home' && nav.match(path));
  if (item) return item.key;
  if (!path) return 'home';
  if (['about', 'method', 'privacy', 'terms', 'status'].includes(path)) return 'learn';
  if (['login', 'signup', 'forgot-password', 'reset-password', 'verify-email'].includes(path)) return 'account';
  if (path === 'admin') return 'admin';
  if (path === 'swot') return 'progress';
  return '';
}

function renderHeader() {
  const path = currentPath();
  const active = activeKeyFor(path);
  const signedIn = Boolean(api.session?.authenticated);
  const accountLabel = signedIn ? (api.session?.user?.display_name || 'Account') : t('en', 'signIn');
  const accountHref = signedIn ? routeHref('dashboard') : routeHref('login');

  const desktopNav = h('nav', { class: 'primary-nav', 'aria-label': 'Primary' },
    ...NAV_ITEMS.filter((item) => ['learn', 'practice', 'speaking', 'tests', 'desk', 'progress'].includes(item.key)).map((item) => h('a', {
      class: 'nav-link', href: item.href, 'aria-current': active === item.key ? 'page' : null,
    }, h('span', { class: 'icon-wrap', html: icon(item.icon, 18) }), h('span', { text: t('en', item.labelKey) }))),
  );

  const utility = h('div', { class: 'header-utility' },
    h('a', { class: 'icon-link', href: routeHref('settings'), 'aria-label': 'Settings', title: 'Settings' }, h('span', { html: icon('settings', 20) })),
    h('a', { class: 'account-link', href: accountHref, 'aria-label': signedIn ? `Account: ${accountLabel}` : 'Sign in' },
      h('span', { class: 'account-dot', 'aria-hidden': 'true', html: icon('user', 17) }),
      h('span', { text: accountLabel }),
    ),
  );

  const dialog = h('dialog', { class: 'mobile-menu', 'aria-labelledby': 'mobile-menu-title' });
  const closeBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close menu', html: icon('close', 22) });
  closeBtn.addEventListener('click', () => dialog.close());
  dialog.append(
    h('div', { class: 'mobile-menu-head' },
      h('h2', { id: 'mobile-menu-title', text: 'More in Margin' }),
      closeBtn,
    ),
    h('nav', { class: 'mobile-menu-nav', 'aria-label': 'All sections' },
      ...NAV_ITEMS.map((item) => h('a', { class: 'mobile-menu-link', href: item.href, 'aria-current': active === item.key ? 'page' : null },
        h('span', { class: 'mobile-menu-icon', 'aria-hidden': 'true', html: icon(item.icon, 20) }),
        h('span', { text: t('en', item.labelKey) }),
        h('span', { class: 'mobile-menu-arrow', 'aria-hidden': 'true', html: icon('arrowRight', 16) }),
      )),
      h('a', { class: 'mobile-menu-link', href: routeHref('personalized') }, h('span', { class: 'mobile-menu-icon', 'aria-hidden': 'true', html: icon('spark', 20) }), h('span', { text: 'Personalized tutor' }), h('span', { class: 'mobile-menu-arrow', 'aria-hidden': 'true', html: icon('arrowRight', 16) })),
      h('a', { class: 'mobile-menu-link', href: routeHref('about') }, h('span', { class: 'mobile-menu-icon', 'aria-hidden': 'true', html: icon('info', 20) }), h('span', { text: 'About & method' }), h('span', { class: 'mobile-menu-arrow', 'aria-hidden': 'true', html: icon('arrowRight', 16) })),
      h('a', { class: 'mobile-menu-link', href: routeHref('privacy') }, h('span', { class: 'mobile-menu-icon', 'aria-hidden': 'true', html: icon('shield', 20) }), h('span', { text: 'Privacy' }), h('span', { class: 'mobile-menu-arrow', 'aria-hidden': 'true', html: icon('arrowRight', 16) })),
      h('a', { class: 'mobile-menu-link', href: accountHref }, h('span', { class: 'mobile-menu-icon', 'aria-hidden': 'true', html: icon('user', 20) }), h('span', { text: accountLabel }), h('span', { class: 'mobile-menu-arrow', 'aria-hidden': 'true', html: icon('arrowRight', 16) })),
    ),
  );
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

  const bottomMore = h('button', { type: 'button', class: 'mobile-tab mobile-tab-button', 'aria-label': 'More sections', 'aria-haspopup': 'dialog' },
    h('span', { class: 'icon-wrap', html: icon('menu', 21) }), h('span', { text: 'More' }),
  );
  bottomMore.addEventListener('click', () => dialog.showModal());

  const bottomNav = h('nav', { class: 'mobile-tabs', 'aria-label': 'Primary mobile navigation' },
    ...MOBILE_PRIMARY.map((item) => h('a', {
      class: 'mobile-tab', href: item.href, 'aria-current': active === item.key || (item.key === 'desk' && active === 'desk') ? 'page' : null,
    }, h('span', { class: 'icon-wrap', html: icon(item.icon, 21) }), h('span', { text: item.label }))),
    bottomMore,
  );

  clear(headerEl);
  headerEl.append(
    h('div', { class: 'header-inner' },
      h('a', { class: 'brand', href: routeHref(''), 'aria-label': 'Zivon home' },
        h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'Z'),
        h('span', { class: 'brand-word' }, h('span', { class: 'brand-name', text: 'Zivon' }), h('span', { class: 'brand-tag', text: 'Margin' })),
      ),
      desktopNav,
      utility,
      h('button', { type: 'button', class: 'menu-button', 'aria-label': 'Open menu', 'aria-haspopup': 'dialog', onclick: () => dialog.showModal() }, h('span', { html: icon('menu', 22) })),
    ),
  );
  document.body.append(dialog, bottomNav);
  // Clean up old header-owned dialogs/nav before appending replacements.
  const oldDialogs = Array.from(document.querySelectorAll('dialog.mobile-menu')).filter((node) => node !== dialog);
  oldDialogs.forEach((node) => node.remove());
  const oldBottomNavs = Array.from(document.querySelectorAll('nav.mobile-tabs')).filter((node) => node !== bottomNav);
  oldBottomNavs.forEach((node) => node.remove());
}

function renderFooter() {
  const year = new Date().getFullYear();
  footerEl.replaceChildren(
    h('div', { class: 'footer-inner' },
      h('div', { class: 'footer-brand' },
        h('a', { class: 'brand brand-footer', href: routeHref('') }, h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'Z'), h('span', { class: 'brand-word' }, h('span', { class: 'brand-name', text: 'Zivon' }), h('span', { class: 'brand-tag', text: 'Margin' }))),
        h('p', { text: 'Physics reading, retrieval checks and small laboratories for Classes 9–12. Built for a low-end phone first.' }),
        h('p', { class: 'footer-disclaimer', text: 'Zivon is independent and is not affiliated with or endorsed by CBSE or NCERT. Chapter sources are named on every lesson page.' }),
      ),
      h('nav', { class: 'footer-nav', 'aria-label': 'Study' },
        h('h2', { text: 'Study' }),
        h('a', { href: routeHref('catalogue'), text: 'Lesson library' }),
        h('a', { href: routeHref('practice'), text: 'Practice' }),
        h('a', { href: routeHref('speaking'), text: 'Speaking' }),
        h('a', { href: routeHref('tests'), text: 'Tests & series' }),
        h('a', { href: routeHref('progress'), text: 'Progress' }),
      ),
      h('nav', { class: 'footer-nav', 'aria-label': 'Account' },
        h('h2', { text: 'Account' }),
        h('a', { href: routeHref('dashboard'), text: 'Study desk' }),
        h('a', { href: routeHref('personalized'), text: 'Personalized study' }),
        h('a', { href: routeHref('swot'), text: 'SWOT' }),
        h('a', { href: routeHref('settings'), text: 'Settings' }),
        h('a', { href: routeHref('login'), text: 'Sign in' }),
      ),
      h('nav', { class: 'footer-nav', 'aria-label': 'About' },
        h('h2', { text: 'About' }),
        h('a', { href: routeHref('about'), text: 'About Zivon' }),
        h('a', { href: routeHref('method'), text: 'The method' }),
        h('a', { href: routeHref('status'), text: 'Build status' }),
        h('a', { href: routeHref('privacy'), text: 'Privacy summary' }),
        h('a', { href: routeHref('terms'), text: 'Terms' }),
        h('a', { href: routeHref('admin'), text: 'Admin (operator)' }),
      ),
    ),
    h('div', { class: 'footer-base' },
      h('span', { text: `© ${year} Zivon prototype · Margin frontend concept` }),
      h('span', { text: 'Reviewed NCERT-sourced chapters · no fabricated social proof' }),
    ),
  );
}

function setTitle(text) {
  document.title = text ? `${text} · Zivon` : 'Zivon · Physics, explained until it clicks';
}

function announce(text) {
  if (!announcer) return;
  announcer.textContent = '';
  window.setTimeout(() => { announcer.textContent = text; }, 20);
}

function loadingPage(label = 'Opening…') {
  return h('div', { class: 'page page-loading' },
    h('p', { class: 'eyebrow', text: 'Zivon · Margin' }),
    h('h1', { text: label }),
    h('p', { text: 'Loading published content.' }),
  );
}

function routeErrorPage(error) {
  const retry = h('button', { type: 'button', class: 'btn btn-primary', text: 'Try again', onclick: () => route() });
  return h('div', { class: 'page page-error' },
    h('p', { class: 'eyebrow', text: 'Content error' }),
    h('h1', { text: 'That page could not be opened.' }),
    h('p', { class: 'page-lede', text: error?.message || 'The content fetch failed.' }),
    h('div', { class: 'hero-actions' }, retry, h('a', { class: 'btn btn-quiet', href: routeHref('catalogue') }, h('span', { text: 'Back to the library' }))),
  );
}

async function route() {
  const seq = ++renderSeq;
  window.__ZIVON_READY__ = null;
  currentRoute = parseRoute();
  const path = currentPath();
  const routeName = path.split('/')[0] || '';
  renderHeader();
  if (currentCleanup) {
    try { currentCleanup(); } catch (_error) { /* no-op */ }
    currentCleanup = null;
  }
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

  if (!catalogue) {
    mainEl.replaceChildren(homeLoaderElement());
    try {
      const response = await fetch(new URL('catalogue.json', document.baseURI).href, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`Catalogue request failed (${response.status})`);
      catalogue = await response.json();
    } catch (error) {
      if (seq !== renderSeq) return;
      mainEl.replaceChildren(routeErrorPage(error));
      setTitle('Content error');
      return;
    }
    if (seq !== renderSeq) return;
  }

  let view = null;
  setTitle('');
  try {
    if (!path) {
      view = homeScreen({ catalogue, route: currentRoute });
      setTitle('Physics, explained until it clicks');
    } else if (routeName === 'catalogue') {
      view = catalogueScreen({ catalogue, route: currentRoute });
      setTitle('Lessons');
    } else if (routeName === 'lesson') {
      const courseId = currentRoute.segments[1];
      const slug = currentRoute.segments[2];
      if (!courseId || !slug) {
        view = notFoundScreen({ requested: `/${path}` });
        setTitle('Lesson not found');
      } else {
        mainEl.replaceChildren(loadingPage('Opening the chapter…'));
        const store = readStore();
        const requestedLang = currentRoute.query.get('lang') || store.lang || 'en';
        const data = await loadLesson(catalogue, courseId, slug, requestedLang);
        if (seq !== renderSeq) return;
        view = renderLessonView(data, {
          catalogue,
          onLanguageChange: (nextLang) => {
            updateStore((next) => { next.lang = nextLang; });
            navigate(`lesson/${courseId}/${slug}`, { lang: nextLang }, { replace: true });
          },
        });
        setTitle(data.i18n.lesson?.title || data.topic.title);
      }
    } else if (routeName === 'practice') {
      view = practiceScreen({ catalogue, route: currentRoute });
      setTitle('Practice');
    } else if (routeName === 'speaking') {
      view = speakingScreen({ catalogue, route: currentRoute });
      setTitle('Speaking');
    } else if (routeName === 'login') {
      view = loginScreen({ route: currentRoute });
      setTitle('Sign in');
    } else if (routeName === 'signup') {
      view = signupScreen({ route: currentRoute });
      setTitle('Create account');
    } else if (routeName === 'forgot-password') {
      view = forgotPasswordScreen();
      setTitle('Reset password');
    } else if (routeName === 'reset-password') {
      view = resetPasswordScreen({ route: currentRoute });
      setTitle('Choose a new password');
    } else if (routeName === 'verify-email') {
      view = verifyEmailScreen({ route: currentRoute });
      setTitle('Verify email');
    } else if (routeName === 'dashboard') {
      view = dashboardScreen({ catalogue, route: currentRoute });
      setTitle('Study desk');
    } else if (routeName === 'progress') {
      view = progressScreen({ catalogue, route: currentRoute });
      setTitle('Progress');
    } else if (routeName === 'settings') {
      view = settingsScreen({ catalogue, route: currentRoute });
      setTitle('Settings');
    } else if (routeName === 'personalized') {
      if (path.startsWith('personalized/session/')) {
        view = personalizedSessionScreen({ catalogue, route: currentRoute });
        setTitle('Personalized session');
      } else {
        view = personalizedHubScreen({ catalogue, route: currentRoute });
        setTitle('Personalized study');
      }
    } else if (routeName === 'tests') {
      view = testsScreen({ catalogue, route: currentRoute });
      setTitle('Tests & series');
    } else if (routeName === 'swot') {
      view = swotScreen({ catalogue, route: currentRoute });
      setTitle('SWOT');
    } else if (routeName === 'admin') {
      view = adminScreen({ catalogue, route: currentRoute });
      setTitle('Admin');
    } else if (['about', 'method', 'privacy', 'terms', 'status'].includes(routeName)) {
      view = staticScreen({ route: currentRoute, catalogue });
      setTitle(routeName.charAt(0).toUpperCase() + routeName.slice(1));
    } else {
      view = notFoundScreen({ requested: `/${path}` });
      setTitle('Page not found');
    }
    if (seq !== renderSeq) return;
    currentCleanup = view.cleanup || null;
    mainEl.replaceChildren(view.element);
    mainEl.focus({ preventScroll: true });
    announce(document.title.replace(' · Zivon', ''));
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    window.__ZIVON_READY__ = { path, hash: location.hash, at: Date.now() };
  } catch (error) {
    if (seq !== renderSeq) return;
    if (String(error?.message || '').includes('not in the published catalogue')) {
      view = notFoundScreen({ requested: `/${path}` });
      mainEl.replaceChildren(view.element);
      setTitle('Lesson not found');
    } else {
      mainEl.replaceChildren(routeErrorPage(error));
      setTitle('Content error');
    }
  }
}

function boot() {
  window.__ZIVON_CONCEPT__ = 'margin';
  applyDisplayPreferences();
  renderFooter();
  window.addEventListener('hashchange', route);
  window.addEventListener('zivon:auth', () => {
    renderHeader();
    if (footerEl && api.session?.authenticated) {
      // The footer is static; nothing user-specific is written there.
    }
  });
  if (!location.hash) {
    try { history.replaceState(null, '', '#/'); } catch (_error) { location.hash = '#/'; }
  }
  if (apiEnabled()) {
    api.refreshSession().then(() => renderHeader()).catch(() => renderHeader());
  } else {
    api.forgetSession();
  }
  route();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
