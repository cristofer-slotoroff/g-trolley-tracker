# The six lines and the city around them, cut into 400 m squares. Meters: x east, z south.
import json,math,glob,re,collections,os,time,sys
t00=time.time(); LA,LO=39.9712,-75.1585; C=400
X=lambda lo:(lo-LO)*85270; Z=lambda la:-(la-LA)*111030
R=json.load(open('rails.json')); NEED={tuple(q) for q in json.load(open('need.json'))}
hyp=math.hypot
def smooth(v,n):
    for _ in range(n): v=[v[0]]+[(a+2*b+c)/4 for a,b,c in zip(v,v[1:],v[2:])]+[v[-1]]
    return v
def grid(items,size):   # items: (x,z,payload)
    g=collections.defaultdict(list)
    for it in items: g[int(it[0]//size),int(it[1]//size)].append(it)
    return g
def nearg(g,size,x,z,r):
    a=int(r//size)+1;i,j=int(x//size),int(z//size)
    for p in range(i-a,i+a+1):
        for q in range(j-a,j+a+1): yield from g.get((p,q),())
P={}
for k,v in R.items():
    xs=smooth([q[0] for q in v['p']],3);zs=smooth([q[1] for q in v['p']],3);n=len(xs);a,b=v['cut'];fwd=k.endswith('.0')
    # how deep: level on the street, down the ramp, then the mapped level underground
    lay=v['lay']; tgt=[]
    last=-2
    for i in range(n):
        u=not(a<=i<b)
        if lay[i]: last=lay[i]
        tgt.append((-6.5 if (lay[i] or last)>=-2 else -12.8) if u else 0)
    ramp=11   # samples of open ramp before the mouth
    if any(tgt):
        m=b if fwd else a-1; rng=range(m-ramp,m) if fwd else range(m+1,m+1+ramp)
        y=tgt[:]
        for i in rng: y[i]=-4.6*((i-(m-ramp))/ramp if fwd else (m+1+ramp-i)/ramp)
        step=.095*4
        seq=range(m,n) if fwd else range(m,-1,-1); prev=-4.6
        for i in seq:
            d=tgt[i]-prev; prev+=max(-step*.8,min(step*.8,d)); y[i]=prev
        y=smooth(y,6)
    else: y=[0]*n; m=None
    P[k]=dict(x=xs,z=zs,y=y,n=n,cut=(a,b),mouth=m,stops=v['stops'],head=v['head'])
tan=lambda p,i:(lambda dx,dz:(lambda l:(dx/l,dz/l))(hyp(dx,dz) or 1))(p['x'][min(p['n']-1,i+2)]-p['x'][max(0,i-2)],p['z'][min(p['n']-1,i+2)]-p['z'][max(0,i-2)])
for p in P.values(): p['t']=[tan(p,i) for i in range(p['n'])]; p['len']=[0]; [p['len'].append(p['len'][-1]+hyp(p['x'][i+1]-p['x'][i],p['z'][i+1]-p['z'][i])) for i in range(p['n']-1)]
surf=[(p['x'][i],p['z'][i],k,i) for k,p in P.items() for i in range(*p['cut'])]; SG=grid(surf,20); ALL=grid([(p['x'][i],p['z'][i],k,i) for k,p in P.items() for i in range(p['n'])],20)
def ring(g,tol=.18):
    ar=lambda p:sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p)))/2
    r=max(g['rings'],key=lambda r:abs(ar(r)));p=[(X(a),Z(b)) for a,b in r]
    if p[0]==p[-1]:p=p[:-1]
    out=[]
    for i,q in enumerate(p):
        a,b=p[i-1],p[(i+1)%len(p)];L=hyp(b[0]-a[0],b[1]-a[1]) or 1
        if abs((b[0]-a[0])*(a[1]-q[1])-(a[0]-q[0])*(b[1]-a[1]))/L>tol: out.append(q)
    A=ar(out) if len(out)>2 else 0
    return (out if A>0 else out[::-1]),abs(A)
def inside(x,z,p):
    c=False
    for i in range(len(p)):
        a,b=p[i],p[i-1]
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]: c=not c
    return c
