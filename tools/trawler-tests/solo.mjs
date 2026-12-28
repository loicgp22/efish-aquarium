import {launch,dev,tick,vis,txt,check,summary,sleep,waterPoint} from './tlib.mjs';
const {browser,ctx}=await launch();
const p=await dev(ctx,'code=SOLO1',{w:900,h:700,name:'solo'});
await p.waitForFunction(()=>!document.getElementById('loading')||document.getElementById('loading').hidden,null,{timeout:60000,polling:200}).catch(()=>{}); await tick(p,10);
check('start screen shows with no settings touched', await vis(p,'start'));
await p.click('#sMode [data-v="solo"]'); await p.click('#bStart'); await tick(p,20);
let st=await p.evaluate(()=>({run:__tr.S.running,hud:!document.getElementById('hud').hidden,gear:__tr.S.gear,len:__tr.S.len,cfg:__tr.CFG}));
check('season starts from the start screen (default settings)', st.run&&st.hud, JSON.stringify({len:st.len,gear:st.cfg.gear,quota:st.cfg.quota,closed:st.cfg.closed,enf:st.cfg.enf}));
const go=(x,z)=>p.evaluate(([x,z])=>{__tr.B.target={x,z}},[x,z]);
const d=(x,z)=>p.evaluate(([x,z])=>Math.hypot(__tr.B.pos.x-x,__tr.B.pos.z-z),[x,z]);
const sail=async(x,z,stop=3,max=400)=>{await go(x,z);for(let i=0;i<max;i++){await tick(p,5);if(await d(x,z)<stop)return true}return false};
const S=()=>p.evaluate(()=>({hold:+__tr.S.holdKg.toFixed(1),act:__tr.S.active,gear:__tr.S.gear,day:__tr.S.day,tot:JSON.stringify(__tr.S.totals),fed:__tr.S.fed||0}));
// --- trawl
const c=await p.evaluate(()=>{const m=__tr.FISH.filter(f=>!f.caught&&f.kind==='mackerel').map(f=>f.holder.position);let b=null,bn=-1;for(const a of m){let n=0;for(const q of m)if(Math.hypot(a.x-q.x,a.z-q.z)<8)n++;if(n>bn&&!__tr.REEFS.some(r=>Math.hypot(a.x-r.x,a.z-r.z)<r.r+4)){bn=n;b={x:a.x,z:a.z}}}return b});
await sail(c.x-15,c.z,4);
await p.click('#bMain'); await tick(p,5);
check('trawl: lower', (await S()).act);
await sail(c.x+12,c.z,3);
await p.click('#bMain'); await tick(p,30);
let s=await S(); check('trawl: haul up and fish in the hold', !s.act&&s.hold>0, 'hold '+s.hold+' kg');
// --- dock, unload, switch gear
check('sail back to the dock', await sail(-62,0,4,800));
await tick(p,10);
check('dock buttons appear', await vis(p,'dock'));
await p.click('#bUnload'); await tick(p,5); s=await S();
check('unload at the dock', s.hold===0&&s.fed>0, 'fed '+s.fed);
await p.click('[data-gear="gillnet"]'); await tick(p,5); s=await S();
check('switch to gillnet at the dock', s.gear==='gillnet');
await sail(-30,10,3); await p.click('#bMain'); await tick(p,5);
const nets=await p.evaluate(()=>__tr.PLAYERS[0].GILLNETS.length);
check('gillnet: set a net', nets>0, nets+' net');
await sail(-10,25,3); await tick(p,200);
const np=await p.evaluate(()=>{const g=__tr.PLAYERS[0].GILLNETS[0].g.position;return [g.x,g.z]}); await sail(np[0],np[1],3);
const hv=await vis(p,'bHaul'); const gn0=await p.evaluate(()=>__tr.PLAYERS[0].GILLNETS.map(n=>[n.hauled,Math.round(Math.hypot(n.g.position.x-__tr.B.pos.x,n.g.position.z-__tr.B.pos.z))])); await p.click('#bHaul').catch(e=>console.log('haulclick',e.message.slice(0,80))); await tick(p,10); console.log('nets before haul',JSON.stringify(gn0),'after',JSON.stringify(await p.evaluate(()=>__tr.PLAYERS[0].GILLNETS.map(n=>n.hauled))));
s=await S(); check('gillnet: haul button and haul', hv && await p.evaluate(()=>__tr.PLAYERS[0].GILLNETS.filter(n=>!n.hauled).length)===0, 'hold '+s.hold);
await sail(-62,0,4,800); await p.click('#bUnload').catch(()=>{}); await p.click('[data-gear="troll"]'); await tick(p,5);
s=await S(); check('switch to trolling', s.gear==='troll');
await sail(-20,-20,3); await p.click('#bMain'); await tick(p,5); s=await S();
check('trolling: lines out', s.act);
await sail(30,-25,3); await sail(30,25,3); await p.click('#bMain'); await tick(p,5);
s=await S(); check('trolling: lines in', !s.act, 'hold '+s.hold);
check('switch gear refused away from the dock', await p.evaluate(()=>{const g=__tr.S.gear;document.querySelector('[data-gear="trawl"]').click();return __tr.S.gear===g}));
// --- other controls
await p.click('#bPause'); await tick(p,3); const pz=await p.evaluate(()=>__tr.S.paused); const t0=await p.evaluate(()=>__tr.S.t); await tick(p,10); const t1=await p.evaluate(()=>__tr.S.t);
check('pause stops time', pz&&t0===t1); await p.click('#bResume'); await tick(p,3);
check('resume', await p.evaluate(()=>!__tr.S.paused));
await p.click('#bSpeed'); await p.click('#bSpeed'); check('speed ×4', await p.evaluate(()=>__tr.S.speedUp===4));
await p.click('#bEvents'); const evm=await vis(p,'evMenu'); await p.click('#bHeat'); await tick(p,3);
check('events menu: heat wave', evm && await p.evaluate(()=>__tr.temp()>20), 'temp '+await p.evaluate(()=>__tr.temp().toFixed(1)));
// keyboard steering
const h0=await p.evaluate(()=>__tr.B.heading); await p.keyboard.down('a'); await tick(p,20); await p.keyboard.up('a'); const h1=await p.evaluate(()=>__tr.B.heading);
check('keyboard steering (A)', Math.abs(h1-h0)>0.1);
// click-to-steer on the water
const wp=await waterPoint(p); await p.evaluate(()=>{__tr.B.target=null}); await p.mouse.click(wp[0],wp[1]); await tick(p,2); check('click the water to steer', await p.evaluate(()=>!!__tr.B.target), 'at '+wp);
// --- run to the end
await p.setViewportSize({width:320,height:240});
for(let i=0;i<4000;i++){await tick(p,10,50); if(i%20===0){const r=await p.evaluate(()=>__tr.S.running); if(!r)break}}
await p.setViewportSize({width:900,height:700}); await tick(p,3);
check('season ends on its own with a report', await vis(p,'end'));
const rep=await txt(p,'#end');
check('report has graph, tables, prediction, village', /What changed in the sea/.test(rep)&&/Your prediction/.test(rep)&&/fishing village/.test(rep));
await p.screenshot({path:'solo_end.jpg',type:'jpeg',quality:70});
check('no script errors', !p.errs.length, p.errs.slice(0,3).join(' | '));
summary(); await browser.close();
