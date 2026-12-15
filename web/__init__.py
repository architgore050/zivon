"""HTML route layer for the Zivon consumer app.

`web/` owns the FastAPI routers and the shared context/guard helpers that
`/app/*` and auth pages use. The legacy Jinja templates and the old static
frontend were removed in the frontend redesign; `render_page` answers
``410 Gone`` until a new frontend supplies its own renderer. The routes and
business logic stay so the new frontend can be wired to them.
"""

from __future__ import annotations

from .mount import mount_web

__all__ = ["mount_web"]
