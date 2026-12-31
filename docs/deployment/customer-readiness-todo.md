# Customer-readiness todo — ready-to-prototype lock-in list (2026-11-23)

**Read this before declaring the Zivon prototype customer-ready.**

The prototype is customer-ready only when:

- the four Class 10 lessons work in the free prototype path (Light, Human Eye, Electricity, Magnetic Effects),
- the free voice loop + free lesson shell works end to end,
- the basic prototype deployment is not crashed or redirecting, and
- every item left below is either done or has an honest blocker + ready-when.

This is the lock-in list for ready-to-prototype with customers + basic deployment.

## Ready criteria

- Published Class 10 lessons: Light, Human Eye, Electricity, Magnetic Effects in EN/HI/Hinglish.
- Free lesson shell: `/app/class-10-physics/*`; free voice loop: speak a doubt → hear a spoken tutor response.
- Basic deploy smoke: `curl -I https://<public-base>/app`, no 500s, frontend serves, backend up, deploy not in dev/mock.

## What is left (lock-in list)

| # | Left work | Owner | Blocker / verification | Ready when |
|---|---|---|---|---|
| M1 | Magnetic Effects lesson regen + assessment bank | ready | PR #150 merged; `python scripts/verify_magnetic_manifest.py` exit 0, importer dry-run with Magnetic (60 rows), Magnetic `.items.json` A3-pass (2 minor warnings), 63 docs tests OK | done |
| M2 | Class 10 exam/series pack | founder-local/QA | 2026-12-31: with Magnetic `.items.json`, 71 items / 213 rows, 15 volume blockers left. Needs subjective-item schema support, a higher A3 per-chapter cap, and more content | `python -m factory.exam --class 10 --require-publishable` green or explicitly blocked |
| P1 | PL5 live judge + real teach-check-adapt session | founder-local | Key-free checks green (`bash scripts/pl-smoke.sh --fast`, mock full suite); backend image now ships `llm_manager` + design assets (PR #170). Real session blocked: `ZIVON_PERSONALIZED_*` unset and RAG index not built; judge route reachable, quota unverified | one real session recorded with timings/defects |
| D1 | Domain/DNS/host + SSH | founder | access/values missing | `curl -I https://<public>/app` + `ssh <host> true` |
| D2 | Postgres prod credentials + migration | founder/deploy | Local `.env.prod` validates 80/0/0 with generated secrets; real host + migration still missing | `docker compose --env-file .env.prod config` green + `alembic upgrade-from-empty` green |
| D3 | Session/admin secrets (`ZIVON_SESSION_TOKEN_KEY`, `ZIVON_IP_HASH_SALT`, `ZIVON_ADMIN_TOKEN`) | founder | Generated into `~/.config/zivon/prod-secrets.env` (0600); validator green locally | `python scripts/validate_prod_compose.py --env .env.prod` green on the VPS |
| D4 | TLS/ACME email | founder | values missing | Caddy cert request works; not staging |
| O1 | Google OAuth creds + redirect URI | founder | values missing | `/sign-in/google` redirects correctly |
| E1 | Email transport (SMTP/Resend) | founder | values missing | signup/reset returns 201; no SMTP errors |
| V1 | Free voice loop customer smoke | QA/customer | 218 voice tests + 22/22 local WebSocket smoke pass (PR #157 merged); needs HTTPS origin (D1–D4) and a phone | real-device audio round-trip works |

## Lock-down process

- Move an item to “ready” only after the **ready-when** check passes.
- If blocked, record the exact blocker and the exact command/check that proves it later.
- Do not claim customer-ready while anything above still has unrecorded work.
