# FANG cost model

Source data: `hardware/outputs/fang-bom.csv` and `hardware/outputs/cost_summary.json`, generated from `hardware/scripts/fang_design.py`. Prices are distributor estimates (qty 1 / qty 1,000) and must be re-quoted before ordering.

## Rev A bill of materials

| | Qty 1 (prototype) | Qty 1,000 |
|---|---:|---:|
| Board parts (101 placed, 50 unique) | $132.18 | $63.69 |
| Off-board parts (filters, window, enclosure, battery, electrodes, seals, PCB) | $393.00 | $43.71 |
| **Parts total** | **$525.18** | **$107.40** |
| Assembly + QA | — | $20.00 |
| Shipping | — | $6.00 |
| **COGS** | | **$133.40** |

The prototype cost is dominated by two catalogue bandpass filters ($175 for 350 nm, $150 for 380 nm) and the Hamamatsu TO-can photodiodes ($38 + $26).

## Cost-down path (rev B/C): target $75 parts, $101 COGS

| Change | Saves at 1k |
|---|---:|
| S1336-5BQ TO-5 → SMD UV-enhanced Si photodiode | ~$20 |
| Catalogue filters → custom-coated 6 mm filters on one substrate | ~$12 |
| AD5933 → ESP32-S3 capacitive (touch) water sensing | ~$11 |
| Injection-moulded POM body (already assumed at $2.50) | — |
| **Total** | **~$43**, so ~$65–75 parts |

## Unit economics

| | Value |
|---|---|
| Price: flight schools / repair shops | $499 / $899 one-time |
| Subscription | $15 per aircraft per month (FANG Network, logging, alerts) |
| Gross margin on hardware, rev A at volume (parts, assembly and shipping only) | 73% ($499), 85% ($899) |
| The same, all-in (adds calibration, packaging, duties, warranty: see the three-year plan) | 68% ($499), 82% ($899) |
| Gross margin after cost-down | ~80% ($499) |
| Fixed costs, year 1 | $65 provisional patent (micro entity), $600 validation materials, $240/yr hosting |

## Customer savings (`simulation/fang_sim.py` §6)

- 20-aircraft flight school, 3 tanks, 200 flight days: 12,000 tests/yr.
- Kits at $136.54: $1,638,480/yr. FANG: $499 + 20 × $15 × 12 = $4,099/yr. So $0.34/test, ≈400× cheaper.
- One aircraft, first year: ($499 + $180)/600 tests = $1.13/test (121×).
- One heavy contamination: > $100k cleaning + 3–4 days on the ground, up to ~$2M (Ground Support Worldwide, 2020). One avoided cleaning = 24 years of FANG for that school.

## Three-year plan (projection)

From `design/business_plan.py` (writes `business_plan.json`). Built to account for early runs costing 2–4× the volume price, that QA, calibration and international shipping are easy to under-count, and that tooling is often missing.

Per-cup cost = parts on a power-law learning curve between the qty-1 ($525.18) and qty-1,000 ($107.40) quotes, plus assembly and QA ($65 / $32 / $24 by year, estimate), calibration ($8), packaging ($4) and shipping with duties ($15, blended). A 5% warranty reserve comes off hardware revenue. Average cup price $545 (15% of cups at $899; a quarter sold in fleet packs at 10% off). 5 aircraft per cup; subscription $15/aircraft/month, 10% of it for hosting and support.

| | Year 1 | Year 2 | Year 3 |
|---|---:|---:|---:|
| Cups sold | 40 | 250 | 1,000 |
| Aircraft on the network (end of year) | 200 | 1,450 | 6,450 |
| Build, calibrate and ship one cup | $317 | $207 | $158 |
| Revenue | $39,801 | $284,756 | $1,256,025 |
| Gross margin | 61% | 74% | 80% |
| Fixed costs (estimates) | $5,930 | $69,000 | $88,000 |
| Result after all costs | $18,300 | $142,422 | $911,274 |
| Downside: half the cups, 3 aircraft per cup | $2,168 | $6,794 | $274,386 |

Fixed costs: Year 1 prototype, bench tests, provisional patent, hosting ($1,430), field-trial travel and kits ($3,000), insurance ($1,500). Year 2 mould tooling ($30,000), spark-safety and UV-safety assessment ($25,000), insurance and hosting ($4,000), demos and travel ($10,000). Year 3 part-time support ($40,000), marketing ($30,000), insurance and hosting ($8,000), rev B ($10,000).

Stress test: if Year-1 cups cost 4× the volume cost ($632), hardware loses about $3,500 in Year 1.

All-in gross margin at volume: 68% on a $499 cup, 82% on $899, about 75% after the rev C cost-down.

## Funding

1. **First prototype and tests, $1,430:** $525 prototype, $600 bench-test supplies, $65 provisional patent (micro entity), $240 hosting.
2. **First 40 cups, about $12,700 of build cost:** covered by pilot-customer preorders (about $545 each vs $317 build cost).
3. **Year 2, $69,000:** Year 1 result, grants, humanitarian partners and preorders; angel or impact investment last.
