# Writes photos.js: which Google photo belongs to which stop, where its camera stood, and the boarding islands mapped along Girard.
# b2.json, s2..s6_out.json: the photos looked at one by one. A stop "by hand" has its waiting spot read off the photo itself.
import json,math,sys
S='/private/tmp/claude-501/s/579149215484/scratchpad/';OUT=sys.argv[1]
X=lambda lo:(lo+75.1585)*85270;Z=lambda la:-(la-39.9712)*111030
B=json.load(open(S+'gp/b2.json'));G=[]
for f in('s1','s2','s3','s4','s5','s6'):
    try:G+=json.load(open(S+f'gp/{f}_out.json'))
    except FileNotFoundError:pass
def cam(l,n):
    c=[q for q in G+B if q['l']==l and q['n']==n and q.get('use')]
    return c
def at(u,head,half,px,py,W=900,H=640,pitch=0):          # a point on the ground, read off the picture
    F=max(H/2,W/2/math.tan(math.radians(half)));t=math.radians(pitch);r=(px-W/2)/F;v=(H/2-py)/F
    f=math.cos(t)-v*math.sin(t);y=math.sin(t)+v*math.cos(t);k=-1.98/y;h=math.radians(head);x=r*k;z=f*k
    return[round(u['cx']+math.sin(h)*z+math.cos(h)*x,1),round(u['cz']-math.cos(h)*z+math.sin(h)*x,1)]
def box(head,half,x0,y0,x1,y1,m,W=900,H=640):             # something real standing on the track, m meters off
    F=max(H/2,W/2/math.tan(math.radians(half)));c=.16*(x1-x0);e=.3*(y1-y0)
    return[m,[[round(head+math.degrees(math.atan((x-W/2)/F)),2),round((H/2-y)/F*math.cos(math.atan((x-W/2)/F)),4)] for x,y in((x0,y1),(x0,y0+e),(x0+c,y0),(x1-c,y0),(x1,y0+e),(x1,y1))]]
def poly(head,half,pts,m,W=900,H=640):
    F=max(H/2,W/2/math.tan(math.radians(half)));return[m,[[round(head+math.degrees(math.atan((x-W/2)/F)),2),round((H/2-y)/F*math.cos(math.atan((x-W/2)/F)),4)] for x,y in pts]]
def pick(l,n,i=0,src=None):
    c=cam(l,n);u=c[i]['use'];return u
P={}
def put(key,u,**k):P[key]={'id':u['id'],'la':u['la'],'lo':u['lo'],**k}
put('G.0|Broad St',pick('G','Broad St'),turn=.7,move=[0,-2.05],far=80,hide=[box(89.9+0,45,570,285,665,400,12)])
u={'id':'Z0jB1jTVd46ZP-uzcIMZsQ','la':39.9688974,'lo':-75.1358938,'cx':X(-75.1358938),'cz':Z(39.9688974)};put('G.0|Front St',u,at=at(u,269.2,32,322,478),street=1,far=60,half=36,hide=[poly(269.2,32,[(0,640),(0,514),(287,434),(432,380),(470,380),(470,640)],5)])
put('L|Front-Girard',u,at=[round(u['cx']-22,1),round(u['cz']+2,1)],bare=1,half=42,pitch=8)
put('G.0|20th St',pick('G','20th St'),far=140)
put('G.0|Frankford Av',pick('G','Frankford Av'),far=90,hide=[box(56.7,45,538,280,622,366,20)])
put('G.1|Lancaster Av',pick('G','Lancaster Av'),far=60,hide=[box(247.7,40,484,332,584,424,12.5)])
put('T4.0|55th St',pick('T4','55th St'),far=130)
put('T3.1|Yeadon',pick('T3','Yeadon'),far=70)
put('T5.1|58th St',next(q['use'] for q in G if q['l']=='T5' and q['use']['dist']>20),far=90,half=32,hide=[box(17.7,40,700,342,782,404,14)])
put('T1.0|63rd-Malvern',pick('T1','63rd-Malvern'),far=0,half=30)
put('D1.0|Beatty Rd',pick('D1','Beatty Rd'),far=90)
u=pick('T1','19th St');put('T|19th St',u,at=[round(cam('T1','19th St')[0][k],1) for k in('tx','tz')])
u=pick('T2','37th-Spruce');put('T|37th-Spruce',u,at=[round(cam('T2','37th-Spruce')[0][k],1) for k in('tx','tz')])
q=cam('B1','Cecil B. Moore')[0];u=q['use'];h=(math.degrees(math.atan2(q['tx']-u['cx'],-(q['tz']-u['cz'])))+360)%360;put('B1|Cecil B. Moore',u,at=at(u,163.2,40,300,332,900,407,2))
q=next(q for q in G if q['n']=='Berks');put('L|Berks',q['use'],at=at(q['use'],229.1,45,175,412))
q=next(q for q in G if q['n']=='46th St');put('L|46th St',q['use'],at=at(q['use'],189.4,48,268,352),half=30)
q=next(q for q in G if q['l']=='PATCO');put('PATCO|12th-13th & Locust',q['use'],at=at(q['use'],217.7,45,655,440))
q=next(q for q in G if q['l']=='PAO');put('PAO|Ardmore',q['use'],at=at(q['use'],12.3,45,325,468),pitch=-5)
q=next(q for q in G if q['n']=='Wynnewood Rd');put('M|Wynnewood Rd',q['use'],at=at(q['use'],216.8,45,425,392),half=32)
for k,v in P.items():
    if 'at' in v:print(k,'spot is %.1f m from the camera'%math.hypot(v['at'][0]-X(v['lo']),v['at'][1]-Z(v['la'])))
