"""Content loading for the Bench build.

Reads the repository's published content (never writes to it):
  frontend/catalogue.json
  frontend/courses/<course>/<topic>/manifest.json
  frontend/courses/<course>/<topic>/i18n/<locale>.json
  content/site/<page>.json
"""
from __future__ import annotations

import json
from pathlib import Path

LOCALES = ("en", "hi", "hi-Latn")
LOCALE_META = {
    "en": {"label": "English", "native": "English", "short": "EN", "html_lang": "en", "script": "Latin"},
    "hi": {"label": "Hindi", "native": "हिन्दी", "short": "HI", "html_lang": "hi", "script": "Devanagari"},
    "hi-Latn": {"label": "Hinglish", "native": "Hinglish", "short": "HL", "html_lang": "hi-Latn", "script": "Latin"},
}

SITE_PAGES = (
    "index", "catalogue", "class-9-physics", "class-10-physics", "class-11-physics",
    "class-12-physics", "about", "method", "pricing", "privacy", "terms", "contact",
    "status", "404", "hi", "hi-Latn",
)

BLOCK_CODES = {
    "text": "TXT", "check": "CHK", "diagram": "DIA", "simulation": "SIM",
    "worked_example": "WEX", "reveal": "REV",
}


def read_json(path: Path):
    with path.open(encoding="utf-8") as fh:
        return json.load(fh)


class Lesson:
    def __init__(self, root: Path, topic: dict):
        self.root = root
        self.topic = topic
        self.course_id = topic["course_id"]
        # The topic directory name is the stable slug used in the content tree.
        slug = topic.get("topic_slug")
        if slug:
            self.dir = root / "frontend" / "courses" / self.course_id / slug
        else:
            self.dir = (root / "frontend" / "courses" / self.course_id /
                        topic["href"].split("/")[2])
        self.manifest = read_json(self.dir / "manifest.json")
        self.slug = self.manifest.get("topic_slug") or self.dir.name
        self.i18n = {loc: read_json(self.dir / "i18n" / f"{loc}.json") for loc in LOCALES}
        self.narration = (self.manifest.get("narration") or {}).get("blocks", {})
        self.source_sections = self.manifest.get("sections", [])

    @property
    def title_en(self) -> str:
        return self.manifest.get("title") or self.i18n["en"]["lesson"]["title"]

    @property
    def class_no(self) -> int:
        return int(self.manifest.get("class") or self.topic.get("class") or 10)

    @property
    def chapter(self) -> dict:
        return self.manifest.get("chapter") or {}

    def route(self, locale: str) -> str:
        return f"lessons/{self.slug}/{locale}/"

    def title(self, locale: str) -> str:
        return self.i18n[locale]["lesson"].get("title") or self.title_en

    def block_count(self, locale: str) -> int:
        return len(self.i18n[locale]["blocks"])

    def block_types(self, locale: str) -> dict:
        out = {}
        for b in self.i18n[locale]["blocks"]:
            out[b["type"]] = out.get(b["type"], 0) + 1
        return out

    def audio_for(self, block_id: str):
        entry = self.narration.get(block_id)
        if entry and entry.get("available") and entry.get("path"):
            return entry
        return None

    def audio_count(self) -> int:
        return sum(1 for b in self.narration.values() if b.get("available") and b.get("path"))

    def translation_label(self, locale: str):
        if locale == "en":
            return None
        status = (self.manifest.get("translation_status") or {}).get(locale, {})
        state = status.get("status") or self.i18n[locale].get("status")
        fallback = self.i18n[locale].get("fallback_blocks") or status.get("fallback_blocks") or []
        return {"status": state, "fallback": len(fallback)}


class Content:
    def __init__(self, root: Path):
        self.root = root
        self.catalogue = read_json(root / "frontend" / "catalogue.json")
        self.topics = self.catalogue["topics"]
        self.lessons = [Lesson(root, t) for t in self.topics]
        self.by_class = {}
        for lesson in self.lessons:
            self.by_class.setdefault(lesson.class_no, []).append(lesson)
        for items in self.by_class.values():
            items.sort(key=lambda l: l.title_en)
        self.site = {p: read_json(root / "content" / "site" / f"{p}.json") for p in SITE_PAGES}

    def lesson_by_slug(self, slug: str):
        for lesson in self.lessons:
            if lesson.slug == slug:
                return lesson
        return None

    def totals(self) -> dict:
        return {
            "topics": len(self.lessons),
            "lesson_pages": len(self.lessons) * len(LOCALES),
            "blocks": sum(l.block_count(loc) for l in self.lessons for loc in LOCALES),
            "blocks_per_locale": sum(l.block_count("en") for l in self.lessons),
            "checks": sum(l.block_types("en").get("check", 0) for l in self.lessons),
            "simulations": sum(l.block_types("en").get("simulation", 0) for l in self.lessons),
            "diagrams": sum(l.block_types("en").get("diagram", 0) for l in self.lessons),
            "worked": sum(l.block_types("en").get("worked_example", 0) for l in self.lessons),
            "reveals": sum(l.block_types("en").get("reveal", 0) for l in self.lessons),
            "audio_blocks": sum(
                1 for l in self.lessons for b in l.i18n["en"]["blocks"] if l.audio_for(b["id"])
            ),
            "narration_entries": sum(l.audio_count() for l in self.lessons),
        }
