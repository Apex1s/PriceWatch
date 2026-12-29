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

- **G5 all commodity markets** (owner request, spec `specs/G5-commodity-markets.md`, approved 2026-12-08). Branch chain: `docs/commodity-markets` → `feat/worldbank-connector` → `feat/markets-api` → `feat/market-tabs` (each from the previous; `feat/market-tabs` holds everything, including ops room, signals and workstation removal).
  - Owner decisions: official World Bank download, monthly file, all four markets; rights option A (local, single-user, non-commercial, World Bank attribution on every page, written consent before any team/commercial use; recorded in `sources.md`); ship the public SSL.com TLS ECC Root CA 2022 for `thedocs.worldbank.org` only (Python on Windows lacks it; verification stays on).
  - Correction: the owner's annual workbook was not tampered with; the official file itself carries the World Bank's own "Mismatch Details" check sheet.
  - `worldbank.py` + `test_worldbank.py`: link read from the commodity-markets page, allowlisted hosts, no redirects, size caps, stdlib xlsx reader; #VALUE! and non-positive cells rejected one by one and reported (Rice Thai 25% 2008-02..06); new headers reported, not ingested.
  - `markets-worldbank.json`: 70 series (energy 9, agriculture 38, metals 10, fertilizers and other 13), built by four market agents in parallel from the World Bank's own descriptions and sources; plywood unit is "cents/sheet" as published.
  - API: refresh loads BLS + World Bank; `/api/state` light (summary, no points; ~110 KB with 74 series); `/api/series?id=` full history. Store metadata gains market/section (BLS unchanged, no false revisions).
  - Desk and signals: market tabs, section groups, palettes, stale chip, on-demand history, World Bank attribution. Fertilizers first.
  - Checked live on a scratch database: refresh 74 series (release 74e8be41ceb2…, sha256 d7a05495…), Energy tab, Brent detail, signals tabs. Fetch ~2 s, analytics ~4 s for all series.
  - Tests: 40 Python, 14 JS, all passing. Usage at the end: 5-hour 2%, weekly 36%.

- **Method v1.2** (owner approved 2026-12-08), branch `feat/method-v1.2` (from `docs/method-v1.2`, from `feat/market-tabs`): unusual moves = percentage change above 3× the mean absolute percentage change of the 60 earlier months. Flags now carry `pct`; `typical` is in percent. Measured on 74 series: recent months flagged 16.7% → 3.5%; series with 6+ recent flags 20 → 0. Live check: Brent 51 flags in all, 4 recent (moves of 20–46% against a typical 6–7%), and the chart shows the known shocks only. Desk text and method label updated; methodology sentence on rejected values aligned with G5.
- Tests: 42 Python, 14 JS, all passing.
- `feat/method-v1.2` merged into `main` (`41b3fde`, owner request); all tests pass on `main`.
- Knowledge graph refreshed on branch `chore/graph-refresh`: 307 nodes, 558 edges, 16 communities. Old workstation files pruned; World Bank connector, ops room, signals and G5 spec added.

- `chore/graph-refresh` merged into `main` (`6713756`).
- Licensed files in the owner's OCP folder profiled (structure only, no values copied). Catalogue kept in that folder (`_structure-notes.md`). Draft spec `specs/G6-licensed-import.md` on branch `docs/g6-licensed-import`.

- **G6 approved** (2026-12-08) and version 1 built on branch `docs/g6-licensed-import`. `licensed.py` imports 8 Morocco-relevant series from 5 of the owner's files: Argus outlooks (DAP, rock, sulphur, ammonia), CRU (DAP) and Fertilizer Week weekly prices (averaged to months). Publisher forecasts are kept apart in an `outlooks` table. There is a Licensed (private) tab and notice on the desk and signals pages. Values live only in `data/licensed.sqlite` (git-ignored). Checked live on a scratch database: 8 series, 5 files, one mislabelled Argus row rejected and reported. Tests: 49 Python, 14 JS.
- `docs/g6-licensed-import` merged into `main` (`22320c1`).
- **G6 forecast comparison chart** on `feat/g6-forecast-chart`: optional `compare` groups (DAP, rock and ammonia fob/cfr Morocco). The desk chart shows the last three years, every publisher forecast in the group (Argus, CRU) and PriceWatch's next-month forecast, with a key. Checked in the browser on a scratch database. Tests: 51 Python, 14 JS.

- `feat/g6-forecast-chart` merged into `main` (`5f28777`).
- **G6 weekly prices, ranges and freight** on `feat/g6-weekly-ranges`: weekly points kept and shown (latest week, 4-week range, weekly line); low/high drawn as a band; 6 Fertilizer Week freight series on Moroccan routes; forecasts labelled with their issue month. Owner has no ongoing access to Argus or CRU forecasts, so scoring them is dropped. 14 licensed series now. Checked in the browser on a scratch database. Tests: 52 Python, 14 JS.

