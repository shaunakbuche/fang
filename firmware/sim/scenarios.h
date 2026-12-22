/* The scenarios both test_fang_virtual.c (PC) and run_wasm.mjs (WebAssembly) run, so the two can be compared.
 * Model numbers are the medians in simulation/results.json -> optics.web_model. */
#define FV_TRP350_FA   0.0060295209406533426   /* fA per (cell/mL) at 350 nm */
#define FV_TRP380_FA   0.0005476140341592488
#define FV_FUEL350_FA  2829076.701417309       /* fA per (mg/L naphthalenes) at 350 nm */
#define FV_FUEL380_FA  66874.8887254215
#define FV_NOISE       12.873228033403276e-15
#define FV_RF          1.0e8
#define FV_TAU         9.5e-5
#define FV_REF_V       0.85
#define FV_RED_CELLS   2.0e7                   /* calibration assumed for the demo: 1.0 unit = this many cells/mL */
#define FV_DRY_FUEL_A  3.0e-9                  /* assumed glow of neat fuel over the window, 350 nm channel */
