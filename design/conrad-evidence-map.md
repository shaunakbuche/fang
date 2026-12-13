# Conrad Challenge evidence map

Where the evidence for each judging criterion lives. Team: Shaunak Buche and Vishesh Sood. Innovation Stage due **Jan 7, 2027**: brief (≤ 3,000 words), 3–5 minute video, public website (must describe the team, the innovation and its intended impact; mission, vision and values; a model of the innovation; the team brand).

| Criterion (weight) | What judges look for | FANG evidence | Where |
|---|---|---|---|
| **Innovation (30%)** | New, not a copy of last year's entries; technically credible | Microbial check built into the cup pilots already use; two-colour fluorescence that subtracts jet-fuel glow; free-water impedance; FANG Network source tracing | Site §Read, §Validation; `design/design-decisions.md` D2–D7; `simulation/` |
| **Practicality (20%)** | Can it be built? Does it work? | Complete KiCad design (DRC 0, 331/331 pins), CAD with fuel-safe materials, BOM with MPNs, SPICE-checked circuits, firmware core with 21 passing tests, honest risk list and bench-test plan | `hardware/`, `mechanical/`, `firmware/`, `design/validation-report.md`, `design/bench-test-plan.md` |
| **Storytelling (20%)** | A clear story with a person in it | Kilo the bush plane: "364 days blind"; scroll story drain → settle → read → answer | Website story chapters |
| **Marketing (20%)** | Narrow first user, why they buy, how you reach them | Humanitarian bush aviation first (MAF 117–138 aircraft, UNHAS 362 destinations in 2025), then jet-fuel charter fleets and diesel-trainer schools, later fuel providers and airlines; 2026 JIG/IATA joint notice shows industry concern | Site §Summary, §Market (channels), §Business (comparison table); Lean Canvas |
| **Finances (10%)** | Cost estimation, revenue projections, funding strategy | Three-year plan (`design/business_plan.py`), funding steps, $525 prototype, $107 parts / $133 COGS at 1k, 73% margin, cost-down to $75; customer saves ≈400× per test; 24 years of FANG per avoided cleaning | `design/cost-model.md`, site §Numbers |

## Points to make in the brief

1. Measured-style proof numbers, each with a source or a script behind it.
2. The cost contrast, $137 → $0.34, framed fairly: the blind spot, not 12,000 kits.
3. A loss statistic: > $100k cleaning + days grounded, up to ~$2M.
4. A narrow first user with a reason: bush operators where a grounded aircraft means no medicine.
5. Honest risks with mitigations. Judges trust a team that found its own weak spot (jet-fuel glow) and fixed it.

## Rules reminders

- US finalists must file a provisional patent before the Summit. The website already shows the design, which starts the US one-year grace period for filing; most other countries have no grace period, so file early.
- AI tool use must be cited in the submission.
