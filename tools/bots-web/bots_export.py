# The five ready-made Demo Bots (lab build v336) for the web viewer: one file per bot, three.js axes, cm.
import json, sys, numpy as np
SRC='/home/claude/u0web/bots'; OUT=sys.argv[1]
j=json.load(open(SRC+'/bots.json')); D=open(SRC+'/bots.bin','rb').read()
NAMES=j['bones']; BI={n:i for i,n in enumerate(NAMES)}
HEADB={BI[n] for n in('head','neck_01','neck_02')}
LEGB={i for n,i in BI.items() if n=='pelvis' or n.split('_')[0] in('thigh','calf','foot','ball')}
PAINT=dict(orange=(.80,.185,.012),blue=(.022,.17,.50),teal=(.02,.33,.30),yellow=(.88,.50,.015),white=(.70,.69,.64),red=(.56,.028,.018),green=(.13,.42,.05),purple=(.20,.06,.38))
BASE=dict(iron=(.045,.050,.060),steel=(.40,.41,.43),rubber=(.018,.018,.020),mark=(1,1,1))
LABEL=dict(rookie='Rookie',brick='Brickhouse',hopper='Hopper',sparky='Sparky',slim='Slim')
S3=lambda v:np.stack([v[...,0],v[...,2],v[...,1]],-1)       # Unreal (x, y forward, z up) -> three (x, y up, z forward)
MESH={m['name']:m for m in j['meshes']}
def read(name):
    m=MESH[name]; out=[]
    for r in m['mats']:
        f=np.frombuffer(D,'<f4',r['nv']*17,r['at']).reshape(-1,17).astype(np.float64); o=r['at']+r['nv']*68
        t=np.frombuffer(D,'<i4',r['nt']*3,o).reshape(-1,3).copy(); I=W=None
        if m['skel']: I=np.frombuffer(D,'<i4',r['nv']*4,o+r['nt']*12).reshape(-1,4); W=np.frombuffer(D,'<f4',r['nv']*4,o+r['nt']*12+r['nv']*16).reshape(-1,4)
        out.append(dict(mat=r['mat'],f=f,t=t,I=I,W=W))
    return out
def eyecol(U):
    x=U[:,0]; v=U[:,1]; fr=x-np.floor(x); r=np.hypot(fr-.5,v-.5)*2; w=lambda a:(x>=a-.02)&(x<=a+1.02)
    ec=np.tile([.9,.04,.02],(len(x),1)); ee=np.full(len(x),.35)
    le=(x>-.02)&(x<2.02); rr=np.clip(r[le],0,1); ec[le]=np.column_stack([np.ones(le.sum()),.80-.42*rr,.42-.36*rr]); ee[le]=np.clip(.62-.40*r[le],.16,1)
    ec[w(5)]=(.85,.83,.75); ee[w(5)]=.02
    vl=(x>2.02)&(x<4.98); px=(fr-.5)*2; py=(v-.5)*2; ec[vl]=(.72,.95,.10); ee[vl]=.42; q=vl&(x>=3)&(np.hypot(px,py)<.55); ec[q]=(.01,.012,.01); ee[q]=0
    ec[w(7)]=(1.,.26,.03); ee[w(7)]=.5; ec[w(9)]=(.25,.95,.35); ee[w(9)]=.2; ec[w(11)]=(.85,.02,.01); ee[w(11)]=.12
    return np.clip(ec*(.55+.9*ee[:,None]),0,1)
def colours(g,paint):
    f=g['f']; mat=g['mat']
    if mat=='eye': return eyecol(f[:,6:8])
    base=np.array(paint if mat=='paint' else BASE.get(mat,(.5,.5,.5)))
    own=f[:,10:13]; a=f[:,13:14]; c=base[None]*(1-a)+own*a
    ao=np.clip(f[:,9:10],0,1); return np.clip(c*(.38+.62*ao),0,1)
