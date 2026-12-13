# Judge feedback, applied to FANG

Source: the Conrad judges' written feedback on our 2025–26 entry (Innovation Stage), plus what that entry did well. Each row says what the judges said, what FANG does about it, and where to find it.

## What the judges praised, and how FANG keeps it

| Judges liked | FANG | Where |
|---|---|---|
| A blind spot nobody else had solved | The 364 days between yearly fuel tests | Site: The problem; Brief Q3 |
| The integration is the innovation, not one new sensor | Two-colour UV + water pins + the cup pilots already use + the network | Site: How FANG fixes it; Brief Q4 |
| Low cost, no consumables, easy upkeep, works without good infrastructure | $0.34 a test, no kits, self-check every test, answer needs no signal | Site: Built for a busy ramp |
| Partnerships | Build at Georgia Tech's Hive, bench tests through Georgia Tech Aerospace Engineering, field trial at Gwinnett County Airport from May 2027 | Site: Team, Roadmap; Brief Q2, Q5 |
| A mature regulatory roadmap | Path to selling: ground equipment, ASTM D7978/D8070 bench tests, spark safety (IECEx / UL 913), UV safety (IEC 62471) | Site: Built for a busy ramp; Brief Q5 |
| Built on existing technology, no breakthrough needed | Every part is sold today | Site: Built for a busy ramp |
| Showed how it works from start to finish | Scroll story: drain, settle, read, answer; clickable 3D cup | Site: story, explorer |
| Urgent, faster-deciding customers first | Humanitarian and bush operators first | Site: Market; Brief Q6 |
| Pilot-led adoption, direct sales plus partnerships | Demo at the drain, 3-month side-by-side trials, fly-ins and mission networks | Site: How we reach them; Brief Q8 |
| Clear grasp of buyers vs users | Uses / buys / pays / wants it most | Site: Market; Brief Q6 |
| Three revenue streams that mirror proven models | Cup, subscription, fleet packs | Site: Business; Brief Q9 |
| Readable by non-experts | Short sentences everywhere, jargon cut | Whole site |
| Clean website, a video with personality | Comic sky theme, Kilo the plane | Site; video still to record |

## What the judges asked for, and what we changed

| Judges said | What we did | Where |
|---|---|---|
| Explain how false alarms are handled; it's "the holy grail" | A guard for each cause of a false result, a purple "test again" state, and red always goes to a lab | Site: How FANG avoids false alarms; Hard questions; Brief Q4 |
| Battery life in a busy environment | About 250 tests per USB-C charge: 4 busy days at a 20-plane school, 36 days at 6 tests a day, 260 days asleep | Site: Built for a busy ramp; Brief Q5 |
| Show the money saved by preventing one bad event (ROI) | Interactive fleet calculator; one avoided $100k cleaning pays for 24 years of FANG | Site: The numbers |
| Get ahead of "why this won't work" and name who will challenge you | Hard questions section: false alarms, kit makers, avgas, spark safety, price, biocide, regulators, our biggest unknown | Site: Hard questions; Brief Q7 |
| Open with a specific scenario where a missed check led to an emergency | "It already happened": the 2020 Gatwick A321 MAYDAY, and a piston engine that lost power to microbial growth | Site: top of the page; Brief Q3 |
| Early manufacturing costs 2–4× the volume price | Year-1 cups cost $317, 2× the $158 volume cost, and we stress-tested 4× | design/business_plan.py; Site: Business |
| QA and calibration costs are easy to miss | Separate assembly/QA and calibration lines per cup | design/business_plan.py |
| International shipping is closer to $4–8 a unit | $15 a cup blended, duties included | design/business_plan.py |
| Tooling and fixtures are often missing | $30k mould tooling and $25k safety testing in Year 2 | design/business_plan.py; Site: Business |
| Long-term projections need refinement | Fixed costs, result after all costs, and a downside case (half the cups) | Site: Business; Brief Q9 |
| Present technical and financial data more visually | Chart of revenue split into costs and result; styled tables; comic figures | Site: Business, Proof |
| Other funding avenues beyond a loan | Stepped plan: own funds and prizes, preorders, grants and partners, investors last | Site: Funding; Brief Q10 |

## Also fixed while applying this

- The website and brief now say FANG is tuned for jet fuel and start with jet-fuel fleets. Microbes behave differently in avgas, and the optics would need their own calibration.
- The detection-limit simulation now uses the 6-second reads the firmware actually uses: about 2,100 bacteria per mL (was 1,100 with 20-second reads). Battery figures updated to match.
- Spark safety near fuel added as a risk and a certification step.
