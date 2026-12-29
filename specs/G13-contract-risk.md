# G13 Contract simulator, in Blood (third version: any product)

Owner requests, 2026-12-28 and 2026-12-29: a separate layer, written in Blood, that reads PriceWatch's prices and helps negotiate a contract, for any product and what it is made from. No guesses: every assumption is either measured here or typed by the user.

## 1. What it answers
1. What is my lowest safe price?
2. What price can the buyer and I both accept?
3. Which type of contract should I offer?
4. If the market falls, is the buyer's threat to leave real, and what should I offer?

The engine is in `sim/`. The page is `/contract`, named Contracts in the menu, in the local app and on the public site (`web/contract.*`, with the engine already built in `web/contract.wasm`). Python never needs Blood to run, and the database does not change.

## 2. Inputs
- **Product:** any price series in dollars or euros with at least 72 months and a value in the last 6 (about 80). Also products with no public price (animal feed, NPK, wheat flour, or any other): then the costs, the safe price and the risk are given, but nothing that needs a market price.
- **Inputs:** one to five, chosen among the series in the product's currency. Each amount is counted in the input's own unit (tonnes, barrels, mmbtu). Prices per kilogram are shown per tonne; currencies are never converted. A trader chooses the product itself as input. Common chains are suggested, for example DAP from phosphate rock, sulphur and ammonia, or feed from maize and soybean meal; every suggestion can be changed.
- **Prices today:** the latest value of each series, with its month. The user can type other prices.
- **Costs:** the amount of each input for one unit sold, and all other costs. Never assumed: nothing is shown until they are given. For eight products the page offers example figures, on request and labelled. They are illustrations, not data.
- **Contract:** price (optional), 1 to 12 months, tonnes a month, penalty, each side's cost if the buyer leaves, how each side weighs the worst cases. Those not given are zero.

## 3. Price scenarios
**Version 1 was wrong at contract length.** It treated months as independent. In fact MAP's 12-month moves have 2.8 times the variance that monthly moves alone would give, because prices trend. Its 12-month bands held about 60% of past cases, not 90%. Its "safe price" was too low.

Method now:
1. Monthly log changes that all chosen series share, the latest 138 at most and 60 at least, between consecutive months only. Gaps are never filled; the change after a gap follows the one before it.
2. Each column is centred on zero and multiplied by **1.5**.
3. A scenario starts at a random past month and follows real history, all prices together, for 12 months on average before jumping to another date. This keeps trends, extreme months and links between prices.
4. Every month is scaled so that the average over all scenarios is today's price. The model has no opinion on direction.

**Where 1.5 and the 12-month limit come from.** Replaying five World Bank series (DAP, TSP, urea, phosphate rock, potassium chloride; from 1960 or 1967) with at most 138 past changes at a time, as many as our own series hold, bands meant to hold 90% of average prices held:

| Contract length | 3 months | 6 months | 9 months | 12 months |
|---|---|---|---|---|
| World Bank, five series | 92.1% | 91.8% | 91.1% | 90.1% |

Without widening, 12-month bands held 86%. At 24 and 36 months they fall below 90% even when widened, so contracts stop at 12 months.

**Beyond fertilizers.** The same setting on 69 World Bank commodities (energy, food, metals, timber, fertilizers) held 93.6% at 12 months, 94.3% at 6 and 94.6% at 3. The lowest was 86.3% (rapeseed oil).

On the MAP, sulphur and ammonia series, over their short and unusually turbulent test period, the 12-month bands held 81%. The page replays the past on the prices chosen (at most 250 cases each), shows the result, and tells the user to keep a safety margin when it is under 88%. It also warns about a published price that stayed the same in more than 40% of months: it moves less than what buyers really pay.

To reproduce: `blood run --release -- --record 12 --file worldbank.json --ids WB.dap,WB.tsp,WB.urea,WB.phosphate-rock,WB.potassium-chloride`

Following history for 6, 12 or 24 months on average gives the same accuracy, moves the lowest safe price of the example by less than 4%, and never changes which contract type comes first.

