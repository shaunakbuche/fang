#!/bin/bash
# Place -> autoroute (Freerouting) -> import + ground pour -> DRC. Run from hardware/scripts.
set -e
export KICAD7_FOOTPRINT_DIR=/usr/share/kicad/footprints KICAD7_3DMODEL_DIR=/usr/share/kicad/3dmodels KICAD7_SYMBOL_DIR=/usr/share/kicad/symbols
JAVA=${JAVA:-/usr/lib/jvm/java-25-openjdk-amd64/bin/java}
FR=${FR:-/home/claude/tools/freerouting.jar}   # Freerouting 2.6.0 executable jar (Maven Central: app.freerouting:freerouting)
/usr/bin/python3 gen_pcb.py place
cp ../kicad/fang.kicad_pcb ../kicad/fang_placed.kicad_pcb
rm -f ../outputs/fang.ses
$JAVA -Xmx1200m -jar $FR -de ../outputs/fang.dsn -do ../outputs/fang.ses -mp 60 --gui.enabled=false --router.optimizer.enabled=false > ../outputs/freerouting.log 2>&1
grep -E "stage completed" ../outputs/freerouting.log | sed 's/.*INFO//' | cut -c1-200
/usr/bin/python3 gen_pcb.py finish
/usr/bin/python3 drc.py ../kicad/fang.kicad_pcb ../outputs/drc_report.txt