def quatm(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def Rx(a): a=np.radians(a); c,s=np.cos(a),np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(a): a=np.radians(a); c,s=np.cos(a),np.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
class Pack:
    def __init__(s): s.b=bytearray()
    def al(s):
        while len(s.b)%4: s.b.append(0)
    def put(s,a): s.al(); o=len(s.b); s.b+=a.tobytes(); return o
    def group(s,mat,P,N,C,T,UV=None,Wt=None):
        g=dict(mat=mat,nv=int(len(P)),nt=int(len(T)))
        g['pos']=s.put(P.astype('<f4')); g['nrm']=s.put(np.clip(np.round(N*127),-127,127).astype('i1'))
        g['col']=s.put(np.clip(np.round(C*255),0,255).astype('u1'))
        if UV is not None: g['uv']=s.put(UV.astype('<f4'))
        if Wt is not None: g['w']=s.put(np.clip(np.round(Wt*255),0,255).astype('u1'))
        if len(P)>65535: g['i32']=1; g['idx']=s.put(T.astype('<u4'))
        else: g['idx']=s.put(T.astype('<u2'))
        return g
nrmz=lambda n:n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
man=dict(marks='bot-marks.png',order=list(LABEL),bots={})
for key,pre in j['presets'].items():
    paint=PAINT[pre['paint']]; secs=[f"head_{pre['head']}",f"core_{pre['core']}",f"arm_r_{pre['arm_r']}",f"arm_l_{pre['arm_l']}",f"legs_{pre['legs']}"]
    acc={}
    for sname in secs:
        for g in read(sname):
            f=g['f']; P=S3(f[:,:3]); N=nrmz(S3(f[:,3:6])); C=colours(g,paint); UV=np.stack([f[:,6],1-f[:,7]],1) if g['mat']=='mark' else None
            I,W=g['I'],g['W']; wh=np.zeros(len(f)); wl=np.zeros(len(f))
            for k in range(4): wh+=np.where(np.isin(I[:,k],list(HEADB)),W[:,k],0); wl+=np.where(np.isin(I[:,k],list(LEGB)),W[:,k],0)
            Wt=np.stack([np.clip(wh,0,1),np.clip(1-wl,0,1)],1)
            acc.setdefault(g['mat'],[]).append((P,N,C,g['t'],UV,Wt))
    pk=Pack(); body=[]; allP=[]; headP=[]
    for mat in ('paint','iron','steel','rubber','eye','mark'):
        if mat not in acc: continue
        Ps,Ns,Cs,Ts,UVs,Ws=[],[],[],[],[],[]; off=0
        for P,N,C,T,UV,Wt in acc[mat]: Ps.append(P); Ns.append(N); Cs.append(C); Ts.append(T+off); UVs.append(UV); Ws.append(Wt); off+=len(P)
        P=np.vstack(Ps); body.append(pk.group(mat,P,np.vstack(Ns),np.vstack(Cs),np.vstack(Ts),np.vstack(UVs) if mat=='mark' else None,np.vstack(Ws)))
        allP.append(P); W_=np.vstack(Ws); headP.append(P[W_[:,0]>.5])
    allP=np.vstack(allP); headP=np.vstack(headP)
    legs=[g for g in read(f"legs_{pre['legs']}")]; legP=np.vstack([S3(g['f'][:,:3]) for g in legs])
    neck=[float(np.median(headP[:,0])),float(headP[:,1].min()+1.5),float(np.median(headP[:,2]))]
    hip=[0.,float(np.percentile(legP[:,1],99.5))-4.,float(np.median(legP[:,2]))]
    parts=[]; mov=[m for m in j['moving'] if m['sect'] in secs]; linkmesh={}
    for m in mov:
        if m['mesh']: linkmesh.setdefault(m['sect'],{})[m['name']]=m['mesh']
    for m in mov:
        mesh=m['mesh'] or linkmesh[m['sect']]['link0']
        how=m['how']; a0,a1=float(m['a0']),float(m['a1']); M=quatm(m['q']); o=np.array(m['o'])
        if how=='lid': R=Rx(-a1)@Ry(a0); ax=M@Rx(-a1)@np.array([0,1.,0]); shut=-np.radians(max(0.,108.-a0)); talk=0; speed=0
        elif how in('jaw','brow'): R=Ry(a0); ax=M@np.array([0,1.,0]); shut=0; talk=-np.radians((14 if how=='jaw' else 9)*np.sign(a0 or 1)); speed=0
        elif how=='flap': R=np.eye(3); ax=M@np.array([0,1.,0]); shut=0; talk=-np.radians(a0); speed=0
        elif how=='spin': R=np.eye(3); ax=M@np.array([1.,0,0]); shut=0; talk=0; speed={'drum':.6,'fan':3.,'blade':2.}.get(m['name'],1.)
        else: R=np.eye(3); ax=np.array([0,0,1.]); shut=talk=speed=0
        groups=[]
        for g in read(mesh):
            f=g['f']; vw=(M@R@f[:,:3].T).T+o; nw=(M@R@f[:,3:6].T).T
            P=S3(vw)-S3(o); N=nrmz(S3(nw)); C=colours(g,paint); UV=np.stack([f[:,6],1-f[:,7]],1) if g['mat']=='mark' else None
            groups.append(pk.group(g['mat'],P,N,C,g['t'],UV))
        parts.append(dict(name=m['name'],how=how,bone=m['bone'],pivot=S3(o).tolist(),axis=S3(ax).tolist(),shut=float(shut),talk=float(talk),speed=float(speed),groups=groups))
    pk.al(); fn=f'bot-{key}.bin'; open(OUT+'/'+fn,'wb').write(pk.b)
    man['bots'][key]=dict(label=LABEL[key],file=fn,bytes=len(pk.b),paint=pre['paint'],height=float(allP[:,1].max()),neck=neck,hip=hip,headTop=float(headP[:,1].max()),body=body,parts=parts)
    print(key,LABEL[key],'%.2f MB'%(len(pk.b)/1e6),'height %.1f'%allP[:,1].max(),'neck',np.round(neck,1),'hip',np.round(hip,1),'parts',len(parts),'body verts',sum(g['nv'] for g in body))
json.dump(man,open(OUT+'/botsweb.json','w'),separators=(',',':'))
