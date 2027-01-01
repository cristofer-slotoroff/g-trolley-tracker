# third round: every mapped way in for the underground ones, and a wider look round the others
import json,sys,math
src=open('stations.py').read();exec(src[:src.index("none=[k for k in T")])
seen=json.load(open('r1all.json'));ST=json.load(open('stations.json'))
M=json.load(open('meta2.json'));i0=src.index("R=[]  ");i1=src.index("want={}");exec(src[i0:i1])
L=json.load(open('left.json'));ST=json.load(open('stations.json'));seen=json.load(open('r1all.json'))
ent=[(X(e['lon']),Z(e['lat']),e['tags']) for e in O if e['type']=='node' and (e['tags'].get('railway') in('subway_entrance','train_station_entrance') or e['tags'].get('entrance') and 'station' in str(e['tags']).lower())]
bl=[(sum(X(p['lon']) for p in e['geometry'])/len(e['geometry']),sum(Z(p['lat']) for p in e['geometry'])/len(e['geometry']),e['tags']) for e in O if e['type']=='way' and e.get('geometry') and (e['tags'].get('building') in('train_station','station') or e['tags'].get('railway')=='station' or e['tags'].get('public_transport')=='station')]
TT={};want={}
for k in L:
    v=G[k];sp=[(q['x'],q['z']) for q in v]+[(q['cx'],q['cz']) for q in v];far=170 if k[0] in 'BL' or k in('R|Jefferson','R|Suburban','M|69th St') else 130
    dm=lambda x,z:min(H(x-a,z-b) for a,b in sp);t=[('e',x,z,.15,tg) for x,z,tg in ent if dm(x,z)<far]+[('b',x,z,1.5,tg) for x,z,tg in bl if dm(x,z)<far+30]
    und=all(q['under'] for q in v)
    if not und:
        for q in v:
            for a in(-80,-50,-25,0,25,50,80):t.append(('p',q['x']+q['dx']*a,q['z']+q['dz']*a,q['y'],None))
    TT[k]=t;cells={(int(x//60)+a,int(z//60)+b) for _,x,z,*_ in t for a in(-1,0,1) for b in(-1,0,1)}
    want[k]=[f'{LA(z):.6f},{LO(x):.6f}' for x,z in {(round(r[0]/11)*11,round(r[1]/11)*11) for c in cells for r in RC[c] if min([H(r[0]-x,r[1]-z) for _,x,z,*_ in t] or [999])<62}]
a=src.index("def ask(k):");b=src.index("out={};empty=[]");exec(src[a:b])
out={}
for k,t in TT.items():
    P={}
    for w in want[k]:
        v=M.get(w)
        if v and v[4].endswith('Google'):P[v[0]]=(X(v[2]),Z(v[1]),v)
    old=[(X(q['lo']),Z(q['la']),math.atan2(q['x']-X(q['lo']),q['z']-Z(q['la']))) for n,q in seen.items() if n.split('~')[0]==k]+([(X(ST[k]['lo']),Z(ST[k]['la']),math.atan2(ST[k]['x']-X(ST[k]['lo']),ST[k]['z']-Z(ST[k]['la'])))] if k in ST else [])
    c=[]
    for i,(px,pz,v) in P.items():
        for kind,x,z,y,_ in t:
            d=H(x-px,z-pz);lo,hi,best=(6,24,12) if kind=='e' else (14,55,28)
            if lo<d<hi:c.append((abs(d-best)*.5+{'e':0,'b':0,'p':7}[kind]+max(0,2021-int(v[3][:4] or 2000))*1.2,i,kind,x,z,y,d))
    c.sort(key=lambda q:q[0]);got=[];n=0
    for s,i,kind,x,z,y,d in c:
        if len(got)>=(5 if t[0][0]=='e' else 4) or n>900:break
        px,pz,v=P[i];h=math.atan2(x-px,z-pz)
        if any(H(px-a,pz-b)<12 and abs(math.remainder(h-e,2*math.pi))<.6 for a,b,e in old+[(g['px'],g['pz'],g['h']) for g in got]) or kind=='e' and sum(H(x-g['x'],z-g['z'])<5 for g in got)>=2:continue
        n+=1
        if not clear((px,pz),(x,z)):continue
        got.append(dict(id=i,la=v[1],lo=v[2],date=v[3],kind=kind,x=round(x,1),y=y,z=round(z,1),d=round(d,1),px=px,pz=pz,h=h))
    for j,g in enumerate(got):out[f'{k}~w{j}']=g
    print(k,len(P),collections.Counter(q[0] for q in t),'->',[g['kind'] for g in got])
json.dump(out,open('r3.json','w'));print(len(out))
