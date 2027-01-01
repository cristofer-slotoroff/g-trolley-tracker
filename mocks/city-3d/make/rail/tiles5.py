# The ground, houses, streets and trees beside every new line, in 400 m squares packed about 200 KB to a file.
import json,math,pickle,collections,glob,os,random,time,sys
from multiprocessing import Pool
from PIL import Image,ImageDraw,ImageFilter
S='/private/tmp/claude-501/s/579149215484/scratchpad/';C=400;hyp=math.hypot
NEED=sorted({tuple(q) for f in glob.glob(S+'c5/out/*.json') for q in json.load(open(f))['sq']})
HALF={1:9,2:7.6,3:5.8,4:4.6,5:3.6,6:2.6}
G={}
def load():
    B=pickle.load(open(S+'c5/b.pkl','rb'));R=pickle.load(open(S+'c5/r.pkl','rb'));W=pickle.load(open(S+'c5/w.pkl','rb'));T=[pickle.load(open(f,'rb')) for f in glob.glob(S+'c5/out/*.pkl')]
    bg=collections.defaultdict(list);rg=collections.defaultdict(list);tg=collections.defaultdict(list)
    for i,b in enumerate(B): bg[int(b[0]//C),int(b[1]//C)].append(b)
    for r in R:
        x0,x1,z0,z1=min(q[0] for q in r[2])-24,max(q[0] for q in r[2])+24,min(q[1] for q in r[2])-24,max(q[1] for q in r[2])+24
        for i in range(int(x0//C),int(x1//C)+1):
            for j in range(int(z0//C),int(z1//C)+1): rg[i,j].append(r)
    for t in T:
        n=len(t['x'])
        for i in range(n):
            if t['tun'][i]: continue
            x,z=t['x'][i],t['z'][i];e=(x,z,t['rw'][i]+t['toe'][0][i],t['lw'][i]+t['toe'][1][i],*t['t'][i],t['up'][i] and t['y'][i]>2,t['st'][i])
            for a in(-30,30):
                for b in(-30,30): tg[int((x+a)//C),int((z+b)//C)].append(e) if (int((x+a)//C),int((z+b)//C)) not in [(int((x+a2)//C),int((z+b2)//C)) for a2,b2 in((-30,-30),(-30,30),(30,-30)) if (a2,b2)<(a,b)] else None
        for x,z,u in t['b']:
            if not u: tg[int(x//C),int(z//C)].append((x,z,2.7,2.7,1,0,0,0))
    G.update(bg=bg,rg=rg,tg=tg,W=W)
def seg(x,z,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/((dx*dx+dz*dz) or 1)));return hyp(x-a[0]-t*dx,z-a[1]-t*dz)
def inside(x,z,p):
    c=False
    for i in range(len(p)):
        a,b=p[i],p[i-1]
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]: c=not c
    return c
dm=lambda v:round(v*10)
def flat(p,ox,oz):
    o=[];lx=lz=0
    for x,z in p: u,v=dm(x-ox),dm(z-oz);o+=[u-lx,v-lz];lx,lz=u,v
    return o
gonecache={}
def clear(b):   # a house the map puts on top of a track gives way to the track
    k=(b[0],b[1])
    if k in gonecache: return gonecache[k]
    hit=False
    for sq in {(int((b[0]+a)//C),int((b[1]+c)//C)) for a in(-b[2],b[2]) for c in(-b[2],b[2])}:
        for e in G['tg'].get(sq,()):
            d=hyp(e[0]-b[0],e[1]-b[1])
            if d<b[2]+max(e[2],e[3]):
                if d<b[2]+1.8 and (inside(e[0],e[1],b[7]) or min(seg(e[0],e[1],b[7][i-1],b[7][i]) for i in range(len(b[7])))<1.8): hit=True;break
                if any(-e[3]+1.1<(-(q[0]-e[0])*e[5]+(q[1]-e[1])*e[4])<e[2]-1.1 and abs((q[0]-e[0])*e[4]+(q[1]-e[1])*e[5])<2.2 for q in b[7]): hit=True;break
        if hit: break
    gonecache[k]=hit;return hit
def square(k):
    i,j=k;ox,oz=i*C,j*C;t=dict(B=[],F={},E=[],S=[],T=[]);im=Image.new('L',(200,200),0);dr=ImageDraw.Draw(im);P=lambda p:[((x-ox)/2,(z-oz)/2) for x,z in p];cov=0;lost=0
    for w in G['W']:
        if min(q[0] for q in w)<ox+C and max(q[0] for q in w)>ox and min(q[1] for q in w)<oz+C and max(q[1] for q in w)>oz: dr.polygon(P(w),fill=255)
    for c,nm,q in G['rg'].get(k,()):
        t['S'].append([10 if nm.upper()=='BROAD' and c<5 else c]+flat(q,ox,oz));dr.line(P(q),fill=255,width=int(HALF[c]+3))
    tr=G['tg'].get(k,[]);el=[e for e in tr if e[6] or e[7]]
    for b in G['bg'].get(k,()):
        if clear(b): lost+=1;continue
        if el and b[3]<16:   # shop fronts under the raised L and along street track
            w=[]
            for n in range(len(b[7])):
                u,v=b[7][n],b[7][(n+1)%len(b[7])];L=math.dist(u,v)
                if L<3: continue
                nx,nz=-(v[1]-u[1])/L,(v[0]-u[0])/L;mx,mz=(u[0]+v[0])/2,(u[1]+v[1])/2;q=min(el,key=lambda q:(q[0]-mx)**2+(q[1]-mz)**2);d=hyp(q[0]-mx,q[1]-mz)
                if d<19 and ((q[0]-mx)*nx+(q[1]-mz)*nz)/(d or 1)>.8: w.append(n)
            if w: t['F'][len(t['B'])]=w
        ex=dm(b[4]-b[3]) if b[4]-b[3]>18 and b[3]>26 else 0
        t['B'].append([dm(b[3]),-ex if 'Liberty' in b[5] or 'City Hall' in b[5] else ex]+flat(b[7],ox,oz));dr.polygon(P(b[7]),fill=255);cov+=b[6]
    for a in(-1,0,1):
        for c in(-1,0,1):
            if a or c:
                for b in G['bg'].get((i+a,j+c),()):
                    if ox-9<b[0]+b[2] and b[0]-b[2]<ox+C+9 and oz-9<b[1]+b[2] and b[1]-b[2]<oz+C+9 and any(ox-9<q[0]<ox+C+9 and oz-9<q[1]<oz+C+9 for q in b[7]) and not clear(b): t['E'].append(flat(b[7],ox,oz))
    for e in tr:
        r=max(e[2],e[3])+2.5;dr.ellipse(((e[0]-ox-r)/2,(e[1]-oz-r)/2,(e[0]-ox+r)/2,(e[1]-oz+r)/2),fill=255)
    px=im.filter(ImageFilter.MaxFilter(3)).load();rn=random.Random(i*7919+j);f=.06 if cov>52000 else .13 if cov>30000 else .26;near=[(e[0],e[1]) for e in tr[::6]]
    for a in range(1,29):
        for c in range(1,29):
            x,z=(a-.5+rn.random()*.8)*14,(c-.5+rn.random()*.8)*14;h=rn.random();g=int(x/2),int(z/2)
            if g[0]>199 or g[1]>199 or px[g[0],g[1]]: continue
            if h<f or h<f*2.4 and any(abs(q[0]-ox-x)<26 and abs(q[1]-oz-z)<26 for q in near): t['T'].append([dm(x),dm(z),8+int(rn.random()*22)])
    if len(t['T'])>210: rn.shuffle(t['T']);t['T']=t['T'][:210]
    return k,'TILE("%d_%d",%s)'%(i,j,json.dumps(t,separators=(',',':'))),lost
if __name__=='__main__':
    t0=time.time();load()
    from multiprocessing import get_context
    with get_context('fork').Pool(8) as p: r=p.map(square,NEED,chunksize=24)
    mo=lambda k:sum((((k[0]+300)>>b&1)<<(2*b+1))|(((k[1]+300)>>b&1)<<(2*b)) for b in range(10));r.sort(key=lambda q:mo(q[0]))
    os.makedirs(S+'c5/r',exist_ok=True);[os.remove(f) for f in glob.glob(S+'c5/r/*.js')];F={};cur=[];size=0;n=0;tot=0
    def put():
        global cur,size,n
        if cur: open(S+f'c5/r/{n}.js','w').write(';'.join(cur)+';');n+=1;cur=[];size=0
    for k,s,_ in r:
        if size and size+len(s)>760000: put()
        F['%d_%d'%k]=n;cur.append(s);size+=len(s);tot+=len(s)
    put();json.dump(F,open(S+'c5/files.json','w'));print(len(r),'squares',n,'files',tot>>20,'MB, houses on tracks removed',sum(q[2] for q in r),round(time.time()-t0),'s')
