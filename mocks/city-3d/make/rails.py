import json,math,heapq,collections
S='/private/tmp/claude-501/s/579149215484/scratchpad/'
LA,LO=39.9712,-75.1585
X=lambda lo:(lo-LO)*85270; Z=lambda la:-(la-LA)*111030
T=json.load(open(S+'osm/tram.json'))['elements']; N={e['id']:(X(e['lon']),Z(e['lat'])) for e in T if e['type']=='node'}
G=collections.defaultdict(list)
for w in T:
    if w['type']=='way' and w.get('geometry'):
        for i,g in zip(w['nodes'],w['geometry']):
            if g: N[i]=(X(g['lon']),Z(g['lat']))
for w in T:
    if w['type']!='way' or w['tags'].get('railway') not in('tram','light_rail') : continue
    t=w['tags']; sv=t.get('service'); base={None:1,'crossover':3,'siding':2,'spur':2,'yard':6}.get(sv,3); fw=t.get('railway:preferred_direction')=='forward'; tun=(int(t.get('layer') or -2) if t.get('tunnel')=='yes' else 0)
    ids=[i for i in w['nodes'] if i in N]
    for a,b in zip(ids,ids[1:]): l=math.dist(N[a],N[b]); G[a].append((b,l,base,tun)); G[b].append((a,l,base*(5 if fw else 1.3),tun))
comp={}
for n0 in list(G):
    if n0 in comp: continue
    st=[n0];comp[n0]=n0
    while st:
        n=st.pop()
        for m,*_ in G[n]:
            if m not in comp: comp[m]=n0;st.append(m)
cc=collections.Counter(comp.values()); print('rail groups',[(c,[round(v) for v in N[n]]) for n,c in cc.most_common(8)])
SH=json.load(open('shapes.json')); out={}
def seg(p,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)));return math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz),t
for k,v in SH.items():
    sh=v['shape']; grid=collections.defaultdict(list)
    for i,(a,b) in enumerate(zip(sh,sh[1:])):
        for gx in range(int(min(a[0],b[0])//60)-1,int(max(a[0],b[0])//60)+2):
            for gz in range(int(min(a[1],b[1])//60)-1,int(max(a[1],b[1])//60)+2): grid[gx,gz].append((a,b))
    memo={}
    # the route shape itself, as a costly way across any gap in the mapped rails
    own=[];o=0
    for a,b in zip(sh,sh[1:]):
        l=math.dist(a,b);q=max(1,int(l//8))
        own+=[(a[0]+(b[0]-a[0])*i/q,a[1]+(b[1]-a[1])*i/q) for i in range(q)]
    own.append(sh[-1]); H=collections.defaultdict(list); cellof=collections.defaultdict(list)
    for n in G: cellof[int(N[n][0]//20),int(N[n][1]//20)].append(n)
    for i,p in enumerate(own):
        N['s',i]=p
        if i: l=math.dist(own[i-1],p); H['s',i-1].append((('s',i),l,5,None))
        for gx in(-1,0,1):
            for gz in(-1,0,1):
                for n in cellof.get((int(p[0]//20)+gx,int(p[1]//20)+gz),[]):
                    l=math.dist(N[n],p)
                    if l<14: H['s',i].append((n,l+4,5,None)); H[n].append((('s',i),l+4,5,None))
    def off(n):
        if n not in memo: p=N[n]; memo[n]=min([seg(p,a,b)[0] for a,b in grid.get((int(p[0]//60),int(p[1]//60)),[])] or [200])
        return memo[n]
    def nearest(p): return min((n for n in G),key=lambda n:math.dist(N[n],p)+off(n)*.2)
    s,e=('s',0),('s',len(own)-1); D={s:0};P={};q=[(0,s)]
    while q:
        d,n=heapq.heappop(q)
        if n==e: break
        if d>D[n]: continue
        for m,l,c,t in G.get(n,[])+H.get(n,[]):
            o=(off(n)+off(m))/2; nd=d+l*c*(9 if o>70 else 1+min(1.6,(max(0,o-2)/6)**2))
            if nd<D.get(m,1e18): D[m]=nd;P[m]=(n,t);heapq.heappush(q,(nd,m))
    if e not in P: print(k,'NOT CONNECTED'); continue
    ids=[e];tn=[]
    while ids[-1]!=s: n,t=P[ids[-1]];tn.append(t);ids.append(n)
    ids=ids[::-1];tn=tn[::-1]; pts=[N[i] for i in ids]
    # even 4 m steps, corners kept
    L=[0]
    for a,b in zip(pts,pts[1:]): L.append(L[-1]+math.dist(a,b))
    res=[];i=0;m=0
    while m<=L[-1]:
        while L[i+1]<m: i+=1
        t=(m-L[i])/((L[i+1]-L[i]) or 1); res.append((pts[i][0]+(pts[i+1][0]-pts[i][0])*t,pts[i][1]+(pts[i+1][1]-pts[i][1])*t,tn[i])); m+=4
    miss=sum(math.dist(N[a],N[b]) for a,b in zip(ids,ids[1:]) if isinstance(a,tuple) and isinstance(b,tuple)); print('   not on mapped rails, m:',round(miss),[(round(N[a][0]),round(N[a][1])) for a,b in zip(ids,ids[1:]) if isinstance(a,tuple) and not isinstance(b,tuple)][:12])
    offs=sorted(min(seg(p,a,b)[0] for a,b in (grid.get((int(p[0]//60),int(p[1]//60))) or [((9e3,9e3),(9e3,9e3))])) for p in res)
    # stops along it
    st=[];c=0
    for nm,x,z in v['stops']:
        j=min(range(c,len(res)),key=lambda j:math.hypot(res[j][0]-x,res[j][1]-z)+ (j-c)*.02); st.append([nm,j*4,round(math.hypot(res[j][0]-x,res[j][1]-z),1)]); c=j
    print(k,'m',round(L[-1]),'off shape: middle',round(offs[len(offs)//2],1),'95%',round(offs[int(len(offs)*.95)],1),'max',round(offs[-1],1),'| tunnel from',next((i*4 for i,p in enumerate(res) if p[2]),None),'| stop off max',max(q[2] for q in st),[q for q in st if q[2]>22][:4])
    out[k]=dict(head=v['head'],p=[(round(a,2),round(b,2)) for a,b,_ in res],tun=[1 if t else 0 for *_,t in res],lay=[t or 0 for *_,t in res],stops=st)
json.dump(out,open('rails.json','w'))
CELL=400;need=set()
for k,v in out.items():   # the street part and the city above the tunnel
    t=v['tun']
    if any(t):
        if k.endswith('.0'): c=t.index(1); v['cut']=[0,c]
        else: c=len(t)-1-t[::-1].index(1); v['cut']=[c+1,len(t)]
    else: v['cut']=[0,len(t)]
    a,b=v['cut']; print(k,'street part',a*4,b*4,'ends',v['p'][a],v['p'][b-1])
    for x,z in v['p'][::8]:
        for i in range(int((x-330)//CELL),int((x+330)//CELL)+1):
            for j in range(int((z-330)//CELL),int((z+330)//CELL)+1):
                nx=max(i*CELL,min(x,(i+1)*CELL));nz=max(j*CELL,min(z,(j+1)*CELL))
                if math.hypot(nx-x,nz-z)<330: need.add((i,j))
json.dump(out,open('rails.json','w'))
print('squares',len(need),'km2',len(need)*.16); json.dump(sorted(need),open('need.json','w'))
