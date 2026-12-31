"""Core-backend image contract: `llm_manager` + design assets ship in-process (PL3).

`backend/app.py::_wire_artifact_builder` imports `llm_manager.LLMConfig` and
calls `default_design_context()` (`backend/personalized/artifact_prompt.py`) at
boot when artifact builds are enabled. The core-backend monolith has no
llm-manager service node, so `Dockerfile.backend` must COPY the library, its
compatible transport pins (`backend/requirements.txt`), AND the live design
assets (the §10.6/§10.7 doctrine and the shell CSS palette). Without any of
them, the shipped image catches the error in `_wire_artifact_builder`'s broad
`except` and silently fails closed (`personalized_artifact_builder = None`)
even with valid `ZIVON_PERSONALIZED_*` config. Local/CI tests on the full repo
hide the gap unless they exercise the Dockerfile's exact COPY set.

Key-free and deterministic: no model calls, no image build required.
"""

from __future__ import annotations

import os
import shutil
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
REQUIRED_COPY_LINES = (
    "COPY llm_manager ./llm_manager",
    "COPY docs/frontend/design-doctrine.md ./docs/frontend/design-doctrine.md",
    "COPY frontend/assets/zivon.css ./frontend/assets/zivon.css",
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


def _dockerfile_copy_specs() -> list[tuple[str, str]]:
    """Parse active `COPY <src> <dest>` lines from Dockerfile.backend."""
    specs: list[tuple[str, str]] = []
    for line in (ROOT / "Dockerfile.backend").read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if len(parts) >= 3 and parts[0] == "COPY":
            specs.append((parts[1], parts[2].removeprefix("./")))
    return specs


class BackendImageLlmManagerContractTest(unittest.TestCase):
    """Static packaging contract plus simulated-image subprocess checks."""

    def test_dockerfile_copies_llm_manager_onto_pythonpath(self) -> None:
        dockerfile = (ROOT / "Dockerfile.backend").read_text(encoding="utf-8")
        self.assertIn("ENV PYTHONUNBUFFERED=1", dockerfile)
        self.assertIn("PYTHONPATH=/app", dockerfile)
        self.assertIn(REQUIRED_COPY_LINES[0], dockerfile)
        # Code COPY must follow the deps install for layer caching.
        self.assertLess(
            dockerfile.index("RUN pip install --no-cache-dir"),
            dockerfile.index(REQUIRED_COPY_LINES[0]),
        )

    def test_dockerfile_copies_runtime_design_assets(self) -> None:
        dockerfile = (ROOT / "Dockerfile.backend").read_text(encoding="utf-8")
        for line in REQUIRED_COPY_LINES[1:]:
            self.assertIn(line, dockerfile)
            self.assertGreater(
                dockerfile.index(line),
                dockerfile.index("RUN pip install --no-cache-dir"),
            )
        specs = dict(_dockerfile_copy_specs())
        self.assertEqual(
            specs["docs/frontend/design-doctrine.md"],
            "docs/frontend/design-doctrine.md",
        )
        self.assertEqual(
            specs["frontend/assets/zivon.css"], "frontend/assets/zivon.css"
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
        # Fresh interpreter with the heavy optional packages and other service
        # packages poisoned (absent), matching Dockerfile.backend. Residual:
        # site-packages are inherited from the test runner, so exact installed
        # versions are arbitrated by CI's backend-image build + trivy gate;
        # this checks the import surface and compatible httpx2 transport.
        script = """
import sys
for banned in ("torch", "pdfplumber", "playwright", "fastembed",
               "sentence_transformers", "factory", "dashboard",
               "llm_manager.service"):
    sys.modules[banned] = None
import httpx
import llm_manager
import llm_manager.client as client
import backend.personalized.artifact_prompt as prompt

assert httpx.__version__.startswith("0.28."), httpx.__version__
assert client.httpx.__name__ == "httpx2", "llm_manager must use httpx2 transport"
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

    def test_create_app_wires_the_artifact_builder_in_simulated_image_copy_set(
        self,
    ) -> None:
        """Boot with artifact builds enabled using ONLY Dockerfile.backend's COPY set.

        Recreates `/app` in a temp dir from every active COPY line, so a missing
        `llm_manager`, doctrine, or CSS COPY makes boot wiring fail closed here
        exactly as it would in the shipped image (no model calls).
        """
        with tempfile.TemporaryDirectory() as tmp:
            image_root = Path(tmp) / "app"
            image_root.mkdir()
            for src, dest in _dockerfile_copy_specs():
                source = ROOT / src
                target = image_root / dest
                target.parent.mkdir(parents=True, exist_ok=True)
                if source.is_dir():
                    shutil.copytree(source, target, dirs_exist_ok=True)
                else:
                    shutil.copy2(source, target)

            script = """
from backend import BackendConfig, create_app
from backend.personalized.artifact_prompt import LLMManagerArtifactBuilder

cfg = BackendConfig(
    db_url="sqlite:///:memory:",
    env="test",
    runs_dir="runs",
    cold_staging_dir="cold",
    auth_cookie_secure=True,
    app_base_url="https://app.test",
    personalized_artifact_build_enabled=True,
    personalized_llm_base_url="https://opencode.example/v1",
    personalized_llm_api_key="runtime-secret",
)
app = create_app(cfg)
builder = app.state.personalized_artifact_builder
assert isinstance(builder, LLMManagerArtifactBuilder), builder
assert len(builder._design.doctrine_hash) == 64
assert builder._design.palette_block
print("ok")
"""
            env = dict(os.environ)
            env["PYTHONPATH"] = str(image_root)
            result = subprocess.run(
                [sys.executable, "-c", script],
                cwd=image_root,
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(
                result.returncode,
                0,
                f"simulated image boot wiring failed:\n"
                f"stdout={result.stdout}\nstderr={result.stderr}",
            )
            self.assertIn("ok", result.stdout)


if __name__ == "__main__":
    unittest.main()
