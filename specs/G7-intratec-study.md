# G7 — Study of Intratec Primary Commodity Prices (draft)

Status: **draft for the owner's review** (2026-12-10). Nothing here is built until the owner approves items one by one.

## What was studied

- Site: https://www.intratec.us/solutions/primary-commodity-prices, the DAP commodity page, the full sample (DAP), the chart controls, and the methodology site (methodology.intratec.us: data overview, anatomy of a price assessment, price assessments, assessment catalog).
- Tools: the in-app browser (pages read as text, cookies rejected) and `rea` 7.1.0 from the command line (`npx rea-agents`, not registered with any agent), driving a throwaway headless Chrome on 127.0.0.1.
- What `rea` showed: the product page is rendered by the server. There are 13 scripts and about 4,800 page elements, and no price-data calls were found in the scripts during the capture. The price chart in the sample is a standard interactive chart with an accessible data-table view. So the value to learn from is the **information design**, not a hidden API. No Intratec data was copied into PriceWatch.

## What Intratec does, in short

A paid monthly service: 225 commodities in 7 industries, with several **assessments** per commodity (one per location or market). Each assessment is pinned down by a fixed set of descriptors, it is never averaged with another, and a catalog lists them all. Users reach the data through online charts, Excel, Power BI and an API.

## Where it meets PriceWatch

| Intratec idea | PriceWatch today | Fit |
|---|---|---|
| One commodity, many assessments on one chart (DAP: US Gulf fob, Morocco fob, India cfr, Brazil cfr…) | DAP is held as separate series from the World Bank (fob US Gulf), Argus, CRU and Fertilizer Week (fob Morocco); G6 compare groups show some of them together | **Strong.** A commodity view is the natural next step |
| Series identity from fixed descriptors: location, market side (export/import/domestic), price type (spot/contract/transaction), commercial basis (fob/cfr/exw/ddp), specification, freight derivation, assessment approach | One free-text `basis` string per series | **Strong.** Structured fields make grouping, filtering and the legend reliable |
| "Data legend / Info" panel under each chart, stating each line's identity | Unit, basis and source sit on the series detail | **Strong**, and it supports the "never averaged" rule |
| Assessment catalog: every series, its code, location, specification and publication basis in one searchable place | Sources section in the guide (by publisher) | **Strong.** A catalog page built from `/api/state` |
| Plain-language outlook paragraph: "rose 19% on the month to 889 USD/t; up 26% on the year" | Desk cards show the 1-month change; no year-on-year; no sentence | **Strong.** It can be written from our own numbers by fixed rules (no AI, no invented causes) |
| Chart controls: Filter (industry → commodity), Settings (time span 1/3/10 years; frequency monthly/quarterly/yearly), Export (image, data), Info | Market tabs; G6 chart shows the last three years; no export | **Partial.** Time span, frequency and CSV/PNG export fit; see the conflicts below |
| Release timing: "Updated on December 3rd", release schedule | Last refresh, plus "source data N months old" | **Good.** Adds the date each publisher released, and when the next release is due |
| Methodology written as questions, each with a short summary box, previous/next and "see also" | `specs/methodology.txt` and the `/methodology` page | **Good** for the reading experience |
| Validation: automated checks, then anomaly flags | Audit agent and unusual-move flags (method v1.2) | Already covered |

## Proposed items (each needs the owner's OK)

1. **I1 — Series descriptors.** Add optional structured fields to each series: `commodity`, `location`, `market_side`, `price_type`, `incoterm`, `spec`, `approach` (published index / published price / licensed assessment / derived). Fill them from the connectors and the licensed catalogue. The free-text `basis` stays. *This changes the API shape and probably the database, so it needs approval.*
2. **I2 — Commodity view.** A page per commodity (DAP, urea, ammonia, phosphate rock…): every series of that commodity on one chart, each in its own unit, with an Info legend listing each line's descriptors and source. Lines in different units go on separate charts and are never combined.
3. **I3 — Outlook sentences.** One generated paragraph per series for the latest month: direction, level, month-on-month % and year-on-year %. Wording such as "slight", "considerable" or "significant" comes from fixed thresholds written into the methodology. No causes are given. Shown on the desk detail and the weekly brief.
4. **I4 — Series catalog.** A searchable `/catalog` page: one row per series with id, commodity, descriptors, unit, publisher, licence, first and last observation. It is the single reference, as Intratec's catalog is.
5. **I5 — Chart settings and export.** Time span (1 / 3 / 10 years / all), frequency (monthly; quarterly and yearly as published-value averages *within one series*), export as CSV and PNG, generated in the browser.
6. **I6 — Release dates.** Per source: the publisher's release date of the data held, and the next expected release (BLS PPI calendar, World Bank Pink Sheet monthly, licensed files when dropped in).
7. **I7 — Methodology as questions.** Restructure `/methodology` into question-and-answer sections, each with a summary box. The content is unchanged.

## I1 — approved definition (owner, 2026-12-10)

Every series in `/api/state` carries a `descriptors` object. All values are strings, or `null` when the source does not state them. Nothing is guessed: a descriptor is read from the series' own basis text, and only the current clause counts (the text before the first `;`, where the World Bank puts the current definition). The exceptions are the commodity grouping and the small override table in `descriptors.py`, which is reviewed by hand.

