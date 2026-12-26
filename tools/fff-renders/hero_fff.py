import bpy, sys, math, random
sys.path.insert(0,'/home/claude/fffr'); from lib import *; from boat import hull, gunwale
from mathutils import Vector, Euler
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; C=sc.collection
W=int(sys.argv[-3]); H=int(sys.argv[-2]); OUT=sys.argv[-1]
sc.render.engine='BLENDER_EEVEE'; sc.render.resolution_x=W; sc.render.resolution_y=H
try: sc.eevee.taa_render_samples=32
except: pass
sc.view_settings.view_transform='Standard'
world=bpy.data.worlds.new('w'); sc.world=world; world.use_nodes=True; world.node_tree.nodes['Background'].inputs['Color'].default_value=(*hexc('#cfeaf3'),1); world.node_tree.nodes['Background'].inputs['Strength'].default_value=0.6
def grad_plane(name,loc,size,c_top,c_bot,zmin,zmax,emit=1.0):
    bpy.ops.mesh.primitive_plane_add(size=1,location=loc); o=bpy.context.object; o.name=name
    o.scale=(size[0],size[1],1); o.rotation_euler=(math.pi/2,0,0)
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    out=nt.nodes.new('ShaderNodeOutputMaterial'); em=nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value=emit
    tc=nt.nodes.new('ShaderNodeTexCoord'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value=zmin; mr.inputs['From Max'].default_value=zmax
    ramp=nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color=(*c_bot,1); ramp.color_ramp.elements[1].color=(*c_top,1)
    nt.links.new(tc.outputs['Object'],sep.inputs[0]); nt.links.new(sep.outputs['Y'],mr.inputs['Value']); nt.links.new(mr.outputs['Result'],ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'],em.inputs['Color']); nt.links.new(em.outputs[0],out.inputs[0])
    o.data.materials.append(m); return o
# backdrops: sky above the waterline, deep water below
grad_plane('sky',(0,9,2.6),(46,5.2),hexc('#eaf6fa'),hexc('#74bcd8'),0.5,-0.5)
grad_plane('deep',(0,9,-3.0),(46,6.0),hexc('#0b3a55'),hexc('#33a3b8'),0.5,-0.5,0.95)
# water surface band and a few low-poly waves
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-2.9,-0.012)); s=bpy.context.object; s.scale=(46,0.035,1); s.rotation_euler=(math.pi/2,0,0); setmat(s,mat('line',(1,1,1),0.5,emit=hexc('#e8fbfc')))
# front tint over everything under water
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-3,-4.02)); f=bpy.context.object; f.scale=(40,1,8); f.rotation_euler=(math.pi/2,0,0)
setmat(f,mat('tint',hexc('#1d6f8c'),1.0,alpha=0.18))
# seabed
import bmesh
bm=bmesh.new(); top=[]; bot=[]
for i in range(121):
    x=-12+i*0.2; z=-3.45+0.12*math.sin(x*0.9)+0.07*math.sin(x*2.3+1)+random.uniform(-0.02,0.02)
    top.append(bm.verts.new((x,0,z))); bot.append(bm.verts.new((x,0,-7)))
for i in range(120): bm.faces.new((bot[i],bot[i+1],top[i+1],top[i]))
me=bpy.data.meshes.new('bank'); bm.to_mesh(me); bm.free(); g=bpy.data.objects.new('bank',me); C.objects.link(g); g.location=(0,4.5,0)
setmat(g,mat('sand',hexc('#e3cf9b'),0.95))
bm=bmesh.new(); t2=[]; b2=[]
for i in range(121):
    x=-12+i*0.2; z=-3.8+0.1*math.sin(x*1.3+2)+random.uniform(-0.02,0.02)
    t2.append(bm.verts.new((x,0,z))); b2.append(bm.verts.new((x,0,-7)))
for i in range(120): bm.faces.new((b2[i],b2[i+1],t2[i+1],t2[i]))
me=bpy.data.meshes.new('bank2'); bm.to_mesh(me); bm.free(); g2=bpy.data.objects.new('bank2',me); C.objects.link(g2); g2.location=(0,-1.5,0)
setmat(g2,mat('sand2',hexc('#d6be86'),0.95))
rock=mat('rock',hexc('#7c8a8f'),0.9)
for i in range(14):
    x=random.uniform(0.5,6.5) if i<11 else random.uniform(-6,-2); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(0.18,0.5),location=(x,random.uniform(1,4),-3.3))
    r=bpy.context.object; r.scale=(1.3,1,0.7); flat(r); setmat(r,rock)
weed=[mat('w1',hexc('#3c8a4c'),0.8),mat('w2',hexc('#5fa24a'),0.8),mat('w3',hexc('#2f6f45'),0.8)]
for i in range(16):
    cx=random.uniform(1.0,6.8) if i<12 else random.uniform(-6.8,-4.0); cy=random.uniform(0.8,4.0); m_=random.choice(weed)
    for k in range(random.randint(3,6)):
        h_=random.uniform(0.5,1.5)
        bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=0.06,radius2=0.0,depth=h_,location=(cx+random.uniform(-.15,.15),cy+random.uniform(-.1,.1),-3.25+h_/2)); c=bpy.context.object
        c.scale=(1.0,0.35,1.0); c.rotation_euler=(random.uniform(-0.15,0.15),random.uniform(-0.35,0.35),random.uniform(0,3)); flat(c); setmat(c,m_)
