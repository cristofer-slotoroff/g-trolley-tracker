import urllib.request,urllib.parse,json
from concurrent.futures import ThreadPoolExecutor
B='39.55,-75.98,40.42,-74.62';C='39.86,-75.34,40.15,-74.94'
Q={'relwater':f'[out:json][timeout:80];(relation["natural"="water"]({B});relation["waterway"="riverbank"]({B}););out geom;','relparks':f'[out:json][timeout:80];relation["leisure"~"^(park|nature_reserve)$"]["name"]({C});out geom;'}
U=('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter')
def run(kv):
    k,q=kv
    for u in U:
        try:
            r=urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'transit-map-mockup/1.0'}),timeout=85).read();d=json.loads(r)
            if d.get('elements'):
                open(f'osm/{k}.json','wb').write(r);big=[]
                for e in d['elements']:
                    P=[p for m in e['members'] if m.get('geometry') for p in m['geometry'] if p];la=[p['lat'] for p in P];lo=[p['lon'] for p in P]
                    if la: big.append((round((max(la)-min(la))*111*(max(lo)-min(lo))*85,1),e['id'],e['tags'].get('name','')[:34],e['tags'].get('water'),len(P),round(min(la),2),round(max(la),2),round(min(lo),2),round(max(lo),2)))
                return k,len(d['elements']),len(r)>>10,sorted(big,reverse=True)[:14]
        except Exception as e: print(k,u[8:28],str(e)[:60])
with ThreadPoolExecutor(2) as e:
    for r in e.map(run,Q.items()):
        print(*r[:3]);[print('  ',b) for b in r[3]]
