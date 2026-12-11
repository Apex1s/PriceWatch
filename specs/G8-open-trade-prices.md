# G8 — Open replacement for the licensed Morocco series (draft)

Status: **draft for the owner's review** (2026-12-11). Nothing is built until the owner approves it.

## Why

The licensed files (Argus, CRU, Fertilizer Week) stopped in March or April 2026 and were switched off (G6 section 8). PriceWatch needs Morocco-relevant fertilizer prices that keep updating, from a source that is open, free, needs no key, and works with the standard library.

## Sources checked (owner approved web research, 2026-12-11)

| Source | What it has | Latest month (checked 2026-12-11) | Access | Verdict |
|---|---|---|---|---|
| **Eurostat Comext**, dataset DS-045409 (EU trade by CN8, monthly) | Value (EUR) and quantity of EU imports from Morocco, by product: DAP, MAP, TSP, phosphoric acid, phosphate rock | **September 2026** (dataset updated 13 Nov 2026) | SDMX API, CSV, no key | **Proposed** |
| World Bank Pink Sheet (already used) | DAP fob US Gulf, phosphate rock fob North Africa, urea, TSP, potassium chloride | November 2026 | Already in PriceWatch | Keep |
| IMF Primary Commodity Prices (`external-data.xlsx`) | DAP US Gulf (same as World Bank), urea US Gulf NOLA, potash fob Vancouver, fertilizer index | December 2025 | Excel, no key | Not proposed: a year behind |
| UN Comtrade public preview | Morocco's own monthly imports, including ammonia and sulphur | December 2025, nothing for 2026 | Preview without key, rate-limited | Not proposed: six months or more behind, gaps |
| EU exports to Morocco (Comext) for ammonia and sulphur | Tiny or irregular tonnages | — | — | Not usable as a price |
| Office des Changes (Morocco) | Monthly export values; no product unit values found in machine-readable form | — | Publications site | Not usable now |

What the Comext unit values looked like for imports from Morocco (EUR per tonne, monthly tonnage in brackets):
- **DAP:** 646 €/t in Mar 2026 (41 kt) and 814 €/t in Sep 2026 (31 kt).
- **Phosphoric acid:** 642 €/t (81 kt) and 940 €/t (64 kt), same months.
- **Phosphate rock is noisy.** May 2026 shows 1,685 €/t on almost no tonnage, which is why a minimum-tonnage rule is needed.

## Proposal

A new connector, `eurostat.py` (standard library only), reads Comext DS-045409 through the SDMX API. For each product it takes **EU imports from Morocco**: value in euros and quantity, monthly. It stores the **unit value** = value ÷ quantity, in **EUR per tonne**.

| Series id | Product (CN code) | Commodity |
|---|---|---|
| `ES.dap-ma` | DAP (31053000) | `dap` |
| `ES.map-ma` | MAP (31054000) | `map` |
| `ES.tsp-ma` | TSP (31031100) | `tsp` |
| `ES.phosacid-ma` | Phosphoric acid (28092000) | `phosphoric-acid` |
| `ES.rock-ma` | Phosphate rock, unground (25101000) | `phosphate-rock` |

Rules:
- **What it is:** a trade unit value, not a spot price. It averages every shipment that month, contract and spot together, valued at the EU border (CIF, as customs record imports). The basis text says this in plain words, and the descriptors read: market side `import`, price type `unit value`, incoterm `CIF`, location `EU border`, origin Morocco.
- **Minimum tonnage:** a month with less than **5,000 t** is not published as a price (gap, with the reason listed in the run's events). This stops outliers like May 2026 for rock. Owner to confirm the threshold.
- **No conversion:** values stay in euros. They get their own chart in the commodity view, never the USD/t chart (G7 I2 rule).
- **Revisions:** Eurostat revises recent months. Re-imports keep the existing audit trail; a changed value becomes a new vintage, as for the other sources.
- **Licence:** Eurostat allows reuse with acknowledgement. The citation names Eurostat Comext and the dataset. To be confirmed against Eurostat's copyright notice before building.
- **Refresh:** part of the daily refresh; one request per product, about 5 small CSV downloads.

## Gaps left open

- **Ammonia (cfr Morocco) and sulphur (cfr North Africa):** no open monthly source was found that is current. They stay uncovered unless the owner knows a source.
- **Freight on Moroccan routes:** no open source found.

## Open questions for the owner

1. Approve the Eurostat Comext connector with the five products above?
2. Minimum monthly tonnage: 5,000 t, or another figure?
3. Should the World Bank `phosphate rock fob North Africa` remain the main rock reference (it is a published price), with Comext rock as a second line?
