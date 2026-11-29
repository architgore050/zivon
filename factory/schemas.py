"""JSON Schemas for every stage handoff.

These are the frozen contracts between stages (v2, 2026-11-03 - consolidated
generation graph). Design notes:
- Block payloads always live under "spec" (AGENTS.md format), which resolves
  the AGENTS.md-vs-TIMELINE.md contradiction in favour of AGENTS.md.
- Every factual block carries citations that must reference ground-truth claim
  ids; the 03-check stage enforces this in code, not vibes.
- Schemas are deliberately loose about prose (strings) and strict about
  structure, ids and enums, so a small local model can satisfy them reliably.
- GENERATED is the one-giant-call contract (02-generate): ground truth, lesson
  and blocks in a single JSON object, so the reasoning layer pays ONE thinking
  cycle instead of three.
- Per-unit translation payload schemas (CP-TRN-001, ADR-0021, block-contract.md)
  govern 10a-translate and 10c-transrepair without modifying BLOCKS or LESSON.
"""

from __future__ import annotations

import re
from typing import Any

CITATION = {
    "type": "object",
    "properties": {
        "claim_id": {"type": "string"},
        "source_id": {"type": "string"},
        "note": {"type": "string"},
    },
    "anyOf": [
        {"required": ["claim_id"]},
        {"required": ["source_id"]},
    ],
    "additionalProperties": False,
}

GROUND_TRUTH = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": [
        "topic",
        "summary",
        "claims",
        "key_terms",
        "equations",
        "misconceptions",
        "uncertain",
    ],
    "additionalProperties": False,
    "properties": {
        "topic": {"type": "string", "minLength": 2},
        "summary": {"type": "string", "minLength": 40},
        "claims": {
            "type": "array",
            "minItems": 4,
            "items": {
                "type": "object",
                "required": ["id", "statement", "citations"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "pattern": "^claim-[0-9]{2,3}$"},
                    "statement": {"type": "string", "minLength": 15},
                    "citations": {
                        "type": "array",
                        "minItems": 1,
                        "items": {
                            "type": "object",
                            "required": ["source_id", "locator"],
                            "additionalProperties": False,
                            "properties": {
                                "source_id": {"type": "string"},
                                "locator": {"type": "string"},
                            },
                        },
                    },
                },
            },
        },
        "key_terms": {
            "type": "array",
            "minItems": 2,
            "items": {
                "type": "object",
                "required": ["term", "definition", "citations"],
                "additionalProperties": False,
                "properties": {
                    "term": {"type": "string"},
                    "definition": {"type": "string", "minLength": 10},
                    "citations": {
                        "type": "array",
                        "minItems": 1,
                        "items": {
                            "type": "object",
                            "required": ["source_id", "locator"],
                            "additionalProperties": False,
                            "properties": {
                                "source_id": {"type": "string"},
                                "locator": {"type": "string"},
                            },
                        },
                    },
                },
            },
        },
        "equations": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "expression", "description", "citations"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "pattern": "^eq-[0-9]{2,3}$"},
                    "expression": {"type": "string", "minLength": 2},
                    "description": {"type": "string", "minLength": 10},
                    "citations": {
                        "type": "array",
                        "minItems": 1,
                        "items": {
                            "type": "object",
                            "required": ["source_id", "locator"],
                            "additionalProperties": False,
                            "properties": {
                                "source_id": {"type": "string"},
                                "locator": {"type": "string"},
                            },
                        },
                    },
                },
            },
        },
        "misconceptions": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "wrong_belief", "correction", "citations"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "pattern": "^mis-[0-9]{2,3}$"},
                    "wrong_belief": {"type": "string", "minLength": 10},
                    "correction": {"type": "string", "minLength": 10},
                    "citations": {
                        "type": "array",
                        "minItems": 1,
                        "items": {
                            "type": "object",
                            "required": ["source_id", "locator"],
                            "additionalProperties": False,
                            "properties": {
                                "source_id": {"type": "string"},
                                "locator": {"type": "string"},
                            },
                        },
                    },
                },
            },
        },
        "uncertain": {
            "type": "array",
            "description": "Questions the synthesizer could not answer from the sources. Honesty field.",
            "items": {"type": "string"},
        },
    },
}

