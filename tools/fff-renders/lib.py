import bpy, base64, math, random, mathutils, os
M='/home/claude/efish-aquarium/models/'
def load_fish(name):
    """import a base64 glb from the repo, return a list of mesh objects joined into one (with its armature removed)"""
    p='/tmp/%s.glb'%name
    if not os.path.exists(p):
        open(p,'wb').write(base64.b64decode(open(M+name+'.txt').read()))
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=p)
    new=[o for o in bpy.data.objects if o not in before]
    meshes=[o for o in new if o.type=='MESH']
    for o in new:
        if o.type=='ARMATURE':
            for m in meshes:
                for md in list(m.modifiers):
                    if md.type=='ARMATURE': m.modifiers.remove(md)
    for o in new:
        if o.type!='MESH': bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes: m.select_set(True); m.parent=None
    bpy.context.view_layer.objects.active=meshes[0]
    if len(meshes)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception as e: print('nrm',e)
    for p in o.data.polygons: p.use_smooth=False
    return o
def mat(name,col,rough=0.8,emit=None,alpha=None,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=1
    if alpha is not None:
        b.inputs['Alpha'].default_value=alpha
        try: m.surface_render_method='BLENDED'
        except: pass
    return m
def hexc(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4) for x in c)
def setmat(o,m):
    o.data.materials.clear();o.data.materials.append(m)
def flat(o):
    for p in o.data.polygons: p.use_smooth=False

def fishmat(name, belly, mid, back, rough=0.35, metal=0.15):
    """countershaded fish skin: light belly, darker back (Generated Z of the bounding box)"""
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree
    b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    tc=nt.nodes.new('ShaderNodeTexCoord'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeValToRGB')
    e=r.color_ramp.elements; e[0].position=0.30; e[0].color=(*belly,1); e[1].position=0.72; e[1].color=(*back,1)
    mm=e.new(0.52); mm.color=(*mid,1)
    nt.links.new(tc.outputs['Generated'],sep.inputs[0]); nt.links.new(sep.outputs['Z'],r.inputs['Fac']); nt.links.new(r.outputs['Color'],b.inputs['Base Color'])
    return m
