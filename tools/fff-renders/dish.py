import bpy, sys, math, random
sys.path.insert(0,'/home/claude/fffr'); from lib import *
random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; C=sc.collection
W=int(sys.argv[-3]); H=int(sys.argv[-2]); OUT=sys.argv[-1]
sc.render.engine='BLENDER_EEVEE'; sc.render.resolution_x=W; sc.render.resolution_y=H
try: sc.eevee.taa_render_samples=32
except: pass
sc.view_settings.view_transform='Standard'
world=bpy.data.worlds.new('w'); sc.world=world; world.use_nodes=True; world.node_tree.nodes['Background'].inputs['Color'].default_value=(*hexc('#fff4e4'),1); world.node_tree.nodes['Background'].inputs['Strength'].default_value=0.9
# wooden table: planks
woods=[mat('p%d'%i,hexc(c),0.8) for i,c in enumerate(['#c58b52','#b97f49','#cf9660','#bd8650'])]
for i in range(9):
    bpy.ops.mesh.primitive_cube_add(location=(0,-4+i*1.0,-0.05)); p=bpy.context.object; p.scale=(6,0.48,0.05); setmat(p,woods[i%4])
# plate
bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=1.55,depth=0.08,location=(0,0,0.04)); pl=bpy.context.object
bv=pl.modifiers.new('b','BEVEL'); bv.width=0.04; bv.segments=2; setmat(pl,mat('plate',hexc('#f7f5ef'),0.3))
bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=1.15,depth=0.02,location=(0,0,0.085)); setmat(bpy.context.object,mat('plate2',hexc('#efece4'),0.35))
# grilled sardines: browned skin with char lines
def grilled():
    m=bpy.data.materials.new('grill'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=0.45
    tc=nt.nodes.new('ShaderNodeTexCoord'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeValToRGB')
    e=r.color_ramp.elements; e[0].position=0.3; e[0].color=(*hexc('#f1dcae'),1); e[1].position=0.8; e[1].color=(*hexc('#6e5236'),1); x=e.new(0.55); x.color=(*hexc('#cf9f5c'),1)
    wv=nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value=3.2; wv.inputs['Distortion'].default_value=0.0; wv.bands_direction='DIAGONAL'
    cr=nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=0.9; cr.color_ramp.elements[0].color=(1,1,1,1); cr.color_ramp.elements[1].position=0.95; cr.color_ramp.elements[1].color=(*hexc('#3a2a1c'),1)
    mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=0.0
    nt.links.new(tc.outputs['Generated'],sep.inputs[0]); nt.links.new(sep.outputs['Z'],r.inputs['Fac'])
    nt.links.new(tc.outputs['Generated'],wv.inputs['Vector']); nt.links.new(wv.outputs['Fac'],cr.inputs['Fac'])
    nt.links.new(r.outputs['Color'],mx.inputs[6]); nt.links.new(cr.outputs['Color'],mx.inputs[7]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    return m
sard=load_fish('EuropeanSardine'); gm=grilled(); setmat(sard,gm); sard.rotation_mode='XYZ'
s0=sard.dimensions.y
for i,(y,yaw) in enumerate([(-0.45,0.06),(0.0,-0.04),(0.45,0.03)]):
    o=sard if i==0 else sard.copy()
    if i: C.objects.link(o)
    sc_=2.0/s0; o.scale=(sc_,sc_,sc_); o.rotation_euler=(0,math.pi/2,math.pi/2+yaw)   # lying on its side, head to +X
    o.location=(0.05,y,0.2)
# lemon wedges
lem=mat('lemon',hexc('#f3d03e'),0.5); pith=mat('pith',hexc('#fbf1c4'),0.6)
for (x,y,a) in [(1.0,0.95,0.6),(1.25,0.55,-0.2)]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=0.28,depth=0.12,location=(x,y,0.2)); w=bpy.context.object; w.scale=(1,0.55,1); w.rotation_euler=(math.pi/2,0,a); flat(w); setmat(w,lem)
# parsley and coarse salt
herb=mat('herb',hexc('#3f8f3a'),0.7); salt=mat('salt',hexc('#ffffff'),0.4)
for i in range(26):
    a=random.uniform(0,2*math.pi); r=random.uniform(0.3,1.1)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(0.03,0.06),location=(math.cos(a)*r*0.9,math.sin(a)*r,0.3+random.uniform(0,0.05))); flat(bpy.context.object); setmat(bpy.context.object,herb if i%3 else salt)
# a little bowl of olive oil and a fork
bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=0.42,depth=0.22,location=(-2.2,1.3,0.11)); setmat(bpy.context.object,mat('bowl',hexc('#2f6f8f'),0.35))
bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=0.36,depth=0.02,location=(-2.2,1.3,0.2)); setmat(bpy.context.object,mat('oil',hexc('#b9a634'),0.15))
# napkin
bpy.ops.mesh.primitive_plane_add(size=1,location=(-2.0,-1.3,0.01)); n=bpy.context.object; n.scale=(1.1,1.1,1); n.rotation_euler=(0,0,0.3); setmat(n,mat('napkin',hexc('#e9e2d0'),0.9))
bpy.ops.object.light_add(type='SUN',location=(0,0,10)); s=bpy.context.object; s.data.energy=3.0; s.rotation_euler=(math.radians(35),math.radians(20),math.radians(30)); s.data.angle=math.radians(10)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); C.objects.link(cam); sc.camera=cam
cam.data.lens=50; cam.location=(0,-5.6,6.4); cam.rotation_euler=(math.radians(41),0,0)
sc.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('DONE',OUT)
