"""
FANG main board, rev A: the single source of truth.

Every component, its library symbol, footprint, part number, estimated price,
pin-to-net map and the reason it was chosen lives here. The schematic generator
(gen_schematic.py), the PCB generator (gen_pcb.py), the BOM and the netlist check
(check_netlist.py) all read this file, so the schematic, board and BOM can't drift
apart.

Prices are distributor estimates in USD (qty 1 / qty 1k). They must be re-quoted
before ordering. Pinouts of parts marked VERIFY must be checked against the
manufacturer datasheet before fabrication.
"""
from dataclasses import dataclass, field
from typing import Dict, Optional

NC = None  # pin intentionally not connected (gets a no-connect flag)


@dataclass
class Part:
    ref: str
    lib: str            # KiCad symbol library nickname ("FANG" = our custom lib)
    sym: str            # symbol name
    value: str
    fp: str             # "Library:Footprint"
    pins: Dict[str, Optional[str]]  # pin number -> net name (None = no connect)
    block: str
    mpn: str = ""
    mfr: str = ""
    p1: float = 0.0     # USD, qty 1
    p1k: float = 0.0    # USD, qty 1000
    why: str = ""
    dnp: bool = False


PARTS: list[Part] = []


def add(*a, **k):
    p = Part(*a, **k)
    assert p.ref not in {q.ref for q in PARTS}, p.ref
    PARTS.append(p)
    return p


# ---- passive helpers -------------------------------------------------------
FP_R = {"0402": "Resistor_SMD:R_0402_1005Metric", "0603": "Resistor_SMD:R_0603_1608Metric",
        "0805": "Resistor_SMD:R_0805_2012Metric", "1206": "Resistor_SMD:R_1206_3216Metric"}
FP_C = {"0402": "Capacitor_SMD:C_0402_1005Metric", "0603": "Capacitor_SMD:C_0603_1608Metric",
        "0805": "Capacitor_SMD:C_0805_2012Metric", "1206": "Capacitor_SMD:C_1206_3216Metric"}


def R(ref, value, n1, n2, block, size="0603", mpn="", p1=0.02, p1k=0.002, why=""):
    return add(ref, "Device", "R", value, FP_R[size], {"1": n1, "2": n2}, block,
               mpn=mpn or f"{value} 1% {size} thick film", mfr=("Yageo" if not mpn else ""),
               p1=p1, p1k=p1k, why=why)


def C(ref, value, n1, n2, block, size="0603", mpn="", p1=0.03, p1k=0.004, why=""):
    return add(ref, "Device", "C", value, FP_C[size], {"1": n1, "2": n2}, block,
               mpn=mpn or f"{value} X7R/X5R {size} MLCC", mfr=("Samsung/Murata" if not mpn else ""),
               p1=p1, p1k=p1k, why=why)


# ============================================================================
# 1. POWER: USB-C in, Li-ion charger, load sharing, two 3.3 V rails
# ============================================================================
add("J1", "Connector", "USB_C_Receptacle_USB2.0_14P", "USB-C",
    "Connector_USB:USB_C_Receptacle_HRO_TYPE-C-31-M-12",
    {"A1": "GND", "A12": "GND", "B1": "GND", "B12": "GND",
     "A4": "VBUS_C", "A9": "VBUS_C", "B4": "VBUS_C", "B9": "VBUS_C",
     "A5": "CC1", "B5": "CC2", "A6": "USB_DP", "B6": "USB_DP", "A7": "USB_DN", "B7": "USB_DN",
     "S1": "GND"}, "power", mpn="TYPE-C-31-M-12", mfr="Korean Hroparts", p1=0.50, p1k=0.20,
    why="USB-C is what every phone charger has; a pilot can top it up anywhere. Also carries native USB for firmware updates and data download.")
R("R1", "5.1k", "CC1", "GND", "power", why="USB-C sink identification: 5.1k on CC1/CC2 lets a C-to-C charger supply 5 V.")
R("R2", "5.1k", "CC2", "GND", "power", why="Second CC pull-down (cable can be inserted either way).")
add("F1", "Device", "Polyfuse", "0.5A", "Fuse:Fuse_1206_3216Metric", {"1": "VBUS_C", "2": "VBUS"}, "power",
    mpn="0ZCJ0050AF2E", mfr="Bel Fuse", p1=0.20, p1k=0.05,
    why="Resettable fuse: a shorted cable or damaged board can't overheat a device that lives next to fuel.")
