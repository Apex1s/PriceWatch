# Fertilizer reference series

Source: **U.S. Bureau of Labor Statistics (BLS), Producer Price Index by Commodity**. Only BLS observations are ingested. The four approved series in `markets.json` are monthly U.S. domestic producer price indexes, not seasonally adjusted. The [BLS series directory](https://download.bls.gov/pub/time.series/WP/wp.series) identifies each as base `198200` (1982=100). No dollar denomination, tonnage, grade-specific offer, Moroccan delivery basis or incoterm is implied.

| BLS ID | Commodity | Oct 2026 index in seed |
|---|---|---:|
| WPU0651 | Mixed fertilizers | 285.388 |
| WPU0652 | Fertilizer materials | 411.514 |
| WPU065201 | Nitrogenates | 461.523 |
| WPU065202 | Phosphates | 387.613 |

Nitrogenates and phosphates are subgroups of fertilizer materials, not independent markets to average together.

# Trade statistics: Eurostat, Comex Stat, INDEC (specs G8 to G11)

PriceWatch divides value (or freight) by net weight and leaves out months under 5,000 t. The results are PriceWatch calculations, not prices published by these agencies.

| Source | Series | Terms |
|---|---|---|
| [Eurostat Comext](https://ec.europa.eu/eurostat/comext/newxtweb/), dataset DS-045409 | `ES.*`: EU imports from Morocco, and ammonia | Eurostat copyright notice (CC BY 4.0), source and changes stated |
| [Comex Stat](https://comexstat.mdic.gov.br/en/geral), Brazil (MDIC/SECEX) | `BR.*`: sulphur, ammonia, MAP and TSP fob Morocco, freight from Morocco | Reproduction free with the source cited |
| [INDEC](https://comex.indec.gob.ar/), Argentina | `AR.*`: DAP and MAP fob Morocco, freight from Morocco | CC BY-SA 4.0, source cited; values derived from it are shared under the same licence |

# Licensed files (spec G6)

Owner decision 2026-12-08: price-reporting-agency and consultancy assessments stay **excluded from the repository and from anything shared**. They are admitted only through a private, local import of files the owner holds and is licensed to use. The files stay in the owner's folder, the mapping is in `data/licensed.local.json` and the values are in `data/licensed.sqlite`, both ignored by git. PriceWatch never fetches these files, and tests use synthetic workbooks only. Every page that shows them says: *Licensed data: for your own use, do not share.*

# World Bank Pink Sheet (all commodity markets, spec G5)

Owner decision 2026-12-08 (option A): the monthly World Bank Commodity Price Data (the Pink Sheet) is admitted for this **local, single-user, non-commercial** workstation only. The World Bank's [terms of use for datasets](https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets) allow non-commercial use; commercial use, derivative works and resale need written consent. No per-dataset license entry was found in the World Bank data catalog, and many series credit third parties (for example Bloomberg Finance L.P.). Every page that shows Pink Sheet data carries: *The World Bank Group authorizes the use of this material subject to the terms and conditions on its website, Legal.* **Changed 2026-12-13 (owner, spec G12):** the values may appear on the free, non-commercial public site, with attribution, under the World Bank's [Terms of Use for Datasets](https://www.worldbank.org/ext/en/legal/terms-conditions/datasets); the reasons and the remaining uncertainty are in `specs/G12-public-site.md`. Before any commercial, team or subscription use, still ask the World Bank in writing. The daily values are kept on the `data` branch, not on `main`. Series, connector and checks: `specs/G5-commodity-markets.md`.

## Reuse and attribution

[BLS copyright policy](https://www.bls.gov/bls/linksite.htm) places BLS publications in the public domain except previously copyrighted photographs and illustrations, and requests source attribution. This connector republishes numeric BLS series only. No logo, photograph or illustration is used. Keep the source citation and retrieval date with redistributed data. Under the [BLS API terms](https://www.bls.gov/developers/termsOfService.htm): **“BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.”** Identify downstream forecasts or calculations as PriceWatch outputs, not BLS publications.

## Verified startup vintage

`data/seed.json` was retrieved **2026-12-08 at approximately 13:56 UTC**: 118 observations per series, January 2017 through October 2026 inclusive. All 472 `(series ID, observation date, value)` triples on disk matched a second successful HTTP 200 BLS response. Seed SHA-256: `265dd16052eafc594997cd979df0063a018e992a4a6b88feb3ce011a8fc103b4`. Comparison response SHA-256: `a6caaa5cbe8ead62cd7159c20e751793dfd846856042700d9d79bc5893f07369` (response envelopes can change even without value revisions).

To reproduce the query, POST JSON to `https://api.bls.gov/publicAPI/v2/timeseries/data/` with `Content-Type: application/json`:

```json
{"seriesid":["WPU0651","WPU0652","WPU065201","WPU065202"],"startyear":"2017","endyear":"2026"}
```

[`feeds.load()` uses the multiple-series API](https://www.bls.gov/developers/api_signature_v2.htm): one anonymous request for the current and nine preceding calendar years, 12-second socket timeout, no redirects or retries, 2 MB response cap. Each series links to its BLS single-series GET endpoint; its default history is shorter. The local configuration is the reviewed inventory; review each new series' title, base and rights before editing it. No credentials or dependencies beyond Python's standard library.

`YYYY-MM-01` is the observation month, not the release or retrieval day. Annual averages (`M13`) are excluded; absent months are not interpolated. Preliminary observations may be revised: the seed is a snapshot of history available on retrieval, not a collection of first-release vintages. The fixed schema omits individual footnotes. On network failure, quota errors, invalid points or incomplete series batches, `load()` raises rather than returning stale data as live. Read the seed separately for offline startup and retain its retrieval date; record a new retrieval date for each successful refresh. Run `python -B -m unittest -v test_feeds` for offline checks.
