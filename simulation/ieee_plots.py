"""Figures for fang_sim.py in IEEE journal style (vector PDF, Times, single-column width).

Run with:  FANG_FIGS=ieee python3 fang_sim.py
Same data and call signatures as plots.py; writes to figures-ieee/.
"""
import os

import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(HERE, "figures-ieee")
os.makedirs(FIG, exist_ok=True)

W1 = 3.45   # IEEE single column, inches
plt.rcParams.update({
    "font.family": "serif", "font.serif": ["TeX Gyre Termes", "Times New Roman", "Liberation Serif"],
    "mathtext.fontset": "stix", "font.size": 8, "axes.labelsize": 8, "xtick.labelsize": 7, "ytick.labelsize": 7,
    "legend.fontsize": 7, "legend.frameon": False, "axes.linewidth": 0.6, "lines.linewidth": 1.0,
    "xtick.direction": "in", "ytick.direction": "in", "xtick.top": True, "ytick.right": True,
    "xtick.major.width": 0.6, "ytick.major.width": 0.6, "xtick.minor.width": 0.4, "ytick.minor.width": 0.4,
    "xtick.major.size": 3, "ytick.major.size": 3, "xtick.minor.size": 1.6, "ytick.minor.size": 1.6,
    "axes.grid": True, "grid.linewidth": 0.3, "grid.color": "0.82", "grid.linestyle": "-",
    "pdf.fonttype": 42, "savefig.bbox": "tight", "savefig.pad_inches": 0.02,
    "figure.facecolor": "white", "axes.facecolor": "white",
})
K, G1, G2 = "black", "0.45", "0.7"


def save(fig, name):
    fig.savefig(os.path.join(FIG, name))
    fig.savefig(os.path.join(FIG, name.replace(".pdf", ".png")), dpi=300)
    plt.close(fig)


def spectra(lam, S_fuel, S_trp, F350, F380, filt_T, frac_trp_380, frac_fuel_380):
    fig, ax = plt.subplots(figsize=(W1, 1.95))
    for F, lab in ((F350, "350 nm"), (F380, "380 nm")):
        on = F / filt_T > 0.5
        lo, hi = lam[on].min(), lam[on].max()
        ax.axvspan(lo, hi, color="0.88", lw=0, zorder=0)
        ax.text((lo + hi) / 2, 1.04, lab, ha="center", va="bottom", fontsize=6.5)
    ax.plot(lam, S_trp / S_trp.max(), color=K, lw=1.1, label="Tryptophan (microbial)")
    ax.plot(lam, S_fuel / S_fuel.max(), color=K, lw=1.0, ls="--", label="Naphthalenes (fuel)")
    ax.set_xlim(285, 450); ax.set_ylim(0, 1.16)
    ax.set_xlabel("Emission wavelength (nm)"); ax.set_ylabel("Normalized emission")
    ax.legend(loc="center right", bbox_to_anchor=(1.0, 0.55))
    ax.grid(False)
    save(fig, "spectra.pdf")


def detection(lod_elec, lod_dual, lod_single, published=1.4e3):
    fig, ax = plt.subplots(figsize=(W1, 2.0))
    for a, lab, ls, col in ((lod_elec, "Clean water", "-", K), (lod_dual, "Fuel, two-color", "--", K),
                            (lod_single, "Fuel, one-color", ":", K)):
        x = np.sort(a); y = np.arange(1, x.size + 1) / x.size
        ax.semilogx(x, y, color=col, ls=ls, lw=1.1, label=lab)
    ax.axvline(published, color=G1, lw=0.7, ls="-.")
    ax.text(published * 1.25, 0.06, "Ref. [12]", fontsize=6.5, color=G1)
    ax.set_xlim(3e2, 3e9); ax.set_ylim(0, 1.0)
    ax.set_xlabel("Limit of detection (cells/mL)"); ax.set_ylabel("Cumulative fraction of draws")
    ax.legend(loc="center left", bbox_to_anchor=(0.19, 0.55))
    save(fig, "lod_cdf.pdf")


