# G9 — Open ammonia and sulphur series (draft)

Status: **approved by the owner 2026-12-11** as drafted. Built on `feat/ammonia-sulphur`.

## Why

Ammonia cfr Morocco and sulphur cfr North Africa had no source after the licensed files were switched off (G6 section 8, G8 "Gaps left open"). The owner asked for an open source for both.

## What was tested (2026-12-11)

No open source publishes a Morocco price for ammonia or sulphur. Morocco's own trade figures are not available as open monthly data by product (G8). The usable open sources are official trade statistics of large importing markets. Each gives value ÷ tonnes = a monthly unit value.

| Source | Product | Volume per month | Latest month | Unit values seen in 2026 | Verdict |
|---|---|---|---|---|---|
| **Eurostat Comext** (already used, G8) | Ammonia, EU imports from all non-EU countries | about 275 kt (Sep 2026) | Sep 2026 | — | **Proposed** |
| Eurostat Comext | Ammonia, EU imports from Algeria | 22–92 kt | Sep 2026 | 644–1,049 EUR/t | **Proposed**, second line (North African supply) |
| Eurostat Comext | Ammonia from Egypt, Russia, Trinidad | 3–79 kt | Sep 2026 | 525–1,974 EUR/t | Not proposed: thinner and noisier; already inside the EU total |
| Eurostat Comext | Sulphur, EU imports or EU exports to Morocco | 0–32 kt, irregular | Sep 2026 | 450–905 EUR/t | Not proposed: too thin |
| **Brazil Comex Stat** (trade ministry, MDIC) | Sulphur in bulk (NCM 25030010), Brazil imports | 29–215 kt | **Nov 2026** | CIF 441 (Jan) → 1,207 (Sep) → 1,024 USD/t (Nov) | **Proposed** |
| Brazil Comex Stat | Ammonia (NCM 28141000), Brazil imports | 13–33 kt | Nov 2026 | CIF 583–868 USD/t | **Proposed**, second ammonia line |
| U.S. Census trade API | Ammonia, sulphur | — | — | — | Not usable: the request was redirected (a key now appears to be needed) |

- **Brazil Comex Stat:** answers a JSON request at `api-comexstat.mdic.gov.br` with no key, in 2 seconds. History runs from January 2015; only 2 sulphur months and 4 ammonia months fall under 5,000 t. Both FOB and CIF values are given; CIF is the closer match to a "cfr" price.
- **Why Brazil for sulphur:** Brazil is one of the largest seaborne sulphur buyers, and its imports are steady enough to give a monthly value nearly every month. It is not Morocco. The series name and basis say "Brazil imports".

## Proposal

1. Extend `eurostat.py` with two ammonia series, same rules as G8 (EUR/t, CIF EU border, 5,000 t minimum):
   - `ES.ammonia-extra`: ammonia (CN 28141000) imported into the EU from all non-EU countries.
   - `ES.ammonia-dz`: ammonia imported into the EU from Algeria.
2. A new connector `comexstat.py` (standard library only): one POST request for both products, monthly, from January 2015. It stores the CIF unit value in USD per tonne with the same 5,000 t minimum:
   - `BR.sulphur`: sulphur in bulk (NCM 25030010) imported into Brazil, CIF Brazil.
   - `BR.ammonia`: ammonia, anhydrous (NCM 28141000) imported into Brazil, CIF Brazil.
3. Descriptors: price type `unit value`, approach `trade statistics`, market side `import`, incoterm `CIF`, location `EU border` or `Brazil`.
4. Like Eurostat, a Comex Stat failure is logged and does not stop the refresh. Its release date goes into the I6 table: Comex Stat publishes early each month.
5. No conversion: EUR and USD lines stay on separate charts, and the USD/t Brazil lines can sit with the other USD/t series of the same commodity.

## Points to settle before building

- **Comex Stat terms:** no licence or rate limit is published for the API. Brazil's official trade statistics are public government data, and PriceWatch makes one request a day for its own local use. To be confirmed on the Comex Stat site before building; if the terms forbid automated reuse, `BR.*` is dropped and only the Eurostat ammonia lines are built.
- **Sulphur stays without a Morocco or North Africa line:** the open data found is Brazilian imports only.

## Open questions for the owner

1. Approve the two Eurostat ammonia lines (all non-EU, Algeria)?
2. Approve the Brazil Comex Stat connector for sulphur and ammonia, subject to the terms check?
3. Keep the 5,000 t minimum for these four series?

## Terms check (2026-12-11)

- The Comex Stat API still publishes no licence or request limit.
- A government news item on Comex Stat (Agência Gov, July 2025) says reproduction is free when the source is cited.
- The gov.br site's own content is under CC BY-ND 3.0.
- PriceWatch cites the source and keeps the derived unit values local, never redistributed. One request a day.

## Built (2026-12-11)

- `eurostat.py`: `PRODUCTS` now carry a partner. One request covers Morocco, all non-EU countries (`EXT_EU`) and Algeria. A partner outside that list fails the source. New series: `ES.ammonia-extra` (141 months to Sep 2026) and `ES.ammonia-dz` (139).
- `comexstat.py`: one POST request, CIF ÷ tonnes in $/t, same 5,000 t rule. `BR.sulphur` has 141 months to Nov 2026 (2 left out); `BR.ammonia` has 137 (4 left out). A Comex Stat failure is logged and the refresh goes on.
- Release dates: Brazil Comex Stat, next expected around the fifth working day of the month (an estimate).
- Running app: 83 series.