add("U1", "Power_Protection", "USBLC6-2SC6", "USBLC6-2SC6", "Package_TO_SOT_SMD:SOT-23-6",
    {"1": "USB_DP", "6": "USB_DP", "3": "USB_DN", "4": "USB_DN", "5": "VBUS", "2": "GND"}, "power",
    mpn="USBLC6-2SC6", mfr="STMicroelectronics", p1=0.45, p1k=0.12,
    why="ESD clamp on USB data and VBUS. Flight lines are dry and static-heavy; this protects the ESP32's USB pins.")
add("U2", "Battery_Management", "MCP73831-2-OT", "MCP73831", "Package_TO_SOT_SMD:SOT-23-5",
    {"1": "CHG_STAT", "2": "GND", "3": "VBAT", "4": "VBUS", "5": "CHG_PROG"}, "power",
    mpn="MCP73831T-2ACI/OT", mfr="Microchip", p1=0.75, p1k=0.45,
    why="Single-cell Li-ion/LiPo linear charger: tiny, no inductor, 4.2 V termination. Linear is fine at 250 mA.")
R("R3", "4.02k", "CHG_PROG", "GND", "power", why="Sets charge current: I = 1000 V / 4.02 kOhm = 249 mA (0.5C for the 500 mAh cell, gentle for cycle life).")
R("R4", "10k", "CHG_STAT", "+3V3", "power", why="Pull-up so the MCU can read charge status (low = charging).")
C("C1", "4.7uF", "VBUS", "GND", "power", size="0805", why="Charger input decoupling (MCP73831 datasheet: 4.7 uF).")
C("C2", "4.7uF", "VBAT", "GND", "power", size="0805", why="Charger output / battery decoupling (datasheet: 4.7 uF).")
add("J2", "Connector_Generic", "Conn_01x02", "LiPo 1S 500mAh",
    "Connector_JST:JST_PH_S2B-PH-SM4-TB_1x02-1MP_P2.00mm_Horizontal", {"1": "VBAT", "2": "GND"}, "power",
    mpn="S2B-PH-SM4-TB(LF)(SN)", mfr="JST", p1=0.40, p1k=0.15,
    why="Standard JST-PH battery connector; the cell sits in a sealed pocket of the enclosure, away from the fuel path.")
add("D1", "Device", "D_Schottky", "SS14", "Diode_SMD:D_SMA", {"1": "VSYS", "2": "VBUS"}, "power",
    mpn="SS14", mfr="onsemi", p1=0.15, p1k=0.03,
    why="Load sharing: when USB is plugged in the system runs from USB through this diode, so the charger sees a clean battery.")
add("Q1", "Device", "Q_PMOS_GSD", "AO3401A", "Package_TO_SOT_SMD:SOT-23", {"1": "VBUS", "2": "VSYS", "3": "VBAT"}, "power",
    mpn="AO3401A", mfr="Alpha & Omega", p1=0.15, p1k=0.03,
    why="Load-sharing switch: ON (battery powers the system) when USB is absent, OFF when USB is present. Classic, proven circuit.")
R("R5", "100k", "VBUS", "GND", "power", why="Pulls Q1's gate low when USB is unplugged so the battery takes over instantly.")
C("C3", "10uF", "VSYS", "GND", "power", size="0805", why="Bulk capacitance on the system rail for ESP32 radio bursts.")
add("U3", "Regulator_Linear", "AP2112K-3.3", "AP2112K-3.3", "Package_TO_SOT_SMD:SOT-23-5",
    {"1": "VSYS", "2": "GND", "3": "VSYS", "4": NC, "5": "+3V3"}, "power",
    mpn="AP2112K-3.3TRG1", mfr="Diodes Inc", p1=0.45, p1k=0.12,
    why="Digital 3.3 V rail, 600 mA: covers the ESP32-S3's 350 mA Wi-Fi peaks with margin, 250 mV dropout so the battery is usable down to ~3.6 V.")
C("C4", "1uF", "VSYS", "GND", "power", why="LDO input cap (datasheet).")
C("C5", "10uF", "+3V3", "GND", "power", size="0805", why="LDO output cap, sized for ESP32 transmit bursts.")
add("U4", "Regulator_Linear", "LP5907MFX-3.3", "LP5907-3.3", "Package_TO_SOT_SMD:SOT-23-5",
    {"1": "VSYS", "2": "GND", "3": "AFE_EN", "4": NC, "5": "+3V3A"}, "power",
    mpn="LP5907MFX-3.3/NOPB", mfr="Texas Instruments", p1=0.60, p1k=0.25,
    why="Separate ultra-low-noise (6.5 uVrms) analog rail for the photodiode amplifiers, ADC and impedance chip; switched off between tests to save battery.")
