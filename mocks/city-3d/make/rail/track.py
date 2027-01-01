# Each line's own track, one path each way, from the mapped rails. Meters: x east, z south.
import json,math,sys,collections,time,heapq
S='/private/tmp/claude-501/s/579149215484/scratchpad/';t0=time.time()
src=open('/Users/cristoferslotoroff/Developer/Claude Code/current/personal-projects/personal-active/transit-projects/g-trolley-tracker/mocks/all-lines/make-map/lines.py').read().split("places=json.load")[0]; exec(src)
places=json.load(open(S+'feed/places.json'));L={l['id']:l['rows'] for l in places}
IDS=sys.argv[1:] or 'D1 D2 M L B1 B2 B3 PATCO AIR CHE CHW CYN FOX LAN NOR MED PAO TRE WAR WTR WIL'.split()
KD=lambda id:KIND.get(id) or ['rail']
def even(p,st=4):
    q=[p[0]]
    for a in p[1:]:
        if math.dist(a,q[-1])>.05: q.append(a)
    p=q;c=[0]
    for a,b in zip(p,p[1:]): c.append(c[-1]+math.dist(a,b))
    o=[];i=0;m=0
    while m<=c[-1]:
        while c[i+1]<m: i+=1
        t=(m-c[i])/((c[i+1]-c[i]) or 1);o.append((p[i][0]+(p[i+1][0]-p[i][0])*t,p[i][1]+(p[i+1][1]-p[i][1])*t));m+=st
    return o
def smooth(v,n):
    for _ in range(n): v=[v[0]]+[(a+2*b+c)/4 for a,b,c in zip(v,v[1:],v[2:])]+[v[-1]]
    return v
def tangents(xs,zs):
    n=len(xs);o=[]
    for i in range(n):
        a,b=max(0,i-2),min(n-1,i+2);dx,dz=xs[b]-xs[a],zs[b]-zs[a];l=math.hypot(dx,dz) or 1;o.append((dx/l,dz/l))
    return o
def turn(p,i,k=4):
    a,b,c=p[max(0,i-k)],p[i],p[min(len(p)-1,i+k)];u=(b[0]-a[0],b[1]-a[1]);v=(c[0]-b[0],c[1]-b[1]);l=math.hypot(*u)*math.hypot(*v)
    return math.degrees(math.acos(max(-1,min(1,(u[0]*v[0]+u[1]*v[1])/l)))) if l else 180
def mend(p):   # a train never doubles back: cut the overshoot, and ease a jump over 120 m
    for _ in range(12):
        w=[(turn(p,i),i) for i in range(6,len(p)-6)];t,i=max(w)
        if t<38: break
        if t>110:
            best=None
            for a in range(1,160):
                if i-a<0: break
                j=min(range(i,min(len(p),i+220)),key=lambda j:math.dist(p[j],p[i-a]))
                if math.dist(p[j],p[i-a])<7: best=(i-a,j)
            if best: p=p[:max(1,best[0]-8)]+p[best[1]+8:];p=even(p);continue
        p=even(p[:max(1,i-16)]+p[i+16:])
    return p
