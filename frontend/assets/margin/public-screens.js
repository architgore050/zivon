/* Margin — public pages: home, catalogue, static pages, content status. */

import {
  h, icon, readStore, updateStore, api, apiEnabled, describeApiProblem, clearLocalStore,
  langName, routeHref, t,
} from './core.js';

function splitTopic(topic) {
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
  for (const topic of topics) {
    for (const key of Object.keys(counts)) counts[key] += Number(topic.counts?.[key] || 0);
  }
  return {
    topics: topics.length,
    classes,
    languages: [...languages],
    counts,
    narrationTopics: topics.filter((topic) => topic.narration?.available).length,
    allTranslated: topics.every((topic) => (topic.languages?.available || []).length === 3),
  };
}

function countLine(topic) {
  const counts = topic.counts || {};
  const parts = [];
  if (counts.checks) parts.push(`${counts.checks} checks`);
  if (counts.worked_examples) parts.push(`${counts.worked_examples} worked examples`);
  if (counts.diagrams) parts.push(`${counts.diagrams} diagrams`);
  if (counts.simulations) parts.push(`${counts.simulations} simulations`);
  return parts;
}

function chapterKicker(topic) {
  const chapterNo = topic.chapter?.number ?? topic.chapter_number;
  return `Class ${topic.class} · Physics${chapterNo ? ` · Chapter ${chapterNo}` : ''}`;
}

function languageNames(topic) {
  return (topic.languages?.available || []).map((code) => langName(code)).join(' · ');
}

