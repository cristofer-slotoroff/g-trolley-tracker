// Local copy of the site. septa-proxy runs from the repo file; other functions read the live site (GET only).
import http from 'http'; import fs from 'fs'; import path from 'path';
const ROOT=process.argv[2], PORT=+process.argv[3]; const LIVE='https://septa-g-trolley-tracker.netlify.app/.netlify/functions/';
let fail=''; let veh=''; let statsFile='';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.jpg':'image/jpeg','.ico':'image/x-icon'};
function proxy(){const ex={};new Function('exports','fetch','console',fs.readFileSync(ROOT+'/netlify/functions/septa-proxy.js','utf8'))(ex,fetch,console);return ex.handler;}
http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');
 if(u.pathname==='/__fail'){fail=u.searchParams.get('on')||'';r.end('fail='+fail);return;}
 if(u.pathname==='/__veh'){veh=u.searchParams.get('on')||'';r.end('veh='+veh);return;}
 if(u.pathname==='/__stats'){statsFile=u.searchParams.get('f')||'';r.end('stats='+statsFile);return;}
 if(u.pathname==='/__check.js'){r.end(fs.readFileSync(new URL('./check.js',import.meta.url)));return;}
 const m=u.pathname.match(/^\/\.netlify\/functions\/(.+)$/);
 if(m){ if(q.method!=='GET'){r.writeHead(200,{'Content-Type':'application/json'});r.end('{}');return;}
  if(m[1]==='log-visit'){r.end('{}');return;}
  if(m[1]==='pcc-stats'&&statsFile){r.writeHead(200,{'Content-Type':'application/json'});r.end(fs.readFileSync(statsFile));return;}
  if(m[1]==='septa-proxy'){ const type=u.searchParams.get('type')||'trolleys';
   if(fail==='500'&&type==='trolleys'){r.writeHead(500);r.end('{"error":"x"}');return;}
   if(fail==='empty'&&type==='trolleys'){r.writeHead(200);r.end('{"routes":[]}');return;}
   if(veh&&type==='trolleys'){r.writeHead(200,{'Content-Type':'application/json'});r.end(fs.readFileSync(new URL('./veh-'+veh+'.json',import.meta.url)));return;}
   const o=await proxy()({queryStringParameters:Object.fromEntries(u.searchParams)});r.writeHead(o.statusCode,{'Content-Type':'application/json'});r.end(o.body);return;}
  const x=await fetch(LIVE+m[1]+u.search);r.writeHead(x.status,{'Content-Type':'application/json'});r.end(await x.text());return;}
 let f=path.join(ROOT,decodeURIComponent(u.pathname));if(u.pathname==='/')f=ROOT+'/index.html';
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end('nf');return;}
 r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(fs.readFileSync(f));
}).listen(PORT,'127.0.0.1');
