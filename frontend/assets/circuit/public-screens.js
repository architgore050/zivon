/* Circuit — public console pages. */

import {
  h, icon, readStore, updateStore, api, apiEnabled, describeApiProblem, clearLocalStore,
  langName, routeHref, t,
} from './core.js';

export function splitTopic(topic) {
  const parts = String(topic.href || '').split('/');
  return { courseId: topic.course_id || parts[1], slug: parts[2] || '' };
}

export function topicTitle(topic, lang = 'en') {
  return topic.titles_by_locale?.[lang] || topic.title || 'Untitled chapter';
}

export function catalogueTotals(catalogue) {
  const topics = catalogue.topics || [];
  const classes = [...new Set(topics.map((topic) => Number(topic.class)).filter(Number.isFinite))].sort((a, b) => a - b);
  const languages = new Set();
  for (const topic of topics) for (const language of topic.languages?.available || []) languages.add(language);
  const counts = { lesson_blocks: 0, checks: 0, worked_examples: 0, diagrams: 0, simulations: 0, reveals: 0, text_blocks: 0 };
  for (const topic of topics) for (const key of Object.keys(counts)) counts[key] += Number(topic.counts?.[key] || 0);
  return {
    topics: topics.length, classes, languages: [...languages], counts,
    narrationTopics: topics.filter((topic) => topic.narration?.available).length,
  };
}

function classLine(topic) {
  return `CLASS ${topic.class} / PHYSICS${topic.chapter?.number ? ` / CH-${String(topic.chapter.number).padStart(2, '0')}` : ''}`;
}

function topicCounts(topic) {
  const c = topic.counts || {};
  return [['blocks', c.lesson_blocks], ['checks', c.checks], ['examples', c.worked_examples], ['sims', c.simulations]]
    .filter(([, value]) => Number(value) > 0);
}

function langLine(topic) {
  return (topic.languages?.available || []).map((code) => code === 'hi' ? 'HI' : code === 'hi-Latn' ? 'HING' : 'EN').join(' / ');
}

