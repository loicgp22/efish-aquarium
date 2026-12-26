import bpy, sys, math, random
sys.path.insert(0,'/home/claude/fffr'); from lib import *; from boat import hull, gunwale
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; C=sc.collection
W=int(sys.argv[-3]); H=int(sys.argv[-2]); OUT=sys.argv[-1]
sc.render.engine='BLENDER_EEVEE'; sc.render.resolution_x=W; sc.render.resolution_y=H
try: sc.eevee.taa_render_samples=32
except: pass
sc.view_settings.view_transform='Standard'
world=bpy.data.worlds.new('w'); sc.world=world; world.use_nodes=True
bg=world.node_tree.nodes['Background']; bg.inputs['Color'].default_value=(*hexc('#f3dcb8'),1); bg.inputs['Strength'].default_value=0.75
def ramp_mat(name,axis,lo,hi,c_lo,c_hi,rough=0.3,emit=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree
    tc=nt.nodes.new('ShaderNodeTexCoord'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange'); r=nt.nodes.new('ShaderNodeValToRGB')
    mr.inputs['From Min'].default_value=lo; mr.inputs['From Max'].default_value=hi
    r.color_ramp.elements[0].color=(*c_lo,1); r.color_ramp.elements[1].color=(*c_hi,1)
    nt.links.new(tc.outputs['Object'],sep.inputs[0]); nt.links.new(sep.outputs[axis],mr.inputs['Value']); nt.links.new(mr.outputs['Result'],r.inputs['Fac'])
    if emit:
        nt.nodes.clear(); out=nt.nodes.new('ShaderNodeOutputMaterial'); em=nt.nodes.new('ShaderNodeEmission')
        tc=nt.nodes.new('ShaderNodeTexCoord'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange'); r=nt.nodes.new('ShaderNodeValToRGB')
        mr.inputs['From Min'].default_value=lo; mr.inputs['From Max'].default_value=hi; r.color_ramp.elements[0].color=(*c_lo,1); r.color_ramp.elements[1].color=(*c_hi,1)
        nt.links.new(tc.outputs['Object'],sep.inputs[0]); nt.links.new(sep.outputs[axis],mr.inputs['Value']); nt.links.new(mr.outputs['Result'],r.inputs['Fac']); nt.links.new(r.outputs['Color'],em.inputs['Color']); nt.links.new(em.outputs[0],out.inputs[0])
    else:
        b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; nt.links.new(r.outputs['Color'],b.inputs['Base Color'])
    return m
# sky backdrop far behind the village
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,70,14)); sky=bpy.context.object; sky.scale=(260,40,1); sky.rotation_euler=(math.pi/2,0,0)
setmat(sky,ramp_mat('sky','Y',-0.5,0.5,hexc('#f7ddb4'),hexc('#86c2dc'),emit=True))
# sea in front of the beach, darker towards the camera
bpy.ops.mesh.primitive_grid_add(x_subdivisions=90,y_subdivisions=30,size=1,location=(0,-15,0)); sea=bpy.context.object; sea.scale=(80,30,1)
for v in sea.data.vertices: v.co.z=random.uniform(-0.0012,0.0012)
flat(sea); setmat(sea,ramp_mat('sea','Y',-0.5,0.5,hexc('#1c6a87'),hexc('#5bb6c6'),0.25))
# the beach rises gently from the waterline to the village
bpy.ops.mesh.primitive_grid_add(x_subdivisions=80,y_subdivisions=30,size=1,location=(0,15,0)); sand=bpy.context.object; sand.scale=(80,30,1)
for v in sand.data.vertices:
    y=15+v.co.y*30
    v.co.z=(min(max(y,0),9)*0.09+max(y-9,0)*0.02)+0.002
flat(sand); setmat(sand,mat('sand',hexc('#ebd3a2'),0.95))
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0.15,0.02)); f=bpy.context.object; f.scale=(80,0.35,1); setmat(f,mat('foam',hexc('#f6fcfc'),0.6,alpha=0.85))
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0.7,0.06)); f=bpy.context.object; f.scale=(80,0.8,1); setmat(f,mat('wet',hexc('#cdb07a'),0.5,alpha=0.55))
def z_at(y): return min(max(y,0),9)*0.09
# pirogues pulled up on the sand, at angles so their painted sides show
schemes=[('#1d5f8a','#e5b531','#c4452f'),('#c4452f','#f2f0e6','#1d5f8a'),('#2e8b57','#e5b531','#f2f0e6'),('#e5b531','#1d5f8a','#c4452f'),('#f2f0e6','#c4452f','#2e8b57'),('#1d5f8a','#f2f0e6','#e5b531')]
spots=[(-7.2,2.4,62),(-3.4,1.6,48),(0.4,2.8,72),(3.8,1.8,40),(7.4,2.6,58),(10.6,1.9,46)]
for i,(x,y,yaw) in enumerate(spots):
    hc,bc,sc_=schemes[i]; L=random.uniform(4.0,4.8)
    b,_=hull('boat%d'%i,L=L,W=0.95,D=0.55,rise=0.5); b.location=(x,y,z_at(y)+0.5); b.rotation_euler=(math.radians(-3),0,math.radians(yaw)); setmat(b,mat('h%d'%i,hexc(hc),0.55))
    g=gunwale('g%d'%i,L=L,W=0.95,rise=0.5); g.location=b.location; g.rotation_euler=b.rotation_euler; setmat(g,mat('b%d'%i,hexc(bc),0.5))
    for side in (1,-1):
        bpy.ops.mesh.primitive_cube_add(location=(0,0,0)); st=bpy.context.object; st.scale=(L*0.32,0.006,0.035); st.parent=b; st.location=(0,side*0.49,-0.08); setmat(st,mat('s%d'%i,hexc(sc_),0.5))
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=0.025,depth=1.2,location=(0,0,0)); pole=bpy.context.object; pole.parent=b; pole.location=(L*0.42,0,0.7); setmat(pole,mat('pole',hexc('#6b4a2b'),0.8))
    bpy.ops.mesh.primitive_plane_add(size=0.32,location=(0,0,0)); fl=bpy.context.object; fl.parent=b; fl.location=(L*0.42,0.17,1.15); fl.rotation_euler=(math.pi/2,0,0); fl.scale=(1,0.6,1); setmat(fl,mat('f%d'%i,hexc(sc_),0.6))
