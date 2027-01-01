# For every rail station and D stop: Google's own photo with a clear view of the way in, else of the station itself.
# Free lookups only: it asks where photos stand, never for a picture. Streets, buildings and entrances: OpenStreetMap.
import json,math,os,time,sys,urllib.request,urllib.parse,collections,concurrent.futures as cf
KEY=open(os.path.expanduser('~/.config/trolley-app/google-key')).read().strip()
X=lambda lo:(lo+75.1585)*85270;Z=lambda la:-(la-39.9712)*111030;LA=lambda z:-z/111030+39.9712;LO=lambda x:x/85270-75.1585
A=json.load(open('spots2.json'));O=json.load(open('osm.json'))['elements'];W=json.load(open('around.json'))
RR='MED PAO LAN WAR WTR TRE WIL NOR AIR CHE CHW CYN FOX'.split();H=math.hypot
G={}
for q in A:
    if q['l'] in RR:k='R|'+q['n']
    elif q['l'][0]=='B':k='B|'+q['n']
    elif q['l'][0]=='D':k=f"D.{q['d']}|{q['n']}"
    else:k=q['l']+'|'+q['n']
    G.setdefault(k,[]).append(q)
for k,v in G.items():
    m=max(H(a['cx']-v[0]['cx'],a['cz']-v[0]['cz']) for a in v)
    if m>150:print('spread',k,round(m),[a['l'] for a in v][:8])
