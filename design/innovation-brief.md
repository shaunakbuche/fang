# FANG Innovation Brief (2026–27 structure)

Ten sections in the order and word limits of the 2026–27 brief. Fill every [BRACKETED] part before submitting. Citations [n] are numbered in order of first use; the list is at the end and goes in the required reference attachment.
Total: 2271 of 3,000 words.


## 1. Elevator pitch (143 / 150 words)

Microbes grow in the water at the bottom of aircraft fuel tanks. Their slime clogs filters, corrodes tanks and can cost an engine its power. Pilots drain fuel into a clear cup before every flight, but microbes are too small to see. A test kit costs about $137, so most aircraft are tested once a year.

FANG is that same cup with a sensor in its floor. Drain fuel, wait 60 seconds and read one light. UV light makes microbes glow, two colours subtract the fuel's own glow, and two steel pins find water. Nothing is used up, so a test costs about $0.34.

Our first customers are jet-fuel operators in hot, humid places, starting with a field trial at Gwinnett County Airport in May 2027. We sell the cup for $499 plus $15 per aircraft per month for fleet alerts and logs.

## 2. Team (127 / 150 words)

We are Shaunak Buche and Vishesh Sood. [HOW YOU MET, ONE SENTENCE.] We started with one question: pilots check fuel for water before every flight, so why check for microbes only once a year? The answer was cost and time, and FANG fixes both.

Shaunak (co-founder, CEO) leads product and engineering: the cup, circuit board, firmware and fluorescence science. He is a medtech founder, a researcher at Harvard and a researcher with the United Nations.

Vishesh (co-founder, COO) leads customers, field trials, pricing, operations and the network's machine learning. He is a machine-learning and engineering researcher at Georgia Tech.

We build at Georgia Tech's Hive Makerspace and test through the Daniel Guggenheim School of Aerospace Engineering. Our coach is [COACH NAME] and our advisor is [ADVISOR NAME].

## 3. Opportunity (252 / 300 words)

Every fuel tank breathes. Damp air condenses into water, and water sinks below the fuel. Bacteria and fungi grow in that water and feed on the fuel. Their biomass blocks filters and pumps, corrodes tank structure and causes false fuel readings [1]. Growth is fastest in hot, humid regions [1] and in aircraft that sit between flights [2].

Today's checks miss it. The pre-flight cup shows water and dirt, not microbes. An immunoassay kit costs $135.95 per test [3], and lab culture takes 4 to 10 days [4]. Guidance calls for testing at least every 12 months [5], which leaves 364 days unchecked.

Finding it late is expensive. A full clean of a heavily contaminated three-tank aircraft can exceed $100,000, plus three or four days on the ground, with total costs approaching $2 million [6]. A grounded aircraft costs $10,000 to $150,000 per hour [7]. By our estimate, an airline with 100 aircraft spends about $41,000 a year testing each tank once; daily kit testing would cost about $15 million, which is why nobody does it.

Late fixes can go wrong too. On 26 February 2020, an Airbus A321 suffered malfunctions of both engines after takeoff from London Gatwick, and the crew declared a MAYDAY. Days earlier its tanks had been treated with biocide at about 38 times the intended dose [8].

The problem is growing. In May 2026, JIG, IATA, Airlines for America and the IATA Fuel Quality Pool issued a joint notice on rising microbial contamination in aviation fuel [9].

## 4. Key metrics (616 / 750 words)

**Design.** FANG is a 271 mL sampling cup, 100 × 80 × 112 mm, made only of fuel-safe materials: polycarbonate, acetal, fluoroelastomer seals, 316L steel and fused silica. A cone-shaped floor slides settled water onto a small window.

**How one test works.** Once the water has settled into the cone:
1. Two steel pins measure impedance at 1 kHz. Water reads about 27 kΩ and jet fuel about 2.2 GΩ, 4.9 decades apart (simulated). No free water means nothing can grow: green.
2. If water is present, a 280 nm LED flashes 1,000 times a second. Tryptophan, found in every bacterium and fungus, absorbs it and glows near 350 nm.
3. Two photodiodes read the glow at 350 and 380 nm. Jet fuel's naphthalenes also glow under 280 nm light [10], but they keep about 10% of their glow at 380 nm, while microbes keep about 40%. FANG solves two equations to remove the fuel's share.
4. Firmware compares the result with calibrated levels and lights green, yellow, red or purple ("test again").

**What is new.** Each part exists; the combination does not. Our search of 19 patents and products found nothing that combines a sampling cup, microbial fluorescence of the settled water, a second colour to cancel fuel glow, and a water check in one reading [11]. Two-colour subtraction solves the problem that has kept simple UV sensing out of jet fuel.

