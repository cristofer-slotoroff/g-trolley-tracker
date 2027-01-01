# station entrances, station buildings and platforms from OpenStreetMap, once, saved
import json,urllib.request,urllib.parse,time
box='39.55,-75.80,40.33,-74.72'
q=f'''[out:json][timeout:90];(node["railway"~"^(subway_entrance|train_station_entrance|station|halt|tram_stop)$"]({box});way["railway"="station"]({box});way["building"="train_station"]({box});relation["building"="train_station"]({box});way["public_transport"="station"]({box});way["railway"="platform"]({box});relation["railway"="platform"]({box});way["public_transport"="platform"]["train"="yes"]({box});node["entrance"]["public_transport"]({box}););out tags center geom;'''
for u in('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'map-check/1.0'}),timeout=100);d=json.load(r);json.dump(d,open('osm.json','w'));break
    except Exception as e:print(u,type(e).__name__,str(e)[:100])
import collections
print(len(d['elements']),collections.Counter((e['type'],e['tags'].get('railway') or e['tags'].get('building') or '?') for e in d['elements']).most_common(20))
