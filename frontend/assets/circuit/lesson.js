/* Circuit — instrument-style lesson renderer. */

import {
  h, icon, t, langName, assetUrl, readStore, updateStore, api, apiEnabled, describeApiProblem,
} from './core.js';
import { createSimulation } from './sims.js';

const MICRO = {
  en: {
    class: 'CLASS', physics: 'PHYSICS', chapter: 'CH', blocks: 'BLOCKS', worked: 'WORKED', checks: 'CHECKS',
    diagrams: 'DIAGRAMS', simulations: 'BENCHES', reading: 'READING', workedExample: 'WORKED EXAMPLE',
    reveal: 'THOUGHT LAB', diagram: 'SCHEMATIC', simulation: 'BENCH', check: 'PROBE', chooseOne: 'choose one',
    number: 'number', toolbarEn: 'English read-aloud is published for this chapter.',
    toolbarAudio: 'Read-aloud audio is published for this chapter.',
  },
  hi: {
    class: 'कक्षा', physics: 'भौतिकी', chapter: 'अध्याय', blocks: 'ब्लॉक', worked: 'हल', checks: 'जाँच',
    diagrams: 'आरेख', simulations: 'बेंच', reading: 'पढ़ना', workedExample: 'हल किया उदाहरण',
    reveal: 'विचार-प्रयोग', diagram: 'आरेख', simulation: 'सिम्युलेशन', check: 'जाँच', chooseOne: 'एक चुनें',
    number: 'संख्या', toolbarEn: 'इस अध्याय की अंग्रेज़ी रीड-अलाउड उपलब्ध है।',
    toolbarAudio: 'इस अध्याय की रीड-अलाउड ऑडियो उपलब्ध है।',
  },
  'hi-Latn': {
    class: 'Class', physics: 'Physics', chapter: 'Chapter', blocks: 'blocks', worked: 'worked', checks: 'checks',
    diagrams: 'diagrams', simulations: 'benches', reading: 'Reading', workedExample: 'Worked example',
    reveal: 'Thought lab', diagram: 'Schematic', simulation: 'Bench', check: 'Probe', chooseOne: 'ek chunein',
    number: 'number', toolbarEn: 'Is chapter ki English read-aloud published hai.',
    toolbarAudio: 'Is chapter ki read-aloud audio published hai.',
  },
};

function micro(lang, key) {
  return MICRO[lang]?.[key] ?? MICRO.en[key] ?? key;
}

function sanitizeSvg(svgText, label = 'Schematic') {
  if (typeof svgText !== 'string' || !svgText.includes('<svg')) return null;
  let parsed;
  try { parsed = new DOMParser().parseFromString(svgText, 'image/svg+xml'); } catch (_error) { return null; }
  if (parsed.querySelector('parsererror')) return null;
  const svg = parsed.documentElement;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') return null;
  const forbidden = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed', 'audio', 'video', 'style', 'image', 'use']);
  for (const el of [svg, ...svg.querySelectorAll('*')]) {
    if (forbidden.has(el.tagName.toLowerCase())) { el.remove(); continue; }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) el.removeAttribute(attr.name);
      else if ((name === 'href' || name === 'xlink:href') && !attr.value.startsWith('#')) el.removeAttribute(attr.name);
      else if (name === 'style' && /url\s*\(|expression/i.test(attr.value)) el.removeAttribute(attr.name);
    }
  }
  if (!svg.getAttribute('viewBox')) {
    const width = parseFloat(svg.getAttribute('width'));
    const height = parseFloat(svg.getAttribute('height'));
    if (Number.isFinite(width) && Number.isFinite(height)) svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }
  svg.setAttribute('role', 'img');
  svg.setAttribute('focusable', 'false');
  if (!svg.getAttribute('aria-label')) svg.setAttribute('aria-label', label);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  /* Re-parse the sanitized markup through the HTML parser so the node is
     created in the real SVG namespace (XMLDocument.importNode can lose it). */
  const markup = new XMLSerializer().serializeToString(svg);
  const carrier = document.createElement('div');
  carrier.innerHTML = markup;
  const rendered = carrier.querySelector('svg');
  if (!rendered || rendered.namespaceURI !== 'http://www.w3.org/2000/svg') return null;
  rendered.setAttribute('role', 'img');
  rendered.setAttribute('focusable', 'false');
  rendered.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  if (!rendered.getAttribute('aria-label')) rendered.setAttribute('aria-label', label);
  return rendered;
}

async function fetchLessonJSON(relative, optional = false) {
  let response;
  try { response = await fetch(assetUrl(relative), { cache: 'no-cache' }); } catch (_error) {
    if (optional) return null;
    throw new Error(`Network error while loading ${relative}`);
  }
  if (!response.ok) {
    if (optional && response.status === 404) return null;
    throw new Error(`Could not load ${relative} (${response.status})`);
  }
  return response.json();
}

