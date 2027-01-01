# One world file for each line: both tracks with their heights, bridges, cuts, tunnels, crossings, platforms, neighbors, and the trains on it.
import json,math,pickle,collections,sys,time,glob,re
from functools import lru_cache
from multiprocessing import Pool
S='/private/tmp/claude-501/s/579149215484/scratchpad/';hyp=math.hypot
X=lambda lo:(lo+75.1585)*85270;Z=lambda la:-(la-39.9712)*111030
yes=lambda t,k:t.get(k) not in(None,'no')
RAILS='D1 D2 M L B1 B2 B3 PATCO AIR CHE CHW CYN FOX LAN NOR MED PAO TRE WAR WTR WIL'.split()
KIND=dict(L=['subway'],B1=['subway'],B2=['subway'],B3=['subway'],PATCO=['subway'],M=['light_rail','subway'],D1=['tram','light_rail'],D2=['tram','light_rail'])
TR=json.load(open(S+'c5/tracks.json'));WAYS=json.load(open(S+'lev/ways.json'))['elements']+[dict(e,side=1) for e in json.load(open(S+'c5/raw/side.json'))];XN=json.load(open(S+'lev/x.json'))['elements']
ROADS=pickle.load(open(S+'c5/r.pkl','rb'));B=pickle.load(open(S+'c5/b.pkl','rb'));WAT=pickle.load(open(S+'c5/w.pkl','rb'));PLAT=json.load(open(S+'c5/raw/plat.json'))
ROWS={l['id']:l['rows'] for l in json.load(open(S+'feed/places.json'))};NEED={tuple(q) for q in json.load(open(S+'c5/need.json'))}
CARS=json.load(open(S+'c5/cars.json'));HALF={1:9,2:7.6,3:5.8,4:4.6,5:3.6,6:2.6}
RG=collections.defaultdict(list)
for n,(c,nm,q) in enumerate(ROADS):
    for a,b in zip(q,q[1:]):
        k=int(math.dist(a,b)//40)+1
        for i in range(k+1): 
            key=(int((a[0]+(b[0]-a[0])*i/k)//50),int((a[1]+(b[1]-a[1])*i/k)//50))
            if not RG[key] or RG[key][-1]!=(n,a,b): RG[key].append((n,a,b))
BG=collections.defaultdict(list)
for i,b in enumerate(B): BG[int(b[0]//50),int(b[1]//50)].append(i)
WB=[(min(q[0] for q in w),max(q[0] for q in w),min(q[1] for q in w),max(q[1] for q in w),w) for w in WAT]
def inside(x,z,p):
    c=False
    for i in range(len(p)):
        a,b=p[i],p[i-1]
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]: c=not c
    return c
def seg(x,z,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/((dx*dx+dz*dz) or 1)));return hyp(x-a[0]-t*dx,z-a[1]-t*dz)
wet=lambda x,z:any(a<=x<=b and c<=z<=d and inside(x,z,p) for a,b,c,d,p in WB)
def smooth(v,n):
    for _ in range(n): v=[v[0]]+[(a+2*b+c)/4 for a,b,c in zip(v,v[1:],v[2:])]+[v[-1]]
    return v
def runs(f):
    o=[];i=0;n=len(f)
    while i<n:
        if f[i]:
            j=i
            while j<n and f[j]: j+=1
            o.append([i,j]);i=j
        i+=1
    return o
def tang(xs,zs):
    n=len(xs);o=[]
    for i in range(n):
        a,b=max(0,i-2),min(n-1,i+2);dx,dz=xs[b]-xs[a],zs[b]-zs[a];l=hyp(dx,dz) or 1;o.append((dx/l,dz/l))
    return o
class Near:
    def __init__(s,x,z,size=40):
        s.x,s.z,s.k=x,z,size;s.g=collections.defaultdict(list)
        for i in range(len(x)): s.g[int(x[i]//size),int(z[i]//size)].append(i)
    def __call__(s,x,z,r):
        k=s.k;a=int(r//k)+1;i,j=int(x//k),int(z//k);b=(r,-1)
        for p in range(i-a,i+a+1):
            for q in range(j-a,j+a+1):
                for n in s.g.get((p,q),()):
                    d=hyp(s.x[n]-x,s.z[n]-z)
                    if d<b[0]: b=(d,n)
        return b
def ends(v): return [v[0]]+[b-a for a,b in zip(v,v[1:])]
def dd(v,m): r=[round(q*m) for q in v];return ends(ends(r))
def rle(v,m=1):
    o=[]
    for q in v:
        q=round(q*m)
        if o and o[-2]==q: o[-1]+=1
        else: o+=[q,1]
    return o
def line(id):
    t0=time.time();kinds=KIND.get(id) or ['rail'];rail=id not in KIND;D=id[0]=='D';H=6.6 if id=='L' else 5.4;G=.05 if D else .035 if rail else .045;clr=6.3 if rail else 5.4 if D else 4.9
    ks=[w for w in WAYS if w['tags']['railway'] in kinds]
    tg=collections.defaultdict(list);P={}
    for k in('0','1'):
        t=TR[f'{id}.{k}'];xs=[q[0] for q in t['p']];zs=[q[1] for q in t['p']];n=len(xs);P[k]=dict(x=xs,z=zs,n=n,t=tang(xs,zs),lv=t['lv'],br=t['br'])
    a=P['0'];na=Near(a['x'],a['z']);nb=Near(P['1']['x'],P['1']['z'])
    # neighbors: every other track beside this one
    oth=[];lat=[[] for _ in range(a['n'])]
    lvf=lambda t:-1 if yes(t,'tunnel') and t['tunnel']!='building_passage' else 1 if yes(t,'bridge') or yes(t,'embankment') else 0
    boxx=(min(a['x'])-60,max(a['x'])+60,min(a['z'])-60,max(a['z'])+60)
    for w in ks:
        g=[(X(q['lon']),Z(q['lat'])) for q in w['geometry']];pts=[]
        if max(q[0] for q in g)<boxx[0] or min(q[0] for q in g)>boxx[1] or max(q[1] for q in g)<boxx[2] or min(q[1] for q in g)>boxx[3]: continue
        for u,v in zip(g,g[1:]):
            m=max(1,int(math.dist(u,v)//8));pts+=[(u[0]+(v[0]-u[0])*i/m,u[1]+(v[1]-u[1])*i/m) for i in range(m)]
        pts.append(g[-1]);lv=lvf(w['tags']);run=[]
        def flush():
            if len(run)>3: oth.append([q for q in run])
            run.clear()
        for j,(x,z) in enumerate(pts):
            d,i=na(x,z,34)
            if i<0: flush();continue
            u,v=pts[max(0,j-1)],pts[min(len(pts)-1,j+1)];l=math.dist(u,v) or 1;c=abs((v[0]-u[0])*a['t'][i][0]+(v[1]-u[1])*a['t'][i][1])/l;tx,tz=a['t'][i];la=-(x-a['x'][i])*tz+(z-a['z'][i])*tx
            ok=c>.93 and not(lv<0<=a['lv'][i]) and not(a['lv'][i]<0<=lv)
            if not ok: flush();continue
            if c>.97 and abs(la)<30:
                for q in range(max(0,i-1),min(a['n'],i+2)): lat[q].append(la)
            if abs(la)<1.5 or nb(x,z,1.5)[1]>=0: flush();continue
            run.append((x,z))
        flush()
    # what each path meets
    XG=collections.defaultdict(list)
    for e in XN: x,z=X(e['lon']),Z(e['lat']);XG[int(x//40),int(z//40)].append((x,z))
    def meets(p):
        o=[];n=p['n'];last={}
        for i in range(0,n-1,2):
            j=min(n-1,i+2);u=(p['x'][i],p['z'][i]);v=(p['x'][j],p['z'][j]);cand=set(RG.get((int(u[0]//50),int(u[1]//50)),()))|set(RG.get((int(v[0]//50),int(v[1]//50)),()))
            for r,c,d in cand:
                q=(v[0]-u[0])*(d[1]-c[1])-(v[1]-u[1])*(d[0]-c[0])
                if abs(q)<1e-9: continue
                s=((c[0]-u[0])*(d[1]-c[1])-(c[1]-u[1])*(d[0]-c[0]))/q;t=((c[0]-u[0])*(v[1]-u[1])-(c[1]-u[1])*(v[0]-u[0]))/q
                if 0<=s<1 and -1e-6<=t<=1+1e-6:
                    if r in last and i-last[r]<4: continue
                    last[r]=i;l=math.dist(c,d) or 1;dx,dz=(d[0]-c[0])/l,(d[1]-c[1])/l;sn=abs(dx*p['t'][i][1]-dz*p['t'][i][0])
                    if sn<.2: continue
                    x,z=c[0]+(d[0]-c[0])*t,c[1]+(d[1]-c[1])*t;gate=any(hyp(q[0]-x,q[1]-z)<24 for a_ in(-1,0,1) for b_ in(-1,0,1) for q in XG.get((int(x//40)+a_,int(z//40)+b_),()))
                    o.append(dict(i=i,c=ROADS[r][0],nm=ROADS[r][1],r=r,dx=dx,dz=dz,sn=sn,x=x,z=z,w=HALF[ROADS[r][0]],gate=gate))
        # two halves of one road count once each, the same road mapped twice counts once
        o.sort(key=lambda q:q['i']);f=[]
        for q in o:
            if f and abs(q['i']-f[-1]['i'])<3 and q['c']>=f[-1]['c'] and hyp(q['x']-f[-1]['x'],q['z']-f[-1]['z'])<7: f[-1]['gate']|=q['gate'];continue
            f.append(q)
        return f
    def shape(p):
        n=p['n'];R=meets(p);st=[0]*n
        if D:
            for i in range(n):
                x,z=p['x'][i],p['z'][i];tx,tz=p['t'][i]
                for r,c,d in RG.get((int(x//50),int(z//50)),()):
                    l=math.dist(c,d) or 1
                    if ROADS[r][0]<6 and abs((d[0]-c[0])*tx+(d[1]-c[1])*tz)/l>.95 and seg(x,z,c,d)<4.2: st[i]=1;break
            for u,v in runs([not q for q in st]):
                if v-u<12 and u>0 and v<n: st[u:v]=[1]*(v-u)
            for u,v in runs(st):
                if v-u<20: st[u:v]=[0]*(v-u)
        tun=[1 if q<0 else 0 for q in p['lv']]
        for u,v in runs([not q for q in tun]):
            if v-u<10 and u>0 and v<n: tun[u:v]=[1]*(v-u)
        short=[]
        for u,v in runs(tun):
            if v-u<(30 if u>0 and v<n else 8): tun[u:v]=[0]*(v-u);short.append((u+v)//2)
        up=[1 if q>0 else 0 for q in p['lv']]
        for u,v in runs([not q for q in up]):
            if v-u<15 and u>0 and v<n and not any(tun[u:v]) and not any(u<=q['i']<v and q['gate'] for q in R): up[u:v]=[1]*(v-u)
        ctl=[]   # (first, last, height)
        def fit(u,v,y):
            lo=max([q[2]-G*4*max(0,u-q[1],q[0]-v) for q in ctl],default=-99);hi=min([q[2]+G*4*max(0,u-q[1],q[0]-v) for q in ctl],default=99);y=max(lo,min(hi,y));ctl.append((u,v,y));return y
        deep=-8.6 if id[0]=='B' else -8
        for u,v in runs(tun):
            a1=u if u==0 else u+22;b1=v-1 if v==n else v-22
            if u>0: ctl.append((u,u,-5.3))
            if v<n: ctl.append((v-1,v-1,-5.3))
            if b1>a1: ctl.append((a1,b1,deep))
        ups=runs(up)
        if id=='PATCO':   # the Ben Franklin Bridge, high over the river
            w=[i for i in range(n) if wet(p['x'][i],p['z'][i]) and up[i]]
            if w: m=(w[0]+w[-1])//2;p['ben']=m;ctl.append((m-60,m+60,34))
        for q in R:
            q['how']='tun' if tun[q['i']] else 'under' if up[q['i']] else 'grade' if q['gate'] or D else 'over'
        for q in R:
            if q['how']=='grade' and abs(fit(q['i'],q['i'],0))>.35: q['how']='under' if ctl[-1][2]>0 else 'over'
        for u,v in sorted(ups,key=lambda q:q[0]-q[1]):
            if (v-u)>=30 or any(u-1<=q['i']<=v for q in R): fit(u,v-1,H)
        for q in R:
            if q['how']=='over': q['ty']=fit(max(0,q['i']-2),min(n-1,q['i']+2),-1.0 if q['c']==1 or not rail and id not in('M','L','PATCO') else -5.6)
        for m in short:
            if not any(abs(q['i']-m)<14 for q in R): fit(m-3,m+3,-5.6)
        cs=sorted(ctl)
        for q,r in zip(cs,cs[1:]):
            if q[2]>1 and r[2]>1 and 0<r[0]-q[1]<110: ctl.append((q[1],r[0],min(q[2],r[2])))
            if q[2]<-1 and r[2]<-1 and 0<r[0]-q[1]<80: ctl.append((q[1],r[0],max(q[2],r[2])))
        hi=[-99]*n;lo=[99]*n
        for u,v,y in ctl:
            for i in range(max(0,u),min(n,v+1)):
                if y>0: hi[i]=max(hi[i],y)
                if y<0: lo[i]=min(lo[i],y)
        for i in range(1,n): hi[i]=max(hi[i],hi[i-1]-G*4);lo[i]=min(lo[i],lo[i-1]+G*4)
        for i in range(n-2,-1,-1): hi[i]=max(hi[i],hi[i+1]-G*4);lo[i]=min(lo[i],lo[i+1]+G*4)
        y=smooth([max(0,u)+min(0,v) for u,v in zip(hi,lo)],24)
        y=[0 if abs(q)<.06 else q for q in y]
        for i in range(n):
            if tun[i] and y[i]>-4.6: tun[i]=0
        p.update(y=y,tun=tun,st=st,R=R,up=up);return p
    shape(a);b=P['1'];far=[]
    raw=dict(b);sh=None
    m=[na(b['x'][i],b['z'][i],46) for i in range(b['n'])]
    if any(q[1]<0 for q in m): sh=shape(b)
    by=[];bt=[];bs=[];own=[]
    for i,(d,j) in enumerate(m):
        same=j>=0 and (a['tun'][j]>0)==(b['lv'][i]<0 or (sh and sh['tun'][i]>0) or not sh and a['tun'][j]>0) or j>=0 and d<9
        if same: by.append(a['y'][j]);bt.append(a['tun'][j]);bs.append(a['st'][j])
        else: q=sh or shape(b);sh=q;by.append(q['y'][i]);bt.append(q['tun'][i]);bs.append(q['st'][i])
    b['y']=smooth(by,20);b['tun']=bt;b['st']=bs;b['R']=(sh or {}).get('R',[])
    # stops
    for p in(a,b):
        p['len']=[0]
        for i in range(p['n']-1): p['len'].append(p['len'][-1]+hyp(p['x'][i+1]-p['x'][i],p['z'][i+1]-p['z'][i]))
    rows=[(r[0],X(r[2]),Z(r[1])) for r in ROWS[id]]
    def stops(p,rs):
        o=[];c=0
        for nm,x,z in rs:
            i=min(range(c,p['n']),key=lambda i:hyp(p['x'][i]-x,p['z'][i]-z)+(i-c)*.0004);o.append([nm,i]);c=i
        return o
    a['stops']=stops(a,rows);b['stops']=stops(b,rows[::-1])
    # how wide the group of tracks is, then platforms, which widen it
    n=a['n'];rw=[];lw=[]
    for i in range(n):
        d,j=nb(a['x'][i],a['z'][i],15);v=lat[i][:]
        if j>=0: v.append(-(b['x'][j]-a['x'][i])*a['t'][i][1]+(b['z'][j]-a['z'][i])*a['t'][i][0])
        for sg,o in((1,rw),(-1,lw)):
            c=0
            for q in sorted(q*sg for q in v if q*sg>.8):
                if q-c<6.8: c=q
                else: break
            o.append(c)
    med=lambda v,w:[sorted(v[max(0,i-w):i+w+1])[len(v[max(0,i-w):i+w+1])//2] for i in range(len(v))]
    rw=med(rw,7);lw=med(lw,7);core=(rw[:],lw[:])
    LEN=110 if id=='L' else 45 if id=='M' else 24 if D else 125 if id=='PATCO' else 150;HI={'Suburban','Jefferson','30th Street','Penn Medicine','Temple University','Wilmington','Trenton','Fern Rock','Marcus Hook','Airport Terminal A','Airport Terminal B','Airport Terminals C-D','Airport Terminals E-F','Allen Lane','Radnor','Paoli','Exton','Ardmore','Lansdale','Elm Street','Main Street','Conshohocken','Malvern','Levittown','Secane','Ryers','Fox Chase','Wayne Junction','Wawa','Warminster','Lansdowne'}
    plats=[]
    for si,(nm,ii) in enumerate(a['stops']):
        got=[];x,z=a['x'][ii],a['z'][ii];tn=a['tun'][ii]
        for e in PLAT:
            if e['tags'].get('railway')!='platform' or not e.get('geometry'): continue
            t=e['tags'];u=yes(t,'tunnel') or t.get('location')=='underground' or yes(t,'subway') and t.get('layer','0').startswith('-') or t.get('level','0').startswith('-') or t.get('layer','0').startswith('-')
            g=[(X(q['lon']),Z(q['lat'])) for q in e['geometry']];cx=sum(q[0] for q in g)/len(g);cz=sum(q[1] for q in g)/len(g)
            if hyp(cx-x,cz-z)>170 or bool(u)!=bool(tn): continue
            pts=[]
            for u_,v_ in zip(g,g[1:]):
                m_=int(math.dist(u_,v_)//5)+1;pts+=[(u_[0]+(v_[0]-u_[0])*q/m_,u_[1]+(v_[1]-u_[1])*q/m_) for q in range(m_)]
            pts.append(g[-1]);S_=[]
            for q in pts:
                d,j=na(*q,27)
                if j>=0 and abs(j-ii)<60: tx,tz=a['t'][j];S_.append((j,-(q[0]-a['x'][j])*tz+(q[1]-a['z'][j])*tx))
            if len(S_)<max(3,len(pts)*.5): continue
            js=[q[0] for q in S_];ls=sorted(q[1] for q in S_);lo,hi=ls[len(ls)//12],ls[-1-len(ls)//12]
            if (max(js)-min(js))*4<14 or hi-lo>16: continue
            i0,i1=max(min(js),ii-46),min(max(js),ii+46);md=(i0+i1)//2;tk=sorted([0]+[q for q in lat[md]]+([] if not lat[md] else []));d,j=nb(a['x'][md],a['z'][md],24)
            if j>=0: tk.append(-(b['x'][j]-a['x'][md])*a['t'][md][1]+(b['z'][j]-a['z'][md])*a['t'][md][0])
            c=(lo+hi)/2;E=1.62;inn=max([q for q in tk if q<=c],default=None);outr=min([q for q in tk if q>c],default=None)
            if hi-lo<2.6: c0=c;lo,hi=(lo,lo+3.2) if (inn is not None and (outr is None or c-inn<outr-c)) else (hi-3.2,hi)
            if inn is not None and lo-inn<4.5: lo=inn+E
            if outr is not None and outr-hi<4.5: hi=outr-E
            if hi-lo<1.1 or min(abs(lo),abs(hi))>20: continue
            hi=min(hi,lo+9)
            got.append([i0,i1,lo,hi])
        got.sort(key=lambda q:q[0]-q[1]);keep=[]
        for q in got:
            if all(q[3]<r[2]+.3 or q[2]>r[3]-.3 for r in keep): keep.append(q)
        keep=keep[:4];h=LEN//8;i0,i1=max(1,ii-h),min(n-2,ii+h)
        # each way needs a platform on one of its two sides
        d,j=nb(a['x'][ii],a['z'][ii],24);ol=-(b['x'][j]-a['x'][ii])*a['t'][ii][1]+(b['z'][j]-a['z'][ii])*a['t'][ii][0] if j>=0 else 0
        for pos in {0.0,round(ol,2)}:
            if any(abs(q[2]-pos)<2.6 or abs(q[3]-pos)<2.6 for q in keep): continue
            side=(1 if ol<=0 else -1) if pos==0 else (1 if ol>0 else -1);edge=(rw if side>0 else lw)[ii];e=edge+1.62 if edge-abs(pos)<9 else abs(pos)+1.62
            q=[i0,i1,e,e+3.2] if side>0 else [i0,i1,-e-3.2,-e]
            if all(q[3]<r[2]+.3 or q[2]>r[3]-.3 for r in keep): keep.append(q)
        for q in keep:
            q[0]=max(1,q[0]);q[1]=min(n-2,q[1])
            # the other track must not run through a platform: keep its longest clear stretch
            run=[];best=(0,0)
            for i in range(q[0],q[1]+1):
                d,j=nb(a['x'][i],a['z'][i],24);o1=-(b['x'][j]-a['x'][i])*a['t'][i][1]+(b['z'][j]-a['z'][i])*a['t'][i][0] if j>=0 else 99
                if q[2]-1.45<o1<q[3]+1.45: run=[]
                else: run.append(i)
                if len(run)>best[1]-best[0]+1 or not best[1]: best=(run[0],run[-1]) if run else best
            if best[1]-best[0]>=5: q[0],q[1]=best
            plats.append(q+[si,1 if (nm in HI or tn or not rail and not D) else 0])
            for i in range(q[0]-1,q[1]+2):
                rw[i]=max(rw[i],q[3]-2.0);lw[i]=max(lw[i],-q[2]-2.0)
    pad=2.7
    def ease(v):
        for i in range(1,n): v[i]=max(v[i],v[i-1]-.5)
        for i in range(n-2,-1,-1): v[i]=max(v[i],v[i+1]-.5)
        return [q+pad for q in v]
    rw=ease(rw);lw=ease(lw)
    # bridges: mapped ones, over water, and over every road that runs beneath
    y=a['y'];wt=[wet(a['x'][i],a['z'][i]) if i%2==0 else 0 for i in range(n)];br=[1 if (a['br'][i] and (y[i]>2 or wt[i-i%2])) or wt[i-i%2] and not a['tun'][i] and not a['st'][i] else 0 for i in range(n)]
    if id=='L': br=[1 if q>1.2 else 0 for q in y]
    for q in a['R']:
        if y[q['i']]>2 and not a['tun'][q['i']]:
            w=int((q['w']+4)/max(.3,q['sn'])/4)+1+int(max(rw[q['i']],lw[q['i']])*math.sqrt(max(0,1-q['sn']**2))/max(.3,q['sn'])/4)
            for i in range(max(0,q['i']-w),min(n,q['i']+w+1)): br[i]=1
    for u,v in runs([not q for q in br]):
        if v-u<7 and u>0 and v<n and max(y[u:v])>1.5: br[u:v]=[1]*(v-u)
    # earth beside the tracks: how far it can slope before a building or a street
    def room(i,sg,e):
        tx,tz=a['t'][i];px,pz=-tz*sg,tx*sg;r=10
        for b_ in {b_ for u in(-1,0,1) for v in(-1,0,1) for b_ in BG.get((int(a['x'][i]//50)+u,int(a['z'][i]//50)+v),())}:
            q=B[b_]
            if hyp(q[0]-a['x'][i],q[1]-a['z'][i])>q[2]+e+12: continue
            for u,v in zip(q[7],q[7][1:]+q[7][:1]):
                k=int(math.dist(u,v)//3)+1
                for t in range(k):
                    wx,wz=u[0]+(v[0]-u[0])*t/k-a['x'][i],u[1]+(v[1]-u[1])*t/k-a['z'][i]
                    if abs(wx*tx+wz*tz)<2.6: r=min(r,wx*px+wz*pz-e-.4) if wx*px+wz*pz>e-3 else r
        for r_,c,d in RG.get((int((a['x'][i]+px*(e+4))//50),int((a['z'][i]+pz*(e+4))//50)),()):
            l=math.dist(c,d) or 1
            if abs((d[0]-c[0])*tx+(d[1]-c[1])*tz)/l<.8: continue
            w=(c[0]-a['x'][i])*px+(c[1]-a['z'][i])*pz
            if w>e-2 and seg(a['x'][i]+px*w,a['z'][i]+pz*w,c,d)<4: r=min(r,w-HALF[ROADS[r_][0]]-e-2.6)
        return max(.12,r)
    toe=[]
    for sg,ed in((1,rw),(-1,lw)):
        t=[]
        for i in range(n):
            v=abs(y[i])
            if v<.25 or a['tun'][i] or br[i] or a['st'][i]: t.append(0);continue
            if i%2: t.append(None);continue
            t.append(min(1.5*v,room(i,sg,ed[i])))
        for i in range(n):
            if t[i] is None: t[i]=t[i-1] if i and t[i-1] else (t[i+1] if i+1<n and t[i+1] else .12)
        s=[min(t[max(0,i-2):i+3]) if t[i] else 0 for i in range(n)];toe.append([sum(s[max(0,i-2):i+3])/len(s[max(0,i-2):i+3]) if s[i] else 0 for i in range(n)])
    # roads across and overhead
    cross=[];deck=[]
    for q in a['R']:
        i=q['i'];q['len']=a['len'][i]+hyp(q['x']-a['x'][i],q['z']-a['z'][i])
        if q['how']=='grade' and abs(y[i])<.4: cross.append([round(q['len'],1),round(q['dx'],3),round(q['dz'],3),round(q['w'],1),0 if a['st'][i] else 1])
        elif q['how']=='over' and not a['tun'][i]:
            top=max(0,y[i]+clr);top=0 if top<1.1 else top;pl=ROADS[q['r']][2];deck.append([round(q['len'],1),round(q['x'],1),round(q['z'],1),round(q['dx'],3),round(q['dz'],3),q['w'],round(top,2),round(q['sn'],2)])
    # the way back runs beside the way out; where it does not, it carries its own bed
    ob=[];brw=[];blw=[]
    for i,(d,j) in enumerate(m):
        o=-(b['x'][i]-a['x'][j])*a['t'][j][1]+(b['z'][i]-a['z'][j])*a['t'][j][0] if j>=0 else 99;s=1 if j>=0 and b['t'][i][0]*a['t'][j][0]+b['t'][i][1]*a['t'][j][1]>0 else -1
        if j>=0 and -lw[j]-.3<o<rw[j]+.3: ob.append(0);R_,L_=rw[j]-o,lw[j]+o;brw.append(R_ if s>0 else L_);blw.append(L_ if s>0 else R_)
        else: ob.append(1);brw.append(2.7);blw.append(2.7)
    und=[[round(q['len'],1),round((q['w']+1)/max(.3,q['sn'])+max(rw[q['i']],lw[q['i']])*math.sqrt(max(0,1-q['sn']**2))/max(.3,q['sn']),1)] for q in a['R'] if y[q['i']]>2]
    CON={}
    PL={k:[(X(r[2]),Z(r[1])) for r in ROWS[k]] for k in('G','T1','T2','T3','T4','T5','L','B1','B2','B3')};PL['T']=[q for k in('T1','T2','T3','T4','T5') for q in PL[k]];PL['B']=PL['B1']+PL['B2']+PL['B3']
    def con(nm,x,z): return ''.join(l for l in 'LBTG' if l!=id[0] and not(id=='LAN') and min(hyp(q[0]-x,q[1]-z) for q in PL[l])<140)
    XY={r[0]:(r[1],r[2]) for r in rows}
    out={}
    for k,p,R_,L_ in(('0',a,rw,lw),('1',b,brw,blw)):
        st=[[nm,round(p['len'][i],1),con(nm,*XY[nm])] for nm,i in p['stops']]
        o=dict(head=rows[-1][0] if k=='0' else rows[0][0],x=dd(p['x'],100),z=dd(p['z'],100),y=rle(p['y'],100),rw=rle(R_,10),lw=rle(L_,10),tun=runs(p['tun']),st=runs(p['st']),cross=[c[0] for c in cross] if k=='0' else sorted(round(p['len'][nb(q['x'],q['z'],40)[1]],1) for q in a['R'] if q['how']=='grade' and nb(q['x'],q['z'],40)[1]>=0),stops=st)
        if k=='0': o.update(tr=rle(toe[0],10),tl=rle(toe[1],10),br=runs(br),up=runs([1 if br[i] and y[i]>2 else 0 for i in range(n)]))
        else: o['own']=runs(ob)
        out[f'{id}.{k}']=o
    def thin(p,by):
        if len(p)<3: return p
        (ax,ay),(bx,bz)=p[0],p[-1];L=hyp(bx-ax,bz-ay) or 1;f=0;w=0
        for i in range(1,len(p)-1):
            d=abs((bx-ax)*(ay-p[i][1])-(ax-p[i][0])*(bz-ay))/L
            if d>f: f=d;w=i
        return [p[0],p[-1]] if f<by else thin(p[:w+1],by)[:-1]+thin(p[w:],by)
    O=[]
    for q in oth:
        q=[r for i in range(0,len(q),400) for r in thin(q[i:i+401],.07)[:-1]]+[q[-1]];r=[];lx=lz=0
        for x,z in q: u,v=round(x*10),round(z*10);r+=[u-lx,v-lz];lx,lz=u,v
        O.append(r)
    # the trains
    con_={}
    for f in sorted(glob.glob(S+'rec*/rail-*.json')) if rail else []:
        try:
            for t in json.load(open(f)):
                if t.get('consist'): con_[t['trainno']]=t['consist'].split(',')
        except Exception: pass
    CN={'L':6,'B1':5,'B2':5,'B3':2,'PATCO':4};run=[]
    for c in CARS:
        if c['l']!=id: continue
        d=1 if c['up'] else 0;p=(a,b)[d];k=[];last=None
        for t,x,z,pos in c['k']:
            lo,hi=(0,p['n']) if last is None else (max(0,last-14),min(p['n'],last+70));i=min(range(lo,hi),key=lambda i:hyp(p['x'][i]-x,p['z'][i]-z));last=i;tx,tz=p['t'][i];s=p['len'][i]+(x-p['x'][i])*tx+(z-p['z'][i])*tz;s=max(k[-1][1] if k else 0,s);k.append([t,round(s,1)])
        q=[k[0]]
        for i in range(1,len(k)-1):
            u,v,w=q[-1],k[i],k[i+1];g=u[1]+(w[1]-u[1])*(v[0]-u[0])/((w[0]-u[0]) or 1)
            if abs(g-v[1])>1.2 or v[0]-u[0]>=30: q.append(v)
        if len(k)>1: q.append(k[-1])
        if len(q)<2: continue
        e=dict(l=id,d=d,no=c['no'],k=q)
        if rail: e['n']=len(con_.get(c['no'],[0]*4));e['cs']=con_.get(c['no'],[])
        elif id in CN: e['n']=CN[id]
        if c['sched']: e['sch']=c['first']
        run.append(e)
    # squares, water and the tall buildings beyond them
    sq=set()
    for p in(a,b):
        for x,z in list(zip(p['x'],p['z']))[::8]:
            for i in range(int((x-230)//400),int((x+230)//400)+1):
                for j in range(int((z-230)//400),int((z+230)//400)+1):
                    if hyp(max(i*400,min(x,i*400+400))-x,max(j*400,min(z,j*400+400))-z)<230: sq.add((i,j))
    sq&=NEED;wa=[w for a_,b_,c_,d_,w in WB if any(i*400<b_ and i*400+400>a_ and j*400<d_ and j*400+400>c_ for i,j in sq)]
    ex=Near(a['x'][::20],a['z'][::20],2000);tall=[]
    for q in B:
        if q[4]>62 and q[6]>300 and (int(q[0]//400),int(q[1]//400)) not in sq and ex(q[0],q[1],5200)[1]>=0: tall.append(q)
    f1=lambda p:(lambda o:[o.extend(((round(u*10)-o_[0]),(round(v*10)-o_[1]))) or o_.__setitem__(slice(None),[round(u*10),round(v*10)]) for u,v in p] and o)([]) if 0 else None
    def flat(p):
        o=[];lx=lz=0
        for u,v in p: u,v=round(u*10),round(v*10);o+=[u-lx,v-lz];lx,lz=u,v
        return o
    SK=[[round(q[3]*10),(-1 if re.search('Liberty|City Hall',q[5]) else 1)*round((q[4]-q[3])*10) if q[4]-q[3]>18 else 0]+flat(q[7]) for q in tall]
    pl=[[q[0],q[1],round(q[2],2),round(q[3],2),q[4],q[5]] for q in plats]
    res=dict(line=id,paths=out,oth=O,plats=pl,cross=cross,deck=deck,und=und,ben=a.get('ben'),cars=run,sq=sorted(sq),water=[[v for q in w for v in q] for w in wa],sky=SK)
    json.dump(res,open(S+f'c5/out/{id}.json','w'),separators=(',',':'));pickle.dump(dict(x=a['x'],z=a['z'],y=y,rw=rw,lw=lw,tun=a['tun'],toe=toe,t=a['t'],b=[(b['x'][i],b['z'][i],b['tun'][i]) for i in range(b['n']) if ob[i]],up=br,st=a['st']),open(S+f'c5/out/{id}.pkl','wb'))
    hw=collections.Counter(q['how'] for q in a['R']);L_=a['n']*4/1000
    return f"{id} {L_:.1f} km, tunnel {sum(a['tun'])*4/1000:.1f}, raised {sum(1 for q in y if q>1)*4/1000:.1f}, cut {sum(1 for i in range(n) if y[i]<-1 and not a['tun'][i])*4/1000:.1f}, height {min(y):.1f}..{max(y):.1f}, street {sum(a['st'])*4/1000:.1f} | roads {dict(hw)} decks up {sum(1 for d in deck if d[6]>0)} of {len(deck)} | plats {len(pl)} at {len(rows)} stops | beside {len(oth)} | own bed back {sum(ob)*4/1000:.1f} km | cars {len(run)} | squares {len(sq)} | tall {len(tall)} | {len(json.dumps(res,separators=(',',':')))>>10} KB, {time.time()-t0:.0f} s"
if __name__=='__main__':
    ids=sys.argv[1:] or RAILS;big='WIL PAO TRE LAN WTR WAR MED NOR PATCO CHW'.split();ids=sorted(ids,key=lambda k:big.index(k) if k in big else 99)
    with Pool(8) as pool:
        for r in pool.imap_unordered(line,ids,chunksize=1): print(r,flush=True)