- `feat/g6-weekly-ranges` merged into `main` (`603641a`). First real refresh with licensed files ran clean (14 licensed series; rejected rows reported).
- **Operations room v2** on `feat/ops-room-v2`: station captions with the last reported message, run timer, Stage by stage panel (per-station duration bars from event timestamps). Checked live on the running server.

- `feat/ops-room-v2` merged into `main` (`f171d23`).
- **Run history chart** on `feat/ops-run-history`: one stacked bar per run in the events held, split by station time, error runs marked, with counts and average duration. Built from event timestamps only.

- **Brief and guide** (design screen 4) on `feat/guide-page` (from `main`): new page `/guide` with the weekly brief by market, "how to read a reference index", FAQ and full citations per publisher and licence. Nav link "Brief and guide" on every page replaces "Brief"; `/brief` plain text kept. Helpers `PW.brief` and `PW.citations` tested. Checked in the browser on a scratch copy of the database at desktop and phone width (no horizontal scroll, no console errors); the licensed card was covered by tests only.
- Tests: 52 Python, 16 JS, all passing.

- **Dark ground switch** on `feat/dark-ground` (from `feat/guide-page`; owner chose "both with a switch" 2026-12-09, recorded in `specs/design.md`). "Dark ground" button in every header; choice kept in this browser only (`localStorage` key `pw.ground`), light by default; `web/ground.js` runs before first paint. Colours moved to tokens with a Loam set; field text and lines use `--accent-ink` (lightened accent on loam); chart greys, flag, band and publisher-forecast inks read from tokens. The ops scene stays a parchment map on both grounds. Checked in the browser on a scratch database: desk, chart, ops room, run history, signals, guide on both grounds; header fits at phone width; no console errors.
- Tests: 52 Python, 16 JS, all passing.

- `feat/dark-ground` (with `feat/guide-page`) merged into `main` (`ebd7d71`, owner request); all tests pass on `main`. Not pushed.

- **Run replay** on `feat/ops-replay` (owner asked for "a simulation of the agents' work and the flows"; PW3 allows only reported events, so it is a replay of real runs; spec in `specs/design.md`). Replay panel under the scene: pick a run, pace (event by event, real time, ×4), Play/Pause/Restart/Back to live. Stations take the replayed states, each reported handoff lights its pipe segment, a granule carries it and the cargo ("Source batch", "Validated history"…) is written over the pipe; a ticker lists replayed events with the run clock. Live runs stop the replay. Helpers `PW.replayPlan` and `PW.replayState` tested. Checked in the browser on a scratch database on both grounds.
- **Fix** (shipped in `ebd7d71`, found during this check): the light `--surface`/`--surface-hi` tokens referred to themselves, so in the light ground panels lost their card tint and handing-off dots drew black. Restored.
- Tests: 52 Python, 18 JS, all passing.

- Knowledge graph refreshed on `chore/graph-refresh-2` (incremental): 398 nodes, 752 edges, 21 communities (was 307 / 558 / 16). 18 code files by AST, 8 docs by one extraction agent (~107k tokens), all read in full. 25 old concept nodes from those docs were replaced under new ids. Health: no dangling or collapsed edges, 1 self-loop.

- `chore/graph-refresh-2` merged into `main` (`b79f2b7`) and pushed; CI green on all three pushes.
- **Phone width** on `fix/desk-phone`: at 375 px the page links were hidden (no way to reach Signals, Operations or the guide) and the header buttons overflowed. At 860 px and below the header now wraps (brand; buttons; links on a sideways-scrolling row). The guide page was 574 px wide: its grid columns could not shrink and hidden table labels escaped their scroll box. Fixed with `min-width: 0` and a positioned `.matrix`. Desk, Signals, Operations and guide checked at 375 px (no page overflow) and at desktop width (unchanged).
- Tests: 52 Python, 18 JS, all passing.

- `fix/desk-phone` merged into `main` (`bbff33a`) and pushed. Running app restarted on 8765 with current code (owner request).
- **G7 study** on `docs/intratec-study` (owner request): Intratec Primary Commodity Prices studied with the in-app browser and `rea` 7.1.0 (command line only, via npx; not registered with any agent). Draft `specs/G7-intratec-study.md`: overlap table, seven proposed items (I1 series descriptors, I2 commodity view, I3 outlook sentences, I4 series catalog, I5 chart settings and export, I6 release dates, I7 methodology as questions) and the conflicts with current rules (currency/unit conversion, netbacks). Awaiting the owner's review.

