# Graph Report - PriceWatch  (2026-12-10)

## Corpus Check
- 5 files · ~40,429 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 433 nodes · 792 edges · 24 communities (17 shown, 7 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 71 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Sources, Method and Design Decisions
- App Entry and Daily Refresh
- Runtime Pipeline
- World Bank Connector and Tests
- Forecast and Unusual Moves
- Licensed File Import
- Progress Log and Milestones
- Operations Room Front End
- Series Descriptors (G7 I1)
- Market Desk Front End
- HTTP Server and Routes
- Rules, Constraints and Markets
- Signals Front End
- CI Workflow
- BLS Feed Tests
- Shared JS Core and Tests
- Guide Page Front End
- Inspiration Patterns
- User and Product Bet
- Methodology as Questions
- Methodology Contract

## God Nodes (most connected - your core abstractions)
1. `Store` - 19 edges
2. `forecast()` - 17 edges
3. `render()` - 14 edges
4. `make_server()` - 14 edges
5. `parse()` - 13 edges
6. `LicensedStore` - 12 edges
7. `workbook()` - 12 edges
8. `parse()` - 11 edges
9. `Runtime` - 11 edges
10. `ConnectorTests` - 10 edges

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
- **PriceWatch workspace pages sharing nav, ground switch and core.js** — web_desk_market_desk_page, web_signals_signals_page, web_ops_operations_room_page, web_guide_guide_page [EXTRACTED 1.00]
- **G1 local workstation contract** — specs_release_pw1, specs_release_pw2, specs_release_pw3, specs_release_pw4, specs_release_pw5 [EXTRACTED 1.00]
- **World Bank G5 ingestion: rights, connector, inventory, API** — specs_g5_commodity_markets_spec [EXTRACTED 1.00]
- **Per-source rights and attribution rules shown on pages** — sources_bls_attribution, sources_worldbank_rights, sources_licensed_files_rule, specs_g6_licensed_import_privacy_rules, web_desk_attribution_footer [INFERRED 0.85]
- **Operations room views built only from reported events (PW3)** — specs_design_ops_room_spec, web_ops_route_scene, web_ops_replay_panel, web_ops_stage_by_stage, web_ops_run_history [INFERRED 0.85]
- **G7 proposed items I1-I7 built on series descriptors** — specs_g7_intratec_study_i1_series_descriptors, specs_g7_intratec_study_i2_commodity_view, specs_g7_intratec_study_i3_outlook_sentences, specs_g7_intratec_study_i4_series_catalog, specs_g7_intratec_study_i5_chart_settings_export, specs_g7_intratec_study_i6_release_dates, specs_g7_intratec_study_i7_methodology_as_questions [EXTRACTED 1.00]
- **Spec audit gaps A1-A9** — specs_audit_a1_forecast_reason, specs_audit_a2_station_error_kept, specs_audit_a3_daily_refresh_busy, specs_audit_a4_rule_delete_below, specs_audit_a5_restart_persistence, specs_audit_a6_read_latency, specs_audit_a7_unusual_moves, specs_audit_a8_source_age, specs_audit_a9_event_cursor [EXTRACTED 1.00]
- **PW3 honest operations room from reported events** — specs_audit_pw3_operations_room, progress_operations_room, progress_run_replay, specs_audit_a9_event_cursor, specs_audit_a2_station_error_kept [INFERRED 0.85]

## Communities (24 total, 7 thin omitted)

### Community 0 - "Sources, Method and Design Decisions"
Cohesion: 0.05
Nodes (44): Dark ground switch, Brief and guide page, BLS Producer Price Index fertilizer series, BLS series WPU0651, WPU0652, WPU065201, WPU065202, feeds.load() BLS multi-series API fetch, Verified seed vintage (data/seed.json, 2026-12-08), Brief, guide, FAQ, sources screen spec, Dark ground switch (Parchment/Loam tokens) (+36 more)

### Community 1 - "App Entry and Daily Refresh"
Cohesion: 0.07
Nodes (10): main(), automatic(), scheduled_refresh(), markers(), snapshot(), Build yard (Hermes telemetry page), Game-like operations room, PW3 Operations room events (+2 more)

### Community 2 - "Runtime Pipeline"
Cohesion: 0.12
Nodes (11): Runtime, summary(), now(), number(), Store, LicensedStore, PW1 Series, history, provenance, PW4 Alerts, brief, bounded assistant (+3 more)

### Community 3 - "World Bank Connector and Tests"
Cohesion: 0.10
Nodes (13): ConnectorTests, sheet(), workbook(), _context(), find_link(), _formats(), _get(), inventory() (+5 more)

### Community 4 - "Forecast and Unusual Moves"
Cohesion: 0.11
Nodes (12): _errors(), forecast(), _forecast_at(), _mae(), _monthly_prices(), unavailable_reason(), unusual_moves(), PW2 Walk-forward forecast (+4 more)

### Community 5 - "Licensed File Import"
Cohesion: 0.11
Nodes (12): config(), load(), newest(), parse(), _period(), _text(), ConfigAndStoreTests, monthly_rows() (+4 more)

### Community 6 - "Progress Log and Milestones"
Cohesion: 0.07
Nodes (32): PROGRESS.md (handover log), G5 all commodity markets (World Bank), G6 forecast comparison groups (DAP, rock, ammonia), G6 licensed import (Argus, CRU, Fertilizer Week), Knowledge graph refreshes, Market desk home page, Operations room (Khouribga to Jorf Lasfar scene), Run replay of real runs (+24 more)

### Community 7 - "Operations Room Front End"
Cohesion: 0.20
Nodes (20): animate(), api(), flowLayer(), poll(), render(), renderHistory(), renderLog(), renderReplay() (+12 more)

### Community 8 - "Series Descriptors (G7 I1)"
Cohesion: 0.17
Nodes (10): _clause(), _commodity(), describe(), _location(), _price_type(), _spec(), load(), _NoRedirect (+2 more)

### Community 9 - "Market Desk Front End"
Cohesion: 0.21
Nodes (19): api(), card(), cardLine(), chart(), clearRecords(), groups(), issue(), load() (+11 more)

### Community 10 - "HTTP Server and Routes"
Cohesion: 0.13
Nodes (9): make_server(), allowed(), do_GET(), do_POST(), send(), G3 Architecture: browser-HTTP-Python-SQLite, APITest, CursorTest (+1 more)

### Community 11 - "Rules, Constraints and Markets"
Cohesion: 0.16
Nodes (11): AGENTS.md shared contributor rules, Light /api/state plus /api/series?id, Four market groups (Energy, Agriculture, Metals, Fertilizers and other), Market palettes (amber, olive, slate, cork), World Bank Pink Sheet monthly file, Per-observation rejection of #VALUE! and non-positive cells, G5 All commodity markets spec, Audit records and revisions (+3 more)

### Community 12 - "Signals Front End"
Cohesion: 0.33
Nodes (11): api(), ask(), poll(), render(), renderAlerts(), renderAsk(), renderGlance(), renderRule() (+3 more)

### Community 13 - "CI Workflow"
Cohesion: 0.18
Nodes (10): jobs, test, name, on, run, uses, with, runs-on (+2 more)

### Community 15 - "Shared JS Core and Tests"
Cohesion: 0.33
Nodes (3): PW, assert, test

### Community 16 - "Guide Page Front End"
Cohesion: 0.70
Nodes (4): load(), renderBrief(), renderCitations(), row()

### Community 17 - "Inspiration Patterns"
Cohesion: 0.67
Nodes (3): Comparison matrix pattern, Reference teardown daytrading.com, Trust/evidence strip pattern

## Knowledge Gaps
- **35 isolated node(s):** `Evidence strip`, `Observation record (audit)`, `Weekly brief section`, `Event log and station roster`, `Set a threshold form and alert inbox` (+30 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 119 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `descriptors object (commodity, location, route, market_side, price_type, incoterm, spec, approach)` connect `Progress Log and Milestones` to `Series Descriptors (G7 I1)`?**
  _High betweenness centrality (0.264) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Store` (e.g. with `Runtime` and `StoreTests`) actually correct?**
  _`Store` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Evidence strip`, `Observation record (audit)`, `Weekly brief section` to the rest of the system?**
  _35 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Sources, Method and Design Decisions` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Should `App Entry and Daily Refresh` be split into smaller, more focused modules?**
  _Cohesion score 0.07102040816326531 - nodes in this community are weakly interconnected._
- **Should `Runtime Pipeline` be split into smaller, more focused modules?**
  _Cohesion score 0.11923076923076924 - nodes in this community are weakly interconnected._
- **Should `World Bank Connector and Tests` be split into smaller, more focused modules?**
  _Cohesion score 0.09743589743589744 - nodes in this community are weakly interconnected._