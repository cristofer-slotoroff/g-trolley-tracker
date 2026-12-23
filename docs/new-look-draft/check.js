(async()=>{ const bad=[]; let n=0; const names=Object.keys(STATIONS).filter(k=>STATIONS[k].type!=='regional_rail').concat(['Temple University','East Falls','Chestnut Hill East','Media','Jefferson','Trenton','Airport Terminal A-B']);
 const noRoute=[]; const log=console.log; console.log=()=>{};
 for(const pcc of [false,true]) for(const st of names){ if(pcc&&STATIONS[st].type==='regional_rail')continue; selectedStation=st;
  const now=new Date(); const veh=pcc?trolleyData.filter(t=>t.isPCC):trolleyData; let opts=[]; try{opts=await calculateRouteOptions(st,veh);}catch(e){bad.push(st+' ERR '+e.message);continue;}
  if(!opts.length)noRoute.push(st);
  for(const o of opts){n++; const f=o.steps[0]; const tag=st+' > '+o.gPickup+': ';
   if(o.trolleyWait<0||!Number.isInteger(o.trolleyWait))bad.push(tag+'wait '+o.trolleyWait);
   if(o.trolleyVehicle&&o.trolleyIsPCC===undefined)bad.push(tag+'kind unknown');
   if(o.steps.some(s=>s.type==='metro'&&(s.time===0||s.fromStation===s.toStation)))bad.push(tag+'ride to same place');
   if(f.departTime&&f.type!=='rr'){ const m=f.departTime.replace(/^~/,'').match(/(\d+):(\d+)\s*(A|P)M?/i); let h=+m[1]%12+(/p/i.test(m[3])?12:0); const d=new Date(now);d.setHours(h,+m[2],0,0); const sum=o.steps.reduce((a,s)=>a+(s.time||0),0); const at=(d-now)/60000+sum; if(Math.abs(at-o.minutesToPickup)>1.6)bad.push(tag+'clock '+at.toFixed(1)+' vs '+o.minutesToPickup+' | '+o.steps.map(s=>s.type+':'+s.time).join(','));}
  }}
 console.log=log; return {options:n,stations:names.length,noRoute,badCount:bad.length,bad:bad.slice(0,25)};})()
