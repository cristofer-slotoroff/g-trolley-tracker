// one file for each line: its tracks, its trains, its places
import fs from 'fs';import vm from 'vm';
const S='/private/tmp/claude-501/s/579149215484/scratchpad/c5/',D=process.argv[2]+'/',A=process.argv[3]+'/';const c={};vm.createContext(c);vm.runInContext(fs.readFileSync(A+'data.js','utf8').replace(/^const /gm,'var '),c);
const files=JSON.parse(fs.readFileSync(S+'files.json')),T3={t0:c.DATA.t0,t3:c.DATA.t3};fs.mkdirSync(D+'w',{recursive:true});let tot=0;const wins={},nets=[];
const kindOf=(l)=>l.kind==='rail'?'sil':l.id[0]==='D'?'d':l.id==='M'?'m':l.id==='L'?'l':l.id==='PATCO'?'p':'b';
for(const l of c.DATA.lines){const f=S+`out/${l.id}.json`;if(!fs.existsSync(f))continue;const o=JSON.parse(fs.readFileSync(f)),names=l.rows.map(r=>r[0]),file={};for(const [i,j] of o.sq)file[i+'_'+j]=files[i+'_'+j];
 const W={id:l.id,kind:kindOf(l),hue:l.kind==='rail'?'R':l.id[0],lines:{[l.id]:[l.name]},stops:names,names:[...new Set(names)],up:l.upName,down:l.downName,top:l.top,bottom:l.bottom,file};
 o.paths[l.id+'.0'].head=l.bottom;o.paths[l.id+'.1'].head=l.top;const j=JSON.stringify;
 nets.push(l.id);for(const q of o.cars){(wins[`${l.id} ${q.sch!=null?'S'+q.sch:q.no}`]||=[]).push([q.d,q.k[0][0],q.k.at(-1)[0]])}
 const s=`const WORLD=${j(W)};\nconst PATHS=${j(o.paths)};\nconst SQUARES=${j(Object.keys(file))},WATER=${j(o.water)},SKYLINE=${j(o.sky)};\nconst OTHERS=${j(o.oth)},PLATF=${j(o.plats)},CROSSES=${j(o.cross)},DECKS=${j(o.deck)},UNDERS=${j(o.und)},BEN=${j(o.ben??null)};\nconst RUN=${j({t0:T3.t0,len:1200,cars:o.cars})};\n`;fs.writeFileSync(D+`w/${l.id}.js`,s);tot+=s.length}
fs.mkdirSync(D+'r',{recursive:true});for(const f of fs.readdirSync(D+'r'))fs.unlinkSync(D+'r/'+f);for(const f of fs.readdirSync(S+'r'))fs.copyFileSync(S+'r/'+f,D+'r/'+f);
console.log('worlds',fs.readdirSync(D+'w').length,(tot/1048576).toFixed(1)+' MB','tiles',fs.readdirSync(D+'r').length);

const short=c.DATA.lines.filter(l=>l.kind!=='bus').map(l=>[l.id,l.name,nets.includes(l.id)?l.id:'']);
fs.writeFileSync(D+'nets.js','// every line, and which street world it lives in\nconst NETS='+JSON.stringify(short)+';\n');
fs.writeFileSync(A+'three.js','// when each train and trolley can be seen in street 3D\nconst THREE='+JSON.stringify({worlds:nets,cars:wins})+';\n');
console.log('lines in the picker',short.length,'trains with a street',Object.keys(wins).length);
