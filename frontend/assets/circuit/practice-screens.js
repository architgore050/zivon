/* Circuit — reviewed practice bank and local speaking rehearsal. */

import {
  h, icon, fetchJSON, readStore, updateStore, apiConfig, langName, routeHref,
} from './core.js';
import { topicTitle } from './public-screens.js';

const PACK_CHAPTERS = [
  'class-9-describing-motion-around-us',
  'class-10-light-reflection-and-refraction',
  'class-10-the-human-eye-and-the-colourful-world',
  'class-10-electricity',
];

const COPY = {
  practiceEyebrow: { en: 'Practice', hi: 'अभ्यास', 'hi-Latn': 'Practice' },
  practiceTitle: { en: 'Find out what you actually know.', hi: 'पता करें कि आप वास्तव में क्या जानते हैं।', 'hi-Latn': 'Pata karein aap asli mein kya jaante hain.' },
  practiceLede: {
    en: 'Short retrieval sets from reviewed chapter banks. Reveal the explanation only after you commit to an answer. This runs in your browser and does not send your answers anywhere.',
    hi: 'समीक्षित अध्याय बैंकों से छोटे रिकॉल अभ्यास। उत्तर चुनने के बाद ही व्याख्या देखें। यह आपके ब्राउज़र में चलता है और आपके उत्तर कहीं नहीं भेजता।',
    'hi-Latn': 'Reviewed chapter banks se chhote recall sets. Answer commit karne ke baad hi explanation dekhein. Yeh aapke browser mein chalta hai aur answers kahin send nahi karta.',
  },
  chooseChapter: { en: 'Chapter', hi: 'अध्याय', 'hi-Latn': 'Chapter' },
  language: { en: 'Question language', hi: 'प्रश्न की भाषा', 'hi-Latn': 'Question language' },
  setSize: { en: 'Set size', hi: 'सेट का आकार', 'hi-Latn': 'Set size' },
  quick5: { en: 'Quick set (5)', hi: 'छोटा सेट (5)', 'hi-Latn': 'Quick set (5)' },
  tenQuestions: { en: 'Ten questions', hi: 'दस प्रश्न', 'hi-Latn': 'Das questions' },
  fullBank: { en: 'Full bank', hi: 'पूरा बैंक', 'hi-Latn': 'Poora bank' },
  fullBankN: { en: 'Full bank ({n})', hi: 'पूरा बैंक ({n})', 'hi-Latn': 'Poora bank ({n})' },
  startPractice: { en: 'Start practice', hi: 'अभ्यास शुरू करें', 'hi-Latn': 'Practice shuru karein' },
  loadingBank: { en: 'Loading the reviewed question bank…', hi: 'समीक्षित प्रश्न बैंक खुल रहा है…', 'hi-Latn': 'Reviewed question bank load ho raha hai…' },
  bankLoadError: { en: 'This question bank could not be loaded. Check your connection and try again.', hi: 'यह प्रश्न बैंक खुल नहीं सका। कनेक्शन जाँचें और फिर कोशिश करें।', 'hi-Latn': 'Yeh question bank load nahi hua. Connection check karke phir try karein.' },
  retry: { en: 'Try again', hi: 'फिर कोशिश करें', 'hi-Latn': 'Phir try karein' },
  bankSummary: { en: '{n} reviewed questions · {lang}', hi: '{n} समीक्षित प्रश्न · {lang}', 'hi-Latn': '{n} reviewed questions · {lang}' },
  bankNotPublished: {
    en: 'Practice banks have been reviewed for four chapters so far. The other chapters still have their full lesson checks.',
    hi: 'अभी चार अध्यायों के लिए अभ्यास बैंक समीक्षित हैं। बाकी अध्यायों में उनके पूरे पाठ-जाँच उपलब्ध हैं।',
    'hi-Latn': 'Abhi chaar chapters ke liye practice banks reviewed hain. Baaki chapters mein unke poore lesson checks hain.',
  },
  noAnswer: { en: 'This bank has no questions in that language yet.', hi: 'इस बैंक में उस भाषा में अभी प्रश्न नहीं हैं।', 'hi-Latn': 'Is bank mein us bhasha mein abhi questions nahi hain.' },
  fallbackNotice: { en: 'Showing English questions because this bank has no {lang} set yet.', hi: 'अंग्रेज़ी प्रश्न दिखाए जा रहे हैं क्योंकि इस बैंक में {lang} सेट अभी नहीं है।', 'hi-Latn': 'English questions dikh rahe hain kyonki is bank mein {lang} set abhi nahi hai.' },
  noteDevice: {
    en: 'The current set lives in this tab. Your result is saved only in this browser’s local history. Nothing here is a CBSE score or a predicted board mark.',
    hi: 'चालू सेट इसी टैब में रहता है। परिणाम केवल इस ब्राउज़र के स्थानीय इतिहास में सहेजा जाता है। यह CBSE का अंक या बोर्ड के लिए अनुमानित अंक नहीं है।',
    'hi-Latn': 'Current set isi tab mein rehta hai. Result sirf is browser ki local history mein save hota hai. Yeh CBSE score ya board ka predicted mark nahi hai.',
  },
  questionOf: { en: 'Question {a} of {b}', hi: 'प्रश्न {a} में से {b}', 'hi-Latn': 'Question {a} of {b}' },
  chooseOne: { en: 'Choose one', hi: 'एक चुनें', 'hi-Latn': 'Ek chunein' },
  assertionReason: { en: 'Assertion–reason', hi: 'कथन–कारण', 'hi-Latn': 'Assertion–reason' },
  numericAnswer: { en: 'Numeric answer', hi: 'संख्यात्मक उत्तर', 'hi-Latn': 'Numeric answer' },
  easy: { en: 'Easy', hi: 'आसान', 'hi-Latn': 'Easy' },
  medium: { en: 'Medium', hi: 'मध्यम', 'hi-Latn': 'Medium' },
  hard: { en: 'Hard', hi: 'कठिन', 'hi-Latn': 'Hard' },
  submitAnswer: { en: 'Submit answer', hi: 'उत्तर दें', 'hi-Latn': 'Answer submit karein' },
  nextQuestion: { en: 'Next question', hi: 'अगला प्रश्न', 'hi-Latn': 'Agla question' },
  finishSet: { en: 'Finish set', hi: 'सेट समाप्त करें', 'hi-Latn': 'Set finish karein' },
  pickAnswer: { en: 'Choose an option first.', hi: 'पहले एक विकल्प चुनें।', 'hi-Latn': 'Pehle ek option chunein.' },
  enterNumber: { en: 'Enter a number, like 15 or 15.5.', hi: 'संख्या दर्ज करें, जैसे 15 या 15.5।', 'hi-Latn': 'Number daalein, jaise 15 ya 15.5.' },
  correctHeading: { en: 'Correct.', hi: 'सही।', 'hi-Latn': 'Sahi.' },
  wrongHeading: { en: 'Not quite.', hi: 'अभी नहीं।', 'hi-Latn': 'Abhi nahi.' },
  yourAnswer: { en: 'Your answer', hi: 'आपका उत्तर', 'hi-Latn': 'Aapka answer' },
  correctAnswer: { en: 'Correct answer', hi: 'सही उत्तर', 'hi-Latn': 'Sahi answer' },
  explanation: { en: 'Explanation', hi: 'व्याख्या', 'hi-Latn': 'Explanation' },
  misconception: { en: 'Common trap', hi: 'आम गलती', 'hi-Latn': 'Common trap' },
  source: { en: 'Reference', hi: 'स्रोत', 'hi-Latn': 'Reference' },
  summaryTitle: { en: 'Set complete', hi: 'सेट पूरा हुआ', 'hi-Latn': 'Set complete' },
  summaryScore: { en: 'You answered {c} of {t} questions correctly.', hi: 'आपने {t} में से {c} प्रश्न सही किए।', 'hi-Latn': 'Aapne {t} mein se {c} questions sahi kiye.' },
  summaryNote: { en: 'This result is stored only in this browser’s practice history. It is not a board prediction.', hi: 'यह परिणाम केवल इस ब्राउज़र के अभ्यास इतिहास में है। यह बोर्ड के लिए अनुमान नहीं है।', 'hi-Latn': 'Yeh result sirf is browser ki practice history mein hai. Yeh board prediction nahi hai.' },
  reviewHeading: { en: 'Review this set', hi: 'इस सेट की समीक्षा', 'hi-Latn': 'Is set ka review' },
  again: { en: 'Practise another set', hi: 'एक और सेट अभ्यास करें', 'hi-Latn': 'Ek aur set practice karein' },
  openChapter: { en: 'Open the chapter', hi: 'अध्याय खोलें', 'hi-Latn': 'Chapter kholein' },
  localProgress: { en: 'Local progress', hi: 'स्थानीय प्रगति', 'hi-Latn': 'Local progress' },
  notAnswered: { en: 'Not answered', hi: 'उत्तर नहीं दिया', 'hi-Latn': 'Answer nahi diya' },
  speakEyebrow: { en: 'Speaking practice', hi: 'वाचन अभ्यास', 'hi-Latn': 'Speaking practice' },
  speakTitle: { en: 'Say it out loud. Then check the idea.', hi: 'ज़ोर से बोलें। फिर विचार जाँचें।', 'hi-Latn': 'Zor se bolein. Phir idea check karein.' },
  speakLede: {
    en: 'Pick a reviewed prompt, rehearse in your own words, and compare your answer with the key ideas. This local rehearsal does not upload audio and does not produce an automated score.',
    hi: 'समीक्षित प्रॉम्प्ट चुनें, अपने शब्दों में अभ्यास करें और उत्तर को मुख्य विचारों से मिलाएँ। यह स्थानीय अभ्यास ऑडियो अपलोड नहीं करता और स्वचालित अंक नहीं देता।',
    'hi-Latn': 'Reviewed prompt chunein, apne shabdon mein practice karein, aur answer ko key ideas se milayein. Yeh local practice audio upload nahi karta aur automated score nahi deta.',
  },
  choosePrompt: { en: 'Prompt', hi: 'प्रॉम्प्ट', 'hi-Latn': 'Prompt' },
  promptN: { en: 'Prompt {n}', hi: 'प्रॉम्प्ट {n}', 'hi-Latn': 'Prompt {n}' },
  speakFor: { en: 'Speak for up to {n} seconds', hi: 'अधिकतम {n} सेकंड बोलें', 'hi-Latn': 'Zyada se zyada {n} seconds bolein' },
  startRecording: { en: 'Start recording', hi: 'रिकॉर्डिंग शुरू करें', 'hi-Latn': 'Recording shuru karein' },
  stopRecording: { en: 'Stop recording', hi: 'रिकॉर्डिंग रोकें', 'hi-Latn': 'Recording rokein' },
  recordAgain: { en: 'Record again', hi: 'फिर रिकॉर्ड करें', 'hi-Latn': 'Phir record karein' },
  recordingNote: {
    en: 'For this preview, audio stays in this browser tab and is discarded when you leave the page. No recording is uploaded.',
    hi: 'इस प्रीव्यू में ऑडियो इसी ब्राउज़र टैब में रहता है और पृष्ठ छोड़ने पर हट जाता है। कोई रिकॉर्डिंग अपलोड नहीं होती।',
    'hi-Latn': 'Is preview mein audio isi browser tab mein rehta hai aur page chhodne par delete ho jaata hai. Koi recording upload nahi hoti.',
  },
  recordUnsupported: {
    en: 'This browser cannot record audio here. You can still answer aloud on your own, then reveal the key ideas.',
    hi: 'यह ब्राउज़र यहाँ ऑडियो रिकॉर्ड नहीं कर सकता। आप फिर भी ज़ोर से उत्तर बोलकर मुख्य विचार देख सकते हैं।',
    'hi-Latn': 'Yeh browser yahan audio record nahi kar sakta. Aap phir bhi zor se answer bolein, phir key ideas dekh sakte hain.',
  },
  micDenied: {
    en: 'Microphone permission was not granted. Your rehearsal can continue without recording.',
    hi: 'माइक्रोफ़ोन की अनुमति नहीं मिली। आप बिना रिकॉर्डिंग के अभ्यास जारी रख सकते हैं।',
    'hi-Latn': 'Microphone permission nahi mili. Aap bina recording ke practice jaari rakh sakte hain.',
  },
  micMissing: {
    en: 'No microphone was found. Your rehearsal can continue without recording.',
    hi: 'कोई माइक्रोफ़ोन नहीं मिला। आप बिना रिकॉर्डिंग के अभ्यास जारी रख सकते हैं।',
    'hi-Latn': 'Koi microphone nahi mila. Aap bina recording ke practice jaari rakh sakte hain.',
  },
  recordingStarted: { en: 'Recording started.', hi: 'रिकॉर्डिंग शुरू हुई।', 'hi-Latn': 'Recording shuru hui.' },
  recordingStopped: { en: 'Recording stopped. Listen back, or reveal the key ideas.', hi: 'रिकॉर्डिंग रुकी। सुनें, या मुख्य विचार देखें।', 'hi-Latn': 'Recording ruki. Sunein, ya key ideas dekhein.' },
  recordingFailed: { en: 'Recording could not start. You can still rehearse aloud without recording.', hi: 'रिकॉर्डिंग शुरू नहीं हो सकी। आप बिना रिकॉर्डिंग के ज़ोर से अभ्यास कर सकते हैं।', 'hi-Latn': 'Recording shuru nahi hui. Aap bina recording ke zor se practice kar sakte hain.' },
  listenBack: { en: 'Listen to your recording', hi: 'अपनी रिकॉर्डिंग सुनें', 'hi-Latn': 'Apni recording sunein' },
  revealKeyIdeas: { en: 'Reveal key ideas', hi: 'मुख्य विचार देखें', 'hi-Latn': 'Key ideas dekhein' },
  hideKeyIdeas: { en: 'Hide key ideas', hi: 'मुख्य विचार छिपाएँ', 'hi-Latn': 'Key ideas chhupayein' },
  keyIdeasHeading: { en: 'Key ideas', hi: 'मुख्य विचार', 'hi-Latn': 'Key ideas' },
  selfCheckNote: {
    en: 'Tick the ideas you actually said. This is a self-check, not an automated score.',
    hi: 'जो विचार आपने वास्तव में बोले, उन्हें चुनें। यह स्वयं की जाँच है, स्वचालित अंक नहीं।',
    'hi-Latn': 'Jo ideas aapne sach mein bole, unhe tick karein. Yeh self-check hai, automated score nahi.',
  },
  modelAnswer: { en: 'One strong answer', hi: 'एक अच्छा उत्तर', 'hi-Latn': 'Ek achha answer' },
  saveSelfCheck: { en: 'Save this self-check', hi: 'यह स्व-जाँच सहेजें', 'hi-Latn': 'Yeh self-check save karein' },
  savedSelfCheck: { en: 'Saved on this device: {c} of {t} key ideas checked.', hi: 'इस डिवाइस पर सहेजा गया: {t} में से {c} मुख्य विचार चुने।', 'hi-Latn': 'Is device par saved: {t} mein se {c} key ideas checked.' },
  checkedCount: { en: '{c} of {t} marked', hi: '{t} में से {c} चुने', 'hi-Latn': '{t} mein se {c} marked' },
  sourceRef: { en: 'Reference', hi: 'स्रोत', 'hi-Latn': 'Reference' },
};

