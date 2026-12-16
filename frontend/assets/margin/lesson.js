/* Margin — lesson renderer: prose, worked examples, checks, diagrams, simulations, audio. */

import {
  h, icon, t, langName, assetUrl, readStore, updateStore, api, apiEnabled, describeApiProblem,
} from './core.js';
import { createSimulation } from './sims.js';

const TYPE_LABEL = {
  text: 'Reading',
  check: 'Check',
  worked_example: 'Worked example',
  diagram: 'Diagram',
  simulation: 'Simulation',
  reveal: 'Thought experiment',
};

const MICRO = {
  en: {
    class: 'Class', physics: 'Physics', chapter: 'Chapter', blocks: 'lesson blocks',
    worked: 'worked examples', checks: 'checks', diagrams: 'diagrams', simulations: 'simulations',
    reading: 'Reading', check: 'Check', workedExample: 'Worked example', diagram: 'Diagram',
    simulation: 'Simulation', reveal: 'Thought experiment', chooseOne: 'choose one', number: 'number',
    toolbarEn: 'English read-aloud is published for this chapter.',
    toolbarAudio: 'Read-aloud audio is published for this chapter.',
  },
  hi: {
    class: 'कक्षा', physics: 'भौतिकी', chapter: 'अध्याय', blocks: 'पाठ ब्लॉक',
    worked: 'हल किए उदाहरण', checks: 'जाँच', diagrams: 'आरेख', simulations: 'सिम्युलेशन',
    reading: 'पढ़ना', check: 'जाँच', workedExample: 'हल किया उदाहरण', diagram: 'आरेख',
    simulation: 'सिम्युलेशन', reveal: 'विचार-प्रयोग', chooseOne: 'एक चुनें', number: 'संख्या',
    toolbarEn: 'इस अध्याय की अंग्रेज़ी रीड-अलाउड उपलब्ध है।',
    toolbarAudio: 'इस अध्याय की रीड-अलाउड ऑडियो उपलब्ध है।',
  },
  'hi-Latn': {
    class: 'Class', physics: 'Physics', chapter: 'Chapter', blocks: 'lesson blocks',
    worked: 'worked examples', checks: 'checks', diagrams: 'diagrams', simulations: 'simulations',
    reading: 'Reading', check: 'Check', workedExample: 'Worked example', diagram: 'Diagram',
    simulation: 'Simulation', reveal: 'Thought experiment', chooseOne: 'ek chunein', number: 'number',
    toolbarEn: 'Is chapter ki English read-aloud published hai.',
    toolbarAudio: 'Is chapter ki read-aloud audio published hai.',
  },
};

function micro(lang, key) {
  return MICRO[lang]?.[key] ?? MICRO.en[key] ?? key;
}

