# buildings and roads for every square, once, ready to use. Meters: x east, z south.
import json,glob,math,pickle,collections,time,os
from multiprocessing import Pool
S='/private/tmp/claude-501/s/579149215484/scratchpad/';t0=time.time();hyp=math.hypot
X=lambda lo:(lo+75.1585)*85270;Z=lambda la:-(la-39.9712)*111030
N={tuple(q) for q in json.load(open(S+'c5/need.json'))}
def ring(rings,tol=.2):
    ar=lambda p:sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p)))/2
    r=max(rings,key=lambda r:abs(ar(r)));p=[(X(a),Z(b)) for a,b in r]
    if p[0]==p[-1]:p=p[:-1]
    out=[]
    for i,q in enumerate(p):
        a,b=p[i-1],p[(i+1)%len(p)];L=hyp(b[0]-a[0],b[1]-a[1]) or 1
        if abs((b[0]-a[0])*(a[1]-q[1])-(a[0]-q[0])*(b[1]-a[1]))/L>tol: out.append(q)
    A=ar(out) if len(out)>2 else 0
    return (out if A>0 else out[::-1]),abs(A)
def bfile(f):
    o=[];kind=os.path.basename(f)[0];ph='phila' in f
    for e in json.load(open(f)):
        a=e['attributes'];g=(e.get('geometry') or {}).get('rings')
        if not g: continue
        x,z=X(g[0][0][0]),Z(g[0][0][1])
        if not any((int((x+dx)//400),int((z+dz)//400)) in N for dx in(-60,60) for dz in(-60,60)): continue
        if ph: h=(a['approx_hgt'] or a['max_hgt'] or 0)*.3048;top=(a['max_hgt'] or 0)*.3048;nm=a['building_name'] or ''
        elif kind=='B': h=top=(a['height_estimate'] or 0)*.3048;nm=''
        else: h=top=a['HEIGHT'] or (6.4 if (a['SQMETERS'] or 0)>45 else 3);nm=''
        if h<2.6: continue
        p,A=ring(g)
        if len(p)<3 or A<24: continue
        cx=sum(q[0] for q in p)/len(p);cz=sum(q[1] for q in p)/len(p)
        if (int(cx//400),int(cz//400)) not in N: continue
        o.append((round(cx,1),round(cz,1),max(hyp(q[0]-cx,q[1]-cz) for q in p),min(h,300),min(top,310),nm,A,[(round(u,2),round(v,2)) for u,v in p]))
    return o
if __name__=='__main__':
    with Pool(8) as pool: r=pool.map(bfile,sorted(glob.glob(S+'c5/raw/B_*.json')+glob.glob(S+'c5/raw/U_*.json')),chunksize=4)
    seen=set();B=[]
    for l in r:
        for b in l:
            k=(round(b[0]),round(b[1]))
            if k in seen: continue
            seen.add(k);B.append(b)
    pickle.dump(B,open(S+'c5/b.pkl','wb'));print('buildings',len(B),round(time.time()-t0),'s')
    R=[];near=set()
    for e in json.load(open(S+'real/streets.json')):
        a=e['attributes'];cl=a.get('class') or 5
        if cl in(9,12,13,14,15): continue
        for p in e['geometry']['paths']:
            q=[(X(u),Z(v)) for u,v in p]
            if not any((int(u//400),int(v//400)) in N for u,v in q): continue
            R.append((cl if cl<=5 else 5,(a.get('st_name') or '').title(),q))
            for (u0,v0),(u1,v1) in zip(q,q[1:]):
                n=int(hyp(u1-u0,v1-v0)//12)+1
                for i in range(n+1): near.add((int((u0+(u1-u0)*i/n)//20),int((v0+(v1-v0)*i/n)//20)))
    city=len(R);seen=set();C={'S1100':1,'S1200':3,'S1400':5,'S1630':5,'S1640':5,'S1740':6,'S1730':6}
    for f in glob.glob(S+'c5/raw/R[268]_*.json'):
        for e in json.load(open(f)):
            c=C.get(e['attributes']['MTFCC'])
            if not c: continue
            for p in e['geometry']['paths']:
                k=(p[0][0],p[0][1],p[-1][0],p[-1][1],len(p))
                if k in seen: continue
                seen.add(k);q=[(X(u),Z(v)) for u,v in p];run=[]   # leave out what the city's own street map already has
                for u,v in q+[None]*0:
                    i,j=int(u//20),int(v//20)
                    if any((i+a,j+b) in near for a in(-1,0,1) for b in(-1,0,1)):
                        if len(run)>1: R.append((c,e['attributes'].get('NAME') or '',run))
                        run=[]
                    else: run.append((u,v))
                if len(run)>1: R.append((c,e['attributes'].get('NAME') or '',run))
    pickle.dump(R,open(S+'c5/r.pkl','wb'));print('roads',len(R),'of them city',city,round(time.time()-t0),'s')
    W=[];seen=set()
    for f in glob.glob(S+'c5/raw/W_*.json'):
        for e in json.load(open(f)):
            p,A=ring(e['geometry']['rings'],1.5)
            if A<2500 or len(p)<3: continue
            k=(round(p[0][0]),round(p[0][1]),len(p))
            if k in seen: continue
            seen.add(k);W.append([(round(u),round(v)) for u,v in p])
    pickle.dump(W,open(S+'c5/w.pkl','wb'));print('water',len(W),sum(map(len,W)),round(time.time()-t0),'s')