**Performance (simulated, from models built on published data [12]).**
- Detection limit in clean water: about 3,800 cells/mL, the same order as the 1,400 CFU/mL measured for a published low-cost sensor [13].
- In fuel-contacted water, the second colour improves detection 19 times over one colour.
- In 20,000 simulated contaminations, daily FANG tests caught 86% before they turned heavy, against 64% for monthly kits and 6% for annual kits. This assumes tank biomass glows 10 to 100 times more per colony than a free bacterium; without that, FANG catches none in time. Measuring this biomass factor is our first bench test.
- Energy: 22.4 J per test, about 250 tests per charge.

**False results.** A cup that cries wolf gets ignored, so each error source has a guard. FANG reads only when the cup is upright and still. Synchronous detection ignores sunlight and hangar lights. A reference sensor and an LED-current check catch a dirty window or weak LED. A temperature sensor corrects the glow. Anything uncertain gives purple, not a guess. A red result never grounds an aircraft by itself; it sends a sample to the lab.

**Impact.** For a 20-aircraft operator testing three tanks on 200 flight days, kits would cost about $1.64 million a year. FANG costs about $4,099 in year one, or $0.34 per test. Problems are found while a tank flush is still cheap, biocide is used only when a test calls for it, and medicine flights leave on time. In simulation, the FANG Network names a contaminated fuel source with 99% confidence in a median of 5 days.

**Safety and approval.** FANG stays on the ground, like the cup it replaces, so it needs no airworthiness approval. Before sale it needs an intrinsic-safety assessment for fuelling areas [14], a UV photobiological safety assessment (IEC 62471) and side-by-side agreement with ASTM D7978 culture [15] and ASTM D8070 kits, targeting at least 80%.

**Protection.** FANG is not open source. We plan to file a provisional patent on the two-colour cup method before the Summit, within the one-year U.S. grace period after our public disclosure. Calibration data from bench and field tests will be kept as a trade secret. Our lasting advantages are the paired FANG-and-lab dataset, which grows with every test, and the FANG Network, which improves with every cup.

## 5. Validation / progress (305 / 450 words)

**Built and checked.**
- Circuit board: a 70 mm two-layer design with 116 parts. All 331 of 331 pins match the design source, and the routed board has zero design-rule violations.
- Cup: a 17-part CAD model in fuel-compatible materials.
- Circuits: ngspice runs of the 100 MΩ sensor amplifier (1.68 kHz bandwidth, no peaking) and the LED driver, which settles at 100.2 mA within 12 µs.
- Optics: a 200,000-draw Monte Carlo model of the full photon budget.
- Firmware: the measurement and decision code passes 60 of 60 automated tests, including removing fuel glow 100 times stronger than the microbial signal, and it builds for the board's ESP32-S3 chip.
- Paper: an IEEE-format research paper on the methods and results (attached) [12].

All performance numbers so far are simulated; none are measured yet.

**Validation so far.** Our clean-water detection limit (3,800 cells/mL) is the same order as a published sensor's measured 1,400 CFU/mL [13], which supports the optical model. [ADD THE WATER-PIN RESULT FROM THE TEST SHEET: DRY ___ Ω, WITH 1.5 mL WATER ___ Ω, DATE.] [ADD ONE OPERATOR QUOTE WITH NAME AND TITLE.]

**Next, with dates.**
1. January to April 2027: build rev A at Georgia Tech's Hive Makerspace [16] and bench-test through the Daniel Guggenheim School of Aerospace Engineering [17]. First, the biomass factor: how brightly real fuel fungi glow per colony. Then fuel-glow interference and a side-by-side comparison with FUELSTAT kits, targeting 80% agreement.
2. May 2027: field trial at Gwinnett County Airport–Briscoe Field, with FANG running next to routine fuel checks and kits [18].
3. Late 2027: publish the field results, including where FANG is wrong, and design rev B.

**If the key test fails.** If tank biomass glows like single bacteria, we lengthen the reads and add fluorescence-lifetime timing. Tryptophan fades in about 3 ns and naphthalene in tens of nanoseconds, so timing separates them without relying on colour.

## 6. Market (221 / 300 words)

**Customers.** FANG is tuned for jet fuel, which turboprops, business jets, helicopters and diesel trainers burn.
- First: humanitarian and bush operators. Mission Aviation Fellowship flies 117 to 138 aircraft [19], and UNHAS served about 362 destinations in 2025 [20]. They fuel in hot, humid places, often from drums, far from labs. A grounded aircraft means a clinic misses its medicine.
- Second: charter operators and flight schools in Georgia, Florida and Texas. There are 1,105 U.S. flight-school businesses [21], and low-use aircraft are especially vulnerable [2].
- Later: fuel providers, repair stations and airlines. One cup can test every aircraft that visits a ramp.

