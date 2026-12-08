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

- Front-end spec v0.1 (`specs/design.md`, from `specs/inspiration.md`): owner approved the palette and "market desk first".
- `feat/market-desk`: new home page `/` (`web/desk.html|css|js`): evidence strip, pulse cards per series in field colours, series detail (61.8/38.2) with flags and forecast band, side-by-side matrix, audit. Uses `after`, `forecast_note`, `flags`. Old workstation kept at `/ops`. Checked in the browser at 1280 px. Light ground chosen by default.
- Tests: 29 Python, 8 JS, all passing.

- Market desk merged into `main` (`a0b960b`).
- `feat/ops-room` (PW3): new operations room at `/ops` (`web/ops.html|css|js`). Owner chose the scene: Moroccan phosphate route, Khouribga mine → Jorf Lasfar harbour. Five stations (control: dispatch office, scout: open pit, audit: washing plant, analyst: processing complex, signal: ship loader). States come only from `/api/state?after=<id>` events; errors stay on their station after the run; idle stations do not move; a granule moves only for a reported handoff. Spec recorded in `specs/design.md`. Old workstation moved to `/workstation`; it still holds thresholds and the assistant (PW4).
- Checked in the browser on a scratch database: idle, a staged failed run (errors kept on Control and Scout), and a live refresh with an offline stand-in feed (Scout working, then all idle). At phone width the scene is small but the roster carries the text.
- Tests: 30 Python, 10 JS, all passing. Usage at the end: 5-hour 30%, weekly 32%.

- `feat/signals` (PW4, branched from `feat/ops-room`): new page `/signals` (`web/signals.html|css|js`): thresholds at a glance per series in field colours (latest, level, difference in the series' own unit, at-or-above state, last alert), set a level with the rule stated plainly, alert inbox, evidence-only assistant with suggested questions. `PW.signal()` mirrors the store's at-or-above rule. Desk and operations room link to Signals. Spec added to `specs/design.md` (screen 3).
- Checked in the browser on a scratch database: saved a level below the latest Phosphates value → alert recorded and shown; assistant answered the forecast question from local evidence.
- Tests: 30 Python, 11 JS, all passing. Usage at the end: 5-hour 36%, weekly 33%.

- `chore/retire-workstation` (from `feat/signals`, owner approved): removed `web/index.html`, `app.js`, `port.js`, `style.css` and the `/workstation` route; `/workstation` returns 404 (tested). All pages and assets checked on the running app.
- Tests: 30 Python, 11 JS, all passing. Usage at the end: 5-hour 37%, weekly 33%.

### Next
1. Owner: review http://127.0.0.1:8765/ops and http://127.0.0.1:8765/signals, then merge `chore/retire-workstation` (it contains `feat/ops-room` and `feat/signals`).
2. Refresh the knowledge graph (`/graphify . --update`): the old workstation nodes (`port.js`, `app.js`) are gone and the new pages are not in it yet.
3. Brief, guide, FAQ and sources pages; dark ground option; check the desk at phone width.
4. A4 (optional): delete a rule, "at or below" alerts.

### Blocked
- Nothing.
