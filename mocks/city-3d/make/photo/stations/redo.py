# up to N different views for each station still without a good one: at its steps, from a crossing, or at the platform's edge
import json,sys,math
src=open('stations.py').read();exec(src[:src.index("none=[k for k in T")]);N=int(sys.argv[1]);RD=json.load(open(sys.argv[2]));OUTF=sys.argv[3]
SKIP=json.load(open(sys.argv[4])) if len(sys.argv)>4 else {}
Q=json.load(open('steps.json'));steps=[q['g'] for q in Q if q['k']=='steps'];cross=[q['g'][0] for q in Q if q['k']=='x' and q['t'].get('railway') in('level_crossing','crossing','tram_level_crossing','tram_crossing')]
PL=[[(X(p['lon']),Z(p['lat'])) for p in e['geometry'] if p] for e in O if e['type']=='way' and (e['tags'].get('railway')=='platform' or e['tags'].get('public_transport')=='platform') and e.get('geometry')]
M=json.load(open('meta2.json'))
def pd(g,ps):return min(near(g,p)[0] for p in ps)
i0=src.index("R=[]  ");i1=src.index("want={}");exec(src[i0:i1])
TT={};want={}
for k in RD:
    v=G[k];flat=k[0]=='D';ps=[(q['cx'],q['cz']) for q in v];sp=[(q['x'],q['z']) for q in v];und=all(q['under'] for q in v);t=[]
    pl=[] if und else [g for g in PL if len(g)>1 and pd(g,ps)<(9 if flat else 16)]
    ref=pl or []
    dp=lambda p:min([near(g,p)[0] for g in ref] or [min(H(p[0]-a[0],p[1]-a[1]) for a in sp)])
    for g in steps:
        for p,o in((g[0],g[-1]),(g[-1],g[0])):
            d=dp(p) if not und else min(H(p[0]-a[0],p[1]-a[1]) for a in ps)
            if d<(24 if flat else 45 if not und else 105):t.append(('s',p[0],p[1],.15,None))
    for g in pl:t.append(('g',0,0,min(q['y'] for q in v),g))
    if not pl and not und:
        for q in v:
            for a in((0,-14,14) if flat else(-60,-40,-20,0,20,40,60)):t.append(('p',q['x']+q['dx']*a,q['z']+q['dz']*a,q['y'],None))
    if und:                                    # no mapped stairs: the corners over the station
        for q in v[:2]:
            for a in(-60,-30,0,30,60):
                for s in(-13,13):t.append(('c',q['cx']+q['dx']*a-q['dz']*s,q['cz']+q['dz']*a+q['dx']*s,.15,None))
    TT[k]=t;s=set();R2=40 if flat else 62
    pts=[(x,z) for kd,x,z,_,g in t if g is None]+[p for *_,g in t if g for p in [((g[i][0]+g[i+1][0])/2,(g[i][1]+g[i+1][1])/2) for i in range(len(g)-1)]+list(g)]
    cells={(int(x//60)+a,int(z//60)+b) for x,z in pts for a in(-1,0,1) for b in(-1,0,1)}
    for c in cells:
        for r in RC[c]:
            if min(H(r[0]-x,r[1]-z) for x,z in pts)<R2:s.add((round(r[0]/11)*11,round(r[1]/11)*11))
    want[k]=[f'{LA(z):.6f},{LO(x):.6f}' for x,z in s]
a=src.index("def ask(k):");b=src.index("out={};empty=[]");exec(src[a:b])
out={};miss=[]
for k,t in TT.items():
    P={};flat=k[0]=='D'
    for w in want[k]:
        v=M.get(w)
        if v and v[4].endswith('Google'):P[v[0]]=(X(v[2]),Z(v[1]),v)
    c=[]
    for i,(px,pz,v) in P.items():
        xing=min([H(px-a[0],pz-a[1]) for a in cross] or [99])<9
        for kind,x,z,y,g in t:
            if g:
                d,(x,z)=near(g,(px,pz))
                if d<4:continue
                cx=sum(p[0] for p in g)/len(g);cz=sum(p[1] for p in g)/len(g);l=H(cx-x,cz-z) or 1;m=min(l,12);x+=(cx-x)/l*m;z+=(cz-z)/l*m   # a little way onto the platform, so it fills the picture
            d=H(x-px,z-pz)
            if d<(7 if kind=='s' else 10) or d>(28 if kind=='s' else 58):continue
            s=abs(d-{'s':14,'c':18}.get(kind,24))*.5+{'s':0,'g':4,'p':6,'c':0}[kind]-(5 if xing and kind in 'gp' else 0)+max(0,2019-int(v[3][:4] or 2000))*1.2
            c.append((s,i,kind,x,z,y,d,g))
    c.sort(key=lambda q:q[0]);got=[];n=0
    for s,i,kind,x,z,y,d,g in c:
        if len(got)>=N or n>1500:break
        px,pz,v=P[i];h=math.atan2(x-px,z-pz)
        if [i,round(math.degrees(h)/20)] in SKIP.get(k,[]) or any(H(px-a['px'],pz-a['pz'])<(9 if flat else 14) and abs(math.remainder(h-a['h'],2*math.pi))<.7 or (a['kind']==kind=='s' and H(x-a['x'],z-a['z'])<9 and H(px-a['px'],pz-a['pz'])<16) for a in got) or kind=='s' and sum(a['kind']=='s' for a in got)>=max(1,N-1):continue
        n+=1
        if not clear((px,pz),(x,z)):continue
        got.append(dict(id=i,la=v[1],lo=v[2],date=v[3],kind=kind,x=round(x,1),y=y,z=round(z,1),d=round(d,1),px=px,pz=pz,h=h))
    for j,a in enumerate(got):out[f'{k}~{j}']=a
    if not got:miss.append((k,len(P),len(t)))
json.dump(out,open(OUTF,'w'));print(len(out),'views for',len(TT)-len(miss),'stations; none for',miss);print(collections.Counter(a['kind'] for a in out.values()))