SEG={}
def segs(kinds):   # every main track of a kind, cut in short pieces
    k=tuple(kinds)
    if k in SEG: return SEG[k]
    g=collections.defaultdict(list)
    for w in ways:
        if w['tags']['railway'] not in k: continue
        p=[(X(q['lon']),-Z(q['lat'])) for q in w['geometry']];t=w['tags'];lv=lev(t);br=1 if yes(t,'bridge') else 0;ly=int(float((t.get('layer') or '0').split(';')[0]))
        for a,b in zip(p,p[1:]):
            l=math.dist(a,b);n=max(1,int(l//20)+1)
            for i in range(n):
                u=(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n);v=(a[0]+(b[0]-a[0])*(i+1)/n,a[1]+(b[1]-a[1])*(i+1)/n);g[int((u[0]+v[0])//40),int((u[1]+v[1])//40)].append((u,v,lv,br,ly))
    SEG[k]=g;return g
def across(g,x,z,tx,tz,far=17):   # tracks met by a line drawn square across the path: how far right, and their level
    o=[]
    for i in range(int((x-far-12)//20),int((x+far+12)//20)+1):
        for j in range(int((z-far-12)//20),int((z+far+12)//20)+1):
            for u,v,lv,br,ly in g.get((i,j),()):
                a=(u[0]-x)*tx+(u[1]-z)*tz;b=(v[0]-x)*tx+(v[1]-z)*tz
                if (a>0)==(b>0): continue
                t=a/(a-b);px,pz=u[0]+(v[0]-u[0])*t-x,u[1]+(v[1]-u[1])*t-z;off=-px*tz+pz*tx
                if abs(off)>far: continue
                l=math.dist(u,v) or 1
                if abs((v[0]-u[0])*tx+(v[1]-u[1])*tz)/l>.93: o.append((off,lv,br,ly))
    return sorted(o)
GR={};CN=[0]
SIDE=[w for w in json.load(open('raw/side.json')) if w['tags'].get('service') in('siding','spur','yard','crossover')] if __import__('os').path.exists('raw/side.json') else []
def net(kinds):
    k=tuple(kinds)
    if k in GR: return GR[k]
    P={};N=collections.defaultdict(list);cell=collections.defaultdict(list)
    for w in ways+(SIDE if 'side' in k else []):
        if w['tags']['railway'] not in k: continue
        ids=[(round(q['lat'],7),round(q['lon'],7)) for q in w['geometry']]
        for i in ids: P[i]=(X(i[1]),-Z(i[0]))
        for u,v in zip(ids,ids[1:]):
            if u==v: continue
            N[u].append(v);N[v].append(u);mx,mz=(P[u][0]+P[v][0])/2,(P[u][1]+P[v][1])/2;h=math.dist(P[u],P[v])
            for t in range(int(h//60)+1): f=(t+.5)/(int(h//60)+1);cell[int((P[u][0]+(P[v][0]-P[u][0])*f)//100),int((P[u][1]+(P[v][1]-P[u][1])*f)//100)].append((u,v))
    ends=[u for u in N if len(N[u])==1];pc=collections.defaultdict(list)
    for u,p in P.items(): pc[int(p[0]//100),int(p[1]//100)].append(u)
    for u in ends:   # a mapped track that simply stops goes on along the one beside it
        w=N[u][0];l=math.dist(P[w],P[u]) or 1;d=((P[u][0]-P[w][0])/l,(P[u][1]-P[w][1])/l);b=None
        for i in range(int(P[u][0]//100)-1,int(P[u][0]//100)+2):
            for j in range(int(P[u][1]//100)-1,int(P[u][1]//100)+2):
                for v in pc.get((i,j),()):
                    r=(P[v][0]-P[u][0],P[v][1]-P[u][1]);al=r[0]*d[0]+r[1]*d[1];la=abs(r[0]*d[1]-r[1]*d[0])
                    if 22<al<150 and la<al*.3 and la<16 and (b is None or la*4+al<b[0]): b=(la*4+al,v)
        if b: N[u].append(b[1]);N[b[1]].append(u);m=((P[u][0]+P[b[1]][0])/2,(P[u][1]+P[b[1]][1])/2);cell[int(m[0]//100),int(m[1]//100)].append((u,b[1]))
    GR[k]=(P,N,cell);return GR[k]
def bend(P,a,b,c):
    u=(P[b][0]-P[a][0],P[b][1]-P[a][1]);v=(P[c][0]-P[b][0],P[c][1]-P[b][1]);l=math.hypot(*u)*math.hypot(*v) or 1;return (u[0]*v[0]+u[1]*v[1])/l
def trace(kinds,rows,far=170):   # the whole line at once, no turn a train cannot make
    P,N,cell=net(kinds);layers=[]
    for r in rows:
        x,z=X(r[2]),-Z(r[1]);c={}
        for i in range(int((x-far)//100),int((x+far)//100)+1):
            for j in range(int((z-far)//100),int((z+far)//100)+1):
                for u,v in cell.get((i,j),()):
                    a,b=P[u],P[v];L2=(b[0]-a[0])**2+(b[1]-a[1])**2 or 1;t=((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/L2;t=max(0,min(1,t));h=math.hypot(a[0]+(b[0]-a[0])*t-x,a[1]+(b[1]-a[1])*t-z)
                    if h<far: c[u,v]=(h,t);c[v,u]=(h,1-t)
        layers.append(c)
    lost=[r[0] for r,c in zip(rows,layers) if not c]
    if lost: return None,'no track at '+', '.join(lost)
    cost={e:h*3 for e,(h,t) in layers[0].items()};backs=[]
    for k in range(1,len(rows)):
        A,B=layers[k-1],layers[k];H=[];D={};pv={};goal={};lim=math.hypot(X(rows[k][2])-X(rows[k-1][2]),Z(rows[k][1])-Z(rows[k-1][1]))*2+3000;low=min(cost.values())
        for e,c in cost.items():
            L=math.dist(P[e[0]],P[e[1]]);
            if e in B and B[e][1]>=A[e][1]: g=c+(B[e][1]-A[e][1])*L+B[e][0]*3;goal[e]=min(goal.get(e,(1e18,None)),(g,('same',e)),key=lambda q:q[0])
            d=c+(1-A[e][1])*L
            if d<D.get(('s',)+e,1e18): D[('s',)+e]=d;CN[0]+=1;heapq.heappush(H,(d,CN[0],('s',)+e))
        done=set();best=min((g[0] for g in goal.values()),default=1e18)
        while H:
            d,_,st=heapq.heappop(H)
            if st in done: continue
            done.add(st)
            if d>low+lim or d>best+900: break
            u,v=st[-2],st[-1]
            for w in N[v]:
                if w==u or bend(P,u,v,w)<.86: continue
                e=(v,w);L=math.dist(P[v],P[w])
                if e in B:
                    g=d+B[e][1]*L+B[e][0]*3
                    if g<goal.get(e,(1e18,))[0]: goal[e]=(g,st);best=min(best,g)
                if d+L<D.get(e,1e18): D[e]=d+L;pv[e]=st;CN[0]+=1;heapq.heappush(H,(d+L,CN[0],e))
        if not goal: return None,f'no way {rows[k-1][0]} to {rows[k][0]}'
        cost={e:g[0] for e,g in goal.items()};backs.append((goal,pv))
    e=min(cost,key=cost.get);chain=[e]
    for goal,pv in reversed(backs):
        st=goal[e][1]
        if st[0]=='same': continue
        while True:
            chain.append((st[-2],st[-1]))
            if st[0]=='s': break
            st=pv[st]
        e=chain[-1]
    chain=chain[::-1];ids=[chain[0][0],chain[0][1]]
    for u,v in chain[1:]:
        if v!=ids[-1]: ids.append(v)
    def on(ids,r):   # past the last platform, along the rails
        x,z=X(r[2]),-Z(r[1]);g=0
        while g<700:
            u,v=ids[-2],ids[-1];d=(P[v][0]-P[u][0],P[v][1]-P[u][1]);l=math.hypot(*d) or 1;gone=((P[v][0]-x)*d[0]+(P[v][1]-z)*d[1])/l
            if gone>150: break
            c=[w for w in N[v] if w!=u and bend(P,u,v,w)>.86]
            if not c: break
            w=max(c,key=lambda w:bend(P,u,v,w));g+=math.dist(P[v],P[w]);ids.append(w)
        p=[P[i] for i in ids];u,v=p[-2],p[-1];l=math.dist(u,v) or 1;d=((v[0]-u[0])/l,(v[1]-u[1])/l);gone=(v[0]-x)*d[0]+(v[1]-z)*d[1]
        while gone>170 and len(p)>3: p.pop();u,v=p[-2],p[-1];l=math.dist(u,v) or 1;d=((v[0]-u[0])/l,(v[1]-u[1])/l);gone=(v[0]-x)*d[0]+(v[1]-z)*d[1]
        if gone<120: p.append((v[0]+d[0]*(120-gone),v[1]+d[1]*(120-gone)))
        return p,ids
    p,ids=on(ids,rows[-1]);q=[P[i] for i in ids]+p[len(ids):] if len(p)>=len(ids) else p
    p2,_=on(ids[:2][::-1] if len(ids)<3 else [ids[1],ids[0]],rows[0]);head=p2[1:][::-1]
    return head+q[1:],''
out={}
for id in IDS:
    rows=L[id];kinds=KD(id);pts,note1=trace(kinds,rows);note=[note1] if note1 else []
    if not pts and SIDE: pts,note1=trace(list(kinds)+['side'],rows,260);note.append('used side tracks')
    if not pts: print(id,'FAILED',note1);continue
    p=even(pts);xs=smooth([q[0] for q in p],6);zs=smooth([q[1] for q in p],6);n=len(xs);T=tangents(xs,zs);g=segs(kinds);hits=[across(g,xs[i],zs[i],*T[i]) for i in range(n)]
    side=[]
    for sg in(1,-1):   # the right-hand track going down the line, and coming back
        o=[]
        for h in hits:
            c=sorted([q[0]*sg for q in h if q[0]*sg>1.4]);cur=0
            for v in c:
                if v-cur<6.4 and v<15: cur=v
                else: break
            o.append(cur)
        w=45;m=[]
        for i in range(n): r=sorted(o[max(0,i-w):i+w+1:3]);m.append(r[len(r)//2])
        side.append(m)
    # with two tracks the found one is one of them: keep each way on its own rails
    for d,sg in((0,1),(1,-1)):
        m=side[d];f=[]
        for i in range(n):
            c=[q[0]*sg for q in hits[i]];b=min(c,key=lambda v:abs(v-m[i])) if c else m[i];f.append(b if abs(b-m[i])<1.6 else m[i])
        for _ in range(2):
            for i in range(1,n): f[i]=max(f[i-1]-.24,min(f[i-1]+.24,f[i]))
            for i in range(n-2,-1,-1): f[i]=max(f[i+1]-.24,min(f[i+1]+.24,f[i]))
        f=smooth(f,14);qx=[xs[i]-T[i][1]*f[i]*sg for i in range(n)];qz=[zs[i]+T[i][0]*f[i]*sg for i in range(n)]
        lv=[]
        for i in range(n):
            h=hits[i];b=min(h,key=lambda q:abs(q[0]-f[i]*sg)) if h else None;lv.append((b[1],b[2],b[3]) if b else (0,0,0))
        q=list(zip(qx,qz,lv));q=q if d==0 else q[::-1]
        out[f'{id}.{d}']=dict(p=[(round(a,2),round(b,2)) for a,b,_ in q],lv=[c[0] for *_,c in q],br=[c[1] for *_,c in q],ly=[c[2] for *_,c in q])
    kink=[(round(xs[i]),round(zs[i]),round(math.degrees(math.acos(max(-1,min(1,T[i][0]*T[i+5][0]+T[i][1]*T[i+5][1])))))) for i in range(0,n-6,5)];kink=[k for k in kink if k[2]>32]
    two=sum(1 for i in range(n) if side[0][i]+side[1][i]>2.4)/n
    far=[(r[0],round(min(math.hypot(a-X(r[2]),b+Z(r[1])) for a,b in p[::2]))) for r in rows];far=[f for f in far if f[1]>45]
    print(id,f'{n*4/1000:.1f} km, two tracks or more {two:.0%}, no track under it {sum(not h for h in hits)*4} m',*note,'KINKS',kink[:8],'FAR',far,flush=True)
json.dump(dict(out),open(S+'c5/tracks_'+(IDS[0] if len(IDS)<4 else 'all' if len(sys.argv)<2 else IDS[0]+'x')+'.json','w'));print(round(time.time()-t0),'s')
