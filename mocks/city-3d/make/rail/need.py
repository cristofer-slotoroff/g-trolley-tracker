import json,math
S='/private/tmp/claude-501/s/579149215484/scratchpad/c5/'
T={}
for f in('D1x','AIRx','WILx'): T.update(json.load(open(S+f'tracks_{f}.json')))
N=set();old={tuple(q) for q in json.load(open(S+'need.json'))}
for k,v in T.items():
    for x,z in v['p'][::8]:
        for i in range(int((x-230)//400),int((x+230)//400)+1):
            for j in range(int((z-230)//400),int((z+230)//400)+1):
                nx=max(i*400,min(x,i*400+400));nz=max(j*400,min(z,j*400+400))
                if math.hypot(nx-x,nz-z)<230: N.add((i,j))
print('squares',len(N),'new',len(N-old),[q for q in sorted(N-old)][:40]);json.dump(sorted(N),open(S+'need.json','w'));json.dump(T,open(S+'tracks.json','w'))
