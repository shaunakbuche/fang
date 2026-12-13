"""FANG three-year plan. A projection, not a forecast: every input is an assumption stated below.

Unit costs come from hardware/outputs/cost_summary.json (qty 1 and qty 1,000 quotes).
Between those two quotes the parts cost is interpolated on a power-law learning curve.
Run: python3 design/business_plan.py  ->  prints the table and writes design/business_plan.json
"""
import json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
PARTS_Q1, PARTS_Q1000 = 525.18, 107.40          # $ per cup, from the BOM
ASSEMBLY_SHIP = 20.00 + 6.00                     # $ per cup at volume (cost model)
PRICE_SCHOOL, PRICE_SHOP, SHOP_SHARE = 499, 899, 0.15
SUB_PER_AIRCRAFT_YR = 15 * 12
SUB_COST_SHARE = 0.10                            # hosting + support, share of subscription revenue
AIRCRAFT_PER_CUP = 5                             # most buyers are small schools and bush bases

# cups sold per year (Y1 = Jul 2027 - Jun 2028): pilot customers, then GA/FL/TX schools, then wider
CUPS = [40, 250, 1000]

b = math.log(PARTS_Q1 / PARTS_Q1000) / math.log(1000)

def unit_cost(q):
    return PARTS_Q1 * q ** (-b) + ASSEMBLY_SHIP

blended = (1 - SHOP_SHARE) * PRICE_SCHOOL + SHOP_SHARE * PRICE_SHOP
rows, fleet = [], 0
for y, n in enumerate(CUPS, 1):
    new_ac = n * AIRCRAFT_PER_CUP
    sub = (fleet + new_ac / 2) * SUB_PER_AIRCRAFT_YR       # new aircraft join evenly through the year
    hw = n * blended
    cogs = n * unit_cost(n)
    gp = hw - cogs + sub * (1 - SUB_COST_SHARE)
    fleet += new_ac
    rows.append(dict(year=y, cups=n, aircraft_end=fleet, unit_cost=round(unit_cost(n), 2),
                     hardware=round(hw), subscription=round(sub), revenue=round(hw + sub),
                     gross_profit=round(gp), gross_margin=round(gp / (hw + sub), 3)))

to_summit = dict(prototype=PARTS_Q1, validation=600, provisional_patent=65, hosting=240)
out = dict(assumptions=dict(blended_price=blended, aircraft_per_cup=AIRCRAFT_PER_CUP,
                            learning_exponent=round(b, 4), sub_cost_share=SUB_COST_SHARE),
           years=rows, budget_to_summit=to_summit, budget_to_summit_total=round(sum(to_summit.values()), 2),
           first_batch_cash=round(CUPS[0] * unit_cost(CUPS[0])))
json.dump(out, open(os.path.join(HERE, "business_plan.json"), "w"), indent=2)
for r in rows:
    print(f"Y{r['year']}: {r['cups']:>5} cups  {r['aircraft_end']:>5} aircraft  unit ${r['unit_cost']:.0f}  "
          f"rev ${r['revenue']:,}  (hw ${r['hardware']:,} + sub ${r['subscription']:,})  GP ${r['gross_profit']:,} ({r['gross_margin']:.0%})")
print("budget to Summit", out["budget_to_summit_total"], "| first batch cash", out["first_batch_cash"], "| blended", blended)