def early_warning(tt, pop, lod_strong, lod_weak, heavy, caught, trials):
    fig, ax = plt.subplots(figsize=(W1, 2.0))
    ax.semilogy(tt, pop, color=K, lw=1.2)
    for y, lab, ls in ((lod_weak, "FANG LOD, conservative", "--"), (heavy, "Heavy threshold", "-."),
                       (1e3, "Kit detection level", ":"), (lod_strong, "FANG LOD, biomass factor 10-100", (0, (5, 2, 1, 2)))):
        ax.axhline(y, color=G1, lw=0.8, ls=ls)
        ax.text(59, y * 1.25, lab, ha="right", va="bottom", fontsize=6.3, color="0.25")
    ax.set_xlim(0, 60); ax.set_ylim(5, 3e8)
    ax.set_xlabel("Time since onset of growth (days)"); ax.set_ylabel("Cells per mL of water")
    save(fig, "growth.pdf")


def water_vs_fuel(z_fresh, z_salty, z_fuel, f=None, zs=None, **_):
    if f is None or zs is None:
        return
    fig, ax = plt.subplots(figsize=(W1, 1.95))
    styles = [("-", "Free water, 100 µS/cm"), ("--", "Free water, 2000 µS/cm"), (":", "Jet A, 300 pS/m")]
    for (ls, lab), key in zip(styles, list(zs)[:3]):
        ax.loglog(f, zs[key], color=K, ls=ls, lw=1.1, label=lab)
    ax.axhline(3e6, color=G1, lw=0.8, ls="-.")
    ax.text(f.min() * 1.4, 3e6 * 1.5, "3 MΩ threshold", fontsize=6.5, color="0.25")
    ax.axvline(1e3, color=G2, lw=0.6)
    ax.set_ylim(1e3, 1e13)
    ax.set_xlabel("Frequency (Hz)"); ax.set_ylabel(r"$|Z|$ ($\Omega$)")
    ax.legend(loc="upper right")
    save(fig, "impedance.pdf")


def network(post, bad, days_shown=15):
    n_days, n_src = post.shape
    d = np.arange(1, n_days + 1)
    fig, ax = plt.subplots(figsize=(W1, 1.85))
    for j in range(n_src):
        if j != bad:
            ax.plot(d, post[:, j], color=G2, lw=0.8)
    ax.plot(d, post[:, bad], color=K, lw=1.3, marker="o", ms=2.2, label="Contaminated source")
    ax.plot([], [], color=G2, lw=0.8, label="Other sources (5)")
    ax.axhline(0.99, color=G1, lw=0.6, ls=":")
    ax.set_xlim(1, days_shown); ax.set_ylim(0, 1.02)
    ax.set_xlabel("Day"); ax.set_ylabel("Posterior probability")
    ax.legend(loc="center right")
    save(fig, "network.pdf")


def circuits(fz, zt, t_ms, il_mA, i_ss, settle_us):
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(W1, 3.3))
    a1.loglog(fz, zt, color=K, lw=1.1)
    a1.axvline(5e2, color=G1, lw=0.7, ls="--")
    a1.text(5.8e2, zt[0] / 60, "500 Hz chop", fontsize=6.5, color="0.25")
    a1.set_xlim(1, 1e5); a1.set_ylim(zt[0] / 300, zt[0] * 3)
    a1.set_xlabel("Frequency (Hz)"); a1.set_ylabel(r"Transimpedance ($\Omega$)")
    a1.set_title("(a)", fontsize=8, loc="left", pad=3)
    a2.plot(t_ms, il_mA, color=K, lw=0.9)
    a2.axhline(i_ss, color=G1, lw=0.6, ls=":")
    a2.set_xlim(t_ms.min(), t_ms.max()); a2.set_ylim(-5, i_ss * 1.2)
    a2.set_xlabel("Time (ms)"); a2.set_ylabel("LED current (mA)")
    a2.set_title("(b)", fontsize=8, loc="left", pad=3)
    fig.tight_layout(h_pad=0.8)
    save(fig, "circuits.pdf")


def power(E_test, tests, standby_days):
    pass   # reported as a table in the paper
