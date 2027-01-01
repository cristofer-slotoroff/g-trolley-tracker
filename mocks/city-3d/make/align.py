# line each tunnel stop up with its real platform
import json,math
R=json.load(open('rails.json'));P=json.load(open('paths.json'));U=json.loads(open('out/under.js').read()[len('const UNDER='):-1]);n=0;mv=[]
for k,v in R.items():
    p=P[k]
    for s in v['stops']:
        i=min(p['n']-1,round(s[1]/4))
        if p['y'][i]>-3: continue
        b=None
        for q in U['plats']:
            if q['l']!='T': continue
            m=((q['a'][0]+q['b'][0])/2,(q['a'][1]+q['b'][1])/2)
            j=min(range(max(0,i-30),min(p['n']-1,i+30)),key=lambda j:math.hypot(p['x'][j]-m[0],p['z'][j]-m[1]));d=math.hypot(p['x'][j]-m[0],p['z'][j]-m[1])
            if d<4.4 and (b is None or abs(j-i)<abs(b-i)): b=j
        if b is not None and b!=i: mv.append((k,s[0],(b-i)*4)); s[1]=b*4
json.dump(R,open('rails.json','w'));print('moved',len(mv),mv[:24])
