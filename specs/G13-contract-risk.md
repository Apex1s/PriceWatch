# G13 Contract risk simulator, in Blood (first version, on `feat/contract-risk`)

Owner request, 2026-12-28: a separate simulation layer, written in Blood, that reads PriceWatch's prices and shows the risk in a fertilizer contract.

## 1. What it answers
"If I sell this many tonnes a month for this many months, what margin can I expect, and how bad are the worst 5% of cases?"

It is a new layer beside the app, in `sim/`. The app, its database, its pages and the public site do not change, and Python never needs Blood to run.

## 2. Inputs
- **Prices:** a PriceWatch series file. By default the three Comex Stat series: MAP fob Morocco (sold), sulphur and ammonia (bought). Same source, same unit ($/t), same months.
- **Contract:** months, tonnes a month, a fixed selling price or the market price, tonnes of sulphur and ammonia used per tonne sold, and all other costs per tonne.
- **What-if:** a sudden rise or fall in any starting price, for example sulphur +30%.

The tonnes used and the other costs are **the user's assumptions**. The defaults (0.48 t sulphur, 0.134 t ammonia, $250/t other costs) are placeholders, not plant data, and the report says so.

## 3. Method
1. Monthly log changes between consecutive months only. A gap is never filled.
2. Volatility of each series: GARCH(1,1), long-run variance set to the historical one, the two other parameters chosen on a grid by likelihood. Constant volatility is on the grid, so it wins when the data does not support more. Across a gap, the variance moves to its expected value.
3. Links between series: correlation of the standardized changes, on the months that all series share.
4. Simulation: correlated normal shocks. The average simulated price stays at today's price: the model has no opinion on direction, like the "no change" forecast.
5. Margin of each scenario: sum over the months of tonnes x (selling price - sulphur - ammonia - other costs). Not discounted. No tax, no stock, no payment delay.
6. Results: average, 5th, 50th and 95th percentiles (nearest rank), average of the worst 5%, and share of scenarios that lose money.
7. Lowest safe price: the lowest fixed price that loses money in at most 5% of scenarios. At a fixed price, a scenario loses exactly when its average cost per tonne is above that price, so the answer is the 95th percentile of that cost.

Each scenario has its own random stream, derived from the seed and its number. The same seed gives the same result on any number of processors.

## 4. The model shows its own record
The report replays history: from the 60th monthly change on, it refits on earlier months only, draws the band that should hold 90% of next-month prices, and counts how many it held. This tests one month ahead only, not a 12-month contract.

First result, prices to November 2026: the bands held 84% (MAP), 85% (sulphur) and 83% (ammonia) of past months, not 90%. **The model understates risk somewhat**, and the page and the report both show this.

## 5. Limits
- The sulphur and ammonia prices are what Brazil paid on arrival, freight included. They stand in for what a Moroccan producer pays; they are not that price.
- Trade averages move less than spot quotes, so real risk can be larger.
- Normal shocks understate extreme months.
- Series that end in different months are refused, not aligned.
- Context for a negotiation. Not a price, not investment advice.

## 6. Why Blood, and the risk
Invalid prices, volumes and shares are types (`Price`, `Tonnes`, ...), so the compiler refuses code that skips the check. The same code runs natively and, through WebAssembly, in the browser: `sim/web/` reruns 20,000 scenarios each time a slider moves, on the visitor's own device. Both give identical numbers for the same seed. Generated tests draw random contracts and check two rules that must always hold: the safe price loses in at most 5% of scenarios, and dearer inputs never improve any scenario.

Blood is pre-alpha and changes without backward compatibility. So the version is pinned (0.0.26), the layer uses no package outside Blood's standard library, and nothing else in PriceWatch depends on it.

## 7. Next, each needs the owner's OK
1. Owner replaces the placeholder consumption and cost figures.
2. Publish the page on the public site (`publish.py` does not copy it today).
3. Heavier-tailed shocks, and a record for longer horizons.