R("R6", "100k", "AFE_EN", "GND", "power", why="Keeps the analog rail (and therefore the UV LED driver) OFF unless firmware actively enables it.")
C("C6", "1uF", "VSYS", "GND", "power", why="LP5907 input cap.")
C("C7", "1uF", "+3V3A", "GND", "power", why="LP5907 output cap (datasheet: 1 uF ceramic).")
R("R7", "1M", "VBAT", "VBAT_SENSE", "power", why="Battery-voltage divider, top. 1 MOhm + 1 MOhm draws only 2 uA.")
R("R8", "1M", "VBAT_SENSE", "GND", "power", why="Battery-voltage divider, bottom: 4.2 V becomes 2.1 V, inside the ESP32 ADC's range.")
C("C8", "100nF", "VBAT_SENSE", "GND", "power", why="Gives the high-impedance divider a low source impedance for the ADC sample.")

# ============================================================================
# 2. UV LED DRIVER: 9 V boost + precision op-amp current sink, pulsed for lock-in
# ============================================================================
add("U5", "Regulator_Switching", "MT3608", "MT3608", "Package_TO_SOT_SMD:SOT-23-6",
    {"1": "SW_BOOST", "2": "GND", "3": "FB_BOOST", "4": "LED_PWR_EN", "5": "VSYS", "6": NC}, "led",
    mpn="MT3608", mfr="Aerosemi", p1=0.30, p1k=0.08,
    why="Boosts the 3.6-4.2 V battery to 9 V. A 280 nm UV-C LED needs ~6-7 V forward voltage, more than a single cell can give.")
add("L1", "Device", "L", "22uH", "Inductor_SMD:L_Taiyo-Yuden_NR-40xx", {"1": "VSYS", "2": "SW_BOOST"}, "led",
    mpn="NR4018T220M", mfr="Taiyo Yuden", p1=0.35, p1k=0.10,
    why="Boost inductor; 22 uH is the MT3608 reference value for this input/output range.")
add("D2", "Device", "D_Schottky", "SS34", "Diode_SMD:D_SMA", {"1": "VLED", "2": "SW_BOOST"}, "led",
    mpn="SS34", mfr="onsemi", p1=0.20, p1k=0.04, why="Boost rectifier; Schottky for low loss at 1.2 MHz switching.")
R("R9", "140k", "VLED", "FB_BOOST", "led", why="Boost feedback, top: Vout = 0.6 V x (1 + 140k/10k) = 9.0 V.")
R("R10", "10k", "FB_BOOST", "GND", "led", why="Boost feedback, bottom.")
R("R11", "100k", "LED_PWR_EN", "GND", "led", why="Boost defaults OFF: no 9 V exists on the board unless firmware asks for it (UV safety).")
C("C9", "10uF", "VSYS", "GND", "led", size="0805", why="Boost input cap.")
C("C10", "22uF", "VLED", "GND", "led", size="1206", mpn="22uF 25V X5R 1206 MLCC",
  why="Boost output cap; 25 V rating keeps capacitance up at 9 V bias.")
add("D3", "Device", "LED", "UV-C 280nm", "FANG:LED_UVC_3535", {"1": "LED_K", "2": "VLED"}, "optics",
    mpn="SU CULCN1.VC", mfr="ams OSRAM", p1=11.50, p1k=6.50,
    why="280 nm UV-C LED (13.5 mW typ.). 280 nm sits on tryptophan's absorption peak: every bacterium and fungus contains it, Jet A does not emit at 350 nm. This is the core of the sensor.")
add("U6", "Amplifier_Operational", "OPA2333xxD", "OPA2333", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm",
    {"3": "ISET", "2": "ISNS_FB", "1": "GATE_DRV",            # A: LED current regulator
     "5": "EXC_AC", "6": "EXC_BUF", "7": "EXC_BUF",           # B: impedance excitation buffer
     "4": "GND", "8": "+3V3A"}, "led",
    mpn="OPA2333AIDR", mfr="Texas Instruments", p1=3.40, p1k=1.80,
    why="Zero-drift op-amp (10 uV max offset). Half A makes the LED current exact (offset adds <0.002% error at 0.5 V); half B buffers the impedance excitation.")
