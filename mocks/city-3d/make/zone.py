import json,urllib.request,urllib.parse
from concurrent.futures import ThreadPoolExecutor
need=json.load(open('need.json')); LA,LO=39.9712,-75.1585
bl=sorted({(i//6,j//6) for i,j in need})
def q(b):
    x0,z0=b[0]*2400,b[1]*2400;out=[];off=0
    while True:
        p=dict(where="code LIKE 'CMX%' OR code LIKE 'CA%'",geometry='%f,%f,%f,%f'%(x0/85270+LO,-(z0+2400)/111030+LA,(x0+2400)/85270+LO,-z0/111030+LA),geometryType='esriGeometryEnvelope',inSR=4326,outSR=4326,outFields='objectid,code',geometryPrecision=6,resultOffset=off,resultRecordCount=2000,orderByFields='objectid',f='json')
        d=json.load(urllib.request.urlopen('https://services.arcgis.com/fLeGjb7u4uXqeF9q/ArcGIS/rest/services/zoning_basedistricts_122025/FeatureServer/0/query',data=urllib.parse.urlencode(p).encode(),timeout=40)); out+=d['features'];off+=len(d['features'])
        if not d.get('exceededTransferLimit'): return out
with ThreadPoolExecutor(6) as e: r={f['attributes']['objectid']:f for l in e.map(q,bl) for f in l}
json.dump(list(r.values()),open('raw/zone.json','w')); print('shop zones',len(r))
