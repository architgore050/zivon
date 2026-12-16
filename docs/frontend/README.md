# Clean-room frontend concepts

The legacy consumer frontend and its design doctrine were removed in the
2026-12-16 clean-room reset (commit `091de23dc3b3c4e0096bb168c861d319157daea4`).
This folder holds fresh concept directions built against the preserved
published library and surviving APIs.

## Concepts on this branch

| Concept | Branch | Thesis | Evidence |
|---|---|---|---|
| **Circuit** | `frontend-concept/a-circuit` | Physics is a live system — don’t just read the graph, drive it. Dark instrument-console reading surface with real telemetry, light schematic plates and operable simulation benches. | [`concepts/circuit/`](concepts/circuit/), [`design-doctrine.md`](design-doctrine.md) |

Circuit is the concept included on this branch. The concept is self-contained:
the branch includes the clean-room removal commit plus the Circuit
implementation, tests, documentation, screenshots and QA report.

## Preview

From the repository root:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# open http://127.0.0.1:4173/frontend/
```

No build step, package install, external font request or runtime dependency is
needed for reading lessons, answering probes, driving benches, running reviewed
practice or rehearsing speaking. The entry point is `frontend/index.html`.

To attach the surviving API, inject `window.ZIVON_CONFIG = { apiBase, complianceEmail }`
before the app module and serve the frontend and `/v1` on one origin. Without
`apiBase`, account-dependent screens show a service-not-connected state and no
`/v1` requests are made.

## File map

| Path | What |
|---|---|
| `docs/frontend/design-doctrine.md` | Circuit visual/UX doctrine, tokens with contrast ratios, components, states, accessibility, gaps and exact pipeline changes needed if adopted |
| `docs/frontend/concepts/circuit/README.md` | Concept thesis, preview routes, what is real, parity counts, screenshots, known gaps |
| `docs/frontend/concepts/circuit/qa-report.json` | Machine report from the headless Chrome QA run (parity, budgets, mobile a11y audit, interactions, console errors) |
| `docs/frontend/concepts/circuit/screenshots/` | Desktop 1440×900 and mobile 390×844 captures |
| `frontend/index.html` | Shell |
| `frontend/assets/circuit/circuit.css` | Complete design system |
| `frontend/assets/circuit/core.js` | DOM helper, icons, local state, routing, API transport |
| `frontend/assets/circuit/sims.js` | Ten canvas benches + fallback |
| `frontend/assets/circuit/lesson.js` | Lesson loader/renderer and all block types |
| `frontend/assets/circuit/public-screens.js` | Home, catalogue, static pages, 404 |
| `frontend/assets/circuit/practice-screens.js` | Practice bank runner and speaking rehearsal |
| `frontend/assets/circuit/auth-screens.js` | Auth/recovery forms |
| `frontend/assets/circuit/study-screens.js` | Study desk, progress, settings |
| `frontend/assets/circuit/learning-screens.js` | Personalized, tests, SWOT, admin |
| `frontend/assets/circuit/app.js` | Console shell and hash router |
| `frontend/assets/circuit/fonts/` | Locally bundled OFL WOFF2 subsets + license texts |
| `frontend/practice/packs/<chapter>/` | Byte-identical mirrors of the reviewed practice and speaking packs |
| `scripts/frontend-qa-circuit.mjs` | Self-contained static server + headless Chrome QA and screenshot capture |
| `testing/frontend_concepts/test_circuit_concept.py` | Key-free static parity / mirror / budget / evidence tests |

## Preserved content visible in the concept

- 10 chapters: Class 9 ×2, Class 10 ×4, Class 11 ×4, each in English, Hindi and
  Hinglish — 30 lesson/locale bundles, 437 blocks per locale (1,311 block
  instances across the run).
- Block types: text, worked examples, thought-lab reveals, diagrams to sanitize
  and render inline, simulations and MCQ/numeric checks. All 528 checks are
  interactive with commit-before-feedback and explanations.
- Ten published simulation blocks are mapped to ten authored canvases with
  controls generated from their published specs and live text telemetry.
- Lesson-level sources and per-block citation counts come from published
  manifests. Audio is shown only where a locale has an available narration
  path (566 resolved block-level Listen buttons across the 30 pages).
- Reviewed practice/speaking packs for four chapters are mirrored unchanged;
  N-01 is rendered verbatim EN/HI and N-05 only when a compliance email is
  configured.
- Counts, source texts, objectives, recaps, glossary and lesson prose are not
  hard-coded into the shell.

## Run checks

```bash
# key-free Python stdlib checks
python3 -m unittest discover -s testing/frontend_concepts -t . -v

# headless Chrome QA (writes screenshots + qa-report.json)
node scripts/frontend-qa-circuit.mjs
```

The latest report records: 30 pages / 1,311 blocks DOM parity with 0 mismatches,
17-route mobile audit with 0 overflow / 0 missing accessible names / 0 audited
targets under 24 px, interaction checks for a solved probe, a live bench slider,
revealed worked/reveal steps, practice and speaking, catalogue filters, no
console errors, and CSS ~14.4 KB gzip / JS ~82.6 KB gzip / fonts 218 KB raw
within the soft budgets.

## Known gaps in the concept

- No voice-tutor WebSocket client and no generated-artifact viewer; those
  surfaces are explicitly absent rather than mocked.
- Progress/practice/speaking checks are local-only; `/v1/progress/events` is
  not wired. Adaptive server practice, speaking upload/evaluation and sitting
  generated tests are not implemented.
- Account/personalized/tests/SWOT/admin calls are implemented against the
  surviving API contracts but could not be exercised against a live backend in
  this environment.
- Google OAuth is not exposed; admin trigger actions/log streaming are not
  implemented.
- Manual screen-reader, physical-device performance and real microphone tests
  remain outstanding (see doctrine §8).
- Deployment assets still expect the removed legacy frontend and fail until
  reworked; usage here is static preview. The required updates are enumerated in
  `design-doctrine.md` §12.

Backend email links still target removed `/verify-email` and `/reset-password`
paths; a deployment must point them at the concept hash routes
(`#/verify-email?token=…`, `#/reset-password?token=…`).
