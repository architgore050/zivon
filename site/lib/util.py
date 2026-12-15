"""Small shared helpers for the Bench site generator (Python stdlib only)."""
from __future__ import annotations

import html
import re


def esc(value) -> str:
    """Escape text for HTML element content and quoted attributes."""
    return html.escape("" if value is None else str(value), quote=True)


def attrs(**kwargs) -> str:
    """Render an attribute string, skipping None/False values."""
    out = []
    for key, value in kwargs.items():
        if value is None or value is False:
            continue
        key = key.rstrip("_").replace("_", "-")
        if value is True:
            out.append(key)
        else:
            out.append(f'{key}="{esc(value)}"')
    return (" " + " ".join(out)) if out else ""


def depth_prefix(route: str) -> str:
    """Relative prefix from a directory route back to the site root.

    route is a directory path like 'lessons/electricity/en/' (always ending
    in '/'); returns '../../..' for it.
    """
    route = route.strip("/")
    if not route:
        return "."
    return "/".join([".."] * len(route.split("/")))


def rel(route: str, target: str) -> str:
    """Link from one directory route to a site-relative target.

    route: directory of the current page, e.g. 'lessons/electricity/en/'.
    target: site-relative target such as 'catalogue/' or 'assets/bench.css'.
    """
    prefix = depth_prefix(route)
    if prefix == ".":
        return target
    return f"{prefix}/{target}"


def slugify(value: str) -> str:
    value = value.lower().strip()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


def roman(n: int) -> str:
    vals = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"),
            (90, "XC"), (50, "L"), (40, "XL"), (10, "X"), (9, "IX"),
            (5, "V"), (4, "IV"), (1, "I")]
    out = []
    for v, s in vals:
        while n >= v:
            out.append(s)
            n -= v
    return "".join(out) or "0"


def fmt_int(n) -> str:
    try:
        return f"{int(n):,}"
    except (TypeError, ValueError):
        return str(n)


def truncate(text: str, limit: int) -> str:
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def word_count(text: str) -> int:
    return len(re.findall(r"[\w\u0900-\u097F]+", text))
