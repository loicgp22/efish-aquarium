// Paths: set PLAYWRIGHT_MJS (default 'playwright'), CHROME (default: Playwright's own Chromium) and TRAWLER_ROOT
// (default http://localhost:8765/, i.e. `python3 -m http.server 8765` run in the repo root).
const { chromium } = await import(process.env.PLAYWRIGHT_MJS || 'playwright');
export const ROOT = process.env.TRAWLER_ROOT || 'http://localhost:8765/';
export const BASE=ROOT+'trawler.html?';
export async function launch(){
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx=await browser.newContext({deviceScaleFactor:1});
  return {browser,ctx};
}
let seedN=1;
export async function dev(ctx,q,{w=480,h=360,name='dev',touch=false}={}){
  const page=await ctx.newPage({});
  await page.setViewportSize({width:w,height:h});
  page.errs=[]; page.tag=name;
  page.on('pageerror',e=>{page.errs.push(e.message);console.log('PAGEERR',name,e.message)});
  page.on('console',m=>{if(m.type()==='error'&&!/favicon|ERR_|404/.test(m.text())){page.errs.push(m.text());console.log('CONSOLEERR',name,m.text().slice(0,200))}});
  page.on('dialog',d=>{page.lastDialog=d.message();d.accept()});
  const seed=20261220+(seedN++)*7919;
  await page.addInitScript((seed)=>{
    let sd=seed; Math.random=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
    let now=0; const q=[]; performance.now=()=>now;
    window.requestAnimationFrame=cb=>{q.push(cb);return q.length};
    window.__tick=(ms)=>{now+=ms; const c=q.splice(0); for(const f of c) f(now);};
  },seed);
  await page.goto(BASE+q);
  await page.waitForFunction(()=>window.__tr,null,{timeout:90000,polling:200});
  return page;
}
export const tick=(p,n=1,ms=40)=>p.evaluate(([n,ms])=>{for(let i=0;i<n;i++)window.__tick(ms)},[n,ms]);
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export const vis=(p,id)=>p.evaluate(id=>{const e=document.getElementById(id);if(!e)return false;for(let x=e;x&&x.nodeType===1;x=x.parentElement){if(x.hidden)return false;const cs=getComputedStyle(x);if(cs.display==='none'||cs.visibility==='hidden')return false}const r=e.getBoundingClientRect();return r.width>0&&r.height>0},id);
export const waterPoint=(p)=>p.evaluate(()=>{const W=innerWidth,H=innerHeight;for(let y=0.3;y<0.9;y+=0.05)for(let x=0.3;x<0.9;x+=0.05){const e=document.elementFromPoint(W*x,H*y);if(e&&e.tagName==='CANVAS'&&e.id!=='miniMap')return [Math.round(W*x),Math.round(H*y)]}return null});
export const txt=(p,sel)=>p.evaluate(sel=>{const e=document.querySelector(sel);return e?e.innerText:null},sel);
const results=[]; export function check(name,ok,detail=''){results.push([name,ok,detail]);console.log((ok?'PASS ':'FAIL ')+name+(detail?'  · '+detail:''))}
export function summary(){const f=results.filter(r=>!r[1]);console.log(`\n${results.length-f.length}/${results.length} passed`);return results}
