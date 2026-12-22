import json, subprocess, time, sys, os
OP="https://maps.mail.ru/osm/tools/overpass/api/interpreter"; UA="FANG-site-build/1.0 (https://shaunakbuche.github.io/fang/)"
S,W,N,Ea=51.02,-0.47,51.28,0.06; NX,NY=5,4
def run(q,out):
    for attempt in range(3):
        r=subprocess.run(['curl','-s','-m','150','-A',UA,'--data-urlencode','data='+q,OP,'-o',out,'-w','%{http_code}'],capture_output=True,text=True)
        try:
            json.load(open(out)); return True
        except Exception: time.sleep(6)
    return False
ok=0
for iy in range(NY):
    for ix in range(NX):
        s=S+(N-S)*iy/NY; n=S+(N-S)*(iy+1)/NY; w=W+(Ea-W)*ix/NX; e=W+(Ea-W)*(ix+1)/NX
        bb=f"{s:.5f},{w:.5f},{n:.5f},{e:.5f}"
        q=('[out:json][timeout:100];(way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|tertiary|residential|unclassified|living_street)$"]('+bb+');'
           'way["landuse"~"^(residential|industrial|commercial|retail|forest)$"]('+bb+');way["natural"~"^(water|wood)$"]('+bb+');way["railway"="rail"]('+bb+'););out geom qt;')
        out=f't_{iy}_{ix}.json'
        if os.path.exists(out):
            try: json.load(open(out)); ok+=1; continue
            except Exception: pass
        r=run(q,out); ok+=r; print(iy,ix,r,os.path.getsize(out),flush=True); time.sleep(2)
print('done',ok,'of',NX*NY)
