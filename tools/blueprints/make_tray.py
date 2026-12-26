# Builds the Pine Soap Tray blueprint page in the same style as the Biltong Drying Box sheet.
# All dimensions come from the "Pine Soap Tray – Shop Sheet" artifact.
import json
css = open('/home/claude/blueprints/build/blueprint.css').read()
steps_svg = json.load(open('/home/claude/blueprints/build/tray-steps.json'))
step_caps = [('1 · Prep the stock', 'trim the ends'), ('2 · Cut channels 1–3', 'edge A on the fence'), ('3 · Flip, cut channels 4–6', 'edge B on the fence'),
             ('4 · Cut the recess shoulders', 'channels up'), ('5 · Clear the recess', 'nibble'), ('6 · Crosscut', 'stop block')]
# (the first shop-sheet diagram is step 1's board; the cut steps follow in order)
fig_steps = ''.join(f'<figure class="keep"><div class="sc">{svg}</div><figcaption><span>{c}</span><span>{d}</span></figcaption></figure>'
                    for svg, (c, d) in zip(steps_svg, step_caps))

html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pine Soap Tray</title>
<link rel="stylesheet" href="fonts.css">
<style>{css}
html,body{{margin:0}}
.steps-grid{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}}
.steps-grid figure svg{{min-width:0;max-height:150px}}
.steps-grid figure .sc{{padding:8px 10px}}
#i-views{{grid-template-columns:repeat(3,minmax(0,1fr))}}
.note{{color:var(--soft);font-size:13.5px;margin:6px 0 0}}
#i-views text.lbl{{font-size:16px}}
.boxed{{border:1px dashed var(--dim);padding:10px 14px;margin-top:10px}}
.boxed .note{{border:0!important;padding:0!important;background:none!important}}
.boxed b{{color:var(--dim);font-family:var(--hand);font-weight:400;font-size:19px}}
</style></head><body>
<div class="wrap">
<header class="tb">
  <div>
    <p class="brand">Bricole &amp; Tradition · workshop blueprints</p>
    <h1>Pine Soap Tray</h1>
    <p>A soap tray cut on the table saw from 9/16 pine. Six channels on top run the full length of the tray, so water
    drains out of both ends, and a shallow recess underneath leaves two feet so it sits steady and dries underneath.
    The channels and recess are cut along two long boards first, then the boards are crosscut into trays:
    14 trays at 4" long, or 16 at 3 3/4".</p>
  </div>
  <div class="spec">
    <span>Tray</span><span>4 (or 3 3/4) × 3 3/16 × 9/16</span>
    <span>Channels</span><span>6 · 1/4 wide × 3/16 deep</span>
    <span>Recess</span><span>1/8 deep · 3/8 feet</span>
    <span>Stock</span><span>2 pine boards, 31 3/4 long</span>
    <span>Yield</span><span>14 at 4" · 16 at 3 3/4"</span>
    <span>Units</span><span>inches</span>
  </div>
</header>

<h2 id="v3d">3D views <small>not to scale</small></h2>
<div class="views" id="i-views">
  <figure><div class="sc" id="i-top"></div><figcaption><span>Top: six channels, open at both ends</span><span>finished</span></figcaption></figure>
  <figure><div class="sc" id="i-under"></div><figcaption><span>Underside: the recess and two feet</span><span>flipped over</span></figcaption></figure>
  <figure><div class="sc" id="i-exp"></div><figcaption><span>Exploded: trays crosscut from the channelled board</span><span>step 6</span></figcaption></figure>
</div>

<h2 id="plans">Plans <small>to scale · inches</small></h2>
<div class="views" id="plan-views">
  <figure><div class="sc" id="v-top"></div><figcaption><span>Top</span><span>plan</span></figcaption></figure>
  <figure><div class="sc" id="v-bot"></div><figcaption><span>Underside</span><span>plan</span></figcaption></figure>
  <div class="note keep"><h3>How it works</h3><ul>
    <li>Water runs along the six channels and out of both ends.</li>
    <li>The recess leaves two 3/8 feet, so the tray stands on its long edges and air reaches underneath.</li>
    <li>Every cut runs along the two long boards. The trays are crosscut last, so small pieces never ride the rip fence.</li></ul></div>
</div>

