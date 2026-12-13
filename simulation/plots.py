"""Figures for fang_sim.py, drawn in the website's style.

Rules: plain-language labels, direct labels instead of legends, nothing overlapping,
the site's fonts (FANG Display, cut from Archivo, and Atkinson Hyperlegible Next) and colours, and a "simulated" tag on
every figure because every number in them comes from a simulation.
"""
import os

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib import font_manager  # noqa: E402
from matplotlib.patches import FancyBboxPatch  # noqa: E402
from matplotlib.ticker import FixedLocator, FuncFormatter, NullLocator  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(HERE, "figures")
os.makedirs(FIG, exist_ok=True)

for f in os.listdir(os.path.join(HERE, "fonts")):
    if f.endswith(".ttf"):
        font_manager.fontManager.addfont(os.path.join(HERE, "fonts", f))
DISPLAY = "FANG Display"
BODY = "Atkinson Hyperlegible Next"

PAPER, INK, INK2, RULE = "#FFFCF2", "#0E1A40", "#4A5578", "#E6DFCB"
GREEN, ORANGE, RED, BLUE, SKY, YELLOW, GREY, PALE_GREEN = (
    "#16A06A", "#E8890C", "#FF4B3E", "#1E9BF0", "#CDEFFF", "#FFD23F", "#9AA3BA", "#BFEBD5")

plt.rcParams.update({
    "figure.facecolor": PAPER, "axes.facecolor": PAPER, "savefig.facecolor": PAPER,
    "font.family": BODY, "font.size": 13, "text.color": INK,
    "axes.edgecolor": INK, "axes.linewidth": 2.4, "axes.labelcolor": INK, "axes.labelsize": 13,
    "axes.labelpad": 8, "axes.spines.top": False, "axes.spines.right": False, "axes.grid": False,
    "xtick.color": INK, "ytick.color": INK, "xtick.labelsize": 12, "ytick.labelsize": 12,
    "xtick.major.width": 2, "ytick.major.width": 2, "xtick.major.size": 6, "ytick.major.size": 6,
    "xtick.minor.size": 0, "ytick.minor.size": 0, "lines.solid_capstyle": "round", "hatch.linewidth": 1.6,
})


def heading(fig, text, sub=None, x=0.035, y=0.955):
    fig.text(x, y, text, fontfamily=DISPLAY, fontsize=21, color=INK, va="top")
    if sub:
        fig.text(x, y - 0.085, sub, fontsize=12.5, color=INK2, va="top")


def simulated(fig):
    """Small red pill in the top-right corner, level with the heading."""
    fig.text(0.985, 0.955, "  simulated  ", ha="right", va="top", fontsize=11, fontweight="bold", color="white",
             bbox=dict(boxstyle="round,pad=0.25,rounding_size=0.8", fc=RED, ec=INK, lw=1.6))


def save(fig, name):
    fig.savefig(os.path.join(FIG, name), dpi=200)
    plt.close(fig)


def tag_label(ax, x, y, text, color, ha="left", va="center", fs=13, box=True, transform=None):
    kw = dict(ha=ha, va=va, fontsize=fs, fontweight="bold", color=INK, zorder=6, transform=transform or ax.transData)
    if box:
        kw["bbox"] = dict(boxstyle="round,pad=0.32,rounding_size=0.6", fc=color, ec=INK, lw=1.8)
    return ax.text(x, y, text, **kw)


def plain_log(v):
    if v >= 1e9:
        return f"{v / 1e9:g}B"
    if v >= 1e6:
        return f"{v / 1e6:g}M"
    if v >= 1e3:
        return f"{v / 1e3:g}k"
    return f"{v:g}"


