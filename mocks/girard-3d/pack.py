# One real stretch of Girard Avenue, packed for the 3D test. Meters: x east, z south, origin near Broad and Girard.
import json,math,glob,re,collections
S='/private/tmp/claude-501/s/579149215484/scratchpad/'
LA,LO=39.9712,-75.1585
X=lambda lo:(lo-LO)*85270; Z=lambda la:-(la-LA)*111030
R=lambda f:json.load(open('raw/'+f+'.json'))
area=lambda p:sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p)))/2
def ring(g):
    r=max(g['rings'],key=lambda r:abs(area(r))); p=[(X(a),Z(b)) for a,b in r]
    if p[0]==p[-1]: p=p[:-1]
    out=[]
    for i,q in enumerate(p):   # drop points that add nothing
        a,b=p[i-1],p[(i+1)%len(p)]; L=math.hypot(b[0]-a[0],b[1]-a[1]) or 1
        if abs((b[0]-a[0])*(a[1]-q[1])-(a[0]-q[0])*(b[1]-a[1]))/L>.18: out.append(q)
    return out if area(out)>0 else out[::-1]
girard=[(X(a),Z(b)) for f in R('streets') if f['attributes']['st_name']=='GIRARD' for pth in f['geometry']['paths'] for a,b in pth]; girard.sort()
print('girard points',len(girard),girard[0],girard[-1])
def gz(x):
    for a,b in zip(girard,girard[1:]):
        if a[0]<=x<=b[0]: return a[1]+(b[1]-a[1])*(x-a[0])/((b[0]-a[0]) or 1)
    return girard[0][1] if x<girard[0][0] else girard[-1][1]
B=[];seen=set()
for k in('near','tall'):
    for f in R(k):
        a=f['attributes']; top=(a['max_hgt'] or 0)*.3048; h=(a['approx_hgt'] or a['max_hgt'] or 0)*.3048; nm=a['building_name'] or ''
        if h<2.6 or not f.get('geometry'): continue
        p=ring(f['geometry'])
        if len(p)<3 or area(p)<14: continue
        c=(round(p[0][0]),round(p[0][1]),round(h))
        if c in seen: continue
        seen.add(c)
        flat=[];lx=lz=0
        for x,z in p: xi,zi=round(x*10),round(z*10); flat+= [xi-lx,zi-lz]; lx,lz=xi,zi
        ex=round((top-h)*10) if k=='tall' and top-h>18 else 0; B.append([round(h*10),-ex if re.search('Liberty|City Hall',nm) else ex]+flat)
print('buildings',len(B))
T=json.load(open(S+'osm/tram.json'))['elements']; N={e['id']:(X(e['lon']),Z(e['lat'])) for e in T if e['type']=='node'}
W=[e for e in T if e['type']=='way']; print(collections.Counter(w['tags'].get('railway') for w in W))
x0,x1=-1480,2150
tr=[[N[n] for n in w['nodes'] if n in N] for w in W if w['tags'].get('railway')=='tram']
near=[p for p in tr if any(x0<x<x1 and abs(z-gz(x))<9 for x,z in p)]
print('track pieces',len(near))
def track(side):   # one track, west to east, sampled every 4 m
    out=[]
    x=x0
    while x<=x1:
        zs=[]
        for p in near:
            for a,b in zip(p,p[1:]):
                if min(a[0],b[0])<=x<=max(a[0],b[0]) and abs(a[0]-b[0])>.5*math.hypot(a[0]-b[0],a[1]-b[1]):
                    z=a[1]+(b[1]-a[1])*(x-a[0])/((b[0]-a[0]) or 1)
                    if abs(z-gz(x))<9: zs.append(z)
        out.append((x,(min(zs) if side<0 else max(zs)) if zs else None)); x+=4
    last=None;res=[]
    for x,z in out:
        if z is None: z=last if last is not None else gz(x)
        last=z;res.append((x,z))
    for _ in range(70): res=[res[0]]+[(b[0],(a[1]+2*b[1]+c[1])/4) for a,b,c in zip(res,res[1:],res[2:])]+[res[-1]]
    return res
