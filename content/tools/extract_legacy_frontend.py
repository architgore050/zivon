"""One-shot extraction of content that lived only inside the legacy
frontend HTML pages, run before the presentation layer was deleted.

Outputs (all committed):
  content/lessons/<course>/<topic>/<locale>.json  rendered lesson payload
  content/site/<slug>.json                       static marketing/legal pages
  content/diagrams/...                          every inline SVG diagram
  content/extraction-report.json               per-page verification counters

It never mutates the source tree.
"""
from __future__ import annotations
import glob, json, os, re, sys
from lxml import html as LH

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)

def norm(s):
    return re.sub(r'\s+', ' ', s or '').strip()

def flat(o, p=''):
    if isinstance(o, dict):
        for k, v in o.items(): yield from flat(v, f'{p}.{k}' if p else k)
    elif isinstance(o, list):
        for i, v in enumerate(o): yield from flat(v, f'{p}.{i}')
    else: yield p

def i18n_pool(locale):
    pool = {}
    for d in glob.glob('frontend/courses/*/*'):
        f = os.path.join(d, 'i18n', f'{locale}.json')
        if not os.path.exists(f): continue
        data = json.load(open(f, encoding='utf-8'))
        for k in ('strings', 'ui_strings', 'sim_strings'):
            if k in data:
                for kk in flat(data[k]):
                    pool.setdefault(kk, f'{d}:{k}')
        for k in ('blocks', 'lesson'):
            if k in data:
                for kk in flat(data[k]):
                    pool.setdefault(kk, f'{d}:{k}')
    return pool

report = {'lessons': {}, 'site_pages': {}, 'diagrams_total': 0}
pool = i18n_pool('en')

