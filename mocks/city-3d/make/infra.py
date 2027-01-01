# The B, the L and the T underground: tracks, platforms, entrances and the L's raised track, from the open street map.
import json,math,collections
LA,LO=39.9712,-75.1585
X=lambda lo:(lo-LO)*85270; Z=lambda la:-(la-LA)*111030
hyp=math.hypot; P=json.load(open('paths.json')); d=json.load(open('st.json'))['elements']
pts=[(p['x'][i],p['z'][i],k,i) for k,p in P.items() for i in range(0,p['n'],3)]
g=collections.defaultdict(list)
for q in pts: g[int(q[0]//100),int(q[1]//100)].append(q)
def near(x,z,r):
    a=int(r//100)+1;b=(1e9,None)
    for i in range(int(x//100)-a,int(x//100)+a+1):
        for j in range(int(z//100)-a,int(z//100)+a+1):
            for q in g.get((i,j),()):
                h=hyp(q[0]-x,q[1]-z)
                if h<b[0]: b=(h,q)
    return b
geo=lambda e:[(X(q['lon']),Z(q['lat'])) for q in e['geometry'] if q]
# which line a subway way belongs to: the L runs on Market and Front, the B on Broad
stops={l['id']:[(n,X(lo),Z(la)) for n,la,lo in l['rows']] for l in json.load(open('../places.json')) if l['id'] in('L','B1','B3')}; stops['B']=stops['B1']+stops['B3']
def which(p):
    m=p[len(p)//2]; r={}
    for k in('L','B'):
        s=[(q[1],q[2]) for q in stops[k]]; r[k]=min((abs((b[0]-a[0])*(a[1]-m[1])-(a[0]-m[0])*(b[1]-a[1]))/(hyp(b[0]-a[0],b[1]-a[1]) or 1) if min(a[0],b[0])-60<m[0]<max(a[0],b[0])+60 and min(a[1],b[1])-60<m[1]<max(a[1],b[1])+60 else 1e4) for a,b in zip(s,s[1:]) if hyp(a[0]-b[0],a[1]-b[1])<2600)
    return min(r,key=r.get),min(r.values())
ways=[]
for e in d:
    t=e['tags']
    if e['type']!='way' or t.get('railway')!='subway' or t.get('service') in('yard','siding') : continue
    p=geo(e)
    if min(near(*q,320)[0] for q in p[::2]+[p[-1]])>320: continue
    lay=int(t.get('layer') or 0);kind='up' if t.get('bridge') else 'under' if t.get('tunnel') else 'open'; ways.append(dict(k=kind,lay=lay,p=p,l=which(p)[0]))
# join pieces end to end
ch=True
while ch:
    ch=False
    for a in ways:
        for b in ways:
            if a is b or a['k']!=b['k'] or a['l']!=b['l']: continue
            if hyp(a['p'][-1][0]-b['p'][0][0],a['p'][-1][1]-b['p'][0][1])<.5: a['p']=a['p']+b['p'][1:];a['lay']=min(a['lay'],b['lay']);ways.remove(b);ch=True;break
        if ch: break
def even(p,st=4):
    L=[0]
    for a,b in zip(p,p[1:]): L.append(L[-1]+hyp(b[0]-a[0],b[1]-a[1]))
    n=max(2,round(L[-1]/st)+1);o=[];i=0
    for k in range(n):
        m=L[-1]*k/(n-1)
        while i<len(L)-2 and L[i+1]<m: i+=1
        t=(m-L[i])/((L[i+1]-L[i]) or 1);o.append((p[i][0]+(p[i+1][0]-p[i][0])*t,p[i][1]+(p[i+1][1]-p[i][1])*t))
    for _ in range(2): o=[o[0]]+[((a[0]+2*b[0]+c[0])/4,(a[1]+2*b[1]+c[1])/4) for a,b,c in zip(o,o[1:],o[2:])]+[o[-1]]
    return o
Y={-1:-6.5,-2:-6.5,-3:-12.8,-4:-18.8}
out=dict(tracks=[],plats=[],ents=[])
for w in ways:
    p=even(w['p']); q=[near(*a,330)[0]<320 for a in p]
    if sum(q)<4: continue
    a,b=q.index(True),len(q)-1-q[::-1].index(True);p=p[a:b+1]
    out['tracks'].append(dict(l=w['l'],k=w['k'],y=Y.get(w['lay'],-6.5) if w['k']=='under' else 8.6 if w['k']=='up' else 0,p=[round(v*10) for c in p for v in c]))
print('tracks',[(t['l'],t['k'],t['y'],len(t['p'])//2*4) for t in out['tracks']])
for e in d:
    t=e['tags']
    if e['type']!='way' or 'platform' not in(t.get('railway'),t.get('public_transport')) or not e.get('geometry'): continue
    p=geo(e);c=(sum(a[0] for a in p)/len(p),sum(a[1] for a in p)/len(p))
    if near(*c,260)[0]>260: continue
    lay=int(t.get('layer') or 0); kind='T' if t.get('tram')=='yes' else 'sub' if t.get('subway')=='yes' else 'rail'
    if kind=='rail' or kind=='T' and not t.get('tunnel'): continue
    l='T' if kind=='T' else which(p)[0]
    if p[0]==p[-1] and len(p)>4:   # an area: use its long middle line and width
        a,b=max(((a,b) for a in p for b in p),key=lambda q:hyp(q[0][0]-q[1][0],q[0][1]-q[1][1]));L=hyp(b[0]-a[0],b[1]-a[1]);ar=abs(sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p)))/2);w=ar/L;poly=p[:-1]
    else: a,b,w,poly=p[0],p[-1],0,None
    out['plats'].append(dict(l=l,y=Y.get(lay,-6.5) if lay<0 else 8.6,a=[round(v,1) for v in a],b=[round(v,1) for v in b],w=round(w,1),poly=[round(v,1) for q in poly for v in q] if poly else 0))
print('platforms',collections.Counter((p['l'],p['y']) for p in out['plats']),[(p['l'],p['a'],p['b'],p['w'],bool(p['poly'])) for p in out['plats'] if p['y']>0])
st=[('B',)+s for s in stops['B']]+[('L',)+s for s in stops['L']]+[('T',s[0],P['T5.0']['x'][min(P['T5.0']['n']-1,round(s[1]/4))],P['T5.0']['z'][min(P['T5.0']['n']-1,round(s[1]/4))]) for s in P['T5.0']['stops'][-8:]]
for e in d:
    if e['type']=='node' and e['tags'].get('railway')=='subway_entrance' and not e['tags'].get('highway'):
        x,z=X(e['lon']),Z(e['lat'])
        if near(x,z,170)[0]>170: continue
        c=sorted((hyp(s[2]-x,s[3]-z),s[0],s[1]) for s in st); ls=[]
        for h,l,n in c:
            if h<max(150,c[0][0]+70) and l not in ls and h<230: ls.append(l)
        if ls: out['ents'].append([round(x,1),round(z,1),''.join(sorted(ls)),c[0][2]])
print('entrances',len(out['ents']),collections.Counter((e[3],e[2]) for e in out['ents']))
print('L station', [s for s in stops['L'] if abs(s[1]-1900)<200], 'B',[s for s in stops['B'] if hyp(s[1],s[2])<200][:1])
open('out/under.js','w').write('const UNDER='+json.dumps(out,separators=(',',':'))+';');import os;print('KB',os.path.getsize('out/under.js')>>10)
