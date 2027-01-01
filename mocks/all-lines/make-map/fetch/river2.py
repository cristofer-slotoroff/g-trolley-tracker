import urllib.request,urllib.parse,json
B='39.55,-75.98,40.42,-74.62'
q=f'[out:json][timeout:80];(way["natural"="water"]["water"~"^(river|canal)$"]({B});relation["natural"="water"]["water"~"^(river|canal)$"]({B});relation["natural"="water"][!"water"]({B}););out tags geom;'
for u in ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'transit-map-mockup/1.0'}),timeout=85).read();d=json.loads(r)
        if d.get('elements'): open('osm/river2.json','wb').write(r);break
    except Exception as e: print(u,str(e)[:80])
big=[]
for e in d['elements']:
    g=e.get('geometry') or [p for m in e.get('members',[]) if m.get('geometry') for p in m['geometry']]
    la=[p['lat'] for p in g if p];lo=[p['lon'] for p in g if p]
    if la: big.append((round((max(la)-min(la))*111*(max(lo)-min(lo))*85,1),e['type'],e['id'],e['tags'].get('name','')[:30],len(g),round(min(la),2),round(max(la),2),round(min(lo),2),round(max(lo),2)))
big.sort(reverse=True);print(len(d['elements']),len(r)>>10,'KB');[print(b) for b in big[:26]]