export function homeScreen({ catalogue }) {
  const store = readStore();
  const lang = ['en', 'hi', 'hi-Latn'].includes(store.lang) ? store.lang : 'en';
  const totals = catalogueTotals(catalogue);
  const topics = catalogue.topics || [];
  const featured = topics.find((topic) => topic.course_id === 'class-10-physics' && String(topic.href).includes('electricity'))
    || topics.find((topic) => topic.class === 10)
    || topics[0];
  const { courseId: fCourse, slug: fSlug } = featured ? splitTopic(featured) : { courseId: '', slug: '' };
  const featuredCounts = topicCounts(featured || {});
  const matrixTopics = [...topics.filter((topic) => topic.class === 10), ...topics.filter((topic) => topic.class !== 10)].slice(0, 7);
  const span = totals.classes.length ? `${totals.classes[0]}–${totals.classes[totals.classes.length - 1]}` : '9–12';

  const signalSvg = h('div', { class: 'scope-wave', 'aria-hidden': 'true' });
  signalSvg.innerHTML = '<svg viewBox="0 0 520 96" preserveAspectRatio="none" focusable="false"><defs><linearGradient id="waveGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c7f465"/><stop offset="1" stop-color="#63d8ee"/></linearGradient></defs><path d="M0 62 H42 L58 26 L78 82 L98 48 L114 62 H182 L198 40 L214 68 L230 56 H310 L326 14 L344 90 L360 50 L378 62 H440 L454 34 L470 72 L486 62 H520" fill="none" stroke="url(#waveGrad)" stroke-width="2.5"/><g fill="#63d8ee"><circle cx="42" cy="62" r="2.5"/><circle cx="114" cy="62" r="2.5"/><circle cx="182" cy="62" r="2.5"/><circle cx="310" cy="62" r="2.5"/><circle cx="440" cy="62" r="2.5"/></g></svg>';

  const hero = h('section', { class: 'c-hero', 'aria-labelledby': 'home-title' },
    h('div', { class: 'c-hero-copy' },
      h('p', { class: 'sys-label' }, `ZIVON.PHYSICS // CIRCUIT // CLASSES ${span}`),
      h('h1', { id: 'home-title' }, 'Don’t just read the graph.', h('span', { class: 'signal-word', text: 'Drive it.' })),
      h('p', { class: 'c-hero-lede', text: 'Physics is a live system. Read the whole chapter, answer before you peek, and move the variables yourself. Ten published chapters in English, Hindi and Hinglish — no account needed to learn.' }),
      h('div', { class: 'c-hero-actions' },
        h('a', { class: 'btn btn-primary btn-large', href: routeHref('catalogue', { class: 10 }) }, h('span', { text: 'Open Class 10' }), h('span', { html: icon('arrowRight', 18) })),
        h('a', { class: 'btn btn-quiet btn-large', href: routeHref('catalogue') }, h('span', { text: 'All chapters' })),
      ),
      h('ul', { class: 'c-hero-facts', 'aria-label': 'Library facts' },
        h('li', { text: `${totals.topics} chapters` }),
        h('li', { text: `${totals.languages.length} languages each` }),
        h('li', { text: `${totals.counts.lesson_blocks} blocks per locale` }),
        h('li', { text: '0 accounts needed for lessons' }),
      ),
    ),
    h('aside', { class: 'scope-panel', 'aria-label': 'Live library feed' },
      h('div', { class: 'scope-head' },
        h('span', { class: 'sys-label', text: 'LIVE LIBRARY FEED' }),
        h('span', { class: 'scope-live' }, h('span', { class: 'bench-led', 'aria-hidden': 'true' }), h('span', { text: 'ONLINE' })),
      ),
      signalSvg,
      h('div', { class: 'scope-readout' },
        h('p', { class: 'sys-label', text: classLine(featured) }),
        h('h2', {}, h('a', { href: routeHref(`lesson/${fCourse}/${fSlug}`, { lang }) }, topicTitle(featured, lang))),
        h('ul', { class: 'scope-concepts' }, ...(featured?.concepts || []).slice(0, 3).map((concept) => h('li', { text: concept.title }))),
        h('div', { class: 'scope-meters' }, ...featuredCounts.map(([label, value]) => h('div', { class: 'scope-meter' }, h('strong', { text: String(value) }), h('span', { text: label })))),
        h('a', { class: 'text-link', href: routeHref(`lesson/${fCourse}/${fSlug}`, { lang }) }, h('span', { text: 'Enter the chapter bench' }), h('span', { html: icon('arrowRight', 15) })),
      ),
    ),
  );

  const telemetry = h('section', { class: 'c-telemetry', 'aria-label': 'Published content counts' },
    [
      [String(totals.topics), 'CHAPTERS'],
      [String(totals.languages.length), 'LANGUAGES / CHAPTER'],
      [String(totals.counts.checks), 'PROBES'],
      [String(totals.counts.simulations), 'LIVE BENCHES'],
      [String(totals.counts.diagrams), 'SCHEMATICS'],
    ].map(([value, label]) => h('div', { class: 'tele-cell' }, h('strong', { text: value }), h('span', { text: label }))),
  );

  const loop = h('section', { class: 'c-loop', 'aria-labelledby': 'loop-title' },
    h('div', { class: 'c-section-head' },
      h('p', { class: 'sys-label', text: 'OPERATING LOOP' }),
      h('h2', { id: 'loop-title', text: 'Three moves, one chapter.' }),
    ),
    h('div', { class: 'loop-grid' },
      h('article', { class: 'loop-cell' },
        h('span', { class: 'loop-no', text: '01' }), h('p', { class: 'sys-label', text: 'READ' }),
        h('h3', { text: 'Get the whole idea in order.' }),
        h('p', { text: 'Every chapter renders its sections, worked examples, diagrams, glossary, recap and source books. No truncated cards, no filler.' }),
        h('p', { class: 'loop-meta', text: `${totals.counts.lesson_blocks} blocks / locale · ${totals.counts.worked_examples} worked examples` }),
        h('a', { class: 'text-link', href: routeHref('catalogue') }, h('span', { text: 'Open the library' }), h('span', { html: icon('arrowRight', 15) })),
      ),
      h('article', { class: 'loop-cell' },
        h('span', { class: 'loop-no', text: '02' }), h('p', { class: 'sys-label', text: 'PROBE' }),
        h('h3', { text: 'Commit before the explanation.' }),
        h('p', { text: 'Multiple-choice and numeric probes hold feedback until you answer. Wrong twice? Unlock the explanation without pretending it was solved.' }),
        h('p', { class: 'loop-meta', text: `${totals.counts.checks} in-lesson probes · reviewed practice banks for four chapters` }),
        h('a', { class: 'text-link', href: routeHref('practice') }, h('span', { text: 'Open practice' }), h('span', { html: icon('arrowRight', 15) })),
      ),
      h('article', { class: 'loop-cell' },
        h('span', { class: 'loop-no', text: '03' }), h('p', { class: 'sys-label', text: 'BENCH' }),
        h('h3', { text: 'Move it. Watch the graph respond.' }),
        h('p', { text: 'Ten published simulation specs become live canvas benches — forces, graphs, circular motion, pendulums, projectiles, turns, Ohm’s law and more.' }),
        h('p', { class: 'loop-meta', text: `${totals.counts.simulations} benches · ${totals.counts.reveals} thought labs · ${totals.counts.diagrams} schematics` }),
        h('a', { class: 'text-link', href: routeHref('speaking') }, h('span', { text: 'Try speaking rehearsal' }), h('span', { html: icon('arrowRight', 15) })),
      ),
    ),
  );

  const matrix = h('section', { class: 'c-matrix', 'aria-labelledby': 'matrix-title' },
    h('div', { class: 'c-section-head c-section-head-row' },
      h('div', {}, h('p', { class: 'sys-label', text: 'CHAPTER MATRIX' }), h('h2', { id: 'matrix-title', text: 'Pick a channel.' })),
      h('a', { class: 'text-link', href: routeHref('catalogue') }, h('span', { text: 'All chapters' }), h('span', { html: icon('arrowRight', 15) })),
    ),
    h('div', { class: 'c-matrix-grid' },
      ...matrixTopics.map((topic, index) => {
        const { courseId, slug } = splitTopic(topic);
        return h('a', { class: 'matrix-cell', href: routeHref(`lesson/${courseId}/${slug}`, { lang }) },
          h('span', { class: 'matrix-index', text: String(index + 1).padStart(2, '0') }),
          h('span', { class: 'matrix-class', text: classLine(topic) }),
          h('strong', { class: 'matrix-title', text: topicTitle(topic, lang) }),
          h('span', { class: 'matrix-facts' }, ...topicCounts(topic).slice(0, 3).map(([label, value]) => h('span', { text: `${value} ${label}` }))),
          h('span', { class: 'matrix-langs', text: langLine(topic) }),
        );
      }),
    ),
  );

  const note = h('section', { class: 'c-honesty', 'aria-labelledby': 'honesty-title' },
    h('div', { class: 'honesty-head' }, h('span', { class: 'sys-label', text: 'SIGNAL INTEGRITY' }), h('span', { class: 'honesty-line', 'aria-hidden': 'true' })),
    h('div', { class: 'honesty-body' },
      h('h2', { id: 'honesty-title', text: 'Counts come from the catalogue. Progress stays with you.' }),
      h('p', { text: 'No invented testimonials, no fake averages, no streaks to protect. The numbers above are read from the published catalogue. Checks, practice and speaking rehearsal save in this browser only until a connected backend stores them.' }),
      h('p', { class: 'sys-label', text: `READ-ALOUD // ${totals.narrationTopics} CHAPTERS · SOURCES NAMED ON EVERY LESSON · NOT AFFILIATED WITH CBSE OR NCERT` }),
    ),
  );

  return { element: h('div', { class: 'page c-home' }, hero, telemetry, loop, matrix, note), cleanup() {} };
}

