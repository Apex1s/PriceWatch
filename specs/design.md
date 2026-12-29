# G4 Front-end spec (DRAFT v0.1 — needs owner approval before any UI code)

Inputs: owner's signature (golden ratio, field colours), `specs/inspiration.md` (reference teardown), backend fields already in `/api/state`.

## 1. Signature
- **Golden ratio everywhere.** φ = 1.618.
  - Type scale (base 16 px, ×φ): 10 · 16 · 26 · 42 · 68 px. Body line-height 1.618.
  - Spacing (Fibonacci): 5 · 8 · 13 · 21 · 34 · 55 · 89 px. No other gaps.
  - Layout: main 61.8% / side 38.2%; cards in φ proportion (1 : 1.618).
- **Colours come from the field.** The page takes the palette of the selected commodity; switching series shifts the accent, never the meaning of signals.
- **Serif headings over a clean sans body** (kept from the reference: authority + readability). Fonts must be system or bundled: no external font requests (loopback-only rule).

## 2. Field palettes (proposal — owner to confirm)
| Role | Name | Hex | Drawn from |
|---|---|---|---|
| Ground (light) | Parchment | `#F4EFE4` | sun-dried field soil |
| Ground (dark) | Loam | `#2A211A` | wet humus |
| Ink | Humus | `#3B2A1E` | deep soil |
| Phosphates accent | Khouribga ochre | `#C9A66B` / deep `#8A6A3B` | Moroccan phosphate rock |
| Nitrogenates accent | Ammonia frost | `#6E8FA3` / pale `#DDE6EA` | urea prills, cold ammonia tanks |
| Mixed fertilizers accent | Blend | `#9C7B5B` speckled with the other two | NPK granule blend |
| Fertilizer materials | Field gold | `#D9B44A` | ripe wheat |
| Unusual-move flag | Sylvite red | `#B5523B` | potash ore |
| Forecast band | Young barley | `#6B8E4E` at 25% | growth, uncertainty |

Price up is not shown as "good" or "bad": the buyer and the seller read it differently. Direction uses arrows and signs, not red/green.

## 3. Screens (priority order)
1. **Market desk** (home)
   - Evidence strip on top: source, retrieval date, method v1.1, source data age, last refresh.
   - Market pulse: one card per series, evidence-only one-liner (latest, 1-month change, flag, forecast range or `forecast_note`).
   - Series matrix: series as columns; rows = latest, change, 12-month range, unusual moves, forecast + interval, data age, basis.
   - Series detail (61.8% chart / 38.2% facts): history with flags marked on the line, forecast band, "what this number is / is not", audit link.