add("Q2", "Device", "Q_NMOS_GSD", "AO3400A", "Package_TO_SOT_SMD:SOT-23", {"1": "LED_GATE", "2": "ISENSE", "3": "LED_K"}, "led",
    mpn="AO3400A", mfr="Alpha & Omega", p1=0.15, p1k=0.03,
    why="Pass transistor for the current sink; logic-level, low gate charge so the 1 kHz pulses have clean edges.")
R("R12", "4.99", "ISENSE", "GND", "led", size="0805", mpn="ERJ-6ENF4R99V (1%, 0805)", p1=0.10, p1k=0.02,
  why="Sense resistor: 0.5 V / 4.99 Ohm = 100 mA LED current. 1% part means every FANG drives its LED the same way.")
R("R13", "100", "GATE_DRV", "LED_GATE", "led", why="Gate resistor: isolates the op-amp from MOSFET gate capacitance (stability).")
R("R14", "1k", "ISENSE", "ISNS_FB", "led", why="Feedback resistor of the current loop's compensation network.")
C("C11", "1nF", "GATE_DRV", "ISNS_FB", "led", size="0603", mpn="1nF C0G 0603 MLCC",
  why="Integrator cap: with R14 it rolls off the loop so the sink does not ring on each pulse edge.")
R("R15", "56k", "+3V3A", "VSET_HI", "led", why="Setpoint divider top: 3.3 V x 10k/66k = 0.50 V -> 100 mA.")
R("R16", "10k", "VSET_HI", "GND", "led", why="Setpoint divider bottom.")
C("C12", "100nF", "VSET_HI", "GND", "led", why="Filters setpoint noise so LED current noise stays far below shot noise.")
add("U12", "Analog_Switch", "TS5A3159DCK", "TS5A3159", "Package_TO_SOT_SMD:SOT-363_SC-70-6",
    {"1": "VSET_HI", "3": "GND", "4": "ISET", "6": "LED_PULSE", "2": "GND", "5": "+3V3A"}, "led",
    mpn="TS5A3159DCKR", mfr="Texas Instruments", p1=0.80, p1k=0.35,
    why="Chops the setpoint between 0.5 V and 0 V under firmware control, so the LED is square-wave modulated for lock-in detection (rejects sunlight and 50/60 Hz).")
C("C13", "1nF", "ISET", "GND", "led", size="0603", mpn="1nF C0G 0603 MLCC", why="Softens setpoint edges (switch charge injection).")

# ============================================================================
# 3. OPTICAL FRONT END: two photodiodes, dual transimpedance amp, 24-bit ADC
# ============================================================================
add("D4", "Device", "D_Photo", "S1336-5BQ", "Package_TO_SOT_THT:TO-39-2_Window",
    {"1": "TIA_SIG_IN", "2": "VBIAS"}, "optics", mpn="S1336-5BQ", mfr="Hamamatsu", p1=38.00, p1k=24.00,
    why="Signal photodiode behind the 350 nm filter. UV-enhanced silicon with a quartz window (190-1100 nm) and a large 5.7 mm2 area to catch as much tryptophan fluorescence as possible. VERIFY pinout.")
add("D5", "Device", "D_Photo", "GUVA-S12SD", "FANG:GUVA-S12SD", {"1": "TIA_REF_IN", "2": "VBIAS"}, "optics",
    mpn="GUVA-S12SD", mfr="Genicom", p1=4.50, p1k=1.60,
    why="Reference photodiode watching the LED directly. Every reading is the ratio signal/reference, so LED ageing and temperature drift cancel. GaN is visible-blind (240-370 nm), so it only sees UV. VERIFY pinout.")
add("U7", "Amplifier_Operational", "OPA2376xxD", "OPA2376", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm",
    {"3": "VBIAS", "2": "TIA_SIG_IN", "1": "PD_SIG",
     "5": "VBIAS", "6": "TIA_REF_IN", "7": "PD_REF",
     "4": "GND", "8": "+3V3A"}, "optics", mpn="OPA2376AIDR", mfr="Texas Instruments", p1=3.10, p1k=1.60,
    why="Dual transimpedance amplifier: 0.2 pA input bias (negligible next to the picoamp signal), 7.5 nV/rtHz noise, rail-to-rail on 3.3 V.")
R("R17", "100M", "TIA_SIG_IN", "PD_SIG", "optics", size="1206", mpn="HVC1206T1007FET (100M 1%)", p1=1.10, p1k=0.35,
  why="Signal TIA gain: 100 MOhm turns 1 pA of fluorescence photocurrent into 100 uV. Its thermal noise sets the floor, see simulation/optics.")
