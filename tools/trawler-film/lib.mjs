import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
export async function open(w=1080,h=1350,q='code=COPO&temp=19&warm=0&gear=trawl%2Cgillnet%2Ctroll&len=12&enf=2&ind=1&go=1'){
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});
  page.on('pageerror',e=>console.log('ERR',e.message));
  await page.addInitScript(()=>{
    let sd=20261220; Math.random=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}; let now=0; const q=[]; performance.now=()=>now; 
    window.requestAnimationFrame=cb=>{q.push(cb);return q.length};
    window.__tick=(ms)=>{now+=ms; const c=q.splice(0); for(const f of c) f(now);};
  });
  await page.goto('http://localhost:8765/trawler.html?'+q);
  await page.waitForFunction(()=>window.__tr,{timeout:60000});
  if(!q.includes('go=1')) return {browser,page};
  for(let i=0;i<30;i++){await page.evaluate(()=>window.__tick(33.3));await page.waitForTimeout(30);}
  return {browser,page};
}
