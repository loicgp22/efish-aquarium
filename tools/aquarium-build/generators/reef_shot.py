import bpy, math, random, sys, os
from mathutils import Vector
random.seed(7)
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/home/claude/aquarium_reef.png"
SAMPLES = int(argv[1]) if len(argv) > 1 else 24
V5 = "/home/claude/fishmodels/v5/"; CR = "/home/claude/fishmodels/crit/"

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def imp(path, length, loc, rot_z=0.0, tilt=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.name.startswith('Icosphere')]:
        bpy.data.objects.remove(o, do_unlink=True)
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new("grp", None); sc.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]
    if not pts: return root
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    size = max(mx - mn); s = length / size if size else 1
    ctr = (mn + mx) / 2
    for o in new:
        if o.parent == root: o.location -= ctr
    root.scale = (s, s, s)
    root.rotation_euler = (tilt, 0, rot_z)
    root.location = loc
    return root

def floor_obj(loc, length, path, rot=None):
    r = imp(path, length, loc, rot if rot is not None else random.uniform(0, 6.28))
    bpy.context.view_layer.update()
    pts = [c for o in r.children_recursive if o.type == 'MESH' for c in [o.matrix_world @ Vector(b) for b in o.bound_box]]
    if pts:
        r.location.z += loc[2] - min(p.z for p in pts)
    return r

def mat(name, col, rough=0.9):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough
    return m

def height(x, y):
    return (0.18*math.sin(x*0.7)*math.cos(y*0.5) + 0.08*math.sin(x*2.3+y*1.7)
            + max(0, (y-14)*0.25) + 0.6*math.sin(x*0.15+1.0)*max(0,(y-10)*0.1))

# seabed
bpy.ops.mesh.primitive_grid_add(x_subdivisions=160, y_subdivisions=160, size=90, location=(0, 30, 0))
g = bpy.context.object
for v in g.data.vertices:
    w = g.matrix_world @ v.co; v.co.z = height(w.x, w.y) + random.uniform(-0.02, 0.02)
g.data.materials.append(mat("sand", (0.48, 0.41, 0.29)))
bpy.ops.object.shade_smooth()

# rocks / reef mounds
rockm = mat("rock", (0.36, 0.30, 0.26))
for i in range(26):
    x = random.uniform(-14, 14); y = random.uniform(2, 34)
    if abs(x) < 2.2 and y < 7: continue
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1, location=(x, y, height(x, y)))
    r = bpy.context.object
    s = random.uniform(0.6, 2.2) * (1 + y/25)
    r.scale = (s*random.uniform(1, 1.8), s*random.uniform(0.8, 1.4), s*random.uniform(0.35, 0.7))
    for v in r.data.vertices: v.co *= random.uniform(0.85, 1.12)
    r.data.materials.append(rockm)

# corals and sessile life
coral = CR+"ReefBuildingCoral.glb"
spots = [(-3.2,4.2),(3.5,4.8),(-5.5,7.5),(5.8,8.0),(-1.0,9.5),(2.2,11),(-7,12),(8,13),(0,15),(-4,17),(5,18),(-9,20),(10,22),(-2,23),(3,26)]
for (x, y) in spots:
    floor_obj((x, y, height(x, y)), random.uniform(1.0, 1.8)*(1+y/30), coral)
for (x, y) in [(-2.4,5.6),(6.8,10.5),(-8,15)]:
    floor_obj((x, y, height(x, y)), 1.3, CR+"GiantBarrelSponge.glb")
floor_obj((1.4, 4.0, height(1.4, 4.0)), 0.9, CR+"MagnificentSeaAnemone.glb")
floor_obj((-1.2, 3.4, height(-1.2, 3.4)), 0.7, CR+"GiantClam.glb", 0.6)
floor_obj((2.9, 3.2, height(2.9, 3.2)), 0.45, CR+"LongSpinedSeaUrchin.glb")
floor_obj((-4.2, 5.2, height(-4.2, 5.2)), 0.5, CR+"CrownOfThornsStarfish.glb")
for (x, y) in [(-6, 6), (7, 6.5), (-3, 13), (4, 14.5)]:
    floor_obj((x, y, height(x, y)), 1.1, CR+"ReefAlgae.glb")