function c(lang, key, vars = {}) {
  let value = COPY[key]?.[lang] ?? COPY[key]?.en ?? key;
  for (const [name, replacement] of Object.entries(vars)) {
    value = value.replaceAll(`{${name}}`, String(replacement));
  }
  return value;
}

const BOOK_NAMES = {
  'ncert-science-9': 'NCERT Science 9',
  'ncert-science-10': 'NCERT Science 10',
};

function sourceRefText(ref) {
  if (!ref) return '';
  const parts = [];
  if (ref.book_id) parts.push(BOOK_NAMES[ref.book_id] || String(ref.book_id).replace(/-/g, ' '));
  if (ref.section) parts.push(`§ ${ref.section}`);
  if (ref.example) parts.push(ref.example);
  return parts.join(' · ');
}

function n01Notice(lang, classLevel) {
  if (lang === 'hi') {
    return `ये अभ्यास प्रश्न ज़ीवोन द्वारा CBSE कक्षा ${classLevel} विज्ञान (भौतिकी खंड) के पेपर की शैली में लिखे गए हैं। ये CBSE के प्रश्न नहीं हैं। ज़ीवोन CBSE से संबद्ध नहीं है और CBSE इसका अनुमोदन नहीं करता।`;
  }
  return `These practice questions are written by Zivon in the style of the CBSE Class ${classLevel} Science (Physics section) paper. They are not CBSE questions. Zivon is not affiliated with or endorsed by CBSE.`;
}

