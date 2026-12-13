"""FANG variant of KiCad's ESP32-S3-WROOM-1 footprint for an edge-mounted antenna.

KiCad's stock footprint draws its courtyard 48 mm wide around the antenna, which on a
70 mm round board would forbid every part beside the module. Here the courtyard is the
module body (+0.5 mm) and the antenna overhangs a copper-free cap of the board. The
footprint's own copper keep-out (rule area) under and around the antenna is kept exactly.
"""
import os, re
src = "/usr/share/kicad/footprints/RF_Module.pretty/ESP32-S3-WROOM-1.kicad_mod"
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib", "fang.pretty", "ESP32-S3-WROOM-1_EdgeAntenna.kicad_mod")
t = open(src).read()
t = t.replace('(footprint "ESP32-S3-WROOM-1"', '(footprint "ESP32-S3-WROOM-1_EdgeAntenna"', 1)
# drop every courtyard primitive, then add a body courtyard
t = re.sub(r'\n  \(fp_line[^\n]*\n[^\n]*\(layer "F\.CrtYd"\)[^\n]*\)', '', t)
t = re.sub(r'\n  \(fp_(line|rect|poly)[^\n]*\(layer "F\.CrtYd"\)[^\n]*\)', '', t)
x0, y0, x1, y1 = -9.55, -13.3, 9.55, 13.3
lines = "".join(f'\n  (fp_line (start {a} {b}) (end {c} {d}) (stroke (width 0.05) (type solid)) (layer "F.CrtYd"))'
                for a, b, c, d in [(x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0)])
t = t.replace('\n  (pad ', lines + '\n  (pad ', 1)
t = t.replace('(descr "', '(descr "FANG edge-antenna variant (courtyard = module body). ', 1)
open(dst, "w").write(t)
print("wrote", os.path.abspath(dst), "courtyard lines:", t.count('"F.CrtYd"'))
