"""Print pin number/name/type for the library symbols FANG uses (KiCad 7 libs)."""
from kiutils.symbol import SymbolLib
import sys
LIB="/usr/share/kicad/symbols/"
want = {
 "RF_Module":["ESP32-S3-WROOM-1"], "Analog_ADC":["ADS1220xPW"], "Sensor_Temperature":["TMP117xxDRV"],
 "Sensor_Motion":["LIS3DH"], "Battery_Management":["MCP73831-2-OT"], "Regulator_Linear":["AP2112K-3.3","LP5907MFX-3.3"],
 "Regulator_Switching":["MT3608"], "Connector":["USB_C_Receptacle_USB2.0_14P"], "LED":["SK6812MINI"],
 "Amplifier_Operational":["OPA2376xxD","OPA2333xxD"], "Analog_Switch":["TS5A3159DCK"], "Power_Protection":["USBLC6-2SC6"],
}
cache={}
def get(lib,name):
    if lib not in cache: cache[lib]=SymbolLib.from_file(LIB+lib+".kicad_sym")
    syms={s.entryName:s for s in cache[lib].symbols}
    s=syms[name]
    while s.extends: s_parent=syms[s.extends]; s=s_parent
    return s
for lib,names in want.items():
    for n in names:
        s=get(lib,n)
        pins=[]
        for u in s.units:
            for p in u.pins: pins.append((u.unitId,p.number,p.name,p.electricalType))
        print(f"{lib}:{n} :: "+"; ".join(f"u{u}:{num}={nm}({t[:3]})" for u,num,nm,t in pins))
