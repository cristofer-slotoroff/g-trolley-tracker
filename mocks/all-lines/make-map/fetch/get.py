import urllib.request,urllib.parse,json,sys,time,os
from concurrent.futures import ThreadPoolExecutor
B='39.58,-75.98,40.40,-74.62'; C='39.86,-75.34,40.15,-74.94'
Q={'river':f'[out:json][timeout:55];(way["natural"="water"]["water"~"river|reservoir|lake"]["name"]({B});relation["natural"="water"]["water"~"river|reservoir|lake"]["name"]({B});way["waterway"="riverbank"]({B});relation["waterway"="riverbank"]({B}););out tags geom({B});',
'coast':f'[out:json][timeout:40];way["natural"="coastline"]({B});out geom;',
'parks':f'[out:json][timeout:55];(way["leisure"~"^(park|nature_reserve)$"]["name"]({C});relation["leisure"~"^(park|nature_reserve)$"]["name"]({C}););out tags geom({C});',
'fast':f'[out:json][timeout:55];way["highway"~"^(motorway|trunk)$"]({B});out tags geom;',
'main':f'[out:json][timeout:55];way["highway"~"^(primary|secondary)$"](39.72,-75.62,40.26,-74.86);out tags geom;',
'places':f'[out:json][timeout:40];node["place"~"^(city|town|borough|village|suburb|neighbourhood|quarter)$"]["name"]({B});out;'}
U=('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter')
def run(kv):
    n,(k,q)=kv
    if os.path.exists(f'osm/{k}.json'): return k+' have'
    out=[]
    for u in U[n%3:]+U[:n%3]:
        try:
            t=time.time();r=urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'transit-map-mockup/1.0'}),timeout=58).read();d=json.loads(r)
            if d.get('elements'): open(f'osm/{k}.json','wb').write(r);return f'{k} {len(d["elements"])} {len(r)>>10} KB {time.time()-t:.0f}s'
            out.append(f'{k} empty {d.get("remark","")[:60]}')
        except Exception as e: out.append(f'{k} {u[8:28]} {str(e)[:60]}')
    return ' | '.join(out)
with ThreadPoolExecutor(3) as e:
    for r in e.map(run,enumerate(Q.items())): print(r,flush=True)