LESSON: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["title", "objectives", "sections", "glossary"],
    "additionalProperties": False,
    "properties": {
        "title": {"type": "string", "minLength": 3},
        "objectives": {
            "type": "array",
            "minItems": 2,
            "items": {"type": "string", "minLength": 15},
        },
        "sections": {
            "type": "array",
            "minItems": 2,
            "items": {
                "type": "object",
                "required": ["id", "title", "paragraphs"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "pattern": "^sec-[0-9]{2}$"},
                    "title": {"type": "string", "minLength": 3},
                    "paragraphs": {
                        "type": "array",
                        "minItems": 1,
                        "items": {"type": "string", "minLength": 40},
                    },
                    # Additive (P1, 2026-11-15): the section-scoped concept key.
                    # The renderer derives it when absent; a concept-tag stage
                    # (P2) may pin it. Optional, so v9 drafts stay valid.
                    "concept_id": {"type": "string", "minLength": 3},
                },
            },
        },
        "glossary": {
            "type": "array",
            "minItems": 2,
            "items": {
                "type": "object",
                "required": ["term", "definition"],
                "additionalProperties": False,
                "properties": {
                    "term": {"type": "string"},
                    "definition": {"type": "string", "minLength": 10},
                },
            },
        },
    },
}

BLOCK_TYPES = ["text", "worked_example", "check", "reveal", "diagram", "simulation"]

# Translation-localized LESSON schema (factory/translate.py validates the
# produced b-00-meta against it and factory/transcheck.py's R1 re-validates
# it): the same shape as LESSON but with relaxed per-string minLengths so
# compact Indic-script prose and short native labels are not rejected as
# "too short" when they are correct. Single source of truth — do not copy
# this block into a stage module.
LOCALIZED_LESSON_SCHEMA: dict[str, Any] = {
    **LESSON,
    "properties": {
        **LESSON["properties"],
        "objectives": {
            "type": "array",
            "minItems": 2,
            "items": {"type": "string", "minLength": 10},
        },
        "sections": {
            "type": "array",
            "minItems": 2,
            "items": {
                "type": "object",
                "required": ["id", "title", "paragraphs"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "pattern": "^sec-[0-9]{2}$"},
                    "title": {"type": "string", "minLength": 2},
                    "paragraphs": {
                        "type": "array",
                        "minItems": 1,
                        "items": {"type": "string", "minLength": 20},
                    },
                    # Same additive section metadata as LESSON (P1): a localized
                    # lesson may echo the section concept key, never invent it.
                    "concept_id": {"type": "string", "minLength": 3},
                },
            },
        },
        "glossary": {
            "type": "array",
            "minItems": 2,
            "items": {
                "type": "object",
                "required": ["term", "definition"],
                "additionalProperties": False,
                "properties": {
                    "term": {"type": "string", "minLength": 2},
                    "definition": {"type": "string", "minLength": 8},
                },
            },
        },
    },
}

# Placeholder-leak detection shared by 10a-translate (pre-promotion sweep)
# and 10b-transcheck (R-rules): a translated string must never carry an
# unfinished-markup leak. Single source of truth for both call sites.
PLACEHOLDER_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bTODO\b"), "TODO marker"),
    (re.compile(r"\bTBD\b"), "TBD marker"),
    (re.compile(r"\[\s*translate\s*\]", re.IGNORECASE), "[translate] placeholder"),
    (re.compile(r"<\s*translate\s*>", re.IGNORECASE), "<translate> placeholder"),
    (re.compile(r"\{\{|\}\}"), "mustache template braces {{ or }}"),
    (re.compile(r"(?<![A-Za-z0-9_])undefined(?![A-Za-z0-9_])"), "'undefined' leak"),
]

TEMPLATE_VAR_RE: re.Pattern[str] = re.compile(r"\{[a-zA-Z0-9_]+\}")

