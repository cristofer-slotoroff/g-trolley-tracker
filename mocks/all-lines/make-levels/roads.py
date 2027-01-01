import json,urllib.request,urllib.parse
r=json.load(open('raw.json'));RR='AIR CHE CHW CYN FOX LAN NOR MED PAO TRE WAR WTR WIL'.split()
ids=sorted({c[1] for k in RR+['D1','D2'] for c in r[k]['cr']});q=f'[out:json][timeout:60];node(id:{",".join(map(str,ids))})->.n;way(bn.n)[highway];out body qt;'
d=None
for u in('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
    try: d=json.loads(urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'transit-map-mockup/1.0'}),timeout=60).read());break
    except Exception as e: print(u,str(e)[:100])
json.dump(d,open('roads.json','w'));print(len(ids),'crossing points,',len(d['elements']),'roads')
