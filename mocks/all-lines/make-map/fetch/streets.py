# every street in Philadelphia, from the city's own street map (the same source the 3D page uses)
import json,urllib.request,urllib.parse,time
from concurrent.futures import ThreadPoolExecutor
U='https://services.arcgis.com/fLeGjb7u4uXqeF9q/ArcGIS/rest/services/Street_Centerline/FeatureServer/0/query'
def ask(**p):
    p.update(f='json')
    for a in range(4):
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request(U,data=urllib.parse.urlencode(p).encode()),timeout=40))
            if 'error' not in d: return d
        except Exception as e: d={'error':str(e)}
        time.sleep(1+a*2)
    raise SystemExit(str(d['error']))
n=ask(where='1=1',returnCountOnly='true')['count'];print(n,'pieces')
def page(o): return ask(where='1=1',outFields='class,st_name,st_type',returnGeometry='true',outSR=4326,geometryPrecision=5,maxAllowableOffset=0.00003,resultOffset=o,resultRecordCount=2000,orderByFields='OBJECTID')['features']
t=time.time();out=[]
with ThreadPoolExecutor(6) as e:
    for r in e.map(page,range(0,n,2000)): out+=r
json.dump(out,open('streets.json','w'));print(len(out),round(time.time()-t),'s',out[0])