north,south=track(-1),track(1); gap=[s[1]-n[1] for n,s in zip(north,south)]; print('gap between tracks',min(gap),sorted(gap)[len(gap)//2],max(gap))
half=sorted(gap)[len(gap)//2]/2
mid=[(n[0],(n[1]+s[1])/2) for n,s in zip(north,south)]
north=[(x,z-half) for x,z in mid];south=[(x,z+half) for x,z in mid]
st=[]
for f in R('streets'):
    a=f['attributes']
    for pth in f['geometry']['paths']:
        flat=[];lx=lz=0
        for lo,la in pth: xi,zi=round(X(lo)*10),round(Z(la)*10); flat+=[xi-lx,zi-lz];lx,lz=xi,zi
        st.append([a['class'] or 5,(a['st_name'] or '').strip()]+flat)
print('streets',len(st),collections.Counter(s[0] for s in st))
tree=[]
for f in R('trees'):
    a=f['attributes'];x,z=X(a['loc_x']),Z(a['loc_y'])
    if x0-100<x<x1+100 and abs(z-gz(x))<230: tree.append([round(x*10),round(z*10),min(40,a['tree_dbh'] or 6)])
print('trees',len(tree))
water=[]
for f in R('water'):
    for r in f['geometry']['rings'][:1]:
        if abs(area([(X(a),Z(b)) for a,b in r]))>60000: water.append([round(v) for a,b in r for v in (X(a),Z(b))])
print('water',len(water),sum(map(len,water)))
# where each G really was
L=[0]
for a,b in zip(mid,mid[1:]): L.append(L[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
def along(x,z):
    best=None
    for i,(a,b) in enumerate(zip(mid,mid[1:])):
        dx,dz=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));d=math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
        if not best or d<best[0]: best=(d,L[i]+t*(L[i+1]-L[i]))
    return best
V=collections.defaultdict(dict)
for fn in sorted(glob.glob(S+'rec2/bus-*.json')):
    try:d=json.load(open(fn))
    except Exception: continue
    for o in d['routes']:
        for v in o.get('G1',[]):
            if v['label'] and v['label']!='None': V[(v['label'],v['Direction'],v['trip'])][int(v['timestamp'])]=(X(float(v['lng'])),Z(float(v['lat'])))
runs=[]
for (no,way,trip),m in V.items():
    k=[]
    for t in sorted(m):
        d,s=along(*m[t])
        if d<30: k.append((t,s))
    west=way.lower().startswith('west');out=[]
    for t,s in k:   # GPS jitter never sends one backwards
        if out and ((s>out[-1][1]) if west else (s<out[-1][1])): s=out[-1][1]
        out.append((t,s))
    if len(out)>4 and abs(out[0][1]-out[-1][1])>700: runs.append((no,1 if west else 0,out))
runs.sort(key=lambda r:r[2][0][0])
for r in runs: print(r[0],'west' if r[1] else 'east',r[2][0][0],r[2][-1][0],round(r[2][0][1]),round(r[2][-1][1]),len(r[2]))
json.dump(runs,open('runs.json','w'))
pl=[l for l in json.load(open(S+'places.json')) if l['id']=='G'][0]['rows'];stops=[]
for n,la,lo in pl:
    d,s=along(X(lo),Z(la))
    if d<60 and 5<s<L[-1]-5: stops.append([n,round(s,1)])
print(stops)
# how wide the street is, from its curb trees and building fronts
slope=[math.cos(math.atan2(mid[min(len(mid)-1,i+5)][1]-mid[max(0,i-5)][1],40)) for i in range(len(mid))]
mz=lambda x:max(0,min(len(mid)-1,int((x-x0)/4)))
to=[(x/10,abs(z/10-mid[mz(x/10)][1])*slope[mz(x/10)]) for x,z,_ in tree]; to=[t for t in to if 5.8<t[1]<14.5]
fo=[]
for b in B:
    x=z=0;best=99;bx=0
    for i in range(2,len(b),2):
        x+=b[i];z+=b[i+1];o=abs(z/10-mid[mz(x/10)][1])*slope[mz(x/10)]
        if x0<x/10<x1 and o<best: best,bx=o,x/10
    if 9<best<22: fo.append((bx,best))
wide=[]
for x,_ in mid:
    t=sorted(o for a,o in to if abs(a-x)<90); f=sorted(o for a,o in fo if abs(a-x)<110)
    a=t[len(t)//4]-.6 if len(t)>3 else None; b=f[len(f)//4]-4.6 if len(f)>3 else None
    v=[q for q in(a,b) if q]; wide.append(max(6.1,min(11.2,min(v) if v else 8)))
wide=[sorted(wide[max(0,i-22):i+23])[len(wide[max(0,i-22):i+23])//2] for i in range(len(wide))]
wide=[sum(wide[max(0,i-8):i+9])/len(wide[max(0,i-8):i+9]) for i in range(len(wide))]
print('half width every 200 m',[round(w,1) for w in wide[::50]])
T0=1798731700;T1=1798732900   # twenty minutes, 10:41 to 11:01 AM
cars=[dict(no=no,west=w,k=[[t-T0,round(s,1)] for t,s in k if T0-90<=t<=T1+90]) for no,w,k in runs]
cars=[c for c in cars if len(c['k'])>3]; print('cars in window',[(c['no'],c['west'],len(c['k'])) for c in cars])
json.dump(dict(t0=T0,len=T1-T0,cars=cars,B=B,streets=st,trees=tree,water=water,mid=[[round(x,1),round(z,2)] for x,z in mid],half=round(half,2),wide=[round(w,1) for w in wide],stops=stops),open('scene.json','w'),separators=(',',':'))
open('scene.js','w').write('const SCENE='+open('scene.json').read()+';')
import os;print('KB',os.path.getsize('scene.json')>>10)
