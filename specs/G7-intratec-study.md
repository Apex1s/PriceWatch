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