BLOCKS: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["blocks"],
    "additionalProperties": False,
    "properties": {
        "blocks": {
            "type": "array",
            "minItems": 4,
            # 45, not 18 (2026-11-05): the founder's coverage contract (the chapter
            # is the unit of teaching - every section, in-text question and exercise)
            # needs more blocks than the original 18; the founder's own rebuilt
            # example carries ~28 content blocks for one chapter. The prompt states
            # the same budget - prompt and schema must never contradict each other.
            "maxItems": 45,
            "items": {
                "type": "object",
                "required": ["id", "type", "spec", "citations"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "pattern": "^b-[0-9]{2}$"},
                    "type": {"enum": BLOCK_TYPES},
                    "citations": {"type": "array", "items": CITATION},
                    "spec": {"type": "object"},
                    # ---- additive block metadata (P1, 2026-11-15) -----------
                    # Optional on purpose: every v9 draft stays valid, and the
                    # renderer derives what an older draft does not carry.
                    # `section_id` is the lesson section the block teaches
                    # (`factory/sections.py` resolves it deterministically when
                    # absent); `concept_id` is the section-scoped concept key the
                    # harness stamps at render time; `difficulty` and
                    # `expected_time_ms` describe a check (P2 owns real time
                    # priors - this field just carries them when they exist).
                    "section_id": {"type": "string", "pattern": "^sec-[0-9]{2}$"},
                    "concept_id": {"type": "string", "minLength": 3},
                    "difficulty": {"enum": ["easy", "medium", "hard"]},
                    "expected_time_ms": {
                        "type": "integer",
                        "minimum": 1000,
                        "maximum": 1800000,
                    },
                },
            },
        },
    },
}

# Failure categories for review issues (2026-11-08): every 09-review finding
# carries one, so cross-run ledgers can name the classes that prompting and
# generation should target.
REVIEW_CATEGORIES = [
    "answer_key",
    "fact",
    "drawn_behaviour",
    "inconsistency",
    "visual_language",
    "frame",
    "accessibility",
    "rendering",
    "concept_map",
    "other",
]

# Merged 09 reports also carry deterministic code-rule findings. Keep the
# model-facing REVIEW_CALL_REPORT enum closed, but let the harness report name
# the code-side classes that actually occur in production.
HARNESS_REVIEW_CATEGORIES = REVIEW_CATEGORIES + ["content", "numeric", "glossary"]

CHECK_REPORT = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["verdict", "issues"],
    "additionalProperties": False,
    "properties": {
        "verdict": {"enum": ["pass", "fail"]},
        "issues": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["severity", "message"],
                "additionalProperties": False,
                "properties": {
                    "block_id": {"type": "string"},
                    "severity": {"enum": ["fatal", "major", "minor"]},
                    # Optional (2026-11-08): 09-review's split calls tag every
                    # issue with a failure category; the ledger aggregates them
                    # so prompting improvements can target the common classes.
                    # 03-check does not emit it yet.
                    "category": {"enum": REVIEW_CATEGORIES},
                    "message": {"type": "string", "minLength": 10},
                },
            },
        },
    },
}

INTERACTIVE = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["id", "files"],
    "additionalProperties": False,
    "properties": {
        "id": {"type": "string"},
        "files": {
            "type": "object",
            "required": [],
            "additionalProperties": {"type": "string"},
            "description": "Map of filename (page.js / page.css fragment names) to full file content.",
        },
    },
}

# ---- 04-repair: the content catcher. Replacement blocks use the SAME block
# item schema as BLOCKS; the orchestrator merges them into the current draft
# by id (a flagged block with no replacement is removed).
# Concept-map sync through repair (optional): a corrected section -> curated
# concept map. Keys must match current section ids; values must be curated
# concept ids; every curated concept must own at least one section. Optional;
# when absent the previous map is kept (10-reviewfix "default keep previous").
_CONCEPT_MAP_FIELD = {
    "type": "object",
    "additionalProperties": {"type": "string", "minLength": 1},
    "description": (
        "Corrected section -> curated-concept map. Keys match current lesson "
        "section ids; values are curated syllabus concept ids; no orphan "
        "concept. Optional; omit to keep the previous map."
    ),
}

