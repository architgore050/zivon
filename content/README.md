# Preserved content

This directory holds the real website content that used to live under the
legacy `frontend/` tree. The presentation layer (HTML pages, CSS, client JS,
fonts, icons, generated SEO files and the browser bundle `courses.js`) was
removed in the same change; nothing here is a template or a shell.

```
content/
  catalogue.json                 # published catalogue metadata (frontend/catalogue.json)
  audio/<course_id>/*.opus        # 623 narration assets (was frontend/audio/)
  courses/<course_id>/<topic>/    # 10 published lessons
    manifest.json                # topic manifest (structure, counts, concepts, sections)
    i18n/{en,hi,hi-Latn}.json     # full lesson payload per locale, including block specs
    hi/manifest.json             # localized manifests
    hi-Latn/manifest.json
    narration-manifest.json      # where narration was published
  public-pages/                  # static public pages extracted from the old HTML
    index.json                   # source path -> extracted file inventory
    *.md                         # one Markdown file per page, with YAML front matter
```

## Notes

- **Lessons are complete as data.** Each `i18n/<locale>.json` carries the whole
  lesson payload: section and block content, check options, answer keys,
  explanations, diagram SVG, simulation specs and localized strings. The
  deleted `index.html` pages were rendered from these files plus
  `manifest.json`; no lesson text existed only in HTML.
- **Languages:** every one of the 10 lessons has `en`, `hi` and `hi-Latn`
  payloads (30 lesson payloads total), matching the manifests' language lists.
- **Audio:** all 623 `.opus` files were moved unchanged. Narration manifests
  now address them relative to their own file
  (`../../../audio/<course_id>/<file>.opus`) instead of the old frontend root.
- **Public pages:** the 16 hand-written pages (home, about, method, pricing,
  contact, catalogue, class pages, status, privacy, terms, 404 and the `hi` /
  `hi-Latn` landing pages) were converted to Markdown before the HTML was
  deleted. Front matter keeps the original title, language, canonical URL,
  hreflang alternates, meta description and JSON-LD. Markdown keeps the
  headings, prose, lists, tables, links, form labels and diagram labels.
- **`courses.js`** was a generated browser view derived from
  `catalogue.json`; it was not kept because it contains no data that is not in
  the catalogue.
- Assessment, exam and series content was never in `frontend/`; it remains in
  `sources/assessment`, `sources/exam` and `runs/`, which are untouched.
