// join the map squares nine to a file
const fs=require('fs'),by=new Map();for(const f of fs.readdirSync('tiles')){const g=f.replace('.js','').split('_').map(v=>Math.floor(v/3)).join('_');(by.get(g)||by.set(g,[]).get(g)).push(fs.readFileSync('tiles/'+f,'utf8').trim().replace(/;$/,''));}
fs.rmSync('out/t',{recursive:true});fs.mkdirSync('out/t');let big=0,all=0;for(const [g,l] of by){const s=l.join(';\n')+';';fs.writeFileSync(`out/t/s${g}.js`,s);big=Math.max(big,s.length);all+=s.length;}console.log('files',by.size,'KB',all>>10,'biggest',big>>10);