B=[w['g'] for w in W.values() if 'building' in w['t'] and w['t']['building'] not in('roof','carport') and len(w['g'])>3]
ST=[(w['g'],w['t'].get('building')) for w in W.values() if w['t'].get('building')=='train_station' or w['t'].get('railway')=='station']
E=[(X(e['lon']),Z(e['lat'])) for e in O if e['tags'].get('railway') in('subway_entrance','train_station_entrance')]
cell=collections.defaultdict(list)
for i,g in enumerate(B):
    xs=[p[0] for p in g];zs=[p[1] for p in g]
    for a in range(int(min(xs)//50),int(max(xs)//50)+1):
        for b in range(int(min(zs)//50),int(max(zs)//50)+1):cell[a,b].append(i)
def inside(g,x,z):
    c=False
    for (x1,z1),(x2,z2) in zip(g,g[1:]):
        if (z1>z)!=(z2>z) and x<(x2-x1)*(z-z1)/(z2-z1)+x1:c=not c
    return c
def cut(g,a,b):
    for p,q in zip(g,g[1:]):
        r=(b[0]-a[0],b[1]-a[1]);s=(q[0]-p[0],q[1]-p[1]);d=r[0]*s[1]-r[1]*s[0]
        if abs(d)<1e-9:continue
        t=((p[0]-a[0])*s[1]-(p[1]-a[1])*s[0])/d;u=((p[0]-a[0])*r[1]-(p[1]-a[1])*r[0])/d
        if .02<t<1 and 0<=u<=1:yield t
def clear(a,b,slack=2.5,own=None):          # nothing built stands between the camera and the spot
    d=H(b[0]-a[0],b[1]-a[1]);S={i for t in range(0,int(d)+12,12) for i in cell[int((a[0]+(b[0]-a[0])*min(1,t/d))//50),int((a[1]+(b[1]-a[1])*min(1,t/d))//50)]}
    for i in S:
        g=B[i]
        if own is not None and g is own or inside(g,*b):continue
        if any(t*d<d-slack for t in cut(g,a,b)):return False
    return True
def near(g,p):
    best=(1e9,None)
    for (x1,z1),(x2,z2) in zip(g,g[1:]):
        dx,dz=x2-x1,z2-z1;t=max(0,min(1,((p[0]-x1)*dx+(p[1]-z1)*dz)/((dx*dx+dz*dz) or 1)));c=(x1+dx*t,z1+dz*t);d=H(c[0]-p[0],c[1]-p[1])
        if d<best[0]:best=(d,c)
    return best
own={}                                       # an entrance belongs to the nearest station of each system
for e in E:
    c=collections.defaultdict(lambda:(1e9,None))
    for k,v in G.items():
        d=min(H(e[0]-q['cx'],e[1]-q['cz']) for q in v);s=k.split('|')[0]
        if s[0]!='D' and d<c[s][0]:c[s]=(d,k)
    lo=min(d for d,_ in c.values()) if c else 1e9
    for s,(d,k) in c.items():
        if d<(150 if any(q['under'] for q in G[k]) else 95) and d<lo+(70 if s!='R' else 25):own.setdefault(k,[]).append(e)
T={}
for k,v in G.items():
    t=[('e',e[0],e[1],.15,None) for e in own.get(k,[])];flat=k[0]=='D'
    if not flat:
        for g,_ in ST:
            c=(sum(p[0] for p in g)/len(g),sum(p[1] for p in g)/len(g))
            if min(near(g,(q['cx'],q['cz']))[0] for q in v)<70:t.append(('b',*c,.15,g))
    if not all(q['under'] for q in v):
        seen=set()
        for q in v:
            if q['under']:continue
            for a in((0,) if flat else(-45,-22,0,22,45)):
                x,z=q['x']+q['dx']*a,q['z']+q['dz']*a;c=(round(x/9),round(z/9))
                if c in seen:continue
                seen.add(c);t.append(('p',x,z,q['y'],None))
    T[k]=t
none=[k for k in T if not T[k]];print(len(G),'stations; nothing to aim at:',none)
try:M=json.load(open('meta2.json'))
except FileNotFoundError:M={}
R=[]                                         # places on the streets, 9 m apart
for w in W.values():
    if 'highway' not in w['t'] or w['t'].get('tunnel')=='yes' or 'motorway' in w['t']['highway'] or w['t']['highway']=='trunk_link':continue
    g=w['g'];left=0
    for a,b in zip(g,g[1:]):
        L=H(b[0]-a[0],b[1]-a[1]);s=left
        while s<L:R.append((a[0]+(b[0]-a[0])*s/L,a[1]+(b[1]-a[1])*s/L));s+=9
        left=s-L
RC=collections.defaultdict(list)
for r in R:RC[int(r[0]//60),int(r[1]//60)].append(r)
want={}
for k,t in T.items():
    s=set();far=30 if k[0]=='D' else 40
    for _,x,z,_,_ in t:
        for a in(-1,0,1):
            for b in(-1,0,1):
                for r in RC[int(x//60)+a,int(z//60)+b]:
                    if H(r[0]-x,r[1]-z)<far+8:s.add((round(r[0]/11)*11,round(r[1]/11)*11))
    want[k]=[f'{LA(z):.6f},{LO(x):.6f}' for x,z in s]
def ask(k):
    if k in M:return k,M[k]
    u='https://maps.googleapis.com/maps/api/streetview/metadata?'+urllib.parse.urlencode({'location':k,'radius':9,'source':'outdoor','key':KEY})
    for t in range(5):
        try:
            r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'map-check/1.0'}),timeout=15))
            if r['status']=='OK':return k,[r['pano_id'],r['location']['lat'],r['location']['lng'],r.get('date') or '',r.get('copyright') or '']
            if r['status']=='ZERO_RESULTS':return k,None
        except Exception:pass
        time.sleep(.7*(t+1))
    return k,'ERR'
keys=sorted({k for v in want.values() for k in v}-set(M));print('lookups',len(keys),'of',len({k for v in want.values() for k in v}),flush=True);t0=time.time()
if len(keys)>14000:sys.exit('too many, stop')
with cf.ThreadPoolExecutor(32) as e:
    for k,v in e.map(ask,keys):
        if v!='ERR':M[k]=v
json.dump(M,open('meta2.json','w'));print(round(time.time()-t0),'s, errors',sum(k not in M for k in keys))
out={};empty=[]
for k,t in T.items():
    P={}
    for w in want[k]:
        v=M.get(w)
        if v and v[4].endswith('Google'):P[v[0]]=(X(v[2]),Z(v[1]),v)
    best=[]
    for i,(px,pz,v) in P.items():
        for kind,x,z,y,g in t:
            if g:
                d,c=near(g,(px,pz))
                if inside(g,px,pz):continue
                x,z=c
            d=H(x-px,z-pz);want_d={'e':15,'b':24,'p':20 if k[0]!='L' else 34}[kind]
            if d<(6 if kind=='e' else 9) or d>(38 if kind=='e' else 55):continue
            s=abs(d-want_d)*(.8 if d<want_d else .55)+{'e':0,'b':5,'p':8}[kind]+max(0,2019-int(v[3][:4] or 2000))*1.2
            best.append((s,i,kind,x,z,y,d,g))
    best.sort(key=lambda b:b[0]);n=0
    for s,i,kind,x,z,y,d,g in best:
        n+=1
        if n>400:break
        px,pz,v=P[i]
        if clear((px,pz),(x,z),own=g):out[k]=dict(id=i,la=v[1],lo=v[2],date=v[3],kind=kind,x=round(x,1),y=y,z=round(z,1),d=round(d,1),s=round(s,1));break
    if k not in out:empty.append((k,len(P),len(t),[b[2]+str(round(b[6])) for b in best[:3]]))
json.dump(out,open('stations.json','w'));print(len(out),'matched',collections.Counter((k.split('|')[0],v['kind']) for k,v in out.items()));print(len(empty),'without',empty)
print('year',sorted(collections.Counter(v['date'][:4] for v in out.values()).items()))
