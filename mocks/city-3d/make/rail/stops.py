# Every train stops where it is meant to stop.
#   python3 stops.py <folder with the original w/*.js and gps.js> <recordings folder> <city-3d folder>
# 1. A train standing at a station is lined up with the platform (many report from their front car).
# 2. Where SEPTA sent no report near a scheduled stop, the train still stops there, between its two real reports.
# 3. Trains drawn by timetable (L, B, PATCO) stand 20 seconds at each station.
import sys,json,glob,csv,re,collections,math
SRC,S,D=[a.rstrip('/')+'/' for a in sys.argv[1:4]];METRO='L B1 B2 B3 PATCO'.split();NOGO='M D1 D2'.split()
DATA=(lambda s:json.loads(s[s.index('=')+1:].strip().rstrip(';')))(open(SRC+'data.js').read());rows={l['id']:[r[0] for r in l['rows']] for l in DATA['lines']}
G=S+'gtfs/rail/';place={r['stop_id']:((float(r['stop_lon'])+75.1585)*85270,-(float(r['stop_lat'])-39.9712)*111030,r['stop_name']) for r in csv.DictReader(open(G+'stops.txt',encoding='utf-8-sig'))}
plan=collections.defaultdict(set)
for r in csv.DictReader(open(G+'stop_times.txt',encoding='utf-8-sig')):
    m=re.match(r'[A-Z]+(\d+)_',r['trip_id'])
    if m:plan[m[1]].add(r['stop_id'])
src=open(SRC+'gps.js').read();gi=src.index('const GPS=')+10;GPS=json.loads(src[gi:].strip().rstrip(';'))
tot=collections.Counter();why=[];cars={}
def at(k,t):
    for a,b in zip(k,k[1:]):
        if a[0]<=t<=b[0]:return a[1]+(b[1]-a[1])*(t-a[0])/((b[0]-a[0]) or 1)
# A train stands only at a platform. SEPTA's reports carry no time and often freeze, above all in the tunnel,
# so a "stop" between stations is the same report sent twice: near a platform it belongs to that platform, elsewhere the train kept moving.
CORE=('30th Street','Suburban','Jefferson','Temple University')
def tidy(who,k,st,quick):
    k=[list(q) for q in k];ends=(st[0][0],st[-1][0]);i=0
    while i<len(k)-1:
        j=i
        while j<len(k)-1 and (k[j+1][1]-k[j][1])/max(.1,k[j+1][0]-k[j][0])<1.2:j+=1
        if j==i or k[j][0]-k[i][0]<8:i=max(j,i+1);continue
        x=(k[i][1]+k[j][1])/2;q=min(st,key=lambda q:abs(q[1]-x));off=abs(x-q[1])
        if off<=12:i=j;continue
        if off<=60 or off<=250 and q[0] in CORE+ends:
            for n in range(len(k)):
                k[n][1]=q[1] if i<=n<=j else min(k[n][1],q[1]) if n<i else max(k[n][1],q[1])
            tot['frozen report, put at its platform']+=1;i=j;continue
        if i==0 and k[-1][0]-k[j][0]>=120:del k[:j];tot['frozen at the start, cut']+=1;i=0;continue
        if j==len(k)-1 and k[i][0]-k[0][0]>=120:del k[i+1:];tot['frozen at the end, cut']+=1;break
        if 0<i and j<len(k)-1:del k[i+1:j+1];tot['frozen between stations, kept moving']+=1;i=max(0,i-1);continue
        tot['left alone']+=1;why.append(f'{who} stands {off:.0f} m from {q[0]}');i=j
    # never faster than it can go: a report that would need that is left out
    n=1
    while n<len(k)-1:
        if (k[n][1]-k[n-1][1])/max(.1,k[n][0]-k[n-1][0])>quick and not any(abs(k[n][1]-q[1])<.2 for q in st):del k[n];tot['too fast, left out']+=1
        else:n+=1
    return k
