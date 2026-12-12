# G11 — DAP fob Morocco and a second Moroccan freight route

Status: **draft for the owner's review** (2026-12-12). Nothing is built until the owner approves it.

## Why

Four gaps were left after G10: DAP fob Morocco, freight Morocco → India, freight Morocco → Europe, and freight into Morocco (sulphur, ammonia).

## What was checked (2026-12-12)

| Source | Result | Verdict |
|---|---|---|
| **Argentina, INDEC** foreign trade files (`comex.indec.gob.ar/files/zips/imports_YYYY_M.zip`) | Monthly imports by 8-digit product and country of origin, with net weight, **FOB, freight**, insurance and CIF in USD. No key. Latest month October 2026 (file of 20 Nov 2026). | **Proposed** |
| **India, TradeStat** (`tradestat.commerce.gov.in`) | Monthly imports by product and country, value and quantity, no key, to September 2026. DAP from Morocco: 941 $/t CIF on 241,903 t in Sep 2026. Dec 2025 equals UN Comtrade exactly. No freight amount. | **On hold: terms** (below) |
| UN Comtrade preview | India from Morocco: last month found was March 2026, CIF only. | Too late, no freight |
| U.S. Census API | Redirects to "missing key". | Needs a key |
| Open web search for freight to India, to Europe and into Morocco | Only paid assessments (Argus, Fertilizer Week). | Nothing open found |

### Argentina in numbers (imports from Morocco)

| | Months of 5,000 t or more | Since Jan 2024 (34 months) | Latest |
|---|---|---|---|
| DAP, FOB Morocco | 44 (from Sep 2019) | 15 | 859 $/t, Sep 2026 (8,472 t) |
| MAP, FOB Morocco | 76 (from Apr 2019) | 27 | 834 $/t, Oct 2026 (16,550 t) |
| Freight, Morocco → Argentina, chapter 31 pooled | 80 (from Apr 2019) | 29 | 39.7 $/t, Oct 2026 |

- **Country code:** the files carry codes only. 127 is Morocco: Argentina's imports from Morocco in UN Comtrade match it to the tonne (DAP and MAP, Dec 2025 and Mar 2026).
- **Start:** no row with code 127 was found before April 2019 in the files from 2015. The reason was not established, so the series would start in 2019.
- **DAP is sparse.** Fewer than half of recent months qualify, and one or two cargoes set each value. It shows the level, not a smooth monthly trend. Many months will have no monthly change, no forecast and no flag.

### India's terms

The Indian Department of Commerce's main site says its contents may not be reproduced without permission. No separate terms were found for TradeStat. Its `robots.txt` allows automated access, but that is not a licence. India would be by far the better DAP series (27,000 to 242,000 t a month in Jun–Sep 2026), so it is worth asking for permission. It would not be built before the owner decides.

## Proposal

A new connector, `indec.py` (standard library only):

| Series id | What | Unit |
|---|---|---|
| `AR.dap-ma` | DAP (NCM 31053000) imported into Argentina from Morocco, FOB Morocco | $/t |
| `AR.map-ma` | MAP (NCM 31054000), same terms | $/t |
| `AR.freight-ma` | Freight paid on fertilizers (chapter 31), Morocco → Argentina | $/t |

- Same rules as G9 and G10: 5,000 t minimum, months left out are listed and never filled, no conversion, a failure is logged and does not stop the refresh. Never averaged with the Brazilian lines.
- **Download size:** each yearly file is about 5 to 8 MB. History (2019 on) is fetched once. After that, the refresh asks whether the current or previous year's file has changed (`ETag`) and downloads it only then.
- **Terms:** INDEC publishes its site content under Creative Commons, with reproduction allowed when the source is cited. The exact licence variant was not confirmed.

## Gaps left open

Freight Morocco → India, Morocco → Europe, and into Morocco: no open monthly source found.

## Open questions for the owner

1. Approve the three Argentine series, knowing DAP is sparse?
2. India: ask the Department of Commerce for permission, or leave it out?