function sanitizeSvg(svgText, label = 'Diagram') {
  if (typeof svgText !== 'string' || !svgText.includes('<svg')) return null;
  let parsed;
  try {
    parsed = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  } catch (_error) {
    return null;
  }
  if (parsed.querySelector('parsererror')) return null;
  const svg = parsed.documentElement;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') return null;
  const forbidden = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed', 'audio', 'video', 'style', 'image', 'use']);
  const all = [svg, ...svg.querySelectorAll('*')];
  for (const el of all) {
    if (forbidden.has(el.tagName.toLowerCase())) {
      el.remove();
      continue;
    }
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
  return {
    topic, courseId, topicSlug, manifest, i18n, localizedManifest, narration,
    lang, requestedLang, fallback: lang !== requestedLang,
  };
}

async function fetchLessonJSON(relative, optional = false) {
  const response = await fetch(assetUrl(relative), { cache: 'no-cache' });
  if (!response.ok) {
    if (optional && response.status === 404) return null;
    throw new Error(`Could not load ${relative} (${response.status})`);
  }
  return response.json();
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

function makeAudioElement(path) {
  const audio = document.createElement('audio');
  audio.src = assetUrl(path);
  audio.preload = 'none';
  return audio;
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
  const uiStore = readStore();
  const reduceMotion = uiStore.ui.reduceMotion === 'reduce'
    || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const checkKey = (blockId) => buildCheckKey(lessonKey, lang, blockId);
  const savedChecks = readStore().checks || {};

  const allChecks = [];
  for (const section of manifest.sections || []) {
    for (const blockId of section.block_ids || []) {
      if (manifest.blocks?.[blockId]?.type === 'check' || blockById.get(blockId)?.type === 'check') {
        allChecks.push({ blockId, sectionId: section.id });
      }
    }
  }

  /* ---------- audio dock ---------- */
  const audioStatus = h('span', { class: 'audio-status', role: 'status', 'aria-live': 'polite' });
  const nativeAudio = h('audio', { class: 'audio-element', controls: true, preload: 'none' });
  const audioDock = h('div', { class: 'audio-dock', hidden: true },
    h('span', { class: 'audio-dock-label' }, h('span', { html: icon('volume', 18) }), h('span', { text: t(lang, 'readAloud') })),
    nativeAudio,
    audioStatus,
  );
  let activeListenButton = null;
  let activeAudioBlock = null;
  nativeAudio.addEventListener('ended', () => {
    if (activeListenButton) activeListenButton.setAttribute('aria-pressed', 'false');
    activeListenButton = null;
    activeAudioBlock = null;
    audioStatus.textContent = '';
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
    activeListenButton = null;
    activeAudioBlock = null;
    audioStatus.textContent = '';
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
    audioDock.hidden = false;
    activeListenButton = button;
    button.setAttribute('aria-pressed', 'true');
    audioStatus.textContent = '';
    try {
      await nativeAudio.play();
    } catch (_error) {
      audioStatus.textContent = 'Tap the play control to start this read-aloud clip.';
    }
  };

  /* ---------- audio buttons ---------- */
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

  const listenButton = (blockId) => {
    const path = narrationMap.get(blockId);
    if (!path) return null;
    const button = h('button', {
      type: 'button', class: 'listen-btn', 'aria-pressed': 'false',
      'aria-label': `${t(lang, 'listen')} — ${t(lang, 'readAloud')}`,
    }, h('span', { class: 'icon-wrap', html: icon('speaker', 17) }), h('span', { text: t(lang, 'listen') }));
    button.addEventListener('click', () => playBlockAudio(blockId, button, path));
    return button;
  };

  /* ---------- local progress UI ---------- */
  const progressNodes = [];
  const updateProgressUI = () => {
    const checks = readStore().checks || {};
    const totalChecks = allChecks.length;
    const correctChecks = allChecks.filter(({ blockId }) => checks[checkKey(blockId)]?.correct).length;
    for (const node of progressNodes) {
      const kind = node.dataset.progressKind;
      if (kind === 'total') node.textContent = `${correctChecks}/${totalChecks}`;
      else if (kind === 'bar') node.style.setProperty('--value', `${totalChecks ? (correctChecks / totalChecks) * 100 : 0}%`);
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

  /* ---------- report dialog ---------- */
  function openReportDialog(preferredBlockId = '') {
    const previouslyFocused = document.activeElement;
    const reportDialog = h('dialog', { class: 'report-dialog', 'aria-labelledby': 'report-title' });
    const categorySelect = h('select', { id: 'report-category', name: 'category' },
      h('option', { value: 'wrong_physics', text: 'Incorrect physics or maths' }),
      h('option', { value: 'bad_translation', text: 'Translation problem' }),
      h('option', { value: 'broken_sim', text: 'Simulation or diagram problem' }),
      h('option', { value: 'other', text: 'Something else' }),
    );
    const blockSelect = h('select', { id: 'report-block', name: 'block' },
      h('option', { value: '', text: 'Whole chapter' }),
      ...(i18n.blocks || []).filter((block) => block.id !== 'b-00-meta').map((block) =>
        h('option', { value: block.id, selected: block.id === preferredBlockId, text: `${block.id} · ${TYPE_LABEL[block.type] || block.type}` })),
    );
    const textArea = h('textarea', { id: 'report-text', name: 'text', maxlength: 500, rows: 4, placeholder: 'What did you notice? Please do not include names, phone numbers or email addresses.' });
    const counter = h('span', { class: 'report-count', 'aria-live': 'off', text: '0/500' });
    textArea.addEventListener('input', () => { counter.textContent = `${textArea.value.length}/500`; });
    const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const submitBtn = h('button', { type: 'submit', class: 'btn btn-primary', text: 'Send report' });
    const cancelBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: 'Cancel' });
    const online = apiEnabled();
    if (!online) {
      status.textContent = 'Reporting needs the Zivon service connection. This preview cannot send reports.';
      submitBtn.disabled = true;
      textArea.disabled = true;
      categorySelect.disabled = true;
      blockSelect.disabled = true;
    }
    cancelBtn.addEventListener('click', () => reportDialog.close());
    const form = h('form', { method: 'dialog', class: 'report-form' },
      h('div', { class: 'dialog-head' },
        h('h2', { id: 'report-title', text: 'Report an issue' }),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', html: icon('close', 20), onclick: () => reportDialog.close() }),
      ),
      h('p', { class: 'dialog-note', text: 'Reports help review the lesson. They are tied to the chapter and block, not to a student name.' }),
      h('div', { class: 'field' }, h('label', { for: 'report-category', text: 'What kind of issue is it?' }), categorySelect),
      h('div', { class: 'field' }, h('label', { for: 'report-block', text: 'Which part of the chapter?' }), blockSelect),
      h('div', { class: 'field' }, h('label', { for: 'report-text', text: 'Tell us briefly what happened (optional)' }), textArea, counter),
      status,
      h('div', { class: 'dialog-actions' }, cancelBtn, submitBtn),
    );
    const nonce = (crypto.randomUUID?.() || String(Date.now())) + '';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!online) return;
      submitBtn.disabled = true;
      status.textContent = 'Sending report…';
      try {
        const payload = await api.request('/v1/reports', {
          method: 'POST',
          body: {
            course_id: manifest.chapter_id || lessonKey,
            class: manifest.class,
            block_id: blockSelect.value || undefined,
            category: categorySelect.value,
            text: textArea.value.trim() || undefined,
            report_nonce: nonce,
          },
        });
        status.textContent = `Report received. Reference: ${payload.report_id}`;
        submitBtn.textContent = 'Sent';
        textArea.readOnly = true;
        categorySelect.disabled = true;
        blockSelect.disabled = true;
        cancelBtn.textContent = 'Close';
      } catch (problem) {
        status.textContent = describeApiProblem(problem);
        submitBtn.disabled = false;
      }
    });
    reportDialog.append(form);
    reportDialog.addEventListener('close', () => {
      reportDialog.remove();
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus({ preventScroll: true });
    });
    document.body.append(reportDialog);
    reportDialog.showModal();
  }

  /* ---------- block renderers ---------- */
  const blockHeader = (block, label, extra = null) => {
    const audioBtn = listenButton(block.id);
    const citeCount = Array.isArray(block.citations) ? block.citations.length : 0;
    return h('header', { class: 'block-head' },
      h('div', { class: 'block-kicker' },
        h('span', { class: 'block-type', text: label }),
        h('span', { class: 'block-id', text: block.id }),
      ),
      h('div', { class: 'block-tools' },
        citeCount ? h('span', {
          class: 'cite-count',
          title: `Linked to ${citeCount} source claim${citeCount === 1 ? '' : 's'} in this chapter’s reviewed source pack`,
          text: `${citeCount} source link${citeCount === 1 ? '' : 's'}`,
        }) : null,
        audioBtn,
        extra,
      ),
    );
  };

  const renderText = (block) => {
    const paragraphs = Array.isArray(block.spec?.paragraphs) ? block.spec.paragraphs : [];
    return h('article', {
      class: 'lesson-block block-text', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'text', sectionId: block.section_id || '' },
    },
    blockHeader(block, micro(lang, 'reading')),
    h('div', { class: 'prose' }, ...paragraphs.map((para) => h('p', { text: para }))));
  };

  const renderWorkedExample = (block) => {
    const spec = block.spec || {};
    const steps = Array.isArray(spec.steps) ? spec.steps : [];
    const details = h('details', { class: 'worked-details' },
      h('summary', {}, h('span', { text: t(lang, 'showSteps') }), h('span', { class: 'summary-mark', 'aria-hidden': 'true', html: icon('chevronDown', 18) })),
      h('ol', { class: 'worked-steps' },
        ...steps.map((step, index) => h('li', {},
          h('span', { class: 'step-number', text: String(index + 1).padStart(2, '0') }),
          h('div', {}, h('h4', { text: step.title || '' }), h('p', { text: step.detail || '' })),
        )),
      ),
      h('div', { class: 'worked-answer' },
        h('span', { class: 'answer-label', text: ui('lesson.answer.label', 'ui.answer_label', 'Answer') }),
        h('p', { text: spec.answer || '' }),
      ),
    );
    return h('article', {
      class: 'lesson-block block-worked', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'worked_example', sectionId: block.section_id || '' },
    },
    blockHeader(block, ui('lesson.example.heading', 'ui.example_heading', micro(lang, 'workedExample'))),
    h('h3', { class: 'block-title', text: spec.problem || 'Worked example' }),
    details);
  };

  const renderReveal = (block) => {
    const spec = block.spec || {};
    const steps = Array.isArray(spec.steps) ? spec.steps : [];
    return h('article', {
      class: 'lesson-block block-reveal', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'reveal', sectionId: block.section_id || '' },
    },
    blockHeader(block, micro(lang, 'reveal')),
    h('details', { class: 'reveal-details' },
      h('summary', {},
        h('span', {},
          h('span', { class: 'block-title', text: spec.title || 'Thought experiment' }),
          h('span', { class: 'summary-sub', text: t(lang, 'reveal') }),
        ),
        h('span', { class: 'summary-mark', 'aria-hidden': 'true', html: icon('chevronDown', 18) }),
      ),
      h('ol', { class: 'thought-steps' },
        ...steps.map((step, index) => h('li', {},
          h('span', { class: 'step-number', text: String(index + 1).padStart(2, '0') }),
          h('div', {}, h('h4', { text: step.title || '' }), h('p', { text: step.detail || '' })),
        )),
      ),
    ));
  };

  const renderDiagram = (block) => {
    const spec = block.spec || {};
    const label = spec.caption || `${TYPE_LABEL.diagram} for ${lessonTitle}`;
    const svg = sanitizeSvg(spec.svg, label);
    const fig = h('figure', { class: 'diagram-figure' },
      svg || h('div', { class: 'diagram-missing', role: 'img', 'aria-label': 'Diagram could not be displayed', text: 'This diagram could not be displayed. The caption below still describes it.' }),
      spec.caption ? h('figcaption', { text: spec.caption }) : null,
    );
    return h('article', {
      class: 'lesson-block block-diagram', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'diagram', sectionId: block.section_id || '' },
    }, blockHeader(block, micro(lang, 'diagram')), fig);
  };

  const simCleanups = [];

  const renderSimulation = (block) => {
    const spec = block.spec || {};
    const sim = createSimulation(spec, { courseId, topicSlug, blockId: block.id, lang });
    simCleanups.push(sim.destroy);
    return h('article', {
      class: 'lesson-block block-simulation', id: `block-${block.id}`,
      dataset: { blockId: block.id, blockType: 'simulation', sectionId: block.section_id || '' },
    },
    blockHeader(block, micro(lang, 'simulation')),
    h('div', { class: 'sim-head' },
      h('h3', { class: 'block-title', text: spec.title || 'Interactive simulation' }),
      h('p', { class: 'sim-subtitle', text: t(lang, 'explore') }),
    ),
    sim.element);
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
    const explanationText = spec.explanation || '';
    const understanding = spec.expected_understanding || '';
    const showExplanationBtn = h('button', { type: 'button', class: 'btn btn-quiet btn-small', hidden: true, text: t(lang, 'showExplanation') });
    if (explanationText || understanding) {
      explanationWrap.append(
        h('h4', { text: t(lang, 'explain') }),
        explanationText ? h('p', { text: explanationText }) : null,
        understanding ? h('p', { class: 'expected-understanding', text: understanding }) : null,
      );
    }
    const markSolved = (selected, attemptsUsed) => {
      solved = true;
      updateStore((store) => {
        store.checks[key] = { correct: true, selected, attempts: attemptsUsed, at: new Date().toISOString() };
      });
      article.classList.add('is-correct');
      article.classList.remove('is-wrong');
      feedback.className = 'check-feedback is-correct';
      feedback.textContent = ui('lesson.check.correct', 'ui.check_correct', '✓ Correct.');
      explanationWrap.hidden = false;
      showExplanationBtn.hidden = true;
      submitBtn.hidden = true;
      updateProgressUI();
    };

    let article;
    let submitBtn;
    let inputNodes = [];

    if (format === 'mcq') {
      const options = Array.isArray(spec.options) ? spec.options : [];
      const groupName = `check-${CSS.escape(block.id)}-${Math.random().toString(36).slice(2)}`;
      const fieldset = h('fieldset', { class: 'check-options' },
        h('legend', { class: 'sr-only', text: spec.question || 'Choose an answer' }),
        ...options.map((option, index) => {
          const inputId = `${groupName}-${index}`;
          const input = h('input', {
            type: 'radio', name: groupName, id: inputId, value: String(index),
            checked: solved && Number(existing?.selected) === index,
            disabled: solved,
          });
          inputNodes.push(input);
          return h('label', { class: 'option-row', for: inputId },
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
        const selected = Number(picked.value);
        attempts += 1;
        if (selected === Number(spec.answer_index)) {
          markSolved(selected, attempts);
        } else {
          article.classList.add('is-wrong');
          feedback.className = 'check-feedback is-wrong';
          feedback.textContent = ui('lesson.check.wrong', 'ui.check_wrong', '✗ Not yet — try again.');
          if (attempts >= 2 && !explanationWrap.hidden === false) showExplanationBtn.hidden = false;
          if (attempts >= 2) showExplanationBtn.hidden = false;
        }
      };
      submitBtn = h('button', { type: 'button', class: 'btn btn-primary', text: ui('lesson.check.submit', 'ui.check_submit', t(lang, 'check')) });
      submitBtn.addEventListener('click', submit);
      fieldset.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !solved) {
          event.preventDefault();
          submit();
        }
      });
      article = h('article', {
        class: 'lesson-block block-check', id: `block-${block.id}`,
        dataset: { blockId: block.id, blockType: 'check', sectionId: block.section_id || '' },
      },
      blockHeader(block, `${micro(lang, 'check')} · ${format === 'numeric' ? micro(lang, 'number') : micro(lang, 'chooseOne')}`),
      h('h3', { class: 'block-title', text: spec.question || '' }),
      fieldset);
    } else {
      const answerInput = h('input', {
        type: 'text', id: `check-${CSS.escape(block.id)}-answer`, class: 'numeric-input',
        inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
        'aria-describedby': `check-${CSS.escape(block.id)}-hint`,
        value: solved && existing?.selected != null ? String(existing.selected) : '',
        disabled: solved,
      });
      inputNodes.push(answerInput);
      const hint = h('p', { class: 'field-hint', id: `check-${CSS.escape(block.id)}-hint`, text: t(lang, 'enterNumber') });
      const field = h('div', { class: 'field numeric-field' },
        h('label', { for: `check-${CSS.escape(block.id)}-answer`, text: ui('lesson.check.your_answer', 'ui.check_your_answer', t(lang, 'yourAnswer')) }),
        answerInput,
        hint,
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
        if (expected != null && Math.abs(parsed - expected) <= 0.001) {
          markSolved(String(parsed), attempts);
        } else {
          article.classList.add('is-wrong');
          feedback.className = 'check-feedback is-wrong';
          feedback.textContent = ui('lesson.check.wrong', 'ui.check_wrong', '✗ Not yet — try again.');
          if (attempts >= 2) showExplanationBtn.hidden = false;
        }
      };
      answerInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !solved) {
          event.preventDefault();
          submit();
        }
      });
      submitBtn = h('button', { type: 'button', class: 'btn btn-primary', text: ui('lesson.check.submit', 'ui.check_submit', t(lang, 'check')) });
      submitBtn.addEventListener('click', submit);
      article = h('article', {
        class: 'lesson-block block-check', id: `block-${block.id}`,
        dataset: { blockId: block.id, blockType: 'check', sectionId: block.section_id || '' },
      },
      blockHeader(block, `${micro(lang, 'check')} · ${micro(lang, 'number')}`),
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

    const actions = h('div', { class: 'check-actions' }, submitBtn, showExplanationBtn);
    article.append(actions, feedback, explanationWrap);
    return article;
  };

  const renderBlock = (block) => {
    switch (block.type) {
      case 'text': return renderText(block);
      case 'worked_example': return renderWorkedExample(block);
      case 'reveal': return renderReveal(block);
      case 'diagram': return renderDiagram(block);
      case 'simulation': return renderSimulation(block);
      case 'check': return renderCheck(block);
      default:
        return h('article', {
          class: 'lesson-block block-unknown', dataset: { blockId: block.id, blockType: block.type || 'unknown' },
        }, h('p', { class: 'notice', text: `This block type (${block.type}) is not supported by this frontend yet.` }));
    }
  };

  /* ---------- language chips ---------- */
  const availableLocales = topic.languages?.available || manifest.locales_available || ['en'];
  const langButtons = availableLocales.map((locale) => {
    const isCurrent = locale === lang;
    const label = langName(locale);
    return h('button', {
      type: 'button', class: `lang-chip${isCurrent ? ' is-active' : ''}`,
      'aria-pressed': String(isCurrent), dataset: { locale },
      onclick: () => { if (!isCurrent) onLanguageChange?.(locale); },
    }, label);
  });

  /* ---------- hero ---------- */
  const translationStatus = manifest.translation_status?.[lang];
  const transBadge = lang === 'en'
    ? ui('lesson.trans.badge', 'ui.trans_badge', 'Original English')
    : `${ui('lesson.trans.badge', 'ui.trans_badge', 'Translated')}${translationStatus?.status ? ` · ${translationStatus.status}` : ''}`;
  const fallbackNotice = data.fallback
    ? h('p', { class: 'notice', role: 'status', text: ui('lesson.untranslated.page_notice', 'ui.untranslated_page_notice', `This lesson is shown in English because ${data.requestedLang} is not published for it.`) })
    : null;
  const classNumber = manifest.class || topic.class;
  const classLabel = classNumber ? `${micro(lang, 'class')} ${classNumber}` : micro(lang, 'physics');
  const chapterLabel = manifest.chapter?.number ? `${micro(lang, 'chapter')} ${manifest.chapter.number}` : '';
  const bookLabel = manifest.chapter?.book || '';
  const heroCounts = [
    [stats.lesson_blocks, micro(lang, 'blocks')],
    [stats.worked_examples, micro(lang, 'worked')],
    [stats.checks, micro(lang, 'checks')],
    [stats.diagrams, micro(lang, 'diagrams')],
    [stats.simulations, micro(lang, 'simulations')],
  ].filter(([value]) => Number.isFinite(Number(value)));

  const hero = h('header', { class: 'lesson-hero' },
    h('div', { class: 'lesson-hero-main' },
      h('a', { class: 'back-link', href: '#/catalogue' }, h('span', { html: icon('arrowLeft', 16) }), h('span', { text: t(lang, 'backToLessons') })),
      h('p', { class: 'eyebrow' }, `${classLabel} · ${micro(lang, 'physics')}${chapterLabel ? ` · ${chapterLabel}` : ''}`),
      h('h1', { id: 'lesson-title', text: lessonTitle }),
      h('div', { class: 'lesson-badges' },
        h('span', { class: 'badge badge-ink', text: `${classLabel} ${micro(lang, 'physics')}` }),
        h('span', { class: 'badge badge-teal', text: ui('lesson.trans.badge', 'ui.trans_badge', transBadge) }),
        hasNarrationForLang ? h('span', { class: 'badge badge-gold', text: t(lang, 'readAloud') }) : null,
      ),
      fallbackNotice,
      h('div', { class: 'lang-switch', role: 'group', 'aria-label': ui('lesson.lang.label', 'ui.lang_label', t(lang, 'language') || 'Language') },
        h('span', { class: 'lang-label', text: ui('lesson.lang.label', 'ui.lang_label', 'Language') }),
        ...langButtons,
      ),
    ),
    h('aside', { class: 'lesson-hero-note', 'aria-label': 'Chapter facts' },
      h('p', { class: 'note-kicker', text: bookLabel || 'Physics · Zivon' }),
      h('div', { class: 'hero-counts' },
        ...heroCounts.map(([value, label]) => h('div', { class: 'hero-count' }, h('strong', { text: String(value) }), h('span', { text: label }))),
      ),
    ),
  );

  /* ---------- sections ---------- */
  const sectionList = [];
  const tocList = [];
  const missingBlocks = [];

  const sections = Array.isArray(manifest.sections) ? manifest.sections : [];
  for (const section of sections) {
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

    const sectionProgress = h('span', {
      class: 'section-progress', dataset: { sectionProgress: section.id }, 'aria-hidden': 'true',
    });
    const secHead = h('div', { class: 'section-head' },
      h('div', {},
        h('p', { class: 'section-index', text: section.id.replace('sec-', '§ ') }),
        h('h2', { id: headingId, tabindex: '-1', text: copy.title || section.title || section.id }),
      ),
      sectionProgress,
    );
    const recapParas = Array.isArray(copy.paragraphs) ? copy.paragraphs : [];
    const recap = recapParas.length ? h('details', { class: 'section-recap' },
      h('summary', {}, h('span', { text: t(lang, 'recap') }), h('span', { class: 'summary-mark', 'aria-hidden': 'true', html: icon('chevronDown', 18) })),
      h('div', { class: 'prose' }, ...recapParas.map((para) => h('p', { text: para }))),
    ) : null;

    sectionList.push(h('section', { class: 'lesson-section', dataset: { sectionId: section.id }, 'aria-labelledby': headingId },
      secHead,
      h('div', { class: 'section-blocks' }, ...blockEls),
      recap,
    ));

    const label = copy.title || section.title || section.id;
    tocList.push(h('li', {},
      h('button', { type: 'button', class: 'toc-link', dataset: { target: headingId, sectionId: section.id } },
        h('span', { class: 'toc-number', text: section.id.replace('sec-', '') }),
        h('span', { class: 'toc-text', text: label }),
        sectionProgress.cloneNode(true),
      ),
    ));
  }

  if (missingBlocks.length) {
    console.warn('Missing blocks in language bundle:', missingBlocks);
  }

  /* ---------- objectives / glossary / sources ---------- */
  const objectivesSection = objectives.length ? h('section', { class: 'objectives card', 'aria-labelledby': 'objectives-title' },
    h('p', { class: 'card-kicker', text: 'Learning goals' }),
    h('h2', { id: 'objectives-title', text: ui('lesson.objectives.heading', 'ui.objectives_heading', 'After this lesson you can:') }),
    h('ul', { class: 'objectives-list' }, ...objectives.map((item) => h('li', {}, h('span', { class: 'objective-mark', 'aria-hidden': 'true', html: icon('check', 16) }), h('span', { text: item })))),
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
  const glossary = glossaryEntries.length ? h('details', { class: 'glossary card' },
    h('summary', {}, h('span', { class: 'card-kicker', text: ui('lesson.glossary.heading', 'ui.glossary_heading', 'Glossary') }), h('span', { class: 'summary-mark', 'aria-hidden': 'true', html: icon('chevronDown', 18) })),
    h('dl', { class: 'glossary-list' }, ...glossaryEntries.map((entry) => h('div', { class: 'glossary-item' }, h('dt', { text: entry.term }), h('dd', { text: entry.definition })))),
  ) : null;

  const sources = Array.isArray(manifest.sources) ? manifest.sources : [];
  const reportButton = h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => openReportDialog() },
    h('span', { class: 'icon-wrap', html: icon('info', 17) }), h('span', { text: ui('lesson.report.translation_issue', 'ui.report_issue', t(lang, 'report')) }));
  const sourcesSection = h('section', { class: 'sources card', 'aria-labelledby': 'sources-title' },
    h('div', { class: 'sources-head' },
      h('div', {},
        h('p', { class: 'card-kicker', text: 'Provenance' }),
        h('h2', { id: 'sources-title', text: t(lang, 'sources') }),
      ),
      reportButton,
    ),
    h('ul', { class: 'source-list' },
      ...sources.map((source) => h('li', {},
        h('strong', { text: source.title || source.id || 'Source' }),
        source.license ? h('span', { class: 'source-license', text: ` · ${source.license}` }) : null,
        source.id ? h('span', { class: 'source-id', text: ` (${source.id})` }) : null,
      )),
    ),
    h('p', { class: 'sources-footer-note', text: ui('lesson.sources.footer', 'ui.sources_footer', 'Generated by the Zivon content factory. Sources are listed in the course index.') }),
  );

  /* ---------- pager ---------- */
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

  /* ---------- margin rail ---------- */
  const progressTotal = h('strong', { dataset: { progressKind: 'total' } });
  const progressBar = h('span', { class: 'progress-track', dataset: { progressKind: 'bar' }, 'aria-hidden': 'true' }, h('span', { class: 'progress-fill' }));
  progressNodes.push(progressTotal, progressBar);

  const marginRail = h('aside', { class: 'lesson-margin', 'aria-label': 'Study tools' },
    h('section', { class: 'margin-card' },
      h('p', { class: 'card-kicker', text: t(lang, 'lessonProgress') }),
      h('p', { class: 'margin-progress-line' }, progressTotal, h('span', { text: ` ${t(lang, 'checkProgress')}` })),
      progressBar,
      h('p', { class: 'small-note', text: t(lang, 'offDeviceNote') }),
    ),
    h('section', { class: 'margin-card margin-card-tint' },
      h('p', { class: 'card-kicker', text: t(lang, 'studyTools') }),
      h('p', { class: 'margin-tip', text: 'Answer each check before revealing a worked example. Retrieval first, explanation second.' }),
      h('a', { class: 'text-link', href: '#/practice' }, h('span', { text: 'Open practice' }), h('span', { html: icon('arrowRight', 15) })),
    ),
    h('section', { class: 'margin-card' },
      h('p', { class: 'card-kicker', text: 'Tutor' }),
      h('p', { class: 'margin-tip', text: apiEnabled()
        ? 'Personalized text tutoring is available after you sign in.'
        : 'Voice and personalized tutoring need the Zivon account service. This page works without it.' }),
      h('a', { class: 'text-link', href: '#/personalized' }, h('span', { text: 'Open personalized study desk' }), h('span', { html: icon('arrowRight', 15) })),
    ),
  );

  /* ---------- final assembly ---------- */
  const progressLine = h('div', { class: 'reading-progress', 'aria-hidden': 'true' });
  const content = h('div', {
    class: 'page lesson-page', lang,
    dataset: { lessonKey, lang },
  },
  hero,
  audioDock,
  h('div', { class: 'lesson-toolbar' },
    h('div', { class: 'toolbar-inner' },
      h('nav', { class: 'mobile-toc', 'aria-label': t(lang, 'contents') },
        h('details', { class: 'toc-details' },
          h('summary', {}, h('span', { html: icon('list', 18) }), h('span', { text: t(lang, 'contents') })),
          h('ul', { class: 'mobile-toc-list' }, ...tocList.map((item) => item.cloneNode(true)).map((item) => {
            const button = item.querySelector('.toc-link');
            button?.addEventListener('click', () => scrollToSection(button.dataset.sectionId));
            return item;
          })),
        ),
      ),
      h('p', { class: 'toolbar-note' }, hasNarrationForLang
        ? (lang === 'en' ? micro(lang, 'toolbarEn') : micro(lang, 'toolbarAudio'))
        : t(lang, 'noAudio')),
    ),
  ),
  progressLine,
  h('div', { class: 'lesson-grid' },
    h('aside', { class: 'lesson-toc', 'aria-label': t(lang, 'contents') },
      h('p', { class: 'toc-heading', text: t(lang, 'contents') }),
      h('ol', { class: 'toc-list' }, ...tocList),
    ),
    h('article', { class: 'lesson-article', 'aria-labelledby': 'lesson-title' },
      objectivesSection,
      ...sectionList,
      glossary,
      sourcesSection,
      pager,
    ),
    marginRail,
  ),
  );

  const tocDesktopButtons = content.querySelectorAll('.lesson-toc .toc-link');
  tocDesktopButtons.forEach((button) => {
    button.addEventListener('click', () => scrollToSection(button.dataset.sectionId, button));
  });

  function scrollToSection(sectionId, sourceButton) {
    const target = document.getElementById(`section-${sectionId}`);
    if (!target) return;
    const reduce = readStore().ui.reduceMotion === 'reduce' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => target.focus({ preventScroll: true }), reduce ? 0 : 320);
    content.querySelectorAll('.toc-link').forEach((node) => node.classList.toggle('is-active', node.dataset.sectionId === sectionId));
    if (sourceButton) sourceButton.blur();
  }

  /* ---------- scroll progress ---------- */
  let scrollRaf = 0;
  const updateScrollProgress = () => {
    scrollRaf = 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progressLine.style.setProperty('--read', String(ratio));
  };
  const onScroll = () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollProgress);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  cleanups.push(() => {
    window.removeEventListener('scroll', onScroll);
    cancelAnimationFrame(scrollRaf);
    for (const fn of simCleanups) fn();
  });

  if (savedChecks) updateProgressUI();
  updateScrollProgress();

  /* Mark lesson as recently opened, locally. */
  updateStore((store) => {
    store.lang = lang;
    store.lastLesson = { courseId, topicSlug, lang, title: lessonTitle, at: new Date().toISOString() };
    const seen = store.lessonsSeen?.[lessonKey] || { opened: 0 };
    seen.opened = (seen.opened || 0) + 1;
    seen.lastLang = lang;
    seen.title = lessonTitle;
    seen.at = new Date().toISOString();
    store.lessonsSeen = { ...(store.lessonsSeen || {}), [lessonKey]: seen };
  });

  /* Expose section targets for anchor-style deep links without changing route hash. */
  const initialSection = new URLSearchParams(location.hash.split('?')[1] || '').get('section');
  if (initialSection) {
    window.setTimeout(() => scrollToSection(initialSection), 80);
  }

  return {
    element: content,
    lessonKey,
    cleanup() {
      stopAudio();
      for (const fn of cleanups) {
        try { fn(); } catch (_error) { /* noop */ }
      }
    },
  };
}