C("C14", "1pF", "TIA_SIG_IN", "PD_SIG", "optics", size="0603", mpn="1pF C0G 0603 MLCC",
  why="TIA feedback cap: keeps the 100 MOhm stage stable with the photodiode's 65 pF and sets a 1.6 kHz bandwidth, above the lock-in tone (500 Hz in rev B firmware; rev A chopped at 1 kHz and lost 38% of the signal to settling).")
R("R18", "1M", "TIA_REF_IN", "PD_REF", "optics", why="Reference TIA gain: the reference diode sees the LED directly (much brighter), so 1 MOhm is enough.")
C("C15", "10pF", "TIA_REF_IN", "PD_REF", "optics", mpn="10pF C0G 0603 MLCC", why="Reference TIA feedback cap (16 kHz bandwidth).")
R("R19", "150k", "+3V3A", "VBIAS_DIV", "optics", why="Bias divider top: 3.3 V x 10k/160k = 0.21 V keeps all three TIA outputs off the ground rail.")
R("R20", "10k", "VBIAS_DIV", "GND", "optics", why="Bias divider bottom. Photodiodes see 0 V bias (photovoltaic mode): lowest dark current and noise.")
C("C16", "1uF", "VBIAS_DIV", "GND", "optics", why="Filters the bias divider before the buffer.")
R("R21", "1k", "PD_SIG", "ADC_SIG", "optics", why="Anti-alias filter, signal channel (with C17: 16 kHz corner).")
C("C17", "10nF", "ADC_SIG", "GND", "optics", mpn="10nF C0G 0603 MLCC", why="Anti-alias / ADC kickback cap, signal channel.")
R("R22", "1k", "PD_REF", "ADC_REF", "optics", why="Anti-alias filter, reference channel.")
C("C18", "10nF", "ADC_REF", "GND", "optics", mpn="10nF C0G 0603 MLCC", why="Anti-alias / ADC kickback cap, reference channel.")
add("U8", "Analog_ADC", "ADS1220xPW", "ADS1220", "Package_SO:TSSOP-16_4.4x5mm_P0.65mm",
    {"1": "SPI_SCK", "2": "ADC_CS", "3": "GND", "4": "GND", "5": "GND",
     "6": "ADC_380", "7": "ADC_REF", "8": "GND", "9": "GND", "10": "VBIAS", "11": "ADC_SIG",
     "12": "+3V3A", "13": "+3V3", "14": "ADC_DRDY", "15": "SPI_MISO", "16": "SPI_MOSI"}, "optics",
    mpn="ADS1220IPWR", mfr="Texas Instruments", p1=4.80, p1k=2.90,
    why="24-bit delta-sigma ADC with a programmable gain amplifier (up to 128x) and internal reference. Reads both fluorescence colours (350 nm, 380 nm) and the LED reference, all against the same bias.")
C("C19", "100nF", "+3V3A", "GND", "optics", why="ADS1220 AVDD decoupling.")
C("C20", "1uF", "+3V3A", "GND", "optics", why="ADS1220 AVDD bulk decoupling.")
C("C21", "100nF", "+3V3", "GND", "optics", why="ADS1220 DVDD decoupling.")
add("D7", "Device", "D_Photo", "S1336-18BQ", "Package_TO_SOT_THT:TO-18-2_Window",
    {"1": "TIA_380_IN", "2": "VBIAS"}, "optics", mpn="S1336-18BQ", mfr="Hamamatsu", p1=26.00, p1k=4.00,
    why="Second-colour photodiode behind a 380 nm filter. Jet A's naphthalenes fluoresce at 320-340 nm, on top of tryptophan; at 380 nm bacteria still glow but naphthalene almost doesn't. Two colours let the firmware subtract the fuel (spectral unmixing). Volume price assumes an SMD UV-Si die. VERIFY pinout.")
add("U14", "Amplifier_Operational", "OPA2376xxD", "OPA2376", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm",
    {"3": "VBIAS", "2": "TIA_380_IN", "1": "PD_380",
     "5": "VBIAS_DIV", "6": "VBIAS", "7": "VBIAS",
     "4": "GND", "8": "+3V3A"}, "optics", mpn="OPA2376AIDR", mfr="Texas Instruments", p1=3.10, p1k=1.60,
    why="Half A: transimpedance amp for the 380 nm channel (identical to the 350 nm one, so the two colours match). Half B: buffers the 0.21 V bias so all three photodiode channels and the ADC share one stiff reference.")
R("R35", "100M", "TIA_380_IN", "PD_380", "optics", size="1206", mpn="HVC1206T1007FET (100M 1%)", p1=1.10, p1k=0.35,
  why="380 nm TIA gain, same as the 350 nm channel so the colour ratio needs no gain correction.")
