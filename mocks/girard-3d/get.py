# Reads one stretch of the city's public map data: buildings with heights, streets, trees, water.
import json,urllib.request,urllib.parse,sys
from concurrent.futures import ThreadPoolExecutor
Q='https://services.arcgis.com/fLeGjb7u4uXqeF9q/ArcGIS/rest/services/'
def q(name,layer,where,box,fields,simplify=None,geom='esriGeometryEnvelope'):
    out=[];off=0
    while True:
        p=dict(where=where,geometry=box,geometryType=geom,inSR=4326,outSR=4326,outFields=fields,returnGeometry='true',geometryPrecision=6,resultOffset=off,resultRecordCount=2000,orderByFields='OBJECTID' if name!='LI_BUILDING_FOOTPRINTS' else 'objectid',f='json')
        if simplify: p['maxAllowableOffset']=simplify
        d=json.load(urllib.request.urlopen(urllib.request.Request(Q+name+'/FeatureServer/%d/query'%layer,data=urllib.parse.urlencode(p).encode()),timeout=60))
        if 'error' in d: print(name,d['error']);return out
        out+=d['features'];off+=len(d['features'])
        if not d.get('exceededTransferLimit') or not d['features']: return out
near='-75.1760,39.9645,-75.1330,39.9765'
jobs={'near':('LI_BUILDING_FOOTPRINTS',0,'1=1',near,'max_hgt,approx_hgt,base_elevation,building_name',0.000004),
 'tall':('LI_BUILDING_FOOTPRINTS',0,'max_hgt>75',"-75.1850,39.9440,-75.1330,39.9645",'max_hgt,approx_hgt,base_elevation,building_name',0.00001),
 'streets':('Street_Centerline',0,'1=1',near,'*',0.000004),
 'trees':('ppr_tree_inventory_2026',0,'1=1',near,'*',None),
 'water':('Hydrographic_Features_Poly',1,'1=1','-75.20,39.93,-75.10,39.99','*',0.00003)}
def run(k):
    r=q(*jobs[k]);json.dump(r,open('raw/'+k+'.json','w'));return k,len(r),(r[0]['attributes'] if r else None)
with ThreadPoolExecutor(5) as e:
    for r in e.map(run,jobs): print(r[0],r[1],str(r[2])[:420])
