# every time a train stands still: is it at a platform?
import json,glob,sys,collections
D,S=sys.argv[1]+'/',sys.argv[2]+'/';only=sys.argv[3:]
T=collections.Counter()
for f in sorted(glob.glob(D+'w/*.js')):
    id=f.split('/')[-1][:-3]
    if only and id not in only:continue
    s=open(f).read();run=json.loads(s[s.rindex('const RUN=')+10:].strip().rstrip(';'));out=json.load(open(S+f'c5/out/{id}.json'))
    P={k.split('.')[-1]:[(q[0],q[1]) for q in p['stops']] for k,p in out['paths'].items()}
    rows=[]
    for c in run['cars']:
        st=P[str(c['d'])];k=c['k'];i=0
        while i<len(k)-1:
            j=i
            while j<len(k)-1 and (k[j+1][1]-k[j][1])/max(.1,k[j+1][0]-k[j][0])<1.2:j+=1
            if j>i:
                t=k[j][0]-k[i][0];x=(k[i][1]+k[j][1])/2;q=min(st,key=lambda q:abs(q[1]-x));off=x-q[1]
                if t>=8:
                    T['halts']+=1
                    if abs(off)>12:T['no platform']+=1;rows.append((c['no'],c['d'],round(k[i][0]),round(t),q[0],round(off),'start' if i==0 else 'end' if j==len(k)-1 else 'mid'))
                i=j
            else:i+=1
    print(id,len(run['cars']),'trains;',len(rows),'halts away from a platform');[print('   ',r) for r in rows]
print(dict(T))
