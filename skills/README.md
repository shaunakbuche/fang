# Skills library

Agent skills collected from public GitHub repositories, grouped by what they help with on FANG. Each folder keeps its upstream `LICENSE` (all MIT or Apache-2.0). They are reference material for building and documenting the project; nothing in `hardware/`, `firmware/`, `simulation/` or `mechanical/` depends on them at runtime.

**800 skills from 24 repositories.**

| Category | Skills | What for |
|---|---:|---|
| [business-pitch](#business-pitch) | 21 | Founder/pitch skills, VC teardown, demo-day decks for the Conrad pitch |
| [firmware-embedded](#firmware-embedded) | 678 | ESP32-S3 / ESP-IDF, toolchains, debugging (OpenOCD, probe-rs), serial workflows |
| [hardware-pcb](#hardware-pcb) | 40 | KiCad schematic/PCB workflow, SPICE, BOM sourcing (JLCPCB, LCSC, Digi-Key, Mouser), EMC and datasheet review |
| [mechanical-cad](#mechanical-cad) | 7 | Enclosure design, technical drawings, CadQuery/3D printing, product renders |
| [meta](#meta) | 1 | Creating and improving skills |
| [patents-ip](#patents-ip) | 7 | Patent drafting and prior-art workflows (provisional filing for US finalists) |
| [simulation-science](#simulation-science) | 18 | Scientific computing and publication-quality figures for the validation simulations |
| [website-design](#website-design) | 12 | Front-end design, artifacts, web testing, design systems for the project website |
| [writing-research](#writing-research) | 16 | Research writing and document formats (docx/pdf/pptx/xlsx) for the brief and reports |

## business-pitch

### [Esther2524/beautiful-hackathon-slides](https://github.com/Esther2524/beautiful-hackathon-slides) · 1

- [`beautiful-hackathon-slides`](business-pitch/Esther2524__beautiful-hackathon-slides/beautiful-hackathon-slides) Create distinctive, production-grade hackathon demo decks with bold design choices that stand out from typical technical presentations. Use when building pitch 

### [Jakeschincariol/seed-skill](https://github.com/Jakeschincariol/seed-skill) · 7

- [`seed-investors`](business-pitch/Jakeschincariol__seed-skill/seed-investors) >-
- [`seed-coach`](business-pitch/Jakeschincariol__seed-skill/seed-coach) >-
- [`seed-scout`](business-pitch/Jakeschincariol__seed-skill/seed-scout) >-
- [`seed-market`](business-pitch/Jakeschincariol__seed-skill/seed-market) >-
- [`seed-deck`](business-pitch/Jakeschincariol__seed-skill/seed-deck) >-
- [`seed-plan`](business-pitch/Jakeschincariol__seed-skill/seed-plan) >-
- [`seed-model`](business-pitch/Jakeschincariol__seed-skill/seed-model) >-

### [emotixco/claude-skills-founder](https://github.com/emotixco/claude-skills-founder) · 12

- [`competitor-matrix`](business-pitch/emotixco__claude-skills-founder/competitor-matrix) Research 5-8 real competitors and build a sourced feature comparison matrix, positioning gaps, threat ranking, and a niche to own. Use when a founder asks who e
- [`user-interviews`](business-pitch/emotixco__claude-skills-founder/user-interviews) Write a 25-minute customer discovery interview script that follows The Mom Test, with screening criteria, exact wording, red flags, and a framework for analyzin
- [`pricing-strategy`](business-pitch/emotixco__claude-skills-founder/pricing-strategy) Design pricing for a product. Compares 6 pricing models, proposes 3 tiers with real prices and limits, checks unit economics, anchors against sourced competitor
- [`mvp-scope`](business-pitch/emotixco__claude-skills-founder/mvp-scope) Cut a feature wishlist down to the smallest MVP that delivers value. Triages features into must, should, and won't have, defines the critical user flow, recomme
- [`pitch-deck`](business-pitch/emotixco__claude-skills-founder/pitch-deck) Outline a 12-slide investor pitch deck with a takeaway headline, content, visual, and speaker notes for every slide, plus appendix slides for Q&A. Use when a fo
- [`validate-idea`](business-pitch/emotixco__claude-skills-founder/validate-idea) Stress-test a startup idea before any code is written. Scores it on 7 dimensions, proposes 3 validation experiments under $200 each, and ends with a build, pivo
- [`landing-page`](business-pitch/emotixco__claude-skills-founder/landing-page) Write landing page copy section by section, from hero to final call to action, including FAQ and SEO metadata. Use when a founder needs copy for a new or existi
- [`fundraise-prep`](business-pitch/emotixco__claude-skills-founder/fundraise-prep) Assess whether a startup is ready to raise, size the round and pick the instrument, build a 50-investor target list framework, and plan a 12-week raise. Use whe
- [`go-to-market`](business-pitch/emotixco__claude-skills-founder/go-to-market) Plan a product launch from pre-launch audience building to a 90-day growth plan, with named communities, platform-specific launch tactics, channel rankings, and
- [`metrics-dashboard`](business-pitch/emotixco__claude-skills-founder/metrics-dashboard) Pick the 5 metrics that matter at a startup's current stage, with definitions, targets, actions when below target, a minimal tracking setup, and a weekly review
- [`product-brief`](business-pitch/emotixco__claude-skills-founder/product-brief) Turn a one-sentence startup idea into a structured product brief with problem, audience, value proposition, 5-7 MVP features, 90-day metrics, risks, and a go-to
- [`persona-gen`](business-pitch/emotixco__claude-skills-founder/persona-gen) Create 3 distinct user personas with a day in the life, quotable pain points, current workarounds, buying behavior, and a priority matrix showing who to build f

### [zszendro/vc-teardown](https://github.com/zszendro/vc-teardown) · 1

- [`vc-teardown`](business-pitch/zszendro__vc-teardown/vc-teardown) Stress-test a business idea as a skeptical VC, then rebuild it into a business plan with a defensible moat, business model, GTM, unit economics and kill criteri


## firmware-embedded

### [Esmail-sarhadi/esp32-agent-skills](https://github.com/Esmail-sarhadi/esp32-agent-skills) · 660
660 skills, see the folder `firmware-embedded/Esmail-sarhadi__esp32-agent-skills/`. A sample:

- [`esp32-reset-reason-forensics`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-reset-reason-forensics) Use when designing, reviewing, debugging or validating reset reason forensics for ESP32 firmware; apply target-specific constraints, failure analysis and measur
- [`esp32-opcua-security-policy-boundary`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-opcua-security-policy-boundary) Use when designing, reviewing, debugging or validating opcua security policy boundary for ESP32 firmware; apply target-specific constraints, failure analysis an
- [`esp32-testing-and-ci`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-testing-and-ci) Use when setting up tests or CI for ESP32 firmware - nothing can be tested without hardware, the binary no longer fits, or a change breaks a target nobody built
- [`esp32-lvgl-rendering-budget`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-lvgl-rendering-budget) Use when reviewing or implementing esp32 lvgl rendering budget on an ESP32 target.
- [`esp32-stepper-pulse-timing`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-stepper-pulse-timing) Use when designing, reviewing, debugging or validating stepper pulse timing for ESP32 firmware; apply target-specific constraints, failure analysis and measurab
- [`esp32-authorization-role-model`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-authorization-role-model) Use when designing, reviewing, debugging or validating authorization role model for ESP32 firmware; apply target-specific constraints, failure analysis and meas
- [`esp32-fault-injection-matrix`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-fault-injection-matrix) Use when designing, reviewing, debugging or validating fault injection matrix for ESP32 firmware; apply target-specific constraints, failure analysis and measur
- [`esp32-rgb-panel-bounce-buffer-recovery`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-rgb-panel-bounce-buffer-recovery) Use when investigating display scan-out desynchronization, bounce-buffer underruns and frame tearing on ESP32 RGB panel pipelines.
- [`esp32-device-identity-provisioning`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-device-identity-provisioning) Use when reviewing or implementing esp32 device identity provisioning on an ESP32 target.
- [`wifi-provisioning-captive-portal-recovery`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/wifi-provisioning-captive-portal-recovery) Use when first-time provisioning fails, credentials are stored but device never reaches service, or captive portal behavior differs by phone/router. Establish t
- [`esp32-jtag-lifecycle-control`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-jtag-lifecycle-control) Use when designing, reviewing, debugging or validating jtag lifecycle control for ESP32 firmware; apply target-specific constraints, failure analysis and measur
- [`esp32-wifi-enterprise-eap-review`](firmware-embedded/Esmail-sarhadi__esp32-agent-skills/skills/esp32-wifi-enterprise-eap-review) Use when reviewing or implementing esp32 wifi enterprise eap review on an ESP32 target.

### [agodianel/esp32-claude-workbench](https://github.com/agodianel/esp32-claude-workbench) · 11

- [`esp32-peripheral-bringup`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-peripheral-bringup) Guides bring-up and debugging of ESP32 peripherals — I2C, SPI, UART, ADC and LEDC/PWM — using the ESP-IDF v5 driver APIs, chip-correct pin choices, and a step-b
- [`esp32-arch-review`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-arch-review) Reviews ESP32 firmware architecture for FreeRTOS safety, memory and stack sizing, ISR rules, error handling, peripheral and pin safety, networking, storage, log
- [`esp32-feature-contract`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-feature-contract) Creates a mission file and an implementation contract (scope, affected files, risks, tests, rollback) that must be accepted before any ESP32 firmware code is ch
- [`esp32-release-check`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-release-check) Runs a production-readiness review of ESP32 firmware — sdkconfig hardening, partition table and app-size headroom, OTA and rollback, secure boot, flash and NVS 
- [`esp32-test-plan`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-test-plan) Generates a layered test plan for an ESP32 firmware change — static checks, host-side pytest/C logic, ESP-IDF Unity tests on target, pytest-embedded integration
- [`esp32-build-fix`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-build-fix) Diagnoses and fixes ESP-IDF build, link, CMake/Kconfig, component-manager and flashing failures, using the build log to classify the error before changing anyth
- [`esp32-log-triage`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-log-triage) Parses and classifies ESP32 serial monitor output — reset reasons, boot loops, panics, watchdog messages, brownouts, heap failures, Wi-Fi/BLE/MQTT errors and pe
- [`esp32-repo-scout`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-repo-scout) Scans an ESP-IDF or PlatformIO firmware repository and produces a scout report of target chip, components, dependencies, pin usage, FreeRTOS tasks and risks bef
- [`esp32-crash-review`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-crash-review) Decodes and analyses ESP32-family panics — Guru Meditation errors, register dumps, backtraces, aborts, stack overflows and watchdog timeouts on both Xtensa (ESP
- [`esp32-pr-prepare`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-pr-prepare) Prepares a reviewable pull request for an ESP32 firmware change with summary, affected files, target chip, test evidence, static-check output, risk assessment, 
- [`esp32-pin-audit`](firmware-embedded/agodianel__esp32-claude-workbench/esp32-pin-audit) Audits GPIO assignments in ESP32-family firmware against the verified pin facts of the actual target chip and board, flagging flash/PSRAM pins, strapping pins, 

### [alexex1993/mcu-skills](https://github.com/alexex1993/mcu-skills) · 2

- [`skill-template`](firmware-embedded/alexex1993__mcu-skills/skill-template) >-
- [`esp32c3-oled042`](firmware-embedded/alexex1993__mcu-skills/esp32c3-oled042) Firmware development for the ESP32-C3 0.42\" OLED board (ESP32-C3FH4, QFN32) — the ABRobot / 01Space \"ESP32-C3-0.42LCD\" mini board and its clones, sold as \"E

### [zhinkgit/embeddedskills](https://github.com/zhinkgit/embeddedskills) · 5

- [`gcc`](firmware-embedded/zhinkgit__embeddedskills/gcc) >-
- [`openocd`](firmware-embedded/zhinkgit__embeddedskills/openocd) >-
- [`workflow`](firmware-embedded/zhinkgit__embeddedskills/workflow) 独立的嵌入式工程规划与只读诊断工具。用于识别 Keil、GCC、EIDE 工程和已有固件，检查本机工具，并生成构建、烧录、调试、观测的原生工具命令与前置条件。
- [`probe-rs`](firmware-embedded/zhinkgit__embeddedskills/probe-rs) >-
- [`serial`](firmware-embedded/zhinkgit__embeddedskills/serial) >-


## hardware-pcb

### [Keitark/pcba-design-skills](https://github.com/Keitark/pcba-design-skills) · 7

- [`schematic-humanizer`](hardware-pcb/Keitark__pcba-design-skills/schematic-humanizer) Reorganize label-heavy or netlist-like electronic schematics into human-readable functional diagrams with visible local wiring while preserving proven connectiv
- [`qualify-pcba-sourcing`](hardware-pcb/Keitark__pcba-design-skills/qualify-pcba-sourcing) Verify a PCBA BOM and proposed components before circuit or placement freeze, including exact manufacturer part numbers, pin semantics, packages, footprints, CA
- [`release-pcba-fabrication`](hardware-pcb/Keitark__pcba-design-skills/release-pcba-fabrication) Build and verify a vendor-neutral PCB/PCBA manufacturing release from one frozen design revision. Use when generating or auditing Gerber, drill, IPC-2581/ODB++,
- [`pcb-layout-review`](hardware-pcb/Keitark__pcba-design-skills/pcb-layout-review) Audit, finish, or port PCB placement and routing using circuit intent, mechanical constraints, sourcing evidence, native DRC/connectivity, rendered views, and m
- [`plan-electronic-product`](hardware-pcb/Keitark__pcba-design-skills/plan-electronic-product) Turn an electronic product idea, behavior description, reverse-engineering note, or incomplete circuit concept into a decision-ready engineering brief and archi
- [`manage-pcba-program`](hardware-pcb/Keitark__pcba-design-skills/manage-pcba-program) Coordinate an evidence-gated electronic product and PCBA workflow from an idea, circuit description, schematic, netlist, PCB, BOM, or fabrication package throug
- [`design-and-review-circuit`](hardware-pcb/Keitark__pcba-design-skills/design-and-review-circuit) Design, audit, or correct an electronic circuit from a product brief, native schematic, netlist, block diagram, or circuit description. Use for architecture and

### [SPREsxm/claude-pcb-designer](https://github.com/SPREsxm/claude-pcb-designer) · 1

- [`claude-pcb-designer`](hardware-pcb/SPREsxm__claude-pcb-designer/claude-pcb-designer) Design, review, calculate, and release printed circuit boards for embedded, IoT, mixed-signal, power, and RF projects. Use when the user mentions PCB, schematic

### [aklofas/kicad-happy](https://github.com/aklofas/kicad-happy) · 11

- [`jlcpcb`](hardware-pcb/aklofas__kicad-happy/jlcpcb) JLCPCB PCB fabrication and assembly — BOM/CPL generation, basic vs extended parts, assembly constraints, design rules, ordering workflow. Use with KiCad for JLC
- [`mouser`](hardware-pcb/aklofas__kicad-happy/mouser) Search Mouser Electronics for electronic components — secondary source for prototype orders. Find parts, check pricing/stock, download datasheets, analyze speci
- [`spice`](hardware-pcb/aklofas__kicad-happy/spice) >-
- [`lcsc`](hardware-pcb/aklofas__kicad-happy/lcsc) Search LCSC Electronics for electronic components — find parts by LCSC number (Cxxxxx) or MPN, check stock/pricing, download datasheets, analyze specifications.
- [`digikey`](hardware-pcb/aklofas__kicad-happy/digikey) >-
- [`kicad`](hardware-pcb/aklofas__kicad-happy/kicad) >-
- [`emc`](hardware-pcb/aklofas__kicad-happy/emc) >-
- [`pcbway`](hardware-pcb/aklofas__kicad-happy/pcbway) PCBWay PCB fabrication and assembly — turnkey/consigned assembly, design rules, ordering workflow. Alternative to JLCPCB for manufacturing. Use with KiCad. Use 
- [`datasheets`](hardware-pcb/aklofas__kicad-happy/datasheets) Extract structured specifications from electronic component datasheet PDFs — pinouts, electrical characteristics, peripherals, topology, and features. Cache ext
- [`bom`](hardware-pcb/aklofas__kicad-happy/bom) BOM (Bill of Materials) management for electronics projects — the workflow skill that coordinates DigiKey, Mouser, LCSC, element14, JLCPCB, PCBWay, and KiCad sk
- [`element14`](hardware-pcb/aklofas__kicad-happy/element14) Search Newark, Farnell, and element14 for electronic components — find parts by MPN or distributor part number, check pricing/stock, download datasheets, analyz

### [ctresb/hardware-design-toolkit](https://github.com/ctresb/hardware-design-toolkit) · 13

- [`lab-notebook`](hardware-pcb/ctresb__hardware-design-toolkit/lab-notebook) Keeps a hardware project from going backwards. Defines the task cycle (start, work, close), a knowledge base of facts with evidence and experiments with verdict
- [`electronics-researcher`](hardware-pcb/ctresb__hardware-design-toolkit/electronics-researcher) Researches electronic components in depth and verifies them against primary sources. Covers exact orderable part numbers, datasheet maximum dimensions, voltages
- [`hardware-engineer`](hardware-pcb/ctresb__hardware-design-toolkit/hardware-engineer) Leads a physical electronic product from idea to a doable design, coordinating the other Hardware Design Toolkit skills - interview, specs, part research, batte
- [`pcb-engineer`](hardware-pcb/ctresb__hardware-design-toolkit/pcb-engineer) Designs the product's PCBs in KiCad from one JSON spec, scripted and reproducible. Covers the outline from the enclosure, footprints from KiCad libraries or dat
- [`cost-and-sourcing`](hardware-pcb/ctresb__hardware-design-toolkit/cost-and-sourcing) Prices a hardware product at 1, 10, 100, 1k and 10k units, with one-time costs (tooling, fixtures, certifications) kept separate from per-unit cost, landed cost
- [`prototype-roadmap`](hardware-pcb/ctresb__hardware-design-toolkit/prototype-roadmap) Plans the path from idea to a sellable hardware product: dev-kit bench measurement, works-like/looks-like prototypes, EVT, DVT, PVT and mass production, with ga
- [`product-discovery`](hardware-pcb/ctresb__hardware-design-toolkit/product-discovery) Interviews the user to turn a vague idea for a physical electronic product into a written brief (hw/brief.md) — use, environment, size, interaction, connectivit
- [`doability-review`](hardware-pcb/ctresb__hardware-design-toolkit/doability-review) Red-team audit that runs in a fix loop until a hardware project in hw/ is READY TO BUILD. Re-derives every number and checks parts, rails, peak currents, batter
- [`battery-and-power`](hardware-pcb/ctresb__hardware-design-toolkit/battery-and-power) Builds an evidence-tagged power budget and sizes a battery that a real vendor can make, with straight-edged pouch outline, seals, swelling, tolerance and end-of
- [`build-package`](hardware-pcb/ctresb__hardware-design-toolkit/build-package) Assembles the release package of a hardware project and runs the READY TO BUILD gate - fab files, assembler BOM/CPL with stock check, purchase carts, enclosure 
- [`compliance-planner`](hardware-pcb/ctresb__hardware-design-toolkit/compliance-planner) Plans the certifications and legal obligations a hardware product needs in each target market (FCC, ISED, CE/RED, EN 18031, CRA, UKCA, Anatel, MIC, KC, SRRC, RC
- [`toolchain-setup`](hardware-pcb/ctresb__hardware-design-toolkit/toolchain-setup) Installs and checks the software the Hardware Design Toolkit needs (KiCad, Freerouting with Java, Blender with numpy/scipy, a build123d CAD venv, a headless bro
- [`specs-engineer`](hardware-pcb/ctresb__hardware-design-toolkit/specs-engineer) Turns a product brief into numbered requirements, an electronic architecture (block diagram, power rails, buses, pin budget) and a first BOM with a real, ordera

### [hminhphi/kicad-pcb-workflow](https://github.com/hminhphi/kicad-pcb-workflow) · 8

- [`pcb-routing`](hardware-pcb/hminhphi__kicad-pcb-workflow/pcb-routing) Route a KiCad board with an agent ("self-wiring") - power copper as pours and net classes, hand-planned structural routes written straight into the board, Freer
- [`pcb-schematic`](hardware-pcb/hminhphi__kicad-pcb-workflow/pcb-schematic) Build a KiCad schematic as data through the KiCad MCP server - a generator script that holds every part, footprint, net and BOM field, custom symbols / footprin
- [`pcb-current-check`](hardware-pcb/hminhphi__kicad-pcb-workflow/pcb-current-check) Checks whether the power copper of a KiCad board carries its current - DC current flow per net from the .kicad_pcb (zones, tracks, pads, vias on F.Cu/B.Cu), vol
- [`kicad-mcp`](hardware-pcb/hminhphi__kicad-pcb-workflow/kicad-mcp) Set up and drive the KiCad MCP server (mixelpixx/KiCAD-MCP-Server) for schematic and PCB work - registering it in Claude Code, Codex, OpenCode or Antigravity, c
- [`pcb-design-workflow`](hardware-pcb/hminhphi__kicad-pcb-workflow/pcb-design-workflow) The standard procedure for designing a PCB in KiCad with an AI agent and the KiCad MCP server, from the owner's spec to Gerbers - spec and decisions, schematic 
- [`pcb-placement`](hardware-pcb/hminhphi__kicad-pcb-workflow/pcb-placement) Floor plan and footprint placement for a KiCad board as data - where blocks go (power entry, regulators, MCU module and antenna, connectors, big pads vs. small 
- [`pcb-verify`](hardware-pcb/hminhphi__kicad-pcb-workflow/pcb-verify) Verification gates for a KiCad board made with an agent - ERC, KiCad netlist vs. the designed netlist, DRC with refilled zones grouped by type and net, schemati
- [`pcb-fab-export`](hardware-pcb/hminhphi__kicad-pcb-workflow/pcb-fab-export) Produce fabrication files from a KiCad board behind a DRC gate - stackup with the copper weight that will be ordered, place / drill origin, Gerbers and Excellon


## mechanical-cad

### [K-Dense-AI/scientific-agent-skills](https://github.com/K-Dense-AI/scientific-agent-skills) · 1

- [`lab-hardware-cad`](mechanical-cad/K-Dense-AI__scientific-agent-skills/lab-hardware-cad) Designs custom laboratory hardware as parametric build123d models and exports fabrication artifacts as STEP, STL, and DXF files - microfluidic chips and molds, 

### [ctresb/hardware-design-toolkit](https://github.com/ctresb/hardware-design-toolkit) · 3

- [`product-render`](mechanical-cad/ctresb__hardware-design-toolkit/product-render) Renders photoreal product images of a hardware design in Blender Cycles: studio lighting recipes, a physical camera, wear-aware PBR materials, simulated solder 
- [`technical-drawing`](mechanical-cad/ctresb__hardware-design-toolkit/technical-drawing) Produces vector technical drawings of a product assembly from its Blender model. Outputs an exploded isometric "blueprint" with numbered balloons, a bill of mat
- [`enclosure-engineer`](mechanical-cad/ctresb__hardware-design-toolkit/enclosure-engineer) Designs a hardware product's enclosure as parametric CAD (build123d) with STEP, STL and GLB output and an automated DFM check, then assembles it in Blender. It 

### [parhamdb/3d-print-skill](https://github.com/parhamdb/3d-print-skill) · 1

- [`3d-print`](mechanical-cad/parhamdb__3d-print-skill/skills/3d-print) Use when the user wants to design, model, or 3D print a part. Guides the complete workflow: requirements, CAD design with CadQuery, verification, interactive Th

### [wilsonwaters/3d-printing](https://github.com/wilsonwaters/3d-printing) · 1

- [`3d-print-designer`](mechanical-cad/wilsonwaters__3d-printing/.claude/skills/3d-print-designer) Designs and generates parametric, FDM-print-optimized OpenSCAD (.scad) models — selects material (PLA/PETG/ABS) and optimizes for print orientation, layer adhes

### [zhouchu000/create-printable-models](https://github.com/zhouchu000/create-printable-models) · 1

- [`create-printable-models`](mechanical-cad/zhouchu000__create-printable-models/create-printable-models) Use when creating or revising physical 3D-printable models, enclosures, stands, covers, fit coupons, STL, STEP, OpenSCAD, CadQuery, or slicer 3MF projects. 适用于需


## meta

### [anthropics/skills](https://github.com/anthropics/skills) · 1

- [`skill-creator`](meta/anthropics__skills/skill-creator) Create new skills, modify and improve existing skills, and measure skill performance. Use when users want to create a skill from scratch, edit, or optimize an e


## patents-ip

### [RobThePCGuy/Claude-Patent-Creator](https://github.com/RobThePCGuy/Claude-Patent-Creator) · 7

- [`patent-diagram-generator`](patents-ip/RobThePCGuy__Claude-Patent-Creator/patent-diagram-generator) Create patent-style technical diagrams including flowcharts, block diagrams, and system architectures using Graphviz with reference numbering
- [`prior-art-search`](patents-ip/RobThePCGuy__Claude-Patent-Creator/prior-art-search) Systematic 7-step methodology for comprehensive patent prior art searches and patentability assessments using Google Patents (SerpApi), EPO OPS or BigQuery, CPC
- [`patent-reviewer`](patents-ip/RobThePCGuy__Claude-Patent-Creator/patent-reviewer) Expert system for reviewing utility patent applications against USPTO MPEP guidelines.
- [`patent-claims-analyzer`](patents-ip/RobThePCGuy__Claude-Patent-Creator/patent-claims-analyzer) Automated analysis of patent claims for USPTO compliance with 35 USC 112(b) requirements - antecedent basis, definiteness, claim structure
- [`mpep-search`](patents-ip/RobThePCGuy__Claude-Patent-Creator/mpep-search) Expert system for searching USPTO MPEP, 35 USC statutes, 37 CFR regulations, and post-Jan 2024 updates.
- [`patent-search`](patents-ip/RobThePCGuy__Claude-Patent-Creator/patent-search) Search patents with Google Patents via SerpApi, EPO OPS fallback, or optional BigQuery tools. No standalone scripts; everything goes through the MCP tools regis
- [`patent-application-creator`](patents-ip/RobThePCGuy__Claude-Patent-Creator/patent-application-creator) End-to-end patent campaign from ANY raw material ("here is some information; make a patent") to a filing-ready provisional package - invention mining, worth-it 


## simulation-science

### [Haojae/scipilot-figure-skill](https://github.com/Haojae/scipilot-figure-skill) · 1

- [`scipilot-figure-skill`](simulation-science/Haojae__scipilot-figure-skill/scipilot-figure-skill) >-

### [K-Dense-AI/scientific-agent-skills](https://github.com/K-Dense-AI/scientific-agent-skills) · 17

- [`matplotlib`](simulation-science/K-Dense-AI__scientific-agent-skills/matplotlib) Creates and customizes scientific plots with Matplotlib. Used for fine-grained control over plot elements, novel plot types, and scientific workflows. Export to
- [`statistical-power`](simulation-science/K-Dense-AI__scientific-agent-skills/statistical-power) Calculates sample sizes and statistical power for study planning. Applies when someone asks "how many subjects/samples/replicates do I need", wants an a priori 
- [`hypothesis-generation`](simulation-science/K-Dense-AI__scientific-agent-skills/hypothesis-generation) Formulates evidence-bounded scientific questions, candidate hypotheses, rival explanations, causal or associational claims, discriminating predictions, measurem
- [`scientific-visualization`](simulation-science/K-Dense-AI__scientific-agent-skills/scientific-visualization) Creates and audits truthful, accessible, publication-ready scientific figures with Matplotlib, Seaborn, or Plotly. Use it for figure design, multi-panel layouts
- [`pymc`](simulation-science/K-Dense-AI__scientific-agent-skills/pymc) Builds and checks Bayesian models with PyMC, including hierarchical models, NUTS MCMC, variational inference, mutable-data predictions, posterior predictive che
- [`markdown-mermaid-writing`](simulation-science/K-Dense-AI__scientific-agent-skills/markdown-mermaid-writing) Writes scientific Markdown documentation and Mermaid diagrams for workflows, relationships, timelines, and schemas. Provides syntax references, document templat
- [`experimental-design`](simulation-science/K-Dense-AI__scientific-agent-skills/experimental-design) Designs experiments and studies BEFORE data is collected — choosing a design, randomizing, blocking, and laying out treatment combinations so results are interp
- [`statistical-analysis`](simulation-science/K-Dense-AI__scientific-agent-skills/statistical-analysis) Guided statistical analysis for research data - test selection, assumption checking, effect sizes, power analysis, Bayesian alternatives, and APA-formatted repo
- [`sympy`](simulation-science/K-Dense-AI__scientific-agent-skills/sympy) Performs exact symbolic mathematics with SymPy for algebra, calculus, equation solving, symbolic linear algebra, physics, and lambdify or LaTeX code generation.
- [`scientific-schematics`](simulation-science/K-Dense-AI__scientific-agent-skills/scientific-schematics) Generates scientific diagram drafts using Nano Banana 2 AI with smart iterative refinement. Uses Gemini 3.7 Flash for quality review. Refines when the review re
- [`simpy`](simulation-science/K-Dense-AI__scientific-agent-skills/simpy) Builds, inspects, tests, and analyzes bounded process-based discrete-event simulations with SimPy. Use for event scheduling, resource queues, interrupts, monito
- [`statsmodels`](simulation-science/K-Dense-AI__scientific-agent-skills/statsmodels) Fits and diagnoses Python statistical models including OLS, GLM, discrete and mixed models, ARIMA and SARIMAX. Supports coefficient inference, marginal effects,
- [`scientific-critical-thinking`](simulation-science/K-Dense-AI__scientific-agent-skills/scientific-critical-thinking) Evaluates scientific claims and evidence quality. Applies to experimental design validity, biases and confounders, statistical interpretation, evidence grading 
- [`seaborn`](simulation-science/K-Dense-AI__scientific-agent-skills/seaborn) Creates Seaborn statistical visualizations with pandas integration for distributions, relationships, categorical comparisons, regression displays, pair plots, a
- [`exploratory-data-analysis`](simulation-science/K-Dense-AI__scientific-agent-skills/exploratory-data-analysis) Performs bounded, local exploratory analysis of explicitly supported scientific files. Supports redacted CSV/TSV/JSON profiles; optional NumPy, HDF5, FASTA/FAST
- [`analytical-method-validation`](simulation-science/K-Dense-AI__scientific-agent-skills/analytical-method-validation) Plans, executes, and documents validation, verification, and transfer of analytical procedures under the governing framework - ICH Q2(R2) and Q14, USP <1220>/<1
- [`uncertainty-and-units`](simulation-science/K-Dense-AI__scientific-agent-skills/uncertainty-and-units) Tracks physical units and propagates measurement uncertainty in scientific calculations using pint and uncertainties. Use for unit conversion and dimensional ch


## website-design

### [anthropics/skills](https://github.com/anthropics/skills) · 7

- [`canvas-design`](website-design/anthropics__skills/canvas-design) Create beautiful visual art in .png and .pdf documents using design philosophy. You should use this skill when the user asks to create a poster, piece of art, d
- [`web-artifacts-builder`](website-design/anthropics__skills/web-artifacts-builder) Suite of tools for creating elaborate, multi-component claude.ai HTML artifacts using modern frontend web technologies (React, Tailwind CSS, shadcn/ui). Use for
- [`algorithmic-art`](website-design/anthropics__skills/algorithmic-art) Creating algorithmic art using p5.js with seeded randomness and interactive parameter exploration. Use this when users request creating art using code, generati
- [`webapp-testing`](website-design/anthropics__skills/webapp-testing) Toolkit for interacting with and testing local web applications using Playwright. Supports verifying frontend functionality, debugging UI behavior, capturing br
- [`brand-guidelines`](website-design/anthropics__skills/brand-guidelines) Applies Anthropic's official brand colors and typography to any sort of artifact that may benefit from having Anthropic's look-and-feel. Use it when brand color
- [`theme-factory`](website-design/anthropics__skills/theme-factory) Toolkit for styling artifacts with a theme. These artifacts can be slides, docs, reportings, HTML landing pages, etc. There are 10 pre-set themes with colors/fo
- [`frontend-design`](website-design/anthropics__skills/frontend-design) Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making ch

### [arvindrk/extract-design-system](https://github.com/arvindrk/extract-design-system) · 1

- [`extract-design-system`](website-design/arvindrk__extract-design-system/skills/extract-design-system) Extract design primitives from a public website and generate starter token files for your project.

### [oil-oil/oil-ui](https://github.com/oil-oil/oil-ui) · 2

- [`oil-ui`](website-design/oil-oil__oil-ui/oil-ui) UI/UX design skill for Claude Code, Cursor, Codex & AI coding agents: design, refine, and review frontend interfaces for websites, apps, dashboards, and compone
- [`oil-motion-effect`](website-design/oil-oil__oil-ui/oil-ui/skills/oil-motion-effect) 设计、实现和优化网页与 App 的界面动效：按下与开关反馈、状态切换、弹层与页面转场、一镜到底、首屏出场、列表增删、数字变化、滚动与指针编排；以原生 CSS 与定制曲线优先，用 6 条工程避坑配方兜住真实硬伤，再用脚本体检并逐帧截图看手感。用户要求优化网站或 App 的动画与动效体验、加转场、提升手感、排查动效卡顿或穿

### [superdesigndev/superdesign-skill](https://github.com/superdesigndev/superdesign-skill) · 1

- [`superdesign`](website-design/superdesigndev__superdesign-skill/skills/superdesign) Design or redesign frontend UI, presentations, and graphics on the Superdesign canvas with a choice of leading AI models. Use whenever the user wants to design 

### [viettranx/3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max) · 1

- [`3dviz-pro-max`](website-design/viettranx__3dviz-pro-max/skills/3dviz-pro-max) Design and build expressive 3D scenes, explainers and interactive models with grounded subject knowledge. Use for 3D creation or edits, including scientific vis


## writing-research

### [K-Dense-AI/scientific-agent-skills](https://github.com/K-Dense-AI/scientific-agent-skills) · 11

- [`scientific-slides`](writing-research/K-Dense-AI__scientific-agent-skills/scientific-slides) Builds slide decks and presentations for research talks. Used for making PowerPoint slides, conference presentations, seminar talks, research presentations, the
- [`peer-review`](writing-research/K-Dense-AI__scientific-agent-skills/peer-review) Prepares evidence-bounded, constructive peer-review drafts and structured manuscript assessments. Supports authorized review of scientific manuscripts, protocol
- [`scientific-writing`](writing-research/K-Dense-AI__scientific-agent-skills/scientific-writing) Drafts, revises, and audits scientific manuscripts or reports with explicit evidence provenance, reporting-guideline coverage, authorship accountability, confid
- [`citation-management`](writing-research/K-Dense-AI__scientific-agent-skills/citation-management) Comprehensive citation management for academic research. Search OpenAlex, PubMed, and Google Scholar for papers, extract accurate metadata, validate citations, 
- [`iso-standards-readiness`](writing-research/K-Dense-AI__scientific-agent-skills/iso-standards-readiness) Prepares and structurally reviews readiness evidence for ISO management-system and laboratory-competence standards - ISO 13485 medical device QMS, ISO 14971 dev
- [`market-research-reports`](writing-research/K-Dense-AI__scientific-agent-skills/market-research-reports) Builds evidence-traceable market research reports and assumption-driven market sizing or forecast scenarios. Use for market definition, industry and customer ev
- [`research-grants`](writing-research/K-Dense-AI__scientific-agent-skills/research-grants) Supports research proposal preparation and review for NSF, NIH, DOE, DARPA, and Taiwan NSTC, including opportunity-specific requirements, aims, review criteria,
- [`literature-review`](writing-research/K-Dense-AI__scientific-agent-skills/literature-review) Conducts systematic, scoping, and narrative literature reviews using PubMed, arXiv, bioRxiv, Semantic Scholar, and other appropriate sources. Use for research s
- [`infographics`](writing-research/K-Dense-AI__scientific-agent-skills/infographics) Creates and reviews infographics with Nano Banana 2 via OpenRouter. Use for statistical summaries, timelines, comparisons, processes, and visual explanations wi
- [`pptx-posters`](writing-research/K-Dense-AI__scientific-agent-skills/pptx-posters) Creates and audits editable scientific posters in macro-free PowerPoint (.pptx) from author-approved local content and assets. Used when the requested deliverab
- [`latex-posters`](writing-research/K-Dense-AI__scientific-agent-skills/latex-posters) Creates research posters in LaTeX using beamerposter, tikzposter, or baposter. Use for conference posters, academic presentations, multi-column scientific layou

### [anthropics/skills](https://github.com/anthropics/skills) · 5

- [`docx`](writing-research/anthropics__skills/docx) Use this skill whenever the user wants to create, read, edit, or manipulate Word documents (.docx files) or Word templates (.dotx files). Triggers include: any 
- [`xlsx`](writing-research/anthropics__skills/xlsx) Use this skill any time a spreadsheet file is the primary input or output. This means any task where the user wants to: open, read, edit, or fix an existing .xl
- [`doc-coauthoring`](writing-research/anthropics__skills/doc-coauthoring) Guide users through a structured workflow for co-authoring documentation. Use when user wants to write documentation, proposals, technical specs, decision docs,
- [`pptx`](writing-research/anthropics__skills/pptx) Use this skill any time a .pptx or .potx file is involved in any way — as input, output, or both. This includes: creating slide decks, pitch decks, or presentat
- [`pdf`](writing-research/anthropics__skills/pdf) Use this skill whenever the user wants to do anything with PDF files. This includes reading or extracting text/tables from PDFs, combining or merging multiple P

