"""给 Tripo 导出的整体网格绑定轻量骨架并导出带蒙皮的 GLB。

用法（Blender 后台）：
  Blender --background --python blender/tripo/rig_models.py -- player <src.glb> <out.glb>
  Blender --background --python blender/tripo/rig_models.py -- enemy  <src.glb> <out.glb>

骨骼命名与代码契约（assets/scripts/render/tripoModel.ts）：
  玩家：body / head / armDagger / armShield
  敌人：body / head / armR / armL / cape
全部骨骼竖直 +Y、roll=0，因此在 Cocos 中骨骼节点局部轴与世界轴同向，
代码直接按 X（前后俯仰）/ Y（扭转）/ Z（左右摆动）旋转。
"""
import bpy, sys, math, os, json
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--')+1:]
mode, src, out = argv[0], argv[1], argv[2]

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
assert len(meshes) == 1, f'meshes {len(meshes)}'
mesh = meshes[0]
# ensure object transforms applied to mesh data? keep matrix; parent armature at origin
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
# apply transforms if any
if any(abs(v) > 1e-6 for v in mesh.location) or any(abs(s-1) > 1e-6 for s in mesh.scale) or any(abs(r) > 1e-6 for r in mesh.rotation_euler):
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def cocos_to_blender(v):
    # Cocos (x,y,z) -> Blender (x,-z,y)
    return Vector((v[0], -v[2], v[1]))

def blender_to_cocos(v):
    return (v.x, v.z, -v.y)

# ---- build components on mesh vertices
me = mesh.data
n = len(me.vertices)
parent = list(range(n))
def find(a):
    while parent[a] != a:
        parent[a] = parent[parent[a]]; a = parent[a]
    return a
def union(a, b):
    ra, rb = find(a), find(b)
    if ra != rb: parent[rb] = ra
for e in me.edges:
    union(e.vertices[0], e.vertices[1])
comps = {}
for i in range(n):
    comps.setdefault(find(i), []).append(i)

# vertex coords in Cocos space
co = [blender_to_cocos(me.vertices[i].co) for i in range(n)]
comp_info = []
for root, idxs in comps.items():
    xs = [co[i][0] for i in idxs]; ys = [co[i][1] for i in idxs]; zs = [co[i][2] for i in idxs]
    comp_info.append({
        'root': root, 'idxs': idxs,
        'cx': sum(xs)/len(xs), 'cy': sum(ys)/len(ys), 'cz': sum(zs)/len(zs),
        'xmin': min(xs), 'xmax': max(xs), 'ymin': min(ys), 'ymax': max(ys), 'zmin': min(zs), 'zmax': max(zs),
        'xspan': max(xs)-min(xs), 'yspan': max(ys)-min(ys), 'zspan': max(zs)-min(zs),
    })

def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)

# bone defs: name -> (parent, head_cocos, tail_cocos)
bone_defs = []
weights = [dict() for _ in range(n)]   # bone -> weight for sparse; for dog we compute smooth

if mode == 'player':
    bone_defs = [
        ('body', None, (0, 0.40, 0), (0, 0.55, 0)),
        ('armDagger', 'body', (0.39, 0.47, 0.08), (0.39, 0.62, 0.08)),
        ('armShield', 'body', (-0.39, 0.47, 0.08), (-0.39, 0.62, 0.08)),
        ('head', 'body', (0, 0.74, 0.12), (0, 0.89, 0.12)),
    ]
    for i, (x, y, z) in enumerate(co):
        wD = smoothstep(0.30, 0.44, x)
        wS = smoothstep(0.30, 0.44, -x)
        rem = max(0.0, 1.0 - wD - wS)
        wH = rem * smoothstep(0.76, 0.92, y) * (1.0 - smoothstep(0.22, 0.40, abs(x)))
        wB = max(0.0, rem - wH)
        d = {'body': wB, 'armDagger': wD, 'armShield': wS, 'head': wH}
        weights[i] = {k: v for k, v in d.items() if v > 1e-4}
else:
    bone_defs = [
        ('body', None, (0, 0.55, 0.0), (0, 0.70, 0.0)),
        ('head', 'body', (0, 1.22, 0.03), (0, 1.37, 0.03)),
        ('armR', 'body', (-0.26, 1.17, 0.06), (-0.26, 1.32, 0.06)),
        ('armL', 'body', (0.26, 1.17, 0.06), (0.26, 1.32, 0.06)),
        ('cape', 'body', (0, 1.16, -0.14), (0, 1.31, -0.14)),
    ]
    counts = {b[0]: 0 for b in bone_defs}
    for info in comp_info:
        cx, cy, cz = info['cx'], info['cy'], info['cz']
        name = 'body'
        # 头部/头发/獠牙：限制在躯干中线附近，避免把左侧高举的长剑（cx≈-0.7）误判为头
        if cy > 1.25 and abs(cx) < 0.25 and info['xspan'] < 0.6 and info['yspan'] < 0.78 and cz > -0.15:
            name = 'head'
        elif cx < -0.24 and cy > 0.75 and cz > -0.03 and info['xspan'] < 0.85 and info['zspan'] < 1.0:
            name = 'armR'
        elif cx > 0.24 and cy > 0.45 and cz > -0.03 and info['xspan'] < 0.85 and info['zspan'] < 1.0:
            name = 'armL'
        elif cz < -0.08:
            name = 'cape'
        counts[name] += len(info['idxs'])
        for i in info['idxs']:
            weights[i] = {name: 1.0}
    print('CLASS COUNTS', counts)

# create armature
arm_data = bpy.data.armatures.new('RigData')
arm = bpy.data.objects.new('Rig', arm_data)
bpy.context.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
ebs = {}
for name, parent_name, head_c, tail_c in bone_defs:
    eb = arm_data.edit_bones.new(name)
    eb.head = cocos_to_blender(head_c)
    eb.tail = cocos_to_blender(tail_c)
    eb.roll = 0.0
    eb.use_connect = False
    if parent_name:
        eb.parent = ebs[parent_name]
    ebs[name] = eb
bpy.ops.object.mode_set(mode='OBJECT')

# vertex groups
for name, _, _, _ in bone_defs:
    mesh.vertex_groups.new(name=name)
for i, d in enumerate(weights):
    total = sum(d.values())
    if total <= 1e-6:
        mesh.vertex_groups['body'].add([i], 1.0, 'REPLACE'); continue
    for name, w in d.items():
        if w > 1e-5:
            mesh.vertex_groups[name].add([i], w / total, 'REPLACE')

# modifier + parent
mod = mesh.modifiers.new('Armature', 'ARMATURE')
mod.object = arm
mod.use_vertex_groups = True
mod.use_bone_envelopes = False
mesh.parent = arm
mesh.matrix_parent_inverse = Matrix.Identity(4)

# export
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=True, export_apply=False,
    export_yup=True, export_skins=True, export_animations=False, export_morph=False,
    export_cameras=False, export_lights=False, export_extras=False,
    export_image_format='AUTO', export_texcoords=True, export_normals=True,
    export_tangents=True, export_materials='EXPORT', export_attributes=False,
)
print('RIGGED_EXPORTED', out, os.path.getsize(out))