- **G7 I1 series descriptors** on `feat/series-descriptors` (from `docs/intratec-study`; owner approved 2026-12-10). New `descriptors.py`: each series in `/api/state` and `/api/series` carries `descriptors` {commodity, commodity_label, location, route, market_side, price_type, incoterm, spec, approach}, read from the series' id, name and current basis clause; null when the source does not state it; 3 hand-checked overrides. No database or ingest change. All 88 real series checked by eye: DAP groups World Bank, Argus, CRU and Fertilizer Week; phosphate rock and ammonia likewise; 6 freight series carry routes. Spec section and `openapi.json` updated. Tests: 60 Python, 18 JS, all passing. Knowledge graph not refreshed yet (do it at merge).

- `feat/series-descriptors` merged into `main` (`c5518fe`) and pushed.
- **G7 I4 catalog and I2 commodity view** on `feat/commodity-catalog` (owner approved 2026-12-11). `/catalog`: one row per series with its descriptors, search over every column, market filter, "not stated" shown. `/commodity`: index of 58 commodities (largest groups first, with publishers); `/commodity?c=<key>`: every series of that commodity as separate lines, last five years, one chart per unit (`$/mt`, `$/t`, `USD/t` share one chart as US dollars per metric tonne, stated on the page; nothing converted), Info legend per line. Desk series detail shows the identity line and links to the commodity view when there are 2+ series. Nav gains Commodities and Catalog on every page. Spec in G7 and `design.md`. Checked in the browser on the real data (DAP: World Bank fob US Gulf plus three fob Morocco lines; freight: 6 routes), light and dark grounds, no sideways scroll at 354 px. Tests: 60 Python, 21 JS.

- `feat/commodity-catalog` merged into `main` (`d15fe87`) and pushed.
- **G7 I3 monthly sentence** on `feat/outlook-sentences` (owner approved 2026-12-11). Method v1.3 in `specs/methodology.txt`: one sentence per series about its latest month (direction, size, year on year), never a cause. Size words use the series' own typical monthly move, as the flags do (<0.5 small, 0.5-1.5 typical, >1.5-3 large, >3 unusual = flagged months). `analytics_pw.headline`; each series carries `headline`. Shown on the desk series detail, in "In words" under each brief table, and in `/brief`. Desk method label now v1.3. On the real data: 88 sentences, 38 small, 30 typical, 18 large, 2 unusual. Tests: 63 Python, 21 JS.

- `feat/outlook-sentences` merged into `main` (`2504439`) and pushed.
- **Licensed import switched off** on `fix/licensed-off` (owner, 2026-12-11: Argus and CRU stop in March/April 2026, Fertilizer Week too). New `"enabled": false` setting in the owner's mapping (`licensed.enabled()`); with it no licensed series is read or shown. The owner's mapping now has it; files and `licensed.sqlite` kept. The running app shows 74 series (was 88). G6 section 8. Owner approved web research for an open replacement source (spec G8, next).

- **G8 draft** on `docs/g8-open-trade` (from `fix/licensed-off`): web research for an open replacement. Eurostat Comext (EU imports from Morocco, monthly, no key, data to Sep 2026) proposed for DAP, MAP, TSP, phosphoric acid and phosphate rock as trade unit values in EUR/t with a 5,000 t minimum. IMF file stops Dec 2025; UN Comtrade preview has nothing for 2026. Ammonia, sulphur and freight remain without an open current source. Awaiting the owner's review.

- **G8 Eurostat connector** on `feat/eurostat-connector` (owner approved 2026-12-11). `eurostat.py` adds 5 open series (EU imports from Morocco, EUR/t unit values: DAP, MAP, TSP, phosphoric acid, phosphate rock), 5,000 t minimum, non-fatal if Eurostat is down. Running app: 79 series. Tests: 68 Python, 21 JS.

- `feat/eurostat-connector` merged into `main` (`06676a0`) and pushed.
- Owner approved all remaining items (2026-12-11). Built as a branch chain, not merged: `feat/rules-a4` → `feat/release-dates` → `feat/chart-settings` → `feat/methodology-qa`.
  - **A4**: a rule has a direction (at or above, the default, or at or below) and can be deleted; recorded alerts stay. Schema: `rules.direction` column added on open. `/api/rules/delete`.
  - **G7 I6**: `releases.py`; `/api/state` carries `releases`. The guide shows "Release dates": latest month held, release date when stated (Eurostat), next expected (labelled estimate) and the publisher's calendar. The Eurostat update date is logged as a refresh event and read back after a restart.
  - **G7 I5**: commodity view time span (1/3/5/10 years/all) and frequency (monthly; quarterly or yearly averages within one series, complete periods only), kept in the address; CSV and PNG download per chart, made in the browser.
  - **G7 I7**: `/methodology` as questions with summary boxes; text unchanged, plain text at `/methodology.txt`.
  - Checked in the running app. One startup refresh failed with a passing URLError; the next one completed.
  - Tests: 71 Python, 24 JS.

