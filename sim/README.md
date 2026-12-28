# Contract risk simulator

Sell Moroccan MAP, buy sulphur and ammonia: what margin can you expect, and how bad are the worst 5% of cases? Written in [Blood](https://github.com/anomalyco/blood) 0.0.26. Method and limits: [specs/G13](../specs/G13-contract-risk.md).

## See it in the browser
No Blood needed: the engine is already built in `web/risk.wasm`.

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
blood run --release -- --file ../data/comexstat.local.json --price 1050 --shock BR.sulphur=30
blood run -- --help
```

## Work on it
```
blood check && blood lint && blood test
blood build sim --target wasm32-unknown-unknown --emit cdylib -o web/risk.wasm
```

Rebuild `risk.wasm` after any change to the engine. The build needs `wasm-ld`.

| File | Holds |
|---|---|
| `series.blood` | Reading prices, refusing bad data, monthly changes |
| `model.blood` | Volatility, links between series, the model's record |
| `contract.blood` | Scenarios and risk figures |
| `main.blood` | Command line and report |
| `browser.blood` | The same engine for the page |
| `sim_tests.blood` | Tests, on made-up prices |
