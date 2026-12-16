# Frontend — clean-room concept work

The legacy frontend, Field Notes design doctrine, frontend specs and frontend skills were
removed in the clean-room reset on branch `frontend-reset/b` (2026-12-16). This folder
starts again from the preserved content and the backend/API contracts.

Each clean-room concept is developed on its own branch and carries its own doctrine,
notes and QA evidence:

| Branch | Concept | Entry point |
|---|---|---|
| `frontend-concept/b-bench` | **Bench** — dark instrument chrome, ivory work surfaces, real readouts | developed on that branch; its `design-doctrine.md` and `concepts/bench/` describe it |
| `frontend-concept/b-edition` | **Edition** — bright colour-coded chapter covers and editorial reading | [`design-doctrine.md`](design-doctrine.md) · [`concepts/edition/README.md`](concepts/edition/README.md) · [`concepts/edition/qa-report.md`](concepts/edition/qa-report.md) |

Each branch's `design-doctrine.md` is the design home for that concept. There is no
shared visual style yet; the founder chooses a direction before one becomes the product's
house style.

## What is in this branch

- `design-doctrine.md` — Edition's thesis, tokens, type, layout, components, motion,
  states, accessibility, content-rendering rules, implementation notes, measured
  performance and the library basis/departures.
- `concepts/edition/README.md` — the concept review: what is built, content-preservation
  evidence, preview commands, app coverage, gaps and the pipeline/output changes a chosen
  concept needs.
- `concepts/edition/qa-report.md` — the browser, accessibility, reflow and content-parity
  evidence captured for this branch.
- `concepts/edition/screenshots/` — real captures from the built site at desktop and mobile.

## Content and source of truth

- Lesson content, block specs, translations, manifests and narration are preserved from
  before the reset. Source files remain under `frontend/courses/`; the builder reads them
  and never rewrites them.
- Product behaviour is constrained by `docs/product/features.md`, preserved
  `docs/content-factory/blocks-schema.md`, and the voice/backend contracts under
  `docs/specs/`.
- `scripts/frontend/` is the clean-room static builder for this concept. The old
  `frontend/courses.js` and old page generator are not part of this branch.
- The site is static-first. Public pages are built with `python3 scripts/frontend/build.py`;
  the app shell calls the same-origin `/v1` APIs.

## Preview

```bash
python3 scripts/frontend/build.py
cd frontend && python3 -m http.server 8080
```

For voice and account calls, put the site behind the same-origin `/v1` and `/voice`
proxies described in the concept README. A static-only preview intentionally shows
honest unavailable states.

## Working rules for this folder

- Do not resurrect old doctrine or specs from `/docs/specs/frontend/` (removed).
- Some historical docs under `docs/specs/`, `docs/logs/`, `docs/product/` and the record
  sections of the top-level files still name the removed Field Notes design doctrine or
  `docs/specs/frontend/`. Treat those as historical records for the old frontend; current
  visual guidance is this folder. A later cleanup can redirect them; do not copy their
  visual rules into the new concepts.
- Do not invent a different visual system inside a feature PR. A new colour, type role,
  state or component belongs in this concept's doctrine and tokens.
- No fake data, metrics, users, testimonials, analytics or third-party requests.
- A frontend PR should carry the content-parity, accessibility, reflow and keyboard
  evidence described in the doctrine's review checklist.
- Keep the design library basis honest: cite the principle, not just the library name, and
  record deliberate departures.
