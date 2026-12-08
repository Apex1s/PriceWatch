# G5 All commodity markets (v1.0 — approved by the owner 2026-12-08)

Owner request (2026-12-08): cover every commodity market, not only fertilizers. Owner decisions already taken: official World Bank download (not a hand-edited copy), **monthly** series, all four market groups below.

This reverses two recorded constraints, which this spec replaces once approved:
- `sources.md`: "Pink Sheet data, third-party benchmarks and price-reporting-agency assessments are excluded."
- `specs/G0-discovery.md`: "3 to 5 rights-cleared fertilizer series". The product becomes a commodity reference desk. The Moroccan fertilizer buyer stays the first user, and fertilizers stay the default view.

## 1. Source
- **World Bank Commodity Price Data (the Pink Sheet), monthly file** `CMO-Historical-Data-Monthly.xlsx`, sheet "Monthly Prices", nominal US dollars, January 1960 to the latest month.
- The file's address carries a release id that changes (for example `thedocs.worldbank.org/en/doc/<release-id>/related/CMO-Historical-Data-Monthly.xlsx`). The connector reads the link from `https://www.worldbank.org/en/research/commodity-markets` and accepts it only if it is on `thedocs.worldbank.org` and ends with that file name.
- Allowlist: `www.worldbank.org` (page) and `thedocs.worldbank.org` (file). Python on Windows does not see the root that `thedocs.worldbank.org` chains to, so the repo ships one public root, `certs/sslcom-tls-ecc-root-ca-2022.pem` (SSL.com TLS ECC Root CA 2022, SHA-256 `C3:2F:FD:9F:46:F9:36:D1:6C:36:73:99:09:59:43:4B:9A:D6:0A:AF:BB:9E:7C:F3:36:54:F1:44:CC:1B:A1:43`, taken from the Mozilla CA bundle). It is added to the system roots for that host only; verification is never switched off (owner decision 2026-12-08).
- The official file also holds the World Bank's own "Mismatch Details" check sheet, comparing the release with the previous upload. PriceWatch reads only "Monthly Prices". HTTPS only, no redirects, no retries, 12-second timeout, 1 MB page cap, 8 MB file cap. Standard library only: the `.xlsx` is read with `zipfile` and `xml.etree`.
- Each refresh keeps the release id, the retrieval time and the SHA-256 of the raw file. That is the vintage fingerprint (G2).
- The BLS fertilizer PPI series stay as they are. They are a different basis (U.S. producer index, 1982=100) and are never mixed with Pink Sheet prices.
- No bundled seed of World Bank data until rights are settled (section 2). The first start fetches the file, or shows "no data yet" if it is offline.

## 2. Rights: decided 2026-12-08, option A (local, non-commercial)
What was checked on 2026-12-08 (exact pages):
- The commodity-markets page shows no license name next to the data links. Under "Using this Data" it links to the dataset terms of use and to the public-licenses page.
- `https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets` allows "non-commercial uses". Commercial use, derivative works and resale need written consent. Attribution: "The World Bank Group authorizes the use of this material subject to the terms and conditions on its website, Legal."
- `https://datacatalog.worldbank.org/public-licenses`: CC BY 4.0 is "the default license for all Datasets produced by the World Bank itself". Third-party datasets can carry other licenses.
- The data catalog has no Pink Sheet entry (searches for "pink sheet" and "commodity price data" return 0 results), so no per-dataset license field was found.
- Many Pink Sheet series credit third parties as underlying sources (for example Bloomberg Finance L.P., Energy Intelligence Group, Coal Week). `specs/G0-discovery.md` asks for rights approval "per series, including underlying contributors".

Owner chose **A**. The options were:
- **A. Admit for local, single-user, non-commercial use.** Show the World Bank attribution above on every page that shows Pink Sheet data. Record the decision in `sources.md`. Before any team, subscription or redistribution use (the G0 product bet), stop and ask the World Bank in writing.
- **B. Wait** for written confirmation from the World Bank before ingesting anything.

## 3. Markets and series
Taken from the file's own section headings. **70 price series** in the monthly file of 2 December 2026 (the annual file lacks Rapeseed oil and Sunflower oil); the World Bank's "Natural gas index (2010=100)" is excluded because it is an index, not a price. A header that disappears or changes unit makes the refresh fail loudly; a new header is reported, not ingested.

