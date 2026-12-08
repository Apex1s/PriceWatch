# PROGRESS

## 2026-12-08 — Handover

### Done
- Baseline of the handed-over work committed on `main` (`f98d35e`). 20 Python tests pass.
- Added `AGENTS.md` (shared rules), a pointer file that imports it, and this file, on branch `chore/agent-docs`.
- Note: there was no git history, AGENTS.md or PROGRESS.md before this handover.

- Public repo created: https://github.com/Apex1s/PriceWatch (remote over HTTPS). `main` and `chore/agent-docs` pushed. Commits use the GitHub noreply email (set in this repo's git config).

- Knowledge graph built on branch `chore/graphify` (from `chore/agent-docs`): 177 nodes, 322 edges, 12 communities. Specs PW1–PW5 are linked to the code that implements them (INFERRED, to verify in the audit). Usage notes added to AGENTS.md.

- Spec audit on branch `chore/spec-audit`: `specs/audit.md`. PW1, PW2 and core G2 rules met; PW3/PW4 partial; PW5 and performance untested; no move flagging (A7) or source-age display (A8). The graph's spec→code links checked out.

- Usage rule changed: agents read plan usage themselves (AGENTS.md step 4).
- A5 `test/restart-persistence`: test proves reopening the store keeps audit records, rules and alerts (PW5).
- A2 + A3 `fix/ops-honesty`: a failed station keeps showing "Error" after the run stops; the daily refresh waits for a busy run instead of skipping a day (logged as a warning).
- A8 `feat/source-age`: latest observation shows "source data N months old", separate from refresh time. Checked in the running app. CI now also runs `node --test web/tests.test.js`.
- Merged everything above into `main` (`c108d78`), CI green.
- Owner decision: backend first; the front end is specified later with the owner. Design principles drafted in `specs/design.md` (golden ratio, field-specific colors).
- A9 `feat/event-cursor`: `/api/state?after=<id>` returns only newer events (max 500); documented in `specs/openapi.json`.
- A6 `test/read-latency`: `test_perf.py` on the shipped seed; medians ~7 ms state, ~3 ms audit, ~1 ms brief (target 500 ms).
- A1 `fix/forecast-reason`: each series has `forecast_note` explaining a missing forecast (gap, too short, duplicate month).
- Merged into `main` (`3c001d1`), CI green.
- A7 `feat/unusual-moves`: owner chose "change above 3× typical monthly error". Method v1.1 in `specs/methodology.txt`; `analytics_pw.unusual_moves`; each series in `/api/state` carries `flags`. On the seed: 10–16 flags per series, mostly the 2021–22 spike.
- Tests: 28 Python, 6 JS, all passing.

### Next
1. Done: `feat/unusual-moves` merged (`6f95aa5`).
2. A4 (optional): delete a rule, "at or below" alerts — only if the owner wants them.
3. Front end: draft spec in `specs/design.md` (v0.1, from `specs/inspiration.md`); waiting for owner answers on palette, light/dark, ops-room scene, first screen.

### Blocked
- Nothing. Backend spec items are met; front end waits for the owner's spec.