export function homeScreen({ catalogue }) {
  const store = readStore();
  const lang = store.lang || 'en';
  const totals = catalogueTotals(catalogue);
  const topics = catalogue.topics || [];
  const featured = topics.find((topic) => topic.course_id === 'class-10-physics' && String(topic.href).includes('electricity'))
    || topics.find((topic) => topic.class === 10)
    || topics[0];
  const class10 = topics.filter((topic) => topic.class === 10);
  const pickIds = new Set([featured?.lesson_id, ...class10.slice(0, 3).map((topic) => topic.lesson_id)]);
  const featuredSet = topics.filter((topic) => pickIds.has(topic.lesson_id)).slice(0, 4);
  const [featCourse, featSlug] = featured ? [featured.course_id, splitTopic(featured).slug] : ['', ''];
  const featuredConcepts = (featured?.concepts || []).slice(0, 3);

  const hero = h('section', { class: 'home-hero', 'aria-labelledby': 'home-title' },
    h('div', { class: 'hero-copy' },
      h('p', { class: 'eyebrow' }, `Zivon Physics · Classes ${totals.classes[0]}–${totals.classes[totals.classes.length - 1]}`),
      h('h1', { id: 'home-title' }, 'Physics, explained ', h('em', { text: 'until it clicks.' })),
      h('p', { class: 'hero-lede', text: 'Read a full chapter, test what you understood, and move the variables yourself. Every lesson is open without an account — in English, Hindi and Hinglish.' }),
      h('div', { class: 'hero-actions' },
        h('a', { class: 'btn btn-primary btn-large', href: routeHref('catalogue', { class: 10 }) },
          h('span', { text: 'Start with Class 10' }), h('span', { html: icon('arrowRight', 18) })),
        h('a', { class: 'btn btn-quiet btn-large', href: routeHref('catalogue') }, h('span', { text: 'See all lessons' })),
      ),
      h('p', { class: 'hero-footnote', text: `No sign-in for lessons. ${totals.topics} published chapters, ${totals.counts.lesson_blocks} lesson blocks per language.` }),
    ),
    h('aside', { class: 'hero-page', 'aria-label': 'A chapter from the library' },
      h('div', { class: 'page-pin', 'aria-hidden': 'true' }),
      h('p', { class: 'page-kicker', text: 'On the desk today' }),
      h('p', { class: 'page-class', text: chapterKicker(featured) }),
      h('h2', {}, h('a', { href: routeHref(`lesson/${featCourse}/${featSlug}`, { lang }) }, topicTitle(featured, lang))),
      h('div', { class: 'page-rule', 'aria-hidden': 'true' }),
      h('ul', { class: 'page-concepts' }, ...featuredConcepts.map((concept) => h('li', { text: concept.title }))),
      h('div', { class: 'page-counts' },
        ...countLine(featured).slice(0, 3).map((text) => h('span', { class: 'page-count', text })),
      ),
      h('div', { class: 'page-action' },
        h('span', { class: 'page-doodle', 'aria-hidden': 'true' }),
        h('a', { class: 'text-link text-link-strong', href: routeHref(`lesson/${featCourse}/${featSlug}`, { lang }) },
          h('span', { text: 'Open the chapter' }), h('span', { html: icon('arrowRight', 16) })),
      ),
    ),
  );

  const facts = [
    [`${totals.topics}`, 'published chapters'],
    [`${totals.languages.length}`, 'languages for every lesson'],
    [`${totals.counts.checks}`, 'comprehension checks'],
    [`${totals.counts.simulations}`, 'interactive simulations'],
  ];
  const factBand = h('section', { class: 'fact-band', 'aria-label': 'Published content at a glance' },
    ...facts.map(([value, label]) => h('div', { class: 'fact' }, h('strong', { text: value }), h('span', { text: label }))),
  );

  const paths = [
    {
      kicker: '01 · Read',
      title: 'A complete chapter, not a summary',
      body: 'Ideas arrive in order, with worked examples, labelled diagrams, a glossary, and the source book named at the end.',
      meta: `${totals.counts.worked_examples} worked examples · ${totals.counts.diagrams} diagrams`,
      href: routeHref('catalogue'),
      action: 'Browse the library',
    },
    {
      kicker: '02 · Check',
      title: 'Commit to an answer before you find out',
      body: 'Every check waits for your answer. You get a reason, not just a tick — and you can retry without losing the page.',
      meta: `${totals.counts.checks} in-lesson checks · practice from reviewed chapter banks`,
      href: routeHref('practice'),
      action: 'Open practice',
    },
    {
      kicker: '03 · Explore',
      title: 'Move a slider and watch the relationship change',
      body: 'Graphs, motion, forces, circuits and optics each get a small laboratory where the numbers update with the drawing.',
      meta: `${totals.counts.simulations} simulations · ${totals.counts.reveals} thought experiments`,
      href: routeHref('speaking'),
      action: 'Try speaking practice',
    },
  ];
  const pathsSection = h('section', { class: 'home-paths', 'aria-labelledby': 'paths-title' },
    h('div', { class: 'section-intro' },
      h('p', { class: 'eyebrow', text: 'How Margin works' }),
      h('h2', { id: 'paths-title', text: 'Read it. Check it. Push on it.' }),
    ),
    h('div', { class: 'path-grid' },
      ...paths.map((path) => h('article', { class: 'path-card' },
        h('p', { class: 'card-kicker', text: path.kicker }),
        h('h3', { text: path.title }),
        h('p', { text: path.body }),
        h('p', { class: 'path-meta', text: path.meta }),
        h('a', { class: 'text-link', href: path.href }, h('span', { text: path.action }), h('span', { html: icon('arrowRight', 15) })),
      )),
    ),
  );

  const featuredSection = h('section', { class: 'home-featured', 'aria-labelledby': 'featured-title' },
    h('div', { class: 'section-head-row' },
      h('div', {},
        h('p', { class: 'eyebrow', text: 'Start here' }),
        h('h2', { id: 'featured-title', text: 'Class 10 chapters' }),
      ),
      h('a', { class: 'text-link', href: routeHref('catalogue', { class: 10 }) }, h('span', { text: 'All Class 10 chapters' }), h('span', { html: icon('arrowRight', 15) })),
    ),
    h('div', { class: 'featured-grid' },
      ...featuredSet.map((topic) => {
        const { courseId, slug } = splitTopic(topic);
        return h('a', { class: 'featured-card', href: routeHref(`lesson/${courseId}/${slug}`, { lang }) },
          h('span', { class: 'featured-class', text: `Class ${topic.class}${topic.chapter?.number ? ` · Ch. ${topic.chapter.number}` : ''}` }),
          h('strong', { class: 'featured-title', text: topicTitle(topic, lang) }),
          h('span', { class: 'featured-meta', text: `${topic.counts?.lesson_blocks || 0} blocks · ${topic.counts?.checks || 0} checks` }),
          h('span', { class: 'featured-arrow', 'aria-hidden': 'true', html: icon('arrowRight', 18) }),
        );
      }),
    ),
  );

  const honestNote = h('section', { class: 'home-note', 'aria-labelledby': 'home-note-title' },
    h('div', { class: 'note-mark', 'aria-hidden': 'true' }, h('span', { html: icon('pen', 24) })),
    h('div', {},
      h('p', { class: 'eyebrow', text: 'A note in the margin' }),
      h('h2', { id: 'home-note-title', text: 'No invented proof.' }),
      h('p', { text: 'You will not see made-up testimonials, fake class averages or a streak you have to protect. The numbers on this page come from the published catalogue. Progress stays in this browser until you choose to use an account.' }),
      h('p', { class: 'small-note', text: `Published library: ${languageNames(featured)} on every chapter. English read-aloud is available on ${totals.narrationTopics} chapters.` }),
    ),
  );

  const element = h('div', { class: 'page page-home' }, hero, factBand, pathsSection, featuredSection, honestNote);
  return { element, cleanup() {} };
}