| Field | Meaning | Values |
|---|---|---|
| `commodity` | Grouping key shared by every series of one product, across publishers | slug, e.g. `dap`, `phosphate-rock`, `ammonia`, `ocean-freight` |
| `commodity_label` | Display name for the group | e.g. `DAP`, `Phosphate rock` |
| `location` | Where the price applies, as the source writes it | e.g. `Morocco`, `US Gulf`, `north Africa` |
| `route` | Freight only: `from → to` | e.g. `Morocco → west coast India` |
| `market_side` | Only when the source says so | `export`, `import`, `domestic` |
| `price_type` | The pricing arrangement the source states | `spot`, `contract`, `spot and contract`, `index`, `futures`, `settlement`, `auction`, `freight` |
| `incoterm` | The delivery terms the source states | `FOB`, `CFR`, `CIF`, `EXW`, `FAS`, `FOT`, `delivered` |
| `spec` | Grade, purity, form or cargo size, when stated | e.g. `68-72% BPL`, `granular`, `62% Fe` |
| `approach` | How the number is produced | `published index` (BLS PPI), `published price` (World Bank), `licensed assessment` (licensed files) |

No database or ingest change: the fields are derived when the app loads its data, so old observations gain them too. The free-text `basis` is unchanged and stays the authority.

## I2 and I4 — approved definition (owner, 2026-12-11)

**I4 Series catalog** (`/catalog`). One row per series, built from `/api/state`. Columns: series, commodity, where (location, or route for freight), terms (incoterm), side, price type, spec, unit, produced by (approach), latest month. A search box matches any column. A market filter uses the desk's market tabs. Empty descriptors show as "not stated". Each commodity links to its commodity view.

**I2 Commodity view** (`/commodity`). With no commodity chosen, the page opens on the first fertilizer, and a selector lists every commodity with its series count (changed 2026-12-13; it was a list of cards). With `?c=<key>`, it shows every series of that commodity as separate lines on one chart: the last five years of monthly observations, each line in its own ink and dash pattern. Lines are never averaged or combined. An Info legend under the chart gives, per line: name, where, terms, side, price type, spec, produced by, unit, latest value and month.
- One chart per unit. Unit strings that name the same unit are grouped and the legend says so: `$/mt`, `$/t`, `USD/t` and `USD/mt` are all US dollars per metric tonne. That is relabelling, not conversion. Every other unit stays on its own chart.
- The desk's series detail links to the commodity view when that commodity has two or more series.

## I3 — approved definition (owner, 2026-12-11)

Each series in `/api/state` carries `headline`: {text, pct, typical, ratio, size, yoy_pct} or null. The wording rules are method v1.3 in `specs/methodology.txt`. Size words follow the series' own typical monthly move, the same measure as the unusual-move flags. The sentence is shown on the desk series detail, under each market table of the weekly brief, and in the plain-text brief. It never states a cause.

## Conflicts with current rules (not proposed)

- **Currency and unit conversion** (Intratec offers 15 currencies and 18 units). This conflicts with design rule "No currency or unit conversion". Not adopted unless the owner changes the rule.
- **Netback / netforward freight derivation** (e.g. Morocco fob derived from India cfr minus freight). We hold Fertilizer Week freight on Moroccan routes, but deriving prices conflicts with "no freight or incoterm conversion". Owner decision.
- **Excel, Power BI and a public API.** PriceWatch is loopback-only and single-user; CSV export (I5) covers the need.
- **Six-month forecasts.** Our method forecasts one month ahead; a longer horizon would need a methodology change and a backtest first.
- **Subscription, plans and paywall.** Not applicable.

## Suggested order

I1 first, because I2, I4 and the legend all depend on it. Then I2 + I4, then I3, I6, I5 and I7.

## Open questions for the owner

1. Approve I1 (schema and API change)?
2. Which commodities get a commodity view first? DAP, phosphate rock and ammonia match the G6 compare groups.
3. Should the outlook wording thresholds follow the unusual-move rule (multiples of typical monthly error), or fixed percentages?

## I6 release dates — built (owner approved 2026-12-11)

`releases.py` builds one row per source held, with no network call: the latest month held, the release date when the source states it (Eurostat's "LAST UPDATE"), and the next expected release. Expected dates are estimates, labelled as such, from each publisher's rhythm. The World Bank Pink Sheet comes out on the second working day of the month. The BLS PPI comes out around the 15th of the month after next. Eurostat Comext adds a month about once a month, around its last update day. Each row links to the publisher's calendar. `/api/state` carries `releases`; the guide shows them under "Release dates". Public holidays are not known, so a date can be a day early.

## I5 chart settings and export — built (owner approved 2026-12-11)

The commodity view has a time span (1, 3, 5 (default), 10 years or all) and a frequency (monthly, quarterly, yearly). Both are kept in the address (`span`, `f`). Quarterly and yearly values are the average of one series' own months, and a period is drawn only when every month in it is published, so a thin or missing month never makes a partial average. Each chart has "Download CSV" (one column per line, empty cell = no value, sources listed; cells starting with = + - @ are neutralised) and "Download PNG" (the chart with a caption). Both are made in the browser; nothing leaves the machine.

## I7 methodology as questions — built (owner approved 2026-12-11)

`/methodology` is now a page (`web/methodology.html|js`) that reads `specs/methodology.txt` unchanged from `/methodology.txt` and shows each section under a plain question, with an "In short" summary box written for the page. The full text stays below each summary; indented tables stay as they are. Sections not in the question list still appear, under their own heading, so a new method section is never hidden.