- `feat/methodology-qa` merged into `main` (`5592a1c`) and pushed.
- **G9 draft** on `docs/g9-ammonia-sulphur` (owner asked for an open ammonia and sulphur source, 2026-12-11). Proposed: Eurostat ammonia imports (all non-EU, Algeria; EUR/t, to Sep 2026) and Brazil Comex Stat imports of sulphur and ammonia (open JSON API, no key, USD/t CIF, from 2015 to Nov 2026). The Comex Stat licence is not published; check it before building. Awaiting the owner's review.

- **G9 built** on `feat/ammonia-sulphur` (from `docs/g9-ammonia-sulphur`; owner approved 2026-12-11). Four open series: Eurostat ammonia imports from all non-EU countries and from Algeria (EUR/t CIF, to Sep 2026); Brazil Comex Stat sulphur and ammonia imports (`comexstat.py`, $/t CIF, to Nov 2026). Release dates include Comex Stat. Running app: 83 series. Seen twice: the refresh started right after an app restart failed with a URLError at the BLS or World Bank fetch; a manual refresh moments later worked.

- `feat/ammonia-sulphur` merged into `main` (`be36b0a`) and pushed.
- **Refresh retry** on `fix/startup-refresh-retry`: source fetches retry network errors (DNS, refused, timeout) up to 3 times, 10/20/30 s apart, each retry logged as a scout event; layout and value errors still fail at once. Cause seen: DNS lookups on this machine fail for up to about a minute at a time (also mid-session, not only after a restart). Checked twice in the running app: the startup refresh now completes, with retries visible in the events.

- `fix/startup-refresh-retry` merged into `main` (`63b6a3b`) and pushed.
- **G10 draft** on `docs/g10-morocco-freight` (owner asked for an open Moroccan freight source, 2026-12-11). Freight indices are all paid. Brazil Comex Stat records freight paid per import by origin. Proposed: freight per tonne on Brazil's fertilizer imports from Morocco (Morocco → Brazil, $/t, 2015 to Nov 2026), plus FOB Morocco unit values for MAP and TSP. Awaiting the owner's review.

- **G10 built** on `feat/morocco-freight` (from `docs/g10-morocco-freight`; owner approved 2026-12-11). `comexstat.py` adds Morocco → Brazil freight per tonne (fertilizers pooled) and FOB Morocco unit values for MAP and TSP, $/t, 2015 to Nov 2026. Running app: 86 series. The retry fix was seen working live (BLS retried once at startup).

- `feat/morocco-freight` merged into `main` (`6d3b2a4`) and pushed.

### Handoff (2026-12-11, 5-hour usage 64%, weekly 59%)
The owner asked to find open sources for the four remaining gaps. Stopped before searching (usage rule). Leads to test next:
1. **India TradeStat** (Ministry of Commerce, tradestat.commerce.gov.in): monthly imports by HS8 and country with quantity. India buys DAP and phosphoric acid from Morocco, so it could give DAP and acid CIF India from Morocco. Check access without a key, layout and terms.
2. **UN Comtrade**: records both CIF and FOB for some reporters (gap = freight). The free preview stopped at Dec 2025 when tested (G8), so it is probably too late for monthly use. Check India and Spain as reporters.
3. **U.S. Census trade API**: returned a redirect in G9; the API may work without a key at low volume. It has import charges (freight) by country, but the U.S. route is not a Moroccan route of interest.
4. **Into Morocco and Morocco → Europe freight**: no lead yet. EU customs data has no freight amount; Morocco's Office des Changes has no open product data.

Coverage of the 14 switched-off licensed series:
- **8 price series have an open stand-in for the same product**, on other terms:
  - DAP ×3: EU imports from Morocco, CIF.
  - Rock ×2: EU imports from Morocco, plus World Bank fob North Africa.
  - Ammonia ×2: EU from Algeria or all non-EU, plus Brazil.
  - Sulphur ×1: Brazil.
- **The 6 freight routes have none.** Morocco → Brazil is a different route.