2. **Operations room** (`/ops`, owner chose the scene 2026-12-08): the phosphate route from the Khouribga mine to the harbour at Jorf Lasfar, illustrated in SVG (987 × 377, φ²). Five stations on the route: control (dispatch office), scout (open pit), audit (washing plant), analyst (processing complex), signal (ship loader). States only from reported events via the cursor (`after`): start, handoff, done, error. Errors stay on their station after the run; idle looks idle (no motion). A granule moves along the lane only for a reported handoff, to the station the event names; no motion under reduced-motion. Event log 61.8% / station roster 38.2%.
3. **Signals** (`/signals`, PW4): thresholds at a glance (one row per series in its field colour: latest, saved level, difference in the series' own unit, at-or-above state); set a level for the selected series (61.8%) with the rule stated plainly: an alert is recorded once when the latest observation is at or above the level; alert inbox, newest first. Evidence-only assistant (38.2%) with suggested questions; it names no causes. Replaced the old workstation, removed 2026-12-08 with the owner's OK.
4. **Brief, guide, FAQ, sources**: weekly brief, "how to read a reference index", FAQ, full citations.
   - Built 2026-12-09 at `/guide` (nav "Brief and guide"; the plain-text `/brief` stays and is linked). Read-only, from `/api/state` only.
   - Weekly brief: one table per market (latest, observation month, 1-month % change, Unusual and stale chips), side panels "Unusual in the latest month" and "Source data more than 3 months old". Never averaged across series.
   - Guide and FAQ: static text that restates methodology v1.2 and the rights rules; no new claims.
   - Sources: one card per publisher and licence built from series metadata (licence, retrieval host, series covered, World Bank underlying sources as published). Licensed files show no link.

## 4. Behaviour rules (from specs G1–G2)
No causes unless sourced. No averaging across series. No currency or unit conversion. Flags label, never hide. Every number shows its date. Local only.

## Open questions for the owner
1. Approve or change the palette (section 2).
2. ~~Light ground, dark ground, or both?~~ Both, with a switch (owner, 2026-12-09). See "Dark ground" below.
3. ~~Operations room scene~~: Moroccan phosphate route, mine to port, harbour kept (owner, 2026-12-08).
4. Start with the market desk?

## Operations room v2 (2026-12-08, owner request: "make it better")
- Each station shows, under its state, the last message it reported in the current run (shortened). Idle stations show nothing.
- The status strip shows how long the current run has been going.
- A **Stage by stage** panel under the scene shows the latest run: one bar per station from its first start to its last report, placed on the run's time axis, with its duration and its done or error messages. Colours: working, done, error. Built only from reported events and their timestamps.
- The scout's job now reads "Collects BLS, World Bank and your licensed files".
- **Run history** (2026-12-08): a stacked bar per run in the events held (up to 21), split by the time scout, audit, analyst and signal took, with a red mark for a run that reported an error, and a line with runs completed, runs with an error and the average duration.

## Dark ground (2026-12-09, owner chose "both with a switch")
- A "Dark ground" button in the header of every page switches between Parchment (light) and Loam (dark). The choice is remembered in this browser only; with no choice saved the light ground is used, as before.
- Colours are tokens on `:root` (ground, surface, ink, line, flag, band, forecast inks); the dark ground redefines them under `:root[data-ground="dark"]`. Field accents keep their hues; text and lines drawn in a field colour use the light accent on the dark ground so they stay readable.
- The operations-room scene stays a parchment map on both grounds (it is an illustration), so its stations read the same.
- Meaning never changes with the ground: flag is still Sylvite red, forecast still Young barley, direction still arrows and signs.

## Operations room: run replay (2026-12-09, owner request: "see a simulation of the agents' work and the flows")
PW3 allows only reported events, so the "simulation" is a **replay of a real run**, never invented activity.
- A Replay panel under the scene: choose a run from the events held, a pace (event by event, about 1.2 s each; real time; real time ×4), then Play, Pause, Restart, Back to live.
- While replaying, the scene is marked REPLAY with the run id and the run's own clock (time since its first event). Stations take the state of the replayed events; captions show the replayed messages.
- Flows: each reported handoff lights the pipe segment from its station to the named next station, a granule travels it, and the payload named in the handoff ("Source batch", "Validated history", …) is written over the pipe. Segments already travelled stay faintly lit until the replay ends. A ticker lists the replayed events as they arrive, with the cargo counts the stations reported.
- Live always wins: if a live run starts, the replay stops and the room returns to live. Back to live (or the end of the replay plus a click) restores the live view; when nothing is replaying, idle stations stay idle.
- Reduced motion: no travelling granule; states, segments and labels still change step by step.

## Series catalog and commodity view (G7 I4, I2; 2026-12-11)

- **Catalog** (`/catalog`): one table, one row per series, with its descriptors. "Not stated" is shown in soft ink, never left blank. There is a search box and the market tabs as a filter. The row's left border takes the field colour, as in the brief.
- **Commodity view** (`/commodity?c=`): heading with the commodity name and series count. Then one chart per unit, 610 × 377 as on the desk, with the last five years. Lines take a fixed six-ink set with dash patterns as a second channel, so they read in both grounds and in grey. The Info legend below the chart is a table, one row per line, with its swatch. Without `?c=`, the page lists commodity cards with count and publishers.
- Both are read-only, show dates on every number, and never average or convert.

## Choose, see, act (2026-12-13, owner request: "make it intuitive to use")

This section replaces the older page layouts above where they differ.

- **Who it serves**: pricing teams (is this quote in line?), commodity teams (what moved this month?), strategists (how do origins and years compare?). Each question should take one choice and no scrolling.
- **Navigation is named by task**: Prices, Compare, Alerts, Contracts, All series, then Brief and guide, Methodology, Operations.
- **Contracts** (`/contract`, spec G13): the deal on the left, the answers on the right, each under the question it answers. The heading states the main result in one sentence. On a phone, only the costs and the contract are open; the other groups open on a tap.
- **Prices** (`/`): the series list stays beside the chart. Fertilizers come first, grouped by product, and each row shows the terms or route, the source, the latest value and the last change. Search with the box or the `/` key; arrows and Enter choose. Below 1080 px the list becomes a bar fixed to the top that opens over the page. The chart follows the choice without scrolling, with the latest value, last change, year on year, 12-month range and next-month range around it. Facts, the side-by-side table and the observation record come after.
- **Compare** (`/commodity`): commodity, time span and frequency stay in a bar at the top. It opens on DAP instead of an index of cards.
- **Alerts** (`/signals`): the same series list, the level form first, then only the series that have a level.
- **All series and the weekly brief**: every series name opens its chart on Prices.
- **Addresses** keep the choice (`/?s=<id>&span=60`, `/commodity?c=dap&span=60&f=m`, `/signals?s=<id>`), so a view can be bookmarked and Back works.
- **Every chart** (`web/chart.js`): round values on the vertical axis and evenly spaced dates on the horizontal one, in whole years on long spans. Pointing, touching, or the left and right arrow keys show a cross-hair with the month and value marked on the axes, and a box with each line's value, its change on the period before, unusual moves and the forecast range. A month with no value says "No value published". The cross-hair is left out of PNG exports.
- **12-month range** means the last 12 calendar months. Before, a series with gaps used its last 12 values, which could reach back years.
