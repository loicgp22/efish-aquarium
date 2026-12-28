import {launch,dev,tick,check,summary} from './tlib.mjs';
const {browser,ctx}=await launch();
for(const [N,w,h] of [[2,1366,1024],[4,1366,1024],[2,1024,1366],[3,1366,1024]]){
  const p=await dev(ctx,`code=FACE${N}&mode=shared&players=${N}&seat=face`,{w,h,name:'f'+N});
  await p.waitForFunction(()=>!document.getElementById('start').hidden,null,{timeout:60000,polling:200});
  await p.click('#bStart'); await p.waitForFunction(()=>window.__tr&&window.__tr.S.running,null,{timeout:90000,polling:200}); await tick(p,30);
  const flip=await p.evaluate(()=>[...document.querySelectorAll('#pads .pad')].map(e=>{const r=e.getBoundingClientRect();return [e.classList.contains('flip'),Math.round(r.top),Math.round(r.bottom)]}));
  check(`${N} boats ${w}x${h}: pads on both edges`, flip.some(f=>f[0]&&f[1]<20)&&flip.some(f=>!f[0]&&f[2]>h-20), JSON.stringify(flip));
  // flipped boat's stick: drag toward the screen centre (screen down) → boat moves to +z (south, toward bottom of screen)
  const i=1, joy=await p.$('#pads .pad.flip .joy'); const r=await joy.boundingBox();
  const a=await p.evaluate(i=>[__tr.PLAYERS[i].B.pos.x,__tr.PLAYERS[i].B.pos.z],i);
  await p.mouse.move(r.x+r.width/2,r.y+r.height/2); await p.mouse.down(); await p.mouse.move(r.x+r.width/2,r.y+r.height*0.98,{steps:3}); await tick(p,40); await p.mouse.up();
  const b=await p.evaluate(i=>[__tr.PLAYERS[i].B.pos.x,__tr.PLAYERS[i].B.pos.z],i);
  check(`${N}: flipped stick pushed toward the table centre moves boat 2 down the screen`, b[1]-a[1]>1, `dz ${(b[1]-a[1]).toFixed(1)}`);
  await (await p.$('#pads .pad.flip .pmain')).click(); await tick(p,3);
  check(`${N}: flipped pad button works`, await p.evaluate(()=>__tr.PLAYERS[1].st.active));
  await p.screenshot({path:`face${N}_${w}.jpg`,type:'jpeg',quality:70});
  check(`${N}: no errors`, !p.errs.length, p.errs.join('|'));
  await p.close();
}
summary(); await browser.close();