# one boat afloat in the shallows
b,_=hull('afloat',L=4.4,W=0.95,D=0.55,rise=0.5); b.location=(-11.5,-2.8,0.18); b.rotation_euler=(0,0,math.radians(15)); setmat(b,mat('ha',hexc('#c4452f'),0.55))
g=gunwale('ga',L=4.4,W=0.95,rise=0.5); g.location=b.location; g.rotation_euler=b.rotation_euler; setmat(g,mat('ba',hexc('#e5b531'),0.5))
# nets drying on poles, baskets and a rope coil near the boats
netm=mat('net',hexc('#e0662e'),0.9); wood=mat('wood',hexc('#8a6440'),0.8)
for x in (-5.4,5.6):
    y=5.6
    for dx in (0,1.8):
        bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=0.05,depth=1.7,location=(x+dx,y,z_at(y)+0.85)); setmat(bpy.context.object,wood)
    bpy.ops.mesh.primitive_plane_add(size=1,location=(x+0.9,y,z_at(y)+1.05)); n=bpy.context.object; n.scale=(0.9,0.6,1); n.rotation_euler=(math.pi/2,0,0)
    sub=n.modifiers.new('s','SUBSURF'); sub.subdivision_type='SIMPLE'; sub.levels=3; wf=n.modifiers.new('w','WIREFRAME'); wf.thickness=0.015; setmat(n,netm)
wick=mat('wick',hexc('#c99a5b'),0.9); rope=mat('rope',hexc('#d8c79f'),0.9); flt=mat('flt',hexc('#f2c230'),0.4)
for (x,y) in [(-1.6,3.6),(2.2,4.2),(9.0,4.0)]:
    bpy.ops.mesh.primitive_cone_add(vertices=10,radius1=0.22,radius2=0.3,depth=0.3,location=(x,y,z_at(y)+0.15)); k=bpy.context.object; flat(k); setmat(k,wick)
