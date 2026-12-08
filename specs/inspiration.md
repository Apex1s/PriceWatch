# Reference teardown: daytrading.com/commodities-brokers (2026-12-08)

Studied for structure and trust patterns only. PriceWatch does not copy its brand, palette, wording or business model (affiliate broker rankings).

## What the page does
| Pattern | How it appears | Why it works |
|---|---|---|
| Trust strip | Disclosure banner on top; "written / edited / fact-checked by" with faces; "Updated" date | The reader knows who stands behind the numbers and how fresh they are before reading anything |
| Localisation | Country picker pre-set to the visitor's country (Morocco) | Content feels addressed to you |
| Ranked shortlist | "5 best" list; each item has a one-line verdict ("Best for …") and a score /5 | Answers the question in the first screen |
| Item deep-dive | Per item: summary, pros, cons | Balanced, scannable judgement |
| Comparison matrix | One table: items as columns, attributes as rows (count of assets, minimum, platform, licence) | Side-by-side decision in one glance |
| Buying criteria | Sections on assets, vehicles, fees, platforms, regulation | Teaches how to judge, not only what to pick |
| FAQ + sources | FAQ, then "Article sources" | Closes doubts; citations back the claims |

## Visual tokens measured (not adopted)
Dark navy ground (`#0F1724`), blue accents (`#2F5FE0`, `#8EB1FF`), grey-blue lines (`#C9D2DF`). Serif headings (Iowan Old Style 24–30 px, bold) over system-ui body (13–17 px). Rounded cards (10 px, 16 px). A generic finance look — the opposite of the owner's field-colour signature, so only the serif/sans pairing idea is kept.

## Translated to PriceWatch
| Their pattern | PriceWatch version | Backend ready? |
|---|---|---|
| Trust strip | Evidence strip: source (BLS), retrieval date, method version (v1.1), source data age, last refresh | Yes (`source_url`, `license`, `asof`, data age, methodology) |
| Localisation | Buyer context: Morocco by default; notes that BLS series are U.S. indexes, no conversion implied | Copy only |
| Ranked shortlist | "Market pulse": one card per series with a one-line, evidence-only verdict ("Phosphates: −0.4 m/m · no unusual move · forecast range …") — no scores, no ranking of value | Yes (`points`, `flags`, `forecast`, `forecast_note`) |
| Pros / cons | "What this number is / is not" per series | Copy from `sources.md` / methodology |
| Comparison matrix | Series matrix: latest, 1-month change, 12-month range, flags count, forecast + interval, data age, basis | Yes |
| Buying criteria | "How to read a reference index" guide | Copy from methodology |
| FAQ + sources | FAQ + full citation list | Copy |

Not adopted: affiliate links, star ratings, "best" rankings, sign-up calls to action.
