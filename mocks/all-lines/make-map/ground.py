# The ground under the lines: water, parks, streets, downtown towers and place names, in 2 meter steps from Broad and Girard (x east, y south). Packed small for ground.js.
# Sources: OpenStreetMap (water, parks, roads outside the city, place names), City of Philadelphia (street centerlines, building heights).
import json,math,base64,re,sys,collections
sys.setrecursionlimit(50000)
S='/private/tmp/claude-501/s/579149215484/scratchpad/';O=S+'real/osm/'
X=lambda lo:(lo+75.1585)*85270; Y=lambda la:(la-39.9712)*-111030
els=lambda k:json.load(open(O+k+'.json'))['elements']
def thin(p,by):
    if len(p)<3: return p
    keep=[False]*len(p);keep[0]=keep[-1]=True;st=[(0,len(p)-1)]
    while st:
        a,b=st.pop();(ax,ay),(bx,by_)=p[a],p[b];L=math.hypot(bx-ax,by_-ay);far=0;at=0
        for i in range(a+1,b):
            d=abs((bx-ax)*(ay-p[i][1])-(ax-p[i][0])*(by_-ay))/L if L>1 else math.hypot(p[i][0]-ax,p[i][1]-ay)
            if d>far: far=d;at=i
        if far>by: keep[at]=True;st+=[(a,at),(at,b)]
    return [q for q,k in zip(p,keep) if k]
def area(r): return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
def stitch(ways):
    ways=[list(w) for w in ways if len(w)>1];out=[]
    while ways:
        c=ways.pop()
        while c[0]!=c[-1]:
            for i,w in enumerate(ways):
                if w[0]==c[-1]: c+=w[1:];break
                if w[-1]==c[-1]: c+=w[::-1][1:];break
                if w[-1]==c[0]: c=w[:-1]+c;break
                if w[0]==c[0]: c=w[::-1][:-1]+c;break
            else: break
            ways.pop(i)
        out.append(c)
    return out
G=lambda g:[(round(X(p['lon']),1),round(Y(p['lat']),1)) for p in g if p]
def polys(e):
    if e['type']=='way': return [G(e['geometry'])],[]
    return [r for r in stitch([G(m['geometry']) for m in e['members'] if m.get('geometry') and m['role']!='inner'])],[r for r in stitch([G(m['geometry']) for m in e['members'] if m.get('geometry') and m['role']=='inner'])]
def ears(outer,holes):   # one outline and its islands to triangles
    p=outer[:-1] if outer[0]==outer[-1] else outer[:]
    if area(p)<0: p=p[::-1]
    for h in sorted(holes,key=lambda h:-max(q[0] for q in h)):
        h=h[:-1] if h[0]==h[-1] else h[:]
        if area(h)>0: h=h[::-1]
        k=max(range(len(h)),key=lambda i:h[i][0]);hx,hy=h[k];best=None
        for i in range(len(p)):
            a,b=p[i],p[(i+1)%len(p)]
            if (a[1]<=hy<=b[1] or b[1]<=hy<=a[1]) and a[1]!=b[1]:
                x=a[0]+(hy-a[1])/(b[1]-a[1])*(b[0]-a[0])
                if x>=hx and (best is None or x<best[0]): best=(x,i,i if a[0]>b[0] else (i+1)%len(p))
        if not best: continue
        x,i,m=best;cr=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);A,B_,C=(hx,hy),(x,hy),p[m];s=1 if cr(A,B_,C)>0 else -1;cand=[j for j in range(len(p)) if j!=m and cr(A,B_,p[j])*s>=0 and cr(B_,C,p[j])*s>=0 and cr(C,A,p[j])*s>=0 and cr(p[j-1],p[j],p[(j+1)%len(p)])<0]
        if cand: m=min(cand,key=lambda j:(abs(math.atan2(p[j][1]-hy,p[j][0]-hx)),p[j][0]))
        p=p[:m+1]+h[k:]+h[:k+1]+p[m:]
    n=len(p);nx=list(range(1,n))+[0];pv=[n-1]+list(range(n-1));tri=[];cr=lambda a,b,c:(p[b][0]-p[a][0])*(p[c][1]-p[a][1])-(p[b][1]-p[a][1])*(p[c][0]-p[a][0])
    left=n;i=0;stop=0
    while left>3 and stop<left*2:
        a,b,c=pv[i],i,nx[i];ok=cr(a,b,c)>0
        if ok:
            q=nx[c];x0=min(p[a][0],p[b][0],p[c][0]);x1=max(p[a][0],p[b][0],p[c][0]);y0=min(p[a][1],p[b][1],p[c][1]);y1=max(p[a][1],p[b][1],p[c][1])
            while q!=a:
                if x0<=p[q][0]<=x1 and y0<=p[q][1]<=y1 and p[q] not in(p[a],p[b],p[c]) and cr(a,b,q)>=0 and cr(b,c,q)>=0 and cr(c,a,q)>=0: ok=False;break
                q=nx[q]
        elif cr(a,b,c)==0: nx[a]=c;pv[c]=a;left-=1;i=c;stop=0;continue
        if ok: tri.append((a,b,c));nx[a]=c;pv[c]=a;left-=1;stop=0;i=nx[c]
        else: i=c;stop+=1
    if left==3: tri.append((pv[i],i,nx[i]))
    return p,tri
