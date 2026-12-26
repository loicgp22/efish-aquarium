import bpy, bmesh, math
def hull(name, L=3.2, W=0.9, D=0.55, rise=0.35, n=24, k=9):
    """open low-poly pirogue hull along X; returns object (origin at waterline middle)"""
    bm=bmesh.new(); rings=[]
    for i in range(n+1):
        t=i/n; x=(t-0.5)*L
        w=max(0.02, math.sin(math.pi*t)**0.55)*W/2
        d=D*(0.25+0.75*math.sin(math.pi*t)**0.4)
        z0=rise*(abs(t-0.5)*2)**2.2      # sheer rises at the ends
        ring=[]
        for j in range(k+1):
            a=math.pi*j/k                  # 0..pi : one gunwale to the other through the keel
            y=math.cos(a)*w; z=z0-math.sin(a)*d
            ring.append(bm.verts.new((x,y,z)))
        rings.append(ring)
    for i in range(n):
        for j in range(k):
            bm.faces.new((rings[i][j],rings[i+1][j],rings[i+1][j+1],rings[i][j+1]))
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=0.05
    return o, rings
def gunwale(name, L=3.2, W=0.9, rise=0.35, n=24):
    """a thin painted band along the rim"""
    bm=bmesh.new(); top=[];bot=[]
    for side in (1,-1):
        pts=[]
        for i in range(n+1):
            t=i/n; x=(t-0.5)*L; w=max(0.02, math.sin(math.pi*t)**0.55)*W/2+0.012; z0=rise*(abs(t-0.5)*2)**2.2
            pts.append((bm.verts.new((x,side*w,z0+0.01)),bm.verts.new((x,side*w,z0-0.16))))
        for i in range(n): bm.faces.new((pts[i][0],pts[i+1][0],pts[i+1][1],pts[i][1]))
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=0.02
    return o
