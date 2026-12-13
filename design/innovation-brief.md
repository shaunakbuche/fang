# FANG Innovation Brief (draft)

Conrad Challenge 2026–27, Aerospace & Aviation. Due January 7, 2027. Limit: 3,000 words for all ten answers.

Notes before you paste this into the portal:
- Fill in the two bracketed parts in question 2.
- Add the AI-use citation Conrad requires.
- Disclose prior Conrad participation in the form that asks for it.
- Each answer is written in short sentences on purpose. Judges read hundreds of these.
- `design/judge-feedback-applied.md` maps every judge comment to where this draft answers it.

---

## 1. Elevator pitch

Microbes grow in the water at the bottom of aircraft fuel tanks. Their slime clogs filters, eats tanks and can cost an engine its power. Pilots can't see them. A test kit costs $137 and a lab takes days, so most planes are tested once a year.

FANG is the clear fuel-tester cup pilots already use, with a sensor in the floor. Drain fuel, wait 60 seconds and read one light: green, yellow or red. UV light makes microbes glow, two colours separate their glow from the fuel's, and two steel pins find water.

A test costs about 34 cents. Our first customers are jet-fuel fleets in hot, wet places, starting with bush planes that fly medicine. We sell the cup for $499 and charge $15 a month per aircraft for the FANG Network, which maps fuel health across a fleet.

## 2. Team

We are Shaunak Buche and Vishesh Sood. Between us we cover every job the company needs.

**Shaunak Buche, co-founder and CEO (product and engineering).** Shaunak sets FANG's direction and leads the product: the cup, the circuit board, the firmware and the science behind the glow test. He runs bench testing, safety certification and our patent filing. He is a medtech founder, a researcher at Harvard and a researcher with the United Nations.

**Vishesh Sood, co-founder and COO (business and operations).** Vishesh runs the business side: customers and field trials, sales and partnerships, pricing, the budget and fundraising. He also runs operations: suppliers, assembly, shipping and support, and leads the machine learning behind the FANG Network. He is a machine-learning and engineering researcher at Georgia Tech.

We started with one question. Pilots check their fuel for water before every flight, so why check for microbes only once a year? The answer was cost and time. We set out to fix both.

We build FANG at Georgia Tech's Hive Makerspace and test it through Georgia Tech's Daniel Guggenheim School of Aerospace Engineering. Our field trial starts at Gwinnett County Airport (Briscoe Field) in May 2027. Our values are simple: show the math, name our weak spots and build for the person holding the cup.

## 3. Opportunity

Every fuel tank breathes. Damp air turns into water, and water sinks. Bacteria and fungi live in that water and feed on the fuel. Their slime blocks fuel filters and pumps, eats tank walls and can wreck fuel gauges (Airbus Safety First). Hot, humid places are the worst.

Today's checks miss it. The cup a pilot uses shows water and dirt, not microbes. A FUELSTAT kit costs $135.95 per test. A lab takes 4 to 10 days. So the usual interval is once a year, which leaves 364 days where nobody knows.

Finding it late is expensive. Cleaning one badly contaminated aircraft costs more than $100,000 and keeps it on the ground for 3 to 4 days; the worst cases reach about $2 million. An airliner that can't fly costs $10,000 to $150,000 an hour (Boeing).

Late fixes can also go wrong. On 26 February 2020, an Airbus A321 declared a MAYDAY at 500 feet after takeoff from London Gatwick. Days earlier its tanks had been treated for microbes with a biocide dose about 38 times too strong. The biocide fouled both engines' fuel controls. The crew landed safely 11 minutes later (UK AAIB).

The problem is growing. In May 2026, JIG, IATA, Airlines for America and the IATA Fuel Quality Pool issued a joint warning about rising microbial contamination in airport fuel.

## 4. Innovation

**How it works.** The pilot drains fuel into FANG exactly as they drain into a cup today. Water sinks, and a cone-shaped floor slides it, with any microbes, onto a small quartz window. About two drops are enough. After 30 seconds:

1. Two steel pins check for water. Water conducts about 80,000 times better than jet fuel, so the two can't be confused.
2. A 280 nm UV light shines through the window, flashing 1,000 times a second. Every bacterium and fungus contains tryptophan, which glows under this light.
3. Two sensors read the glow in two colours. Jet fuel glows too, but in a different colour ratio, so FANG subtracts it.
4. One light gives the answer. Green: no water, nothing can grow. Yellow: water, drain again. Red: growth, send a sample to the lab before flying.

