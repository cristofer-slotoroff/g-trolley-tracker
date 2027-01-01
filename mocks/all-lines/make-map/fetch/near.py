# small streets beside the D, M and PATCO, outside the city's own street map
import urllib.request,urllib.parse,json,time
from concurrent.futures import ThreadPoolExecutor
B={'west':'39.885,-75.42,40.13,-75.235','camden':'39.82,-75.135,39.965,-74.995'}
U=('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter')
def run(kv):
    k,b=kv;q=f'[out:json][timeout:55];way["highway"~"^(residential|unclassified|tertiary|living_street)$"]({b});out tags geom;'
    for u in U:
        try:
            r=urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'transit-map-mockup/1.0'}),timeout=58).read();d=json.loads(r)
            if d.get('elements'): open(f'osm/{k}.json','wb').write(r);return k,len(d['elements']),len(r)>>10
        except Exception as e: print(k,u[8:28],str(e)[:60])
with ThreadPoolExecutor(2) as e:
    for r in e.map(run,B.items()): print(r)