| Market | Pink Sheet sections | Series (unit as published) |
|---|---|---|
| **Energy** (9) | Energy | Crude oil average*, Brent, Dubai, WTI ($/bbl); Coal Australian, South African ($/mt); Natural gas US, Europe; LNG Japan ($/mmbtu) |
| **Agriculture** (38) | Beverages; Oils and meals; Grains; Other food | Cocoa, Coffee Arabica/Robusta, Tea avg/Colombo/Kolkata/Mombasa ($/kg); Coconut oil, Groundnuts, Fish meal, Groundnut oil, Palm oil, Palm kernel oil, Soybeans, Soybean oil, Soybean meal, Rapeseed oil, Sunflower oil ($/mt); Barley, Maize, Sorghum, Rice Thai 5%/25%/A.1, Rice Viet Nam 5%, Wheat US SRW/HRW ($/mt); Banana Europe/US, Orange, Beef, Chicken, Lamb, Shrimps Mexican, Sugar EU/US/world ($/kg); Tobacco US import unit value ($/mt) |
| **Metals and minerals** (10) | Metals and minerals; Precious metals | Aluminum, Copper, Lead, Tin, Nickel, Zinc ($/mt); Iron ore cfr spot ($/dmtu); Gold, Platinum, Silver ($/troy oz) |
| **Fertilizers and other** (13) | Fertilizers; Timber; Other raw materials | Phosphate rock, DAP, TSP, Urea, Potassium chloride ($/mt); Logs Cameroon/Malaysian, Sawnwood Cameroon/Malaysian ($/m³); Plywood (cents/sheet); Cotton A Index, Rubber TSR20, Rubber RSS3 ($/kg) |

\* "Crude oil, average" is the World Bank's own equal-weight average of Brent, Dubai and WTI. It is republished as the World Bank labels it. PriceWatch itself never averages series.

No carbon credits: the Pink Sheet has none, and no rights-cleared public source has been reviewed. Lumber is covered by logs, sawnwood and plywood.

Each series carries `market` (one of the four above) and `section` (the Pink Sheet heading) in its metadata. Its `basis` is the World Bank's own description (grade, origin, terms such as f.o.b. or c.i.f.). Its unit is exactly as published: no currency, unit, grade or incoterm conversion (G2).

## 4. Method
- The series are monthly, so methodology v1.1 applies unchanged: walk-forward forecast, interval, unusual-move flags at 3× typical monthly error, source age in months.
- Gaps (the "…" or ".." cells) are not filled. Spreadsheet error cells (`#VALUE!`) and non-positive values (for example Rice, Thai 25% is 0 from March to June 2008) are rejected one observation at a time, never filled, and listed in the run's events. A future month, a missing header or a changed unit fails the whole refresh.
- Gaps are not filled. When fewer than 12 consecutive months end at the latest observation, `forecast_note` says so.
- Some series start late or stop (for example TSR20 rubber). A series whose latest observation is more than 3 months old is shown as stale, not hidden.

## 5. API and performance
At about 70 series × up to 800 months, sending every point in `/api/state` every 3 seconds would be several MB per poll. Proposed change (`specs/openapi.json` updated before code):
- `/api/state` returns each series' metadata, `summary` (latest, previous, change, 12-month range, flag count), `forecast` and `forecast_note`, but no `points` or `flags`.
- New `/api/series?id=<id>`: full points and flags for one series.
- The target stays at most 500 ms per cached read; `test_perf.py` covers the new shape.
- No change to the database tables. Metadata already lives in `observations.meta` as JSON; it gains `market` and `section`.

## 6. Screens
- **Desk:** market tabs (Fertilizers default, then Energy, Agriculture, Metals and minerals, All) above the pulse cards. Cards are grouped by section and loaded on demand. The side-by-side matrix compares only series within one section; it never averages.
- **Signals:** the glance table gains the same market tabs and a section column.
- **Operations room:** unchanged stations. The scout reports "N series from World Bank, M from BLS". The audit reports rejects per market.
- **Palette** (to confirm; the flag red stays unique to unusual moves):

| Market | Name | Accent / deep | Drawn from |
|---|---|---|---|
| Energy | Crude amber | `#B5762F` / `#6E4518` | crude oil in the light |
| Agriculture | Olive grove | `#7F8C3A` / `#4F5A20` | olive and wheat fields |
| Metals and minerals | Hematite slate | `#6F6A75` / `#45414B` | iron ore and steel |
| Fertilizers and other | existing field palettes (phosphate ochre, ammonia frost, blend, field gold); timber and fibres use Cork `#A68A64` / `#6B5539` | phosphate rock, bark |

## 7. Work plan (after approval)
1. Connector `worldbank.py` + offline tests on a small synthetic `.xlsx` fixture (no World Bank data in the repo).
2. Series inventory per market, by four parallel agents (owner approved grouping agents by market). Each one checks its market's names, units and World Bank basis text against the fetched file and writes its part of `markets-worldbank.json`.
3. API change (section 5) and its tests.
4. Desk and signals market tabs and palettes.
5. `sources.md` rights record, PROGRESS, graph refresh.
