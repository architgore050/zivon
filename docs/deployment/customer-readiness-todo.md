# Customer-readiness todo — ready-to-prototype lock-in list (2026-11-23; reordered 2026-12-31)

**Read this before declaring the Zivon prototype customer-ready.**

The prototype is customer-ready only when:

- the four Class 10 lessons work in the free prototype path (Light, Human Eye, Electricity, Magnetic Effects),
- the free voice loop + free lesson shell works end to end,
- the basic prototype deployment is not crashed or redirecting, and
- every item left below is either done or has an honest blocker + ready-when.

**Order of work (founder directive, 2026-12-31):** build-out items (P1, M2) come first;
**deployment is the LAST phase before user testing**, not part of the current build-out.
Users do NOT bring their own Google OAuth credentials — Zivon provides inference (the
Gemini API key is already linked). Google OAuth is not a customer-readiness item; the
existing OAuth code stays optional/deferred and working code is untouched.

This is the lock-in list for ready-to-prototype with customers + basic deployment.

## Ready criteria

- Published Class 10 lessons: Light, Human Eye, Electricity, Magnetic Effects in EN/HI/Hinglish.
- Free lesson shell: `/app/class-10-physics/*`; free voice loop: speak a doubt → hear a spoken tutor response.
- Basic deploy smoke: `curl -I https://<public-base>/app`, no 500s, frontend serves, backend up, deploy not in dev/mock.

## Ready (locked in)

| # | Item | Status / verification |
|---|---|---|
| M1 | Magnetic Effects lesson regen + assessment bank | **ready** — PR #150 merged; `python scripts/verify_magnetic_manifest.py` exit 0, importer dry-run with Magnetic (60 rows), Magnetic `.items.json` A3-pass (2 minor warnings), 63 docs tests OK |

## Active build-out (current phase)

| # | Left work | Owner | Blocker / verification | Ready when |
|---|---|---|---|---|
| P1 | PL5 live judge + real teach-check-adapt session | founder-local | Key-free checks green (`bash scripts/pl-smoke.sh --fast`, mock full suite); backend image now ships `llm_manager` + design assets (PR #170). Real session blocked: `ZIVON_PERSONALIZED_*` unset and RAG index not built; judge route reachable, quota unverified | one real session recorded with timings/defects |
| M2 | Class 10 exam/series pack | founder-local/QA | 2026-12-31: with Magnetic `.items.json`, 71 items / 213 rows, 15 volume blockers left. Pipeline/schema/cap support for written-response items landed on branch `fix/class-10-series-volume`; still blocked on **authoring and integrating** those items (25–30 per chapter) so the series minimums and per-paper chapter coverage can pass — see the plain-English note below | `python -m factory.exam --class 10 --require-publishable` green |

### M2 volume blockers, in plain English

The exam/series volume gate checks two things before a Class 10 pack can publish:
**minimum question counts** for each series (notably 100 hard questions for Challenge and
100 frequent-pattern questions for Loop, plus full-paper and per-chapter minimums) and
**per-paper chapter coverage** (every chapter must appear in every full-paper series).
The two content-pipeline limits that made those counts unreachable have been fixed in
`fix/class-10-series-volume`:

- The P2 item schema and A3 gate now express `short`, `case_based`, and `long`
  written-response items (`answer: {"kind": "open"}` plus a per-locale `model_answer`),
  which the exam blueprint assigns to papers.
- The A3 bank gate now allows 15–30 items per chapter (`max_items_per_chapter: 30`,
  `max_items_per_concept: 10`), so the 100-question Challenge and Loop minimums
  are reachable from four expanded banks.

**Remaining blocker is content:** the tracked Class 10 `.items.json` banks still
carry only the objective items (71 items / 213 rows), leaving **15 volume blockers:
5 series minimums + 10 chapter-coverage**. The content subagents' written-response
items must be integrated before M2 can be called ready. Exact PYQ stays dark until
`DEC-COMP-001` clearance.

## Deployment — final phase before user testing

Deployment is the LAST phase before user testing, not part of the current build-out.
It covers **robustness, efficiency, security, expansive testing, and the actual setup
step** (domain/DNS/host, Postgres, secrets, TLS, email transport, and a real-device
voice smoke). The **email support code exists and is tested** — SMTP/Resend adapters and
mocked-transport tests in `testing/backend/test_auth_email.py`, verification/reset
lifecycle tests in `testing/backend/test_auth.py`, and the signup → verification → login
and password-reset flows in `testing/e2e/test_flow_login.py` — but its **live setup
belongs in deployment**, not in the current build-out.

| # | Left work | Owner | Blocker / verification | Ready when |
|---|---|---|---|---|
| D1 | Domain/DNS/host + SSH | founder | access/values missing | `curl -I https://<public>/app` + `ssh <host> true` |
| D2 | Postgres prod credentials + migration | founder/deploy | Local `.env.prod` validates 80/0/0 with generated secrets; real host + migration still missing | `docker compose --env-file .env.prod config` green + `alembic upgrade-from-empty` green |
| D3 | Session/admin secrets (`ZIVON_SESSION_TOKEN_KEY`, `ZIVON_IP_HASH_SALT`, `ZIVON_ADMIN_TOKEN`) | founder | Generated into `~/.config/zivon/prod-secrets.env` (0600); validator green locally | `python scripts/validate_prod_compose.py --env .env.prod` green on the VPS |
| D4 | TLS/ACME email | founder | values missing | Caddy cert request works; not staging |
| E1 | Email transport (SMTP/Resend) | founder | values missing (code + mocked tests already exist; see above) | signup/reset returns 201; no SMTP errors |
| V1 | Free voice loop customer smoke | QA/customer | 218 voice tests + 22/22 local WebSocket smoke pass (PR #157 merged); needs HTTPS origin (D1–D4) and a phone | real-device audio round-trip works |

## Lock-down process

- Move an item to “ready” only after the **ready-when** check passes.
- If blocked, record the exact blocker and the exact command/check that proves it later.
- Do not claim customer-ready while anything above still has unrecorded work.