function n05Notice(lang, email) {
  if (!email) return '';
  if (lang === 'hi') {
    return `यदि आप किसी कृति के अधिकार धारक हैं और आपको लगता है कि ज़ीवोन पर सामग्री आपके अधिकारों का उल्लंघन करती है, तो ${email} पर पृष्ठ का URL, प्रश्न और कृति से अपना संबंध लिखकर भेजें। हम 2 कार्य-दिवसों में पुष्टि देंगे और समीक्षा के दौरान उस प्रश्न को हटा देंगे या छिपा देंगे।`;
  }
  return `If you are a rights holder and believe content on Zivon infringes your rights, write to ${email} with the page URL, the question or item, and your relationship to the work. We will acknowledge within 2 working days and hide or remove the item while we review it.`;
}

const practiceCache = new Map();
const speakingCache = new Map();

async function cachedFetch(cache, relative) {
  if (!cache.has(relative)) {
    const promise = fetchJSON(relative).catch((error) => {
      cache.delete(relative);
      throw error;
    });
    cache.set(relative, promise);
  }
  return cache.get(relative);
}

function chaptersWithPacks(catalogue) {
  return PACK_CHAPTERS
    .map((chapterId) => (catalogue.topics || []).find((topic) => topic.chapter_id === chapterId))
    .filter(Boolean);
}

function pickEvenly(items, count) {
  if (count >= items.length) return [...items];
  if (count <= 0) return [];
  const result = [];
  const used = new Set();
  for (let i = 0; i < count; i += 1) {
    let index = Math.floor((i * items.length) / count);
    while (used.has(index) && index < items.length - 1) index += 1;
    if (used.has(index)) {
      let fallback = 0;
      while (used.has(fallback) && fallback < items.length) fallback += 1;
      index = fallback;
    }
    used.add(index);
    result.push(items[index]);
  }
  return result;
}

