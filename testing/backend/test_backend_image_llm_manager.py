"""Core-backend image contract: `llm_manager` is packaged in-process (PL3).

`backend/app.py::_wire_artifact_builder` and
`backend/personalized/artifact_prompt.py` import `llm_manager` at boot/import
time (D-PL-07, ADR-0030). The core-backend monolith has no llm-manager service
node, so `Dockerfile.backend` must COPY the library and `backend/requirements.txt`
must carry its compatible transport pins. Without either, the artifact builder
silently fails closed (`503`/fallback) in the shipped image even though the
local/CI test environment (root `requirements.txt`) hides the gap.

Key-free and deterministic: no model calls, no image build required.
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# Compatible pins from llm_manager/requirements.txt (httpx2 for openai>=3's SDK
# transport; classic httpx stays for FastAPI TestClient). fastapi + uvicorn are
# already pinned at the same versions in backend/requirements.txt.
REQUIRED_PINS = (
    "langchain-openai==1.8.4",
    "langchain-core==1.8.3",
    "openai==3.56.0",
    "httpx2==2.18.4",
    "httpx==0.28.1",
    "jsonschema>=4.26.0",
)
BANNED_DEPS = (
    "torch",
    "pdfplumber",
    "playwright",
    "fastembed",
    "sentence-transformers",
)


def _requirement_lines() -> list[str]:
    lines = (
        (ROOT / "backend" / "requirements.txt").read_text(encoding="utf-8").splitlines()
    )
    return [
        line.strip()
        for line in lines
        if line.strip() and not line.strip().startswith("#")
    ]


class BackendImageLlmManagerContractTest(unittest.TestCase):
    """Static packaging contract plus a clean subprocess import check."""

    def test_dockerfile_copies_llm_manager_onto_pythonpath(self) -> None:
        dockerfile = (ROOT / "Dockerfile.backend").read_text(encoding="utf-8")
        self.assertIn("ENV PYTHONUNBUFFERED=1", dockerfile)
        self.assertIn("PYTHONPATH=/app", dockerfile)
        self.assertIn("COPY llm_manager ./llm_manager", dockerfile)
        # Code COPY must follow the deps install for layer caching.
        self.assertLess(
            dockerfile.index("RUN pip install --no-cache-dir"),
            dockerfile.index("COPY llm_manager ./llm_manager"),
        )

    def test_backend_requirements_pin_compatible_llm_manager_transport(self) -> None:
        requirements = _requirement_lines()
        for pin in REQUIRED_PINS:
            self.assertIn(pin, requirements, f"missing compatible pin: {pin}")
        for banned in BANNED_DEPS:
            self.assertFalse(
                any(banned in r for r in requirements),
                f"the slim backend must not ship {banned}",
            )
        for duplicate_check in ("fastapi", "uvicorn", "httpx"):
            self.assertEqual(
                sum(1 for r in requirements if r.split("==")[0] == duplicate_check),
                1,
                f"duplicate {duplicate_check} pin in backend/requirements.txt",
            )

    def test_imports_succeed_under_slim_backend_dependencies(self) -> None:
        # Fresh interpreter with the heavy optional packages poisoned (absent),
        # matching Dockerfile.backend. Proves the shipped dependency set is
        # sufficient to import llm_manager and the artifact builder module.
        script = """
import sys
for banned in ("torch", "pdfplumber", "playwright", "fastembed", "sentence_transformers"):
    sys.modules[banned] = None
import httpx
import llm_manager
import backend.personalized.artifact_prompt as prompt

assert httpx.__version__.startswith("0.28."), httpx.__version__
assert hasattr(llm_manager, "LLMConfig")
assert hasattr(llm_manager, "LLMManager")
assert callable(prompt.builder_from_config)
assert callable(prompt.default_design_context)
print("ok")
"""
        env = dict(os.environ)
        env["PYTHONPATH"] = "."
        result = subprocess.run(
            [sys.executable, "-c", script],
            cwd=ROOT,
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            result.returncode,
            0,
            f"slim backend import failed:\nstdout={result.stdout}\nstderr={result.stderr}",
        )
        self.assertIn("ok", result.stdout)

    def test_create_app_wires_the_artifact_builder_when_route_configured(self) -> None:
        from backend import BackendConfig, create_app
        from backend.personalized.artifact_prompt import LLMManagerArtifactBuilder

        with tempfile.TemporaryDirectory() as tmp:
            cfg = BackendConfig(
                db_url="sqlite:///:memory:",
                env="test",
                runs_dir=str(Path(tmp) / "runs"),
                cold_staging_dir=str(Path(tmp) / "cold"),
                auth_cookie_secure=True,
                app_base_url="https://app.test",
                personalized_artifact_build_enabled=True,
                personalized_llm_base_url="https://opencode.example/v1",
                personalized_llm_api_key="runtime-secret",
            )
            app = create_app(cfg)
            self.assertIsInstance(
                app.state.personalized_artifact_builder, LLMManagerArtifactBuilder
            )


if __name__ == "__main__":
    unittest.main()