FIX_PLAN = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["analysis", "files"],
    "additionalProperties": False,
    "properties": {
        "analysis": {"type": "string", "minLength": 20},
        "files": {
            "type": "object",
            "additionalProperties": {"type": "string"},
            "description": "Full replacement content for the topic-local files being fixed.",
        },
        # Spec-correction channel (2026-11-09): the reviewer gates the page
        # the renderer drew (index.html) - errors in block CONTENT (wrong
        # diagram geometry, wrong caption) live in the block specs, not in
        # page.js. The fixer returns corrected FULL block objects here; the
        # harness merges them by id and re-renders the page body from the
        # corrected specs (renderer re-runs the blocks-to-body path, so
        # index.html still has exactly one writer). Simulations are excluded
        # (their behavior is page.js draw code, owned by 05/10 boundary).
        # Optional; omit when the defect is code-only.
        "blocks": {
            "type": "array",
            "minItems": 1,
            "items": BLOCKS["properties"]["blocks"]["items"],
        },
        # Concept-map sync (optional; same contract as REPAIR): a corrected
        # section -> curated-concept map. Keys match current section ids;
        # values are curated concept ids; no orphan concept; the gate
        # re-derives coverage each round. Omit to keep the previous map.
        "concept_map": _CONCEPT_MAP_FIELD,
    },
}

# REVIEW_REPORT is its OWN schema (issue #118, 2026-11-27): it used to alias
# CHECK_REPORT, whose `additionalProperties: false` rejects the `concept_map`
# field every real 09-review report now carries (the EFFECTIVE map the verdict
# judged; a resume re-derives it from the artifact). Same verdict/issues
# shape, plus the judged map (absent = no map in effect; {} = explicitly
# empty). The model-facing 09 sub-calls remain REVIEW_CALL_REPORT (issues
# only) - this schema describes the merged harness report.
REVIEW_REPORT = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["review_contract_version", "verdict", "issues"],
    "additionalProperties": False,
    "properties": {
        "review_contract_version": {"const": "2"},
        "verdict": {"enum": ["pass", "fail"]},
        "issues": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["severity", "message"],
                "additionalProperties": False,
                "properties": {
                    "block_id": {"type": "string"},
                    "severity": {"enum": ["fatal", "major", "minor"]},
                    "category": {"enum": HARNESS_REVIEW_CATEGORIES},
                    "rule": {"type": "string"},
                    "message": {"type": "string", "minLength": 10},
                },
            },
        },
        "concept_map": _CONCEPT_MAP_FIELD,
        "concept_map_chapter_id": {"type": "string", "minLength": 1},
    },
}

# 09-review sub-call contract (2026-11-08 split): ISSUES ONLY. The verdict is
# computed by the harness from severities - the rule that used to be prompt
# prose ("fail only if at least one fatal") is now code (guarantee in the
# harness, not in the prompt), and each call carries a smaller task.
REVIEW_CALL_REPORT = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["issues"],
    "additionalProperties": False,
    "properties": {
        "issues": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["severity", "category", "message"],
                "additionalProperties": False,
                "properties": {
                    "block_id": {"type": "string"},
                    "severity": {"enum": ["fatal", "major", "minor"]},
                    "category": {"enum": REVIEW_CATEGORIES},
                    "message": {"type": "string", "minLength": 10},
                },
            },
        },
    },
}


# ---- 02-generate: the one giant generation call (Curator + Synthesizer +
# Instructional Designer in a single model call). Sub-schemas are reused
# verbatim (minus their $schema markers) so the contracts stay identical.
def _sub(schema: dict) -> dict:
    s = {k: v for k, v in schema.items() if k != "$schema"}
    return s


