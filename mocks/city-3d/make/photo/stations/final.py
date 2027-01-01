# the chosen photo of every station: the automatic match where it was right, the one picked by eye where it was not, and the street stops of the D1 and D2
import json
E='/private/tmp/claude-501/s/579149215484/scratchpad/en/';S=json.load(open(E+'stations.json'));P=json.load(open(E+'picks.json'));D=json.load(open(E+'dstreet.json'))
bad=set(json.load(open(E+'redo.json')));none=set(json.load(open(E+'nophoto.json'))) if __import__('os').path.exists(E+'nophoto.json') else set()
o={}
for k,q in S.items():
    if k not in bad:o[k]=[q['id'],q['la'],q['lo'],q['x'],q['y'],q['z'],'e' if q['kind']=='e' else 's']
for k,q in P.items():o[k]=[q['id'],q['la'],q['lo'],q['x'],q['y'],q['z'],'s' if q['as_']=='r' else q['as_']]
for k,q in D.items():o['D.'+k.split('.')[1]]=[q['id'],q['la'],q['lo'],0,0,0,'r']
for k in none:o.pop(k,None)
for q in o.values():q[1]=round(q[1],6);q[2]=round(q[2],6)
json.dump(o,open(E+'final.json','w'));import collections
G=json.load(open(E+'spots2.json'));g={('B|' if q['l'][0]=='B' else f"D.{q['d']}|" if q['l'][0]=='D' else q['l']+'|' if q['l'] in('L','M','PATCO') else 'R|')+q['n'] for q in G}
print(len(o),'stations with a photo of',len(g),collections.Counter(q[6] for q in o.values()));print('without:',sorted(g-set(o)));print('unknown:',sorted(set(o)-g))