coral=mat('coral',hexc('#e58a7b'),0.7)
for i in range(6):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(0.12,0.25),location=(random.uniform(2,6.5),random.uniform(0.8,3),-3.15)); c=bpy.context.object; c.scale=(1.2,1,0.8); flat(c); setmat(c,coral)
# the boat (a small pirogue) on the surface, right of centre
hm=mat('hull',hexc('#1d5f8a'),0.55); bm_=mat('band',hexc('#e5b531'),0.5); rm=mat('red',hexc('#c4452f'),0.5)
b,_=hull('boat',L=3.4,W=0.95,D=0.5,rise=0.38); b.location=(2.4,1.2,0.12); b.rotation_euler=(0,0,math.radians(-8)); setmat(b,hm)
g1=gunwale('band',L=3.4,W=0.95,rise=0.38); g1.location=b.location; g1.rotation_euler=b.rotation_euler; setmat(g1,bm_)
for side in (1,-1):
    bpy.ops.mesh.primitive_cube_add(location=(0,0,0)); st=bpy.context.object; st.scale=(1.3,0.006,0.03); st.parent=b; st.location=(0,side*0.49,0.0); setmat(st,rm)
# a rolled orange net and yellow floats inside the boat (no fish in it)
nm=mat('net',hexc('#e0662e'),0.9)
for i in range(5):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=0.2,location=(0,0,0)); n=bpy.context.object; n.parent=b; n.location=(-0.7+i*0.32,random.uniform(-0.08,0.08),0.05+random.uniform(0,0.06)); n.scale=(1.2,1,0.6); flat(n); setmat(n,nm)
fl=mat('float',hexc('#f2c230'),0.4)
for i in range(4):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=6,radius=0.07,location=(0,0,0)); q=bpy.context.object; q.parent=b; q.location=(0.55+i*0.15,0.2-0.1*(i%2),0.18); setmat(q,fl)
# an oar
bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=0.025,depth=2.2,location=(0,0,0)); oar=bpy.context.object; oar.parent=b; oar.location=(0.1,-0.3,0.28); oar.rotation_euler=(0,math.radians(88),math.radians(4)); setmat(oar,mat('wood',hexc('#b07a4a'),0.8))
# fish: a long school of sardines, a few mackerel and one bream
def place(proto,loc,yaw,pitch,roll,sc_):
    o=proto.copy(); C.objects.link(o); o.rotation_mode='XYZ'; o.location=loc; o.rotation_euler=Euler((pitch,roll,yaw),'XYZ'); o.scale=(sc_,sc_,sc_); return o
sard=load_fish('EuropeanSardine'); mack=load_fish('AtlanticMackerel'); bream=load_fish('GiltheadBream')
for p in (sard,mack,bream): p.location=(0,0,-50)
setmat(sard,fishmat('sardm',hexc('#eef3f2'),hexc('#9fb7c0'),hexc('#2b6f96')))
setmat(mack,fishmat('mackm',hexc('#f1f2ea'),hexc('#7fa39a'),hexc('#1f5a5c')))
setmat(bream,fishmat('breamm',hexc('#f3f1ea'),hexc('#c9cbc3'),hexc('#7d8a8c')))
HEAD=float(sys.argv[-4])   # yaw that points the model's head to +X
for i in range(170):
    t=random.random(); x=-0.8+t*7.4; z=-1.35+0.45*math.sin(t*5.2)+random.gauss(0,0.22); y=random.uniform(0.2,3.2)
    dz=0.45*5.2/8.6*math.cos(t*5.2)
    place(sard,(x,y,z),HEAD+random.gauss(0,0.12),random.gauss(0,0.05),-math.atan(dz)+random.gauss(0,0.06),2.3*random.uniform(0.75,1.15))
for i in range(4):
    place(mack,(1.6+i*1.2+random.uniform(-.3,.3),random.uniform(0.5,2),-2.45+random.uniform(-0.15,0.2)),HEAD+math.pi+random.gauss(0,0.1),0,random.gauss(0,0.05),3.4)
place(bream,(5.2,1.0,-2.7),HEAD+math.pi,0,0,3.2)
# light and camera
bpy.ops.object.light_add(type='SUN',location=(0,0,10)); sun=bpy.context.object; sun.data.energy=3.2; sun.rotation_euler=(math.radians(35),math.radians(-25),0); sun.data.angle=math.radians(8)
bpy.ops.object.light_add(type='AREA',location=(0,-6,2)); a=bpy.context.object; a.data.energy=900; a.data.size=14; a.rotation_euler=(math.radians(80),0,0)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); C.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=12.4; cam.location=(0.9,-13.5,-0.95); cam.rotation_euler=(math.radians(90),0,0)
sc.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('DONE',OUT)