# ---------------------------------------------------------------- 1. two colours
def spectra(lam, S_fuel, S_trp, F350, F380, filt_T, frac_trp_380, frac_fuel_380):
    fig = plt.figure(figsize=(8, 4.8))
    ax = fig.add_axes([0.09, 0.17, 0.87, 0.6])
    fuel, trp = S_fuel / S_fuel.max(), S_trp / S_trp.max()
    for F, name in ((F350, "Colour 1"), (F380, "Colour 2")):
        on = F / filt_T > 0.5
        lo, hi = lam[on].min(), lam[on].max()
        ax.axvspan(lo, hi, color=SKY, zorder=0, lw=0)
        ax.text((lo + hi) / 2, 1.13, name, ha="center", va="bottom", fontsize=12.5, fontweight="bold",
                bbox=dict(boxstyle="round,pad=0.3,rounding_size=0.6", fc="white", ec=INK, lw=1.6))
    ax.fill_between(lam, fuel, color=ORANGE, alpha=0.22, lw=0, hatch="///", edgecolor=ORANGE, zorder=1)
    ax.plot(lam, fuel, color=ORANGE, lw=3, ls=(0, (6, 3)), zorder=3)
    ax.fill_between(lam, trp, color=GREEN, alpha=0.16, lw=0, zorder=2)
    ax.plot(lam, trp, color=GREEN, lw=3.2, zorder=4)
    tag_label(ax, 319, 1.04, "Jet fuel", "#FFE1B8", ha="right")
    tag_label(ax, 402, 0.55, "Microbes", "#D4F5E4", ha="left")
    ax.annotate("", xy=(380, 0.44), xytext=(412, 0.36), arrowprops=dict(arrowstyle="-|>", color=INK, lw=1.8))
    ax.text(413, 0.30, f"Microbes keep {frac_trp_380:.0%}\nof their glow here.\nFuel keeps {frac_fuel_380:.0%}.",
            fontsize=11.5, va="top", color=INK)
    ax.set_xlim(285, 450); ax.set_ylim(0, 1.3)
    ax.set_yticks([])
    ax.spines["left"].set_visible(False)
    ax.set_xlabel("Colour of the glow (wavelength in nm)")
    heading(fig, "Fuel and microbes glow in different colours", "So FANG reads two colours and subtracts the fuel's part.")
    simulated(fig)
    save(fig, "optics_spectra.png")


# ---------------------------------------------------------------- 2. detection limit
def detection(lod_elec, lod_dual, lod_single, published=1.4e3):
    pct = lambda a: np.percentile(a, [5, 50, 95])  # noqa: E731
    rows = [("Clean water", pct(lod_elec), GREEN),
            ("Tank water,\ntwo colours (FANG)", pct(lod_dual), GREEN),
            ("Tank water,\none colour", pct(lod_single), GREY)]
    fig = plt.figure(figsize=(8, 4.8))
    ax = fig.add_axes([0.25, 0.2, 0.72, 0.55])
    ys = [2, 1, 0]
    for (name, (lo, mid, hi), col), y in zip(rows, ys):
        ax.plot([lo, hi], [y, y], color=col, lw=10, solid_capstyle="round", alpha=0.45, zorder=2)
        ax.plot([mid], [y], "o", ms=15, mfc=col, mec=INK, mew=2.2, zorder=3)
        ax.text(hi * 1.6, y, f"about {plain_log(float(f'{mid:.2g}'))}", fontsize=12.5, va="center", color=INK2)
    ax.plot([published, published], [2.3, 1.7], color=INK, lw=2, zorder=4)
    ax.text(published * 1.15, 1.62, f"a published sensor: {published:,.0f}", fontsize=11, va="top", color=INK2)
    gain = np.median(lod_single) / np.median(lod_dual)
    m1, m0 = np.median(lod_dual), np.median(lod_single)
    ax.annotate("", xy=(m1, 0.5), xytext=(m0, 0.5), arrowprops=dict(arrowstyle="-|>", color=INK, lw=2.2, mutation_scale=18))
    ax.text(np.sqrt(m0 * m1), 0.42, f"{gain:.0f}× better", fontfamily=DISPLAY, fontsize=16, ha="center", va="top")
    ax.set_xscale("log"); ax.set_xlim(500, 3e10); ax.set_ylim(-0.5, 2.5)
    ax.xaxis.set_major_locator(FixedLocator([1e3, 1e5, 1e7, 1e9]))
    ax.xaxis.set_minor_locator(NullLocator())
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: plain_log(v)))
    ax.set_yticks(ys); ax.set_yticklabels([r[0] for r in rows], fontsize=12.5, fontweight="bold")
    ax.tick_params(axis="y", length=0, pad=10)
    ax.spines["left"].set_visible(False)
    ax.set_xlabel("Fewest bacteria per mL it can spot  (lower is better)")
    heading(fig, "How few bacteria FANG can spot", "Dot: typical design. Bar: 90% of 200,000 simulated designs.")
    simulated(fig)
    save(fig, "optics_lod_montecarlo.png")


