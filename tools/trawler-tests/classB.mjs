import {launch,dev,tick,vis,txt,check,summary,sleep,BASE,ROOT} from './tlib.mjs';
const N=+(process.argv[2]||30), REAL=3, CODE='BIG'+N;
const {browser,ctx}=await launch();
const H=await dev(ctx,`mode=host&code=${CODE}&net=bc&len=12&enf=2&ind=1&closed=1&quota=600`,{w:1920,h:1080,name:'teacher'});
await H.waitForFunction(()=>!document.getElementById('lobby').hidden,null,{timeout:90000,polling:200});
const stu=[]; for(let i=0;i<REAL;i++) stu.push(await dev(ctx,`mode=join&code=${CODE}&net=bc&name=Real${i+1}`,{w:390,h:700,name:'real'+i}));
// fake students in one helper page (same origin, own BroadcastChannel)
const F=await ctx.newPage(); await F.goto(ROOT+'README.md');
await F.evaluate(([CODE,n])=>{
  const bc=new BroadcastChannel('trawler-'+CODE); window.FK=[];
  for(let i=0;i<n;i++) window.FK.push({id:'fake'+i,snaps:0,bytes:0,maxB:0,cfg:false,idx:-1,end:false,run:false,banners:0,lastT:0,gaps:[]});
  const by=new Map(window.FK.map(f=>[f.id,f]));
  bc.onmessage=e=>{const {to,m}=e.data; const f=by.get(to); if(!f)return; if(m.t==='snap'){f.snaps++; const b=JSON.stringify(m).length; f.bytes+=b; f.maxB=Math.max(f.maxB,b); const now=Date.now(); if(f.lastT)f.gaps.push(now-f.lastT); f.lastT=now; f.run=m.run; f.me=m.me&&{active:m.me.active,holdKg:m.me.holdKg}} else if(m.t==='cfg'){f.cfg=true;f.idx=m.idx} else if(m.t==='end'){f.end=true; f.endBytes=JSON.stringify(m).length} else if(m.t==='banner')f.banners++;};
  window.send=(f,m)=>bc.postMessage({to:'host',from:f.id,m});
  window.FK.forEach((f,i)=>window.send(f,{t:'hello',name:'Kid'+(i+1),key:'k'+i,role:i===0?'patrol':i===1?'ngo':i===2?'sci':'fisher',vote:i%4}));
  window.drive=()=>{for(const f of window.FK){window.send(f,{t:'tgt',x:-60+Math.random()*120,z:-40+Math.random()*80}); if(Math.random()<0.3)window.send(f,{t:'act',a:'main'})}};
},[CODE,N-REAL]);
const pump=async(n=1,hn=2)=>{for(let k=0;k<n;k++){await tick(H,hn);for(const s of stu)await tick(s,1);await sleep(5)}};
await pump(30);
const lc=await txt(H,'#lCount'); const joined=await F.evaluate(()=>FK.filter(f=>f.cfg).length);
check(`${N} students: all appear in the teacher lobby`, +lc===N&&joined===N-REAL, 'lobby count '+lc+', fakes confirmed '+joined);
await H.screenshot({path:`B${N}_lobby.jpg`,type:'jpeg',quality:70});
await H.click('#lStart'); await pump(10);
await F.evaluate(()=>drive());
// measure snapshot traffic for ~10 game seconds at normal speed, ticking host at 25 fps
const t0=Date.now(); const ws=[]; await F.evaluate(()=>FK.forEach(f=>{f.snaps=0;f.bytes=0;f.gaps=[]}));
let hostMs=0; const ticks=250;
for(let k=0;k<ticks;k++){const a=Date.now(); await tick(H,1,40); hostMs+=Date.now()-a; if(k%5===0)for(const s of stu)await tick(s,1); if(k%60===0)await F.evaluate(()=>drive()); await sleep(2)}
const gameSec=ticks*0.04;
const st=await F.evaluate(()=>{const a=FK.map(f=>f.snaps),b=FK.map(f=>f.bytes),mx=Math.max(...FK.map(f=>f.maxB));return {minSnaps:Math.min(...a),maxSnaps:Math.max(...a),avgBytes:Math.round(b.reduce((x,y)=>x+y,0)/Math.max(1,a.reduce((x,y)=>x+y,0))),maxB:mx,running:FK.filter(f=>f.run).length,active:FK.filter(f=>f.me&&f.me.active).length}});
const perStuKBs=st.avgBytes*st.minSnaps/gameSec/1024;
check(`${N} students: every device keeps getting updates`, st.minSnaps>=gameSec*8, `snaps per student in ${gameSec}s of game: ${st.minSnaps}-${st.maxSnaps}; ${st.running} fakes see the season running; ${st.active} have gear down`);
console.log(`TRAFFIC ${N}: avg update ${st.avgBytes} B (max ${st.maxB} B) → ~${perStuKBs.toFixed(0)} KB/s per student, ~${(perStuKBs*N/1024*8).toFixed(1)} Mbit/s out of the teacher's computer`);
console.log(`HOST CPU ${N}: ${(hostMs/ticks).toFixed(1)} ms per frame incl. rendering in software (this test machine)`);
await H.screenshot({path:`B${N}_play.jpg`,type:'jpeg',quality:75});
const lab=await H.evaluate(()=>[...document.querySelectorAll('#labels .tag')].filter(t=>t.style.display!=='none').length);
const side=await H.evaluate(()=>{const e=document.getElementById('cls');const r=e.getBoundingClientRect();return {h:Math.round(r.height),vh:innerHeight,scroll:e.scrollHeight>e.clientHeight+2}});
check(`${N} students: teacher screen shows a tag for every boat`, lab>=N, lab+' tags');
console.log('class panel', JSON.stringify(side));
// run to the end at ×4
await H.click('#cSpeed'); await H.click('#cSpeed'); await H.setViewportSize({width:480,height:300}); for(const s of stu) await s.setViewportSize({width:200,height:200});
for(let k=0;k<6000;k++){await tick(H,6,50); if(k%4===0)for(const s of stu)await tick(s,1); if(k%40===0)await F.evaluate(()=>drive()); await sleep(1); if(k%15===0&&!(await H.evaluate(()=>__tr.S.running)))break}
await pump(10); await H.setViewportSize({width:1920,height:1080}); for(const s of stu) await s.setViewportSize({width:390,height:700}); await pump(5);
const fe=await F.evaluate(()=>({end:FK.filter(f=>f.end).length,eb:Math.max(...FK.map(f=>f.endBytes||0))}));
const re=await Promise.all(stu.map(s=>vis(s,'end')));
check(`${N} students: every device gets its season report`, fe.end===N-REAL&&re.every(Boolean), `fakes ${fe.end}/${N-REAL}, real ${re.filter(Boolean).length}/${REAL}, report message ${fe.eb} B`);
const ht=await txt(H,'#end')||''; check(`${N} students: class report lists everyone`, (ht.match(/Kid\d+|Real\d/g)||[]).length>=N, (ht.match(/Kid\d+|Real\d/g)||[]).length+' name mentions');
const ov=await stu[0].evaluate(()=>{const sc=document.getElementById('end');return {iw:innerWidth,scrollW:sc.scrollWidth}});
check(`${N} students: student report fits a 390 px phone`, ov.scrollW<=ov.iw+2, JSON.stringify(ov));
await H.screenshot({path:`B${N}_end.jpg`,type:'jpeg',quality:70}); await stu[0].screenshot({path:`B${N}_stu_end.jpg`,type:'jpeg',quality:70});
const errs=[H,...stu].flatMap(p=>p.errs.map(e=>p.tag+': '+e)); check(`${N} students: no script errors`, !errs.length, errs.slice(0,4).join(' | '));
summary(); await browser.close();
