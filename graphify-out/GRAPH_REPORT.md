# Graph Report - PriceWatch  (2026-12-08)

## Corpus Check
- Corpus is ~9,074 words - fits in a single context window. You may not need a graph.

## Summary
- 177 nodes · 322 edges · 12 communities (9 shown, 3 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 34 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Store and BLS feed
- Server runtime
- Browser app
- Forecast analytics
- Agent rules and telemetry
- Server entry point
- HTTP API handlers
- CI workflow
- Port workstation UI
- Feed tests
- Methodology contract
- Discovery: user and bet

## God Nodes (most connected - your core abstractions)
1. `forecast()` - 18 edges
2. `Store` - 16 edges
3. `render()` - 12 edges
4. `make_server()` - 11 edges
5. `renderMarket()` - 11 edges
6. `Runtime` - 9 edges
7. `points()` - 9 edges
8. `ForecastTests` - 9 edges
9. `FeedTests` - 8 edges
10. `load()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `G3 Architecture: browser-HTTP-Python-SQLite` --implements--> `make_server()`  [INFERRED]
  specs/release.md → app.py
- `PW2 Walk-forward forecast` --implements--> `forecast()`  [INFERRED]
  specs/release.md → analytics_pw.py
- `PW3 Operations room events` --implements--> `markers()`  [INFERRED]
  specs/release.md → crew.py
- `Build yard (Hermes telemetry page)` --references--> `snapshot()`  [INFERRED]
  ops/crew.html → crew.py
- `BLS Producer Price Index source` --references--> `load()`  [EXTRACTED]
  sources.md → feeds.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **G1 local workstation contract** — specs_release_pw1, specs_release_pw2, specs_release_pw3, specs_release_pw4, specs_release_pw5 [EXTRACTED 1.00]

## Communities (12 total, 3 thin omitted)

### Community 0 - "Store and BLS feed"
Cohesion: 0.10
Nodes (4): load(), _NoRedirect, _points(), Verified startup vintage (seed.json)

### Community 1 - "Server runtime"
Cohesion: 0.16
Nodes (8): Runtime, now(), number(), Store, PW1 Series, history, provenance, PW5 Restart retains audit, batch(), StoreTests

### Community 2 - "Browser app"
Cohesion: 0.22
Nodes (22): action(), api(), chart(), current(), drawCrew(), esc(), href(), html() (+14 more)

### Community 3 - "Forecast analytics"
Cohesion: 0.21
Nodes (8): _errors(), forecast(), _forecast_at(), _mae(), _monthly_prices(), PW2 Walk-forward forecast, ForecastTests, points()

### Community 4 - "Agent rules and telemetry"
Cohesion: 0.16
Nodes (9): AGENTS.md shared agent rules, markers(), snapshot(), Build yard (Hermes telemetry page), PROGRESS.md log, Game-like operations room, G3 Architecture: browser-HTTP-Python-SQLite, PW3 Operations room events (+1 more)

### Community 6 - "HTTP API handlers"
Cohesion: 0.25
Nodes (6): make_server(), allowed(), do_GET(), do_POST(), send(), APITest

### Community 7 - "CI workflow"
Cohesion: 0.18
Nodes (10): jobs, test, name, on, run, uses, with, runs-on (+2 more)

### Community 8 - "Port workstation UI"
Cohesion: 0.20
Nodes (6): PW4 Alerts, brief, bounded assistant, PW, Port workstation UI, Harbor, assert, test

### Community 10 - "Methodology contract"
Cohesion: 0.50
Nodes (3): BLS Producer Price Index source, Append-only revisions with SHA-256 audit, G2 Methodology contract

## Knowledge Gaps
- **7 isolated node(s):** `PROGRESS.md log`, `Verified startup vintage (seed.json)`, `Moroccan fertilizer buyer (primary user)`, `Game-like operations room`, `PW1 Series, history, provenance` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 59 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Port workstation UI` connect `Port workstation UI` to `Browser app`, `Agent rules and telemetry`?**
  _High betweenness centrality (0.290) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Store` (e.g. with `Runtime` and `StoreTests`) actually correct?**
  _`Store` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `PROGRESS.md log`, `Verified startup vintage (seed.json)`, `Moroccan fertilizer buyer (primary user)` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Store and BLS feed` be split into smaller, more focused modules?**
  _Cohesion score 0.10317460317460317 - nodes in this community are weakly interconnected._
- **Why does `Store` connect `Server runtime` to `Store and BLS feed`, `Server entry point`?**
  _High betweenness centrality (0.168) - this node is a cross-community bridge._
- **Why does `PW3 Operations room events` connect `Agent rules and telemetry` to `Port workstation UI`?**
  _High betweenness centrality (0.168) - this node is a cross-community bridge._