import json,math
s=open('turn.py').read().split("turn('M|Bridgeport")[0];exec(s);H3=json.load(open('h3.json'));D.update(H3);R2=json.load(open('r2.json'))
turn('R|Gravers~c',14,'z');P=json.load(open('picks.json'))
for k,w,q in(('R|Gravers','s',o['R|Gravers~z']),('R|Cynwyd','s',H3['R|Cynwyd~a']),('M|69th St','e',H3['M|69th St~c']),('L|69th St','e',H3['M|69th St~c']),('R|Wawa','s',H3['R|Wawa~c']),('R|Claymont','s',H3['R|Claymont~c']),('L|Spring Garden','e',R2['L|Spring Garden~1'])):P[k]=dict(q,as_=w,n='hand')
json.dump(P,open('picks.json','w'))
