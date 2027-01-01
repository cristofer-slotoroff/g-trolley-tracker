import json,urllib.request,urllib.parse,os,time
from concurrent.futures import ThreadPoolExecutor
Q='https://services.arcgis.com/fLeGjb7u4uXqeF9q/ArcGIS/rest/services/'
LA,LO=39.9712,-75.1585; lon=lambda x:x/85270+LO; lat=lambda z:-z/111030+LA
def q(name,layer,where,box,fields,simplify=None):
    out=[];off=0;oid='objectid' if name=='LI_BUILDING_FOOTPRINTS' else 'OBJECTID'
    while True:
        p=dict(where=where,geometry=box,geometryType='esriGeometryEnvelope',inSR=4326,outSR=4326,outFields=fields,returnGeometry='true',geometryPrecision=6,resultOffset=off,resultRecordCount=2000,orderByFields=oid,f='json')
        if simplify:p['maxAllowableOffset']=simplify
        for a in range(4):
            try: d=json.load(urllib.request.urlopen(urllib.request.Request(Q+name+'/FeatureServer/%d/query'%layer,data=urllib.parse.urlencode(p).encode()),timeout=40)); break
            except Exception as e: d={'error':str(e)}; time.sleep(1+a*2)
        if 'error' in d: raise SystemExit(name+' '+str(d['error']))
        out+=d['features'];off+=len(d['features'])
        if not d.get('exceededTransferLimit') or not d['features']: return out
need=json.load(open('need.json')); blocks=sorted({(i//2,j//2) for i,j in need}); jobs=[]
for a,b in blocks:
    x0,x1,z0,z1=a*800,(a+1)*800,b*800,(b+1)*800; box='%f,%f,%f,%f'%(lon(x0),lat(z1),lon(x1),lat(z0))
    jobs+=[(f'b{a}_{b}','LI_BUILDING_FOOTPRINTS',0,'1=1',box,'objectid,max_hgt,approx_hgt,building_name',0.000005),(f's{a}_{b}','Street_Centerline',0,'1=1',box,'OBJECTID,class,st_name',0.000004),(f't{a}_{b}','ppr_tree_inventory_2026',0,'1=1',box,'OBJECTID,tree_dbh,loc_x,loc_y',None)]
jobs+=[('water','Hydrographic_Features_Poly',1,'1=1','-75.27,39.88,-75.08,40.01','OBJECTID',0.00004),('tall','LI_BUILDING_FOOTPRINTS',0,'max_hgt>115','-75.2100,39.9400,-75.1330,39.9680','objectid,max_hgt,approx_hgt,building_name',0.00001)]
def run(j):
    f='raw/'+j[0]+'.json'
    if os.path.exists(f): return j[0][0],len(json.load(open(f)))
    r=q(*j[1:]);json.dump(r,open(f,'w'));return j[0][0] if j[0] not in('water','tall') else j[0],len(r)
import collections;c=collections.Counter();t=time.time()
with ThreadPoolExecutor(8) as e:
    for k,n in e.map(run,jobs): c[k]+=n
print(len(blocks),'blocks',dict(c),round(time.time()-t),'s')
