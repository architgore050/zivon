# syntax=docker/dockerfile:1
# Zivon content factory image.
#   Build:  docker build -t zivon-factory:0.3.23 .
#   Smoke:  docker run --rm zivon-factory:0.3.23

FROM python:3.12-slim

# Python writes logs immediately (critical inside containers) and skips .pyc files.
# Playwright browsers and HuggingFace models live in fixed, non-home paths so the
# app user (below) and any mounted volume can reach them.
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PLAYWRIGHT_BROWSERS_PATH=/opt/playwright \
    HF_HOME=/app/.cache/huggingface

WORKDIR /app

# Freshen the Debian layer under the floating python:3.12-slim base (same fix
# as Dockerfile.llm-manager, same reason): the base ships a frozen apt index
# from its build date, so fixes published afterwards are invisible until
# apt-get update runs. The newest 3.12-slim build (2026-11-08) still carries
# zlib1g 1:1.3.dfsg+really1.3.1-1+b1 — trivy HIGH, fixes out (CVE-2026-85091
# heap overflow in gz_vacate, CVE-2026-76844). Whole-tree and unpinned: Debian
# drops old point revisions from the archive, so pins rot.
# hadolint ignore=DL3008
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && apt-get upgrade -y --no-install-recommends \
    # libatomic1: playwright >=1.65 (2026-11-10 drift) bundles a Node driver that
    # links libatomic.so.1; slim lacks it and `playwright install --with-deps`
    # must run the driver BEFORE it knows which deps to apt-install — explicit
    # here breaks that chicken-and-egg at any playwright version.
    && apt-get install -y --no-install-recommends libatomic1 \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Install dependencies BEFORE copying code.
# Docker caches each instruction as a layer: as long as requirements.txt is
# unchanged, rebuilding after a code edit reuses this (slow) layer instantly.
COPY requirements.txt .
# CPU-only torch first: the default PyPI torch wheel bundles CUDA libraries this
# pipeline never uses (config: retrieval.device=cpu). Saves ~2 GB in the image.
# The third pip line is the trivy HIGH gate: torch pins setuptools==78.1.0
# exactly, but 78.1.0 and its VENDORED jaraco.context/wheel copies carry HIGH
# CVEs. setuptools 84.2.1 is clean and vendors the fixed jaraco.context 6.1.0 +
# wheel 0.46.3; the top-level pins cover base-image drift too. The torch pin
# conflict is a pip warning only - torch uses setuptools at build time, not at
# runtime.
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.15.0+cpu \
    && pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir setuptools==84.2.1 wheel==0.46.2 jaraco.context==6.1.0

# Separate layer: a playwright-side failure must not re-download pip's wheels
# (the pip layer above stays cached when this one is re-run). Browsers land in
# /opt/playwright via PLAYWRIGHT_BROWSERS_PATH.
RUN playwright install --with-deps chromium \
    && chmod -R a+rX /opt/playwright

# Copy the rest of the repo. .dockerignore decides what actually lands here.
COPY . .

# Never run as root: create a plain user and hand it the app directory.
# Fixed UID + numeric USER: a named USER cannot be verified non-root by kubelets
# (deployment gotcha 1) and is flagged by hadolint (DL3066).
RUN useradd --create-home --uid 1000 app \
    && mkdir -p /app/runs /app/sources/pdfs /app/sources/cache /app/.cache/huggingface \
    && chown -R app:app /app
USER 1000

# Python sets sys.path[0] to the *script's* directory, so a script in docker/
# cannot see the factory/ package at /app without this. Placed here (after the
# slow pip layer) so changing it doesn't invalidate the dependency cache.
ENV PYTHONPATH=/app

# Default command: import-everything smoke test (CI will reuse this).
# Override at runtime for a real pipeline run, e.g.:
#   docker run --rm -e ZIVON_BASE_URL -e ZIVON_MODEL -e ZIVON_API_KEY \
#     zivon-factory:0.3.23 python pipeline.py "Motion" --class 9
CMD ["python", "docker/smoke_test.py"]
