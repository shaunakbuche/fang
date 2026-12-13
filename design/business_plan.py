"""FANG three-year plan. A projection, not a forecast: every input is an assumption stated below.

Parts cost comes from hardware/outputs/cost_summary.json (qty 1 and qty 1,000 quotes) and is
interpolated between them on a power-law learning curve. Everything marked ESTIMATE is our
own number, to be replaced with a real quote.

Judges' feedback on an earlier plan said early runs cost 2-4x the volume price, QA and
calibration are easy to under-count, international shipping lands nearer $4-8 a unit, and
tooling is often missing. Each of those has its own line here.

Run: python3 design/business_plan.py  ->  prints the tables and writes design/business_plan.json
"""
import json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
PARTS_Q1, PARTS_Q1000 = 525.18, 107.40          # $ per cup, from the BOM

# per-cup costs on top of parts (ESTIMATES)
ASSEMBLY_QA = {1: 65.0, 2: 32.0, 3: 24.0}       # hand-built in year 1, contract assembly later; includes leak and UV checks
CALIBRATION = 8.0                                # reference-glow and water-pin check on every cup
PACKAGING = 4.0
SHIPPING_DUTIES = 15.0                           # blended; humanitarian cups ship abroad and pay duties
WARRANTY_RESERVE = 0.05                          # of hardware revenue

# pricing
PRICE_SCHOOL, PRICE_SHOP, SHOP_SHARE = 499, 899, 0.15
FLEET_PACK_DISCOUNT, FLEET_PACK_SHARE = 0.10, 0.25   # 5+ cups at 10% off; a quarter of cups sold this way
SUB_PER_AIRCRAFT_YR = 15 * 12
SUB_COST_SHARE = 0.10                            # hosting + support, share of subscription revenue
AIRCRAFT_PER_CUP = 5

# fixed costs per year (ESTIMATES except the year-1 items taken from the cost model)
FIXED = {
    1: {"prototype, bench tests, provisional patent, hosting": 1430, "field trial travel and kits for side-by-side tests": 3000,
        "product liability insurance": 1500},
    2: {"injection-mould tooling (5 aluminium moulds)": 30000, "spark-safety (IECEx/UL 913) and UV-safety assessment": 25000,
        "insurance and hosting": 4000, "fly-ins, demos and travel": 10000},
    3: {"part-time support and fulfilment": 40000, "marketing and conferences": 30000, "insurance and hosting": 8000,
        "rev B engineering": 10000},
}

CUPS = [40, 250, 1000]                            # year 1 starts July 2027
DOWNSIDE = dict(cups_factor=0.5, aircraft_per_cup=3)

b = math.log(PARTS_Q1 / PARTS_Q1000) / math.log(1000)


def unit_cost(q, year):
    return PARTS_Q1 * q ** (-b) + ASSEMBLY_QA[year] + CALIBRATION + PACKAGING + SHIPPING_DUTIES


def avg_price():
    list_price = (1 - SHOP_SHARE) * PRICE_SCHOOL + SHOP_SHARE * PRICE_SHOP
    return list_price * (1 - FLEET_PACK_SHARE * FLEET_PACK_DISCOUNT)


def plan(cups, aircraft_per_cup):
    rows, fleet = [], 0
    for y, n in enumerate(cups, 1):
        n = round(n)
        new_ac = n * aircraft_per_cup
        sub = (fleet + new_ac / 2) * SUB_PER_AIRCRAFT_YR      # new aircraft join evenly through the year
        hw = n * avg_price()
        uc = unit_cost(n, y)
        cogs = n * uc + WARRANTY_RESERVE * hw
        gp = hw - cogs + sub * (1 - SUB_COST_SHARE)
        fixed = sum(FIXED[y].values())
        fleet += new_ac
        rows.append(dict(year=y, cups=n, aircraft_end=fleet, unit_cost=round(uc), volume_multiple=round(uc / unit_cost(1000, 3), 2),
                         hardware=round(hw), subscription=round(sub), revenue=round(hw + sub), cogs=round(cogs + sub * SUB_COST_SHARE),
                         gross_profit=round(gp), gross_margin=round(gp / (hw + sub), 3), fixed_costs=fixed,
                         operating_result=round(gp - fixed)))
    return rows


base = plan(CUPS, AIRCRAFT_PER_CUP)
down = plan([c * DOWNSIDE["cups_factor"] for c in CUPS], DOWNSIDE["aircraft_per_cup"])
cum = 0
for r in base:
    cum += r["operating_result"]; r["cumulative_result"] = cum

to_summit = dict(prototype=PARTS_Q1, bench_test_supplies=600, provisional_patent=65, hosting=240)
first_batch = round(CUPS[0] * unit_cost(CUPS[0], 1))
out = dict(
    assumptions=dict(avg_cup_price=round(avg_price(), 2), aircraft_per_cup=AIRCRAFT_PER_CUP, learning_exponent=round(b, 4),
                     assembly_qa=ASSEMBLY_QA, calibration=CALIBRATION, packaging=PACKAGING, shipping_duties=SHIPPING_DUTIES,
                     warranty_reserve=WARRANTY_RESERVE, sub_cost_share=SUB_COST_SHARE,
                     fleet_pack=dict(discount=FLEET_PACK_DISCOUNT, share=FLEET_PACK_SHARE), fixed_costs=FIXED),
    years=base, downside=dict(case=DOWNSIDE, years=down),
    budget_to_summit=to_summit, budget_to_summit_total=round(sum(to_summit.values()), 2), first_batch_cash=first_batch)
json.dump(out, open(os.path.join(HERE, "business_plan.json"), "w"), indent=2)

if __name__ == "__main__":
    print(f"avg cup price ${avg_price():.0f}; year-1 unit cost is {base[0]['volume_multiple']}x the year-3 cost")
    for r in base:
        print(f"Y{r['year']}: {r['cups']:>5} cups {r['aircraft_end']:>5} aircraft  unit ${r['unit_cost']}  rev ${r['revenue']:,}"
              f"  GP ${r['gross_profit']:,} ({r['gross_margin']:.0%})  fixed ${r['fixed_costs']:,}  result ${r['operating_result']:,}"
              f"  cumulative ${r['cumulative_result']:,}")
    print("downside (half the cups, 3 aircraft per cup):")
    for r in down:
        print(f"Y{r['year']}: {r['cups']:>5} cups  rev ${r['revenue']:,}  GP ${r['gross_profit']:,}  result ${r['operating_result']:,}")
    print("budget to Summit", out["budget_to_summit_total"], "| first batch cash", first_batch)
