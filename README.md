# PriceWatch

**Brazil paid $347 a tonne for imported sulphur in November 2025. A year later it paid $1,024.**
If your supplier says "the market moved", PriceWatch shows you whether it did, by how much, and how unusual that is.

**[Open the live site](https://apex1s.github.io/PriceWatch/)**, updated every day. Or run it on your own computer, below.

![Sulphur imports into Brazil: price history, unusual months in red, next-month range in green](docs/img/sulphur.png)

It is a fertilizer price desk that reads only free, official data. No subscription, no account, no API key.

## What Morocco's fertilizer sells for, without a paid assessment

Price agencies charge for Moroccan prices and freight. But Brazil and Argentina publish what their importers actually paid, by product and country of origin. PriceWatch turns those records into monthly series:

| From Morocco | Latest | Month |
|---|---:|---|
| DAP, fob, sold to Argentina | $859/t | Sep 2026 |
| MAP, fob, sold to Brazil | $987/t | Nov 2026 |
| TSP, fob, sold to Brazil | $629/t | Nov 2026 |
| Freight to Brazil | $29.8/t | Nov 2026 |
| Freight to Argentina | $39.7/t | Oct 2026 |

<img src="docs/img/freight.png" width="640" alt="Freight paid per tonne from Morocco to Argentina (solid) and to Brazil (dashed), five years">

These are averages of everything shipped that month, contract and spot together. They are not spot quotes, and each series says so in the app.

## Why you can trust a number here

- **Gaps stay gaps.** Months under 5,000 tonnes are left out, never filled. That is why the lines above break.
- **"Unusual" has a definition:** more than 3 times the series' typical monthly move over the past 60 months.
- **The forecast shows its own record.** On the sulphur chart above, it did slightly worse than simply assuming no change (average error $93.85 against $90.66). The app prints both.
- **Nothing is blended.** No currency conversion, no averaging of one source with another, no invented explanation for a move.
- **Revisions are kept.** Every value records when it was first seen and in which refresh.

## What's inside

89 monthly series, 60 commodities, 52,000 observations. Fertilizers are the focus; energy, crops and metals give context.

| Source | What it adds |
|---|---|
| [Comex Stat](https://comexstat.mdic.gov.br/en/geral), Brazil | Sulphur, ammonia, Moroccan MAP and TSP, freight |
| [INDEC](https://comex.indec.gob.ar/), Argentina | Moroccan DAP and MAP, freight |
| [Eurostat](https://ec.europa.eu/eurostat/comext/newxtweb/) | EU imports of Moroccan phosphates and rock, and of ammonia |
| [World Bank Pink Sheet](https://www.worldbank.org/en/research/commodity-markets) | 70 world reference prices |
| [U.S. BLS](https://www.bls.gov/ppi/) | 4 fertilizer price indexes |

You can also set a price level and get an alert in the app when it is crossed, point at any chart to read a month, compare every series of one commodity, and export charts as CSV or PNG.

## Test a contract before you sign it

On [Contracts](https://apex1s.github.io/PriceWatch/contract), choose what you sell and what it is made from: MAP from sulphur and ammonia, urea from gas, feed from maize and soybean meal, or any of about 80 commodities. You then see:

- the lowest price that loses money in at most 5% of scenarios;
- the prices that suit both the seller and the buyer;
- which contract to offer: fixed, following input costs, or market price with a floor and a ceiling;
- whether a buyer's threat to walk away is real or a bluff, and what to offer.

<img src="docs/img/contract.png" width="760" alt="Contract simulator with example costs: lowest safe price, the range both sides accept, and the contract types compared">

It asks for your costs instead of assuming them, runs entirely on your device, and shows how often its own bands held in the past. The engine is written in [Blood](https://github.com/anomalyco/blood): [how it works](specs/G13-contract-risk.md).

## Run it

You need Python 3.13 or later. There is nothing else to install.

```
git clone https://github.com/Apex1s/PriceWatch.git
cd PriceWatch
python app.py
```

Open <http://127.0.0.1:8765>. The first refresh downloads about 60 MB; after that, it updates once a day while the app is running. The app only accepts connections from your own computer.

You can watch each refresh travel from the Khouribga mine to the port of Jorf Lasfar. A station lights up only when that step is really running:

![Operations room during a refresh: Control hands off, Scout is fetching the official series](docs/img/operations.png)

## Before you reuse the data

The World Bank series are for non-commercial use, and each source has its own terms: see [sources.md](sources.md). PriceWatch gives context for a negotiation. It is not a price you can trade on, and not investment advice.

More detail: [how the numbers are made](specs/methodology.txt) · [why each source was chosen](specs/)

<sub>Figures and screenshots from 13 December 2026. Chart data: Comex Stat (MDIC/SECEX, Brazil) and INDEC (Argentina); unit values calculated by PriceWatch.</sub>