export function catalogueScreen({ catalogue, route }) {
  const store = readStore();
  let activeClass = route.query.get('class') || 'all';
  let activeLang = ['en', 'hi', 'hi-Latn'].includes(store.lang) ? store.lang : 'en';
  let query = route.query.get('q') || '';
  const topics = catalogue.topics || [];
  const classList = [...new Set(topics.map((topic) => String(topic.class)))].sort((a, b) => Number(a) - Number(b));

  const searchInput = h('input', {
    type: 'search', id: 'lesson-search', class: 'search-input c-search', placeholder: 'Search chapter, concept or class…',
    autocomplete: 'off', 'aria-label': 'Search chapters or concepts',
  });
  searchInput.value = query;

  const classGroup = h('div', { class: 'filter-group', role: 'group', 'aria-label': 'Filter by class' });
  const classButtons = [['all', 'ALL'], ...classList.map((cls) => [cls, `CLASS ${cls}`])].map(([value, label]) => {
    const button = h('button', { type: 'button', class: 'filter-chip', 'aria-pressed': String(value === activeClass), dataset: { classFilter: value }, text: label });
    button.addEventListener('click', () => { activeClass = value; applyFilters(); });
    classGroup.append(button);
    return button;
  });

  const langGroup = h('div', { class: 'filter-group', role: 'group', 'aria-label': 'Language for titles' });
  const langButtons = ['en', 'hi', 'hi-Latn'].map((locale) => {
    const button = h('button', { type: 'button', class: 'filter-chip filter-chip-quiet', 'aria-pressed': String(locale === activeLang), dataset: { langFilter: locale }, text: locale === 'hi' ? 'HI' : locale === 'hi-Latn' ? 'HING' : 'EN' });
    button.addEventListener('click', () => {
      activeLang = locale;
      updateStore((next) => { next.lang = locale; });
      applyFilters();
    });
    langGroup.append(button);
    return button;
  });

  const resultCount = h('p', { class: 'result-count sys-label', role: 'status', 'aria-live': 'polite' });
  const gridRoot = h('div', { class: 'catalogue-groups' });
  const emptyState = h('div', { class: 'empty-state', hidden: true },
    h('span', { class: 'empty-icon', 'aria-hidden': 'true', html: icon('search', 26) }),
    h('h2', { text: 'NO MATCHING CHANNEL' }),
    h('p', { text: 'Let the filter go or search for a broader term like “motion” or “light”.' }),
  );
  const clearBtn = h('button', { type: 'button', class: 'btn btn-primary', text: 'Reset filters' });
  clearBtn.addEventListener('click', () => {
    activeClass = 'all'; query = ''; searchInput.value = ''; applyFilters(); searchInput.focus();
  });
  emptyState.append(clearBtn);

  function syncUrl() {
    const params = {};
    if (activeClass !== 'all') params.class = activeClass;
    if (query.trim()) params.q = query.trim();
    try { history.replaceState(null, '', routeHref('catalogue', params)); } catch (_error) { /* noop */ }
  }

  function renderGroups() {
    gridRoot.replaceChildren();
    const q = query.trim().toLowerCase();
    let shown = 0;
    for (const cls of classList) {
      const filtered = topics.filter((topic) => {
        if (String(topic.class) !== cls) return false;
        if (activeClass !== 'all' && String(topic.class) !== activeClass) return false;
        if (!q) return true;
        const hay = [topic.title, topic.lesson_title, topic.chapter?.title, topic.chapter_id, ...(topic.concepts || []).map((c) => c.title), ...Object.values(topic.titles_by_locale || {})].filter(Boolean).join(' ').toLowerCase();
        return q.split(/\s+/).every((token) => hay.includes(token));
      });
      if (!filtered.length) continue;
      shown += filtered.length;
      gridRoot.append(h('section', { class: 'catalogue-group', 'aria-labelledby': `class-${cls}-heading` },
        h('div', { class: 'group-head' },
          h('h2', { id: `class-${cls}-heading` }, h('span', { class: 'sys-label', text: `BANK ${String(cls).padStart(2, '0')}` }), ` CLASS ${cls}`),
          h('span', { class: 'group-count', text: `${filtered.length} CH` }),
        ),
        h('div', { class: 'card-grid' },
          ...filtered.map((topic, idx) => {
            const { courseId, slug } = splitTopic(topic);
            return h('article', { class: 'lesson-card c-channel-card' },
              h('div', { class: 'lesson-card-top' },
                h('span', { class: 'lesson-class', text: classLine(topic) }),
                topic.narration?.available ? h('span', { class: 'mini-badge', text: 'AUDIO' }) : null,
              ),
              h('h3', { class: 'lesson-card-title' }, h('a', { href: routeHref(`lesson/${courseId}/${slug}`, { lang: activeLang }), class: 'stretched-link' }, topicTitle(topic, activeLang))),
              h('p', { class: 'lesson-card-concepts', text: (topic.concepts || []).slice(0, 2).map((concept) => concept.title).join(' / ') }),
              h('ul', { class: 'lesson-card-facts' }, ...topicCounts(topic).map(([label, value]) => h('li', {}, h('strong', { text: String(value) }), ` ${label}`))),
              h('div', { class: 'lesson-card-foot' },
                h('span', { class: 'lesson-langs', text: langLine(topic) }),
                h('span', { class: 'lesson-open', 'aria-hidden': 'true', html: icon('arrowRight', 18) }),
              ),
            );
          }),
        ),
      ));
    }
    resultCount.textContent = `${String(shown).padStart(2, '0')} / ${String(topics.length).padStart(2, '0')} CHANNELS SHOWN`;
    emptyState.hidden = shown !== 0;
    gridRoot.hidden = shown === 0;
  }

  function applyFilters() {
    for (const button of classButtons) button.setAttribute('aria-pressed', String(button.dataset.classFilter === activeClass));
    for (const button of langButtons) button.setAttribute('aria-pressed', String(button.dataset.langFilter === activeLang));
    renderGroups();
    syncUrl();
  }
  searchInput.addEventListener('input', () => { query = searchInput.value; applyFilters(); });
  if (activeClass !== 'all' && !classList.includes(activeClass)) activeClass = 'all';
  renderGroups();

  const header = h('header', { class: 'c-page-head' },
    h('p', { class: 'sys-label', text: 'LIBRARY // CHANNEL MATRIX' }),
    h('h1', { text: 'Ten chapters. No filler shelf.' }),
    h('p', { class: 'c-lede', text: 'Search by idea or filter by class. Titles switch language; the reading itself can change language again inside every chapter. The counts below are pulled from the published catalogue.' }),
  );

  const controls = h('section', { class: 'c-controls', 'aria-label': 'Channel filters' },
    h('div', { class: 'c-search-wrap' }, h('span', { class: 'c-search-icon', 'aria-hidden': 'true', html: icon('search', 18) }), searchInput),
    h('div', { class: 'c-filter-line' }, h('span', { class: 'sys-label', text: 'CLASS' }), classGroup),
    h('div', { class: 'c-filter-line' }, h('span', { class: 'sys-label', text: 'TITLES' }), langGroup),
  );

  return {
    element: h('div', { class: 'page c-catalogue' }, header, controls, resultCount, gridRoot, emptyState),
    cleanup() {},
  };
}