function normalizeNumber(value) {
  const cleaned = String(value ?? '').trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatNumber(value, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return n.toFixed(digits).replace(/\.?0+$/, '') || '0';
}

function difficultyKey(value) {
  return value === 'easy' || value === 'medium' || value === 'hard' ? value : 'medium';
}

function difficultyPill(lang, value) {
  return h('span', { class: `pill pill-${difficultyKey(value)}`, text: c(lang, difficultyKey(value)) });
}

function correctAnswerLabel(question) {
  if (question.type === 'numeric') {
    const unit = question.answer?.unit ? ` ${question.answer.unit}` : '';
    return `${formatNumber(question.answer?.value, 3)}${unit}`;
  }
  const index = Number(question.answer?.index);
  return question.options?.[index] ?? '—';
}

function answerText(question, given) {
  if (given == null || given === '') return c('en', 'notAnswered');
  if (question.type === 'numeric') {
    const unit = question.answer?.unit ? ` ${question.answer.unit}` : '';
    return `${formatNumber(given, 3)}${unit}`;
  }
  return question.options?.[Number(given)] ?? String(given);
}

export function practiceScreen({ catalogue, route }) {
  const topics = chaptersWithPacks(catalogue);
  const store = readStore();
  const requestedLang = route.query.get('lang');
  const state = {
    chapterId: topics.find((topic) => topic.chapter_id === route.query.get('chapter'))?.chapter_id || topics[0]?.chapter_id || '',
    lang: ['en', 'hi', 'hi-Latn'].includes(requestedLang) ? requestedLang : (['en', 'hi', 'hi-Latn'].includes(store.lang) ? store.lang : 'en'),
    count: '5',
  };
  let loadedPack = null;
  let loadSeq = 0;
  let session = null;
  let destroyed = false;
  let startRequested = false;

  const page = h('div', { class: 'page page-practice' });
  const header = h('header', { class: 'page-head' },
    h('p', { class: 'eyebrow', text: c(state.lang, 'practiceEyebrow') }),
    h('h1', { text: c(state.lang, 'practiceTitle') }),
    h('p', { class: 'page-lede', text: c(state.lang, 'practiceLede') }),
  );
  const heading = header.querySelector('h1');
  const eyebrow = header.querySelector('.eyebrow');
  const lede = header.querySelector('.page-lede');

  const noticeText = h('p', { class: 'compliance-notice' });
  const rightsText = h('p', { class: 'compliance-notice compliance-rights', hidden: true });
  const notice = h('section', { class: 'compliance-callout', 'aria-label': 'Compliance notice' }, noticeText, rightsText);

  if (!topics.length) {
    page.append(header, h('div', { class: 'empty-state' },
      h('h2', { text: 'No practice bank is available in this build.' }),
      h('p', { text: c(state.lang, 'bankNotPublished') }),
      h('a', { class: 'btn btn-primary', href: routeHref('catalogue') }, h('span', { text: c(state.lang, 'openChapter') })),
    ));
    return { element: page, cleanup() {} };
  }

  /* ---------- setup controls ---------- */
  const chapterSelect = h('select', { id: 'practice-chapter', class: 'select' });
  const chapterLabel = h('label', { for: 'practice-chapter', text: c(state.lang, 'chooseChapter') });
  const langGroup = h('div', { class: 'filter-group', role: 'group', 'aria-label': c(state.lang, 'language') });
  const langButtons = ['en', 'hi', 'hi-Latn'].map((locale) => {
    const button = h('button', {
      type: 'button', class: 'filter-chip filter-chip-quiet', 'aria-pressed': String(locale === state.lang),
      text: langName(locale),
    });
    button.addEventListener('click', () => {
      state.lang = locale;
      syncLangUI();
      refreshBank();
    });
    langGroup.append(button);
    return button;
  });
  const sizeGroup = h('fieldset', { class: 'segmented-field' });
  const sizeLegend = h('legend', { text: c(state.lang, 'setSize') });
  const sizeRadios = {};
  for (const value of ['5', '10', 'all']) {
    const id = `practice-size-${value}`;
    const input = h('input', { type: 'radio', name: 'practice-size', id, value, checked: state.count === value });
    input.addEventListener('change', () => { if (input.checked) state.count = value; });
    sizeRadios[value] = input;
    sizeGroup.append(input, h('label', { for: id, class: 'segment-label', text: c(state.lang, value === '5' ? 'quick5' : value === '10' ? 'tenQuestions' : 'fullBank') }));
  }
  sizeGroup.prepend(sizeLegend);

  const bankInfo = h('p', { class: 'bank-info', role: 'status', 'aria-live': 'polite' });
  const startBtn = h('button', { type: 'button', class: 'btn btn-primary btn-large', disabled: true });
  startBtn.innerHTML = `<span>${c(state.lang, 'startPractice')}</span>${icon('arrowRight', 18)}`;
  const retryBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: c(state.lang, 'retry'), hidden: true });
  const langNote = h('p', { class: 'form-hint', hidden: true });

  const setupPanel = h('section', { class: 'practice-setup card', 'aria-label': 'Set up practice' },
    h('div', { class: 'field' }, chapterLabel, chapterSelect),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: c(state.lang, 'language') }), langGroup),
    sizeGroup,
    langNote,
    h('div', { class: 'setup-foot' }, bankInfo, h('div', { class: 'setup-actions' }, retryBtn, startBtn)),
    h('p', { class: 'small-note', text: c(state.lang, 'noteDevice') }),
  );

  const sessionSlot = h('div', { class: 'practice-session' });
  const bankNote = h('p', { class: 'bank-note', text: c(state.lang, 'bankNotPublished') });

  page.append(header, notice, setupPanel, bankNote, sessionSlot);

  function updateStaticCopy() {
    eyebrow.textContent = c(state.lang, 'practiceEyebrow');
    heading.textContent = c(state.lang, 'practiceTitle');
    lede.textContent = c(state.lang, 'practiceLede');
    chapterLabel.textContent = c(state.lang, 'chooseChapter');
    sizeLegend.textContent = c(state.lang, 'setSize');
    langGroup.setAttribute('aria-label', c(state.lang, 'language'));
    for (const button of langButtons) {
      button.setAttribute('aria-pressed', String(button.textContent === langName(state.lang)));
    }
    sizeGroup.querySelector('label[for="practice-size-5"]').textContent = c(state.lang, 'quick5');
    sizeGroup.querySelector('label[for="practice-size-10"]').textContent = c(state.lang, 'tenQuestions');
    const fullLabel = sizeGroup.querySelector('label[for="practice-size-all"]');
    const baseCount = loadedPack ? new Set(loadedPack.questions.filter((q) => q.language === (loadedPackHasLanguage(loadedPack, state.lang) ? state.lang : 'en')).map((q) => q.base_item_id)).size : null;
    fullLabel.textContent = baseCount ? c(state.lang, 'fullBankN', { n: baseCount }) : c(state.lang, 'fullBank');
    startBtn.firstChild.textContent = c(state.lang, 'startPractice');
    retryBtn.textContent = c(state.lang, 'retry');
    bankNote.textContent = c(state.lang, 'bankNotPublished');
    setupPanel.querySelector('.small-note').textContent = c(state.lang, 'noteDevice');
    chapterSelect.replaceChildren(...topics.map((topic) => h('option', {
      value: topic.chapter_id,
      selected: topic.chapter_id === state.chapterId,
      text: `Class ${topic.class} · ${topicTitle(topic, state.lang)}`,
    })));
    updateNotice();
  }

  function updateNotice() {
    const topic = topics.find((item) => item.chapter_id === state.chapterId);
    noticeText.textContent = n01Notice(state.lang, topic?.class || 10);
    const email = apiConfig()?.complianceEmail;
    const n05 = n05Notice(state.lang, email);
    rightsText.hidden = !n05;
    rightsText.textContent = n05;
  }

  function syncLangUI() {
    updateStaticCopy();
  }

  function loadedPackHasLanguage(pack, lang) {
    return Boolean(pack?.questions?.some((question) => question.language === lang));
  }

  function bankQuestions(pack, lang) {
    const inLang = pack.questions.filter((question) => question.language === lang);
    if (inLang.length) return { items: inLang, langUsed: lang, fallback: false };
    const english = pack.questions.filter((question) => question.language === 'en');
    return { items: english, langUsed: 'en', fallback: true };
  }

  function updateSizeAvailability(poolSize) {
    sizeRadios['10'].disabled = poolSize < 10;
    const tenLabel = sizeGroup.querySelector('label[for="practice-size-10"]');
    if (tenLabel) tenLabel.classList.toggle('is-disabled', poolSize < 10);
    if (state.count === '10' && poolSize < 10) {
      state.count = '5';
      sizeRadios['5'].checked = true;
    }
    if (state.count !== 'all' && Number(state.count) > poolSize) {
      state.count = '5';
      sizeRadios['5'].checked = true;
    }
    const fullLabel = sizeGroup.querySelector('label[for="practice-size-all"]');
    if (fullLabel) fullLabel.textContent = c(state.lang, 'fullBankN', { n: poolSize });
  }

  async function refreshBank() {
    if (destroyed) return;
    const token = ++loadSeq;
    loadedPack = null;
    startBtn.disabled = true;
    retryBtn.hidden = true;
    langNote.hidden = true;
    bankInfo.textContent = c(state.lang, 'loadingBank');
    updateNotice();
    try {
      const pack = await cachedFetch(practiceCache, `practice/packs/${state.chapterId}/questions.json`);
      if (destroyed || token !== loadSeq) return;
      loadedPack = pack;
      const { items, langUsed, fallback } = bankQuestions(pack, state.lang);
      const baseCount = new Set(items.map((question) => question.base_item_id)).size;
      updateSizeAvailability(baseCount);
      bankInfo.textContent = c(state.lang, 'bankSummary', { n: baseCount, lang: langName(langUsed) });
      if (fallback) {
        langNote.hidden = false;
        langNote.textContent = c(state.lang, 'fallbackNotice', { lang: langName(state.lang) });
      }
      startBtn.disabled = baseCount === 0;
      if (baseCount === 0) bankInfo.textContent = c(state.lang, 'noAnswer');
    } catch (_error) {
      if (destroyed || token !== loadSeq) return;
      bankInfo.textContent = c(state.lang, 'bankLoadError');
      retryBtn.hidden = false;
    }
  }

  chapterSelect.addEventListener('change', () => {
    state.chapterId = chapterSelect.value;
    refreshBank();
  });
  retryBtn.addEventListener('click', () => refreshBank());
  startBtn.addEventListener('click', () => {
    if (!loadedPack) return;
    startRequested = true;
    const { items, langUsed, fallback } = bankQuestions(loadedPack, state.lang);
    const baseOrder = [...new Set(items.map((question) => question.base_item_id))];
    if (!baseOrder.length) return;
    const selectedBase = pickEvenly(baseOrder, state.count === 'all' ? baseOrder.length : Math.min(Number(state.count), baseOrder.length));
    const pool = selectedBase.map((baseId) => items.find((question) => question.base_item_id === baseId)).filter(Boolean);
    const topic = topics.find((item) => item.chapter_id === state.chapterId);
    session = {
      chapterId: state.chapterId,
      topic,
      lang: langUsed,
      requestedLang: state.lang,
      fallback,
      pool,
      index: 0,
      correct: 0,
      results: [],
    };
    setupPanel.hidden = true;
    bankNote.hidden = true;
    renderQuestion();
  });

  const reduceMotion = () => readStore().ui.reduceMotion === 'reduce' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function scrollToSessionTop() {
    sessionSlot.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  function renderQuestion() {
    sessionSlot.replaceChildren();
    const { pool, index, lang } = session;
    const question = pool[index];
    const qType = question.type === 'numeric' ? 'numeric' : question.type === 'assertion_reason' ? 'assertion_reason' : 'mcq';
    const answered = false;
    let submitBtn;
    let inputs = [];
    let optionRows = [];
    const feedbackSlot = h('div', { class: 'practice-feedback-slot' });

    const qHead = h('div', { class: 'practice-q-head' },
      h('div', { class: 'practice-q-meta' },
        h('span', { class: 'pill pill-neutral', text: c(lang, qType === 'numeric' ? 'numericAnswer' : qType === 'assertion_reason' ? 'assertionReason' : 'chooseOne') }),
        difficultyPill(lang, question.difficulty),
      ),
      h('span', { class: 'practice-counter', text: c(lang, 'questionOf', { a: index + 1, b: pool.length }) }),
    );
    const progress = h('div', { class: 'session-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(pool.length), 'aria-valuenow': String(index), 'aria-label': c(lang, 'questionOf', { a: index + 1, b: pool.length }) },
      h('span', { class: 'session-progress-fill', style: `width:${((index) / pool.length) * 100}%` }),
    );

    const prompt = h('h2', { class: 'practice-prompt', tabindex: '-1', text: question.prompt });
    const card = h('article', { class: 'practice-question card', lang });

    if (qType === 'numeric') {
      const inputId = `practice-answer-${question.question_id}`;
      const input = h('input', {
        type: 'text', id: inputId, class: 'numeric-input', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
        'aria-describedby': `${inputId}-hint`,
      });
      inputs.push(input);
      const field = h('div', { class: 'field numeric-field' },
        h('label', { for: inputId, text: c(lang, 'yourAnswer') }),
        input,
        h('p', { class: 'field-hint', id: `${inputId}-hint`, text: c(lang, 'enterNumber') }),
      );
      card.append(prompt, field);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          submitBtn?.click();
        }
      });
    } else {
      const groupName = `practice-${question.question_id}`;
      const fieldset = h('fieldset', { class: 'check-options' },
        h('legend', { class: 'sr-only', text: question.prompt }),
        ...(question.options || []).map((option, optionIndex) => {
          const inputId = `${groupName}-${optionIndex}`;
          const input = h('input', { type: 'radio', name: groupName, id: inputId, value: String(optionIndex) });
          inputs.push(input);
          const row = h('label', { class: 'option-row', for: inputId },
            input,
            h('span', { class: 'option-radio', 'aria-hidden': 'true' }),
            h('span', { class: 'option-letter', text: String.fromCharCode(65 + optionIndex) }),
            h('span', { class: 'option-text', text: option }),
          );
          optionRows.push({ input, row, optionIndex });
          return row;
        }),
      );
      fieldset.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          submitBtn?.click();
        }
      });
      card.append(prompt, fieldset);
    }

    const feedback = h('div', { class: 'practice-feedback' });
    submitBtn = h('button', { type: 'button', class: 'btn btn-primary', text: c(lang, 'submitAnswer') });
    const actionRow = h('div', { class: 'practice-actions' }, submitBtn);
    feedbackSlot.append(feedback);
    card.append(actionRow, feedbackSlot);

    const top = h('div', { class: 'practice-top' }, qHead, progress);
    sessionSlot.append(h('div', { class: 'practice-stage' }, top, card));
    prompt.focus({ preventScroll: true });

    const finishQuestion = (given, correct) => {
      for (const input of inputs) input.disabled = true;
      submitBtn.hidden = true;
      if (qType !== 'numeric') {
        for (const { row, optionIndex } of optionRows) {
          if (optionIndex === Number(question.answer?.index)) row.classList.add('is-correct');
          if (optionIndex === Number(given) && !correct) row.classList.add('is-wrong');
        }
      }
      session.results.push({ question, given, correct });
      if (correct) session.correct += 1;

      const correctLabel = correctAnswerLabel(question);
      const feedbackCard = h('div', { class: `feedback-card ${correct ? 'is-correct' : 'is-wrong'}`, tabindex: '-1' },
        h('div', { class: 'feedback-head' },
          h('span', { class: 'feedback-mark', 'aria-hidden': 'true', html: icon(correct ? 'check' : 'info', 18) }),
          h('h3', { text: c(lang, correct ? 'correctHeading' : 'wrongHeading') }),
        ),
        !correct ? h('p', { class: 'your-answer' }, h('strong', { text: `${c(lang, 'yourAnswer')}: ` }), h('span', { text: answerText(question, given) })) : null,
        h('p', { class: 'correct-answer' }, h('strong', { text: `${c(lang, 'correctAnswer')}: ` }), h('span', { text: correctLabel })),
        question.explanation ? h('div', { class: 'feedback-explanation' }, h('h4', { text: c(lang, 'explanation') }), h('p', { text: question.explanation })) : null,
        !correct && question.misconception ? h('div', { class: 'feedback-misconception' }, h('h4', { text: c(lang, 'misconception') }), h('p', { text: question.misconception })) : null,
        sourceRefText(question.source_ref) ? h('p', { class: 'feedback-source' }, h('strong', { text: `${c(lang, 'source')}: ` }), h('span', { text: sourceRefText(question.source_ref) })) : null,
      );
      const nextBtn = h('button', { type: 'button', class: 'btn btn-primary' },
        h('span', { text: c(lang, index === pool.length - 1 ? 'finishSet' : 'nextQuestion') }),
        h('span', { html: icon('arrowRight', 17) }),
      );
      nextBtn.addEventListener('click', () => {
        if (index === pool.length - 1) {
          showSummary();
        } else {
          session.index += 1;
          renderQuestion();
          scrollToSessionTop();
        }
      });
      feedbackSlot.replaceChildren(feedbackCard, h('div', { class: 'practice-actions' }, nextBtn));
      feedbackCard.focus({ preventScroll: true });
      feedbackCard.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' });
    };

    submitBtn.addEventListener('click', () => {
      if (qType === 'numeric') {
        const parsed = normalizeNumber(inputs[0].value);
        if (parsed == null) {
          feedback.replaceChildren(h('p', { class: 'form-status is-error', text: c(lang, 'enterNumber') }));
          inputs[0].focus();
          return;
        }
        const expected = Number(question.answer?.value);
        const tolerance = Number.isFinite(Number(question.answer?.tolerance)) ? Math.abs(Number(question.answer.tolerance)) : 0.001;
        finishQuestion(parsed, Math.abs(parsed - expected) <= tolerance + 1e-9);
      } else {
        const picked = inputs.find((input) => input.checked);
        if (!picked) {
          feedback.replaceChildren(h('p', { class: 'form-status is-error', text: c(lang, 'pickAnswer') }));
          return;
        }
        const selected = Number(picked.value);
        finishQuestion(selected, selected === Number(question.answer?.index));
      }
    });
  }

  function showSummary() {
    const { topic, chapterId, lang, pool, correct, results } = session;
    const total = pool.length;
    updateStore((storeState) => {
      const history = Array.isArray(storeState.practice?.history) ? storeState.practice.history : [];
      history.unshift({
        chapterId, lang, correct, total, at: new Date().toISOString(),
      });
      storeState.practice = { ...(storeState.practice || {}), history: history.slice(0, 20) };
    });
    const summary = h('section', { class: 'practice-summary card', 'aria-labelledby': 'practice-summary-title' },
      h('p', { class: 'eyebrow', text: c(lang, 'practiceEyebrow') }),
      h('h2', { id: 'practice-summary-title', tabindex: '-1', text: c(lang, 'summaryTitle') }),
      h('p', { class: 'summary-score', text: c(lang, 'summaryScore', { c: correct, t: total }) }),
      h('p', { class: 'small-note', text: c(lang, 'summaryNote') }),
      h('div', { class: 'summary-actions' },
        h('button', { type: 'button', class: 'btn btn-primary', text: c(lang, 'again'), onclick: resetToSetup }),
        (() => { const [courseId, slug] = [topic?.course_id || chapterId.split('-').slice(0, 2).join('-'), topic ? String(topic.href).split('/')[2] : chapterId.replace(/^class-\d+-/, '')]; return h('a', { class: 'btn btn-quiet', href: routeHref(`lesson/${courseId}/${slug}`, { lang }) }, h('span', { text: c(lang, 'openChapter') })); })(),
        h('a', { class: 'btn btn-quiet', href: routeHref('progress') }, h('span', { text: c(lang, 'localProgress') })),
      ),
      h('h3', { text: c(lang, 'reviewHeading') }),
      h('ol', { class: 'review-list' }, ...results.map(({ question, given, correct: ok }, i) => h('li', { class: `review-item ${ok ? 'is-correct' : 'is-wrong'}` },
        h('div', { class: 'review-head' },
          h('span', { class: 'review-number', text: String(i + 1).padStart(2, '0') }),
          h('span', { class: `pill ${ok ? 'pill-good' : 'pill-bad'}`, text: ok ? c(lang, 'correctHeading') : c(lang, 'wrongHeading') }),
        ),
        h('p', { class: 'review-prompt', text: question.prompt }),
        !ok ? h('p', { class: 'review-line' }, h('strong', { text: `${c(lang, 'yourAnswer')}: ` }), h('span', { text: answerText(question, given) })) : null,
        h('p', { class: 'review-line' }, h('strong', { text: `${c(lang, 'correctAnswer')}: ` }), h('span', { text: correctAnswerLabel(question) })),
        question.explanation ? h('details', { class: 'review-details' }, h('summary', { text: c(lang, 'explanation') }), h('p', { text: question.explanation })) : null,
      ))),
    );
    sessionSlot.replaceChildren(summary);
    summary.querySelector('h2')?.focus({ preventScroll: true });
    scrollToSessionTop();
  }

  function resetToSetup() {
    session = null;
    sessionSlot.replaceChildren();
    setupPanel.hidden = false;
    bankNote.hidden = false;
    setupPanel.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
    if (loadedPack) refreshBank();
  }

  updateStaticCopy();
  refreshBank();

  return {
    element: page,
    cleanup() {
      destroyed = true;
      loadSeq += 1;
    },
  };
}