C("C32", "1pF", "TIA_380_IN", "PD_380", "optics", mpn="1pF C0G 0603 MLCC", why="380 nm TIA feedback cap (stability, 1.6 kHz bandwidth).")
R("R36", "1k", "PD_380", "ADC_380", "optics", why="Anti-alias filter, 380 nm channel.")
C("C33", "10nF", "ADC_380", "GND", "optics", mpn="10nF C0G 0603 MLCC", why="Anti-alias / ADC kickback cap, 380 nm channel.")
C("C34", "100nF", "VBIAS", "GND", "optics", why="Local decoupling of the buffered bias at the TIA inputs.")
R("R37", "10k", "ISENSE", "ISENSE_MON", "led", why="Lets the ESP32's own ADC watch the LED current every pulse: a dim or dead LED is caught before it can report a false 'clean'.")
C("C35", "100nF", "ISENSE_MON", "GND", "led", why="Averages the pulsed sense voltage for the ESP32 ADC.")


# ============================================================================
# 4. IMPEDANCE: AD5933 network analyser + biased excitation, two 316L electrodes
# ============================================================================
add("U9", "FANG", "AD5933", "AD5933", "Package_SO:SSOP-16_5.3x6.2mm_P0.65mm",
    {"1": NC, "2": NC, "3": NC, "4": "AD_RFB", "5": "AD_VIN", "6": "AD_VOUT", "7": NC,
     "8": "AD_MCLK", "9": "+3V3A", "10": "+3V3A", "11": "+3V3A", "12": "GND", "13": "GND", "14": "GND",
     "15": "AD_SDA", "16": "AD_SCL"}, "impedance",
    mpn="AD5933YRSZ", mfr="Analog Devices", p1=18.50, p1k=10.90,
    why="Impedance network analyser on a chip (sine generator + 12-bit DFT). Measures the free-water layer between two electrodes: water is ~40x more conductive and 40x higher permittivity than Jet A. That is FANG's second, independent signal.")
C("C22", "100nF", "+3V3A", "GND", "impedance", why="AD5933 AVDD decoupling.")
C("C23", "100nF", "+3V3A", "GND", "impedance", why="AD5933 DVDD decoupling.")
C("C24", "1uF", "AD_VOUT", "EXC_AC", "impedance", why="AC-couples the excitation so the electrodes see zero DC: no electrolysis, no electrode corrosion.")
R("R23", "100k", "EXC_AC", "VMID", "impedance", why="Re-biases the AC-coupled excitation to mid-supply, matching the AD5933 receive stage (ADI CN-0217 method).")
R("R24", "100k", "+3V3A", "VMID", "impedance", why="Mid-supply divider top.")
R("R25", "100k", "VMID", "GND", "impedance", why="Mid-supply divider bottom.")
C("C25", "1uF", "VMID", "GND", "impedance", why="Mid-supply reference filter.")
R("R26", "100", "EXC_BUF", "ELEC_A", "impedance", why="Series protection between the buffer and the electrode (limits current if the electrode is shorted).")
R("R27", "100k", "AD_VIN", "AD_RFB", "impedance", why="AD5933 gain resistor, sized for the kOhm-range impedance of a free-water film across the electrodes.")
R("R28", "4.7k", "AD_SDA", "+3V3A", "impedance", why="I2C pull-up for the AD5933 bus (on the switchable rail, so nothing back-powers the chip when it is off).")
R("R29", "4.7k", "AD_SCL", "+3V3A", "impedance", why="I2C pull-up.")
add("J3", "Connector_Generic", "Conn_01x02", "Electrodes", "FANG:Pogo_Pads_2P_P6mm",
    {"1": "ELEC_A", "2": "AD_VIN"}, "impedance", mpn="Gold pads; mates with 316L electrode pins", mfr="-", p1=0.0, p1k=0.0,
    why="Spring contacts to two 316L stainless electrode pins moulded through the cup floor. The board never touches fuel.")