export function catalogueScreen({ catalogue, route }) {
  const store = readStore();
  let activeClass = route.query.get('class') || 'all';
  let activeLang = ['en', 'hi', 'hi-Latn'].includes(store.lang) ? store.lang : 'en';
  let query = route.query.get('q') || '';
  const topics = catalogue.topics || [];
  const classList = [...new Set(topics.map((topic) => String(topic.class)))].sort((a, b) => Number(a) - Number(b));

  const header = h('header', { class: 'page-head catalogue-head' },
    h('p', { class: 'eyebrow', text: 'The library' }),
    h('h1', { text: 'Choose a chapter and open the page.' }),
    h('p', { class: 'page-lede', text: 'Every published Physics chapter is here. Titles change with the language selector; inside a lesson you can switch language again at any time.' }),
  );

  const searchInput = h('input', {
    type: 'search', id: 'lesson-search', class: 'search-input', placeholder: 'Search chapters or concepts',
    autocomplete: 'off', 'aria-label': 'Search chapters or concepts',
  });
  searchInput.value = query;

  const classGroup = h('div', { class: 'filter-group', role: 'group', 'aria-label': 'Filter by class' });
  const classButtons = [['all', 'All classes'], ...classList.map((cls) => [cls, `Class ${cls}`])].map(([value, label]) => {
    const button = h('button', {
      type: 'button', class: 'filter-chip', 'aria-pressed': String(value === activeClass),
      dataset: { classFilter: value }, text: label,
    });
    classGroup.append(button);
    return button;
  });

  const langGroup = h('div', { class: 'filter-group', role: 'group', 'aria-label': 'Language for chapter titles' });
  const langButtons = ['en', 'hi', 'hi-Latn'].map((locale) => {
    const button = h('button', {
      type: 'button', class: 'filter-chip filter-chip-quiet', 'aria-pressed': String(locale === activeLang),
      dataset: { langFilter: locale }, text: langName(locale),
    });
    langGroup.append(button);
    return button;
  });

  const resultCount = h('p', { class: 'result-count', role: 'status', 'aria-live': 'polite' });
  const gridRoot = h('div', { class: 'catalogue-groups' });
  const emptyState = h('div', { class: 'empty-state', hidden: true },
    h('span', { class: 'empty-icon', 'aria-hidden': 'true', html: icon('search', 28) }),
    h('h2', { text: 'No chapter matches those filters.' }),
    h('p', { text: 'Try a broader search or clear the class filter. The full catalogue has all published chapters.' }),
  );
  const clearFilters = h('button', { type: 'button', class: 'btn btn-primary', text: 'Clear filters' });
  emptyState.append(clearFilters);

  function syncUrl() {
    const params = {};
    if (activeClass !== 'all') params.class = activeClass;
    if (query.trim()) params.q = query.trim();
    try {
      history.replaceState(null, '', routeHref('catalogue', params));
    } catch (_error) { /* ignore */ }
  }

  function renderGroups() {
    gridRoot.replaceChildren();
    const normalizedQuery = query.trim().toLowerCase();
    let shown = 0;
    for (const cls of classList) {
      const inClass = topics.filter((topic) => String(topic.class) === cls);
      const filtered = inClass.filter((topic) => {
        if (activeClass !== 'all' && String(topic.class) !== activeClass) return false;
        if (!normalizedQuery) return true;
        const haystack = [
          topic.title,
          topic.lesson_title,
          topic.chapter?.title,
          topic.chapter_id,
          topic.course_id,
          ...(topic.concepts || []).map((concept) => concept.title),
          ...Object.values(topic.titles_by_locale || {}),
        ].filter(Boolean).join(' ').toLowerCase();
        return normalizedQuery.split(/\s+/).every((token) => haystack.includes(token));
      });
      if (!filtered.length) continue;
      shown += filtered.length;
      const section = h('section', { class: 'catalogue-group', 'aria-labelledby': `class-${cls}-heading` },
        h('div', { class: 'group-head' },
          h('h2', { id: `class-${cls}-heading`, text: `Class ${cls}` }),
          h('span', { class: 'group-count', text: `${filtered.length} chapter${filtered.length === 1 ? '' : 's'}` }),
        ),
        h('div', { class: 'card-grid' },
          ...filtered.map((topic) => {
            const { courseId, slug } = splitTopic(topic);
            const counts = countLine(topic);
            return h('article', { class: 'lesson-card' },
              h('div', { class: 'lesson-card-top' },
                h('span', { class: 'lesson-class', text: `Class ${topic.class}${topic.chapter?.number ? ` · Chapter ${topic.chapter.number}` : ''}` }),
                topic.narration?.available ? h('span', { class: 'mini-badge', text: 'Read-aloud' }) : null,
              ),
              h('h3', { class: 'lesson-card-title' }, h('a', {
                href: routeHref(`lesson/${courseId}/${slug}`, { lang: activeLang }),
                class: 'stretched-link',
              }, topicTitle(topic, activeLang))),
              h('p', { class: 'lesson-card-concepts', text: (topic.concepts || []).slice(0, 2).map((concept) => concept.title).join(' · ') }),
              h('ul', { class: 'lesson-card-facts' }, ...counts.map((text) => h('li', { text }))),
              h('div', { class: 'lesson-card-foot' },
                h('span', { class: 'lesson-langs', text: languageNames(topic) }),
                h('span', { class: 'lesson-open', 'aria-hidden': 'true', html: icon('arrowRight', 18) }),
              ),
            );
          }),
        ),
      );
      gridRoot.append(section);
    }
    resultCount.textContent = `Showing ${shown} of ${topics.length} published chapters.`;
    emptyState.hidden = shown !== 0;
    gridRoot.hidden = shown === 0;
  }

  function applyFilters() {
    for (const button of classButtons) button.setAttribute('aria-pressed', String(button.dataset.classFilter === activeClass));
    for (const button of langButtons) button.setAttribute('aria-pressed', String(button.dataset.langFilter === activeLang));
    renderGroups();
    syncUrl();
  }

  for (const button of classButtons) {
    button.addEventListener('click', () => {
      activeClass = button.dataset.classFilter;
      applyFilters();
    });
  }
  for (const button of langButtons) {
    button.addEventListener('click', () => {
      activeLang = button.dataset.langFilter;
      updateStore((next) => { next.lang = activeLang; });
      applyFilters();
    });
  }
  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    applyFilters();
  });
  clearFilters.addEventListener('click', () => {
    activeClass = 'all';
    query = '';
    searchInput.value = '';
    applyFilters();
    searchInput.focus();
  });

  if (activeClass !== 'all' && !classList.includes(activeClass)) activeClass = 'all';
  renderGroups();

  const element = h('div', { class: 'page page-catalogue' },
    header,
    h('section', { class: 'catalogue-controls', 'aria-label': 'Filter the library' },
      h('div', { class: 'search-wrap' }, h('span', { class: 'search-icon', 'aria-hidden': 'true', html: icon('search', 18) }), searchInput),
      h('div', { class: 'filter-row' }, h('span', { class: 'filter-label', text: 'Class' }), classGroup),
      h('div', { class: 'filter-row' }, h('span', { class: 'filter-label', text: 'Titles' }), langGroup),
    ),
    resultCount,
    gridRoot,
    emptyState,
  );
  return { element, cleanup() {} };
}

