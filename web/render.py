"""Transitional response helper for the retired server-rendered shell.

The Jinja template environment and every template were removed with the legacy
frontend. The HTML routes in ``web/routes`` are kept because they carry the
route/guard wiring a future frontend will reuse, but they can no longer render
a page. ``render_page`` therefore answers a clear ``410 Gone`` until the new
frontend supplies its own renderer.

The CSP constants and ``page_headers`` remain as the security contract those
routes will need again; ``csrf_field`` stays as the shared form helper.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Final

from fastapi import Request
from fastapi.responses import HTMLResponse
from markupsafe import Markup

from .context import ShellContext

# The app shell is the only non-lesson surface allowed to call the same-origin
# API (`connect-src 'self'`) because F3/F5/F6/F7 render small islands that
# fetch /v1/*. The nginx app location repeats this exact string; the meta tag
# carries it minus `frame-ancestors`, which browsers ignore in a meta policy.
CSP_POLICY: Final[str] = (
    "default-src 'self'; style-src 'self'; script-src 'self'; "
    "img-src 'self' data:; font-src 'self'; connect-src 'self'; "
    "base-uri 'none'; form-action 'self'; frame-ancestors 'none'; "
    "object-src 'none'"
)
CSP_META: Final[str] = (
    "default-src 'self'; style-src 'self'; script-src 'self'; "
    "img-src 'self' data:; font-src 'self'; connect-src 'self'; "
    "base-uri 'none'; form-action 'self'; object-src 'none'"
)

_REMOVED_BODY: Final[str] = (
    "<!doctype html>\n"
    '<html lang="en">\n'
    '<meta charset="utf-8">\n'
    "<title>Interface removed</title>\n"
    "<p>The legacy HTML interface has been removed as part of the frontend "
    "redesign. The JSON API under <code>/v1</code> is unaffected.</p>\n"
)


def csrf_field(token: str | None) -> Markup:
    """Render the hidden CSRF input a server-rendered form posts back.

    The value is escaped by `Markup.format`; the token itself is derived from
    the session by `AuthService.csrf_for`, never the raw cookie.
    """
    if not token:
        return Markup("")
    return Markup('<input type="hidden" name="csrf_token" value="{}">').format(token)


def page_headers() -> dict[str, str]:
    """Private-page headers shared by every shell response."""
    return {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Content-Security-Policy": CSP_POLICY,
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
    }


def render_page(
    request: Request,
    template_name: str,
    *,
    shell: ShellContext,
    status_code: int = 200,
    extra: Mapping[str, Any] | None = None,
) -> HTMLResponse:
    """Answer the retired HTML surface with ``410 Gone``.

    Kept signature-compatible so the route modules stay import-safe while the
    new frontend is designed. ``template_name``, ``status_code`` and ``extra``
    describe the old presentation and are intentionally ignored.
    """
    del request, template_name, shell, status_code, extra
    return HTMLResponse(_REMOVED_BODY, status_code=410, headers=page_headers())


__all__ = [
    "CSP_META",
    "CSP_POLICY",
    "csrf_field",
    "page_headers",
    "render_page",
]
