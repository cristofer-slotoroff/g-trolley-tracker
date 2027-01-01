# the few with nothing mapped: ask where the nearest photos are, in rings
import json,urllib.request,urllib.parse,os,math,concurrent.futures as cf
key=open(os.path.expanduser('~/.config/trolley-app/google-key')).read().strip()
LA=lambda z:-z/111030+39.9712;LO=lambda x:x/85270-75.1585
A=json.load(open('spots2.json'));C={}
for q in A:C.setdefault((q.get('l') or q.get('line') or '')+'|'+str(q.get('n') or q.get('name')),(LA(q['cz']),LO(q['cx'])))
W={k:v for k,v in C.items() if any(w in k for w in('Claymont','Wawa','Parkview','Hunting Park','Erie','69th','Olney','Chinatown','Highland Ave')) and k.split('|')[0] in('WIL','MED','M','B1','L','B3','D1','D1.0')}
def ask(la,lo):
    u='https://maps.googleapis.com/maps/api/streetview/metadata?'+urllib.parse.urlencode(dict(location=f'{la:.6f},{lo:.6f}',radius=40,source='outdoor',key=key))
    try:
        r=json.load(urllib.request.urlopen(u,timeout=15));return (r['pano_id'],r['location']['lat'],r['location']['lng'],r.get('date',''),r.get('copyright','')) if r.get('status')=='OK' else None
    except Exception as e:return None
out={}
for k,(la,lo) in W.items():
    pts=[(la+math.sin(a)*d/111030,lo+math.cos(a)*d/85270) for d in(0,50,100,160,230) for a in [i*math.pi/(1 if d==0 else 5) for i in range(1 if d==0 else 10)]]
    with cf.ThreadPoolExecutor(8) as e:R=[r for r in e.map(lambda p:ask(*p),pts) if r]
    g={r[0]:r for r in R if r[4].endswith('Google')};s=sorted((round(math.hypot((r[1]-la)*111030,(r[2]-lo)*85270)),r[3],round(r[1],5),round(r[2],5),r[0]) for r in g.values());out[k]=dict(at=(la,lo),near=s);print(k,round(la,5),round(lo,5),len(R),len(s),[(a,b) for a,b,*_ in s[:7]])
json.dump(out,open('hand.json','w'))