- `chore/handoff-gaps` merged into `main` (`ee61af3`) and pushed.
- **G11 draft** on `docs/g11-dap-fob-morocco` (2026-12-12): the handoff leads were tested. Argentina's INDEC files give DAP and MAP FOB Morocco and Morocco → Argentina freight (open, to Oct 2026; DAP is sparse). India's TradeStat has a much larger DAP CIF series, on hold because the ministry's site asks for permission to reproduce. Comtrade is too late and the U.S. Census API needs a key. Nothing open found for freight to India, to Europe or into Morocco. Awaiting the owner's review.

- **G11 built** on `feat/indec-connector` (from `docs/g11-dap-fob-morocco`; owner approved 2026-12-13). `indec.py` adds DAP and MAP FOB Morocco and Morocco → Argentina freight ($/t, 2019 to Sep/Oct 2026; DAP sparse, 44 months). Yearly files are cached and downloaded again only when changed. Charts now leave missing months open on the desk and show lone months as dots. Checked on the scratch server: 89 series, two refreshes. The app on port 8765 was not restarted. Tests: 82 Python, 24 JS.

- `feat/indec-connector` merged into `main` (`83f510f`) and pushed.

- **README** on `docs/readme` (owner request, 2026-12-13), with three screenshots in `docs/img/`. They show only Comex Stat and INDEC data, because World Bank values must not be redistributed. The run steps were tested from a clean clone.
- **Source labels** on `fix/desk-source-labels` (owner, 2026-12-13): the desk called the Eurostat, Comex Stat and INDEC values an index level, and the guide credited them to BLS. Each source is now defined once in `web/core.js` (`SOURCES`) and used by the desk and the guide; footers and `sources.md` corrected. Tests: 82 Python, 25 JS.
- `docs/readme` and `fix/desk-source-labels` merged into `main` (`839e27d`) and pushed.

- **Pointer file and graph entry** on `chore/remove-assistant-files` (owner, 2026-12-13): removed from the repository. Older published commits still contain them.
- **Usable desk** on `feat/usable-desk` (from the branch above; owner request, 2026-12-13; `specs/design.md`, "Choose, see, act"): series list beside the chart on Prices and Alerts, a fixed choice bar on Compare, dated axes and a pointer readout on every chart (`web/chart.js`, `web/picker.js`). The 12-month range now counts calendar months. README screenshots retaken. Checked on the scratch server at phone, narrow and desktop widths, light and dark. Tests: 82 Python, 30 JS.
- `chore/remove-assistant-files` and `feat/usable-desk` merged into `main` and pushed.

- **Public site** on `feat/public-site` (spec G12, approved 2026-12-13 with all 89 series): `publish.py` builds a static copy of the pages with daily data files; `web/site.js` answers the pages from those files and keeps alert levels in the visitor's browser; `.github/workflows/site.yml` updates it every day. Checked locally under `/PriceWatch/`; the rehearsal on GitHub collected all five sources. Owner approved the launch 2026-12-13: https://apex1s.github.io/PriceWatch/

- **Live** since 2026-12-13: two full runs published, the second starting from the values held on the `data` branch. One script got a 503 from GitHub while a new version was going out, and that page stayed empty; `fix/site-retry` reloads the page by itself, twice at most. Merged and pushed 2026-12-13, but GitHub Pages refused four publish attempts that evening; the 21:44 UTC run published it. It also reported success once without serving the new version: `fix/site-publish-check` makes the job look at the live site, try again, and fail openly; it adds a second daily run. Merged 2026-12-13. A repeat run on the same commit, like the daily ones, was served about 5 minutes after GitHub reported success, and the job waited for it. Chart dates (PW1): year labels get their own smaller spacing, so a 5-year chart on a phone shows every year instead of one (`fix/phone-chart-dates`).

- **Contract simulator**, live as the Contracts page (owner requests, 2026-12-28 and 29; spec G13): engine in `sim/`, written in Blood 0.0.26; page in `web/contract.*`, shared by the local app and the public site. Lowest safe price, range both sides accept, contract types, walk-away game. Tests: 18 Blood, 1 on the published build, page checks in `test_api.py` and `test_publish.py`.
  - **Any product** on `feat/contract-products` (owner request, 2026-12-29): choose what you sell and up to five inputs, about 80 series, products without a public price, a link from Prices. Tests: 19 Blood, 32 page. Merged and published on 2026-12-29.
  - Next: a pricing professional checks it on a closed contract. The knowledge graph does not include it yet.

### Next
0. Check the first scheduled run of the public site, then update the knowledge graph.
1. Owner: decide whether to ask India's Department of Commerce for permission (TradeStat).
2. Still uncovered: Morocco → India and Morocco → Europe freight, freight into Morocco. DAP fob Morocco is covered by G11.

### Blocked
- Nothing.
