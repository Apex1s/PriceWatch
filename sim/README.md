# Contract simulator

For a producer who sells MAP and buys sulphur and ammonia: the lowest safe price, the prices both sides can accept, the contract type to offer, and whether a buyer's threat to leave is real. Written in [Blood](https://github.com/anomalyco/blood) 0.0.26. Method, checks and limits: [specs/G13](../specs/G13-contract-risk.md).

## See it in the browser
No Blood needed: the engine is already built in `web/risk.wasm`. On Windows, double-click `Start contract simulator.cmd` in the main folder. Elsewhere:

```
python -m http.server 8790 --bind 127.0.0.1 --directory sim/web
```

Open <http://127.0.0.1:8790>. The page reads the day's prices from the `data` branch of this repository.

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
blood build sim --target wasm32-unknown-unknown --emit cdylib --release -o web/risk.wasm
```

Rebuild `risk.wasm` after any change to the engine. The build needs `wasm-ld`.

| File | Holds |
|---|---|
| `series.blood` | Reading prices, refusing bad data, monthly changes |
| `model.blood` | Price scenarios, the model's record |
| `contract.blood` | Costs, margin and risk figures |
| `game.blood` | Negotiation, walk-away game, contract types |
| `main.blood` | Command line and report |
| `browser.blood` | The same engine for the page |
| `web/` | The page; `worker.js` runs the engine |
| `sim_tests.blood` | Tests, on made-up prices |