**What is new.** Each part exists. The combination does not: a microbe and water test built into the cup pilots already use, cheap enough for every flight. The two-colour subtraction solves the problem that has kept UV sensing out of jet fuel: the fuel's own glow. In simulation it improves detection 19 times over one colour.

**False alarms.** A cup that cries wolf gets ignored, so each cause of a false result has a guard:
- Fuel glow: the second colour removes it, and every dry drain teaches the cup that fuel's glow.
- Sloshing and bubbles: FANG reads only when the cup is upright and still. Moving it restarts the test.
- Sunlight and hangar lights: the sensors only count light that flashes in step with the UV.
- A dirty window or weak UV light: a reference sensor and a current check catch both.
- Temperature: a sensor corrects the glow.
- Uncertain readings give a purple light, "test again," with the reason in the app.

A red never grounds a plane by itself. It sends a sample to the lab.

**Impact.** For a 20-aircraft school, daily testing with FANG costs $4,099 a year, or $0.34 a test. The same coverage with kits would cost $1.6 million. In a simulation of 20,000 contaminations, FANG caught 86% before they turned heavy if fungus and slime glow like the protein they carry; monthly kits caught 64% and yearly kits 6%. For humanitarian fleets, that means medicine flights that leave on time. For everyone, it means fewer throwaway kits and biocide only where a test says it is needed.

**Protection.** FANG is not open source; all rights are reserved. We plan to file a provisional patent on the two-colour cup before the Summit. Because our website already shows the design, we will file within the one-year US grace period. Our stronger moats are the paired FANG-and-lab calibration data, which only grows with use, and the FANG Network, which gets more useful with every cup.

## 5. Validation and progress

We built everything a factory would need to make rev A, and we checked it by computer before buying parts.

- **Circuit board.** A complete KiCad design: 116 schematic parts and 331 of 331 pins matched to the design file. The 70 mm board has 101 placed parts and zero design-rule errors. Gerbers, parts list and placement files are ready.
- **Cup.** A 17-part CAD model, 100 × 80 × 112 mm, holding 271 mL, in fuel-safe materials.
- **Circuits.** SPICE runs of the sensor amplifier and the UV LED driver, which settles to 100.2 mA in 12 microseconds.
- **Physics.** Monte Carlo models of the optics. FANG detects about 2,100 bacteria per mL of clean water with the 6-second reads our firmware uses, the same range as a published low-cost sensor (1,400).
- **Firmware.** The decision logic passes 21 of 21 automated tests.
- **Battery.** About 250 tests per USB-C charge: 4 busy days at a 20-plane school, or 36 days at 6 tests a day. It sleeps for 260 days.

All scripts and files are public on GitHub.

**Path to market.** FANG stays on the ground, like the cup it replaces, so it needs no airworthiness approval. Before sale we will:
1. Bench-test against ASTM D7978 culture and ASTM D8070 antibody kits, with a target of 80% agreement or better.
2. Pass a spark-safety assessment (IECEx, or UL 913 in the US), because fuelling areas count as hazardous zones.
3. Pass a UV eye-safety assessment (IEC 62471).
4. Share data with fuel-quality groups so operators can write FANG into their procedures.

**Biggest unknown.** How brightly a real tank colony glows. If it glows like single bacteria, FANG sees growth too late. That is our first bench test, with lab-grown fuel microbes next to FUELSTAT kits. If it fails, we lengthen the reads and time the glow.

## 6. Market

FANG is tuned for jet fuel, which turboprops, jets, helicopters and diesel trainers burn.

**First: humanitarian and bush operators.** Mission Aviation Fellowship flies 117 to 138 aircraft. UNHAS reached about 362 destinations in 2025. They fly into hot, wet places, often from drums, far from any lab. When one aircraft is grounded, a clinic misses its medicine. Small fleets decide fast.

**Second: charter operators and flight schools flying jet-fuel aircraft** in hot states like Georgia, Florida and Texas. Planes that sit between flights grow microbes too (Lufthansa Technik). There are 1,105 flight-school businesses in the US, a later market as diesel trainers spread.

