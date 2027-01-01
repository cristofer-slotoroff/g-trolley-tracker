# The true course of every line, on the ground, in meters from Broad and Girard (x east, y south). Tracks: OpenStreetMap. Buses: SEPTA's own route shapes.
import json,math,sys,collections,csv,io,zipfile,re
S='/private/tmp/claude-501/s/579149215484/scratchpad/'
src=open(S+'lev/level.py').read().split('XC=collections')[0]; exec(src)
def path(kinds,a,b,start=None):   # like route(), but it can be told where to begin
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
    A=[(0,start)] if start else near(a,320);B=dict((q,h) for h,q in near(b,320))
    if not A or not B: return None
    straight=math.hypot(X(a[1])-X(b[1]),Z(a[0])-Z(b[0]));D={};H=[];prev={};best=None;done=set()
    for h,q in A: D[q]=h*3;heapq.heappush(H,(h*3,q))
    while H:
        d,q=heapq.heappop(H)
        if q in done: continue
        done.add(q)
        if q in B and (best is None or d+B[q]*3<best[0]): best=(d+B[q]*3,q)
        if best and d>best[0]: break
        if d>straight*2.2+2500: break
        for r,h,l,nm in G[q]:
            if d+h<D.get(r,1e18): D[r]=d+h;prev[r]=q;heapq.heappush(H,(d+h,r))
    if not best: return None
    ids=[best[1]]
    while ids[-1] in prev: ids.append(prev[ids[-1]])
    return best[0],ids[::-1],[P[i] for i in ids[::-1]]
def thin(p,by):
    if len(p)<3: return p
    (ax,ay),(bx,by_)=p[0],p[-1];L=math.hypot(bx-ax,by_-ay) or 1;far=0;at=0
    for i in range(1,len(p)-1):
        d=abs((bx-ax)*(ay-p[i][1])-(ax-p[i][0])*(by_-ay))/L if L>2 else math.hypot(p[i][0]-ax,p[i][1]-ay)
        if d>far: far=d;at=i
    return [p[0],p[-1]] if far<by else thin(p[:at+1],by)[:-1]+thin(p[at:],by)
sys.setrecursionlimit(20000)
_rs=collections.defaultdict(list);_z=zipfile.ZipFile(S+'gtfs/google_rail.zip')
for t in csv.DictReader(io.TextIOWrapper(_z.open('shapes.txt'),'utf-8-sig')): _rs[t['shape_id'].strip()].append((int(t['shape_pt_sequence']),X(float(t['shape_pt_lon'])),Z(float(t['shape_pt_lat']))))
def railshape(a,b):
    best=[a,b];score=1e18
    for v in _rs.values():
        p=[q[1:] for q in sorted(v)];i=min(range(len(p)),key=lambda k:math.dist(p[k],a));j=min(range(len(p)),key=lambda k:math.dist(p[k],b));c=math.dist(p[i],a)+math.dist(p[j],b)
        if i!=j and c<score and c<900: score=c;best=p[i:j+1] if i<j else p[j:i+1][::-1]
    return best
places=json.load(open(S+'feed/places.json'));L={l['id']:l['rows'] for l in places};RAILS='G T1 T2 T3 T4 T5 D1 D2 M L B1 B2 B3 PATCO AIR CHE CHW CYN FOX LAN NOR MED PAO TRE WAR WTR WIL'.split()
out={};note=[]
for id in RAILS:
    rows=L[id];kinds=KIND.get(id) or KIND.get(id[0] if id[0]=='T' and id[1:].isdigit() else '') or ['rail'];pts=[];idx=[0];end=None;by=3 if kinds!=['rail'] else 6
    keep=None
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        if b[0]=='Frankford-Delaware': idx.append(len(pts)-1);keep=a;continue   # a loop the G never uses: 0 of 925 passes
        if keep: a=keep;keep=None
        A,B_=(a[1],a[2]),(b[1],b[2]);free=path(kinds,A,B_);tied=path(kinds,A,B_,end) if end else None
        r=tied if tied and free and tied[0]<free[0]*1.25+250 else free
        if not r: seg=railshape((X(a[2]),Z(a[1])),(X(b[2]),Z(b[1])));note.append(f'{id} no track {a[0]} to {b[0]}, SEPTA shape with {len(seg)} points');end=None
        else: seg=r[2];end=r[1][-1]
        if len(seg)<2: seg=[seg[0],seg[0]] if seg else [pts[-1]]*2
        if pts:
            j=math.hypot(seg[0][0]-pts[-1][0],seg[0][1]-pts[-1][1])
            if j>25: note.append(f'{id} jump {j:.0f} m at {a[0]}')
            seg=[pts[-1]]+seg[1:]
        seg=thin(seg,by); pts+=seg if not pts else seg[1:]; idx.append(len(pts)-1)
    off=[math.hypot(pts[k][0]-X(r[2]),pts[k][1]-Z(r[1])) for k,r in zip(idx,rows)]
    out[id]=dict(p=pts,i=idx); print(id,len(pts),'points',f'{sum(math.hypot(q[0]-p[0],q[1]-p[1]) for p,q in zip(pts,pts[1:]))/1000:.1f} km','worst stop off its track',round(max(off)),'m',rows[off.index(max(off))][0])