# ---------------------------------------------------------------- 3. early warning
def early_warning(tt, pop, lod_strong, lod_weak, heavy, caught, trials):
    fig = plt.figure(figsize=(13, 6))
    ax = fig.add_axes([0.075, 0.14, 0.4, 0.64])
    ax.semilogy(tt, pop, color=INK, lw=3.2, zorder=4)
    lines = [(lod_weak, GREY, "FANG sees it, if slime glows weakly", "above"),
             (heavy, RED, "Heavy: tank cleaning, plane grounded", "above"),
             (lod_strong, GREEN, "FANG sees it, if slime glows strongly", "below")]
    for y_, col, txt, where in lines:
        ax.axhline(y_, color=col, lw=2.4, ls=(0, (5, 3)), zorder=2)
        ax.text(1.2, y_ * (1.45 if where == "above" else 1 / 1.45), txt, color=INK, fontsize=11.5, fontweight="bold",
                va="bottom" if where == "above" else "top", zorder=5,
                bbox=dict(boxstyle="round,pad=0.25,rounding_size=0.5", fc=PAPER, ec=col, lw=1.8))
    ax.set_xlim(0, 60); ax.set_ylim(5, 2e8)
    ax.yaxis.set_major_locator(FixedLocator([10, 1e3, 1e5, 1e7]))
    ax.yaxis.set_minor_locator(NullLocator())
    ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: plain_log(v)))
    ax.set_xlabel("Days after microbes start growing"); ax.set_ylabel("Microbes per mL of tank water")
    fig.text(0.075, 0.82, "One contamination", fontfamily=DISPLAY, fontsize=17, va="bottom")

    ax = fig.add_axes([0.6, 0.14, 0.36, 0.64])
    order = [("FANG, if slime glows strongly", "FANG, realistic biomass", GREEN, None),
             ("Kit once a month", "monthly kit", BLUE, None),
             ("Kit once a year", "annual kit", GREY, None),
             ("FANG, if slime glows weakly", "FANG, conservative", PALE_GREEN, "//")]
    for i, (label, key, col, hatch) in enumerate(order):
        y = (len(order) - 1 - i) * 1.5
        v = caught[key] * 100
        ax.barh([y], [max(v, 0.6)], height=0.6, color=col, edgecolor=INK, lw=2, hatch=hatch, zorder=3)
        ax.text(-2, y + 0.42, label, ha="left", va="bottom", fontsize=12.5, fontweight="bold")
        ax.text(max(v, 0.6) + 2, y, f"{v:.0f}%", va="center", fontfamily=DISPLAY, fontsize=17)
    ax.set_xlim(-2, 108); ax.set_ylim(-0.6, (len(order) - 1) * 1.5 + 1.0)
    ax.set_xticks([0, 25, 50, 75, 100]); ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:.0f}%"))
    ax.set_yticks([]); ax.spines["left"].set_visible(False)
    ax.set_xlabel("Caught before it turns heavy")
    fig.text(0.6, 0.82, f"Caught in time, out of {trials:,} cases", fontfamily=DISPLAY, fontsize=17, va="bottom")
    heading(fig, "The early-warning race")
    simulated(fig)
    save(fig, "growth_early_warning.png")


# ---------------------------------------------------------------- 4. water vs fuel
def water_vs_fuel(z_fresh, z_salty, z_fuel, **_):
    fig = plt.figure(figsize=(8, 4.8))
    ax = fig.add_axes([0.06, 0.2, 0.84, 0.56])
    rows = [("Salty water", z_salty, BLUE, None), ("Fresh water", z_fresh, BLUE, None), ("Jet fuel", z_fuel, ORANGE, "//")]
    base = 1e3
    for y, (name, z, col, hatch) in enumerate(rows):
        ax.barh([y], [z - base], left=base, height=0.5, color=col, edgecolor=INK, lw=2, hatch=hatch, zorder=3)
        ax.text(base * 1.1, y + 0.32, name, fontsize=13, fontweight="bold", va="bottom")
        ax.text(z * 1.5, y, f"{plain_log(float(f'{z:.2g}'))} ohms", fontsize=12.5, va="center", color=INK2)
    ax.set_xscale("log"); ax.set_xlim(base, 3e11); ax.set_ylim(-0.5, 2.85)
    ax.xaxis.set_major_locator(FixedLocator([1e3, 1e5, 1e7, 1e9, 1e11]))
    ax.xaxis.set_minor_locator(NullLocator())
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: plain_log(v)))
    ax.set_yticks([]); ax.spines["left"].set_visible(False)
    ax.set_xlabel("Resistance between the two steel pins (ohms)")
    heading(fig, "Water and jet fuel are easy to tell apart", f"At the pins, fuel resists about {round(z_fuel / z_fresh, -4):,.0f}× more than water.")
    simulated(fig)
    save(fig, "impedance_spectra.png")