for f in sorted(glob.glob(SRC+'w/*.js')):
    id=f.split('/')[-1][:-3];s=open(f).read();i=s.rindex('const RUN=');run=json.loads(s[i+10:].strip().rstrip(';'));out=json.load(open(S+f'c5/out/{id}.json'))
    P={k.split('.')[-1]:[(q[0],q[1]) for q in p['stops']] for k,p in out['paths'].items()};pk={}
    if id in NOGO:
        for c in run['cars']:c['k']=tidy(f"{id} {c['no']}",c['k'],P[str(c['d'])],26)
        open(D+f'w/{id}.js','w').write(s[:i]+'const RUN='+json.dumps(run,separators=(',',':'))+';\n');continue
    for c in run['cars']:
        stops=P[str(c['d'])];k=[list(q) for q in c['k']];who=f"{id} {c['no']}"
        if id in METRO:
            n=[]
            for q in stops:
                if not k[0][1]+15<q[1]<k[-1][1]-15:continue
                for u,v in zip(k,k[1:]):
                    if u[1]<=q[1]<=v[1]:n.append([u[0]+(v[0]-u[0])*(q[1]-u[1])/((v[1]-u[1]) or 1),q[1]]);break
            m=[k[0]]
            for j,(t,x) in enumerate(n):
                stay=min(20,.4*min(t-(n[j-1][0] if j else m[0][0]-60),(n[j+1][0] if j<len(n)-1 else t+60)-t));u,v=round(t-stay*.4,1),round(t+stay*.6,1)
                if u<=m[-1][0]+.5:u=m[-1][0]+.5
                if v>u+3:m+=[[u,x],[v,x]];tot['timetable stops']+=1
            if k[-1][0]>m[-1][0]+1:m.append(k[-1])
            c['k']=m;continue
        need=plan.get(c['no']);
        if need:
            xy={q[0]:None for q in stops};names=set(place[p][2].lower() for p in need)
            def same(n):
                a=re.sub('[^a-z0-9 ]',' ',n.lower()).split()
                return any(all(any(w.startswith(v) or v.startswith(w) for w in re.sub('[^a-z0-9 ]',' ',m).split()) for v in a if v not in('street','st','station','ave','avenue','tc')) for m in names)
            serve=[q for q in stops if same(q[0])]
        else:serve=stops;why.append(who+' not in the timetable')
        stand=[(a,b) for a,b in zip(k,k[1:]) if b[0]-a[0]>=20 and (b[1]-a[1])/(b[0]-a[0])<.7]
        off=[o for a,b in stand for o in [min((a[1]-q[1] for q in serve),key=abs)] if abs(o)<100]
        off=sorted(off)[len(off)//2] if off else 0
        k=[[t,round(x-off,1)] for t,x in k];done=set()
        # standing by a platform: exactly at it
        for q in serve:
            hit=[j for j in range(len(k)-1) if k[j+1][0]-k[j][0]>=20 and (k[j+1][1]-k[j][1])/(k[j+1][0]-k[j][0])<1.6 and abs(k[j][1]-q[1])<90]
            if hit:
                for j in range(hit[0],hit[-1]+2):
                    if abs(k[j][1]-q[1])<90:k[j][1]=q[1]
                for j in range(len(k)):
                    if j<hit[0]:k[j][1]=min(k[j][1],q[1])
                    if j>hit[-1]+1:k[j][1]=max(k[j][1],q[1])
                done.add(q[0]);tot['stood by GPS']+=1
        fixed=[False]*len(k)
        for j,q in enumerate(k):
            if any(abs(q[1]-s2[1])<.2 and s2[0] in done for s2 in serve):fixed[j]=True
        for q in serve:
            x=q[1]
            if q[0] in done or not k[0][1]+40<x<k[-1][1]-40:continue
            j=max(j for j in range(len(k)) if k[j][1]<=x);a,b=j,j+1;best=None
            for grow in range(8):
                T=k[b][0]-k[a][0];L=k[b][1]-k[a][1]
                if T-20>=L/33:best=1;break
                l=k[a-1][0] if a>0 and not fixed[a] else None;r=k[b+1][0] if b<len(k)-1 and not fixed[b] else None
                if l is None and r is None:break
                if r is None or l is not None and k[a][0]-l<=r-k[b][0]:a-=1
                else:b+=1
                if k[b][0]-k[a][0]>170:break
            if not best:tot['went by']+=1;why.append(f"{who} really passed {q[0]}: {L:.0f} m in {T} s");continue
            stay=max(20,min(40,T-L/17));v=L/(T-stay);ta=k[a][0]+(x-k[a][1])/v
            n=[[round(ta,1),x],[round(ta+stay,1),x]];
            if n[0][0]<=k[a][0]:n[0][0]=k[a][0]+.5
            if n[1][0]>=k[b][0]:n[1][0]=k[b][0]-.5
            k[a+1:b]=n;fixed[a+1:b]=[True,True];tot['stop put back']+=1;pk.setdefault(who,[]).append(q[0])
        m=[k[0]]
        for q in k[1:]:
            if q[0]>m[-1][0]:m.append([q[0],round(max(m[-1][1],q[1]),1)])
        m=tidy(who,m,serve,40);c['k']=m;tot['trains']+=1
        if off:tot['lined up']+=1
        # the map uses the same places
        z=P['0'];key=f"{id}|{c['no']}|{c['d']}";R=rows[id];L1=[q[1] for q in stops]
        if key in GPS and len(R)==len(stops) and [q[0] for q in z]==[n for n in R] :
            g=[]
            for t,x in m:
                a=max(0,min(len(L1)-2,sum(1 for v in L1 if v<=x)-1));u=a+(x-L1[a])/(L1[a+1]-L1[a]);u=max(0,min(len(R)-1,u if c['d']==0 else len(R)-1-u));g.append([t,round(u,3),0])
            t0,t1=g[0][0],g[-1][0];cars.setdefault(key,[]).extend(g)
        elif key in GPS:tot['map kept as it was']+=1;why.append(key+' map names differ')
    open(D+f'w/{id}.js','w').write(s[:i]+'const RUN='+json.dumps(run,separators=(',',':'))+';\n')
for key,g in cars.items():
    g.sort();t0,t1=g[0][0],g[-1][0];GPS[key]=[q for q in GPS[key] if q[0]<t0-5]+g+[q for q in GPS[key] if q[0]>t1+5];tot['map trains']+=1
CS={}
for f in sorted(glob.glob(D+'w/*.js')):          # the cars SEPTA said each train has, by number
    s=open(f).read()
    for c in json.loads(s[s.rindex('const RUN=')+10:].strip().rstrip(';'))['cars']:
        if c.get('cs'):CS[str(c['no'])]=c['cs']
open(D+'../all-lines/gps.js','w').write(src[:gi]+json.dumps(GPS,separators=(',',':'))+';\n// the cars in each train today, front first when it heads outbound\nconst CARSON='+json.dumps(CS,separators=(',',':'))+';\n')
print(len(CS),'trains with their car numbers')
print(dict(tot));print('\n'.join(why[:40]))