GENERATED = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["ground_truth", "lesson", "blocks"],
    "additionalProperties": False,
    "properties": {
        "ground_truth": _sub(GROUND_TRUTH),
        "lesson": _sub(LESSON),
        "blocks": _sub(BLOCKS),
        # Additive (2026-11-25, the pipeline-produced section -> curated-concept
        # map): {lesson section id: curated syllabus concept id}. Optional -
        # 09-review verifies coverage against the manifest + syllabus; the
        # tracked sources/syllabus/chapters/<chapter_id>.concept-map.json is
        # persisted from it on pass.
        "concept_map": {
            "type": "object",
            "additionalProperties": {"type": "string", "minLength": 1},
        },
    },
}


REPAIR = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["analysis", "blocks"],
    "additionalProperties": False,
    "properties": {
        "analysis": {"type": "string", "minLength": 20},
        "blocks": {
            "type": "array",
            "minItems": 1,
            "items": BLOCKS["properties"]["blocks"]["items"],
        },
        "concept_map": _CONCEPT_MAP_FIELD,
    },
}

# ---- 10a-translate / 10b-transcheck / 10c-transrepair (CP-TRN-001) ---------
TRANSLATED_META_PAYLOAD: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["title", "objectives", "sections", "glossary", "sim_strings"],
    "additionalProperties": False,
    "properties": {
        "title": {"type": "string", "minLength": 2},
        "objectives": {
            "type": "array",
            "minItems": 2,
            "items": {"type": "string", "minLength": 10},
        },
        "sections": {
            "type": "array",
            "minItems": 2,
            "items": {
                "type": "object",
                "required": ["id", "title", "paragraphs"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "pattern": "^sec-[0-9]{2}$"},
                    "title": {"type": "string", "minLength": 2},
                    "paragraphs": {
                        "type": "array",
                        "minItems": 1,
                        "items": {"type": "string", "minLength": 20},
                    },
                },
            },
        },
        "glossary": {
            "type": "array",
            "minItems": 2,
            "items": {
                "type": "object",
                "required": ["term", "definition"],
                "additionalProperties": False,
                "properties": {
                    "term": {"type": "string", "minLength": 2},
                    "definition": {"type": "string", "minLength": 8},
                },
            },
        },
        "sim_strings": {
            "type": "object",
            "additionalProperties": {
                "type": "object",
                "additionalProperties": {"type": "string"},
            },
            "description": "Map of simulation block_id -> {string_key: translated_label}.",
        },
    },
}

TRANSLATED_TEXT_PAYLOAD: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["paragraphs"],
    "additionalProperties": False,
    "properties": {
        "paragraphs": {
            "type": "array",
            "minItems": 1,
            "items": {"type": "string", "minLength": 10},
        }
    },
}

TRANSLATED_WORKED_EXAMPLE_PAYLOAD: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["problem", "steps", "answer"],
    "additionalProperties": False,
    "properties": {
        "problem": {"type": "string", "minLength": 10},
        "steps": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["title", "detail"],
                "additionalProperties": False,
                "properties": {
                    "title": {"type": "string", "minLength": 2},
                    "detail": {"type": "string", "minLength": 5},
                },
            },
        },
        "answer": {"type": "string", "minLength": 1},
    },
}

TRANSLATED_CHECK_MCQ_PAYLOAD: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["question", "options", "explanation", "expected_understanding"],
    "additionalProperties": False,
    "properties": {
        "question": {"type": "string", "minLength": 5},
        "options": {
            "type": "array",
            "minItems": 2,
            "items": {"type": "string", "minLength": 1},
        },
        "explanation": {"type": "string", "minLength": 5},
        "expected_understanding": {"type": "string", "minLength": 5},
    },
}

TRANSLATED_CHECK_NUMERIC_PAYLOAD: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["question", "explanation", "expected_understanding"],
    "additionalProperties": False,
    "properties": {
        "question": {"type": "string", "minLength": 5},
        "explanation": {"type": "string", "minLength": 5},
        "expected_understanding": {"type": "string", "minLength": 5},
    },
}