# ============================================================================
# 5. MCU, SENSORS, USER INTERFACE
# ============================================================================
add("U10", "RF_Module", "ESP32-S3-WROOM-1", "ESP32-S3-WROOM-1-N8R2", "FANG:ESP32-S3-WROOM-1_EdgeAntenna",
    {"1": "GND", "2": "+3V3", "3": "EN", "4": "LED_PULSE", "5": "LED_PWR_EN", "6": "RGB_DIN", "7": "BTN",
     "8": "ACC_INT", "9": "TMP_ALERT", "10": "AFE_EN", "11": "AD_MCLK", "12": "I2C_SDA", "13": "USB_DN",
     "14": "USB_DP", "15": "ISENSE_MON", "16": NC, "17": "I2C_SCL", "18": "ADC_CS", "19": "SPI_MOSI", "20": "SPI_SCK",
     "21": "SPI_MISO", "22": "ADC_DRDY", "23": "AD_SDA", "24": "AD_SCL", "25": NC, "26": NC, "27": "BOOT",
     "28": NC, "29": NC, "30": NC, "31": NC, "32": NC, "33": NC, "34": NC, "35": NC,
     "36": "U0RXD", "37": "U0TXD", "38": "CHG_STAT", "39": "VBAT_SENSE", "40": "GND", "41": "GND"}, "mcu",
    mpn="ESP32-S3-WROOM-1-N8R2", mfr="Espressif", p1=4.50, p1k=3.20,
    why="Pre-certified (FCC/CE) Wi-Fi + Bluetooth LE module with native USB. Pre-certification avoids a $10k+ radio approval. BLE sends results to the pilot's phone; Wi-Fi syncs the FANG Network when back at base.")
R("R30", "10k", "EN", "+3V3", "mcu", why="ESP32 enable pull-up.")
C("C26", "1uF", "EN", "GND", "mcu", why="Power-on reset delay for the ESP32 (Espressif reference design).")
C("C27", "10uF", "+3V3", "GND", "mcu", size="0805", why="ESP32 bulk decoupling (Espressif: 10 uF + 0.1 uF at the 3V3 pin).")
C("C28", "100nF", "+3V3", "GND", "mcu", why="ESP32 high-frequency decoupling.")
add("SW1", "Switch", "SW_Push", "BOOT", "Button_Switch_SMD:SW_SPST_PTS810", {"1": "BOOT", "2": "GND"}, "mcu",
    mpn="PTS810SJM250SMTRLFS", mfr="C&K", p1=0.30, p1k=0.10, why="Holds IO0 low at reset to enter the USB bootloader (field-recoverable firmware).")
R("R31", "10k", "BOOT", "+3V3", "mcu", why="IO0 strap pull-up: normal boot by default.")
add("SW2", "Switch", "SW_Push", "TEST", "Button_Switch_SMD:SW_SPST_PTS810", {"1": "BTN", "2": "GND"}, "ui",
    mpn="PTS810SJM250SMTRLFS", mfr="C&K", p1=0.30, p1k=0.10,
    why="The one button a pilot presses: start test. One button, one light, no menus: usable with gloves in the rain.")
add("D6", "LED", "SK6812MINI", "SK6812MINI-E", "LED_SMD:LED_SK6812MINI_PLCC4_3.5x3.5mm_P1.75mm",
    {"1": NC, "2": "GND", "3": "RGB_DIN", "4": "VSYS"}, "ui", mpn="SK6812MINI-E", mfr="Opsco", p1=0.20, p1k=0.06,
    why="The answer: green = fuel clean, red = contamination, amber = re-test. Visible through a light pipe in the cup rim.")
C("C29", "100nF", "VSYS", "GND", "ui", why="SK6812 decoupling.")
add("U11", "Sensor_Temperature", "TMP117xxDRV", "TMP117", "Package_SON:WSON-6-1EP_2x2mm_P0.65mm_EP1x1.6mm",
    {"1": "I2C_SCL", "2": "GND", "3": "TMP_ALERT", "4": "GND", "5": "+3V3", "6": "I2C_SDA"}, "sensors",
    mpn="TMP117AIDRVR", mfr="Texas Instruments", p1=2.90, p1k=1.60,
    why="+/-0.1 C temperature sensor under the sample floor. Fluorescence quantum yield and conductivity both shift with temperature; FANG corrects for it.")
C("C30", "100nF", "+3V3", "GND", "sensors", why="TMP117 decoupling.")
R("R32", "10k", "TMP_ALERT", "+3V3", "sensors", why="TMP117 ALERT is open-drain: pull-up.")
add("U13", "Sensor_Motion", "LIS3DH", "LIS3DH", "Package_LGA:LGA-16_3x3mm_P0.5mm",
    {"1": "+3V3", "2": NC, "3": NC, "4": "I2C_SCL", "5": "GND", "6": "I2C_SDA", "7": "GND", "8": "+3V3",
     "9": NC, "10": "GND", "11": "ACC_INT", "12": "GND", "13": NC, "14": "+3V3", "15": NC, "16": NC}, "sensors",
    mpn="LIS3DHTR", mfr="STMicroelectronics", p1=1.60, p1k=0.80,
    why="Accelerometer: (1) UV interlock, the LED only fires when the cup is upright and still; (2) times the 60 s settling; (3) logs drops so a damaged unit flags itself.")
