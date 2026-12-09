# Graph Report - PriceWatch  (2026-12-09)

## Corpus Check
- 26 files · ~39,071 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 398 nodes · 752 edges · 21 communities (15 shown, 6 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 65 edges (avg confidence: 0.87)
- Token cost: 107,159 input · 0 output

## Community Hubs (Navigation)
- Progress Log and Specs
- HTTP Server and Routes
- World Bank Connector
- Local Store and Crew
- Runtime Pipeline
- Forecast and Unusual Moves
- Licensed File Import
- Operations Room and Replay
- Market Desk Page
- Rules, Audit and Constraints
- Signals Page
- CI Workflow
- BLS Feed Tests
- Shared Front-end Core
- Brief and Guide Page
- Reference Design Patterns
- Buyer and Product Bet
- Methodology Contract

## God Nodes (most connected - your core abstractions)
1. `Store` - 19 edges
2. `forecast()` - 17 edges
3. `make_server()` - 14 edges
4. `render()` - 14 edges
5. `PROGRESS log` - 14 edges
6. `parse()` - 13 edges
7. `LicensedStore` - 12 edges
8. `workbook()` - 12 edges
9. `Runtime` - 11 edges
10. `parse()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `Build yard (Hermes telemetry page)` --references--> `snapshot()`  [INFERRED]
  ops/crew.html → crew.py
- `PW2 Walk-forward forecast` --implements--> `forecast()`  [INFERRED]
  specs/release.md → analytics_pw.py
- `G3 Architecture: browser-HTTP-Python-SQLite` --implements--> `make_server()`  [INFERRED]
  specs/release.md → app.py
- `PW3 Operations room events` --implements--> `markers()`  [INFERRED]
  specs/release.md → crew.py
- `BLS reuse and attribution policy` --rationale_for--> `Attribution footers (BLS, World Bank, licensed note)`  [INFERRED]
  sources.md → web/desk.html

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **G1 local workstation contract** — specs_release_pw1, specs_release_pw2, specs_release_pw3, specs_release_pw4, specs_release_pw5 [EXTRACTED 1.00]
- **World Bank G5 ingestion: rights, connector, inventory, API** — specs_g5_commodity_markets_spec [EXTRACTED 1.00]
- **PriceWatch workspace pages sharing nav, ground switch and core.js** — web_desk_market_desk_page, web_signals_signals_page, web_ops_operations_room_page, web_guide_guide_page [EXTRACTED 1.00]
- **Per-source rights and attribution rules shown on pages** — sources_bls_attribution, sources_worldbank_rights, sources_licensed_files_rule, specs_g6_licensed_import_privacy_rules, web_desk_attribution_footer [INFERRED 0.85]
- **Operations room views built only from reported events (PW3)** — specs_design_ops_room_spec, web_ops_route_scene, web_ops_replay_panel, web_ops_stage_by_stage, web_ops_run_history, progress_event_cursor [INFERRED 0.85]

## Communities (21 total, 6 thin omitted)

### Community 0 - "Progress Log and Specs"
Cohesion: 0.05
Nodes (50): Event cursor /api/state?after=<id> (A9), forecast_note (A1), G5 all commodity markets (World Bank Pink Sheet), Next: graph refresh, desk phone width, A4 rule deletion, PROGRESS log, Retire old workstation (/workstation removed), Source data age display (A8), Spec audit (A1-A9 findings) (+42 more)

### Community 1 - "HTTP Server and Routes"
Cohesion: 0.06
Nodes (14): main(), automatic(), make_server(), allowed(), do_GET(), do_POST(), send(), scheduled_refresh() (+6 more)

### Community 2 - "World Bank Connector"
Cohesion: 0.10
Nodes (13): ConnectorTests, sheet(), workbook(), _context(), find_link(), _formats(), _get(), inventory() (+5 more)

### Community 3 - "Local Store and Crew"
Cohesion: 0.09
Nodes (13): number(), markers(), snapshot(), load(), _NoRedirect, _points(), newest(), _number() (+5 more)

### Community 4 - "Runtime Pipeline"
Cohesion: 0.13
Nodes (9): Runtime, now(), Store, LicensedStore, PW1 Series, history, provenance, PW4 Alerts, brief, bounded assistant, PW5 Restart retains audit, batch() (+1 more)

### Community 5 - "Forecast and Unusual Moves"
Cohesion: 0.11
Nodes (12): _errors(), forecast(), _forecast_at(), _mae(), _monthly_prices(), unavailable_reason(), unusual_moves(), PW2 Walk-forward forecast (+4 more)

### Community 6 - "Licensed File Import"
Cohesion: 0.13
Nodes (10): config(), load(), parse(), _period(), _text(), ConfigAndStoreTests, monthly_rows(), ParseTests (+2 more)

### Community 7 - "Operations Room and Replay"
Cohesion: 0.20
Nodes (20): animate(), api(), flowLayer(), poll(), render(), renderHistory(), renderLog(), renderReplay() (+12 more)

### Community 8 - "Market Desk Page"
Cohesion: 0.21
Nodes (19): api(), card(), cardLine(), chart(), clearRecords(), groups(), issue(), load() (+11 more)

### Community 9 - "Rules, Audit and Constraints"
Cohesion: 0.14
Nodes (13): AGENTS.md shared contributor rules, Audit gaps A1-A9, Audit status PW1-PW5, Spec audit G1/G2 vs code, Light /api/state plus /api/series?id, Four market groups (Energy, Agriculture, Metals, Fertilizers and other), World Bank Pink Sheet monthly file, Per-observation rejection of #VALUE! and non-positive cells (+5 more)

### Community 10 - "Signals Page"
Cohesion: 0.33
Nodes (11): api(), ask(), poll(), render(), renderAlerts(), renderAsk(), renderGlance(), renderRule() (+3 more)

### Community 11 - "CI Workflow"
Cohesion: 0.18
Nodes (10): jobs, test, name, on, run, uses, with, runs-on (+2 more)

### Community 13 - "Shared Front-end Core"
Cohesion: 0.33
Nodes (3): PW, assert, test

### Community 14 - "Brief and Guide Page"
Cohesion: 0.70
Nodes (4): load(), renderBrief(), renderCitations(), row()

### Community 15 - "Reference Design Patterns"
Cohesion: 0.67
Nodes (3): Comparison matrix pattern, Reference teardown daytrading.com, Trust/evidence strip pattern

## Knowledge Gaps
- **23 isolated node(s):** `Game-like operations room`, `Audit status PW1-PW5`, `Light /api/state plus /api/series?id`, `Four market groups (Energy, Agriculture, Metals, Fertilizers and other)`, `Comparison matrix pattern` (+18 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 105 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Store` connect `Runtime Pipeline` to `HTTP Server and Routes`, `Local Store and Crew`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Store` (e.g. with `Runtime` and `StoreTests`) actually correct?**
  _`Store` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Game-like operations room`, `Audit status PW1-PW5`, `Light /api/state plus /api/series?id` to the rest of the system?**
  _23 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Progress Log and Specs` be split into smaller, more focused modules?**
  _Cohesion score 0.05202661826981246 - nodes in this community are weakly interconnected._
- **Why does `make_server()` connect `HTTP Server and Routes` to `Runtime Pipeline`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `HTTP Server and Routes` be split into smaller, more focused modules?**
  _Cohesion score 0.06196078431372549 - nodes in this community are weakly interconnected._
- **Should `World Bank Connector` be split into smaller, more focused modules?**
  _Cohesion score 0.09743589743589744 - nodes in this community are weakly interconnected._