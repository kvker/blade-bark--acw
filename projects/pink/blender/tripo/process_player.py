import bpy, sys, math, os, bmesh
from mathutils import Matrix, Vector
src = sys.argv[sys.argv.index('--')+1]
out = sys.argv[sys.argv.index('--')+2]
preview_prefix = sys.argv[sys.argv.index('--')+3] if len(sys.argv) > sys.argv.index('--')+3 else None

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
assert len(meshes) == 1, f"expected 1 mesh, got {len(meshes)}"
obj = meshes[0]
me = obj.data

# Blender (x,y,z) -> Cocos raw (x, z, -y); C maps Cocos -> Blender
C = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
C_inv = C.inverted()

def cocos_to_blender(v):
    return C @ Vector(v)

def blender_to_cocos(v):
    return C_inv @ Vector(v)

# raw mesh coords in Cocos space
cos = [blender_to_cocos(v.co) for v in me.vertices]
mins = Vector((min(v.x for v in cos), min(v.y for v in cos), min(v.z for v in cos)))
maxs = Vector((max(v.x for v in cos), max(v.y for v in cos), max(v.z for v in cos)))
print('RAW bbox cocos', tuple(round(x,3) for x in mins), tuple(round(x,3) for x in maxs))
# transform in Cocos: rotate Y -90 (front +X -> +Z), mirror X, scale, center X/Z, bottom Y=0
S = 1.45
rot_y = Matrix.Rotation(math.radians(-90), 4, 'Y')
mirror = Matrix.Diagonal((-1, 1, 1, 1))
scale = Matrix.Diagonal((S, S, S, 1))
M_c = scale @ mirror @ rot_y
# transform bbox corners to compute translation
corners = [Vector((x,y,z)) for x in (mins.x,maxs.x) for y in (mins.y,maxs.y) for z in (mins.z,maxs.z)]
tc = [M_c @ c for c in corners]
minx=min(c.x for c in tc); maxx=max(c.x for c in tc)
miny=min(c.y for c in tc); maxy=max(c.y for c in tc)
minz=min(c.z for c in tc); maxz=max(c.z for c in tc)
T_c = Matrix.Translation(Vector((-(minx+maxx)/2, -miny, -(minz+maxz)/2)))
M_total_c = T_c @ M_c
M_b = C @ M_total_c @ C_inv
print('FINAL bbox cocos size', round(maxx-minx,3), round(maxy-miny,3), round(maxz-minz,3))
# apply to mesh vertices
me.transform(M_b)
# mirror flips winding; reverse faces to keep outward normals
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(me); bm.free()
me.update()
# clear parent/object transforms
obj.matrix_world = Matrix.Identity(4)
obj.parent = None
bpy.context.view_layer.update()

# resize textures and set format
for img in bpy.data.images:
    print('IMG before', img.name, tuple(img.size), img.file_format)
    name = img.name.lower()
    if img.size[0] == 0: continue
    if 'basecolor' in name:
        size = 1024
    elif 'normal' in name:
        size = 1024
    else:
        size = 512
    if img.size[0] > size:
        img.scale(size, size)
    img.file_format = 'JPEG'
    # try set quality? exporter option later
    print('IMG after', img.name, tuple(img.size), img.file_format)

# make sure material is double-sided? Tripo retopo had doubleSided true; keep
# export
bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=True, export_apply=True,
    export_yup=True, export_cameras=False, export_lights=False, export_extras=False,
    export_image_format='JPEG', export_jpeg_quality=88, export_texcoords=True,
    export_normals=True, export_tangents=True, export_materials='EXPORT',
    export_attributes=False,
)
print('EXPORTED', out, os.path.getsize(out))

if preview_prefix:
    scene = bpy.context.scene
    world = bpy.data.worlds.new('W') if not scene.world else scene.world
    scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg: bg.inputs[0].default_value=(0.06,0.07,0.12,1); bg.inputs[1].default_value=0.7
    for pos, e in (((3,-4,5), 700), ((-4,-1,3), 250), ((0,4,4), 350)):
        ld=bpy.data.lights.new('L','AREA'); ld.energy=e; ld.size=4
        lo=bpy.data.objects.new('L',ld); scene.collection.objects.link(lo); lo.location=Vector(pos)
        lo.rotation_euler=(Vector((0,0,0.6))-lo.location).to_track_quat('-Z','Y').to_euler()
    camd=bpy.data.cameras.new('C'); cam=bpy.data.objects.new('C',camd); scene.collection.objects.link(cam)
    camd.type='ORTHO'; camd.ortho_scale=2.3
    scene.camera=cam; scene.render.resolution_x=512; scene.render.resolution_y=512
    scene.render.engine='BLENDER_EEVEE'
    # after transform, model bottom at z=0, height ~1.21, width 1.45; center at z~0.6, y(depth)=0
    views = {
        'game_back': Vector((0, 5, 0.7)),      # Blender +Y = Cocos -Z (back)
        'front': Vector((0, -5, 0.7)),
        'left_iso': Vector((-3.2, 3.8, 2.0)),
        'right_iso': Vector((3.2, 3.8, 2.0)),
    }
    for name, pos in views.items():
        cam.location=pos
        cam.rotation_euler=(Vector((0,0,0.6))-pos).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=f"{preview_prefix}_{name}.png"
        bpy.ops.render.render(write_still=True)
