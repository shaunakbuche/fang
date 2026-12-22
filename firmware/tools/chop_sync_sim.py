"""Why the LED chop is clocked from the ADC (SIMULATED, not a hardware measurement).

The ADS1220 free-runs at 2 kSPS from its own oscillator (+/-2%). Each conversion averages its input over
one 0.5 ms window. Two ways to chop the UV LED at 1 kHz are compared:

  timer   the ESP32 timer switches the LED every 0.5 ms and reads "the latest conversion" 0.25 ms after
          each edge (the first draft of drivers.c). The ADC window drifts against the LED edges.
  adc     the LED is switched the moment a conversion finishes (drivers.c now). Every conversion sees
          one LED state from start to finish.

The photodiode amplifier is a first-order low-pass (100 MOhm with 0.95 pF: 1.68 kHz, tau = 95 us).
Prints the lock-in amplitude each scheme recovers, as a fraction of the true amplitude.

Run:  python3 chop_sync_sim.py
"""
import numpy as np

DT = 1e-6            # 1 us steps
TAU = 95e-6          # amplifier time constant
T_HALF = 500e-6      # LED half period (1 kHz chop)
N_HALF = 4000        # 2 s of chopping


def lowpass(x):
    y = np.empty_like(x)
    a = DT / TAU
    acc = 0.0
    for i, v in enumerate(x):
        acc += a * (v - acc)
        y[i] = acc
    return y


def lockin(samples):
    on, off = samples[0::2], samples[1::2]
    n = min(len(on), len(off))
    return float(np.mean(on[:n] - off[:n]))


def timer_scheme(eps, phase):
    """LED from the ESP32 timer; ADC conversions of length T_HALF*(1+eps), first one ending at `phase`."""
    t = np.arange(0, (N_HALF + 2) * T_HALF, DT)
    led = ((np.floor(t / T_HALF) % 2) == 0).astype(float)          # half period 0 is on
    sig = lowpass(led)
    csum = np.concatenate(([0.0], np.cumsum(sig))) * DT
    tc = T_HALF * (1 + eps)
    ends = np.arange(phase, t[-1], tc)                             # conversion end times
    val = lambda e: (csum[int(e / DT)] - csum[max(0, int((e - tc) / DT))]) / tc   # noqa: E731
    out, last = [], -1
    for i in range(N_HALF):
        t_read = i * T_HALF + T_HALF / 2                           # 0.25 ms after the edge
        j = int(np.searchsorted(ends, t_read, side="right")) - 1   # newest finished conversion
        if j <= last:                                              # none new yet: wait for the next one
            j = last + 1
        if j < 0 or j >= len(ends):
            break
        last = j
        out.append(val(ends[j]))
    return lockin(np.array(out))


def adc_scheme(eps, conv=1):
    """LED switched on a conversion boundary, every `conv` conversions: the chop runs at the ADC's own rate.
    conv=1 is a 1 kHz chop (rev A), conv=2 is 500 Hz (rev B)."""
    tc = T_HALF * (1 + eps)                                        # one ADC conversion
    th = tc * conv                                                 # one LED half period
    n = N_HALF // conv
    t = np.arange(0, (n + 2) * th, DT)
    led = ((np.floor(t / th) % 2) == 0).astype(float)
    sig = lowpass(led)
    csum = np.concatenate(([0.0], np.cumsum(sig))) * DT
    out = [(csum[int((i + 1) * th / DT)] - csum[int(i * th / DT)]) / th for i in range(n)]
    return lockin(np.array(out))


if __name__ == "__main__":
    print("SIMULATED. Lock-in amplitude recovered, as a fraction of the true amplitude (1.00 = all of it).")
    print(f"{'ADC clock error':>16} {'timer-clocked LED':>20} {'ADC-clocked LED':>18}")
    for eps in (0.0, 0.0005, 0.005, 0.02, -0.02):
        ts = [timer_scheme(eps, ph) for ph in (50e-6, 200e-6, 350e-6)]
        print(f"{eps * 100:>15.2f}% {min(ts):>+9.2f} to {max(ts):>+5.2f} {adc_scheme(eps):>+18.2f}")
    print("timer: the signal is lost or inverted, depending on how the two clocks happen to drift.")
    print("adc:   the same fraction every time. The loss is the amplifier settling after each LED edge;")
    print("       it is the same for both colours, so it cancels in the 380/350 ratio and is calibrated out.")
    print(f"ADC-clocked at 500 Hz (two conversions per LED state, rev B): {adc_scheme(0.0, conv=2):+.2f}")
