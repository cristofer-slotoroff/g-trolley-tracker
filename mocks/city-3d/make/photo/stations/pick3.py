import json
P=json.load(open('picks.json'));A=json.load(open('r3.json'));B=json.load(open('h2.json'))
def put(k,w,src):P[k.split('~')[0]]=dict(src[k],as_=w,n=k)
for k in('R|Jefferson~w2','B|Logan~w2','B|Wyoming~w1','B|Walnut-Locust~w0','L|34th St~w3','L|15th St~w2','B|Cecil B. Moore~w0'):put(k,'e',A)
for k in('R|Glenside~w0','R|Conshohocken~w1','R|Radnor~w1','R|Villanova~w0','B|Olney TC~w1','R|Tulpehocken~w2'):put(k,'s',A)
for k in('R|North Broad~a','B|Fairmount~n00'):put(k,'e',B)
for k in('R|Highland~a','M|Bridgeport~a','R|Churchmans Crossing~a','R|East Falls~a','R|Chalfont~a','R|Sedgwick~a','R|Gladstone~a'):put(k,'s',B)
json.dump(P,open('picks.json','w'))