def shapes(list_,by,least,box=None):
    V=[];T=[];bad=0;n=0
    for e in list_:
        out,inn=polys(e);inn=[thin(h,by) for h in inn if abs(area(h))>least*.6];inn=[h for h in inn if len(h)>3]
        for o in out:
            if len(o)<4 or abs(area(o))<least: continue
            o=thin(o,by)
            if len(o)<4: continue
            xs=[q[0] for q in o];ys=[q[1] for q in o]
            if box and (max(xs)<box[0] or min(xs)>box[2] or max(ys)<box[1] or min(ys)>box[3]): continue
            inside=lambda pt:sum((a[1]>pt[1])!=(b[1]>pt[1]) and pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0] for a,b in zip(o,o[1:]+o[:1]))%2
            p,t=ears(o,[h for h in inn if inside(h[0])]);want=abs(area(o))-sum(abs(area(h)) for h in inn if inside(h[0]));got=sum(abs((p[b][0]-p[a][0])*(p[c][1]-p[a][1])-(p[b][1]-p[a][1])*(p[c][0]-p[a][0]))/2 for a,b,c in t)
            if abs(got-want)>want*.03: bad+=1;print('   cut',e.get('id'),e['type'],len(o),round(got/1e6,2),'of',round(want/1e6,2),'km2 at',[round(v/1000) for v in o[0]])
            k=len(V);V+=p;T+=[tuple(k+q for q in x) for x in t];n+=1
    print('  shapes',n,'points',len(V),'badly cut',bad);return V,T
# ---- packing: every number as the step from the one before, in as few bytes as it needs ----
def var(nums):
    b=bytearray()
    for v in nums:
        v=(v<<1)^(v>>63) if v<0 else v<<1
        while v>127: b.append(v&127|128);v>>=7
        b.append(v)
    return base64.b64encode(bytes(b)).decode()
def flat(points):
    o=[];x=y=0
    for a,b in points: a,b=round(a/2),round(b/2);o+=[a-x,b-y];x,y=a,b
    return o
def packshape(s): V,T=s;i=[k for t in T for k in t];return [var(flat(V)),var([a-b for a,b in zip(i,[0]+i)])]
def packlines(L):
    n=[len(p) for p in L];return [var(n),var(flat([q for p in L for q in p]))]
out={}
BOX=(-68000,-48000,46000,46000)
# ---- water ----
seen=set();water=[]
for k in('relwater','river2','river'):
    for e in els(k):
        if e['id'] in seen or not(e.get('members') or e.get('geometry')): continue
        seen.add(e['id']);water.append(e)
coast=stitch([G(e['geometry']) for e in els('coast')]);print('coast',[(len(c),c[0]==c[-1],[round(v/1000) for v in(*c[0],*c[-1])]) for c in sorted(coast,key=len,reverse=True)[:6]])
json.dump([c for c in sorted(coast,key=len,reverse=True)[:3]],open(S+'real/coast3.json','w'))
opens=sorted([c for c in coast if c[0]!=c[-1]],key=len,reverse=True);isles=[c for c in coast if c[0]==c[-1]]
# the bay: the two longest open shores, joined at both ends
ring=list(opens[0])+[(-29000,58000),(-24500,70000),(-20000,84000),(-31000,84000),(-33500,66000),(-36000,54000)]   # one shore runs up one side of the river and down the other; below the map it is closed off
ring=ring+[ring[0]];water.append(dict(type='bay',ring=ring,isles=isles))
_p=polys
polys=lambda e:([e['ring']],e['isles']) if e['type']=='bay' else _p(e)
W=shapes(water,9,16000,BOX);out['water']=packshape(W)
# ---- parks ----
P=[e for e in els('parks')+els('relparks') if (e.get('members') or e.get('geometry'))];ids=set();P=[e for e in P if not(e['id'] in ids or ids.add(e['id']))]
out['parks']=packshape(shapes(P,7,22000))
# ---- roads ----
def chain(ways):   # pieces that meet end to end become one line
    ends=collections.defaultdict(list)
    for i,w in enumerate(ways): ends[w[0]].append(i);ends[w[-1]].append(i)
    used=[False]*len(ways);res=[]
    for i,w in enumerate(ways):
        if used[i]: continue
        used[i]=True;c=list(w)
        for _ in range(2):
            while True:
                k=[j for j in ends[c[-1]] if not used[j]]
                if len(ends[c[-1]])!=2 or not k: break
                j=k[0];used[j]=True;n=ways[j];c+=n[1:] if n[0]==c[-1] else n[::-1][1:]
            c=c[::-1]
        res.append(c)
    return res
