# Contract simulator

For a producer who sells MAP and buys sulphur and ammonia: the lowest safe price, the prices both sides can accept, the contract type to offer, and whether a buyer's threat to leave is real. Written in [Blood](https://github.com/anomalyco/blood) 0.0.26. Method, checks and limits: [specs/G13](../specs/G13-contract-risk.md).

## See it
On the **Contracts** page of the [live site](https://apex1s.github.io/PriceWatch/contract), or of the local app (`python app.py`, then <http://127.0.0.1:8765/contract>). No Blood needed: the engine is already built in `web/contract.wasm`.

## Command line
Needs Blood 0.0.26 and Clang 16 or later. Blood's Windows version is experimental; Linux or WSL is safer.

```
git fetch origin data
git show origin/data:comexstat.json > data/comexstat.local.json
cd sim
blood run --release -- --file ../data/comexstat.local.json --buy BR.sulphur=0.48 --buy BR.ammonia=0.134 --other 250 --price 1100 --penalty 10
# the costs above are examples: use your own
blood run -- --help
```

## Work on it
```
blood check && blood lint && blood test
blood build sim --target wasm32-unknown-unknown --emit cdylib --release -o ../web/contract.wasm
```

Rebuild `web/contract.wasm` after any change to the engine; the build needs `wasm-ld`. `web/tests.test.js` and `sim_tests.blood` check the same reference case, so a stale build fails the tests and is never published.

| File | Holds |
|---|---|
| `series.blood` | Reading prices, refusing bad data, monthly changes |
| `model.blood` | Price scenarios, the model's record |
| `contract.blood` | Costs, margin and risk figures |
| `game.blood` | Negotiation, walk-away game, contract types |
| `main.blood` | Command line and report |
| `browser.blood` | The same engine for the page |
| `../web/contract.*` | The page; `contract-worker.js` runs the engine |
| `sim_tests.blood` | Tests, on made-up prices |
