import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const which=process.argv[2], N=+process.argv[3]||0;
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--renderer-process-limit=64']});
const ctx=await browser.newContext({viewport:{width:900,height:600}});
await ctx.addInitScript(()=>{let now=0;const q=[];performance.now=()=>now;window.requestAnimationFrame=cb=>{q.push(cb);return q.length};window.__tick=(n=1,ms=33.333)=>{for(let i=0;i<n;i++){now+=ms;const c=q.splice(0);for(const f of c)f(now)}};window.confirm=()=>true});
const errs=[]; const mk=async(q,vp)=>{const p=await ctx.newPage();if(vp)await p.setViewportSize(vp);p.on('pageerror',e=>errs.push(q.slice(0,30)+': '+e.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:8765/trawler.html?'+q);await p.waitForFunction(()=>window.__tr,{timeout:90000});return p};
const base='code=TEST'+which+N+'&len=12';
const out={case:which,n:N};
const st=p=>p.evaluate(()=>{const T=__tr;return {run:T.S.running,day:T.S.day,players:T.PLAYERS.map(p=>({n:p.name,role:p.role||'fisher',x:Math.round(p.B.pos.x),z:Math.round(p.B.pos.z),hold:Math.round(p.st.holdKg),act:p.st.active})),end:!document.getElementById('end').hidden,endLen:document.getElementById('endBody').innerText.length}});
if(which==='solo'||which==='shared'){
  const p=await mk(base+(which==='shared'?'&mode=shared&players='+N:'')+'&go=1');
  for(let i=0;i<80;i++){await p.evaluate(()=>__tick(2));await p.waitForTimeout(40);if(await p.evaluate(()=>__tr.S.running))break}
  await p.evaluate(()=>__tick(20)); out.start=await st(p);
  const keysets=[['w','e'],['ArrowUp','Enter'],['i','o'],['t','y']].slice(0,which==='solo'?1:N);
  // steer each boat out with its own keys, lower gear, tow, haul
  for(const [k] of keysets) await p.keyboard.down(k);
  await p.evaluate(()=>__tick(240)); for(const [k] of keysets) await p.keyboard.up(k);
  for(const [,a] of keysets){await p.keyboard.press(a==='e'&&which==='solo'?' ':a)}
  await p.evaluate(()=>__tick(10)); out.lowered=(await st(p)).players.map(x=>x.act);
  for(const [k] of keysets) await p.keyboard.down(k); await p.evaluate(()=>__tick(300)); for(const [k] of keysets) await p.keyboard.up(k);
  out.mid=await st(p); await p.screenshot({path:`mp/${which}${N}_play.jpg`,type:'jpeg',quality:70});
  // run the rest of the season at x4
  await p.evaluate(()=>{const b=document.getElementById('bSpeed')||document.getElementById('cSpeed');});
  for(const id of ['#cSpeed','#bSpeed']){const el=await p.$(id);if(el&&await el.isVisible()){await el.click();await el.click();break}}
  for(let i=0;i<400;i++){await p.evaluate(()=>__tick(15));const s=await st(p);if(!s.run){out.endedAtIter=i;break}}
  await p.evaluate(()=>__tick(5)); out.end=await st(p); out.endText=(await p.evaluate(()=>document.getElementById('endBody').innerText)).slice(0,260).replace(/\n+/g,' | ');
  await p.screenshot({path:`mp/${which}${N}_end.jpg`,type:'jpeg',quality:70});
} else { // class: teacher screen + N students over the same-browser test channel
  const host=await mk(base+'&mode=host&net=bc'); await host.evaluate(()=>__tick(10));
  out.lobby=await host.evaluate(()=>document.getElementById('lStatus').textContent);
  const kids=[]; for(let i=0;i<N;i++){kids.push(await mk(base+'&mode=join&net=bc&name=S'+(i+1),{width:390,height:844}))}
  const all=async(n)=>{await host.evaluate(n=>__tick(n),n);for(const k of kids)await k.evaluate(n=>__tick(n),n)};
  for(let i=0;i<8;i++){await all(3);await host.waitForTimeout(60)}
  out.joined=+await host.evaluate(()=>document.getElementById('lCount').textContent);
  out.joinMsgs=[...new Set(await Promise.all(kids.map(k=>k.evaluate(()=>document.getElementById('joinMsg').textContent.slice(0,60)))))];
  await host.screenshot({path:`mp/class${N}_lobby.jpg`,type:'jpeg',quality:70});
  await host.click('#lStart'); for(let i=0;i<6;i++){await all(4);await host.waitForTimeout(60)}
  out.started={host:(await st(host)).run,kids:(await Promise.all(kids.map(k=>k.evaluate(()=>__tr.S.running&&document.getElementById('joinScr').hidden)))).filter(Boolean).length};
  // every student steers by tapping the sea and lowers the trawl with the main button
  const tap=async k=>{const pt=await k.evaluate(()=>{const c=document.querySelector('canvas');for(const [fx,fy] of [[.8,.45],[.7,.55],[.5,.6],[.85,.6],[.5,.5]]){const x=innerWidth*fx,y=innerHeight*fy;if(document.elementFromPoint(x,y)===c)return [x,y]}return null});if(!pt){out.noSea=(out.noSea||0)+1;return}await k.mouse.click(pt[0],pt[1])};
  for(const k of kids)await tap(k);
  for(let i=0;i<30;i++){await all(8);await host.waitForTimeout(20);if(i%8===7)for(const k of kids)await tap(k)}
  for(const k of kids){const r=await k.evaluate(()=>{const b=document.getElementById('bMain'),r=b.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {ok:e===b||b.contains(e),top:e?(e.id||e.className||e.tagName):'none',txt:b.textContent,vis:r.width>0}});if(!r.ok){out.btnCovered=(out.btnCovered||[]);out.btnCovered.push(r.top)}try{await k.click('#bMain',{timeout:1500})}catch(e){out.btnFail=(out.btnFail||0)+1;out.btnInfo=r}}
  for(let i=0;i<25;i++){await all(8);await host.waitForTimeout(20)}
  const hs=await st(host); out.hostSees={boats:hs.players.length,moved:hs.players.filter(p=>p.x>-45).length,trawling:hs.players.filter(p=>p.act).length,catching:hs.players.filter(p=>p.hold>0).length};
  await host.screenshot({path:`mp/class${N}_play.jpg`,type:'jpeg',quality:70}); if(kids[0])await kids[0].screenshot({path:`mp/class${N}_student.jpg`,type:'jpeg',quality:70});
  const sp=await host.$('#cSpeed'); if(sp&&await sp.isVisible()){await sp.click();await sp.click()}
  const full=false; let ended=false;
  for(let i=0;i<(full?500:40);i++){await host.evaluate(()=>__tick(12)); if(i%3===0)for(const k of kids)await k.evaluate(()=>__tick(2)); if(!(await host.evaluate(()=>__tr.S.running))){ended=true;out.endedAtIter=i;break}}
  out.dayReached=(await st(host)).day;
  if(!ended){out.forcedEnd=true;await host.evaluate(()=>__tr.endSeason())}
  for(let i=0;i<6;i++){await all(3);await host.waitForTimeout(80)}
  const he=await st(host); out.hostEnd={end:he.end,len:he.endLen}; out.kidsEnd=(await Promise.all(kids.map(k=>k.evaluate(()=>!document.getElementById('end').hidden&&document.getElementById('endBody').innerText.length>200)))).filter(Boolean).length;
  out.endText=(await host.evaluate(()=>document.getElementById('endBody').innerText)).slice(0,300).replace(/\n+/g,' | ');
  await host.screenshot({path:`mp/class${N}_end.jpg`,type:'jpeg',quality:70}); if(kids[0])await kids[0].screenshot({path:`mp/class${N}_student_end.jpg`,type:'jpeg',quality:70});
}
out.errors=[...new Set(errs)].slice(0,6);
console.log(JSON.stringify(out));
await browser.close();
