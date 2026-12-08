# Graph Report - PriceWatch  (2026-12-08)

## Corpus Check
- Corpus is ~27,745 words - fits in a single context window. You may not need a graph.

## Summary
- 307 nodes · 558 edges · 16 communities (11 shown, 5 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 45 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- HTTP Server and Routes
- Project Rules and Specs
- World Bank Connector
- Runtime Pipeline
- Forecast and Unusual Moves
- Market Desk UI
- Signals UI
- CI Workflow
- Operations Room UI
- BLS Feed Connector
- Feed Tests
- Front-end Core and Tests
- Product Bet
- Methodology Contract

## God Nodes (most connected - your core abstractions)
1. `forecast()` - 19 edges
2. `Store` - 17 edges
3. `make_server()` - 14 edges
4. `parse()` - 11 edges
5. `workbook()` - 10 edges
6. `ConnectorTests` - 10 edges
7. `render()` - 10 edges
8. `G5 All commodity markets spec` - 10 edges
9. `Runtime` - 9 edges
10. `points()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `PW2 Walk-forward forecast` --implements--> `forecast()`  [INFERRED]
  specs/release.md → analytics_pw.py
- `G3 Architecture: browser-HTTP-Python-SQLite` --implements--> `make_server()`  [INFERRED]
  specs/release.md → app.py
- `Build yard (Hermes telemetry page)` --references--> `snapshot()`  [INFERRED]
  ops/crew.html → crew.py
- `PW3 Operations room events` --implements--> `markers()`  [INFERRED]
  specs/release.md → crew.py
- `Screen 1: Market desk` --implements--> `Market desk page (desk.html)`  [INFERRED]
  specs/design.md → web/desk.html

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **G1 local workstation contract** — specs_release_pw1, specs_release_pw2, specs_release_pw3, specs_release_pw4, specs_release_pw5 [EXTRACTED 1.00]
- **Three web pages sharing header nav and desk.css** — web_desk_page, web_ops_page, web_signals_page [EXTRACTED 1.00]
- **World Bank G5 ingestion: rights, connector, inventory, API** — sources_worldbank_rights_option_a, specs_g5_commodity_markets_spec, progress_worldbank_connector, progress_markets_worldbank_json, progress_api_state_series [EXTRACTED 1.00]
- **Front-end design system inputs** — specs_design_golden_ratio, specs_design_field_palettes, specs_g5_commodity_markets_palette, specs_inspiration_teardown [INFERRED 0.85]

## Communities (16 total, 5 thin omitted)

### Community 0 - "HTTP Server and Routes"
Cohesion: 0.05
Nodes (19): main(), automatic(), make_server(), allowed(), do_GET(), do_POST(), send(), scheduled_refresh() (+11 more)

### Community 1 - "Project Rules and Specs"
Cohesion: 0.06
Nodes (44): AGENTS.md shared contributor rules, API: light /api/state and /api/series, Event cursor /api/state?after=id (A9), PROGRESS.md handover log, Market desk (feat/market-desk), markets-worldbank.json (70 series inventory), Method v1.2 rollout, Operations room (PW3) (+36 more)

### Community 2 - "World Bank Connector"
Cohesion: 0.10
Nodes (13): ConnectorTests, sheet(), workbook(), _col(), _context(), find_link(), _get(), inventory() (+5 more)

### Community 3 - "Runtime Pipeline"
Cohesion: 0.12
Nodes (10): Runtime, summary(), now(), number(), Store, PW1 Series, history, provenance, PW4 Alerts, brief, bounded assistant, PW5 Restart retains audit (+2 more)

### Community 4 - "Forecast and Unusual Moves"
Cohesion: 0.11
Nodes (12): _errors(), forecast(), _forecast_at(), _mae(), _monthly_prices(), unavailable_reason(), unusual_moves(), PW2 Walk-forward forecast (+4 more)

### Community 5 - "Market Desk UI"
Cohesion: 0.24
Nodes (17): api(), card(), cardLine(), chart(), clearRecords(), groups(), load(), poll() (+9 more)

### Community 6 - "Signals UI"
Cohesion: 0.33
Nodes (11): api(), ask(), poll(), render(), renderAlerts(), renderAsk(), renderGlance(), renderRule() (+3 more)

### Community 7 - "CI Workflow"
Cohesion: 0.18
Nodes (10): jobs, test, name, on, run, uses, with, runs-on (+2 more)

### Community 8 - "Operations Room UI"
Cohesion: 0.33
Nodes (9): animate(), api(), poll(), render(), renderLog(), renderStations(), renderStrip(), select() (+1 more)

### Community 9 - "BLS Feed Connector"
Cohesion: 0.29
Nodes (3): load(), _NoRedirect, _points()

### Community 11 - "Front-end Core and Tests"
Cohesion: 0.33
Nodes (3): PW, assert, test

## Knowledge Gaps
- **17 isolated node(s):** `PW1 Series, history, provenance`, `PW5 Restart retains audit`, `G2 Methodology contract`, `Moroccan fertilizer buyer (primary user)`, `PW2 Walk-forward forecast` (+12 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 83 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `forecast()` connect `Forecast and Unusual Moves` to `HTTP Server and Routes`, `Runtime Pipeline`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Store` (e.g. with `Runtime` and `StoreTests`) actually correct?**
  _`Store` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `PW1 Series, history, provenance`, `PW5 Restart retains audit`, `G2 Methodology contract` to the rest of the system?**
  _17 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `HTTP Server and Routes` be split into smaller, more focused modules?**
  _Cohesion score 0.053005464480874315 - nodes in this community are weakly interconnected._
- **Why does `Store` connect `Runtime Pipeline` to `HTTP Server and Routes`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `Project Rules and Specs` be split into smaller, more focused modules?**
  _Cohesion score 0.05731523378582202 - nodes in this community are weakly interconnected._
- **Why does `make_server()` connect `HTTP Server and Routes` to `Runtime Pipeline`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._