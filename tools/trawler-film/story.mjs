import {open} from './lib.mjs';
import fs from 'fs';
const FILM=process.argv[2]==='film';
const {browser,page}=await open(1080,1350,'code=COPO');
const tick=async(n)=>{await page.evaluate(n=>{for(let i=0;i<n;i++)window.__tick(33.333)},n)};
fs.rmSync('st',{recursive:true,force:true});fs.mkdirSync('st');fs.rmSync('fr',{recursive:true,force:true});fs.mkdirSync('fr');
const snap=async(name)=>{await page.screenshot({path:`st/${name}.jpg`,type:'jpeg',quality:93})};
// ---- start screen: Rules experiment + prediction
for(let i=0;i<40;i++){await tick(1);await page.waitForTimeout(30);if(await page.evaluate(()=>!document.getElementById('start').hidden))break}
await page.evaluate(()=>{document.getElementById('teacher').open=true});
await page.click('#sMode [data-v="solo"]'); await page.click('.presets [data-p="rules"]');
await page.click('#sPredBox [data-pv="yes"]');
await page.evaluate(()=>{document.getElementById('teacher').open=false;document.getElementById('sPredBox').scrollIntoView({block:'center'})});
await tick(2); await snap('A_predict');
await page.evaluate(()=>{document.getElementById('teacher').open=true;document.querySelector('.presets').scrollIntoView({block:'start'})}); await tick(2); await snap('A2_settings');
await page.click('#bStart'); await tick(40);
console.log(await page.evaluate(()=>JSON.stringify({cfg:__tr.CFG,day:__tr.S.day,run:__tr.S.running})));
await page.evaluate(()=>{const T=window.__tr;window.__go=(x,z)=>{T.B.target={x,z}};window.__d=(x,z)=>Math.hypot(T.B.pos.x-x,T.B.pos.z-z);
 window.__zone=(x,z,m)=>T.REEFS.some(r=>Math.hypot(x-r.x,z-r.z)<r.r+1.5+m);
 window.__pick=(keep)=>{const b=T.B;const m=T.FISH.filter(f=>!f.caught&&f.kind==='mackerel').map(f=>f.holder.position);let best=null,bs=-1;
  for(const a of m){if(Math.abs(a.x)>62||a.z<-40||a.z>36)continue;let n=0,cx=0,cz=0;for(const c of m)if(Math.hypot(a.x-c.x,a.z-c.z)<7){n++;cx+=c.x;cz+=c.z}cx/=n;cz/=n;
   if(__zone(cx,cz,4.5))continue; if(keep==='clip'&&!(T.REEFS.some(r=>Math.hypot(cx-r.x,cz-r.z)<r.r+1.5+20)))continue; if(keep===true&&window.__c&&Math.hypot(cx-window.__c.x,cz-window.__c.z)>10)continue;
   const near=T.REEFS.some(r=>Math.hypot(cx-r.x,cz-r.z)<r.r+16)?1.5:0; const sc=n+(keep===true?0:near)-(keep===true?0:Math.hypot(cx-b.pos.x,cz-b.pos.z)*0.03);
   if(sc>bs){bs=sc;best={x:cx,z:cz,n}}}
  if(best)window.__c=best;return best||window.__c};
 window.__netIn=()=>{const h=T.B.heading;return __zone(T.B.pos.x-Math.sin(h)*8,T.B.pos.z-Math.cos(h)*8,0.5)||__zone(T.B.pos.x,T.B.pos.z,0.5)}});
// ---- clip: tow beside a closed reef
let c=await page.evaluate(()=>__pick('clip')); console.log('cluster',c);
for(let s=0;s<300;s++){c=await page.evaluate(()=>__pick(true));await page.evaluate(c=>__go(c.x,c.z),c);await tick(5);if(await page.evaluate(c=>__d(c.x,c.z)<30,c))break}
let f=0; const every=FILM?1:15;
const roll=async(n)=>{for(let i=0;i<n;i++){await tick(1);if(f%every===0)await page.screenshot({path:`fr/${String(Math.floor(f/every)).padStart(4,'0')}.jpg`,type:'jpeg',quality:FILM?93:75});f++}};
await roll(50); await page.click('#bMain'); await roll(1);
let past=null,nin=0;
for(let s=0;s<420;s++){ if(!past&&s%10===0){c=await page.evaluate(()=>__pick(true));past=await page.evaluate(c=>{const b=__tr.B;const dx=c.x-b.pos.x,dz=c.z-b.pos.z,l=Math.hypot(dx,dz);if(l<5){const h=b.heading;const t={x:b.pos.x+Math.sin(h)*17,z:b.pos.z+Math.cos(h)*17};__go(t.x,t.z);return t}__go(c.x,c.z);return null},c)}
  await roll(1); if(await page.evaluate(()=>__netIn()))nin++; if(past&&await page.evaluate(p=>__d(p.x,p.z)<2.5,past)){break}}
console.log('tow end f',f,'netIn frames',nin,await page.evaluate(()=>JSON.stringify({hold:__tr.S.holdKg|0,off:__tr.S.offences,netIn:__netIn()})));
await roll(20); await page.click('#bMain'); await roll(70);
console.log('clip frames',f);
// ---- play the rest of the season fast (small window), photo each cause-and-effect pop-up
await page.click('#bSpeed'); await page.click('#bSpeed');
const small=async()=>{await page.setViewportSize({width:320,height:400})}, big=async()=>{await page.setViewportSize({width:1080,height:1350})};
await small(); let lastBan='', shots=0, lastDay=0;
for(let it=0;it<4000;it++){
  const st=await page.evaluate(()=>{const T=window.__tr,S=T.S,b=T.B;const ban=document.getElementById('banner');const DOCK={x:-62,z:0};
   const out={run:S.running,day:S.day,hold:S.holdKg|0,act:S.active,q:S.quotaHit,ban:ban&&ban.classList.contains('on')?ban.innerText:''};
   if(!S.running)return out;
   const full=S.holdKg>260||S.quotaHit;
   if(full){ if(S.active)out.click='bMain'; else if(Math.hypot(b.pos.x-DOCK.x,b.pos.z-DOCK.z)<7){ if(S.holdKg>0)out.click='bUnload'; b.target=null } else __go(DOCK.x+4,DOCK.z) }
   else { const c=__pick(false); if(c){__go(c.x,c.z); const d=__d(c.x,c.z); if(!S.active&&d<26&&!__netIn())out.click='bMain'; else if(S.active&&__netIn())out.click='bMain'; } }
   return out});
  if(!st.run){console.log('season over at it',it);break}
  if(st.click){try{await page.click('#'+st.click,{timeout:800})}catch(e){}}
  if(st.day!==lastDay){lastDay=st.day;console.log('day',st.day,'hold',st.hold,'quotaHit',st.q)}
  if(st.ban&&st.ban!==lastBan&&!/Welcome/.test(st.ban)){lastBan=st.ban;console.log('EVENT d'+st.day,st.ban.replace(/\n/g,' | ').slice(0,110));await big();await page.waitForTimeout(150);await tick(10);await snap('E'+(shots++)+'_d'+st.day);await small()}
  await tick(6);
}
await big(); await tick(3); await page.waitForTimeout(300); await tick(2);
await snap('R_report');
const h=await page.evaluate(()=>{const els=[...document.querySelectorAll('.screen')].filter(e=>!e.hidden);return els.map(e=>e.id+':'+e.scrollHeight+':'+e.innerText.slice(0,1500)).join('\n')});
console.log(h.slice(0,2500));
await page.screenshot({path:'st/R_full.jpg',type:'jpeg',quality:90,fullPage:true});
await browser.close();
