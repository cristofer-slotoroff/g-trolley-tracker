import json,collections,re
r=json.load(open('raw.json'));RR='AIR CHE CHW CYN FOX LAN NOR MED PAO TRE WAR WTR WIL'.split();S='/private/tmp/claude-501/s/579149215484/scratchpad/';rows={l['id']:l['rows'] for l in json.load(open(S+'places.json'))}
road={};OK={'residential','tertiary','secondary','primary','trunk','unclassified','tertiary_link','secondary_link','living_street'}
for w in json.load(open('roads.json'))['elements']:
    t=w['tags']
    if t['highway'] in OK:
        for n in w['nodes']: road.setdefault(n,t.get('name') or '')
SH=[(r' Avenue\b',' Av'),(r' Street\b',' St'),(r' Road\b',' Rd'),(r' Lane\b',' Ln'),(r' Drive\b',' Dr'),(r' Boulevard\b',' Blvd'),(r'^North ','N '),(r'^South ','S '),(r'^East ','E '),(r'^West ','W ')]
def short(n):
    for a,b in SH: n=re.sub(a,b,n)
    return n
out={}
for k,v in r.items():
    # distance along the line, to judge short stretches in meters
    at=[];g=0
    for q in v['seg']:
        h=q[3] if q[2] is not None else 600;at.append((g,g+h,q[0],q[1],q[2] if q[2] is not None else 0));g+=h
    cross=[];
    for p,n,kind in v['cr']:
        if k in RR and kind!='level_crossing': continue
        if (k in RR or k in('D1','D2')) and n in road:
            m=next((a+(p-c)/((d-c) or 1)*(b-a) for a,b,c,d,l in at if c<=p<=d),None)
            if m is None: continue
            if cross and m-cross[-1][0]<70:
                if not cross[-1][2]: cross[-1][2]=short(road[n])
                continue
            cross.append([m,p,short(road[n])])
    def spans(l,join,least):
        o=[]
        for a,b,c,d,x in at:
            if x!=l: continue
            if o and a-o[-1][1]<join and not any(o[-1][1]<q[0]<a for q in cross): o[-1][1]=b;o[-1][3]=d
            else: o.append([a,b,c,d])
        return [q for q in o if q[1]-q[0]>=least]
    u=spans(-1,260,140);up=[q for q in spans(1,430,260)]
    # a raised stretch never overlaps a tunnel
    up=[q for q in up if not any(a<q[1] and b>q[0] and min(b,q[1])-max(a,q[0])>60 for a,b,_,_ in u)] if False else up
    cut=[]
    for q in up:
        parts=[q]
        for a,b,c,d in u:
            n=[]
            for p in parts:
                if b<=p[0] or a>=p[1]: n.append(p);continue
                if a-p[0]>150: n.append([p[0],a,p[2],c])
                if p[1]-b>150: n.append([b,p[1],d,p[3]])
            parts=n
        cut+=parts
    out[k]=dict(u=[[round(q[2],2),round(q[3],2)] for q in u],r=[[round(q[2],2),round(q[3],2)] for q in cut],x=[[round(p,2),n] for m,p,n in cross])
    if k=='L': out[k]['r']=[out[k]['r'][0],[14.42,26.0]]   # Spring Garden sits between the lanes of I-95, still up in the air
    nm=lambda p:rows[k][int(p)][0]+('' if p==int(p) else '+')
    print(k,'under',[nm(a)+' to '+nm(b) for a,b in out[k]['u']],'raised',[nm(a)+' to '+nm(b) for a,b in out[k]['r']],'crossings',len(cross),[c[2] for c in cross][:9])
open('levels.js','w').write('const LEVELS='+json.dumps(out,separators=(',',':'))+';');print(len(open('levels.js').read())>>10,'KB')
