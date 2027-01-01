import json,urllib.request,urllib.parse,time,concurrent.futures as cf
LA=lambda z:-z/111030+39.9712;LO=lambda x:x/85270-75.1585
A=json.load(open('spots2.json'));P={(round(q['cx']/60),round(q['cz']/60)):(LA(q['cz']),LO(q['cx'])) for q in A};P=sorted(P.values())
def run(i):
    b=''.join(f'way["highway"~"^(steps|footway|path|elevator)$"](around:120,{a:.5f},{o:.5f});node["railway"~"crossing"](around:160,{a:.5f},{o:.5f});way["amenity"="parking"](around:90,{a:.5f},{o:.5f});' for a,o in P[i::4])
    for t in range(4):
        try:
            r=urllib.request.urlopen(urllib.request.Request('https://overpass-api.de/api/interpreter',data=urllib.parse.urlencode({'data':f'[out:json][timeout:100];({b});out tags geom qt;'}).encode(),headers={'User-Agent':'map-check/1.0'}),timeout=70);return json.load(r)['elements']
        except Exception as e:print(i,t,type(e).__name__,str(e)[:60],flush=True);time.sleep(5)
with cf.ThreadPoolExecutor(2) as e:R=[r for r in e.map(run,range(4))]
D={}
for r in R:
    for w in r or []:D[f"{w['type']}{w['id']}"]=w
X=lambda lo:round((lo+75.1585)*85270,1);Z=lambda la:round(-(la-39.9712)*111030,1);o=[]
for w in D.values():
    t=w.get('tags',{});o.append({'k':t.get('highway') or ('x' if w['type']=='node' else 'parking'),'t':{k:t[k] for k in('railway','footway','tunnel','bridge','layer','name','access') if k in t},'g':[[X(p['lon']),Z(p['lat'])] for p in w['geometry']] if w['type']=='way' else [[X(w['lon']),Z(w['lat'])]]})
json.dump(o,open('steps.json','w'));import collections;print([len(r or []) for r in R],collections.Counter(q['k'] for q in o))
