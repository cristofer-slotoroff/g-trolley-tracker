# finds, for every street stop, Google's own photo nearest to a spot just past the stop. Free lookups only: it never asks for a picture.
import json,math,os,time,urllib.request,urllib.parse,concurrent.futures as cf
S='/private/tmp/claude-501/s/579149215484/scratchpad/gp/';KEY=open(os.path.expanduser('~/.config/trolley-app/google-key')).read().strip()
LA=lambda z:-z/111030+39.9712;LO=lambda x:x/85270-75.1585;X=lambda lo:(lo+75.1585)*85270;Z=lambda la:-(la-39.9712)*111030
A=[q for q in json.load(open(S+'spots.json')) if q['l'] in('G','T1','T2','T3','T4','T5') and not q['under']]
try:M=json.load(open(S+'meta.json'))
except FileNotFoundError:M={}
def ask(k):
    if k in M:return k,M[k]
    u='https://maps.googleapis.com/maps/api/streetview/metadata?'+urllib.parse.urlencode({'location':k,'radius':9,'source':'outdoor','key':KEY})
    for t in range(4):
        try:
            r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'map-check/1.0'}),timeout=15))
            if r['status'] in('OK','ZERO_RESULTS'):return k,[r['pano_id'],r['location']['lat'],r['location']['lng'],r.get('date'),r.get('copyright')] if r['status']=='OK' else None
            if t==3:return k,'ERR '+r['status']+' '+r.get('error_message','')[:80].replace(KEY,'[key]')
        except Exception as e:
            if t==3:return k,'ERR '+type(e).__name__
        time.sleep(.6*(t+1))
want={}
EXTRA=[(8,3),(8,-3),(14,3),(14,-3),(26,0),(31,0)]
for i,q in enumerate(A):want[i]=[f"{LA(q['cz']+q['dz']*a):.6f},{LO(q['cx']+q['dx']*a):.6f}" for a in(6,11,16,21)]
for i,q in enumerate(A):
    if not any(isinstance(M.get(k),list) and M[k][4].endswith('Google') for k in want[i]):want[i]+=[f"{LA(q['cz']+q['dz']*a+q['dx']*b):.6f},{LO(q['cx']+q['dx']*a-q['dz']*b):.6f}" for a,b in EXTRA]
if 1:
    with cf.ThreadPoolExecutor(24) as e:
        for k,v in e.map(ask,sorted({k for v in want.values() for k in v})):M[k]=v
    ok=lambda i:any(isinstance(M.get(k),list) and M[k][4].endswith('Google') and M[k][3]>'2016' and math.hypot(X(M[k][2])-A[i]['x'],Z(M[k][1])-A[i]['z'])<26 and ((X(M[k][2])-A[i]['cx'])*A[i]['dx']+(Z(M[k][1])-A[i]['cz'])*A[i]['dz'])>3 for k in want[i])
    for i,q in enumerate(A):
        if not ok(i):want[i]+=[f"{LA(q['cz']+q['dz']*a+q['dx']*b):.6f},{LO(q['cx']+q['dx']*a-q['dz']*b):.6f}" for a in range(4,37,4) for b in(-7,-3.5,0,3.5,7)]
keys=sorted({k for v in want.values() for k in v});t0=time.time()
with cf.ThreadPoolExecutor(24) as e:
    for k,v in e.map(ask,keys):M[k]=v
json.dump(M,open(S+'meta.json','w'));bad=[v for v in M.values() if isinstance(v,str)]
print(len(A),'stops',len(keys),'lookups',round(time.time()-t0),'s errors',len(bad),bad[:2])
out={};none=[];own=0
for i,q in enumerate(A):
    c={}
    for k in want[i]:
        v=M[k]
        if isinstance(v,list):
            if not v[4].endswith('Google'):own+=1;continue
            x,z=X(v[2]),Z(v[1]);al=(x-q['cx'])*q['dx']+(z-q['cz'])*q['dz'];la=(x-q['cx'])*-q['dz']+(z-q['cz'])*q['dx'];d=math.hypot(x-q['x'],z-q['z']);c[v[0]]=dict(id=v[0],la=v[1],lo=v[2],date=v[3],al=round(al,1),lat=round(la,1),d=round(d,1))
    c=[p for p in c.values() if 3<p['al']<34 and p['d']>5 and abs(p['lat'])<9]
    if not c:none.append((q['l'],q['d'],q['n']));continue
    out[f"{q['l']}.{q['d']}|{q['n']}"]=min(c,key=lambda p:abs(p['al']-12)+.8*abs(p['lat'])+max(0,p['d']-22)+(9 if p['date']<'2016' else 0))
far={k:p['d'] for k,p in out.items() if p['d']>34};print('too far, left out',far);out={k:p for k,p in out.items() if k not in far}
json.dump(out,open(S+'matched.json','w'))
import collections
print(len(out),'matched',len(none),'without',none[:20],'visitor photos skipped',own);print('year',sorted(collections.Counter(p['date'][:4] for p in out.values()).items()))
for f in('al','lat','d'):
    v=sorted(p[f] for p in out.values());print(f,[v[int(len(v)*t)] for t in(0,.05,.25,.5,.75,.95,.999)])