# swimmers (side-on to camera)
R=math.radians
imp(V5+"Clownfish.glb", 0.45, (1.4, 3.2, 1.0), R(95))
imp(V5+"Clownfish.glb", 0.38, (0.7, 3.7, 1.25), R(80))
imp(V5+"BlueTang.glb", 0.8, (-1.7, 4.2, 1.7), R(-85))
imp(V5+"EmperorAngelfish.glb", 1.0, (2.6, 5.4, 2.15), R(100))
imp(V5+"MoorishIdol.glb", 0.85, (-3.4, 6.2, 2.6), R(-95))
imp(V5+"StoplightParrotfish.glb", 1.3, (4.4, 8.5, 1.7), R(80))
imp(V5+"QueenAngelfish.glb", 0.9, (-0.2, 7.0, 3.0), R(-80))
imp(V5+"MaskedButterflyfish.glb", 0.65, (1.0, 4.8, 2.7), R(95))
imp(CR+"GreenSeaTurtle.glb", 2.6, (-5.0, 11.5, 4.0), R(-60), R(-8))
imp(V5+"BlacktipReefShark.glb", 4.0, (7.0, 18, 4.6), R(110))
for i in range(16):
    imp(V5+"OrnateWrasse.glb", 0.35, (random.uniform(-7,-2.5), random.uniform(8,11), random.uniform(3.4,5.2)), R(random.uniform(-100,-80)))

# backface-transparent so inverted-hull outlines act like the game shader
for m in bpy.data.materials:
    if not m.use_nodes or m.name in ('sand','rock'): continue
    nt=m.node_tree; outn=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL']
    bsdf=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED']
    if not outn or not bsdf: continue
    o=outn[0]; b=bsdf[0]
    geo=nt.nodes.new('ShaderNodeNewGeometry'); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); mx=nt.nodes.new('ShaderNodeMixShader')
    for l in list(o.inputs['Surface'].links): nt.links.remove(l)
    nt.links.new(geo.outputs['Backfacing'], mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs['Surface'])
    b.inputs['Roughness'].default_value=0.7
    if 'Emission Strength' in b.inputs:
        tex=[n for n in nt.nodes if n.type=='TEX_IMAGE']
        if tex:
            nt.links.new(tex[0].outputs['Color'], b.inputs['Emission Color'] if 'Emission Color' in b.inputs else b.inputs['Emission'])
            b.inputs['Emission Strength'].default_value=0.35
sc.cycles.transparent_max_bounces = 12

# world, light, camera
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.32, 0.45, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 1.2
sun = bpy.data.lights.new("sun", 'SUN'); sun.energy = 2.6; sun.color = (0.85, 0.97, 1.0); sun.angle = 0.2
so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(25), math.radians(-15), 0)
cam = bpy.data.cameras.new("cam"); cam.lens = 24; cam.clip_end = 300
co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
co.location = (0, -0.6, 1.75); co.rotation_euler = (math.radians(83), 0, 0)

sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False
sc.cycles.max_bounces = 4
sc.render.resolution_x = 1600; sc.render.resolution_y = 1000; sc.render.resolution_percentage = int(os.environ.get("PCT","100"))
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
vl = sc.view_layers[0]; vl.use_pass_mist = True
sc.world.mist_settings.start = 3; sc.world.mist_settings.depth = 32; sc.world.mist_settings.falloff = 'QUADRATIC'

sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear()
rl = nt.nodes.new("CompositorNodeRLayers")
mix = nt.nodes.new("CompositorNodeMixRGB"); mix.inputs[2].default_value = (0.06, 0.40, 0.52, 1)
cm = nt.nodes.new("CompositorNodeMath"); cm.operation = 'MULTIPLY'; cm.inputs[1].default_value = 0.92
out = nt.nodes.new("CompositorNodeComposite")
nt.links.new(rl.outputs["Mist"], cm.inputs[0]); nt.links.new(cm.outputs[0], mix.inputs[0])
nt.links.new(rl.outputs["Image"], mix.inputs[1]); nt.links.new(mix.outputs[0], out.inputs[0])
sc.render.filepath = OUT; sc.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
print("DONE", OUT)