<h2 id="v2d">End view <small>4× scale · inches</small></h2>
<div class="views">
  <figure class="wide"><div class="sc" id="v-end"></div><figcaption><span>The profile, the same all along the board. Channels are numbered from edge A.</span><span>end view</span></figcaption></figure>
</div>

<h2 id="details">Table saw setup <small>1/8 blade</small></h2>
<div class="cols">
  <div class="tw keep">
    <table>
      <caption>Channel fence settings</caption>
      <tr><th>Channel</th><th>Pass 1</th><th>Pass 2</th><th>Cut</th></tr>
      <tr><td>1 and 6</td><td class="n">7/32</td><td class="n">11/32</td><td>7/32 to 15/32 from the fence edge</td></tr>
      <tr><td>2 and 5</td><td class="n">23/32</td><td class="n">27/32</td><td>23/32 to 31/32</td></tr>
      <tr><td>3 and 4</td><td class="n">1 7/32</td><td class="n">1 11/32</td><td>1 7/32 to 1 15/32</td></tr>
    </table>
    <p class="note">Fence to the near side of the 1/8 blade. Channels 1–3 are cut with edge A on the fence,
    channels 4–6 with edge B, using the same three settings. Test on scrap first; nibble the channels to 1/4.</p>
  </div>
  <div class="tw keep">
    <table>
      <caption>Blade heights</caption>
      <tr><th>Cut</th><th>Blade</th><th>Fence</th></tr>
      <tr><td>Channels (face down)</td><td class="n">3/16</td><td>per table</td></tr>
      <tr><td>Recess shoulders (channels up)</td><td class="n">1/8</td><td class="n">3/8</td></tr>
      <tr><td>Clearing the recess</td><td class="n">1/8</td><td>move just under 1/8 a pass</td></tr>
    </table>
    <div class="boxed"><b>Safety</b><p class="note" style="margin:4px 0 0">The guard is off for these cuts: use a featherboard and push blocks on every pass.
    Cut the long boards only, never 4" pieces. Crosscut with a miter gauge or sled and a stop block, never against the rip fence.</p></div>
  </div>
</div>
<h3 class="pgbrk">Cutting sequence</h3>
<div class="steps-grid">{fig_steps}</div>

<h2 id="cut">Cut list <small>all sizes in inches</small></h2>
<div class="cols">
  <div class="tw keep">
    <table>
      <tr><th>Part</th><th>Qty</th><th>Size</th><th>Notes</th></tr>
      <tr><td>Pine board</td><td class="n">2</td><td class="n">9/16 × 3 3/16 × 31 3/4</td><td>Check thickness and width first. Trim 1/4 off each end to remove checks.</td></tr>
      <tr><td>Tray</td><td class="n">14</td><td class="n">4 × 3 3/16 × 9/16</td><td>7 from each board</td></tr>
      <tr><td>or tray</td><td class="n">16</td><td class="n">3 3/4 × 3 3/16 × 9/16</td><td>8 from each board</td></tr>
    </table>
  </div>
  <div class="tw keep">
    <table>
      <tr><th>Finish</th><th>Notes</th></tr>
      <tr><td>Spar urethane or hard-wax oil</td><td>3 coats on every surface, the channels and recess too. Cure fully before use.</td></tr>
      <tr><td>Sandpaper</td><td>Ease the edges, sand to 220.</td></tr>
    </table>
  </div>
</div>
<figure class="wide keep" style="margin-top:14px"><div class="sc" id="v-cuts"></div><figcaption><span>One board, crosscut both ways (make 2 boards)</span><span>1/8 kerfs</span></figcaption></figure>

<h2 id="build">Build it <small>in this order</small></h2>
<ol class="steps">
  <li><span>1</span><div><b>Prep the stock.</b><p>Check both boards are 9/16 thick and 3 3/16 wide. Trim 1/4 off each end to remove checks. Mark one long edge A, the other B.</p></div></li>
  <li><span>2</span><div><b>Cut channels 1–3.</b><p>Blade 3/16 high, channel face down, edge A on the fence. Two passes each, per the table; run both boards at each setting.</p></div></li>
  <li><span>3</span><div><b>Flip, cut channels 4–6.</b><p>Turn the boards end for end so edge B rides the fence, face still down. Repeat the three settings; the channels end up centered.</p></div></li>
  <li><span>4</span><div><b>Cut the recess shoulders.</b><p>Flip the boards over, channels up. Blade 1/8 high, fence at 3/8. Run edge A, then edge B. These two kerfs set the feet.</p></div></li>
  <li><span>5</span><div><b>Clear the recess.</b><p>Nibble out the waste between the shoulders, moving the fence just under 1/8 each pass. Sand or chisel the floor flat.</p></div></li>
  <li><span>6</span><div><b>Crosscut and finish.</b><p>Miter gauge or sled with a stop block, never the rip fence. Ease the edges, sand to 220, and seal: 3 coats of spar urethane or hard-wax oil on every surface, channels and recess too. Let it cure fully before use.</p></div></li>
