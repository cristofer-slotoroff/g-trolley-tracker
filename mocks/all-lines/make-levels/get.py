import urllib.request,urllib.parse,json,sys,time
B='39.66,-75.92,40.36,-74.68'
Q={'ways':f'[out:json][timeout:90];way["railway"~"^(rail|subway|light_rail|tram)$"][!"service"]({B});out tags geom qt;','x':f'[out:json][timeout:60];node["railway"~"^(level_crossing|tram_level_crossing)$"]({B});out body qt;'}
k=sys.argv[1]
for u in('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'):
    try:
        t=time.time();r=urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode({'data':Q[k]}).encode(),headers={'User-Agent':'transit-map-mockup/1.0'}),timeout=75).read();d=json.loads(r)
        if d.get('elements'): open(f'{k}.json','wb').write(r);print(k,len(d['elements']),len(r)>>10,'KB',round(time.time()-t),'s',u);break
        print(u,'empty',d.get('remark'))
    except Exception as e: print(u,str(e)[:120])