C("C31", "100nF", "+3V3", "GND", "sensors", why="LIS3DH decoupling.")
R("R33", "4.7k", "I2C_SDA", "+3V3", "sensors", why="I2C pull-up, sensor bus.")
R("R34", "4.7k", "I2C_SCL", "+3V3", "sensors", why="I2C pull-up, sensor bus.")

# test points for bring-up and the bench validation plan
for i, (net, why) in enumerate([("VBAT", "battery"), ("+3V3", "digital rail"), ("+3V3A", "analog rail"),
                                 ("VLED", "LED boost output"), ("ISENSE", "LED current (V/4.99 Ohm)"),
                                 ("PD_SIG", "350 nm TIA output"), ("PD_REF", "reference TIA output"), ("PD_380", "380 nm TIA output"),
                                 ("GND", "ground"), ("U0TXD", "debug UART TX"), ("U0RXD", "debug UART RX")], start=1):
    add(f"TP{i}", "Connector", "TestPoint", net, "TestPoint:TestPoint_Pad_D1.5mm", {"1": net}, "test",
        mpn="test pad", mfr="-", why=f"Probe point: {why}. Used in the bench test plan (design/bench-test-plan.md).")

for i in range(1, 4):
    add(f"H{i}", "Mechanical", "MountingHole", "M2.5", "MountingHole:MountingHole_2.7mm_M2.5", {}, "mech",
        mpn="M2.5 mounting hole", mfr="-", why="Screws the board to the sensor floor so the optics stay aligned with the quartz window.")

# ---------------------------------------------------------------------------
# Off-board items: they're not on the PCB but are part of the device BOM
# ---------------------------------------------------------------------------
OFFBOARD = [
    # (item, mpn/spec, qty, p1, p1k, why)
    ("350 nm bandpass filter, 12.5 mm, OD4 blocking", "Edmund Optics 350 nm CWL 10 nm FWHM (hard coated)", 1, 175.00, 18.00,
     "Passes tryptophan emission (~350 nm), blocks the 280 nm excitation by 10,000x. At volume, a custom-coated 6 mm filter replaces the catalogue part."),
    ("380 nm bandpass filter, 8 mm, OD4 blocking", "380 nm CWL 10 nm FWHM hard-coated, 8 mm (cut from stock / custom)", 1, 150.00, 15.00,
     "Second fluorescence colour. Lets FANG separate bacterial tryptophan from the naphthalene glow of Jet A."),
    ("Fused-silica window, 20 mm x 1.5 mm", "UV-grade fused silica (JGS1)", 1, 28.00, 4.00,
     "UV-transparent floor of the sample sump: ordinary glass and plastics absorb 280 nm."),
    ("Cup body + sensor floor (prototype MJF PA12; production injection-moulded POM)", "see mechanical/", 1, 18.00, 2.50,
     "Fuel-resistant body. POM (acetal) and PA12 are both used in fuel-system parts."),
    ("Li-ion pouch cell 500 mAh, 1S, PCM protected", "503035 LiPo w/ PCM, JST-PH", 1, 6.00, 1.80, "Weeks of daily tests per charge (see simulation/power)."),
    ("316L stainless electrode pins, 2 pcs", "316L pin 1.5 mm x 12 mm", 2, 2.00, 0.15, "Fuel- and water-proof electrodes for the impedance measurement."),
    ("Spring (pogo) contacts, 2 pcs", "Mill-Max 0906 series", 2, 1.20, 0.25, "Connect the board to the electrodes without soldering to anything wet."),
    ("FKM (Viton) O-rings", "AS568 -014 and -020 FKM", 2, 1.50, 0.08, "Fuel-rated seals: FKM is the standard elastomer for Jet A and avgas."),
    ("Light pipe 3 mm", "Bivar PLP3", 1, 0.60, 0.15, "Carries the status LED to the rim."),
    ("Main PCB, 2-layer, 70 mm round, ENIG", "JLCPCB/PCBWay", 1, 4.00, 0.90, "ENIG finish on the pogo pads resists corrosion."),
    ("Screws, drain pin, misc.", "M2.5 SS screws, brass drain probe", 1, 2.00, 0.40, ""),
]
