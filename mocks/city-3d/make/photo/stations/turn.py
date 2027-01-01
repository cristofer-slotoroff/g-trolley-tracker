import json,math,os,urllib.request,urllib.parse,concurrent.futures as cf
X=lambda lo:(lo+75.1585)*85270;Z=lambda la:-(la-39.9712)*111030;LA=lambda z:-z/111030+39.9712;LO=lambda x:x/85270-75.1585
D={**json.load(open('r1all.json')),**json.load(open('r3.json'))};o={}
def turn(k,deg,nm,half=None):
    q=dict(D[k]);px,pz=X(q['lo']),Z(q['la']);d=math.hypot(q['x']-px,q['z']-pz);h=math.atan2(q['x']-px,-(q['z']-pz))+math.radians(deg);q.update(x=round(px+math.sin(h)*d,1),z=round(pz-math.cos(h)*d,1));o[k.split('~')[0]+'~'+nm]=q
turn('M|Bridgeport~1',16,'a');turn('R|Churchmans Crossing~0',-20,'a');turn('R|East Falls~1',-20,'a');turn('R|Chalfont~w3',16,'a');turn('R|North Broad~w1',-20,'a');turn('R|Sedgwick~1',-22,'a');turn('R|Gladstone~1',-14,'a')
key=open(os.path.expanduser('~/.config/trolley-app/google-key')).read().strip();OS=json.load(open('osm.json'));OS=OS if isinstance(OS,list) else OS['elements']
def ask(p):
    try:
        r=json.load(urllib.request.urlopen('https://maps.googleapis.com/maps/api/streetview/metadata?'+urllib.parse.urlencode(dict(location=f'{p[0]:.6f},{p[1]:.6f}',radius=14,source='outdoor',key=key)),timeout=15));return (r['pano_id'],r['location']['lat'],r['location']['lng'],r.get('date',''),r.get('copyright','')) if r.get('status')=='OK' else None
    except Exception:return None
SP=json.load(open('spots2.json'));n=0
for k,l,nm in(('B|Fairmount','B1','Fairmount'),('B|Chinatown','B3','Chinatown'),('B|Olney TC','B1','Olney TC'),('B|Erie','B1','Erie'),('B|Hunting Park','B1','Hunting Park')):
    q=next(q for q in SP if q['l']==l and q['n']==nm);E=[(X(e['lon']),Z(e['lat'])) for e in OS if e['type']=='node' and e['tags'].get('railway') in('subway_entrance','train_station_entrance') and math.hypot(X(e['lon'])-q['cx'],Z(e['lat'])-q['cz'])<190];print(k,len(E),'entrances mapped')
    for j,(x,z) in enumerate(E[:4]):
        pts=[(LA(z+math.cos(a)*r),LO(x+math.sin(a)*r)) for r in(10,18) for a in [i*math.pi/5 for i in range(10)]]
        with cf.ThreadPoolExecutor(8) as ex:R={r[0]:r for r in ex.map(ask,pts) if r and r[4].endswith('Google') and r[3]>'2018'}
        c=sorted((abs(math.hypot(X(r[2])-x,Z(r[1])-z)-13),r) for r in R.values() if 6<math.hypot(X(r[2])-x,Z(r[1])-z)<24)
        for s,r in c[:2]:o[f'{k}~n{j}{n}']=dict(id=r[0],la=r[1],lo=r[2],date=r[3],kind='e',x=round(x,1),y=.15,z=round(z,1),d=round(s,1));n+=1
h=json.load(open('h1.json'));h={k:q for k,q in h.items() if not k.startswith('B|Olney') or 1};o.update(h);json.dump(o,open('h2.json','w'));print(len(o),[k for k in o])
