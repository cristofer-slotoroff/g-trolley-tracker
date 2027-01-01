import json,math
X=lambda lo:(lo+75.1585)*85270;Z=lambda la:-(la-39.9712)*111030
P=json.load(open('picks.json'))
for k,g in(('B|Logan',-17),('B|Walnut-Locust',9),('L|15th St',9),('B|Fairmount',-9),('L|Arrott TC',11)):
    q=P[k]
    if q.get('fixed'):continue
    px,pz=X(q['lo']),Z(q['la']);d=math.hypot(q['x']-px,q['z']-pz);h=math.atan2(q['x']-px,-(q['z']-pz))+math.radians(g);q.update(x=round(px+math.sin(h)*d,1),z=round(pz-math.cos(h)*d,1),fixed=1)
json.dump(P,open('picks.json','w'))
