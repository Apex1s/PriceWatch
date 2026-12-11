# G10 — Open freight on a Moroccan route

Status: **approved by the owner 2026-12-11** as drafted. Built on `feat/morocco-freight`.

## Why

The licensed Fertilizer Week freight routes (acid Morocco–NW Europe and Morocco–West Coast India, rock Morocco–West Coast India, sulphur and ammonia into Morocco) stopped in April 2026 and were switched off (G6 section 8). The owner asked for an open source for Moroccan freight.

## What was checked (2026-12-11)

- **Freight indices** (Baltic Exchange, Platts Dry Freight, Argus Dry Freight, Kpler): all paid. No open, current dry-bulk freight index was found.
- **Eurostat Comext**: values are CIF only, with no separate freight amount.
- **UNCTAD maritime freight cost data**: annual and modelled, so not monthly.
- **Brazil Comex Stat** (already used, G9): for every import it records the **freight paid**, the insurance, the FOB value and the weight, by country of origin and product. This is open, needs no key and runs to **November 2026**. Brazil buys a large share of Morocco's fertilizer exports, so the Morocco → Brazil route is well filled.

Freight declared on Brazil's fertilizer imports from Morocco (all of chapter 31 pooled), $ per tonne:

| 2025-10 | 2025-12 | 2026-02 | 2026-04 | 2026-06 | 2026-08 | 2026-10 | 2026-11 |
|---|---|---|---|---|---|---|---|
| 24.8 (58 kt) | 21.1 (83 kt) | 20.5 (154 kt) | 22.5 (422 kt) | 24.6 (339 kt) | 25.9 (167 kt) | 28.1 (115 kt) | 29.8 (121 kt) |

History runs from January 2015 (143 months); only 2 months are under 5,000 t.

The same request also gives the **FOB Morocco** value per tonne of these imports by product. In 2026, MAP ranged from 641 to 987 $/t and TSP from 500 to 686 $/t. That is an open stand-in for the switched-off "fob Morocco" assessments, for the products Brazil buys from Morocco. Brazil's DAP imports from Morocco are close to zero, so there is no DAP line.

## Proposal

Extend `comexstat.py` (one more request, same rules as G9):

| Series id | What | Unit |
|---|---|---|
| `BR.freight-ma` | Freight per tonne declared on Brazil's imports of fertilizers (chapter 31) from Morocco: Morocco → Brazil, bulk fertilizer | $/t |
| `BR.map-ma` | MAP (NCM 31054000) imported into Brazil from Morocco, FOB Morocco unit value | $/t |
| `BR.tsp-ma` | TSP (NCM 31031100) imported into Brazil from Morocco, FOB Morocco unit value | $/t |

Rules:
- **What it is:** declared freight divided by tonnes, all shipments that month. It is an average of what importers paid, not a quoted rate for a vessel size or a laycan. It mixes cargo sizes and includes contract freight. The basis text says this.
- **Descriptors:** commodity `ocean-freight`, route `Morocco → Brazil`, spec `fertilizers (chapter 31), all cargo sizes`, approach `trade statistics`. The two FOB lines are `map` / `tsp`, incoterm `FOB`, location `Morocco`, market side `import`.
- **Minimum tonnage:** 5,000 t a month, as for G8 and G9.
- **No conversion:** all in US dollars.
- **Source terms:** as in G9 (reproduction free with the source cited; kept local).

## Gaps left open

- Only one route: Morocco → Brazil. Morocco → India, Morocco → Europe and freight into Morocco (sulphur, ammonia) have no open monthly source.
- No DAP fob Morocco line (Brazil buys almost no Moroccan DAP).

## Open questions for the owner

1. Approve the freight line `BR.freight-ma`?
2. Approve the two FOB Morocco lines (MAP, TSP)?
3. Keep the 5,000 t minimum?

## Built (2026-12-11)

- `comexstat.py` makes a second request: chapter 31, country Morocco (code 474), per product, with weight, FOB value and freight. `parse_morocco` pools freight over every product per month and keeps FOB per product for MAP and TSP. Another country in the reply, a missing product or a future month fails the source.
- Live: `BR.freight-ma` has 141 months to Nov 2026 (29.84 $/t; 2 months left out). `BR.map-ma` has 139 (986.62 $/t; 3 left out). `BR.tsp-ma` has 113 (629.31 $/t). Running app: 86 series.
- Descriptors: freight has route `Morocco → Brazil`, spec `fertilizers (chapter 31)`, price type `freight`. The FOB lines have incoterm `FOB`, location `Morocco`.
