import json
D=json.load(open('r1all.json'));K=list(D)
# E = the way in is in the picture; S = the station itself; R = a stop in the street
E=[43,63+0,80,106,107,111,114,119,123,126,131,136,138,141,249,257,281,282,286,288,294,297,301,333,341,344,346,352,356,358,366,371,373,1,4]
S=[8,13,18,20,24,25,31,41,46,59,65,73,76,88,130,147,149,152,154,158,161,164,166,170,174,176,199,203,207,209,225,229,232,238,240,248,260,262,266,274,292,304,307,312,316,319,322,324,327,332,349,364,375,378,383,386,387,394,398,401,411,417,2,3]
R=[178,181,184,187,190,195,197,390]
E.remove(63);S.append(63)
P={}
for w,l in(('e',E),('s',S),('r',R)):
    for i in l:
        k=K[i].split('~')[0];assert k not in P,(k,i);P[k]=dict(D[K[i]],as_=w,n=K[i])
json.dump(P,open('picks.json','w'))
rd=json.load(open('redo.json'))+json.load(open('again.json'));left=[k for k in rd if k not in P];print(len(P),'chosen;',len(left),'left:',left)
