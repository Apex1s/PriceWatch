# G4 Front-end spec (DRAFT v0.1 — needs owner approval before any UI code)

Inputs: owner's signature (golden ratio, field colours), `specs/inspiration.md` (reference teardown), backend fields already in `/api/state`.

## 1. Signature
- **Golden ratio everywhere.** φ = 1.618.
  - Type scale (base 16 px, ×φ): 10 · 16 · 26 · 42 · 68 px. Body line-height 1.618.
  - Spacing (Fibonacci): 5 · 8 · 13 · 21 · 34 · 55 · 89 px. No other gaps.
  - Layout: main 61.8% / side 38.2%; cards in φ proportion (1 : 1.618).
- **Colours come from the field.** The page takes the palette of the selected commodity; switching series shifts the accent, never the meaning of signals.
- **Serif headings over a clean sans body** (kept from the reference: authority + readability). Fonts must be system or bundled: no external font requests (loopback-only rule).

## 2. Field palettes (proposal — owner to confirm)
| Role | Name | Hex | Drawn from |
|---|---|---|---|
| Ground (light) | Parchment | `#F4EFE4` | sun-dried field soil |
| Ground (dark) | Loam | `#2A211A` | wet humus |
| Ink | Humus | `#3B2A1E` | deep soil |
| Phosphates accent | Khouribga ochre | `#C9A66B` / deep `#8A6A3B` | Moroccan phosphate rock |
| Nitrogenates accent | Ammonia frost | `#6E8FA3` / pale `#DDE6EA` | urea prills, cold ammonia tanks |
| Mixed fertilizers accent | Blend | `#9C7B5B` speckled with the other two | NPK granule blend |
| Fertilizer materials | Field gold | `#D9B44A` | ripe wheat |
| Unusual-move flag | Sylvite red | `#B5523B` | potash ore |
| Forecast band | Young barley | `#6B8E4E` at 25% | growth, uncertainty |

Price up is not shown as "good" or "bad": the buyer and the seller read it differently. Direction uses arrows and signs, not red/green.

## 3. Screens (priority order)
1. **Market desk** (home)
   - Evidence strip on top: source, retrieval date, method v1.1, source data age, last refresh.
   - Market pulse: one card per series, evidence-only one-liner (latest, 1-month change, flag, forecast range or `forecast_note`).
   - Series matrix: series as columns; rows = latest, change, 12-month range, unusual moves, forecast + interval, data age, basis.
   - Series detail (61.8% chart / 38.2% facts): history with flags marked on the line, forecast band, "what this number is / is not", audit link.
2. **Operations room**: live worker stations from the event cursor (`after`); errors stay on their station; idle looks idle. Scene theme to be decided (harbor vs. phosphate mine / port of Jorf Lasfar).
3. **Brief, guide, FAQ, sources**: weekly brief, "how to read a reference index", FAQ, full citations.

## 4. Behaviour rules (from specs G1–G2)
No causes unless sourced. No averaging across series. No currency or unit conversion. Flags label, never hide. Every number shows its date. Local only.

## Open questions for the owner
1. Approve or change the palette (section 2).
2. Light ground, dark ground, or both with a switch?
3. Operations room scene: keep harbor, or a Moroccan phosphate setting?
4. Start with the market desk?