**What matters to them.** Time on the ground, cost per test, and no new step for pilots.

**Buyer and user.** Pilots and mechanics use FANG. The director of maintenance or chief pilot buys it. For humanitarian fleets, donors often pay.

**Size.** About 41,400 business jets and turboprops [22] and 30,300 active commercial aircraft [23] burn jet fuel. At $15 per aircraft a month, full coverage is about $12.9 million a year in subscriptions, before cups. Our three-year plan reaches 6,450 aircraft.

**Ecosystem.** Kit makers and labs, fuel suppliers, IATA and JIG guidance, standards bodies such as ASTM and the Energy Institute, and regulators. FANG adds a daily screen and sends red results to existing lab tests.

## 7. Competition (194 / 300 words)

**What competes.**
- Lab culture: 4 to 10 days, with a sample shipped [4].
- Gel culture (MicrobMonitor2): read after about 4 days [24].
- Immunoassay kits (FUELSTAT): 10 to 15 minutes [25], about $137 per test [3].
- ATP tests: under 10 minutes, but they need a reagent pen and a separate reader [11].
- In-tank sensors: a patented light-scattering detector mounted inside the tank [26], which must be installed on each aircraft.

None of these checks for free water, and none is cheap enough to run before every flight.

**Advantages.** A 60-second answer, no consumables, water and microbes in one reading, no new step for the pilot, no aircraft modification, and fleet-wide alerts.

**Disadvantages.** FANG is a screen, not a lab count. Its microbial performance is not yet measured. It is calibrated for jet fuel, not avgas, and it needs charging.

**Positioning.** The daily check between lab tests. Kits and labs stay the confirmation; FANG tells operators when to use them.

**Defensibility.** Kit makers earn money on every kit, so a reusable cup undercuts their own sales. Our head start is the jet-fuel calibration data, the network effect and a provisional patent.

## 8. Go-to-market (92 / 150 words)

**Pilot customers.** Our field trial starts at Gwinnett County Airport–Briscoe Field in May 2027, where two fuel companies serve the ramp [18]. Next come flight schools and charter fleets in Georgia, Florida and Texas, then humanitarian operators.

**How we sell.** Demonstrate at the fuel drain: sixty seconds beats a brochure. Run three-month trials beside the operator's usual kits, so they see the agreement for themselves. Present at fly-ins and mission-aviation networks, where operators recommend each other.

**Channels.** Direct sales first. Later, fuel providers and repair stations resell cups and share subscription revenue.

## 9. Business model (206 / 300 words)

**Revenue.** Three streams: the cup ($499 for schools and operators, $899 for repair stations); a $15 per aircraft monthly subscription for logs, alerts and the FANG Network; and fleet packs of five or more cups at 10% off.

**Cost per cup.** At 1,000 cups a year: $107 of parts, $24 of assembly and quality checks, $8 of calibration, $4 of packaging and $15 of shipping and duties, so $158 [27]. Gross margin is 68% on a $499 cup and 82% on an $899 cup. The first 40 cups cost about $317 each, because they are hand-built in small batches.

**Customer economics.** For a 20-aircraft school, one cup plus subscriptions costs $4,099 in year one, or $0.34 per test, against about $1.64 million for daily kit testing.

**Three-year projection** (year 1 starts July 2027): 40, 250 and 1,000 cups sold; 200, 1,450 and 6,450 aircraft on the network; revenue of $40,000, $285,000 and $1.26 million; and a result after all costs of $18,000, $142,000 and $911,000. With half the cups and three aircraft per cup, every year is still positive.

**Key costs.** Parts and assembly, a 5% warranty reserve, $30,000 of mould tooling and $25,000 of spark-safety testing in year 2, and cloud hosting for the network.

## 10. Fundraising (115 / 150 words)

We raise in steps, each earned by the one before.
1. About $1,430 to reach the Summit: $525 prototype, $600 bench-test supplies, $65 provisional patent filing and $240 hosting. Sources: the 1517 Fund's Medici Project, which gives student builders stipends of at least $1,000 [28], and Emergent Ventures, which funds ambitious projects from age 13 [29].
2. About $12,700 for the first 40 cups, paid by trial operators' preorders at about $545 per cup.
3. About $69,000 in year 2 for tooling and safety testing, from year-1 results, Lemelson-MIT InvenTeam grants [30], aviation-safety grants and humanitarian partners.
4. Angel or impact investment last, once field data proves FANG works, so ownership stays with the team.

## References