# islands
E=json.load(open(S+'c5/raw/plat.json'));E=E.get('elements',E) if isinstance(E,dict) else E;A=json.load(open(S+'gp/spots.json'));I={}
for q in A:
    if q['l'] not in('G','T5') or q['under']:continue
    lat=lambda p:(p[0]-q['cx'])*-q['dz']+(p[1]-q['cz'])*q['dx'];al=lambda p:(p[0]-q['cx'])*q['dx']+(p[1]-q['cz'])*q['dz'];best=None
    for e in E:
        g=[(X(p['lon']),Z(p['lat'])) for p in e.get('geometry') or [] if p]
        if len(g)<2 or min(abs(al(p)) for p in g)>30:continue
        a=[al(p) for p in g];L=[lat(p) for p in g if abs(al(p))<48]
        if not L:continue
        m=sum(L)/len(L)
        if not(.9<m<3.2) or max(a)-min(a)>75 or max(a)-min(a)<9 or max(L)-min(L)>3:continue
        s=max(0,min(a))+max(0,-max(a))+m
        if best is None or s<best[0]:
            i,j=a.index(min(a)),a.index(max(a));mid=lambda t:[sum(p[c] for p,v in zip(g,a) if abs(v-t)<2.5)/sum(1 for v in a if abs(v-t)<2.5) for c in(0,1)]
            area=g[0]==g[-1];best=(s,[round(v,1) for v in mid(min(a))+mid(max(a))],round(max(L)-min(L),1) if area else 0,round(m,1),round(max(a)-min(a)))
    if best:I[f"{q['l']}.{q['d']}|{q['n']}"]=best[1]+[best[2]];print('island',q['l'],q['d'],q['n'],best[2:])
json.dump({'P':P,'I':I},open(S+'gp/photos.json','w'))
js=open(S+'gp/photo-code.js').read()
open(OUT,'w').write("// Google's real photo at a stop, with our rider, sign and trolleys standing in it. Made by make/photo/photos.py.\nconst PHOTOS = {\n"+',\n'.join(f'  {json.dumps(k)}: {json.dumps(v,separators=(",",":"))}' for k,v in P.items())+'\n};\n// real photos of the trolley tunnel platforms, each with the way its own signs say it serves\nconst PLATFORMS = '+json.dumps(json.load(open(S+'gp/platforms.json')),separators=(',',':'))+';\n// boarding islands beside the tracks: both ends of each, and its width where it is mapped\nconst ISLANDS = '+json.dumps(I,separators=(',',':'))+';\n// every other street stop: the photo of Google\'s own that stands nearest, and where its camera stood. Made by make/photo/match.py\nconst NEAREST = '+json.dumps({k:[v['id'],round(v['la'],6),round(v['lo'],6)] for k,v in json.load(open(S+'gp/matched.json')).items() if k not in P},separators=(',',':'))+';\n// every other station: the photo of Google\'s own that shows it, where its camera stood, and what it looks at (e an entrance, s the station, r a stop in the street). Made by make/photo/stations/\nconst STATIONS = '+json.dumps(json.load(open(S+'en/final.json')),separators=(',',':'))+';\n'+js)
print(len(P),'photos',len(I),'islands')