TRANSLATED_REVEAL_PAYLOAD: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["title", "steps"],
    "additionalProperties": False,
    "properties": {
        "title": {"type": "string", "minLength": 2},
        "steps": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["title", "detail"],
                "additionalProperties": False,
                "properties": {
                    "title": {"type": "string", "minLength": 2},
                    "detail": {"type": "string", "minLength": 5},
                },
            },
        },
    },
}

TRANSLATED_DIAGRAM_PAYLOAD: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["caption", "svg_aria_label", "svg_texts"],
    "additionalProperties": False,
    "properties": {
        "caption": {"type": "string", "minLength": 5},
        "svg_aria_label": {"type": "string"},
        "svg_texts": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "text"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "pattern": "^t-[0-9]+$"},
                    "text": {"type": "string", "minLength": 1},
                },
            },
        },
    },
}

TRANSLATED_SIMULATION_PAYLOAD: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": [
        "title",
        "description",
        "learning_goal",
        "controls",
        "default_behaviour",
    ],
    "additionalProperties": False,
    "properties": {
        "title": {"type": "string", "minLength": 2},
        "description": {"type": "string", "minLength": 5},
        "learning_goal": {"type": "string", "minLength": 5},
        "controls": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "label"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string"},
                    "label": {"type": "string", "minLength": 1, "maxLength": 32},
                },
            },
        },
        "default_behaviour": {"type": "string", "minLength": 5},
    },
}

TRANSLATION_REVIEW_CATEGORIES = [
    "physics_meaning",
    "glossary_term",
    "untranslated_leak",
    "hallucinated_content",
    "grade_register",
    "awkward_phrasing",
]

TRANSLATION_REVIEW_CALL_REPORT: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["issues"],
    "additionalProperties": False,
    "properties": {
        "issues": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["block_id", "severity", "category", "message"],
                "additionalProperties": False,
                "properties": {
                    "block_id": {
                        "type": "string",
                        "pattern": "^(b-00-meta|b-[0-9]{2})$",
                    },
                    "severity": {"enum": ["fatal", "major", "minor"]},
                    "category": {"enum": TRANSLATION_REVIEW_CATEGORIES},
                    "message": {"type": "string", "minLength": 15},
                },
            },
        }
    },
}

# ---- manifest.json v2 (P1, 2026-11-15) --------------------------------------
# The topic manifest is the product layers' handoff (FEATURE-MAP: catalogue,
# drawer, block_view). v2 is ADDITIVE: every v1 key keeps its meaning, so an old
# manifest still loads and a v2 reader must treat the new keys as optional.
# `additionalProperties` stays open because later stages legitimately extend the
# same file (10d adds CP-TRN-004 localization metadata, 12 adds narration).
# Honesty rule: a value we do not know is ABSENT, never a placeholder - hence
# nothing is required beyond what the artifact itself proves.
MANIFEST_V2: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["course_id", "class", "topic_slug", "title", "chapter"],
    "properties": {
        "manifest_version": {"type": "integer", "minimum": 1},
        "chapter_id": {"type": "string", "pattern": "^class-[0-9]{1,2}-[a-z0-9-]+$"},
        "lesson_id": {"type": "string", "pattern": "^class-[0-9]{1,2}-[a-z0-9-]+$"},
        "course_id": {"type": "string", "pattern": "^class-[0-9]{1,2}-[a-z]+$"},
        "subject": {"type": "string"},
        "class": {"type": "integer"},
        "topic_slug": {"type": "string", "minLength": 1},
        "title": {"type": "string", "minLength": 1},
        "lesson_title": {"type": "string"},
        "status": {"enum": ["live", "lesson_only", "in_development"]},
        "languages": {
            "type": "object",
            "required": ["default", "available"],
            "properties": {
                "default": {"type": "string", "minLength": 2},
                "available": {
                    "type": "array",
                    "minItems": 1,
                    "items": {"type": "string"},
                    "uniqueItems": True,
                },
                "missing": {
                    "type": "array",
                    "items": {"type": "string"},
                    "uniqueItems": True,
                },
            },
        },
        "counts": {
            "type": "object",
            "additionalProperties": {"type": "integer", "minimum": 0},
        },
        "concepts": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["concept_id", "section_id", "title"],
                "properties": {
                    "concept_id": {"type": "string", "minLength": 3},
                    "section_id": {"type": "string", "pattern": "^sec-[0-9]{2}$"},
                    "title": {"type": "string"},
                },
            },
        },
        "sections": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "title", "concept_id", "block_ids"],
                "properties": {
                    "id": {"type": "string", "pattern": "^sec-[0-9]{2}$"},
                    "title": {"type": "string"},
                    "concept_id": {"type": "string", "minLength": 3},
                    "block_ids": {
                        "type": "array",
                        "items": {"type": "string", "pattern": "^b-[0-9]{2}$"},
                        "uniqueItems": True,
                    },
                },
            },
        },
        "blocks": {
            "type": "object",
            "description": "block id -> {type, section_id, concept_id}: the block->section map.",
            "additionalProperties": {
                "type": "object",
                "required": ["type", "section_id", "concept_id"],
                "properties": {
                    "type": {"enum": BLOCK_TYPES},
                    "section_id": {"type": "string", "pattern": "^sec-[0-9]{2}$"},
                    "concept_id": {"type": "string", "minLength": 3},
                },
            },
        },
        "exam_weight": {"type": "number", "minimum": 0},
        "pipeline_version": {"type": "string", "minLength": 1},
        "content_hash": {"type": "string", "pattern": "^sha256:[0-9a-f]{64}$"},
        "chapter": {
            "type": "object",
            "required": ["title", "book"],
            "properties": {
                "query": {"type": "string"},
                "title": {"type": "string", "minLength": 1},
                "book": {"type": "string"},
                "pages": {"type": "array"},
                "number": {"type": ["integer", "null"]},
            },
        },
        "sources": {"type": "array"},
        "generated_at": {"type": "string"},
        "run_id": {"type": "string"},
        "block_counts": {"type": "object"},
    },
}


