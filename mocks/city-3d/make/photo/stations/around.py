# streets and buildings round every station, in six calls that run side by side (two at a time, as the server asks)
import json,urllib.request,urllib.parse,time,concurrent.futures as cf
LA=lambda z:-z/111030+39.9712;LO=lambda x:x/85270-75.1585
A=json.load(open('spots2.json'));P={}
for q in A:P[(round(q['cx']/60),round(q['cz']/60))]=(LA(q['cz']),LO(q['cx']))
P=sorted(P.values());print(len(P),'places');H='footway|path|steps|cycleway|pedestrian|corridor|proposed|construction|bridleway|elevator|platform'
def run(i):
    c=P[i::6];b=''.join(f'way["building"](around:105,{a:.5f},{o:.5f});way["highway"]["highway"!~"^({H})$"](around:125,{a:.5f},{o:.5f});' for a,o in c);q=f'[out:json][timeout:100];({b});out tags geom qt;'
    for t in range(4):
        u=('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter')[t%2]
        try:
            r=urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'map-check/1.0'}),timeout=70);return json.load(r)['elements']
        except Exception as e:print(i,t,type(e).__name__,str(e)[:60],flush=True);time.sleep(4)
    return None
t=time.time()
with cf.ThreadPoolExecutor(2) as e:R=list(e.map(run,range(6)))
print([None if r is None else len(r) for r in R],round(time.time()-t),'s');D={}
for r in R:
    for w in r or []:D[w['id']]={'t':{k:w['tags'][k] for k in('building','highway','name','railway','tunnel','bridge','layer','public_transport','covered') if k in w.get('tags',{})},'g':[[round((p['lon']+75.1585)*85270,1),round(-(p['lat']-39.9712)*111030,1)] for p in w['geometry']]}
json.dump(D,open('around.json','w'));print(sum('building' in w['t'] for w in D.values()),'buildings',sum('highway' in w['t'] for w in D.values()),'streets')
