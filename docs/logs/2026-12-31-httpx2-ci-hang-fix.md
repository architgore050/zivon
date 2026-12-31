# 2026-12-31 — Unblock CI Tests job: `llm_manager` on `httpx2`

## Root cause

`openai==3.46.0` now requires `httpx2<3,>=2.12.0` (and `langchain-openai` resolves its SDK transport from it via `langchain_openai._compat.httpx`). `llm_manager/client.py` still imported classic `httpx` and passed `httpx.Timeout` / `httpx.Client` into `ChatOpenAI`, so `httpx2._config.Timeout` rejected the object with `TypeError: Invalid timeout: expected a number, None, a tuple or httpx2.Timeout, got <class 'httpx.Timeout'>`. Inside the service node that exception is raised on the background `feed` thread of `/v1/chat/completions`; the error never reached the HTTP response, so the test hung until the 6 h CI job timeout (observed on PRs #150/#157/#160).

## Fix

- `llm_manager/client.py`: `import httpx2 as httpx` (scoped to this module, with a comment). No global `sys.modules["httpx"]` alias — FastAPI `TestClient`, `factory/narration/timbre.py`, `voice/brain_client.py`, `backend/auth/*`, and the narration tests still need classic `httpx`.
- `requirements.txt` and `llm_manager/requirements.txt`: explicit `httpx2==2.18.4` pin alongside `httpx==0.28.1` (deterministic SDK transport; classic `httpx` retained for the other consumers).
- `docker/smoke_test.py`: import-check `httpx2` alongside `httpx`.
- `testing/content_factory/unit/test_llm_manager.py`: `TestHttpx2Transport` regression test pinning `httpx2.Client` / `httpx2.Timeout` on the `llm_manager` plumbing and asserting global `httpx` is untouched.

## Verification (key-free, deterministic; Python 3.12 venv, `torch==2.15.0+cpu` + `requirements.txt`)

- **Before:** `timeout 90 python -m unittest testing.content_factory.unit.test_llm_manager_service -v` → 2 failures (`502 != 200`), `TypeError: Invalid timeout ...` in `Thread-13 (feed)`, killed by `timeout` (exit 124) — the CI hang.
- **After:** same command → `Ran 11 tests in 8.937s — OK` (exit 0).
- `python -m unittest discover -s testing/content_factory/unit -t . -v` → 444 tests OK in 30.9 s.
- `python -m unittest discover -s testing/evals -t . -v` → 94 tests OK in 106.1 s.
- `python -m evals run --suite smoke --mock` → PASS (25 cards, 24 pass / 1 skip, 0 model calls, 36.7 s).
- `PYTHONPATH=. python docker/smoke_test.py` → smoke test passed (incl. `httpx`, `httpx2`, `langchain_openai`).
- Other `httpx` consumers: `testing/translation` 15 OK, `testing/narration` 137 OK, `testing/backend/test_auth_google_transport` 6 OK; `ruff check .` + `ruff format --check .` clean.

## Residual risks

- No Docker image build / trivy scan run locally (CI's `docker`, `llm-manager-image`, `deps` jobs remain the arbiter for packaged pins).
- `llm_manager/requirements.txt` pins `openai==3.56.0` (node image) while root `requirements.txt` pins `openai==3.46.0` (factory/CI); both require `httpx2<3,>=2.12.0`, so `httpx2==2.18.4` satisfies both today. A future `openai` major or `httpx2` pin bump needs both files updated together.
