# where does each line really cross the Schuylkill or the Delaware? (stop positions, from the public map)
import json,urllib.request,urllib.parse,os
S='/private/tmp/claude-501/s/579149215484/scratchpad/';f=S+'lev/water.json'
if not os.path.exists(f):
    q='[out:json][timeout:50];(way[waterway=river][name~"^(Schuylkill|Delaware) River$"](39.55,-75.95,40.45,-74.65);relation[waterway=river][name~"^(Schuylkill|Delaware) River$"](39.55,-75.95,40.45,-74.65););way(r)->.w;(way[waterway=river][name~"^(Schuylkill|Delaware) River$"](39.55,-75.95,40.45,-74.65);.w;);out geom(39.55,-75.95,40.45,-74.65);'
    for u in('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
        try: d=json.loads(urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'transit-map-mockup/1.0'}),timeout=55).read());json.dump(d,open(f,'w'));break
        except Exception as e: print(u,str(e)[:90])
d=json.load(open(f));R=[]
for w in d['elements']:
    if w['type']=='way' and w.get('geometry'):
        g=[(p['lon'],p['lat']) for p in w['geometry'] if p]; R+= [(a,b,(w.get('tags')or{}).get('name','Delaware River?')) for a,b in zip(g,g[1:])]
print(len(R),'river pieces')
def cross(p,q,a,b):
    d=(q[0]-p[0])*(b[1]-a[1])-(q[1]-p[1])*(b[0]-a[0])
    if abs(d)<1e-15: return None
    t=((a[0]-p[0])*(b[1]-a[1])-(a[1]-p[1])*(b[0]-a[0]))/d;u=((a[0]-p[0])*(q[1]-p[1])-(a[1]-p[1])*(q[0]-p[0]))/d
    return t if 0<=t<=1 and 0<=u<=1 else None
for l in json.load(open(S+'places.json')):
    r=l['rows'];out=[]
    if l.get('kind')=='bus' or len(l['id'])>5: continue
    for i in range(len(r)-1):
        nums=[[x for x in s if isinstance(x,float)] for s in (r[i],r[i+1])]
        if min(len(n) for n in nums)<2: continue
        P=[(n[1],n[0]) if n[0]>0 else (n[0],n[1]) for n in nums]
        for a,b,n in R:
            t=cross(*P,a,b)
            if t is not None: out.append(f'{n.split()[0]} {i+t:.2f} ({r[i][0]} > {r[i+1][0]})')
    print(l['id'],out)
