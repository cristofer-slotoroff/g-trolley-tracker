# For every line: where it runs underground, at street level or raised, and where it crosses a road, in stop numbers.
import json,math,heapq,collections
S='/private/tmp/claude-501/s/579149215484/scratchpad/'
ways=json.load(open(S+'lev/ways.json'))['elements'];xs=json.load(open(S+'lev/x.json'))['elements'];L={l['id']:l for l in json.load(open(S+'places.json'))}
X=lambda lo:(lo+75.1585)*85270; Z=lambda la:(la-39.9712)*111030
yes=lambda t,k:t.get(k) not in(None,'no')
def lev(t):
    y=int(float((t.get('layer') or '0').split(';')[0]))
    if yes(t,'tunnel') and t.get('tunnel')!='building_passage': return -1
    if t.get('tunnel')=='building_passage': return 0
    if yes(t,'bridge') : return 1
    if yes(t,'embankment'): return 1
    return 0
KIND={'rail':['rail'],'L':['subway'],'B1':['subway'],'B2':['subway'],'B3':['subway'],'PATCO':['subway'],'M':['light_rail','subway','rail'],'D1':['tram','light_rail'],'D2':['tram','light_rail'],'T':['tram','light_rail'],'G':['tram']}
def graph(kinds):
    G=collections.defaultdict(list);P={}
    for w in ways:
        if w['tags']['railway'] not in kinds: continue
        l=lev(w['tags']);n=w.get('nodes');g=w['geometry']
        ids=[(round(q['lat'],7),round(q['lon'],7)) for q in g]
        for i in ids: P[i]=(X(i[1]),Z(i[0]))
        for a,b in zip(ids,ids[1:]):
            h=math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1]);G[a].append((b,h,l,w['tags'].get('name','')));G[b].append((a,h,l,w['tags'].get('name','')))
    cell=collections.defaultdict(list)
    for i,(x,z) in P.items(): cell[int(x//250),int(z//250)].append(i)
    return G,P,cell
cache={}
def route(kinds,a,b):
    k=tuple(kinds)
    if k not in cache: cache[k]=graph(kinds)
    G,P,cell=cache[k]
    def near(p,r):
        x,z=X(p[1]),Z(p[0]);c=[]
        for i in range(int((x-r)//250),int((x+r)//250)+1):
            for j in range(int((z-r)//250),int((z+r)//250)+1):
                for q in cell.get((i,j),()):
                    h=math.hypot(P[q][0]-x,P[q][1]-z)
                    if h<r: c.append((h,q))
        return sorted(c)[:60]
    A=near(a,320);B=dict((q,h) for h,q in near(b,320))
    if not A or not B: return None
    straight=math.hypot(X(a[1])-X(b[1]),Z(a[0])-Z(b[0]));D={};H=[];prev={}
    for h,q in A: D[q]=h*3;heapq.heappush(H,(h*3,q,None))
    best=None;done=set()
    while H:
        d,q,f=heapq.heappop(H)
        if q in done: continue
        done.add(q)
        if q in B and (best is None or d+B[q]*3<best[0]): best=(d+B[q]*3,q)
        if best and d>best[0]: break
        if d>straight*2.2+2500: break
        for r,h,l,nm in G[q]:
            if d+h<D.get(r,1e18): D[r]=d+h;prev[r]=(q,h,l);heapq.heappush(H,(d+h,r,q))
    if not best: return None
    out=[];q=best[1]
    while q in prev: p,h,l=prev[q];out.append((P[p],P[q],h,l));q=p
    return out[::-1]
XC=collections.defaultdict(list)
for e in xs: XC[int(X(e['lon'])//100),int(Z(e['lat'])//100)].append((X(e['lon']),Z(e['lat']),e['tags']['railway'],e['id']))
res={}
for id in [k for k in L if L[k]['kind']!='bus'] if 'kind' in next(iter(L.values())) else 'G T1 T2 T3 T4 T5 D1 D2 M L B1 B2 B3 PATCO AIR CHE CHW CYN FOX LAN NOR MED PAO TRE WAR WTR WIL'.split():
    rows=L[id]['rows'];kinds=KIND.get(id) or KIND.get(id[0] if id[0]=='T' and id[1:].isdigit() else '') or ['rail'];seg=[];cr=[];miss=[]
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        r=route(kinds,(a[1],a[2]),(b[1],b[2]))
        if r is None or not r: miss.append(a[0]);seg.append((i,i+1,None));continue
        T=sum(q[2] for q in r) or 1;g=0
        for p,q,h,l in r:
            seg.append((i+g/T,i+(g+h)/T,l,h))
            for c in range(int(min(p[0],q[0])//100),int(max(p[0],q[0])//100)+1):
                for d in range(int(min(p[1],q[1])//100),int(max(p[1],q[1])//100)+1):
                    for x,z,k,n in XC.get((c,d),()):
                        t=((x-p[0])*(q[0]-p[0])+(z-p[1])*(q[1]-p[1]))/(h*h or 1)
                        if -.01<=t<=1.01 and math.hypot(p[0]+t*(q[0]-p[0])-x,p[1]+t*(q[1]-p[1])-z)<2: cr.append((round(i+(g+t*h)/T,3),n,k))
            g+=h
    res[id]=dict(seg=seg,cr=sorted(set(cr)),miss=miss)
json.dump(res,open(S+'lev/raw.json','w'))
for id,r in res.items():
    m=collections.Counter()
    for q in r['seg']:
        if q[2] is not None: m[q[2]]+=q[3]
    t=sum(m.values()) or 1;print(id,f'{t/1000:.1f} km under {m[-1]/t:.0%} street {m[0]/t:.0%} raised {m[1]/t:.0%} crossings {len(r["cr"])}','no track found: '+', '.join(r['miss']) if r['miss'] else '')
