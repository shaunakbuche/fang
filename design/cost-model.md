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
| Gross margin on hardware, rev A at volume | 73% ($499), 85% ($899) |
| Gross margin after cost-down | ~80% ($499) |
| Fixed costs, year 1 | $65 provisional patent (micro entity), $600 validation materials, $240/yr hosting |

## Customer savings (same assumptions as the Lean Canvas; `simulation/fang_sim.py` §6)

- 20-aircraft flight school, 3 tanks, 200 flight days: 12,000 tests/yr.
- Kits at $136.54: $1,638,480/yr. FANG: $499 + 20 × $15 × 12 = $4,099/yr. So $0.34/test, ≈400× cheaper.
- One aircraft, first year: ($499 + $180)/600 tests = $1.13/test (121×).
- One heavy contamination: > $100k cleaning + 3–4 days on the ground, up to ~$2M (Ground Support Worldwide, 2020). One avoided cleaning = 24 years of FANG for that school.

## Three-year plan (projection)

From `design/business_plan.py` (writes `business_plan.json`). Assumptions: Year 1 starts July 2027; 5 aircraft per cup; 15% of cups sold at $899; subscription $15/aircraft/month with new aircraft joining evenly through the year; 10% of subscription revenue for hosting and support; build cost follows a power-law learning curve between the qty-1 ($525.18) and qty-1,000 ($107.40) parts quotes, plus $26 assembly and shipping.

| | Year 1 | Year 2 | Year 3 |
|---|---:|---:|---:|
| Cups sold | 40 | 250 | 1,000 |
| Aircraft on the network (end of year) | 200 | 1,450 | 6,450 |
| Build cost per cup | $251 | $174 | $133 |
| Revenue | $40,360 | $288,250 | $1,270,000 |
| Gross margin | 71% | 80% | 84% |

## Funding

1. **To the Summit, $1,430:** $525 prototype, $600 bench-test supplies, $65 provisional patent (micro entity), $240 hosting.
2. **First 40 cups, ~$10,000 of build cost:** covered by pilot-customer preorders ($499 each vs $251 build cost).
3. **Rev B:** grants and seed, using field-trial data.
