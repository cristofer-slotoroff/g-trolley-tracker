# Each line's real track, one path per direction: SEPTA's own route shape, snapped to the mapped rails.
import csv,io,json,math,zipfile,collections,heapq
S='/private/tmp/claude-501/s/579149215484/scratchpad/'
LA,LO=39.9712,-75.1585
X=lambda lo:(lo-LO)*85270; Z=lambda la:-(la-LA)*111030
z=zipfile.ZipFile(S+'gtfs/google_bus.zip'); rd=lambda f:csv.DictReader(io.TextIOWrapper(z.open(f),encoding='utf-8-sig'))
want={'G1','T1','T2','T3','T4','T5'}; n=collections.Counter(); head={}
trip={}
for r in rd('trips.txt'):
    if r['route_id'] in want: k=(r['route_id'],r['direction_id'],r['shape_id']); n[k]+=1; head.setdefault(k,r['trip_headsign']); trip.setdefault(k,r['trip_id'])
best={}
for (a,d,s),c in n.items():
    if a=='T3' and s not in('319767','319773'): continue
    if (a,d) not in best or c>best[(a,d)][1]: best[(a,d)]=(s,c)
for k in sorted(n): print(k,n[k],head[k])
need={v[0] for v in best.values()}; shp=collections.defaultdict(list)
for r in rd('shapes.txt'):
    if r['shape_id'] in need: shp[r['shape_id']].append((int(r['shape_pt_sequence']),X(float(r['shape_pt_lon'])),Z(float(r['shape_pt_lat']))))
stop={r['stop_id']:(r['stop_name'],X(float(r['stop_lon'])),Z(float(r['stop_lat']))) for r in rd('stops.txt')}
ids={trip[(a,d,s)]:(a,d) for (a,d),(s,c) in best.items()}; seq=collections.defaultdict(list)
for r in rd('stop_times.txt'):
    if r['trip_id'] in ids: seq[ids[r['trip_id']]].append((int(r['stop_sequence']),)+stop[r['stop_id']]+(r['stop_id'],))
out={}
for k,(s,c) in sorted(best.items()):
    p=[q[1:] for q in sorted(shp[s])]; L=sum(math.dist(a,b) for a,b in zip(p,p[1:])); st=[q[1:4] for q in sorted(seq[k])]
    out[k[0]+'.'+k[1]]=dict(head=head[k+(s,)],shape=p,stops=st,ids=[q[4] for q in sorted(seq[k])]); print(k,'pts',len(p),'m',round(L),'stops',len(st),st[0][0],'->',st[-1][0])
json.dump(out,open('shapes.json','w'))