bpy.ops.mesh.primitive_torus_add(major_radius=0.3,minor_radius=0.06,location=(5.6,3.4,z_at(3.4)+0.06)); setmat(bpy.context.object,rope)
# a few people at work on the beach
skins=[hexc('#7a4a2b'),hexc('#5b3720'),hexc('#8d5a36'),hexc('#6a4026')]
cloth=['#e5b531','#1d5f8a','#c4452f','#2e8b57','#f2f0e6','#7b4fa0']
for i,(x,y,ht) in enumerate([(-4.6,3.2,1.75),(-2.0,2.9,1.65),(1.6,3.9,1.7),(6.2,3.0,1.6),(8.6,5.1,1.7)]):
    z0=z_at(y)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=0.09,depth=ht*0.45,location=(x-0.08,y,z0+ht*0.22)); setmat(bpy.context.object,mat('leg%d'%i,hexc('#3a3a3a'),0.8))
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=0.09,depth=ht*0.45,location=(x+0.08,y,z0+ht*0.22)); setmat(bpy.context.object,mat('leg%d'%i,hexc('#3a3a3a'),0.8))
    bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=0.3,radius2=0.2,depth=ht*0.42,location=(x,y,z0+ht*0.62)); t=bpy.context.object; flat(t); setmat(t,mat('top%d'%i,hexc(cloth[i%len(cloth)]),0.8))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=0.15,location=(x,y,z0+ht*0.9)); hd=bpy.context.object; flat(hd); setmat(hd,mat('skin%d'%i,skins[i%4],0.7))
    if i%2==0:
        bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=0.17,depth=0.08,location=(x,y,z0+ht*0.9+0.13)); setmat(bpy.context.object,mat('cap%d'%i,hexc(cloth[(i+2)%len(cloth)]),0.8))
# village at the top of the beach
walls=[mat('wa',hexc('#f1e6d2'),0.9),mat('wb',hexc('#e7c9a0'),0.9),mat('wc',hexc('#d9e3e0'),0.9)]
roofs=[mat('ra',hexc('#b98a4e'),0.9),mat('rb',hexc('#9aa3a6'),0.6),mat('rc',hexc('#a3763f'),0.9)]
for i,x in enumerate([-15,-11.2,-7.6,-3.5,0.8,4.6,8.4,12.4,16.0]):
    y=10.5+random.uniform(-0.6,1.4); w=random.uniform(1.6,2.4); d=random.uniform(1.4,2.0); hh=random.uniform(1.1,1.5); z0=z_at(9)+(y-9)*0.02
    bpy.ops.mesh.primitive_cube_add(location=(x,y,z0+hh/2)); b=bpy.context.object; b.scale=(w/2,d/2,hh/2); setmat(b,random.choice(walls))
    bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=max(w,d)*0.78,depth=1.0,location=(x,y,z0+hh+0.5)); r=bpy.context.object; r.rotation_euler=(0,0,math.pi/4); r.scale=(w/max(w,d),d/max(w,d),1); flat(r); setmat(r,random.choice(roofs))
    bpy.ops.mesh.primitive_cube_add(location=(x,y-d/2-0.01,z0+0.42)); dr=bpy.context.object; dr.scale=(0.22,0.02,0.42); setmat(dr,mat('door%d'%i,hexc(random.choice(['#1d5f8a','#2e8b57','#c4452f'])),0.6))
trunk=mat('trunk',hexc('#8b6a45'),0.9); leaf=mat('leaf',hexc('#4f8f3a'),0.8); leaf2=mat('leaf2',hexc('#3f7f34'),0.8)
for x,y in [(-13.2,9.4),(-5.6,9.0),(-1.4,12.6),(2.9,9.2),(10.4,9.6),(14.2,12.0),(-9.4,13.0),(6.6,13.4)]:
    h=random.uniform(3.4,4.6); lean=random.uniform(-0.22,0.22); z0=z_at(9)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=0.12,depth=h,location=(x+math.sin(lean)*h/2,y,z0+h/2)); t=bpy.context.object; t.rotation_euler=(0,lean,0); setmat(t,trunk)
    top=(x+math.sin(lean)*h,y,z0+h*math.cos(lean))
    for k in range(8):
        a=k/8*2*math.pi+random.uniform(-.2,.2)
        bpy.ops.mesh.primitive_cone_add(vertices=3,radius1=0.3,depth=2.0,location=(top[0]+math.cos(a)*0.85,top[1]+math.sin(a)*0.85,top[2]-0.2)); l=bpy.context.object
        l.scale=(1,0.25,1); l.rotation_euler=(0,math.radians(105),a); setmat(l,leaf if k%2 else leaf2)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(48,62,0)); hd=bpy.context.object; hd.scale=(30,9,5.5); flat(hd); setmat(hd,mat('hd',hexc('#93b29c'),0.95))
bpy.ops.object.light_add(type='SUN',location=(0,0,10)); s=bpy.context.object; s.data.energy=3.4; s.data.color=hexc('#ffe3bd'); s.rotation_euler=(math.radians(58),math.radians(-30),math.radians(-35)); s.data.angle=math.radians(6)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); C.objects.link(cam); sc.camera=cam
cam.data.lens=30; cam.location=(0.0,-9.5,4.2); cam.rotation_euler=(math.radians(78),0,0)
sc.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('DONE',OUT)