1. Airbus, "Fuel microbiological contamination treatment," *Safety First*. https://safetyfirst.airbus.com/app/themes/mh_newsdesk/iframe.php?p=73571
2. Aviation Week, "Microbial mitigation matters more as fleets remain idle." https://aviationweek.com/mro/microbial-mitigation-matters-more-fleets-remain-idle
3. Aircraft Spruce, "FUELSTAT One test kit," product 05-29013, $135.95. https://www.aircraftspruce.com/catalog/pnpages/05-29013.php
4. Aviation Week, "Fuel tanks of parked aircraft face additional inspections." https://aviationweek.com/asia-air-transport-mro/japanese/fuel-tanks-parked-aircraft-face-additional-inspections
5. Conidia Bioscience, "Aviation fuel testing." https://conidia.com/aviation-fuel-testing/
6. Ground Support Worldwide, "How fuel contamination threatens grounded aircraft," 2020. https://www.aviationpros.com/gse/fueling-equipment-accessories/quality-control/article/21149610/how-fuel-contamination-threatens-grounded-aircraft
7. "Aircraft on ground," *Wikipedia*. https://en.wikipedia.org/wiki/Aircraft_on_ground
8. Air Accidents Investigation Branch, "AAIB formal report: G-POWN engine malfunction after takeoff from London Gatwick Airport," 2021. https://www.gov.uk/government/news/aaib-formal-report-g-pown-engine-malfunction-after-takeoff-from-london-gatwick-airport
9. JIG, IATA, A4A and IFQP, "Joint notice to industry: microbial growth in aviation fuel," May 2026. https://www.iata.org/contentassets/b7d9bbf3fe334d52aa02d67cc2e51337/joint-notice-to-industry_mbg-in-aviation-fuel_may-2026.pdf
10. U.S. Patent 10,895,533. https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10895533
11. S. Buche and V. Sood, "FANG originality search," Dec. 2026. https://github.com/shaunakbuche/fang/blob/main/design/originality-search.md
12. S. Buche and V. Sood, "FANG: A sixty-second microbial and free-water screen integrated into the aviation fuel-sampling cup," Dec. 2026. https://shaunakbuche.github.io/fang/fang-research-paper.pdf
13. J. Simões and T. Dong, "Continuous and real-time detection of drinking-water pathogens with a low-cost fluorescent optofluidic sensor," *Sensors*, vol. 18, no. 7, Art. no. 2210, 2018, doi: 10.3390/s18072210.
14. Energy Institute, "Aviation fuelling hazardous area classification," 2017. https://www.energyinst.org/industry/publications/sectors/aviation/ei-research-report-aviation-fuelling-hazardous-area-classification
15. ASTM D7978, thixotropic gel culture method for viable aerobic microbial content of fuels. https://store.astm.org/d7978-25a.html
16. The Hive Makerspace, Georgia Tech. https://hive.ece.gatech.edu/about
17. Daniel Guggenheim School of Aerospace Engineering, Georgia Tech. https://ae.gatech.edu
18. Gwinnett County, "Airport – Briscoe Field." https://www.gwinnettcounty.com/departments/transportation/aviation
19. MAF UK (138 aircraft) https://myjobscotland.gov.uk/organisations/maf-uk ; Australian Aviation, 2025 (117) https://australianaviation.com.au/?p=1407687
20. World Food Programme, "Aviation." https://wfp.org/logistics/aviation
21. IBISWorld, flying schools in the US, 2025. https://www.ibisworld.com/industry-statistics/number-of-businesses/flying-schools-united-states/
22. AIN, "Business aviation regional snapshot: Asia," Feb. 2025. https://ainonline.com/aviation-news/business-aviation/2025-02-18/business-aviation-regional-snapshot-asia
23. IATA, "The global commercial aircraft fleet," Aug. 2025. https://www.iata.org/en/iata-repository/publications/economic-reports/the-global-commercial-aircraft-fleet
24. ECHA Microbiology, "MicrobMonitor2 quick guide: aircraft fuel tank samples," 2021. https://s3.eu-west-1.amazonaws.com/media.echamicrobiology.co.uk/2021/02/EP259-MM2-Quick-Guide-Aircraft-Fuel-Tank-Samples_130121.pdf
25. Textron Aviation, "FUELSTAT Plus." https://txtav.com/en/parts/featured/fuelstat-plus
26. Hamilton Sundstrand Corp., U.S. Patent 12,578,283 B2, Mar. 17, 2026.
27. S. Buche and V. Sood, "FANG cost model," Dec. 2026. https://github.com/shaunakbuche/fang/blob/main/design/cost-model.md
28. 1517 Fund, "1517 Medici Project." https://www.1517fund.com/medici
29. Mercatus Center, "Emergent Ventures." https://www.mercatus.org/emergentventures
30. MIT News, "Lemelson-MIT awards 2024-25 InvenTeam grants to eight high school teams," Nov. 2024. https://news.mit.edu/2024/lemelson-mit-awards-inventeam-grants-1104
