import pcbnew, sys, re, collections
b = pcbnew.LoadBoard(sys.argv[1])
ok = pcbnew.WriteDRCReport(b, sys.argv[2], pcbnew.EDA_UNITS_MILLIMETRES, True)
print("drc written", ok)
t = open(sys.argv[2]).read()
for line in t.splitlines():
    if line.startswith("**") or "Found" in line: print(line)
kinds = collections.Counter(re.findall(r"^\[(\w+)\]", t, re.M))
print(kinds)
