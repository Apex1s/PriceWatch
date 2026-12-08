# G6 Licensed files, private import (DRAFT, awaiting the owner's approval)

Owner request (2026-12-08): look at the licensed price files the owner already holds (price-reporting agencies and consultancies) and make them useful in PriceWatch. Nothing below is built until the owner approves this spec.

This would relax one recorded constraint: `sources.md` says "Price-reporting-agency assessments stay excluded." The rule becomes "excluded from the repository and from anything shared; admitted only through a private, local import of files the owner is licensed to use."

## 1. What was looked at
The owner's local folder (outside the repository) holds 17 workbooks: monthly outlooks from one agency, weekly historical price and freight files from a second, and forecast, flat, capacity and trade databases from consultancies. Only sheet names, header rows and date spans were read. No values were copied. The detailed catalogue stays in that folder (`_structure-notes.md`), not in this repository.

Five layout families were found:
1. **Wide price series**: one column per assessment, rows are periods, often low/high pairs, with actual and forecast in the same column (marked) or in paired columns.
2. **Long tables**: `statistic, product, year, country, units, value` and trade-flow rows (`reporter, partner, HS6, USD, quantity`).
3. **Quarter-ahead trade balances** by country.
4. **Plant-level capacity** lists.
5. **Reference tables**: rock grades (P2O5, BPL) and yearly trade matrices.

## 2. Scope of the first version
Family 1 only, monthly or weekly prices, because it fits the existing series model (one value per period, with an optional forecast) and the desk, signals and unusual-move method already work on it. Families 2–5 are out of scope.

## 3. Rights and privacy rules (non-negotiable)
- Files stay where the owner keeps them. The path is set in `data/licensed.local.json`, which git already ignores (`data/*.local.json`).
- Imported values go to a separate database, `data/licensed.sqlite`, also ignored (`data/*.sqlite*`). Nothing from these files enters git, the seed, tests, the knowledge graph or any artifact.
- Tests use a synthetic workbook built inside the test, as `test_worldbank.py` does.
- Every licensed series carries `license: "licensed, private"` and its publisher and file name. Every page that shows one says "Licensed data: for your own use, do not share."
- The server stays loopback-only. No export or API response may carry licensed values to anything except the local browser.
- PriceWatch never fetches these files from the publishers. The owner drops new releases into the folder.

## 4. Import
- A mapping per file family, kept in `licensed.local.json`: sheet name, header row, period column and encoding (date, `2020M01`, `2020Q1`, `3Q26`), columns to import (id, name, unit, basis), low/high handling (midpoint, shown as a band), and the forecast marker (a row flag or a paired column).
- The importer reads `.xlsx` with the standard-library reader already used for the World Bank (`zipfile`, `xml.etree`).
- Checks follow G5: reject a missing header, a changed unit or a non-finite value. Report rejected cells. Keep each file's SHA-256 and modified time as its vintage.
- Weekly series are also averaged to calendar months for comparison with monthly series. The weekly points are kept.

## 5. What it gives the user
- A **Licensed** market tab on the desk, with the agency assessments the user actually trades on (for example DAP and phosphate rock fob Morocco, sulphur and ammonia delivered to Morocco, freight on Moroccan routes).
- **Forecast comparison**: the agency forecast, the consultancy forecast and PriceWatch's own walk-forward forecast for the same series on one chart, each named.
- The same unusual-move flags (method v1.2) and threshold alerts on these series.

## 6. Open questions for the owner
1. Approve relaxing the `sources.md` exclusion as written in this spec?
2. Do the owner's licences allow this local use? PriceWatch cannot check them, and the owner confirms.
3. Which 5–10 series come first?