/* ======================================================================
   Speaking rehearsal
   ====================================================================== */

export function speakingScreen({ catalogue, route }) {
  const topics = chaptersWithPacks(catalogue);
  const store = readStore();
  const requestedLang = route.query.get('lang');
  const state = {
    chapterId: topics.find((topic) => topic.chapter_id === route.query.get('chapter'))?.chapter_id || topics[0]?.chapter_id || '',
    lang: ['en', 'hi', 'hi-Latn'].includes(requestedLang) ? requestedLang : (['en', 'hi', 'hi-Latn'].includes(store.lang) ? store.lang : 'en'),
    promptIndex: 0,
  };
  let loadedPack = null;
  let prompts = [];
  let langUsed = state.lang;
  let loadSeq = 0;
  let destroyed = false;
  let recorder = null;
  let stream = null;
  let chunks = [];
  let blobUrl = null;
  let timerId = 0;
  let startedAt = 0;
  let recording = false;
  let revealed = false;
  let checked = new Set();
  let currentPrompt = null;

  const reduceMotion = () => readStore().ui.reduceMotion === 'reduce' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const page = h('div', { class: 'page page-speaking' });
  const header = h('header', { class: 'page-head' });
  const eyebrow = h('p', { class: 'eyebrow', text: c(state.lang, 'speakEyebrow') });
  const heading = h('h1', { text: c(state.lang, 'speakTitle') });
  const lede = h('p', { class: 'page-lede', text: c(state.lang, 'speakLede') });
  header.append(eyebrow, heading, lede);

  if (!topics.length) {
    page.append(header, h('div', { class: 'empty-state' },
      h('h2', { text: 'No speaking prompts are available in this build.' }),
      h('a', { class: 'btn btn-primary', href: routeHref('catalogue') }, h('span', { text: c(state.lang, 'openChapter') })),
    ));
    return { element: page, cleanup() {} };
  }

  const chapterSelect = h('select', { id: 'speaking-chapter', class: 'select' });
  const chapterLabel = h('label', { for: 'speaking-chapter', text: c(state.lang, 'chooseChapter') });
  const langGroup = h('div', { class: 'filter-group', role: 'group', 'aria-label': c(state.lang, 'language') });
  const langButtons = ['en', 'hi', 'hi-Latn'].map((locale) => {
    const button = h('button', {
      type: 'button', class: 'filter-chip filter-chip-quiet', 'aria-pressed': String(locale === state.lang), text: langName(locale),
    });
    button.addEventListener('click', () => {
      state.lang = locale;
      updateStaticCopy();
      refreshPrompts(true);
    });
    langGroup.append(button);
    return button;
  });

  const promptSelect = h('select', { id: 'speaking-prompt', class: 'select' });
  const promptLabel = h('label', { for: 'speaking-prompt', text: c(state.lang, 'choosePrompt') });
  const bankInfo = h('p', { class: 'bank-info', role: 'status', 'aria-live': 'polite' });
  const retryBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: c(state.lang, 'retry'), hidden: true });
  const setupCard = h('section', { class: 'practice-setup card', 'aria-label': 'Choose a speaking prompt' },
    h('div', { class: 'setup-columns' },
      h('div', { class: 'field' }, chapterLabel, chapterSelect),
      h('div', { class: 'field' }, h('span', { class: 'field-label', text: c(state.lang, 'language') }), langGroup),
      h('div', { class: 'field' }, promptLabel, promptSelect),
    ),
    h('div', { class: 'setup-foot' }, bankInfo, retryBtn),
  );

  const stage = h('div', { class: 'speaking-stage' });

  const recordingNotice = h('p', { class: 'small-note recording-note', text: c(state.lang, 'recordingNote') });
  page.append(header, recordingNotice, setupCard, stage);

  function updateStaticCopy() {
    eyebrow.textContent = c(state.lang, 'speakEyebrow');
    heading.textContent = c(state.lang, 'speakTitle');
    lede.textContent = c(state.lang, 'speakLede');
    chapterLabel.textContent = c(state.lang, 'chooseChapter');
    promptLabel.textContent = c(state.lang, 'choosePrompt');
    recordingNotice.textContent = c(state.lang, 'recordingNote');
    langGroup.setAttribute('aria-label', c(state.lang, 'language'));
    for (const button of langButtons) button.setAttribute('aria-pressed', String(button.textContent === langName(state.lang)));
    retryBtn.textContent = c(state.lang, 'retry');
    chapterSelect.replaceChildren(...topics.map((topic) => h('option', {
      value: topic.chapter_id,
      selected: topic.chapter_id === state.chapterId,
      text: `Class ${topic.class} · ${topicTitle(topic, state.lang)}`,
    })));
  }

  function cleanupRecording(revoke = true) {
    window.clearInterval(timerId);
    timerId = 0;
    if (recorder) {
      try {
        if (recorder.state !== 'inactive') {
          recorder.onstop = null;
          recorder.stop();
        }
      } catch (_error) { /* no-op */ }
      recorder = null;
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        try { track.stop(); } catch (_error) { /* no-op */ }
      }
      stream = null;
    }
    if (revoke && blobUrl) {
      URL.revokeObjectURL(blobUrl);
      blobUrl = null;
    }
    recording = false;
    chunks = [];
  }

  function promptPool(pack, lang) {
    const inLang = (pack.prompts || []).filter((prompt) => prompt.language === lang);
    if (inLang.length) return { items: inLang, langUsed: lang, fallback: false };
    return { items: (pack.prompts || []).filter((prompt) => prompt.language === 'en'), langUsed: 'en', fallback: true };
  }

  async function refreshPrompts(resetIndex = false) {
    if (destroyed) return;
    const token = ++loadSeq;
    loadedPack = null;
    prompts = [];
    bankInfo.textContent = c(state.lang, 'loadingBank');
    retryBtn.hidden = true;
    promptSelect.disabled = true;
    clearStage();
    try {
      const pack = await cachedFetch(speakingCache, `practice/packs/${state.chapterId}/speaking.json`);
      if (destroyed || token !== loadSeq) return;
      loadedPack = pack;
      const pool = promptPool(pack, state.lang);
      prompts = pool.items;
      langUsed = pool.langUsed;
      if (resetIndex) state.promptIndex = 0;
      if (state.promptIndex >= prompts.length) state.promptIndex = 0;
      promptSelect.disabled = prompts.length === 0;
      promptSelect.replaceChildren(...prompts.map((prompt, index) => {
        const short = String(prompt.prompt || '').replace(/\s+/g, ' ').slice(0, 72);
        return h('option', { value: String(index), selected: index === state.promptIndex, text: `${c(langUsed, 'promptN', { n: index + 1 })} — ${short}${short.length >= 72 ? '…' : ''}` });
      }));
      bankInfo.textContent = pool.fallback
        ? c(state.lang, 'fallbackNotice', { lang: langName(state.lang) })
        : `${prompts.length} ${state.lang === 'hi' ? 'प्रॉम्प्ट' : 'prompts'} · ${langName(langUsed)}`;
      renderPrompt();
    } catch (_error) {
      if (destroyed || token !== loadSeq) return;
      bankInfo.textContent = c(state.lang, 'bankLoadError');
      retryBtn.hidden = false;
    }
  }

  function clearStage() {
    cleanupRecording();
    revealed = false;
    checked = new Set();
    currentPrompt = null;
    stage.replaceChildren();
  }

  chapterSelect.addEventListener('change', () => {
    state.chapterId = chapterSelect.value;
    state.promptIndex = 0;
    refreshPrompts(true);
  });
  promptSelect.addEventListener('change', () => {
    state.promptIndex = Number(promptSelect.value);
    clearStage();
    renderPrompt();
  });
  retryBtn.addEventListener('click', () => refreshPrompts(false));

  function renderPrompt() {
    clearStage();
    currentPrompt = prompts[state.promptIndex];
    if (!currentPrompt) return;
    const maxSeconds = Number(currentPrompt.thresholds?.max_duration_s) || 45;
    const promptText = currentPrompt.prompt || '';
    const trigger = h('button', { type: 'button', class: 'btn btn-primary btn-large' },
      h('span', { html: icon('mic', 18) }), h('span', { text: c(langUsed, 'startRecording') }),
    );
    const stopTrigger = h('button', { type: 'button', class: 'btn btn-danger', hidden: true, text: c(langUsed, 'stopRecording') });
    const timerText = h('span', { class: 'record-timer', role: 'timer', text: `0:00 / 0:${String(maxSeconds).padStart(2, '0')}` });
    const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const playback = h('div', { class: 'record-playback', hidden: true });
    const unsupported = !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined';
    if (unsupported) {
      trigger.disabled = true;
      status.textContent = c(langUsed, 'recordUnsupported');
    }

    const revealBtn = h('button', { type: 'button', class: 'btn btn-quiet', text: c(langUsed, 'revealKeyIdeas') });
    const revealPanel = h('div', { class: 'reveal-panel', hidden: true });

    const promptCard = h('article', { class: 'speaking-prompt card', lang: langUsed },
      h('div', { class: 'speaking-prompt-head' },
        h('p', { class: 'card-kicker', text: `Class ${currentPrompt.class_level || ''} · ${langName(langUsed)}` }),
        h('span', { class: 'pill pill-neutral', text: c(langUsed, 'speakFor', { n: maxSeconds }) }),
      ),
      h('h2', { class: 'speaking-prompt-text', text: promptText }),
      h('div', { class: 'record-controls' }, trigger, stopTrigger, timerText),
      status,
      playback,
    );

    const stopRecording = () => {
      if (!recorder) return;
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch (_error) { /* no-op */ }
    };

    trigger.addEventListener('click', async () => {
      if (unsupported || recording) return;
      status.textContent = '';
      playback.hidden = true;
      revealPanel.hidden = true;
      revealed = false;
      cleanupRecording();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (destroyed) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
        const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type));
        recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        chunks = [];
        recorder.ondataavailable = (event) => { if (event.data && event.data.size > 0) chunks.push(event.data); };
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: recorder?.mimeType || 'audio/webm' });
          const elapsedSeconds = Math.min(maxSeconds, Math.round((Date.now() - startedAt) / 1000));
          cleanupRecording(false);
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          blobUrl = URL.createObjectURL(blob);
          trigger.hidden = false;
          trigger.innerHTML = `<span>${icon('mic', 18)}</span><span>${c(langUsed, 'recordAgain')}</span>`;
          stopTrigger.hidden = true;
          timerText.textContent = `0:${String(elapsedSeconds).padStart(2, '0')} / 0:${String(maxSeconds).padStart(2, '0')}`;
          playback.hidden = false;
          playback.replaceChildren(
            h('p', { class: 'playback-label', text: c(langUsed, 'listenBack') }),
            h('audio', { controls: true, src: blobUrl, preload: 'metadata' }),
          );
          status.textContent = c(langUsed, 'recordingStopped');
        };
        recorder.onerror = () => {
          status.textContent = c(langUsed, 'recordingFailed');
          cleanupRecording();
          trigger.hidden = false;
          stopTrigger.hidden = true;
        };
        recorder.start();
        recording = true;
        startedAt = Date.now();
        trigger.hidden = true;
        stopTrigger.hidden = false;
        status.textContent = c(langUsed, 'recordingStarted');
        timerText.textContent = `0:00 / 0:${String(maxSeconds).padStart(2, '0')}`;
        timerId = window.setInterval(() => {
          const elapsed = (Date.now() - startedAt) / 1000;
          const shown = Math.min(maxSeconds, elapsed);
          timerText.textContent = `0:${String(Math.floor(shown)).padStart(2, '0')} / 0:${String(maxSeconds).padStart(2, '0')}`;
          if (elapsed >= maxSeconds) stopRecording();
        }, 250);
      } catch (error) {
        cleanupRecording();
        trigger.hidden = false;
        stopTrigger.hidden = true;
        if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') status.textContent = c(langUsed, 'micDenied');
        else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') status.textContent = c(langUsed, 'micMissing');
        else status.textContent = c(langUsed, 'recordingFailed');
      }
    });
    stopTrigger.addEventListener('click', stopRecording);

    revealBtn.addEventListener('click', () => {
      if (recording) stopRecording();
      revealed = !revealed;
      revealPanel.hidden = !revealed;
      revealBtn.textContent = c(langUsed, revealed ? 'hideKeyIdeas' : 'revealKeyIdeas');
      if (revealed) {
        checked = new Set();
        renderKeyIdeas();
        revealPanel.querySelector('h3')?.focus();
      }
    });

    const selfCheckStatus = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
    const countText = h('span', { class: 'checked-count', 'aria-live': 'polite' });
    const keyIdeasList = h('ul', { class: 'key-ideas' });
    const ideas = Array.isArray(currentPrompt.key_ideas) ? currentPrompt.key_ideas : [];

    const updateCheckedCount = () => {
      countText.textContent = c(langUsed, 'checkedCount', { c: checked.size, t: ideas.length });
      for (const checkbox of keyIdeasList.querySelectorAll('input[type="checkbox"]')) {
        checkbox.closest('label')?.classList.toggle('is-checked', checkbox.checked);
      }
    };
    const renderKeyIdeas = () => {
      keyIdeasList.replaceChildren(...ideas.map((idea, index) => {
        const id = `key-idea-${state.promptIndex}-${index}`;
        const input = h('input', { type: 'checkbox', id, value: String(index) });
        input.addEventListener('change', () => {
          if (input.checked) checked.add(index); else checked.delete(index);
          updateCheckedCount();
        });
        return h('li', {}, h('label', { class: 'key-idea', for: id }, input, h('span', { class: 'option-check', 'aria-hidden': 'true' }), h('span', { text: idea.text || '' })));
      }));
      updateCheckedCount();
    };

    const saveBtn = h('button', { type: 'button', class: 'btn btn-primary', text: c(langUsed, 'saveSelfCheck') });
    saveBtn.addEventListener('click', () => {
      updateStore((storeState) => {
        const history = Array.isArray(storeState.speaking?.history) ? storeState.speaking.history : [];
        history.unshift({
          chapterId: state.chapterId,
          promptId: currentPrompt.prompt_id,
          lang: langUsed,
          checked: checked.size,
          total: ideas.length,
          at: new Date().toISOString(),
        });
        storeState.speaking = { ...(storeState.speaking || {}), history: history.slice(0, 20) };
      });
      selfCheckStatus.textContent = c(langUsed, 'savedSelfCheck', { c: checked.size, t: ideas.length });
    });

    const source = sourceRefText(currentPrompt.model_answer_source);
    revealPanel.append(
      h('div', { class: 'reveal-head' },
        h('h3', { tabindex: '-1', text: c(langUsed, 'keyIdeasHeading') }),
        countText,
      ),
      h('p', { class: 'small-note', text: c(langUsed, 'selfCheckNote') }),
      keyIdeasList,
      h('div', { class: 'reveal-actions' }, saveBtn),
      selfCheckStatus,
      currentPrompt.model_answer ? h('details', { class: 'model-answer' },
        h('summary', { text: c(langUsed, 'modelAnswer') }),
        h('p', { text: currentPrompt.model_answer }),
        source ? h('p', { class: 'feedback-source' }, h('strong', { text: `${c(langUsed, 'sourceRef')}: ` }), h('span', { text: source })) : null,
      ) : null,
    );

    stage.replaceChildren(promptCard, h('div', { class: 'speaking-tools' }, revealBtn, revealPanel));
    if (revealed) {
      revealPanel.hidden = false;
      revealBtn.textContent = c(langUsed, 'hideKeyIdeas');
      renderKeyIdeas();
    }
  }

  updateStaticCopy();
  refreshPrompts(true);

  return {
    element: page,
    cleanup() {
      destroyed = true;
      loadSeq += 1;
      cleanupRecording();
    },
  };
}