**Later: fuel providers, MROs and airlines.** One cup can test every aircraft that visits a ramp.

**Who is who.** The pilot or mechanic uses it. The director of maintenance or chief pilot buys it. The operator pays, and for humanitarian fleets, donors often pay. Our champions are people who have paid for a tank cleaning or waited a week for lab results.

**Ecosystem.** Kit makers and labs, fuel suppliers, IATA and JIG guidance, standards bodies (ASTM, the Energy Institute) and aviation regulators. FANG works with all of them: it adds a daily screen and sends red results to the existing lab tests.

## 7. Competition

| | Lab culture | MicrobMonitor2 | FUELSTAT kit | FANG |
|---|---|---|---|---|
| Answer in | 4–10 days | up to 4 days | 10–15 minutes | 60 seconds |
| Each test uses | a sample and shipping | a gel bottle | a kit, about $137 | nothing |
| Finds water | no | no | no | yes |
| Every flight day | no | no | too costly | yes, $0.34 |

**Advantages.** Fastest answer, no consumables, finds water and microbes, fits the existing pre-flight step, and builds a fleet-wide map.

**Disadvantages.** It is a screen, not a lab count. It must still prove itself in bench tests. It is calibrated for jet fuel, not avgas. It needs charging.

**Positioning.** The daily check between lab tests. Kits and labs stay the confirmation; FANG tells you when to use them.

**Who could challenge us.** Kit makers could build an electronic test, but every reusable cup cuts into their own kit sales, which slows them. Our head start is the jet-fuel calibration data, the network and a provisional patent.

## 8. Go-to-market

We sell where trust is earned in person.

1. **Demo at the fuel drain.** Sixty seconds beats a brochure. We start with operators near us in Georgia, then Florida and Texas.
2. **Three-month trials.** FANG runs next to the operator's usual kits. They see the agreement for themselves, and we gain paired data.
3. **Go where pilots gather.** Fly-ins, flight-school groups and mission-aviation networks, where one operator recommends the next.
4. **Let the data sell.** FANG Network maps show a fleet manager what nearby fuel looks like.

Sales are direct at first. Later, fuel providers and maintenance shops resell cups and share the subscription.

## 9. Business model

**Three revenue streams.** The cup ($499 for schools and operators, $899 for repair shops), a $15 per aircraft monthly subscription for logs, alerts and the FANG Network, and fleet packs of five or more cups at 10% off.

**Cost to deliver one cup.** At 1,000 cups a year: $107 of parts, $24 assembly and QA, $8 calibration, $4 packaging and $15 shipping with duties, so $158. Our first 40 cost $317 each, twice the volume cost, because they are hand-built in small batches. Gross margin at volume is 68% on a $499 cup and 82% on an $899 cup.

**Three-year plan** (projection; Year 1 starts July 2027; script in the repo):

| | Year 1 | Year 2 | Year 3 |
|---|---:|---:|---:|
| Cups sold | 40 | 250 | 1,000 |
| Aircraft on the network | 200 | 1,450 | 6,450 |
| Revenue | $40k | $285k | $1.26M |
| Gross margin | 61% | 74% | 80% |
| Fixed costs | $6k | $69k | $88k |
| Result after all costs | $18k | $142k | $911k |
| If we sell half as many | $2k | $7k | $274k |

Costs include a 5% warranty reserve, $30,000 of mould tooling and $25,000 of spark-safety testing in Year 2. Even if our first cups cost four times the volume price, Year 1 loses only about $3,500 on hardware.

## 10. Fundraising

We raise money in steps, each one earned by the step before.

1. **$1,430 to the Summit:** $525 prototype, $600 bench-test supplies, $65 provisional patent filing (micro entity) and $240 hosting. Funded by us, our school and pitch-competition prizes.
2. **About $12,700 for the first 40 cups.** Pilot customers pay up front, about $545 a cup against a $317 build cost, so preorders fund the batch.
3. **$69,000 for Year 2 tooling and safety testing.** From Year 1's result, student-innovation and aviation-safety grants, humanitarian partners and a preorder campaign.
4. **Angel or impact investment last,** once field data shows FANG works. That keeps ownership with the team and puts the evidence first.

---

Sources are listed on the website (https://shaunakbuche.github.io/fang/#files) and in `design/validation-report.md`.
