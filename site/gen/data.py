"""Content loading for the Field Notes build.

Everything the generator renders comes from the real repository content:
lesson i18n JSON, lesson manifests, the published catalogue and the
extracted public-site text. Nothing here invents lesson content.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FRONTEND = ROOT / "frontend"
CONTENT = ROOT / "content"
COURSES = FRONTEND / "courses"
AUDIO = FRONTEND / "audio"

LOCALES = ("en", "hi", "hi-Latn")
LOCALE_LABELS = {"en": "English", "hi": "हिन्दी", "hi-Latn": "Hinglish"}
LOCALE_SHORT = {"en": "EN", "hi": "हिं", "hi-Latn": "Hing"}
LOCALE_NAMES = {"en": "English", "hi": "Hindi", "hi-Latn": "Hinglish (Roman script)"}
LOCALE_HTML_LANG = {"en": "en", "hi": "hi", "hi-Latn": "hi-Latn"}

CLASSES = (9, 10, 11, 12)


def jload(path: Path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def site_pages() -> dict[str, dict]:
    """The 16 extracted public pages, keyed by slug (index, about, hi...)."""
    return {p.stem: jload(p) for p in sorted((CONTENT / "site").glob("*.json"))}


def catalogue() -> dict:
    return jload(FRONTEND / "catalogue.json")


def catalogue_topics() -> list[dict]:
    """Published topics, ordered by class then title."""
    topics = list(catalogue().get("topics", []))
    return sorted(topics, key=lambda t: (t.get("class", 0), t.get("title", "")))


def topic_by_lesson_id() -> dict[str, dict]:
    return {t["lesson_id"]: t for t in catalogue_topics()}


def audio_file(rel_path: str) -> Path:
    """A narration path is relative to frontend/, e.g. audio/class-9-physics/x.opus."""
    return FRONTEND / rel_path


class Lesson:
    """One topic: manifest + all three locale documents."""

    def __init__(self, course: str, topic: str, manifest: dict, i18n: dict[str, dict]):
        self.course = course
        self.topic = topic
        self.manifest = manifest
        self.i18n = i18n

    # -- identity -------------------------------------------------------
    @property
    def key(self) -> str:
        return f"{self.course}/{self.topic}"

    @property
    def klass(self) -> int:
        return int(self.manifest.get("class", 0))

    @property
    def lesson_id(self) -> str:
        return self.manifest.get("lesson_id", self.topic)

    @property
    def chapter(self) -> dict:
        return self.manifest.get("chapter") or {}

    @property
    def chapter_number(self) -> int | None:
        n = self.chapter.get("number")
        return int(n) if isinstance(n, int) else None

    @property
    def titles(self) -> dict:
        return self.manifest.get("titles_by_locale") or {}

    def title(self, locale: str) -> str:
        return self.titles.get(locale) or self.manifest.get("title", self.topic)

    @property
    def order(self) -> int:
        return self._order

    @order.setter
    def order(self, value: int) -> None:
        self._order = value

    # -- content --------------------------------------------------------
    def doc(self, locale: str) -> dict:
        return self.i18n[locale]

    def blocks(self, locale: str) -> list[dict]:
        return self.doc(locale).get("blocks", [])

    def section_titles(self, locale: str) -> list[tuple[str, str]]:
        sections = self.doc(locale).get("lesson", {}).get("sections") or []
        if sections:
            return [(s.get("id", ""), s.get("title", "")) for s in sections]
        return [(s.get("id", ""), s.get("title", "")) for s in self.manifest.get("sections", [])]

    def block_sections(self, locale: str) -> list[tuple[str, str, list[dict]]]:
        """Blocks grouped in reading order under their section headings."""
        blocks = self.blocks(locale)
        titles = dict(self.section_titles(locale))
        order = [sid for sid, _ in self.section_titles(locale)]
        grouped: dict[str, list[dict]] = {}
        for b in blocks:
            grouped.setdefault(b.get("section_id", ""), []).append(b)
        out = []
        for sid in order + [s for s in grouped if s not in order]:
            if grouped.get(sid):
                out.append((sid, titles.get(sid, ""), grouped[sid]))
        return out

    def narration(self) -> dict[str, dict]:
        return ((self.manifest.get("narration") or {}).get("blocks")) or {}

    def translation_status(self, locale: str) -> dict:
        status = (self.manifest.get("translation_status") or {}).get(locale) or {}
        if not status:
            doc = self.doc(locale)
            status = {"status": doc.get("status", ""), "fallback_blocks": doc.get("fallback_blocks", [])}
        return status

    def is_machine_translated(self, locale: str) -> bool:
        if locale == "en":
            return False
        s = self.translation_status(locale).get("status", "")
        return s not in ("verified", "human-reviewed", "human")

    def sources(self) -> list[dict]:
        return self.manifest.get("sources") or []

    def counts(self) -> dict:
        return self.manifest.get("counts") or {}


def lessons() -> list[Lesson]:
    out = []
    for mpath in sorted(COURSES.glob("*/*/manifest.json")):
        manifest = jload(mpath)
        course = mpath.parents[1].name
        topic = mpath.parent.name
        i18n = {}
        for loc in LOCALES:
            p = mpath.parent / "i18n" / f"{loc}.json"
            if p.exists():
                i18n[loc] = jload(p)
        if i18n:
            out.append(Lesson(course, topic, manifest, i18n))
    out.sort(key=lambda l: (l.klass, l.chapter_number or 99, l.title("en")))
    for i, lesson in enumerate(out, start=1):
        lesson.order = i
    return out


def lesson_route(lesson: Lesson, locale: str) -> str:
    return f"courses/{lesson.course}/{lesson.topic}/{locale}/index.html"


def topic_route(lesson: Lesson) -> str:
    return f"courses/{lesson.course}/{lesson.topic}/index.html"