SCHEMAS = {
    "generated": GENERATED,
    "ground_truth": GROUND_TRUTH,
    "lesson": LESSON,
    "blocks": BLOCKS,
    "check_report": CHECK_REPORT,
    "repair": REPAIR,
    "interactive": INTERACTIVE,
    "fix_plan": FIX_PLAN,
    "review_report": REVIEW_REPORT,
    "review_call": REVIEW_CALL_REPORT,
    "translated_meta": TRANSLATED_META_PAYLOAD,
    "translated_text": TRANSLATED_TEXT_PAYLOAD,
    "translated_worked_example": TRANSLATED_WORKED_EXAMPLE_PAYLOAD,
    "translated_check_mcq": TRANSLATED_CHECK_MCQ_PAYLOAD,
    "translated_check_numeric": TRANSLATED_CHECK_NUMERIC_PAYLOAD,
    "translated_reveal": TRANSLATED_REVEAL_PAYLOAD,
    "translated_diagram": TRANSLATED_DIAGRAM_PAYLOAD,
    "translated_simulation": TRANSLATED_SIMULATION_PAYLOAD,
    "translation_review_call": TRANSLATION_REVIEW_CALL_REPORT,
    "manifest_v2": MANIFEST_V2,
}

# Assessment-content handoffs (P2, 2026-11-17): the separate factory.assessment
# entrypoint (HANDSHAKE Q-1) keeps its schemas in factory/assessment/schemas.py
# so the A1-A6 contracts are reviewable next to the stages that produce them;
# they are registered here so every schema in the repo has ONE registry.
from .assessment.schemas import ASSESSMENT_SCHEMAS as _ASSESSMENT_SCHEMAS

SCHEMAS.update(_ASSESSMENT_SCHEMAS)

# Exam/series handoffs (P3, 2026-11-17): the separate factory.exam entrypoint
# (stages E1-E4) keeps its schemas in factory/exam/schemas.py next to the stages
# that produce them; registered here so every schema in the repo has ONE
# registry (same rule as the assessment contracts above).
from .exam.schemas import EXAM_SCHEMAS as _EXAM_SCHEMAS

SCHEMAS.update(_EXAM_SCHEMAS)