# ---- course lesson pages (all locales) ----
for f in sorted(glob.glob('frontend/courses/*/*/index.html') + glob.glob('frontend/courses/*/*/*/index.html')):
    topic_dir = os.path.dirname(f)
    parts = topic_dir.split(os.sep)  # frontend/courses/<course>/<topic>
    course, topic = parts[2], parts[3]
    locale = 'en'
    if os.path.basename(topic_dir) in ('hi', 'hi-Latn'):
        locale = os.path.basename(topic_dir); topic = parts[3]; topic_dir = os.path.dirname(topic_dir)
    doc = LH.parse(f).getroot()
    main = doc.find('.//main')
    if main is None: continue
    title = norm((doc.find('.//h1').text_content() if doc.find('.//h1') is not None else ''))
    kicker = norm((doc.find('.//*[@class="zn-kicker"]').text_content() if doc.find('.//*[@class="zn-kicker"]') is not None else ''))
    i18n_rendered, untagged, blocks, sections = {}, [], [], {}
    for el in main.iter():
        tag = el.tag if isinstance(el.tag, str) else ''
        in_svg = False
        _a = el
        while _a is not None:
            if isinstance(_a.tag, str) and _a.tag.split('}')[-1] == 'svg':
                in_svg = True; break
            _a = _a.getparent()
        if in_svg:
            continue
        k = el.get('data-i18n')
        if k:
            i18n_rendered.setdefault(k, norm(el.text_content()))
        if el.get('data-block-type') or re.fullmatch(r'b-\d+', el.get('id') or ''):
            sec = el.getparent()
            while sec is not None and not sec.get('data-section-id'):
                sec = sec.getparent()
            sid = sec.get('data-section-id') if sec is not None else None
            sections.setdefault(sid or '_head', {'id': sid, 'concept_id': sec.get('data-concept-id') if sec is not None else None, 'blocks': []})
            sections[sid or '_head']['blocks'].append({
                'id': el.get('id'), 'type': el.get('data-block-type'),
                'concept_id': el.get('data-concept-id'),
                'element_id': el.get('data-element-id'),
                'text': norm(el.text_content()),
            })
    # untagged text (outside svg, outside data-i18n subtrees)
    for el in main.iter():
        in_svg = False
        _a = el
        while _a is not None:
            if isinstance(_a.tag, str) and _a.tag.split('}')[-1] == 'svg':
                in_svg = True; break
            _a = _a.getparent()
        if in_svg: continue
        anc = el
        tagged = False
        while anc is not None:
            if anc.get('data-i18n'): tagged = True; break
            anc = anc.getparent()
        if tagged: continue
        if el.text and el.text.strip(): untagged.append(norm(el.text))
        if el.tail and el.tail.strip(): untagged.append(norm(el.tail))
    # svg extraction
    svgs = [e for e in doc.iter() if isinstance(e.tag, str) and e.tag.split('}')[-1] == 'svg']
    diag_dir = os.path.join('content', 'diagrams', course, topic, locale)
    os.makedirs(diag_dir, exist_ok=True)
    diag_files = []
    for i, svg in enumerate(svgs):
        anc = svg.getparent(); bid = None
        while anc is not None:
            if anc.get('id'): bid = anc.get('id'); break
            anc = anc.getparent()
        name = f'{bid or "diagram"}-{i:02d}.svg'
        with open(os.path.join(diag_dir, name), 'w', encoding='utf-8') as fh:
            fh.write(LH.tostring(svg, encoding='unicode'))
        diag_files.append(os.path.join(diag_dir, name))
    out = {
        'lesson': {'course_id': course, 'topic_slug': topic},
        'locale': locale,
        'source_html': f,
        'title': title, 'kicker': kicker,
        'sections': list(sections.values()),
        'i18n_rendered': i18n_rendered,
        'untagged_text': untagged,
        'diagrams': diag_files,
    }
    dst = os.path.join('content', 'lessons', course, topic)
    os.makedirs(dst, exist_ok=True)
    with open(os.path.join(dst, f'{locale}.json'), 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    missing = [k for k in i18n_rendered if k not in pool]
    report['lessons'][f] = {
        'locale': locale, 'i18n_keys': len(i18n_rendered),
        'i18n_keys_missing_from_en_pool': missing,
        'blocks': sum(len(s['blocks']) for s in sections.values()),
        'diagrams': len(diag_files), 'untagged_text_nodes': len(untagged),
        'untagged_non_svg': [t for t in untagged if t != kicker],
    }
    report['diagrams_total'] += len(diag_files)

# ---- static site pages ----
for f in sorted(glob.glob('frontend/**/*.html', recursive=True)):
    if '/courses/' in f or '/_dock-examples/' in f: continue
    doc = LH.parse(f).getroot()
    main = doc.find('.//main')
    if main is None: main = doc.find('.//body')
    if main is None: continue
    text = norm(main.text_content())
    slug = f[len('frontend/'):-len('/index.html') if f.endswith('/index.html') else -len('.html')].replace('/', '__') or 'index'
    out = {'source_html': f, 'title': norm(doc.findtext('.//title')), 'text': text,
           'headings': [norm(h.text_content()) for h in main.iter() if isinstance(h.tag,str) and re.fullmatch(r'h[1-6]', h.tag)],
           'links': [{'href': a.get('href'), 'text': norm(a.text_content())} for a in main.iter('a')]}
    os.makedirs('content/site', exist_ok=True)
    with open(os.path.join('content/site', f'{slug}.json'), 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    report['site_pages'][f] = {'chars': len(text), 'links': len(out['links'])}

with open('content/extraction-report.json', 'w', encoding='utf-8') as fh:
    json.dump(report, fh, ensure_ascii=False, indent=2)
print(json.dumps({
  'lesson_pages': len(report['lessons']),
  'site_pages': len(report['site_pages']),
  'diagrams_total': report['diagrams_total'],
  'lesson_i18n_keys_total': sum(v['i18n_keys'] for v in report['lessons'].values()),
  'missing_from_pool_total': sum(len(v['i18n_keys_missing_from_en_pool']) for v in report['lessons'].values()),
  'blocks_total': sum(v['blocks'] for v in report['lessons'].values()),
  'untagged_non_svg_total': sum(len(v['untagged_non_svg']) for v in report['lessons'].values()),
}, indent=2))
