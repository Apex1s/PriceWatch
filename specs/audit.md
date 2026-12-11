# Spec audit — G1/G2 vs code (2026-12-08)

Read-only review of `specs/release.md` and `specs/methodology.txt` against `core.py`, `app.py`, `analytics_pw.py`, `crew.py`, `web/core.js`, `web/app.js`. 20 Python tests pass. Nothing was changed.

Status: **Met** · **Partial** · **Gap** · **Untested** (implemented, no test proves it)

| Item | Status | Evidence | Gap / action |
|---|---|---|---|
| PW1 series, basis, history, provenance | Met | `Store.ingest` requires id/name/basis/unit/https source_url/license; rejects nonpositive, nonfinite, duplicate, future dates; UI has "No configured series" / "No observations" states | — |
| PW2 forecast, walk-forward MAE vs persistence, interval, insufficient history | Met | `analytics_pw.forecast`: persistence vs drift by expanding MAE, holdout `mae` vs `baseline_mae`, p90 error band, `None` under 12 months → "Insufficient history" | A1 fixed (`forecast_note`) |
| PW3 operations room: ordered events, handoffs, errors, honest idle | Met (A2, A3 fixed) | `Runtime.work` writes start/handoff/done/error events; `PW.ordered` sorts by id; idle when not running | A2, A3 |
| PW4 threshold alerts, brief, bounded assistant | Partial | `Store.rule/evaluate` (one alert per upward crossing), `/brief`, `Runtime.answer` keyword-bounded, refuses causes | A4 |
| PW5 restart keeps audit records and alerts | Met (A5 test) | All state in SQLite (`observations`, `runs`, `events`, `rules`, `alerts`) | A5 |
| G1 targets: cached reads <500 ms, daily refresh | Met (A6 test: ~7 ms) | `automatic()` refreshes on start, then every 24 h | A6 |
| G2 flag unusual genuine moves | Met in API (A7, Method v1.1) | `analytics_pw.unusual_moves`: change > 3× mean earlier absolute monthly change; `flags` on each series | UI not yet showing flags |
| G2 quality = coverage/freshness | Partial (A8 source age shown) | No quality or source-age indicator; `asof` is the last run time, not source age | A8 |
| G2 revisions append, unchanged re-import adds none | Met | `ingest` compares value+meta; `test_revision_preserves_original` | — |
| G2 reject invalid batch, no gap filling, no averaging | Met | Transaction rolls back (`test_invalid_batch_rolls_back`); forecast uses latest uninterrupted run only | — |
| G3 browser polls an event cursor | Met in API (A9); UI not yet using it | `/api/state` returns the last 180 events, not "events after id N" | A9 |

## Gaps, smallest first
- **A1** `_monthly_prices` treats two dates in one month as an error, so the UI says "insufficient history" instead of the real reason. Minor; BLS data is one point per month.
- **A2** After a run fails, `PW.worker` returns `idle` for every station once `running` is false, so the error is visible only in the event log, not on the station. PW3 says "see errors".
- **A3** If a refresh is already running when the daily timer fires, `rt.start()` returns False and the next try is 24 h later. Nothing is logged.
- **A4** Rules can only alert "at or above" and cannot be deleted. The spec doesn't require more; note it for users. **Done 2026-12-11 (owner approved):** a rule now has a direction (`above` default, or `below`) and can be deleted; recorded alerts stay. Schema: `rules.direction` added in place on open.
- **A5** No test reopens the same database to prove PW5. Cheap to add.
- **A6** No measurement of the <500 ms target.
- **A7** Unusual moves are neither flagged nor discarded. Needs a rule (e.g. month-on-month change beyond N× historical MAE) — methodology decision for the owner.
- **A8** No source-freshness display ("latest observation is X months old"). G0 asks to show source age separately from pipeline activity.
- **A9** Event cursor (`/api/state?after=<id>`) not implemented; the 180-event cap works at current volume (~17 events per run).

## Suggested order
1. A5 test for restart persistence (test only).
2. A2 + A3 operations room honesty (feeds the visual display work).
3. A8 source age on each series.
4. A7 needs an owner decision on the rule before coding.
