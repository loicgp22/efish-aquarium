import {launch,dev,tick,vis,txt,check,summary,sleep} from './tlib.mjs';
const {browser,ctx}=await launch();
const KM=[['w','a','s','d','e'],['ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Enter'],['i','j','k','l','o'],['t','f','g','h','y']];
for(const N of [2,3,4]){
  const p=await dev(ctx,'code=SHAR'+N,{w:1920,h:1080,name:'shared'+N});
  await p.waitForFunction(()=>!document.getElementById('start').hidden,null,{timeout:60000,polling:200});
  await p.click('#sMode [data-v="shared"]'); await p.click(`#sPlayers [data-v="${N}"]`);
  await Promise.all([p.waitForNavigation({timeout:60000,polling:200}),p.click('#bStart')]);
  await p.waitForFunction(()=>window.__tr&&window.__tr.S.running,null,{timeout:90000,polling:200}); await tick(p,10);
  const info=await p.evaluate(()=>({mode:__tr.MODE,n:__tr.PLAYERS.length,pads:document.querySelectorAll('#pads .pad').length,tags:[...document.querySelectorAll('#labels .tag')].filter(t=>t.style.display!=='none').length,url:location.search}));
  check(`${N} boats: start screen → season with ${N} boats and ${N} pads`, info.mode==='shared'&&info.n===N&&info.pads===N, JSON.stringify(info));
  const pos=()=>p.evaluate(()=>__tr.PLAYERS.map(q=>[q.B.pos.x,q.B.pos.z,q.B.heading]));
  // boats coast for a second or two after you let go; wait until every boat has stopped before measuring
  const settle=async()=>{for(let k=0;k<200;k++){if(await p.evaluate(()=>__tr.PLAYERS.every(q=>Math.abs(q.B.speed||0)<0.05)))return;await tick(p,2)}};
  for(let i=0;i<N;i++){
    await settle(); const a=await pos(); await p.keyboard.down(KM[i][0]); await p.keyboard.down(KM[i][1]); await tick(p,25); await p.keyboard.up(KM[i][0]); await p.keyboard.up(KM[i][1]); await tick(p,3);
    const b=await pos(); const mv=b.map((q,j)=>Math.hypot(q[0]-a[j][0],q[1]-a[j][1])+Math.abs(q[2]-a[j][2]));
    check(`${N} boats: boat ${i+1} keyboard moves only boat ${i+1}`, mv[i]>1&&mv.every((m,j)=>j===i||m<0.3), mv.map(m=>m.toFixed(1)).join(','));
    const s0=await p.evaluate(i=>__tr.PLAYERS[i].st.active,i); await p.keyboard.press(KM[i][4]); await tick(p,3); const s1=await p.evaluate(i=>__tr.PLAYERS[i].st.active,i);
    check(`${N} boats: boat ${i+1} action key (${KM[i][4]})`, s0!==s1);
    if(s1){await p.keyboard.press(KM[i][4]); await tick(p,3);}
    const pm=await p.$$('#pads .pad .pmain'); await pm[i].click(); await tick(p,3); const s2=await p.evaluate(i=>__tr.PLAYERS[i].st.active,i);
    check(`${N} boats: boat ${i+1} pad button`, s2===true, await pm[i].innerText());
    await pm[i].click(); await tick(p,3);
    await settle(); const joy=(await p.$$('#pads .pad .joy'))[i]; const r=await joy.boundingBox(); const a2=await pos();
    await p.mouse.move(r.x+r.width/2,r.y+r.height/2); await p.mouse.down(); await p.mouse.move(r.x+r.width*0.85,r.y+r.height*0.2,{steps:3}); await tick(p,25); await p.mouse.up(); await tick(p,3);
    const b2=await pos(); const mv2=b2.map((q,j)=>Math.hypot(q[0]-a2[j][0],q[1]-a2[j][1]));
    check(`${N} boats: boat ${i+1} on-screen stick`, mv2[i]>1&&mv2.every((m,j)=>j===i||m<0.3), mv2.map(m=>m.toFixed(1)).join(','));
  }
  // dock for boat 1
  await p.evaluate(()=>{__tr.PLAYERS[0].B.target={x:-62,z:0}}); for(let k=0;k<80;k++){await tick(p,5); if(await p.evaluate(()=>Math.hypot(__tr.PLAYERS[0].B.pos.x+62,__tr.PLAYERS[0].B.pos.z)<4))break}
  await tick(p,5); const dk=await p.evaluate(()=>!document.querySelector('#pads .pad .pdock').hidden);
  const g0=await p.evaluate(()=>__tr.PLAYERS[0].st.gear); await p.click('#pads .pad .pcy').catch(()=>{}); await tick(p,3); const g1=await p.evaluate(()=>__tr.PLAYERS[0].st.gear);
  check(`${N} boats: dock buttons on boat 1's pad, change gear`, dk&&g0!==g1, g0+'→'+g1);
  await p.screenshot({path:`shared${N}.jpg`,type:'jpeg',quality:70});
  // run to the end, boats fishing a bit
  await p.click('#cSpeed'); await p.click('#cSpeed'); await p.setViewportSize({width:480,height:300});
  await p.evaluate(()=>{__tr.PLAYERS.forEach((q,i)=>{q.B.target={x:-20+i*15,z:-20+i*12}})}); await tick(p,60);
  await p.evaluate(()=>{__tr.PLAYERS.forEach((q,i)=>{__tr.doAct(q,'main');q.B.target={x:20+i*8,z:20-i*10}})});
  for(let k=0;k<4000;k++){await tick(p,10,50); if(k%20===0&&!(await p.evaluate(()=>__tr.S.running)))break}
  await p.setViewportSize({width:1920,height:1080}); await tick(p,3);
  const rep=await txt(p,'#end')||'';
  check(`${N} boats: season ends with a report`, await vis(p,'end'), rep.slice(0,60).replace(/\n/g,' '));
  check(`${N} boats: report compares the boats`, /Awards|Boat 2/.test(rep), (rep.match(/Boat \d/g)||[]).length+' boat mentions');
  await p.screenshot({path:`shared${N}_end.jpg`,type:'jpeg',quality:70,fullPage:false});
  check(`${N} boats: no script errors`, !p.errs.length, p.errs.slice(0,3).join(' | '));
  await p.close();
}
summary(); await browser.close();
