"""3D models (STEP + WRL-free) for FANG's custom footprints, made with CadQuery.
Run with the Python that has cadquery installed:  python3 gen_models.py
"""
import os
import cadquery as cq

OUT = os.path.join(os.path.dirname(__file__), "..", "lib", "fang.3dshapes")
os.makedirs(OUT, exist_ok=True)

# UV-C LED: white ceramic body + flat quartz window
led = (cq.Workplane("XY").box(3.5, 3.5, 0.9, centered=(True, True, False))
       .faces(">Z").workplane().rect(2.6, 2.6).extrude(0.45))
cq.exporters.export(led, os.path.join(OUT, "LED_UVC_3535.step"))

# GaN photodiode: 3.5 x 2.8 x 0.9 with a small sensing window
pd = (cq.Workplane("XY").box(3.5, 2.8, 0.9, centered=(True, True, False))
      .faces(">Z").workplane().rect(1.2, 1.2).cutBlind(-0.15))
cq.exporters.export(pd, os.path.join(OUT, "GUVA-S12SD.step"))
print("models written to", os.path.abspath(OUT))