export async function loadLesson(catalogue, courseId, topicSlug, requestedLang) {
  const topic = catalogue.topics.find((entry) => {
    const parts = String(entry.href || '').split('/');
    return entry.course_id === courseId && parts[2] === topicSlug;
  });
  if (!topic) throw new Error('That lesson is not in the published catalogue.');
  const available = topic.languages?.available || ['en'];
  const lang = available.includes(requestedLang) ? requestedLang : 'en';
  const dir = `courses/${courseId}/${topicSlug}`;
  const [manifest, i18n, localizedManifest, narration] = await Promise.all([
    fetchLessonJSON(`${dir}/manifest.json`),
    fetchLessonJSON(`${dir}/i18n/${lang}.json`),
    lang === 'en' ? Promise.resolve(null) : fetchLessonJSON(`${dir}/${lang}/manifest.json`, true),
    lang === 'en' && topic.narration?.manifest ? fetchLessonJSON(`${dir}/narration-manifest.json`, true) : Promise.resolve(null),
  ]);
  return { topic, courseId, topicSlug, manifest, i18n, localizedManifest, narration, lang, requestedLang, fallback: lang !== requestedLang };
}

export function buildCheckKey(lessonKey, lang, blockId) {
  return `${lessonKey}/${lang}/${blockId}`;
}

export function lessonKeyOf(courseId, topicSlug) {
  return `${courseId}/${topicSlug}`;
}

