# FANG simulations

```bash
(cd spice && ngspice -b tia.cir && ngspice -b led_sink.cir)
python3 fang_sim.py        # -> figures/*.png, results.json
```

Sections: optics (photon budget, noise, Monte Carlo limit of detection, jet-fuel interference and two-colour unmixing), impedance, early warning, power, FANG Network source tracing, economics, circuits (ngspice). Every input, with its source, is in the parameter blocks at the top of each section. All outputs are labelled SIMULATED; see `design/validation-report.md` for interpretation and limits, and `design/bench-test-plan.md` for how each gets measured.
