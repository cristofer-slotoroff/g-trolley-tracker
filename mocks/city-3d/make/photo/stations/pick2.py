import json
D=json.load(open('r2.json'));K=list(D);P=json.load(open('picks.json'))
for w,l in(('e',[9]),('s',[7,13,14,17,21,23,27,29])):
    for i in l:P[K[i].split('~')[0]]=dict(D[K[i]],as_=w,n='r2 '+K[i])
json.dump(P,open('picks.json','w'));r=json.load(open('r3.json'));r={k:q for k,q in r.items() if k.split('~')[0] not in P};json.dump(r,open('r3s.json','w'));print(len(P),len(r),sorted({k.split('~')[0] for k in r}))
