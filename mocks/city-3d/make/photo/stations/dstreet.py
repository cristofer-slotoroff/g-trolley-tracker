# the D1 and D2 stops that stand in the street: matched like every other street stop, by match.py's own rules
import json,re
C="/Users/cristoferslotoroff/Developer/Claude Code/current/personal-projects/personal-active/transit-projects/g-trolley-tracker/mocks/city-3d/make/photo/match.py"
s=open(C).read()
N={'D1':('Edgmont St','Monroe St','Jackson St','Olive St','Veterans Sq','Orange St/Media','Manchester Av'),'D2':('Clifton-Aldan','Woodlawn-Providence','Magnolia Av')}
s=re.sub(r"^A=\[.*$","A=[q for q in json.load(open(EN+'spots2.json')) if q['n'] in N.get(q['l'],())]",s,flags=re.M).replace("open(S+'matched.json','w')","open(EN+'dstreet.json','w')").replace("S+'meta.json'","EN+'dmeta.json'")
exec(s,{'N':N,'EN':'/private/tmp/claude-501/s/579149215484/scratchpad/en/','__name__':'x'})
for k,v in json.load(open('dstreet.json')).items():print(k,v['date'],v['al'],v['lat'],v['d'])