function simplePage({ eyebrow, title, lede, sections, extra }) {
  return h('div', { class: 'page page-static' },
    h('header', { class: 'page-head narrow-head' },
      h('p', { class: 'eyebrow', text: eyebrow }),
      h('h1', { text: title }),
      lede ? h('p', { class: 'page-lede', text: lede }) : null,
    ),
    h('div', { class: 'static-body' },
      ...sections.map((section) => h('section', { class: 'static-section' },
        section.title ? h('h2', { text: section.title }) : null,
        ...(section.paragraphs || []).map((para) => h('p', { text: para })),
        section.list?.length ? h('ul', { class: 'static-list' }, ...section.list.map((item) => h('li', { text: item }))) : null,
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
      element: simplePage({
        eyebrow: 'About Zivon',
        title: 'A tutor that starts with the page you are reading.',
        lede: 'Zivon is being built as a voice-first AI tutor for Indian learners, focused on academic Physics in Classes 9–12. This frontend concept is called Margin.',
        sections: [
          {
            title: 'What is published here',
            paragraphs: [
              `This build renders ${totals.topics} published Physics chapters across Classes ${totals.classes.join(', ')} — ${totals.counts.lesson_blocks} lesson blocks per language, with ${totals.counts.worked_examples} worked examples, ${totals.counts.checks} checks, ${totals.counts.diagrams} diagrams and ${totals.counts.simulations} simulations.`,
              'Every chapter is available in English, Hindi and Hinglish. English read-aloud clips are published for six chapters and play from static audio files; chapters without published narration say so plainly.',
            ],
          },
          {
            title: 'What is still being connected',
            paragraphs: [
              'Accounts, saved progress, adaptive practice, automated speaking feedback, tests, SWOT analysis, personalized sessions and voice tutoring need the Zivon backend. When that service is not attached to this static build, those surfaces say what is missing instead of showing invented data.',
              'No testimonials, star ratings, student counts, predicted marks or leaderboards are shown on this concept.',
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
      element: simplePage({
        eyebrow: 'The method',
        title: 'Retrieval first, explanation second.',
        lede: 'Margin is organised around a simple study loop: read a clear explanation, try to answer before seeing the answer, then use the explanation to repair what was missing.',
        sections: [
          {
            title: '1 · Read the whole idea',
            paragraphs: [
              'Chapters are split into sections that build in order. Sections always show their lesson blocks first, then a collapsible recap of that section. Worked examples put the problem before the steps.',
              'Vocabulary and source attribution live at the end of the chapter so the main reading column stays focused.',
            ],
          },
          {
            title: '2 · Commit before feedback',
            paragraphs: [
              'Multiple-choice and numeric checks ask for a committed answer. A correct answer unlocks the explanation immediately. After two unsuccessful attempts, the explanation can be revealed without pretending the answer was correct.',
              'Marks, timer pressure and public rankings are deliberately absent from the lesson checks. The local progress counter records correct checks in this browser and says that it is device-only.',
            ],
          },
          {
            title: '3 · Move the variables',
            paragraphs: [
              'Simulations redraw from the same relationships stated in the chapter. For example, the pendulum lab computes T = 2π√(l/g) and the projectile lab uses the constant-acceleration trajectory equations. Every lab can be used with sliders alone; the optional motion button is off by default and respects reduced-motion settings.',
            ],
          },
          {
            title: '4 · Practise and speak',
            paragraphs: [
              'The practice area loads reviewed chapter banks and reveals the explanation only after an answer is submitted. The speaking area records locally in your browser for rehearsal and lets you self-check against real key ideas; it does not give an automated score in this static build.',
            ],
          },
          {
            title: '5 · Bring a doubt',
            paragraphs: [
              'Voice and personalized text tutoring are part of the product, but they require an authenticated, consent-aware backend. This frontend keeps lesson reading, checks, simulations, practice and speaking rehearsal usable without them.',
            ],
          },
        ],
      }),
      cleanup() {},
    };
  }

  if (page === 'privacy') {
    let confirmOpen = false;
    const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const clearBtn = h('button', { type: 'button', class: 'btn btn-danger', text: 'Clear data stored in this browser' });
    const confirmBox = h('div', { class: 'confirm-box', hidden: true },
      h('p', { text: 'Remove the language choice, display settings, check answers, practice history and speaking self-checks saved by Margin in this browser? This cannot be undone.' }),
      h('div', { class: 'dialog-actions' },
        h('button', { type: 'button', class: 'btn btn-quiet', text: 'Cancel', onclick: () => { confirmBox.hidden = true; clearBtn.hidden = false; clearBtn.focus(); } }),
        h('button', { type: 'button', class: 'btn btn-danger', text: 'Remove local data', onclick: () => {
          clearLocalStore();
          confirmBox.hidden = true;
          status.textContent = 'Local Margin data was removed from this browser.';
        } }),
      ),
    );
    clearBtn.addEventListener('click', () => { confirmBox.hidden = false; clearBtn.hidden = true; });
    return {
      element: simplePage({
        eyebrow: 'Privacy, plainly',
        title: 'What this build keeps — and where.',
        lede: 'This page describes what the Margin frontend itself stores. It is a prototype summary, not a legal notice or a substitute for a deployment’s privacy policy.',
        sections: [
          {
            title: 'Stored in this browser only',
            list: [
              'Your chosen lesson language and display preferences (text size and motion preference).',
              'The last chapter you opened, so the study desk can offer to continue.',
              'Which lesson checks you answered correctly, and the option you chose.',
              'Practice results and speaking self-check counts, with chapter and language.',
              'No microphone recording is saved to browser storage. A speaking recording exists only as an in-memory audio blob in the current tab and is discarded when you leave the speaking screen.',
            ],
          },
          {
            title: 'What is not sent by this static build',
            paragraphs: [
              'This build does not attach analytics, advertising pixels, session replay or external fonts. Lesson content and read-aloud clips are served as static files from this site.',
              'Account screens only send data when a Zivon backend is attached to the deployment and you submit a form. Lesson reading, checks, simulations and the reviewed practice banks work without connecting an account.',
            ],
          },
          {
            title: 'When a backend is attached',
            paragraphs: [
              'A deployment that connects the Zivon backend must provide its own account, export, deletion and voice-consent notices. This frontend wires settings and privacy controls to those APIs where they exist, and shows an honest service-unavailable state where they do not.',
              'Voice tutoring is never started without an explicit consent record. The static preview does not open a microphone from the lesson pages.',
            ],
          },
          {
            title: 'Questions or corrections',
            paragraphs: [
              'If you believe content on this site infringes your rights, use the deployment’s configured compliance contact. If no contact is configured in this preview, the deployment operator must supply one before practice or exam-style content is published.',
            ],
          },
        ],
        extra: h('section', { class: 'static-section privacy-controls' },
          h('h2', { text: 'Your local data' }),
          h('p', { text: 'You can remove everything this frontend has saved in this browser. This does not affect an account on a connected backend.' }),
          h('div', { class: 'privacy-actions' }, clearBtn, confirmBox, status),
        ),
      }),
      cleanup() {},
    };
  }

  if (page === 'terms') {
    return {
      element: simplePage({
        eyebrow: 'Using this prototype',
        title: 'Terms in plain language.',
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
              'Use the voice tutor and account features with a parent or guardian when appropriate. Voice input requires explicit consent. Do not enter another person’s personal details into a report, practice answer or tutor prompt.',
              'If a connected backend stores an account, that deployment’s privacy notice governs the account data and its retention.',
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
    const healthStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite', text: apiEnabled()
      ? 'A backend is configured for this deployment. No health request has been made yet.'
      : 'No backend is attached to this static build.' });
    const checkBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: 'Check backend health', disabled: !apiEnabled() });
    checkBtn.addEventListener('click', async () => {
      checkBtn.disabled = true;
      healthStatus.textContent = 'Checking backend health…';
      try {
        const payload = await api.request('/v1/health');
        healthStatus.textContent = `Backend health: ${payload.status || 'ok'}${payload.db ? ` · database: ${payload.db}` : ''}.`;
      } catch (problem) {
        healthStatus.textContent = describeApiProblem(problem);
      } finally {
        checkBtn.disabled = !apiEnabled();
      }
    });
    return {
      element: simplePage({
        eyebrow: 'Build status',
        title: 'What is actually here.',
        lede: 'A factual snapshot of the published content and services connected to this build.',
        sections: [
          {
            title: 'Published content',
            list: [
              `${totals.topics} chapter lessons across Classes ${totals.classes.join(', ')}.`,
              `${totals.counts.lesson_blocks} lesson blocks per language across English, Hindi and Hinglish.`,
              `Catalogue integrity status: ${integrity.status || 'unknown'}; pipeline versions: ${Object.entries(integrity.versions || {}).map(([version, count]) => `v${version} (${count})`).join(', ') || 'not recorded'}.`,
              `${totals.narrationTopics} chapters have published English read-aloud; the affected chapter pages show only blocks that have a real audio file.`,
              'Every lesson page uses the same published JSON manifests and i18n bundles as the rest of the repository. No lesson text is hard-coded into this frontend.',
            ],
          },
          {
            title: 'Services',
            paragraphs: [
              'Static file delivery is always on for this build. Account, personalized tutoring, speaking evaluation, adaptive practice, tests, SWOT and admin data require the API service.',
            ],
          },
        ],
        extra: h('section', { class: 'static-section' },
          h('h2', { text: 'Backend connection' }),
          h('p', { text: apiEnabled() ? 'This deployment has configured a Zivon API base.' : 'The public pages work without an API. Account and tutor screens show a connection state instead of fake data.' }),
          h('div', { class: 'status-actions' }, checkBtn),
          healthStatus,
        ),
      }),
      cleanup() {},
    };
  }

  return notFoundScreen({ requested: `/${page}` });
}

export function notFoundScreen({ requested = '' } = {}) {
  return {
    element: h('div', { class: 'page page-not-found' },
      h('p', { class: 'eyebrow', text: '404 · Page not found' }),
      h('h1', { text: 'That page is not on this shelf.' }),
      h('p', { class: 'page-lede', text: requested ? `${requested} does not match a page in this build.` : 'The link may be old, or the page may not exist in this build.' }),
      h('div', { class: 'hero-actions' },
        h('a', { class: 'btn btn-primary', href: routeHref('') }, h('span', { text: 'Go to the home page' })),
        h('a', { class: 'btn btn-quiet', href: routeHref('catalogue') }, h('span', { text: 'Browse lessons' })),
      ),
    ),
    cleanup() {},
  };
}

export function homeLoaderElement() {
  return h('div', { class: 'page page-loading' },
    h('p', { class: 'eyebrow', text: 'Zivon · Physics' }),
    h('h1', { text: 'Opening the lesson shelf…' }),
    h('p', { text: 'Loading the published catalogue.' }),
  );
}