def roads(ways,by,least=0): return [q for q in (thin(c,by) for c in chain([w for w in ways if len(w)>1])) if len(q)>1 and math.dist(q[0],q[-1])>=least]
city=json.load(open(S+'real/streets.json'));C=collections.defaultdict(list)
for f in city:
    c=f['attributes']['class']
    for g in f['geometry']['paths']: C[c].append([(round(X(a),1),round(Y(b),1)) for a,b in g])
cells=set();
for c in C:
    for g in C[c]:
        for q in g: cells.add((int(q[0]//400),int(q[1]//400)))
incity=lambda g:sum((int(q[0]//400),int(q[1]//400)) in cells for q in g)>len(g)*.6
fast=[G(e['geometry']) for e in els('fast')];main=[G(e['geometry']) for e in els('main') if not incity(G(e['geometry']))]
small=[G(e['geometry']) for k in('west','camden') for e in els(k) if not incity(G(e['geometry']))]
R={'fast':roads(fast,8,60),'main':roads(C[2]+main,6,40),'mid':roads(C[3],4,20),'small':roads(C[4]+C[5]+small,3,25)}
for k,v in R.items(): out[k]=packlines(v);print(k,len(v),'lines',sum(map(len,v)),'points',(len(out[k][0])+len(out[k][1]))>>10,'KB')
# ---- names of the main streets, each with its own course ----
SAY={'ST':'St','AVE':'Av','BLVD':'Blvd','RD':'Rd','DR':'Dr','PIKE':'Pike','LN':'Ln','PKWY':'Pkwy','PL':'Pl','EXPY':'Expy'};BY=collections.defaultdict(list)
for f in city:
    a=f['attributes']
    if a['class'] in(2,3) and a['st_name'] and a['st_type'] in SAY and not re.search('RAMP',a['st_name']):
        n=re.sub(r'\bMc([a-z])',lambda m:'Mc'+m[1].upper(),re.sub(r'(\d)(St|Nd|Rd|Th)\b',lambda m:m[1]+m[2].lower(),a['st_name'].title()))+' '+SAY[a['st_type']]
        for g in f['geometry']['paths']: BY[n,a['class']].append([(round(X(p),1),round(Y(q),1)) for p,q in g])
ST=[(n,c,q) for (n,c),w in BY.items() for q in roads(w,9,500)];ST.sort(key=lambda t:(t[1],-sum(math.dist(a,b) for a,b in zip(t[2],t[2][1:]))));out['streetnames']=[[t[0] for t in ST],var([t[1] for t in ST]),*packlines([t[2] for t in ST])];print('street names',len(ST),[t[0] for t in ST[:12]],len(json.dumps(out['streetnames']))>>10,'KB')
# ---- downtown: every building over 115 feet, at its real height ----
B=[]
for f in json.load(open(S+'c3/raw/tall.json')):
    g=[(X(a),Y(b)) for a,b in f['geometry']['rings'][0]];h=(f['attributes']['approx_hgt'] or f['attributes']['max_hgt'])*.3048;g=thin(g,3)
    if len(g)>3 and abs(area(g))>150: B.append((g[:-1] if area(g[:-1])>0 else g[:-1][::-1],round(h)))
out['tall']=[var([len(b[0]) for b in B]),var(flat([q for b in B for q in b[0]])),var([b[1] for b in B])];print('towers',len(B),'tallest',max(b[1] for b in B),'m')
# ---- names ----
N=[]
for e in els('places'):
    t=e['tags'];x,y=X(e['lon']),Y(e['lat']);k=t['place'];pop=int(re.sub(r'\D','',t.get('population','') or '0') or 0)
    if not(BOX[0]<x<BOX[2] and BOX[1]<y<BOX[3]) or re.search(r'Township|CDP',t['name']): continue
    rank={'city':0,'town':2,'borough':2,'suburb':2,'village':3,'quarter':3,'neighbourhood':3}[k]
    if t['name'] in('Philadelphia','Camden','Trenton','Wilmington'): rank=0
    elif pop>15000: rank=1
    N.append([t['name'],round(x/2),round(y/2),rank])
N.sort(key=lambda n:n[3]);out['names']=N;print('names',len(N),collections.Counter(n[3] for n in N),[n[0] for n in N if n[3]==0])
# ---- the lines ----
L=json.load(open(S+'real/lines.json'))
out['lines']={k:[var(flat([(a,-b) for a,b in zip(v['p'][::2],v['p'][1::2])])),1 if 'i' in v else 0,var([a-b for a,b in zip(v.get('i') or v['d'],[0]+(v.get('i') or v['d']))])] for k,v in L.items()}
s='// Made by make-map/ground.py. Streets, water, parks and place names: OpenStreetMap contributors and the City of Philadelphia.\nconst GROUND='+json.dumps(out,separators=(',',':'),ensure_ascii=False)+';'
open(sys.argv[1],'w').write(s);print(len(s)>>10,'KB in all')