</ol>
</div>

<script>
(function(){{
const NS='http://www.w3.org/2000/svg';
function el(t,a,p){{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}}
function frac(n){{const neg=n<0;n=Math.abs(n);let w=Math.floor(n+1e-9),r=Math.round((n-w)*16);if(r===16){{w++;r=0}}let s;if(!r)s=w+'"';else{{let d=16;while(r%2===0){{r/=2;d/=2}}s=(w?w+' ':'')+r+'/'+d+'"';}}return (neg?'-':'')+s;}}
const BG=[17,56,102], WOOD=[235,190,120,.62];
const mix=(c,k)=>'rgb('+[0,1,2].map(i=>Math.min(255,Math.round((c[i]*c[3]+BG[i]*(1-c[3]))*k))).join(',')+')';

/* ---------- the tray: one profile (y across, z up), the same along its length x ---------- */
const W=3.1875, H=.5625, ZC=.375, ZR=.125, FT=.375;
const CH=[0,1,2,3,4,5].map(k=>[7/32+k/2,15/32+k/2]);          // channels, from edge A
const PROF=[[0,0],[FT,0],[FT,ZR],[W-FT,ZR],[W-FT,0],[W,0],[W,H]];
for(let k=5;k>=0;k--){{const [a,b]=CH[k];PROF.push([b,H],[b,ZC],[a,ZC],[a,H]);}}
PROF.push([0,H]);
const FLIP=PROF.map(([y,z])=>[W-y,H-z]);                        // turned over (a 180° roll keeps the winding)

/* ---------- isometric, like the biltong sheet: viewer at +x, -y, +z ---------- */
const c=1/Math.SQRT2,s=1/Math.sqrt(6),pr=(x,y,z)=>[(x+y)*c,(-x+y+2*z)*s];
function faces(prof,x0,x1){{
  const f=[];
  for(let i=0;i<prof.length;i++){{const [y1,z1]=prof[i],[y2,z2]=prof[(i+1)%prof.length],ny=z2-z1,nz=-(y2-y1);
    if(-ny+nz<=1e-9)continue;                                    // faces turned away
    f.push({{p:[[x0,y1,z1],[x1,y1,z1],[x1,y2,z2],[x0,y2,z2]],k:((z1+z2)-(y1+y2))/2,sh:nz>1e-9?1.18:1}});}}
  f.sort((a,b)=>a.k-b.k);
  f.push({{p:prof.map(([y,z])=>[x1,y,z]),sh:.8}});            // the end grain you see
  return f;
}}
function iso(host,pieces,o){{
  const all=[];pieces.sort((a,b)=>a.x0-b.x0).forEach(pc=>faces(pc.prof,pc.x0,pc.x1).forEach(f=>all.push(f)));
  const pts=all.flatMap(f=>f.p.map(q=>pr(...q)));
  let U0=Math.min(...pts.map(q=>q[0])),U1=Math.max(...pts.map(q=>q[0])),V0=Math.min(...pts.map(q=>q[1])),V1=Math.max(...pts.map(q=>q[1]));
  const SC=o.sc,padL=o.pad[0],padR=o.pad[1],padT=o.pad[2],padB=o.pad[3];
  const svg=el('svg',{{viewBox:`0 0 ${{(U1-U0)*SC+padL+padR}} ${{(V1-V0)*SC+padT+padB}}`,role:'img','aria-label':o.aria}});
  const X=u=>(u-U0)*SC+padL,Y=v=>(V1-v)*SC+padT,P=(x,y,z)=>{{const q=pr(x,y,z);return [X(q[0]),Y(q[1])];}};
  const g=el('g',{{stroke:'#e9f2ff','stroke-width':.9,'stroke-linejoin':'round'}},svg);
  all.forEach(f=>el('polygon',{{points:f.p.map(q=>P(...q).map(v=>v.toFixed(1)).join(',')).join(' '),fill:mix(WOOD,f.sh)}},g));
  const ov=el('g',{{}},svg);
  (o.notes||[]).forEach(n=>{{const [px,py]=P(...n.p),tx=px+n.d[0],ty=py+n.d[1];
    el('circle',{{cx:px,cy:py,r:2.4,fill:'#e9f2ff'}},ov);
    el('polyline',{{points:`${{px}},${{py}} ${{tx-(n.d[0]<0?-4:4)}},${{ty}} ${{tx}},${{ty}}`,fill:'none',stroke:'#e9f2ff','stroke-width':.7,'stroke-opacity':.8}},ov);
    n.t.split('\\n').forEach((t,i)=>{{const e=el('text',{{x:tx+(n.d[0]<0?-4:4),y:ty+4+i*15,class:'lbl','text-anchor':n.d[0]<0?'end':'start'}},ov);e.textContent=t;}});}});
  (o.arrows||[]).forEach(a=>{{const [x1,y1]=P(...a[0]),[x2,y2]=P(...a[1]);el('line',{{x1,y1,x2,y2,stroke:'#7fe3ff','stroke-width':1.6,'stroke-dasharray':'6 4','marker-end':'url(#arw)'}},ov);}});
  host.replaceChildren(svg);
}}

/* ---------- 2D helpers, same look as the biltong sheet ---------- */
function tick(o,x,y){{el('line',{{x1:x-4,y1:y+4,x2:x+4,y2:y-4,stroke:'#ffd36e','stroke-width':1.4}},o);}}
function dim(o,X,Y,d){{
  const st={{stroke:'#ffd36e','stroke-width':.8}},ex=Object.assign({{}},st,{{'stroke-opacity':.5}});
  if(d.h){{const [a,b]=d.h,yv=Y(d.at),y0=Y(d.v),k=d.at<d.v?6:-6;
    el('line',Object.assign({{x1:X(a),y1:y0,x2:X(a),y2:yv+k}},ex),o);el('line',Object.assign({{x1:X(b),y1:y0,x2:X(b),y2:yv+k}},ex),o);
    el('line',Object.assign({{x1:X(a),y1:yv,x2:X(b),y2:yv}},st),o);tick(o,X(a),yv);tick(o,X(b),yv);
    const t=el('text',{{x:(X(a)+X(b))/2+(d.dx||0),y:yv-5,class:'dimt','text-anchor':'middle'}},o);t.textContent=d.label||frac(b-a);
  }}else{{const [a,b]=d.v,xv=X(d.at),x0=X(d.u),k=d.at<d.u?-6:6;
    el('line',Object.assign({{x1:x0,y1:Y(a),x2:xv+k,y2:Y(a)}},ex),o);el('line',Object.assign({{x1:x0,y1:Y(b),x2:xv+k,y2:Y(b)}},ex),o);
    el('line',Object.assign({{x1:xv,y1:Y(a),x2:xv,y2:Y(b)}},st),o);tick(o,xv,Y(a));tick(o,xv,Y(b));
    const side=d.right?1:-1,cy=(Y(a)+Y(b))/2,tx=xv+side*(d.right?14:5);
    const t=el('text',{{x:d.right?xv+7:xv-7,y:cy+4,class:'dimt','text-anchor':d.right?'start':'end'}},o);t.textContent=d.label||frac(b-a);}}
}}
function callout(o,X,Y,n){{
  const [pu,pv]=n.p,[tu,tv]=n.t,left=tu<pu;
  el('circle',{{cx:X(pu),cy:Y(pv),r:2.4,fill:'#e9f2ff'}},o);
  el('polyline',{{points:`${{X(pu)}},${{Y(pv)}} ${{X(tu)+(left?4:-4)}},${{Y(tv)}} ${{X(tu)}},${{Y(tv)}}`,fill:'none',stroke:'#e9f2ff','stroke-width':.7,'stroke-opacity':.8}},o);
  n.text.split('\\n').forEach((t,i)=>{{const e=el('text',{{x:X(tu)+(left?-4:4),y:Y(tv)+4+i*(n.lh||15),class:'lbl','text-anchor':left?'end':'start'}},o);e.textContent=t;}});
}}
function view(host,b,s,aria){{const [u0,u1,v0,v1]=b;const svg=el('svg',{{viewBox:`0 0 ${{(u1-u0)*s}} ${{(v1-v0)*s}}`,role:'img','aria-label':aria}});
  host.replaceChildren(svg);
  return {{svg,X:u=>(u-u0)*s,Y:v=>(v1-v)*s,g:el('g',{{}},svg)}};}}

/* ---------- draw ---------- */
const L=4;
iso(document.getElementById('i-top'),[{{prof:PROF,x0:0,x1:L}}],{{sc:62,pad:[20,170,64,30],aria:'3D view of the tray from above',
  notes:[{{p:[L,CH[0][0]/2+CH[0][1]/2,ZC],d:[70,24],t:'Channel, 1/4 wide\\n3/16 deep'}},{{p:[L,W-.1,H],d:[40,-28],t:'Edge B'}},{{p:[L*.5,0,H*.5],d:[-30,52],t:'Edge A'}}],
  arrows:[[[L*.6,CH[4][0]+.125,ZC+.02],[L+.8,CH[4][0]+.125,ZC+.02]]]}});
iso(document.getElementById('i-under'),[{{prof:FLIP,x0:0,x1:L}}],{{sc:62,pad:[20,170,40,30],aria:'3D view of the underside',
  notes:[{{p:[L*.45,W/2,H-ZR],d:[96,-92],t:'Recess, 1/8 deep'}},{{p:[L,W-FT/2,H],d:[52,-36],t:'Foot, 3/8'}},{{p:[L*.5,0,H*.5],d:[-30,52],t:'Foot, 3/8'}}]}});
iso(document.getElementById('i-exp'),[{{prof:PROF,x0:0,x1:7}},{{prof:PROF,x0:8.4,x1:12.4}},{{prof:PROF,x0:13.9,x1:17.9}}],{{sc:24,pad:[20,60,70,30],aria:'Exploded view of trays crosscut from the board',
  notes:[{{p:[2.5,W*.6,H],d:[46,-40],t:'The channelled board (31 3/4 long)'}},{{p:[17.9,W*.6,H*.6],d:[-30,40],t:'Trays, 4" each'}}]}});

// end view, 4x
{{const s=112,v=view(document.getElementById('v-end'),[-1.6,W+2.3,-.75,H+1.25],s,'End view with dimensions');const {{X,Y,g}}=v;
  el('polygon',{{points:PROF.map(([y,z])=>X(y).toFixed(1)+','+Y(z).toFixed(1)).join(' '),fill:mix(WOOD,1),stroke:'#e9f2ff','stroke-width':1.3,'stroke-linejoin':'round'}},g);
  const o=el('g',{{}},v.svg);
  dim(o,X,Y,{{h:[0,W],v:H,at:H+.95}});
  dim(o,X,Y,{{h:[0,CH[0][0]],v:H,at:H+.48,label:'7/32',dx:-14}});
  dim(o,X,Y,{{h:CH[0],v:H,at:H+.48,label:'1/4'}});
  dim(o,X,Y,{{h:[CH[0][0],CH[1][0]],v:H,at:H+.72,label:'1/2 apart'}});
  dim(o,X,Y,{{v:[0,H],u:0,at:-.3}});
  dim(o,X,Y,{{v:[ZC,H],u:W,at:W+.3,right:1,label:'3/16 deep'}});
  dim(o,X,Y,{{v:[0,ZR],u:W,at:W+.3,right:1,label:'1/8 recess'}});
  dim(o,X,Y,{{h:[0,FT],v:0,at:-.42,label:'3/8 foot'}});
  dim(o,X,Y,{{h:[FT,W-FT],v:0,at:-.42,label:'2 7/16 recess'}});
  dim(o,X,Y,{{h:[W-FT,W],v:0,at:-.42,label:'3/8'}});
  CH.forEach(([a,b],i)=>{{const t=el('text',{{x:X((a+b)/2),y:Y(ZC)-6,class:'tiny','text-anchor':'middle'}},o);t.textContent=i+1;}});
  [['Edge A',-.95,'end'],['Edge B',W+1.45,'start']].forEach(([t,u,an])=>{{const e=el('text',{{x:X(u),y:Y(H/2)+4,class:'lbl','text-anchor':an}},o);e.textContent=t;}});
}}
// plans
function plan(id,under){{const s=56,v=view(document.getElementById(id),[-1.3,L+2.7,-1.15,W+1.25],s,under?'Underside plan':'Top plan');const {{X,Y,g}}=v;
  el('rect',{{x:X(0),y:Y(W),width:L*s,height:W*s,fill:mix(WOOD,under?1:1.18),stroke:'#e9f2ff','stroke-width':1.1}},g);
  if(under){{el('rect',{{x:X(0),y:Y(W-FT),width:L*s,height:(W-2*FT)*s,fill:mix(WOOD,.8),stroke:'#e9f2ff','stroke-width':.9}},g);}}
  else CH.forEach(([a,b])=>el('rect',{{x:X(0),y:Y(b),width:L*s,height:(b-a)*s,fill:mix(WOOD,.8),stroke:'#e9f2ff','stroke-width':.9}},g));
  const o=el('g',{{}},v.svg);
  dim(o,X,Y,{{h:[0,L],v:0,at:-.5,label:'4 (or 3 3/4)'}});
  dim(o,X,Y,{{v:[0,W],u:L,at:L+.35,right:1}});
  if(under){{dim(o,X,Y,{{v:[W-FT,W],u:0,at:-.35,label:'3/8'}});callout(o,X,Y,{{p:[L*.5,W/2],t:[L+.35,W+.75],text:'Recess',lh:30}});}}
  else callout(o,X,Y,{{p:[L*.5,CH[2][0]+.12],t:[L+.35,W+.75],text:'6 channels,\\nopen ends',lh:30}});
}}
plan('v-top',0);plan('v-bot',1);

// cut diagram: one 31 3/4 board, two ways
{{const s=30,BL=31.75,v=view(document.getElementById('v-cuts'),[-5.6,BL+1,-4.2,1.6],s,'Cut diagram');const {{X,Y,g}}=v;
  [[4,7,0,'At 4": 7 trays'],[3.75,8,-2.4,'At 3 3/4": 8 trays']].forEach(([len,n,yo,lab])=>{{
    el('rect',{{x:X(0),y:Y(yo+1.2),width:BL*s,height:1.2*s,fill:'none',stroke:'#9ec2ec','stroke-dasharray':'4 3'}},g);
    let x=.25;for(let i=0;i<n;i++){{el('rect',{{x:X(x),y:Y(yo+1.2),width:len*s,height:1.2*s,fill:mix(WOOD,1),stroke:'#e9f2ff'}},g);
      const t=el('text',{{x:X(x+len/2),y:Y(yo+.6)+4,class:'tiny inwood','text-anchor':'middle'}},g);t.textContent=frac(len);x+=len+.125;}}
    const sp=BL-.25-x;const t2=el('text',{{x:X(x+sp/2),y:Y(yo+.6)+4,class:'tiny','text-anchor':'middle'}},g);t2.textContent=sp>1?'spare':'';
    const lb=el('text',{{x:X(-.4),y:Y(yo+.6)+4,class:'lbl','text-anchor':'end'}},g);lb.textContent=lab;}});
  const o=el('g',{{}},v.svg);dim(o,X,Y,{{h:[0,BL],v:-2.4,at:-3.5,label:'31 3/4 board, 1/4 trimmed off each end'}});
}}
}})();
</script>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<marker id="arw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#7fe3ff"/></marker>
</defs></svg>
<link rel="stylesheet" href="print.css">
<style>
#v3d + #i-views{{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
#i-views figure svg{{max-height:205px!important}}
#plans{{margin-top:14px!important}}
#plan-views{{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:10px!important}}
#plan-views figure svg{{max-height:150px}}
#plan-views svg text{{font-size:20px!important}}
svg text.inwood{{stroke:none!important;fill:#132c52!important;font-weight:600}}
#plan-views svg text.lbl{{font-size:27px!important}}
#details,#cut{{break-before:auto!important;page-break-before:auto!important;margin-top:28px!important}}
.steps-grid figure svg{{max-height:118px!important}}
#cut{{margin-top:18px!important}}
#v-cuts svg{{max-height:150px}}
</style>
</body></html>'''
open('/home/claude/blueprints/build/tray-print.html', 'w').write(html)
print('ok', len(html))