function staticPanel({ kicker, title, lede, sections, extra }) {
  return h('div', { class: 'page c-static' },
    h('header', { class: 'c-page-head' },
      h('p', { class: 'sys-label', text: kicker }),
      h('h1', { text: title }),
      lede ? h('p', { class: 'c-lede', text: lede }) : null,
    ),
    h('div', { class: 'c-static-body' },
      ...sections.map((section) => h('section', { class: 'c-panel c-static-section' },
        section.title ? h('h2', { text: section.title }) : null,
        ...(section.paragraphs || []).map((para) => h('p', { text: para })),
        section.list?.length ? h('ul', { class: 'c-bullet-list' }, ...section.list.map((item) => h('li', { text: item }))) : null,
        section.extra || null,
      )),
      extra || null,
    ),
  );
}

export function staticScreen({ route, catalogue }) {
  const page = route.segments[0] || 'about';
  if (page === 'about') {
    const totals = catalogueTotals(catalogue);
    return {
      element: staticPanel({
        kicker: 'ABOUT // ZIVON CIRCUIT',
        title: 'A tutor that starts with the page you are reading.',
        lede: 'Zivon is being built as a voice-first AI tutor for Indian learners, focused on academic Physics in Classes 9–12. This clean-room frontend concept is called Circuit.',
        sections: [
          {
            title: 'What is published here',
            paragraphs: [
              `This build renders ${totals.topics} published Physics chapters across Classes ${totals.classes.join(', ')} — ${totals.counts.lesson_blocks} lesson blocks per language, with ${totals.counts.worked_examples} worked examples, ${totals.counts.checks} checks, ${totals.counts.diagrams} diagrams and ${totals.counts.simulations} interactive benches.`,
              'Every chapter has English, Hindi and Hinglish bundles. English read-aloud clips are published for six chapters; chapters without published narration say so.',
            ],
          },
          {
            title: 'What is still being connected',
            paragraphs: [
              'Accounts, saved progress, adaptive practice, automated speaking feedback, tests, SWOT, personalized sessions and voice tutoring need the Zivon backend. When that service is not attached to this static build, those surfaces explain the missing connection instead of inventing data.',
              'There are no testimonials, star ratings, student counts, predicted marks or leaderboards in this concept.',
            ],
          },
          {
            title: 'Independence and sources',
            paragraphs: [
              'Zivon is independent and is not affiliated with or endorsed by CBSE or NCERT. Chapter sources are named on each lesson page; the reviewed source packs in this repository cite NCERT textbooks.',
              'Practice questions shown in the practice area are written by Zivon in an exam style. They are not CBSE questions.',
            ],
          },
        ],
      }),
      cleanup() {},
    };
  }

  if (page === 'method') {
    return {
      element: staticPanel({
        kicker: 'METHOD // READ → PROBE → BENCH',
        title: 'Commit to an answer. Then explain it. Then move it.',
        lede: 'Circuit is organised like a small instrument panel: read the channel, run a probe, work the bench. The interface keeps the loop visible and keeps the answer hidden until you commit.',
        sections: [
          {
            title: '01 · Read',
            paragraphs: [
              'Sections build in chapter order and render every block. Recaps stay folded so they support revision without repeating the page. Worked examples show the problem first; the steps and answer wait in a disclosure.',
            ],
          },
          {
            title: '02 · Probe',
            paragraphs: [
              'Checks wait for a selected option or a number. A correct answer unlocks the explanation and expected understanding. After two wrong attempts, the explanation can be opened without marking the check solved. No timers, marks or public rankings appear in lessons.',
            ],
          },
          {
            title: '03 · Bench',
            paragraphs: [
              'Every published simulation block becomes a slider-driven bench. The circuit bench computes I = V/R from 1.5 V cells; the projectile bench computes range, height and flight time; the pendulum bench uses T = 2π√(l/g). Every bench has a text telemetry readout for screen readers and reduced-motion users.',
            ],
          },
          {
            title: 'Degree-zero honesty',
            paragraphs: [
              'Voice tutoring, adaptive practice and automated speaking scoring require the authenticated, consent-aware backend and are not faked here. A login is never needed to read lessons, answer checks, use benches or rehearse offline.',
            ],
          },
        ],
      }),
      cleanup() {},
    };
  }

  if (page === 'privacy') {
    const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const clearBtn = h('button', { type: 'button', class: 'btn btn-danger', text: 'Clear data stored in this browser' });
    const confirmBox = h('div', { class: 'confirm-box', hidden: true },
      h('p', { text: 'Remove Circuit’s language choice, display settings, check answers, practice history and speaking self-checks from this browser? This cannot be undone.' }),
      h('div', { class: 'dialog-actions' },
        h('button', { type: 'button', class: 'btn btn-quiet', text: 'Cancel', onclick: () => { confirmBox.hidden = true; clearBtn.hidden = false; clearBtn.focus(); } }),
        h('button', { type: 'button', class: 'btn btn-danger', text: 'Remove local data', onclick: () => {
          clearLocalStore(); confirmBox.hidden = true; status.textContent = 'Local Circuit data was removed from this browser.';
        } }),
      ),
    );
    clearBtn.addEventListener('click', () => { clearBtn.hidden = true; confirmBox.hidden = false; });
    return {
      element: staticPanel({
        kicker: 'PRIVACY // PLAINLY',
        title: 'What this build keeps — and where.',
        lede: 'This page describes what the Circuit frontend itself stores. It is a prototype summary, not a legal notice or a substitute for a deployment’s privacy policy.',
        sections: [
          {
            title: 'Stored in this browser only',
            list: [
              'Chosen lesson language and display preferences (text size and motion preference).',
              'The last chapter opened, so the study desk can offer to continue.',
              'Which lesson checks were answered correctly and the chosen option.',
              'Practice results and speaking self-check counts, with chapter and language.',
              'No microphone recording is written to browser storage. A speaking recording exists only as an in-memory audio blob in the current tab and is discarded when you leave the speaking screen.',
            ],
          },
          {
            title: 'What is not sent by this static build',
            paragraphs: [
              'This build does not attach analytics, advertising pixels, session replay or external fonts. Lessons, schematics, simulations and read-aloud clips come from local static files.',
              'Account screens only send data when a Zivon backend is attached and you submit a form. Reading, probes, benches and reviewed practice work without an account.',
            ],
          },
          {
            title: 'When a backend is attached',
            paragraphs: [
              'A connected deployment must provide its own account, export, deletion and voice-consent notices. This frontend calls those APIs where they exist and shows a service-unavailable state where they do not.',
              'Voice tutoring is never started by this frontend without explicit consent. The static preview does not open a microphone from lesson pages.',
            ],
          },
          {
            title: 'Questions or corrections',
            paragraphs: [
              'If you believe content on this site infringes your rights, use the deployment’s configured compliance contact. If no contact is configured, the operator must supply one before practice or exam-style content is published.',
            ],
          },
        ],
        extra: h('section', { class: 'c-panel c-static-section' },
          h('h2', { text: 'Your local data' }),
          h('p', { text: 'Remove everything Circuit saved in this browser. Connected account data is unaffected.' }),
          h('div', { class: 'c-privacy-actions' }, clearBtn, confirmBox, status),
        ),
      }),
      cleanup() {},
    };
  }

  if (page === 'terms') {
    return {
      element: staticPanel({
        kicker: 'TERMS // PROTOTYPE NOTES',
        title: 'Ground rules in plain words.',
        lede: 'These notes describe the prototype frontend. A production deployment needs its own reviewed terms.',
        sections: [
          {
            title: 'Educational use',
            paragraphs: [
              'Zivon is an independent study tool. It is not a school, an examination board or a coaching institute, and it does not promise any particular mark or result.',
              'Generated practice questions are written by Zivon in a board-exam style. They are not CBSE questions and are not endorsed by CBSE.',
            ],
          },
          {
            title: 'Content and sources',
            paragraphs: [
              'Chapter lessons cite their source books on the lesson page. NCERT textbooks are used as free educational source material under the terms recorded in the repository compliance notes.',
              'If you believe an item should not be published, contact the deployment operator’s rights-request address. A production deployment must configure that address before publishing practice content.',
            ],
          },
          {
            title: 'Children and accounts',
            paragraphs: [
              'Use voice tutoring and account features with a parent or guardian when appropriate. Voice input requires explicit consent. Do not enter another person’s personal details into a report, practice answer or tutor prompt.',
              'When a backend stores an account, that deployment’s privacy notice governs the account data and its retention.',
            ],
          },
        ],
      }),
      cleanup() {},
    };
  }

  if (page === 'status') {
    const totals = catalogueTotals(catalogue);
    const integrity = catalogue.integrity || {};
    const health = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite', text: apiEnabled()
      ? 'A backend base is configured. Run the health check to verify the live service.'
      : 'No backend is attached to this static build.' });
    const checkBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: 'Check backend health', disabled: !apiEnabled() });
    checkBtn.addEventListener('click', async () => {
      checkBtn.disabled = true; health.textContent = 'Checking backend health…';
      try {
        const payload = await api.request('/v1/health');
        health.textContent = `Backend health: ${payload.status || 'ok'}${payload.db ? ` · database: ${payload.db}` : ''}.`;
      } catch (problem) {
        health.textContent = describeApiProblem(problem);
      } finally { checkBtn.disabled = !apiEnabled(); }
    });
    return {
      element: staticPanel({
        kicker: 'STATUS // SIGNAL INTEGRITY',
        title: 'What is actually in this build.',
        lede: 'A factual snapshot of the published library and connected services.',
        sections: [
          {
            title: 'Published content',
            list: [
              `${totals.topics} chapter lessons across Classes ${totals.classes.join(', ')}.`,
              `${totals.counts.lesson_blocks} lesson blocks per language in English, Hindi and Hinglish.`,
              `Catalogue integrity: ${integrity.status || 'unknown'}; pipeline versions: ${Object.entries(integrity.versions || {}).map(([version, count]) => `v${version} (${count})`).join(', ') || 'not recorded'}.`,
              `${totals.narrationTopics} chapters have published English read-aloud; chapters without audio show the honest no-audio state.`,
              'Every lesson page is built from the published JSON manifests and i18n bundles; no lesson text is hard-coded into this frontend.',
            ],
          },
          {
            title: 'Services',
            paragraphs: [
              'Static file delivery is always on. Account, personalized tutoring, speaking evaluation, adaptive practice, tests, SWOT and admin data require the API service.',
            ],
          },
        ],
        extra: h('section', { class: 'c-panel c-static-section' },
          h('h2', { text: 'Backend connection' }),
          h('p', { text: apiEnabled() ? 'This deployment has configured the Zivon API base.' : 'Public pages work without an API. Account surfaces show a connection state instead of fake data.' }),
          h('div', { class: 'c-static-actions' }, checkBtn),
          health,
        ),
      }),
      cleanup() {},
    };
  }

  return notFoundScreen({ requested: `/${page}` });
}

export function notFoundScreen({ requested = '' } = {}) {
  return {
    element: h('div', { class: 'page c-notfound' },
      h('p', { class: 'sys-label', text: '404 // NO SIGNAL' }),
      h('h1', { text: 'That channel is not on the bench.' }),
      h('p', { class: 'c-lede', text: requested ? `${requested} does not match a route in this build.` : 'The link may be old or the page may not exist in this build.' }),
      h('div', { class: 'c-hero-actions' },
        h('a', { class: 'btn btn-primary', href: routeHref('') }, h('span', { text: 'Return home' })),
        h('a', { class: 'btn btn-quiet', href: routeHref('catalogue') }, h('span', { text: 'Browse chapters' })),
      ),
    ),
    cleanup() {},
  };
}

export function loadingElement() {
  return h('div', { class: 'page c-loading' },
    h('p', { class: 'sys-label', text: 'ZIVON // CIRCUIT' }),
    h('h1', { text: 'LOADING THE BENCH' }),
    h('p', { text: 'Reading the published catalogue.' }),
  );
}

export { staticPanel };