print('\n'.join(note))
# buses
z=zipfile.ZipFile(S+'gtfs/google_bus.zip');T=csv.DictReader(io.TextIOWrapper(z.open('trips.txt'),'utf-8-sig'));count=collections.defaultdict(collections.Counter)
for t in T: count[t['route_id']][t['shape_id']]+=1
buses=[l for l in places if l['id'] not in RAILS];want={}
for l in buses:
    for s,n in count[l['id']].most_common(6): want[s]=[]
f=io.TextIOWrapper(z.open('shapes.txt'),'utf-8-sig');head=f.readline().strip().split(',');I=[head.index(k) for k in('shape_id','shape_pt_lat','shape_pt_lon','shape_pt_sequence')]
for line in f:
    c=line.rstrip('\n').split(',')
    if c[I[0]] in want: want[c[I[0]]].append((int(c[I[3]]),X(float(c[I[2]])),Z(float(c[I[1]]))))
miss=0
for l in buses:
    rows=[(X(r[2]),Z(r[1])) for r in l['rows']];best=None
    for s,n in count[l['id']].most_common(6):
        p=[q[1:] for q in sorted(want[s])]
        if len(p)<2: continue
        if math.hypot(p[0][0]-rows[0][0],p[0][1]-rows[0][1])>math.hypot(p[-1][0]-rows[0][0],p[-1][1]-rows[0][1]): p=p[::-1]
        # every stop in order along the shape: the cheapest way through
        p=thin(p,5);cum=[0]
        for a,b in zip(p,p[1:]): cum.append(cum[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
        g=[];d=0
        while d<cum[-1]: g.append(d);d+=40
        g.append(cum[-1]);G2=[];k=0
        for d in g:
            while k<len(cum)-2 and cum[k+1]<d: k+=1
            t=(d-cum[k])/((cum[k+1]-cum[k]) or 1);G2.append((p[k][0]+(p[k+1][0]-p[k][0])*t,p[k][1]+(p[k+1][1]-p[k][1])*t))
        cost=[0]*len(g);back=[]
        for x,y in rows:
            m=1e18;mi=0;nc=[];bk=[]
            for j,(u,v) in enumerate(G2):
                if cost[j]<m: m=cost[j];mi=j
                nc.append(m+min(400,math.hypot(u-x,v-y))**2);bk.append(mi)
            cost=nc;back.append(bk)
        j=min(range(len(cost)),key=cost.__getitem__);c=cost[j]/len(rows)
        if best is None or c<best[0]:
            at=[]
            for bk in reversed(back): at.append(j);j=bk[j]
            best=(c,p,cum,[g[a] for a in reversed(at)])
    if not best: miss+=1;out[l['id']]=dict(p=rows,i=list(range(len(rows))));continue
    c,p,cum,at=best;out[l['id']]=dict(p=p,d=[round(a) for a in at])
print(len(buses),'bus routes, no shape for',miss)
R=lambda v:round(v)
for v in out.values(): q=v.pop('p');v['p']=[R(c) for a in q for c in a]
json.dump(out,open(S+'real/lines.json','w'),separators=(',',':'));print(len(json.dumps(out,separators=(',',':')))>>10,'KB')