def seg(x,z,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/((dx*dx+dz*dz) or 1)));return hyp(x-a[0]-t*dx,z-a[1]-t*dz),t
zones=[]
for f in json.load(open('raw/zone.json')):
    for r in f['geometry']['rings'][:1]:
        q=[(X(a),Z(b)) for a,b in r]; zones.append((min(a for a,_ in q),max(a for a,_ in q),min(b for _,b in q),max(b for _,b in q),q))
ZG=collections.defaultdict(list)
for z in zones:
    for i in range(int(z[0]//100),int(z[1]//100)+1):
        for j in range(int(z[2]//100),int(z[3]//100)+1): ZG[i,j].append(z)
shopzone=lambda x,z:any(q[0]<=x<=q[1] and q[2]<=z<=q[3] and inside(x,z,q[4]) for q in ZG.get((int(x//100),int(z//100)),()))
# ---- buildings ----
seen=set();B=[];gone=[];fronts=[]
def building(f):
    a=f['attributes'];top=(a['max_hgt'] or 0)*.3048;h=(a['approx_hgt'] or a['max_hgt'] or 0)*.3048;nm=a['building_name'] or ''
    if h<2.6 or not f.get('geometry') or not f['geometry'].get('rings'): return None
    p,A=ring(f['geometry'])
    if len(p)<3 or A<14: return None
    cx,cz=sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p)
    return dict(id=a['objectid'],p=p,h=h,top=top,nm=nm,A=A,c=(cx,cz),r=max(hyp(q[0]-cx,q[1]-cz) for q in p))
for f in sorted(glob.glob('raw/b*_*.json')):
    for e in json.load(open(f)):
        if e['attributes']['objectid'] in seen: continue
        seen.add(e['attributes']['objectid']);b=building(e)
        if not b: continue
        if (int(b['c'][0]//C),int(b['c'][1]//C)) not in NEED: continue
        hit=False;walls=[]
        cand=list(nearg(SG,20,*b['c'],b['r']+26))
        if cand:
            n=min(hyp(q[0]-b['c'][0],q[1]-b['c'][1]) for q in cand)
            if n<b['r']+2.2:
                for q in cand:
                    if hyp(q[0]-b['c'][0],q[1]-b['c'][1])<b['r']+2.2 and (inside(q[0],q[1],b['p']) or min(seg(q[0],q[1],b['p'][i-1],b['p'][i])[0] for i in range(len(b['p'])))<1.75): hit=True;break
            if hit: gone.append((b['id'],round(b['c'][0]),round(b['c'][1]),round(b['A'])));continue
            best={}
            for i in range(len(b['p'])):   # walls that face the tracks
                u,w=b['p'][i],b['p'][(i+1)%len(b['p'])];L=hyp(w[0]-u[0],w[1]-u[1])
                if L<2.6: continue
                nx,nz=-(w[1]-u[1])/L,(w[0]-u[0])/L;mx,mz=(u[0]+w[0])/2,(u[1]+w[1])/2;q=min(cand,key=lambda q:(q[0]-mx)**2+(q[1]-mz)**2);d=hyp(q[0]-mx,q[1]-mz)
                if d<26 and ((q[0]-mx)*nx+(q[1]-mz)*nz)/(d or 1)>.75:
                    t=P[q[2]]['t'][q[3]];lat=(mx-q[0])*-t[1]+(mz-q[1])*t[0]; fronts.append((q[0],q[1],q[2],q[3],lat))
                    if d<21 and shopzone(mx-nx*3,mz-nz*3): walls.append(i)
        b['w']=walls;B.append(b)
print('buildings',len(B),'removed from the tracks',gone,round(time.time()-t00,1),'s')
# ---- trees ----
TR=[];ts=set()
for f in glob.glob('raw/t*_*.json'):
    for e in json.load(open(f)):
        a=e['attributes']
        oid=a.get('OBJECTID',a.get('objectid'))
        if oid in ts or not a.get('loc_x'): continue
        ts.add(oid);x,z=X(a['loc_x']),Z(a['loc_y'])
        if (int(x//C),int(z//C)) not in NEED: continue
        if any(hyp(q[0]-x,q[1]-z)<2.9 for q in nearg(SG,20,x,z,3)): continue
        TR.append((x,z,min(40,a['tree_dbh'] or 6)))
print('trees',len(TR))
# ---- curbs: from street trees and building fronts, each side of each track ----
side={k:([[] for _ in range(p['n'])],[[] for _ in range(p['n'])]) for k,p in P.items()}
def note(x,z,off,lo,hi,known=None):
    c=[q for q in nearg(SG,20,x,z,hi)];bk={}
    for q in c:
        d=hyp(q[0]-x,q[1]-z)
        if q[2] not in bk or d<bk[q[2]][0]: bk[q[2]]=(d,q)
    for k,(d,q) in bk.items():
        t=P[k]['t'][q[3]];lat=(x-q[0])*-t[1]+(z-q[1])*t[0]
        if lo<abs(lat)<hi: side[k][0 if lat>0 else 1][q[3]].append(abs(lat)+off)
for x,z,_ in TR: note(x,z,-.6,3,13.5)
for _,_,k,i,lat in fronts:
    if 5.5<abs(lat)<22: side[k][0 if lat>0 else 1][i].append(abs(lat)-4.4)
def quart(rows,n,a,b,dflt):
    out=[None]*n
    for i in range(a,b):
        w=[v for r in rows[max(a,i-20):min(b,i+21)] for v in r]
        out[i]=max(2.7,min(9.6,sorted(w)[len(w)//4])) if len(w)>3 else dflt
    s=out[:]
    for i in range(a,b): w=sorted(v for v in out[max(a,i-14):i+15] if v); s[i]=w[len(w)//2]
    o=s[:]
    for i in range(a,b): w=[v for v in s[max(a,i-6):i+7] if v]; o[i]=sum(w)/len(w)
    return o
for k,p in P.items():
    a,b=p['cut'];p['rw']=quart(side[k][0],p['n'],a,b,4.6);p['l0']=quart(side[k][1],p['n'],a,b,4.6);p['gap']=[None]*p['n']
for k,p in P.items():
    o=P[k[:-1]+('1' if k[-1]=='0' else '0')];ok=k[:-1]+('1' if k[-1]=='0' else '0');a,b=p['cut'];p['lw']=[None]*p['n']
    for i in range(a,b):
        t=p['t'][i];best=None
        for q in nearg(SG,20,p['x'][i],p['z'][i],9):
            if q[2]!=ok: continue
            dx,dz=q[0]-p['x'][i],q[1]-p['z'][i];lat=dx*-t[1]+dz*t[0]
            if hyp(dx,dz)<9 and abs(dx*t[0]+dz*t[1])<3 and (best is None or abs(lat)<abs(best[0])): best=(lat,q[3])
        if best and best[0]<-1: p['gap'][i]=-best[0];p['lw'][i]=-best[0]+o['rw'][best[1]]
        else: p['lw'][i]=p['l0'][i]
    g=sorted(v for v in p['gap'][a:b] if v);print(k,'beside the other track',round(len(g)/(b-a),2),'gap',round(g[len(g)//2],2) if g else None,'curb right',[round(v,1) for v in p['rw'][a:b:200]])
# ---- streets ----
S=[];ss=set();cross={k:set() for k in P}
for f in glob.glob('raw/s*_*.json'):
    for e in json.load(open(f)):
        a=e['attributes']
        if a.get('OBJECTID',a.get('objectid')) in ss or not e.get('geometry'): continue
        ss.add(a.get('OBJECTID',a.get('objectid')))
        for pth in e['geometry']['paths']:
            q=[(X(u),Z(v)) for u,v in pth]; mx,mz=q[len(q)//2] if len(q)>2 else ((q[0][0]+q[-1][0])/2,(q[0][1]+q[-1][1])/2)
            L=hyp(q[-1][0]-q[0][0],q[-1][1]-q[0][1]) or 1;d=((q[-1][0]-q[0][0])/L,(q[-1][1]-q[0][1])/L);own=False
            for c in nearg(SG,20,mx,mz,9):
                t=P[c[2]]['t'][c[3]]
                if hyp(c[0]-mx,c[1]-mz)<9 and abs(t[0]*d[0]+t[1]*d[1])>.9: own=True;break
            if not own:
                for end,ot in((q[0],q[1]),(q[-1],q[-2])):
                    l=hyp(ot[0]-end[0],ot[1]-end[1]) or 1;bk={}
                    for c in nearg(SG,20,*end,10):
                        dd=hyp(c[0]-end[0],c[1]-end[1]);t=P[c[2]]['t'][c[3]]
                        if dd<10 and abs(t[0]*(ot[0]-end[0])/l+t[1]*(ot[1]-end[1])/l)<.85 and (c[2] not in bk or dd<bk[c[2]][0]): bk[c[2]]=(dd,c[3])
                    for k,(dd,i) in bk.items(): cross[k].add(round(P[k]['len'][i]))
                S.append((a['class'] or 5,(a['st_name'] or '').strip(),q))
print('streets',len(S),'own streets left out',len(ss)-len(S),round(time.time()-t00,1),'s')
# ---- water and skyline ----
W=[]
for f in json.load(open('raw/water.json')):
    p,A=ring(f['geometry'],1.2)
    if A<1800 or len(p)<3: continue
    x0,x1,z0,z1=min(q[0] for q in p),max(q[0] for q in p),min(q[1] for q in p),max(q[1] for q in p)
    if any(i*C<x1 and (i+1)*C>x0 and j*C<z1 and (j+1)*C>z0 for i,j in NEED): W.append(p)
have={b['id'] for b in B};K=[]
for f in json.load(open('raw/tall.json')):
    if f['attributes']['objectid'] in have: continue
    b=building(f)
    if b: b['w']=[];K.append(b)
print('water',len(W),sum(map(len,W)),'skyline',len(K))
dm=lambda v:round(v*10)
def flat(p,ox=0,oz=0):
    o=[];lx=lz=0
    for x,z in p: xi,zi=dm(x-ox),dm(z-oz);o+=[xi-lx,zi-lz];lx,lz=xi,zi
    return o
def pack(b,ox=0,oz=0):
    ex=dm(b['top']-b['h']) if b['top']-b['h']>18 and b['h']>26 else 0
    return [dm(b['h']),-ex if re.search('Liberty|City Hall',b['nm']) else ex]+flat(b['p'],ox,oz)
os.makedirs('tiles',exist_ok=True); [os.remove(f) for f in glob.glob('tiles/*')]
T={c:dict(B=[],F={},E=[],S=[],T=[]) for c in NEED};BG=grid([(b['c'][0],b['c'][1],b) for b in B],C)
for (i,j),t in T.items():
    ox,oz=i*C,j*C
    for x,z,b in BG.get((i,j),()):
        if b['w']: t['F'][len(t['B'])]=b['w']
        t['B'].append(pack(b,ox,oz))
    for di in(-1,0,1):
        for dj in(-1,0,1):
            if di or dj:
                for x,z,b in BG.get((i+di,j+dj),()):
                    if ox-9<x+b['r'] and x-b['r']<ox+C+9 and oz-9<z+b['r'] and z-b['r']<oz+C+9 and any(ox-9<q[0]<ox+C+9 and oz-9<q[1]<oz+C+9 for q in b['p']): t['E'].append(flat(b['p'],ox,oz))
def tiles(q,m):
    x0,x1,z0,z1=min(a for a,_ in q)-m,max(a for a,_ in q)+m,min(b for _,b in q)-m,max(b for _,b in q)+m
    for i in range(int(x0//C),int(x1//C)+1):
        for j in range(int(z0//C),int(z1//C)+1):
            if (i,j) in T: yield i,j
for c,n,q in S:
    for i,j in tiles(q,24): T[i,j]['S'].append([10 if n=='BROAD' else c]+flat(q,i*C,j*C))
for x,z,d in TR: T[int(x//C),int(z//C)]['T'].append([dm(x-x//C*C),dm(z-z//C*C),d])
size=0
for (i,j),t in T.items():
    s='TILE("%d_%d",%s)'%(i,j,json.dumps(t,separators=(',',':')));size+=len(s);open('tiles/%d_%d.js'%(i,j),'w').write(s)
# ---- the lines ----
lay=grid([],6);LAID=collections.defaultdict(list)   # shared track is laid once
def rail(k,p):
    keep=[]
    for i in range(p['n']):
        x,z=p['x'][i],p['z'][i];t=p['t'][i];dup=any(hyp(q[0]-x,q[1]-z)<1.1 and q[2]*t[0]+q[3]*t[1]>.7 and q[4]!=k for a in(-1,0,1) for b in(-1,0,1) for q in LAID.get((int(x//6)+a,int(z//6)+b),()))
        keep.append(0 if dup else 1)
    for i in range(p['n']):
        if keep[i]: x,z=p['x'][i],p['z'][i];LAID[int(x//6),int(z//6)].append((x,z,*p['t'][i],k))
    r=[];i=0
    while i<len(keep):
        if keep[i]:
            j=i
            while j<len(keep) and keep[j]: j+=1
            if j-i>2: r.append([max(0,i-1),min(len(keep),j+1)])
            i=j
        i+=1
    return r
delta=lambda v,m:(lambda r:[r[0]]+[b-a for a,b in zip(r,r[1:])])([round(q*m) for q in v])
PL={l['id']:[(n,X(lo),Z(la)) for n,la,lo in l['rows']] for l in json.load(open('../places.json')) if l['id'] in('G','T1','T2','T3','T4','T5','L','B1','B2','B3')};PL['B']=PL['B1']+PL['B2']+PL['B3'];PL['T']=[q for t in('T1','T2','T3','T4','T5') for q in PL[t] if q[1]<-3000]
out={}
for k in sorted(P):
    p=P[k];a,b=p['cut'];st=[]
    for n,s,_ in p['stops']:
        i=min(p['n']-1,round(s/4));x,z=p['x'][i],p['z'][i];under=p['y'][i]<-2;own=min(PL['G' if k[0]=='G' else k[:2]],key=lambda q:hyp(q[1]-x,q[2]-z));nm=own[0] if hyp(own[1]-x,own[2]-z)<90 else re.sub(r'(.*) & (.*?)( - .*)?$',r'\2',n)
        con=[]
        for l in('B','L','G','T'):
            if l==k[0]: continue
            m=min((hyp(q[1]-x,q[2]-z) for q in PL[l]),default=1e9)
            if m<(122 if l=='B' and under else 95 if l in 'GT' else 125): con.append(l)
        if not(st and st[-1][0]==nm and p['len'][i]-st[-1][1]<260): st.append([nm,round(p['len'][i],1),''.join(con)])
    f=lambda v:[round((v[i] if v[i] else 0)*10) for i in range(p['n'])]
    out[k]=dict(head=p['head'],x=delta(p['x'],100),z=delta(p['z'],100),y=[round(v*100) for v in p['y']] if any(p['y']) else 0,cut=[a,b],rw=f(p['rw']),lw=f(p['lw']),gap=f(p['gap']),cross=sorted(cross[k]),stops=st,lay=rail(k,p))
P2={k:dict(x=p['x'],z=p['z'],y=p['y'],n=p['n'],cut=p['cut'],mouth=p['mouth'],len=p['len'],stops=out[k]['stops']) for k,p in P.items()};json.dump(P2,open('paths.json','w'))
s='const PATHS='+json.dumps(out,separators=(',',':'))+';\nconst SQUARES='+json.dumps(sorted('%d_%d'%c for c in NEED),separators=(',',':'))+';\nconst WATER='+json.dumps([[round(v) for q in p for v in q] for p in W],separators=(',',':'))+';\nconst SKYLINE='+json.dumps([pack(b) for b in K],separators=(',',':'))+';'
open('out/city.js','w').write(s);print('squares',len(T),'KB',size>>10,'biggest',max(os.path.getsize(f) for f in glob.glob('tiles/*'))>>10,'| city.js KB',len(s)>>10,round(time.time()-t00,1),'s')