# ---------------------------------------------------------------- 5. network
def network(post, bad, days_shown=15):
    n_days, n_src = post.shape
    d = np.arange(1, n_days + 1)
    fig = plt.figure(figsize=(8, 4.8))
    ax = fig.add_axes([0.14, 0.17, 0.64, 0.6])
    for j in range(n_src):
        if j != bad:
            ax.plot(d, post[:, j] * 100, color=GREY, lw=2, alpha=0.9, zorder=2)
    ax.plot(d, post[:, bad] * 100, color=RED, lw=3.6, zorder=4)
    ax.axhline(99, color=INK, lw=1.5, ls=(0, (2, 3)), zorder=1)
    k = min(days_shown, n_days) - 1
    tag_label(ax, days_shown + 0.3, post[k, bad] * 100, "The bad truck", "#FFD0CC")
    tag_label(ax, days_shown + 0.3, 6, "5 clean trucks", "#E3E6EE")
    found = int(np.argmax(post[:, bad] > 0.99)) + 1 if (post[:, bad] > 0.99).any() else None
    if found:
        ax.annotate(f"99% sure on day {found}", xy=(found, 99), xytext=(found + 2.2, 70), fontsize=12, fontweight="bold",
                    arrowprops=dict(arrowstyle="-|>", color=INK, lw=1.8))
    ax.set_xlim(1, days_shown); ax.set_ylim(0, 105)
    ax.set_yticks([0, 25, 50, 75, 100]); ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:.0f}%"))
    ax.set_xlabel("Days of FANG tests at a 40-plane airport"); ax.set_ylabel("Chance it's this truck")
    heading(fig, "The network finds the bad fuel truck", "Every cup's result points a little more at one source.")
    simulated(fig)
    save(fig, "network_source_tracing.png")


# ---------------------------------------------------------------- 6. circuits
def circuits(fz, zt, t_ms, il_mA, i_ss, settle_us):
    fig = plt.figure(figsize=(13, 5.2))
    ax = fig.add_axes([0.075, 0.17, 0.38, 0.6])
    ax.axvspan(800, 1250, color=YELLOW, alpha=0.55, lw=0, zorder=0)
    ax.loglog(fz, zt, color=INK, lw=3.2, zorder=3)
    ax.text(1.4e3, zt[0] * 0.012, "The UV light\nflashes here", fontsize=12, fontweight="bold", va="bottom")
    ax.set_xlim(1, 1e5); ax.set_ylim(zt[0] / 500, zt[0] * 4)
    ax.xaxis.set_major_locator(FixedLocator([1, 10, 100, 1e3, 1e4, 1e5]))
    ax.xaxis.set_minor_locator(NullLocator()); ax.yaxis.set_minor_locator(NullLocator())
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: plain_log(v)))
    ax.yaxis.set_major_locator(FixedLocator([1e6, 1e7, 1e8]))
    ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: plain_log(v)))
    ax.set_xlabel("Flashes per second"); ax.set_ylabel("Signal boost (volts per amp)")
    fig.text(0.075, 0.82, "The sensor amplifier keeps up", fontfamily=DISPLAY, fontsize=17, va="bottom")

    ax = fig.add_axes([0.58, 0.17, 0.38, 0.6])
    ax.plot(t_ms, il_mA, color=INK, lw=2.6, zorder=3)
    ax.axhline(i_ss, color=GREEN, lw=2, ls=(0, (5, 3)), zorder=2)
    tag_label(ax, t_ms.max() * 0.99, i_ss + 9, f"steady at {i_ss:.0f} mA", "#D4F5E4", ha="right", va="bottom")
    ax.set_ylim(-5, i_ss * 1.32); ax.set_xlim(t_ms.min(), t_ms.max())
    ax.set_xlabel("Time (milliseconds)"); ax.set_ylabel("UV light current (mA)")
    fig.text(0.58, 0.82, f"The UV light reaches full power in {settle_us:.0f} µs", fontfamily=DISPLAY, fontsize=17, va="bottom")
    heading(fig, "Circuit checks")
    simulated(fig)
    save(fig, "circuit_spice.png")


# ---------------------------------------------------------------- 7. power
def power(E_test, tests, standby_days):
    names = {"UV LED (100 mA, 9 V boost, 50% duty)": "UV light", "ESP32-S3 active, radio off": "Computer",
             "BLE result sync": "Bluetooth", "analog front end + ADC + AD5933": "Sensors", "status LED": "Status light"}
    cols = [YELLOW, BLUE, SKY, GREEN, GREY]
    fig = plt.figure(figsize=(9, 3.6))
    ax = fig.add_axes([0.04, 0.3, 0.92, 0.3])
    left = 0
    total = sum(E_test.values())
    for (k, v), col in zip(E_test.items(), cols):
        ax.barh([0], [v], left=left, color=col, edgecolor=INK, lw=2, height=0.7)
        if v / total > 0.08:
            ax.text(left + v / 2, 0, f"{names[k]}\n{v:.0f} J", ha="center", va="center", fontsize=11.5, fontweight="bold")
        left += v
    ax.set_xlim(0, total); ax.set_yticks([]); ax.spines["left"].set_visible(False)
    ax.set_xlabel("Energy for one 60-second test (joules)")
    heading(fig, f"{total:.0f} J per test: about {round(tests, -1):.0f} tests per charge",
            f"Asleep between tests, the battery lasts {standby_days:.0f} days.", y=0.95)
    simulated(fig)
    save(fig, "power_budget.png")