## 4. The negotiation
- **Lowest safe price:** the lowest fixed price that loses money in at most 5% of scenarios: the 95th percentile of the average cost.
- **What a result is worth to a side:** (1 - w) x its average + w x the average of its worst 5%, where w is the weight the side gives to the worst cases.
- **Seller's limit:** the fixed price worth as much as selling at the market price. **Buyer's limit:** the same for the buyer, who passes a chosen share of price moves on to customers.
- A deal exists when the seller's limit is not above the buyer's. The middle is the Nash bargaining solution for two sides of equal strength, since money moves one for one between them.
- When neither side minds risk, both limits equal today's price.

## 5. The walk-away game
Each month, seeing that month's price, the buyer either stays or leaves: pays the penalty on every tonne left, pays the cost of switching, and buys at the market price.

- Leaving never pays in a month when contract price - penalty - switching cost is below the market price: waiting one more month is better.
- Otherwise the buyer compares leaving now with the value of waiting. This is solved backwards from the last month, on scenarios separate from those used for the results.
- **Real threat or bluff:** below the resulting price, leaving is the buyer's best move. Above it, it is not.
- **What to offer:** expected market price + penalty + switching cost. It is the lowest fixed price that leaves the buyer no better off by leaving. It is offered once and holds to the end.

## 6. Contract types
All are compared with a buyer who leaves whenever that pays: fixed; starting at the same price and following the cost of the inputs; market price with a floor and the ceiling that pays for it (same average price as the market).

## 7. Checks
- The game reproduces an exact solution (fine-grid calculation, independent monthly changes) within 2% on the buyer's gain and about 3% on the monthly prices.
- A separate Python program, written from this text with its own random numbers, gives the same results within simulation noise.
- A buyer who also reads 3-month trends would gain at most 1% more than the rule used here.
- The same Python check on DAP (three inputs), urea, feed (no market price) and an oil trader also agrees.
- Every product in the list was run in a browser on the real site build, without an error.
- 19 Blood tests. One draws random contracts and checks rules that must always hold.
- Browser and native engines give identical numbers for the same seed. One reference case is checked against both the Blood source and the published build, so a stale build is never published.

## 8. Limits
- Eleven years of prices are few. A shock with no precedent since 2015 is only covered by the widening.
- Prices are public averages and reference prices from different places. They stand in for what the user really pays, unless the user types other prices.
- Only the inputs listed are at risk; all other costs are taken as fixed. Leaving out an input whose price moves makes the risk look too small.
- The buyer is assumed to look only at money. Relationships, law and credit are left out, and so are tax, currency, freight changes, stock and payment delays.
- Help for a negotiation. Not a price, not investment advice.

## 9. Compared with other tools (2026-12-29, from their public pages)
| Tool | What it does better | What was taken from it |
|---|---|---|
| Molecule (trading risk system) | Whole portfolios, live positions, limits, accounting links | Testing the model against history, shown to the user |
| @RISK, Crystal Ball (Excel simulation) | Any model, 90+ distributions, Office export | Which input drives the risk; solving for a target; printing |
| Pricefx, SAP, Odoo contract modules | Managing real contracts and price formulas | Index-linked price, floor and ceiling |
| Argus, CRU (fertilizer) | Assessed prices, forecasts, cost curves | Nothing: this uses open data |

On the Molecule and @RISK pages read, no feature models whether the buyer will walk away. That is not proof that no tool does it.

## 10. Why Blood, and the risk
Prices, shares, tonnes and months are types with limits, so the compiler refuses code that skips the check. One engine runs natively and in the browser, on the visitor's own device, so confidential costs never leave it.

Blood is pre-alpha and changes without backward compatibility. The version is pinned (0.0.26), nothing outside its standard library is used, and nothing else in PriceWatch depends on it.

## 11. Next, each needs the owner's OK
1. A pricing professional checks the terms and the wording on a real, closed contract.
2. More chains and example figures, checked by people who make these products.
3. Iron ore is left out: its published unit ($/dmtu) is ambiguous.