function normalizeNumeric(value) {
  const cleaned = String(value ?? '').trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function renderLessonView(data, { catalogue, onLanguageChange } = {}) {
  const { topic, courseId, topicSlug, manifest, i18n, localizedManifest, narration, lang } = data;
  const lessonKey = lessonKeyOf(courseId, topicSlug);
  const cleanups = [];
  const blockById = new Map((i18n.blocks || []).map((block) => [block.id, block]));
  const sectionCopy = new Map((i18n.lesson?.sections || []).map((section) => [section.id, section]));
  const strings = i18n.strings || {};
  const uiStrings = i18n.ui_strings || {};
  const ui = (key, legacy, fallback) => uiStrings[key] ?? strings[legacy] ?? fallback ?? '';
  const lessonTitle = i18n.lesson?.title || topic.titles_by_locale?.[lang] || topic.title;
  const objectives = Array.isArray(i18n.lesson?.objectives) ? i18n.lesson.objectives : [];
  const stats = manifest.counts || topic.counts || {};
  const reduceMotion = () => readStore().ui.reduceMotion === 'reduce' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const checkKey = (blockId) => buildCheckKey(lessonKey, lang, blockId);

  const allChecks = [];
  for (const section of manifest.sections || []) {
    for (const blockId of section.block_ids || []) {
      if (manifest.blocks?.[blockId]?.type === 'check' || blockById.get(blockId)?.type === 'check') {
        allChecks.push({ blockId, sectionId: section.id });
      }
    }
  }

  /* narration for the active locale only */
  const narrationMap = new Map();
  const narrationBlocks = lang === 'en'
    ? (manifest.narration?.blocks || (() => {
      const fromFile = {};
      for (const item of narration?.blocks || []) fromFile[item.block_id] = item;
      return fromFile;
    })())
    : (localizedManifest?.narration?.blocks || {});
  for (const [blockId, item] of Object.entries(narrationBlocks)) {
    if (item && item.available && item.path) narrationMap.set(blockId, item.path);
  }
  const hasNarrationForLang = narrationMap.size > 0;

  /* monitor bar */
  const audioStatus = h('span', { class: 'monitor-status', role: 'status', 'aria-live': 'polite' });
  const nativeAudio = h('audio', { class: 'monitor-audio', controls: true, preload: 'none' });
  const monitorBar = h('div', { class: 'monitor-bar', hidden: true },
    h('span', { class: 'monitor-label' }, h('span', { class: 'icon-wrap', html: icon('volume', 17) }), h('span', { text: t(lang, 'readAloud') })),
    nativeAudio,
    audioStatus,
  );
  let activeListenButton = null;
  let activeAudioBlock = null;
  nativeAudio.addEventListener('ended', () => {
    if (activeListenButton) activeListenButton.setAttribute('aria-pressed', 'false');
    activeListenButton = null; activeAudioBlock = null; audioStatus.textContent = '';
  });
  nativeAudio.addEventListener('error', () => {
    audioStatus.textContent = 'Audio could not be loaded for this section.';
    if (activeListenButton) activeListenButton.setAttribute('aria-pressed', 'false');
  });
  cleanups.push(() => {
    try { nativeAudio.pause(); } catch (_error) { /* noop */ }
    nativeAudio.removeAttribute('src');
  });
  const stopAudio = () => {
    try { nativeAudio.pause(); } catch (_error) { /* noop */ }
    if (activeListenButton) activeListenButton.setAttribute('aria-pressed', 'false');
    activeListenButton = null; activeAudioBlock = null; audioStatus.textContent = '';
  };
  const playBlockAudio = async (blockId, button, path) => {
    if (activeAudioBlock === blockId && !nativeAudio.paused) {
      nativeAudio.pause();
      button.setAttribute('aria-pressed', 'false');
      activeListenButton = null;
      return;
    }
    if (!nativeAudio.src || activeAudioBlock !== blockId) {
      if (activeListenButton) activeListenButton.setAttribute('aria-pressed', 'false');
      nativeAudio.src = assetUrl(path);
      activeAudioBlock = blockId;
    }
    monitorBar.hidden = false;
    activeListenButton = button;
    button.setAttribute('aria-pressed', 'true');
    audioStatus.textContent = '';
    try { await nativeAudio.play(); } catch (_error) {
      audioStatus.textContent = 'Tap the audio play control to start this clip.';
    }
  };
  const listenButton = (blockId) => {
    const path = narrationMap.get(blockId);
    if (!path) return null;
    const button = h('button', { type: 'button', class: 'listen-btn', 'aria-pressed': 'false', 'aria-label': `${t(lang, 'listen')} — ${t(lang, 'readAloud')}` },
      h('span', { class: 'icon-wrap', html: icon('speaker', 15) }), h('span', { text: t(lang, 'listen') }));
    button.addEventListener('click', () => playBlockAudio(blockId, button, path));
    return button;
  };

  /* local progress */
  const progressNodes = [];
  const updateProgressUI = () => {
    const checks = readStore().checks || {};
    const totalChecks = allChecks.length;
    const correctChecks = allChecks.filter(({ blockId }) => checks[checkKey(blockId)]?.correct).length;
    for (const node of progressNodes) {
      const kind = node.dataset.progressKind;
      if (kind === 'total') node.textContent = `${correctChecks}/${totalChecks}`;
      else if (kind === 'bar') node.textContent = `${Math.round(totalChecks ? (correctChecks / totalChecks) * 100 : 0)}%`;
    }
    for (const section of manifest.sections || []) {
      const secChecks = allChecks.filter((item) => item.sectionId === section.id);
      const secCorrect = secChecks.filter(({ blockId }) => checks[checkKey(blockId)]?.correct).length;
      document.querySelectorAll(`[data-section-progress="${CSS.escape(section.id)}"]`).forEach((node) => {
        node.textContent = secChecks.length ? `${secCorrect}/${secChecks.length}` : '';
        node.classList.toggle('is-section-done', secChecks.length > 0 && secCorrect === secChecks.length);
      });
    }
  };

  /* report dialog */
  function openReportDialog(preferredBlockId = '', triggerEl = null) {
    const previouslyFocused = triggerEl || document.activeElement;
    const dialog = h('dialog', { class: 'report-dialog', 'aria-labelledby': 'report-title' });
    const category = h('select', { id: 'report-category', name: 'category' },
      h('option', { value: 'wrong_physics', text: 'Incorrect physics or maths' }),
      h('option', { value: 'bad_translation', text: 'Translation problem' }),
      h('option', { value: 'broken_sim', text: 'Simulation or diagram problem' }),
      h('option', { value: 'other', text: 'Something else' }),
    );
    const blockSelect = h('select', { id: 'report-block', name: 'block' },
      h('option', { value: '', text: 'Whole chapter' }),
      ...(i18n.blocks || []).filter((block) => block.id !== 'b-00-meta').map((block) =>
        h('option', { value: block.id, selected: block.id === preferredBlockId, text: `${block.id} · ${block.type}` })),
    );
    const textArea = h('textarea', { id: 'report-text', name: 'text', maxlength: 500, rows: 4, placeholder: 'What did you notice? Please do not include names, phone numbers or email addresses.' });
    const counter = h('span', { class: 'report-count', text: '0/500' });
    textArea.addEventListener('input', () => { counter.textContent = `${textArea.value.length}/500`; });
    const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const submit = h('button', { type: 'submit', class: 'btn btn-primary', text: 'Send report' });
    const cancel = h('button', { type: 'button', class: 'btn btn-quiet', text: 'Cancel' });
    const online = apiEnabled();
    if (!online) {
      status.textContent = 'Reporting needs the Zivon service connection. This preview cannot send reports.';
      submit.disabled = true; textArea.disabled = true; category.disabled = true; blockSelect.disabled = true;
    }
    cancel.addEventListener('click', () => dialog.close());
    const form = h('form', { method: 'dialog', class: 'report-form' },
      h('div', { class: 'dialog-head' },
        h('h2', { id: 'report-title', text: 'REPORT // ISSUE' }),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', html: icon('close', 20), onclick: () => dialog.close() }),
      ),
      h('p', { class: 'dialog-note', text: 'Reports help review the lesson. They are tied to the chapter and block, not to a student name.' }),
      h('div', { class: 'field' }, h('label', { for: 'report-category', text: 'Issue type' }), category),
      h('div', { class: 'field' }, h('label', { for: 'report-block', text: 'Part of the chapter' }), blockSelect),
      h('div', { class: 'field' }, h('label', { for: 'report-text', text: 'What happened? (optional)' }), textArea, counter),
      status,
      h('div', { class: 'dialog-actions' }, cancel, submit),
    );
    const nonce = (crypto.randomUUID?.() || String(Date.now())) + '';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!online) return;
      submit.disabled = true;
      status.textContent = 'Sending report…';
      try {
        const payload = await api.request('/v1/reports', {
          method: 'POST',
          body: {
            course_id: manifest.chapter_id || lessonKey, class: manifest.class,
            block_id: blockSelect.value || undefined, category: category.value,
            text: textArea.value.trim() || undefined, report_nonce: nonce,
          },
        });
        status.textContent = `Report received. Reference: ${payload.report_id}`;
        submit.textContent = 'Sent'; textArea.readOnly = true; category.disabled = true; blockSelect.disabled = true;
        cancel.textContent = 'Close';
      } catch (problem) {
        status.textContent = describeApiProblem(problem);
        submit.disabled = false;
      }
    });
    dialog.append(form);
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus({ preventScroll: true });
    });
    document.body.append(dialog);
    dialog.showModal();
  }

  /* block renderers */
  const blockHeader = (block, label, extra = null) => {
    const audioBtn = listenButton(block.id);
    const citations = Array.isArray(block.citations) ? block.citations.length : 0;
    return h('header', { class: 'block-head' },
      h('div', { class: 'block-kicker' },
        h('span', { class: 'block-type', text: label }),
        h('code', { class: 'block-id', text: block.id }),
      ),
      h('div', { class: 'block-tools' },
        citations ? h('span', { class: 'cite-count', title: `Linked to ${citations} source claim${citations === 1 ? '' : 's'} in the reviewed source pack`, text: `${citations} SRC` }) : null,
        audioBtn,
        extra,
      ),
    );
  };

  const renderText = (block) => h('article', {
    class: 'lesson-block block-text c-block', id: `block-${block.id}`,
    dataset: { blockId: block.id, blockType: 'text', sectionId: block.section_id || '' },
  },
  blockHeader(block, micro(lang, 'reading')),
  h('div', { class: 'prose' }, ...(Array.isArray(block.spec?.paragraphs) ? block.spec.paragraphs : []).map((para) => h('p', { text: para }))),
  );

  const renderWorked = (block) => {
    const spec = block.spec || {};
    const steps = Array.isArray(spec.steps) ? spec.steps : [];
    return h('article', {
      class: 'lesson-block block-worked c-block', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'worked_example', sectionId: block.section_id || '' },
    },
    blockHeader(block, ui('lesson.example.heading', 'ui.example_heading', micro(lang, 'workedExample'))),
    h('h3', { class: 'block-title', text: spec.problem || 'Worked example' }),
    h('details', { class: 'worked-details' },
      h('summary', {}, h('span', { text: t(lang, 'showSteps') }), h('span', { class: 'summary-mark', 'aria-hidden': 'true', html: icon('chevronDown', 18) })),
      h('ol', { class: 'worked-steps' }, ...steps.map((step, index) => h('li', {},
        h('span', { class: 'step-number', text: String(index + 1).padStart(2, '0') }),
        h('div', {}, h('h4', { text: step.title || '' }), h('p', { text: step.detail || '' })),
      ))),
      h('div', { class: 'worked-answer' },
        h('span', { class: 'answer-label', text: ui('lesson.answer.label', 'ui.answer_label', 'ANSWER') }),
        h('p', { text: spec.answer || '' }),
      ),
    ));
  };

  const renderReveal = (block) => {
    const spec = block.spec || {};
    const steps = Array.isArray(spec.steps) ? spec.steps : [];
    return h('article', {
      class: 'lesson-block block-reveal c-block', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'reveal', sectionId: block.section_id || '' },
    },
    blockHeader(block, micro(lang, 'reveal')),
    h('details', { class: 'reveal-details' },
      h('summary', {},
        h('span', {}, h('span', { class: 'block-title', text: spec.title || 'Thought experiment' }), h('span', { class: 'summary-sub', text: t(lang, 'reveal') })),
        h('span', { class: 'summary-mark', 'aria-hidden': 'true', html: icon('chevronDown', 18) }),
      ),
      h('ol', { class: 'thought-steps' }, ...steps.map((step, index) => h('li', {},
        h('span', { class: 'step-number', text: String(index + 1).padStart(2, '0') }),
        h('div', {}, h('h4', { text: step.title || '' }), h('p', { text: step.detail || '' })),
      ))),
    ));
  };

  const renderDiagram = (block) => {
    const spec = block.spec || {};
    const label = spec.caption || `Schematic for ${lessonTitle}`;
    const svg = sanitizeSvg(spec.svg, label);
    const plate = h('figure', { class: 'diagram-plate' },
      svg || h('div', { class: 'diagram-missing', role: 'img', 'aria-label': 'Diagram could not be displayed', text: 'This schematic could not be displayed. The caption still describes it.' }),
      spec.caption ? h('figcaption', { text: spec.caption }) : null,
    );
    return h('article', {
      class: 'lesson-block block-diagram c-block', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'diagram', sectionId: block.section_id || '' },
    }, blockHeader(block, micro(lang, 'diagram')), plate);
  };

  const simCleanups = [];
  const renderSimulation = (block) => {
    const spec = block.spec || {};
    const sim = createSimulation(spec, { courseId, topicSlug, blockId: block.id, lang });
    simCleanups.push(sim.destroy);
    return h('article', {
      class: 'lesson-block block-simulation c-block', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'simulation', sectionId: block.section_id || '' },
    },
    blockHeader(block, micro(lang, 'simulation')),
    h('div', { class: 'sim-head' },
      h('h3', { class: 'block-title', text: spec.title || 'Interactive simulation' }),
      h('p', { class: 'sim-subtitle', text: t(lang, 'explore') }),
    ),
    h('div', { class: 'sim-widget c-bench' }, sim.element));
  };

  const renderCheck = (block) => {
    const spec = block.spec || {};
    const format = spec.format === 'numeric' ? 'numeric' : 'mcq';
    const key = checkKey(block.id);
    const existing = readStore().checks?.[key];
    let attempts = 0;
    let solved = Boolean(existing?.correct);
    const feedback = h('div', { class: 'check-feedback', role: 'status', 'aria-live': 'polite' });
    const explanationWrap = h('div', { class: 'check-explanation', hidden: true });
    if (spec.explanation || spec.expected_understanding) {
      explanationWrap.append(
        h('h4', { text: t(lang, 'explain') }),
        spec.explanation ? h('p', { text: spec.explanation }) : null,
        spec.expected_understanding ? h('p', { class: 'expected-understanding', text: spec.expected_understanding }) : null,
      );
    }
    const showExplanationBtn = h('button', { type: 'button', class: 'btn btn-quiet btn-small', hidden: true, text: t(lang, 'showExplanation') });
    let article;
    let submitBtn;
    const inputNodes = [];

    const markSolved = (selected, attemptsUsed) => {
      solved = true;
      updateStore((store) => { store.checks[key] = { correct: true, selected, attempts: attemptsUsed, at: new Date().toISOString() }; });
      article.classList.add('is-correct');
      article.classList.remove('is-wrong');
      feedback.className = 'check-feedback is-correct';
      feedback.textContent = ui('lesson.check.correct', 'ui.check_correct', '✓ Correct.');
      explanationWrap.hidden = false;
      showExplanationBtn.hidden = true;
      submitBtn.hidden = true;
      updateProgressUI();
    };

    if (format === 'mcq') {
      const options = Array.isArray(spec.options) ? spec.options : [];
      const group = `probe-${CSS.escape(block.id)}-${Math.random().toString(36).slice(2)}`;
      const fieldset = h('fieldset', { class: 'check-options' },
        h('legend', { class: 'sr-only', text: spec.question || 'Choose an answer' }),
        ...options.map((option, index) => {
          const id = `${group}-${index}`;
          const input = h('input', { type: 'radio', name: group, id, value: String(index), checked: solved && Number(existing?.selected) === index, disabled: solved });
          inputNodes.push(input);
          return h('label', { class: 'option-row', for: id },
            input,
            h('span', { class: 'option-radio', 'aria-hidden': 'true' }),
            h('span', { class: 'option-letter', text: String.fromCharCode(65 + index) }),
            h('span', { class: 'option-text', text: option }),
          );
        }),
      );
      const submit = () => {
        const picked = inputNodes.find((node) => node.checked);
        if (!picked) {
          feedback.className = 'check-feedback is-hint';
          feedback.textContent = ui('lesson.check.pick_first', 'ui.check_pick_first', t(lang, 'chooseOption'));
          return;
        }
        attempts += 1;
        const selected = Number(picked.value);
        if (selected === Number(spec.answer_index)) markSolved(selected, attempts);
        else {
          article.classList.add('is-wrong');
          feedback.className = 'check-feedback is-wrong';
          feedback.textContent = ui('lesson.check.wrong', 'ui.check_wrong', '✗ Not yet — try again.');
          if (attempts >= 2) showExplanationBtn.hidden = false;
        }
      };
      submitBtn = h('button', { type: 'button', class: 'btn btn-primary', text: ui('lesson.check.submit', 'ui.check_submit', t(lang, 'check')) });
      submitBtn.addEventListener('click', submit);
      fieldset.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !solved) { event.preventDefault(); submit(); } });
      article = h('article', {
        class: 'lesson-block block-check c-block', id: `block-${block.id}`,
        dataset: { blockId: block.id, blockType: 'check', sectionId: block.section_id || '' },
      },
      blockHeader(block, `${micro(lang, 'check')} // ${micro(lang, 'chooseOne')}`),
      h('h3', { class: 'block-title', text: spec.question || '' }),
      fieldset);
    } else {
      const inputId = `probe-${CSS.escape(block.id)}-answer`;
      const answerInput = h('input', {
        type: 'text', id: inputId, class: 'numeric-input', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
        'aria-describedby': `${inputId}-hint`, value: solved && existing?.selected != null ? String(existing.selected) : '', disabled: solved,
      });
      inputNodes.push(answerInput);
      const field = h('div', { class: 'field numeric-field' },
        h('label', { for: inputId, text: ui('lesson.check.your_answer', 'ui.check_your_answer', t(lang, 'yourAnswer')) }),
        answerInput,
        h('p', { class: 'field-hint', id: `${inputId}-hint`, text: t(lang, 'enterNumber') }),
      );
      const submit = () => {
        const parsed = normalizeNumeric(answerInput.value);
        if (parsed == null) {
          feedback.className = 'check-feedback is-hint';
          feedback.textContent = t(lang, 'enterNumber');
          return;
        }
        const expected = normalizeNumeric(spec.answer);
        attempts += 1;
        if (expected != null && Math.abs(parsed - expected) <= 0.001) markSolved(String(parsed), attempts);
        else {
          article.classList.add('is-wrong');
          feedback.className = 'check-feedback is-wrong';
          feedback.textContent = ui('lesson.check.wrong', 'ui.check_wrong', '✗ Not yet — try again.');
          if (attempts >= 2) showExplanationBtn.hidden = false;
        }
      };
      answerInput.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !solved) { event.preventDefault(); submit(); } });
      submitBtn = h('button', { type: 'button', class: 'btn btn-primary', text: ui('lesson.check.submit', 'ui.check_submit', t(lang, 'check')) });
      submitBtn.addEventListener('click', submit);
      article = h('article', {
        class: 'lesson-block block-check c-block', id: `block-${block.id}`,
        dataset: { blockId: block.id, blockType: 'check', sectionId: block.section_id || '' },
      },
      blockHeader(block, `${micro(lang, 'check')} // ${micro(lang, 'number')}`),
      h('h3', { class: 'block-title', text: spec.question || '' }),
      field);
    }

    showExplanationBtn.addEventListener('click', () => {
      const show = explanationWrap.hidden;
      explanationWrap.hidden = !show;
      showExplanationBtn.textContent = show ? t(lang, 'hideExplanation') : t(lang, 'showExplanation');
    });
    if (solved) {
      article.classList.add('is-correct');
      feedback.className = 'check-feedback is-correct';
      feedback.textContent = ui('lesson.check.correct', 'ui.check_correct', '✓ Correct.');
      explanationWrap.hidden = false;
      submitBtn.hidden = true;
    }
    article.append(h('div', { class: 'check-actions' }, submitBtn, showExplanationBtn), feedback, explanationWrap);
    return article;
  };

  const renderBlock = (block) => {
    switch (block.type) {
      case 'text': return renderText(block);
      case 'worked_example': return renderWorked(block);
      case 'reveal': return renderReveal(block);
      case 'diagram': return renderDiagram(block);
      case 'simulation': return renderSimulation(block);
      case 'check': return renderCheck(block);
      default: return h('article', { class: 'lesson-block block-unknown', dataset: { blockId: block.id, blockType: block.type || 'unknown' } },
        h('p', { class: 'notice', text: `This block type (${block.type}) is not supported by this frontend yet.` }));
    }
  };

  /* header / telemetry */
  const availableLocales = topic.languages?.available || manifest.locales_available || ['en'];
  const langButtons = availableLocales.map((locale) => {
    const isCurrent = locale === lang;
    return h('button', {
      type: 'button', class: `lang-chip${isCurrent ? ' is-active' : ''}`, 'aria-pressed': String(isCurrent), dataset: { locale },
      onclick: () => { if (!isCurrent) onLanguageChange?.(locale); },
    }, langName(locale));
  });
  const classNumber = manifest.class || topic.class;
  const classLabel = classNumber ? `${micro(lang, 'class')} ${classNumber}` : micro(lang, 'physics');
  const chapterLabel = manifest.chapter?.number ? `${micro(lang, 'chapter')} ${String(manifest.chapter.number).padStart(2, '0')}` : '';
  const fallbackNotice = data.fallback
    ? h('p', { class: 'notice', role: 'status', text: ui('lesson.untranslated.page_notice', 'ui.untranslated.page_notice', 'This lesson is shown in English because the requested language is not published for it.') })
    : null;
  const heroCounts = [
    [stats.lesson_blocks, micro(lang, 'blocks')],
    [stats.worked_examples, micro(lang, 'worked')],
    [stats.checks, micro(lang, 'checks')],
    [stats.diagrams, micro(lang, 'diagrams')],
    [stats.simulations, micro(lang, 'simulations')],
  ].filter(([value]) => Number.isFinite(Number(value)));

  const heroProgress = h('strong', { dataset: { progressKind: 'total' }, text: '0/0' });
  progressNodes.push(heroProgress);

  const hero = h('header', { class: 'lesson-signal' },
    h('div', { class: 'signal-copy' },
      h('a', { class: 'back-link', href: '#/catalogue' }, h('span', { html: icon('arrowLeft', 16) }), h('span', { text: t(lang, 'backToLessons') })),
      h('p', { class: 'sys-label' }, `${classLabel} // ${micro(lang, 'physics')}${chapterLabel ? ` // ${chapterLabel}` : ''}`),
      h('h1', { id: 'lesson-title', text: lessonTitle }),
      h('div', { class: 'lesson-badges' },
        h('span', { class: 'badge badge-ink', text: manifest.chapter?.book || 'PHYSICS' }),
        h('span', { class: 'badge badge-teal', text: ui('lesson.trans.badge', 'ui.trans_badge', lang === 'en' ? 'Original English' : 'Translated') }),
        hasNarrationForLang ? h('span', { class: 'badge badge-gold', text: t(lang, 'readAloud') }) : null,
      ),
      fallbackNotice,
      h('div', { class: 'lang-switch', role: 'group', 'aria-label': ui('lesson.lang.label', 'ui.lang_label', 'Language') },
        h('span', { class: 'lang-label', text: ui('lesson.lang.label', 'ui.lang_label', 'Language') }),
        ...langButtons,
      ),
    ),
    h('aside', { class: 'signal-meters', 'aria-label': 'Chapter telemetry' },
      h('div', { class: 'meter-row' },
        ...heroCounts.map(([value, label]) => h('div', { class: 'meter' }, h('strong', { text: String(value ?? '—') }), h('span', { text: label }))),
      ),
      h('div', { class: 'meter-progress' },
        h('span', { class: 'sys-label' }, `${micro(lang, 'checks').toUpperCase()} // LOCAL`),
        heroProgress,
        h('span', { class: 'small-note', text: t(lang, 'offDeviceNote') }),
      ),
    ),
  );

  /* sections */
  const sectionList = [];
  const tocList = [];
  const missingBlocks = [];
  for (const section of Array.isArray(manifest.sections) ? manifest.sections : []) {
    const copy = sectionCopy.get(section.id) || {};
    const headingId = `section-${section.id}`;
    const blockEls = [];
    for (const blockId of section.block_ids || []) {
      const block = blockById.get(blockId);
      if (!block) {
        missingBlocks.push(blockId);
        blockEls.push(h('article', { class: 'lesson-block block-unknown', dataset: { blockId, blockType: 'missing' } },
          h('p', { class: 'notice', text: `Content for block ${blockId} was not found in this language bundle.` })));
        continue;
      }
      blockEls.push(renderBlock(block));
    }
    const sectionProgress = h('span', { class: 'section-progress', dataset: { sectionProgress: section.id }, 'aria-hidden': 'true' });
    const sectionNumber = section.id.replace('sec-', '');
    const sec = h('section', { class: 'lesson-section signal-section', dataset: { sectionId: section.id }, 'aria-labelledby': headingId },
      h('div', { class: 'section-head' },
        h('div', {},
          h('p', { class: 'section-index', text: `CHANNEL ${sectionNumber}` }),
          h('h2', { id: headingId, tabindex: '-1', text: copy.title || section.title || section.id }),
        ),
        sectionProgress,
      ),
      h('div', { class: 'section-blocks' }, ...blockEls),
      Array.isArray(copy.paragraphs) && copy.paragraphs.length ? h('details', { class: 'section-recap' },
        h('summary', {}, h('span', { text: `${t(lang, 'recap')} // ${sectionNumber}` }), h('span', { class: 'summary-mark', 'aria-hidden': 'true', html: icon('chevronDown', 18) })),
        h('div', { class: 'prose' }, ...copy.paragraphs.map((para) => h('p', { text: para }))),
      ) : null,
    );
    sectionList.push(sec);
    tocList.push(h('li', {},
      h('button', { type: 'button', class: 'channel-link toc-link', dataset: { target: headingId, sectionId: section.id } },
        h('span', { class: 'channel-no', text: sectionNumber }),
        h('span', { class: 'channel-title', text: copy.title || section.title || section.id }),
        sectionProgress.cloneNode(true),
      ),
    ));
  }
  if (missingBlocks.length) console.warn('Missing blocks in language bundle:', missingBlocks);

  const objectivesSection = objectives.length ? h('section', { class: 'objectives c-panel', 'aria-labelledby': 'objectives-title' },
    h('p', { class: 'sys-label', text: 'OBJECTIVES // READ ME FIRST' }),
    h('h2', { id: 'objectives-title', text: ui('lesson.objectives.heading', 'ui.objectives_heading', 'After this lesson you can:') }),
    h('ul', { class: 'objectives-list' }, ...objectives.map((item) => h('li', {}, h('span', { class: 'objective-mark', 'aria-hidden': 'true', html: icon('check', 15) }), h('span', { text: item })))),
  ) : null;

  const glossaryEntries = [];
  for (const [key, value] of Object.entries(strings)) {
    const match = key.match(/^b-00-meta\.glossary\.(\d+)\.(term|definition)$/);
    if (match) {
      const idx = Number(match[1]);
      if (!glossaryEntries[idx]) glossaryEntries[idx] = { term: '', definition: '' };
      glossaryEntries[idx][match[2]] = value;
    }
  }
  const glossary = glossaryEntries.length ? h('details', { class: 'module-details glossary' },
    h('summary', {}, h('span', { class: 'sys-label', text: `${ui('lesson.glossary.heading', 'ui.glossary_heading', 'Glossary')} // TERMS` }), h('span', { class: 'summary-mark', 'aria-hidden': 'true', html: icon('chevronDown', 18) })),
    h('dl', { class: 'glossary-list' }, ...glossaryEntries.map((entry) => h('div', { class: 'glossary-item' }, h('dt', { text: entry.term }), h('dd', { text: entry.definition })))),
  ) : null;

  const sources = Array.isArray(manifest.sources) ? manifest.sources : [];
  const reportButton = h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => openReportDialog('', reportButton) },
    h('span', { class: 'icon-wrap', html: icon('info', 16) }), h('span', { text: ui('lesson.report.translation_issue', 'ui.report_issue', t(lang, 'report')) }));
  const sourcesSection = h('section', { class: 'sources c-panel', 'aria-labelledby': 'sources-title' },
    h('div', { class: 'sources-head' },
      h('div', {}, h('p', { class: 'sys-label', text: 'PROVENANCE' }), h('h2', { id: 'sources-title', text: t(lang, 'sources') })),
      reportButton,
    ),
    h('ul', { class: 'source-list' }, ...sources.map((source) => h('li', {},
      h('strong', { text: source.title || source.id || 'Source' }),
      source.license ? h('span', { class: 'source-license', text: ` · ${source.license}` }) : null,
      source.id ? h('span', { class: 'source-id', text: ` (${source.id})` }) : null,
    ))),
    h('p', { class: 'sources-footer-note', text: ui('lesson.sources.footer', 'ui.sources_footer', 'Generated by the Zivon content factory. Sources are listed in the course index.') }),
  );

  const topics = catalogue?.topics || [];
  const myIndex = topics.findIndex((entry) => entry.course_id === courseId && String(entry.href || '').split('/')[2] === topicSlug);
  const prev = myIndex > 0 ? topics[myIndex - 1] : null;
  const next = myIndex >= 0 && myIndex < topics.length - 1 ? topics[myIndex + 1] : null;
  const pager = h('nav', { class: 'lesson-pager', 'aria-label': 'Lesson navigation' },
    prev ? h('a', { class: 'pager-link pager-prev', href: `#/lesson/${prev.course_id}/${String(prev.href || '').split('/')[2]}?lang=${encodeURIComponent(lang)}` },
      h('span', { class: 'pager-kicker' }, h('span', { html: icon('arrowLeft', 16) }), h('span', { text: t(lang, 'previous') })),
      h('span', { class: 'pager-title', text: prev.titles_by_locale?.[lang] || prev.title }),
    ) : h('span', { class: 'pager-spacer' }),
    next ? h('a', { class: 'pager-link pager-next', href: `#/lesson/${next.course_id}/${String(next.href || '').split('/')[2]}?lang=${encodeURIComponent(lang)}` },
      h('span', { class: 'pager-kicker' }, h('span', { text: t(lang, 'next') }), h('span', { html: icon('arrowRight', 16) })),
      h('span', { class: 'pager-title', text: next.titles_by_locale?.[lang] || next.title }),
    ) : h('span', { class: 'pager-spacer' }),
  );

  const channelRail = h('aside', { class: 'channel-rail', 'aria-label': t(lang, 'contents') },
    h('div', { class: 'channel-head' }, h('span', { class: 'sys-label', text: 'CHANNELS' }), h('span', { class: 'channel-count', dataset: { progressKind: 'bar' } })),
    h('ol', { class: 'channel-list' }, ...tocList),
    h('div', { class: 'rail-note c-panel' },
      h('p', { class: 'sys-label', text: t(lang, 'lessonProgress') }),
      h('p', { class: 'small-note', text: t(lang, 'offDeviceNote') }),
      h('a', { class: 'text-link', href: '#/progress' }, h('span', { text: t(lang, 'studyTools') }), h('span', { html: icon('arrowRight', 14) })),
    ),
  );

  const content = h('div', { class: 'page lesson-page c-lesson', lang, dataset: { lessonKey, lang } },
    hero,
    monitorBar,
    h('div', { class: 'lesson-progress-line reading-progress', 'aria-hidden': 'true' }),
    h('div', { class: 'lesson-toolbar' },
      h('p', { class: 'toolbar-note' }, hasNarrationForLang
        ? (lang === 'en' ? micro(lang, 'toolbarEn') : micro(lang, 'toolbarAudio'))
        : t(lang, 'noAudio')),
    ),
    h('div', { class: 'lesson-layout' },
      channelRail,
      h('article', { class: 'lesson-deck', 'aria-labelledby': 'lesson-title' },
        objectivesSection,
        ...sectionList,
        glossary,
        sourcesSection,
        pager,
      ),
    ),
  );

  // The channel rail doubles as a horizontal strip on narrow screens; attach jump handlers.
  const jump = (sectionId, sourceButton) => {
    const target = document.getElementById(`section-${sectionId}`);
    if (!target) return;
    target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => target.focus({ preventScroll: true }), reduceMotion() ? 0 : 320);
    content.querySelectorAll('.channel-link').forEach((node) => node.classList.toggle('is-active', node.dataset.sectionId === sectionId));
    if (sourceButton) sourceButton.blur();
  };
  content.querySelectorAll('.channel-link').forEach((button) => button.addEventListener('click', () => jump(button.dataset.sectionId, button)));

  /* reading position */
  let raf = 0;
  const progressLine = content.querySelector('.reading-progress');
  const updateScroll = () => {
    raf = 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progressLine.style.setProperty('--read', String(ratio));
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(updateScroll); };
  window.addEventListener('scroll', onScroll, { passive: true });
  cleanups.push(() => {
    window.removeEventListener('scroll', onScroll);
    cancelAnimationFrame(raf);
    for (const fn of simCleanups) { try { fn(); } catch (_error) { /* noop */ } }
  });

  updateProgressUI();
  updateScroll();

  updateStore((store) => {
    store.lang = lang;
    store.lastLesson = { courseId, topicSlug, lang, title: lessonTitle, at: new Date().toISOString() };
    const seen = store.lessonsSeen?.[lessonKey] || { opened: 0 };
    seen.opened = (seen.opened || 0) + 1;
    seen.lastLang = lang; seen.title = lessonTitle; seen.at = new Date().toISOString();
    store.lessonsSeen = { ...(store.lessonsSeen || {}), [lessonKey]: seen };
  });

  return {
    element: content,
    lessonKey,
    cleanup() {
      stopAudio();
      for (const fn of cleanups) { try { fn(); } catch (_error) { /* noop */ } }
    },
  };
}
