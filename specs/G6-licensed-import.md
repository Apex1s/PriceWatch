# G6 Licensed files, private import (v1.0, approved by the owner 2026-12-08)

Owner request (2026-12-08): look at the licensed price files the owner already holds (price-reporting agencies and consultancies) and make them useful in PriceWatch. Approved as written on 2026-12-08. Approving it also confirms open questions 1 and 2 (section 6).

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
- Weekly series are averaged to calendar months, because the store, the forecast and the unusual-move method are monthly. Version 1 keeps only the monthly averages; storing the weekly points is a later step.
- A row whose date is not after the previous row's date is a mislabelled row. It is rejected and reported, never re-dated. (Found on 2026-12-08: one Argus row labelled 2018-03 sits between 2019-02 and 2019-04.)
- Forecast rows go to a separate `outlooks` table in the licensed database (the latest forecast per series, with its source), never into the price history.

## 5. What it gives the user
- A **Licensed** market tab on the desk, with the agency assessments the user actually trades on (for example DAP and phosphate rock fob Morocco, sulphur and ammonia delivered to Morocco, freight on Moroccan routes).
- **Forecast comparison**: the agency forecast, the consultancy forecast and PriceWatch's own walk-forward forecast for the same series on one chart, each named.
- The same unusual-move flags (method v1.2) and threshold alerts on these series.

## 6. Open questions for the owner
1. Approve relaxing the `sources.md` exclusion as written in this spec?
2. Do the owner's licences allow this local use? PriceWatch cannot check them, and the owner confirms.
3. Which 5–10 series come first? Not answered, so version 1 starts with 8 Morocco-relevant series (mapping in `licensed.example.json`): Argus DAP fob Morocco, phosphate rock fob Morocco, sulphur cfr north Africa and ammonia cfr Morocco; CRU DAP fob Morocco; Fertilizer Week DAP fob Morocco, phosphate rock fob Morocco (68–72% BPL) and ammonia cfr Morocco. The owner can change the list.

## 7. Built in version 1 (2026-12-08)
- `licensed.py`: importer, mapping checks and the licensed store. `test_licensed.py`: 7 offline tests on synthetic workbooks.
- The pipeline imports the files on every run, including the offline snapshot run. A failure marks the scout station with an error and does not stop the BLS and World Bank refresh.
- A **Licensed (private)** tab on the desk and on the signals page, with the do-not-share notice. Thresholds and alerts work on these series.
- Not yet built: the low/high band on charts (version 1 shows the midpoint) and the file's modified time (only its SHA-256 is kept).
- Forecast comparison (2026-12-08): a series may carry an optional `compare` group in the mapping (for example `dap-morocco-fob`). On a licensed series the desk chart shows the last three years, its own publisher forecast, the forecasts of every series in the same group (dashed, each named) and PriceWatch's next-month forecast, with a key. The detail panel lists each publisher forecast, its horizon and its file. Forecasts are shown as published, never adjusted.
- Weekly points, ranges and freight (2026-12-08, owner request):
  - Weekly assessments are kept (in a `details` table in the licensed database) beside the monthly averages. The detail panel shows the latest week, its change on the week before, its low–high, and the last 4 weeks' range; the chart draws the weekly line.
  - Low/high values are kept as a monthly range (lowest low, highest high) and drawn as a band. A new value mode, `low-high-ave`, uses the published average and falls back to the midpoint.
  - Fertilizer Week freight on six Moroccan routes: phosphate rock and phosphoric acid to west coast India, phosphoric acid to northwest Europe, sulphur from the Middle East and the Black Sea, ammonia from Yuzhnyy. The file does not state the unit; the basis says so.
  - Publisher forecasts are labelled with their issue month, read from the file name. The owner has no ongoing access to Argus or CRU forecasts, so the chart says no newer issue is available. Scoring past publisher forecasts is dropped for that reason.
  - Weekly points and ranges are served with the full series only (`/api/series`), not with every state poll.

## 8. Switched off (owner, 2026-12-11)

The licensed files stopped updating: Argus and CRU end in March or April 2026, Fertilizer Week in April 2026 (ammonia cfr Morocco in April 2021). The owner asked not to use them. The mapping now carries `"enabled": false`. With that setting, no licensed file is read, and no licensed series appears anywhere (desk, commodity views, sentences, brief, catalog). The mapping, the files and `data/licensed.sqlite` are kept unchanged, so setting `"enabled": true` restores everything. Replacement: an open, free, no-key source (spec G8, to be drafted).
