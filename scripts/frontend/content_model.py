"""Read the preserved lesson data under ``frontend/`` into plain Python models.

The clean-room frontend build reads only the published JSON and audio that the
content factory already writes.  This module never writes to the content tree
and deliberately has no dependency beyond the standard library.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

LOCALES = ("en", "hi", "hi-Latn")
LOCALE_LABELS = {"en": "English", "hi": "हिंदी", "hi-Latn": "Hinglish"}
DEFAULT_FEATURED_ID = "class-10-light-reflection-and-refraction"


class ContentError(RuntimeError):
    """Raised when the published content does not satisfy the renderer contract."""


def read_json(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


@dataclass
class Topic:
    meta: dict[str, Any]
    base_rel: str
    base_dir: Path
    manifest: dict[str, Any]
    i18n: dict[str, dict[str, Any]]
    localized_manifests: dict[str, dict[str, Any]]
    narration: dict[str, dict[str, dict[str, Any]]]

    @property
    def chapter_id(self) -> str:
        return str(self.meta["chapter_id"])

    @property
    def course_id(self) -> str:
        return str(self.meta["course_id"])

    @property
    def class_level(self) -> int:
        return int(self.meta["class"])

    @property
    def locales(self) -> list[str]:
        return list(self.meta.get("locales_available") or [])

    @property
    def default_locale(self) -> str:
        return str(self.meta.get("default_locale") or "en")

    @property
    def title(self) -> str:
        return str(self.meta.get("title") or self.meta.get("lesson_title") or "")

    @property
    def chapter_number(self) -> int | str:
        value = self.meta.get("chapter_number")
        return value if value not in (None, "") else ""

    @property
    def counts(self) -> dict[str, int]:
        return dict(self.meta.get("counts") or {})

    @property
    def sources(self) -> list[dict[str, Any]]:
        return list(self.manifest.get("sources") or [])

    @property
    def generated_at(self) -> str:
        return str(self.manifest.get("generated_at") or "")

    def locale_href(self, locale: str) -> str:
        hrefs = self.meta.get("localized_hrefs") or {}
        href = hrefs.get(locale) or self.meta.get("href")
        if not href:
            raise ContentError(f"{self.chapter_id} has no blend href for {locale}")
        return str(href)

    def title_for(self, locale: str) -> str:
        bundle = self.i18n.get(locale, {})
        return str(
            (bundle.get("lesson") or {}).get("title")
            or (self.meta.get("titles_by_locale") or {}).get(locale)
            or self.title
        )

    def ui_for(self, locale: str) -> dict[str, str]:
        return dict(self.i18n.get(locale, {}).get("ui_strings") or {})

    def strings_for(self, locale: str) -> dict[str, str]:
        return dict(self.i18n.get(locale, {}).get("strings") or {})

    def blocks_for(self, locale: str) -> list[dict[str, Any]]:
        return list(self.i18n.get(locale, {}).get("blocks") or [])

    def sections_for(self, locale: str) -> list[dict[str, Any]]:
        return list(
            (self.i18n.get(locale, {}).get("lesson") or {}).get("sections") or []
        )

    def objectives_for(self, locale: str) -> list[str]:
        return list(
            (self.i18n.get(locale, {}).get("lesson") or {}).get("objectives") or []
        )

    def glossary_for(self, locale: str) -> list[dict[str, str]]:
        return list(
            (self.i18n.get(locale, {}).get("lesson") or {}).get("glossary") or []
        )

    def audio_for(self, locale: str) -> dict[str, dict[str, Any]]:
        return dict(self.narration.get(locale) or {})

    def audio_count(self) -> int:
        return sum(len(self.audio_for(locale)) for locale in self.locales)

    def translation_status(self, locale: str) -> dict[str, Any]:
        return dict((self.meta.get("translation_status") or {}).get(locale) or {})

    def verification_badge(self, locale: str) -> tuple[str, bool]:
        """Return a (kind, verified) pair used by the page chrome.

        English is the source language.  A locale is only marked as reviewed
        when the manifest says ``verified`` and records no fallback blocks.
        """

        status = self.translation_status(locale)
        verified = (
            locale != self.default_locale
            and status.get("status") == "verified"
            and not status.get("fallback_blocks")
        )
        return ("source" if locale == self.default_locale else "translated", verified)

    def all_blocks(self) -> list[dict[str, Any]]:
        """Union of block ids/types across locales, used for parity checks."""

        rows: dict[str, dict[str, Any]] = {}
        for locale in self.locales:
            for block in self.blocks_for(locale):
                rows.setdefault(str(block["id"]), block)
        return [rows[key] for key in sorted(rows)]


@dataclass
class SiteData:
    root: Path
    catalogue: dict[str, Any]
    topics: list[Topic]
    featured: Topic
    stats: dict[str, Any] = field(default_factory=dict)


def _narration_map(manifest: dict[str, Any]) -> dict[str, dict[str, Any]]:
    narration = manifest.get("narration") or {}
    blocks = narration.get("blocks") or {}
    if isinstance(blocks, list):
        rows = {}
        for item in blocks:
            if not isinstance(item, dict):
                continue
            if item.get("block_id"):
                rows[str(item["block_id"])] = item
        blocks = rows
    if not isinstance(blocks, dict):
        return {}
    out: dict[str, dict[str, Any]] = {}
    for block_id, item in blocks.items():
        if not isinstance(item, dict):
            continue
        if not item.get("available") or not item.get("path"):
            continue
        out[str(block_id)] = item
    return out


def _check_files(root: Path, paths: list[str], *, check_files: bool) -> None:
    if not check_files:
        return
    missing = [path for path in paths if not (root / path).is_file()]
    if missing:
        raise ContentError(
            "narration manifest points at missing audio: " + ", ".join(missing[:5])
        )


def load_site(root: Path, *, check_files: bool = True) -> SiteData:
    catalogue = read_json(root / "catalogue.json")
    topics_raw = catalogue.get("topics") or []
    if not topics_raw:
        raise ContentError("frontend/catalogue.json has no topics")

    topics: list[Topic] = []
    for meta in topics_raw:
        href = str(meta["href"])
        base_rel = str(Path(href).parent)
        base_dir = root / base_rel
        manifest = read_json(base_dir / "manifest.json")

        i18n: dict[str, dict[str, Any]] = {}
        for locale in LOCALES:
            bundle_path = base_dir / "i18n" / f"{locale}.json"
            if bundle_path.is_file():
                i18n[locale] = read_json(bundle_path)

        localized_manifests: dict[str, dict[str, Any]] = {}
        for locale in LOCALES:
            if locale == "en":
                continue
            path = base_dir / locale / "manifest.json"
            if path.is_file():
                localized_manifests[locale] = read_json(path)

        narration: dict[str, dict[str, dict[str, Any]]] = {}
        audio_paths: list[str] = []
        for locale in LOCALES:
            source = manifest if locale == "en" else localized_manifests.get(locale, {})
            audio = _narration_map(source)
            # The old root-only narration-manifest is retained as a fallback for
            # the English source language.  Never use it for a translated locale.
            narration_file = base_dir / "narration-manifest.json"
            if locale == "en" and not audio and narration_file.is_file():
                audio = _narration_map(read_json(narration_file))
            narration[locale] = audio
            audio_paths.extend(item["path"] for item in audio.values())
        _check_files(root, audio_paths, check_files=check_files)

        topic = Topic(
            meta=dict(meta),
            base_rel=base_rel,
            base_dir=base_dir,
            manifest=manifest,
            i18n=i18n,
            localized_manifests=localized_manifests,
            narration=narration,
        )

        # The renderer contract is strict: every locale has every block id, and
        # the manifest's counts have to describe the published lesson.  Fail
        # loudly in the build if the content factory writes an incomplete bundle.
        if missing := [locale for locale in LOCALES if locale not in i18n]:
            raise ContentError(f"{topic.chapter_id} is missing i18n bundles: {missing}")
        canonical_ids = {str(block["id"]) for block in topic.blocks_for("en")}
        expected_blocks = int((manifest.get("counts") or {}).get("lesson_blocks") or 0)
        if len(canonical_ids) != expected_blocks:
            raise ContentError(
                f"{topic.chapter_id}: manifest counts {expected_blocks} blocks, "
                f"en bundle has {len(canonical_ids)}"
            )
        for locale in LOCALES:
            ids = {str(block["id"]) for block in topic.blocks_for(locale)}
            if ids != canonical_ids:
                raise ContentError(
                    f"{topic.chapter_id}: {locale} block ids differ from en"
                )
            type_counts: dict[str, int] = {}
            for block in topic.blocks_for(locale):
                key = str(block["type"])
                type_counts[key] = type_counts.get(key, 0) + 1
            for key, expected in (topic.counts or {}).items():
                if key == "lesson_blocks":
                    continue
                actual = type_counts.get(
                    {
                        "text_blocks": "text",
                        "checks": "check",
                        "worked_examples": "worked_example",
                        "diagrams": "diagram",
                        "simulations": "simulation",
                        "reveals": "reveal",
                    }.get(key, key)
                )
                if actual is not None and int(expected) != actual:
                    raise ContentError(
                        f"{topic.chapter_id} {locale}: {key} is {expected}, bundle has {actual}"
                    )
        topics.append(topic)

    if not topics:
        raise ContentError("no topics could be loaded")

    featured = next(
        (topic for topic in topics if topic.chapter_id == DEFAULT_FEATURED_ID),
        topics[0],
    )

    languages = sorted({locale for topic in topics for locale in topic.locales})
    classes = sorted({topic.class_level for topic in topics})
    sums: dict[str, int] = {}
    for key in (
        "lesson_blocks",
        "checks",
        "worked_examples",
        "diagrams",
        "simulations",
        "reveals",
        "text_blocks",
    ):
        sums[key] = sum(int(topic.counts.get(key, 0)) for topic in topics)

    stats = {
        "topics": len(topics),
        "lessons": len(topics),
        "classes": classes,
        "class_min": min(classes),
        "class_max": max(classes),
        "languages": languages,
        "locale_pages": sum(len(topic.locales) for topic in topics),
        "lesson_pages": sum(len(topic.locales) for topic in topics),
        "audio_refs": sum(topic.audio_count() for topic in topics),
        "audio_unique": len(
            {
                item["path"]
                for topic in topics
                for locale in topic.locales
                for item in topic.audio_for(locale).values()
            }
        ),
        **sums,
    }
    return SiteData(
        root=root, catalogue=catalogue, topics=topics, featured=featured, stats=stats
    )


def grouped_by_class(topics: list[Topic]) -> list[tuple[int, list[Topic]]]:
    groups: dict[int, list[Topic]] = {}
    for topic in topics:
        groups.setdefault(topic.class_level, []).append(topic)
    return [(class_level, groups[class_level]) for class_level in sorted(groups)]


def human_count(value: int) -> str:
    return f"{value:,}"


def iso_date(value: str) -> str:
    """Format an ISO timestamp as a stable, human-readable date."""

    if not value:
        return ""
    date = value[:10]
    try:
        from datetime import date as date_type

        parsed = date_type.fromisoformat(date)
    except ValueError:
        return value
    return parsed.strftime("%-d %B %Y")
