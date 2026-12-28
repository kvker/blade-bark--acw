"""
用 Blender 程序化建模《刀盾狗 · 暗夜拼刀》的 3D 角色模型（刀盾狗 / 吸血鬼），导出 glTF(.glb)。
运行：/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_models.py

- 坐标系：脚本内全部使用 Cocos 本地坐标（+X 右、+Y 上、+Z 前），导出时转换到 Blender/glTF 的 Y-up。
- 姿态动画仍由 Cocos 运行时脚本驱动，因此节点层级与名字与 render/player.ts、render/enemy.ts 保持一致。
- 材质名对应 palette.ts 的键；顶点色烘焙与 render/shading.ts 相同的面明暗。
- 每个 rig 节点下按材质合并网格，减少 draw call / 节点数量。
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
OUT_DIR = os.path.join(PROJECT, 'assets', 'resources', 'models')
PREVIEW_DIR = os.path.join(HERE, 'preview')

# ---------------------------------------------------------------- 色板与着色

PALETTE = {
    'fur': 0xc68a54,
    'furMid': 0xa96c3f,
    'furLight': 0xefd9a8,
    'furDark': 0x9a5f36,
    'earInner': 0xd9b79a,
    'dogNose': 0x262422,
    'dogEye': 0x1c1512,
    'tunic': 0x2c6e6a,
    'tunicDark': 0x1f4f4f,
    'leather': 0x6b4229,
    'leatherLight': 0x94603a,
    'leatherDark': 0x45291a,
    'brass': 0xf0b44c,
    'brassBright': 0xffdf8e,
    'steel': 0xdbe6f5,
    'steelShade': 0x8fa2bd,
    'scarf': 0xff6b3d,
    'scarfDark': 0xd94a26,
    'shieldWood': 0x8c5834,
    'shieldWoodDark': 0x63391f,
    'shieldFace': 0x8a8a8a,
    'shieldBack': 0x4a4640,
    'gold': 0xc2ad7a,
    'vampireSkin': 0xe4ebf8,
    'vampireSkinShade': 0xbcc8e0,
    'vampireHair': 0x12101d,
    'vampireSuit': 0x241a3d,
    'vampireSuitLight': 0x38295c,
    'vampireCape': 0x19112e,
    'vampireCapeLight': 0x2a1d4c,
    'vampireLining': 0x881a3a,
    'vampireRed': 0xff3b5c,
    'vampireRedDark': 0xb01f3e,
    'vampireFang': 0xfff7ea,
    'vampireBlade': 0xe9f0ff,
    'vampireGrip': 0x43142a,
    'fxGold': 0xffe2a0,
    'fxWhite': 0xffffff,
    'fxCrimson': 0xff4664,
    'fxCyan': 0xa8e4ff,
    'fxAmber': 0xffb347,
    'black': 0x05060c,
    'dogTongue': 0xe38a94,
}

def hex_rgb(h):
    return (((h >> 16) & 0xff) / 255.0, ((h >> 8) & 0xff) / 255.0, (h & 0xff) / 255.0)

def hex_srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

# Cocos -> Blender 坐标转换基底（Blender Z-up；x 相同，Cocos y -> Blender z，Cocos z -> Blender -y）
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
C_INV = C.inverted()

KEY = Vector((-0.45, 0.78, 0.52)).normalized()
FILL = Vector((0.68, 0.28, 0.48)).normalized()
RIM = Vector((0.12, 0.38, -0.82)).normalized()

def shade_for_normal(n):
    k = max(0.0, n.dot(KEY))
    f = max(0.0, n.dot(FILL))
    r = max(0.0, n.dot(RIM))
    return max(0.3, min(1.0, 0.40 + 0.56 * k + 0.24 * f + 0.16 * r))

def poly_normal(verts, face):
    # Newell 法，对非三角面也稳健
    nx = ny = nz = 0.0
    n = len(face)
    for i in range(n):
        a = verts[face[i]]
        b = verts[face[(i + 1) % n]]
        nx += (a[1] - b[1]) * (a[2] + b[2])
        ny += (a[2] - b[2]) * (a[0] + b[0])
        nz += (a[0] - b[0]) * (a[1] + b[1])
    v = Vector((nx, ny, nz))
    if v.length < 1e-9:
        return Vector((0, 0, 1))
    return v.normalized()

# ---------------------------------------------------------------- Blender 基础

def reset_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for block in list(coll):
            if block.users == 0:
                coll.remove(block)

_materials = {}

def get_material(name):
    if name in _materials:
        return _materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    r, g, b = hex_rgb(PALETTE.get(name, 0xcccccc))
    lin = tuple(hex_srgb_to_linear(c) for c in (r, g, b))
    bsdf = mat.node_tree.nodes.get('Principled BSDF') if mat.node_tree else None
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (lin[0], lin[1], lin[2], 1.0)
        bsdf.inputs['Roughness'].default_value = 0.72
    mat.diffuse_color = (r, g, b, 1.0)
    _materials[name] = mat
    return mat

# ---------------------------------------------------------------- 基础几何缓存

_base_cache = {}

def _read_and_remove(obj):
    me = obj.data
    verts = [v.co.copy() for v in me.vertices]
    faces = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(obj, do_unlink=True)
    if me.users == 0:
        bpy.data.meshes.remove(me)
    return verts, faces

def base_shape(kind, **params):
    """返回 Cocos 坐标系下的基础形状 (verts, faces)；Blender 原始中心/轴向已转换。"""
    key = (kind, tuple(sorted(params.items())))
    if key in _base_cache:
        return _base_cache[key]
    if kind == 'ico':
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=params.get('sub', 2), radius=0.5)
    elif kind == 'uv':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=params.get('seg', 12), ring_count=params.get('rings', 8), radius=0.5)
    elif kind == 'box':
        bpy.ops.mesh.primitive_cube_add(size=1.0)
    elif kind == 'cyl':
        bpy.ops.mesh.primitive_cylinder_add(vertices=params.get('seg', 12), radius=0.5, depth=1.0)
    elif kind == 'cone':
        bpy.ops.mesh.primitive_cone_add(vertices=params.get('seg', 10), radius1=0.5, radius2=params.get('r2', 0.0), depth=1.0)
    elif kind == 'torus':
        bpy.ops.mesh.primitive_torus_add(major_segments=params.get('mseg', 16), minor_segments=params.get('nseg', 6),
                                         major_radius=params.get('R', 0.5), minor_radius=params.get('r', 0.125))
    else:
        raise ValueError(kind)
    obj = bpy.context.active_object
    verts_b, faces = _read_and_remove(obj)
    # Blender -> Cocos 基底转换（行列式 +1 的旋转，保留绕序）
    verts_c = [C_INV @ v for v in verts_b]
    _base_cache[key] = (verts_c, faces)
    return verts_c, faces

# ---------------------------------------------------------------- 模型构建器

class Builder:
    def __init__(self, name):
        self.name = name
        self.rigs = {}
        self.rig_col = bpy.data.collections.new(name + '_Rig')
        bpy.context.scene.collection.children.link(self.rig_col)
        self.parts = {}  # (rig_name, mat) -> {'verts': [], 'faces': [], 'shades': []}
        self.part_count = 0

    def rig(self, name, parent=None, pos=(0, 0, 0)):
        obj = bpy.data.objects.new(name, None)
        obj.empty_display_size = 0.2
        self.rig_col.objects.link(obj)
        if parent is not None:
            obj.parent = self.rigs[parent]
            obj.matrix_parent_inverse = Matrix.Identity(4)
        obj.location = C @ Vector(pos)
        self.rigs[name] = obj
        return obj

    def _add_geom(self, rig_name, mat, verts, faces):
        g = self.parts.setdefault((rig_name, mat), {'verts': [], 'faces': [], 'shades': []})
        base = len(g['verts'])
        for v in verts:
            g['verts'].append((float(v[0]), float(v[1]), float(v[2])))
        for f in faces:
            # 计算 Cocos 局部面法线并烘焙明暗
            fn = [base + i for i in f]
            n = poly_normal(g['verts'], fn)
            g['shades'].append(shade_for_normal(n))
            g['faces'].append(tuple(fn))

    def add(self, rig_name, mat, kind, pos=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), **params):
        """添加基础形状；pos/scale/rot 均为 Cocos 本地坐标/弧度。"""
        if isinstance(scale, (int, float)):
            scale = (scale, scale, scale)
        base_v, base_f = base_shape(kind, **params)
        T = Matrix.Translation(Vector(pos))
        R = Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
        S = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        M = T @ R @ S
        verts_c = [M @ v for v in base_v]
        # 转到 Blender 局部坐标用于导出；明暗仍在 Cocos 坐标下计算
        self._add_geom_with_shade_cocos(rig_name, mat, verts_c, base_f)
        self.part_count += 1

    def _add_geom_with_shade_cocos(self, rig_name, mat, verts_c, faces):
        g = self.parts.setdefault((rig_name, mat), {'verts': [], 'faces': [], 'shades': []})
        base = len(g['verts'])
        for v in verts_c:
            g['verts'].append((float(v[0]), float(v[1]), float(v[2])))
        for f in faces:
            fn = [base + i for i in f]
            n = poly_normal(g['verts'], fn)
            g['shades'].append(shade_for_normal(n))
            # 顶点坐标转 Blender 局部空间
            g['faces'].append(tuple(fn))

    def add_raw(self, rig_name, mat, verts_c, faces):
        """直接添加 Cocos 本地坐标网格（顶点已是 rig 节点本地坐标）。"""
        for f in faces:
            # 校验/补全正确绕序由调用方保证
            pass
        self._add_geom_with_shade_cocos(rig_name, mat, [Vector(v) for v in verts_c], faces)
        self.part_count += 1

    def finalize(self):
        """为每个 (rig, material) 合并成一个网格对象，挂到对应 rig 节点下。"""
        result = {}
        for idx, ((rig_name, mat_name), g) in enumerate(self.parts.items()):
            me = bpy.data.meshes.new(f'm_{rig_name}_{mat_name}')
            verts_c = g['verts']
            verts_b = [C @ Vector(v) for v in verts_c]
            me.from_pydata(verts_b, [], g['faces'])
            me.update()
            # 顶点色
            attr = me.color_attributes.new(name='Col', type='BYTE_COLOR', domain='CORNER')
            for poly, sh in zip(me.polygons, g['shades']):
                poly.use_smooth = False
                for li in poly.loop_indices:
                    attr.data[li].color = (sh, sh, sh, 1.0)
            me.color_attributes.active_color_index = 0
            me.materials.append(get_material(mat_name))
            obj = bpy.data.objects.new(f'm_{rig_name}_{mat_name}', me)
            self.rig_col.objects.link(obj)
            obj.parent = self.rigs[rig_name]
            obj.matrix_parent_inverse = Matrix.Identity(4)
            obj.location = (0, 0, 0)
            obj.rotation_euler = (0, 0, 0)
            obj.scale = (1, 1, 1)
            result[(rig_name, mat_name)] = obj
        return result


# ---------------------------------------------------------------- 自定义网格工具

def qbez(p0, p1, p2, n):
    out = []
    for i in range(1, n + 1):
        t = i / n
        u = 1 - t
        out.append((u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
                    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]))
    return out

def signed_area(poly):
    s = 0.0
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        s += a[0] * b[1] - b[0] * a[1]
    return s * 0.5

def ccw(poly):
    return poly if signed_area(poly) >= 0 else list(reversed(poly))

def heater_points(hw=0.31, top=0.35, bot=-0.43):
    h = top - bot
    r = hw * 0.35
    pts = [(0.0, bot)]
    pts += qbez((0.0, bot), (hw * 0.52, top - h * 0.84), (hw, top - h * 0.68), 4)
    pts += qbez((hw, top - h * 0.68), (hw, top - h * 0.56), (hw, top - h * 0.42), 2)
    pts += [(hw, top - r)]
    pts += qbez((hw, top - r), (hw, top), (hw - r, top), 2)
    pts += qbez((hw - r, top), (0.0, top), (-hw + r, top), 4)
    pts += qbez((-hw + r, top), (-hw, top), (-hw, top - r), 2)
    pts += [(-hw, top - h * 0.42)]
    pts += qbez((-hw, top - h * 0.42), (-hw, top - h * 0.56), (-hw, top - h * 0.68), 2)
    pts += qbez((-hw, top - h * 0.68), (-hw * 0.52, top - h * 0.84), (0.0, bot), 4)
    return ccw(pts[:-1])

def star_points(long=0.215, short=0.125, inner=0.055):
    pts = []
    for i in range(16):
        ang = math.pi / 2 - i * math.pi / 8
        if i % 2 == 1:
            r = inner
        else:
            r = long if (i // 2) % 2 == 0 else short
        pts.append((math.cos(ang) * r, math.sin(ang) * r))
    return ccw(pts)

def prism_from_poly(poly, z0, z1, mat_front, mat_back, mat_side=None, front_scale=1.0, center=None):
    """把 XY 平面多边形沿 Z 挤出，返回 [(mat, verts, faces)]（相对坐标）。"""
    poly = ccw(poly)
    n = len(poly)
    if center is None:
        cx = sum(p[0] for p in poly) / n
        cy = sum(p[1] for p in poly) / n
    else:
        cx, cy = center
    parts = []
    # front (+Z) fan
    fv = [(p[0] - cx) * front_scale + cx for p in poly], [(p[1] - cy) * front_scale + cy for p in poly]
    fverts = [(cx, cy, z1)] + [(fv[0][i], fv[1][i], z1) for i in range(n)]
    ffaces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    parts.append((mat_front, fverts, ffaces))
    # back (-Z) fan reversed winding
    bverts = [(cx, cy, z0)] + [(fv[0][i], fv[1][i], z0) for i in range(n)]
    bfaces = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    parts.append((mat_back, bverts, bfaces))
    # side walls
    side_v = []
    side_f = []
    for i in range(n):
        j = (i + 1) % n
        base = len(side_v)
        side_v += [(fv[0][i], fv[1][i], z1), (fv[0][j], fv[1][j], z1),
                   (fv[0][j], fv[1][j], z0), (fv[0][i], fv[1][i], z0)]
        side_f += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
    parts.append((mat_side or mat_back, side_v, side_f))
    return parts

def offset_parts(parts, dx=0, dy=0, dz=0):
    out = []
    for mat, verts, faces in parts:
        out.append((mat, [(v[0] + dx, v[1] + dy, v[2] + dz) for v in verts], faces))
    return out


# ================================================================ 刀盾狗

def build_dog():
    b = Builder('dog')
    # rig 结构与 render/player.ts 完全一致
    b.rig('Rig')
    b.rig('Hip', 'Rig', (0, 0.46, 0))
    b.rig('LegL', 'Hip', (0.2, -0.11, 0.03))
    b.rig('LegR', 'Hip', (-0.2, -0.11, 0.03))
    b.rig('Body', 'Hip', (0, 0.08, 0))
    b.rig('Head', 'Body', (0, 0.48, 0.15))
    b.rig('EarL', 'Head', (0.16, 0.225, 0))
    b.rig('EarR', 'Head', (-0.16, 0.225, 0))
    b.rig('Tail', 'Body', (0, 0, -0.34))
    b.rig('TailMid', 'Tail', (0, 0, 0))
    b.rig('ShoulderShield', 'Body', (-0.35, 0.37, 0.05))
    b.rig('ForearmShield', 'ShoulderShield', (0, -0.155, 0))
    b.rig('Shield', 'ForearmShield', (-0.06, -0.2, 0.08))
    b.rig('ShoulderBlade', 'Body', (0.35, 0.37, 0.05))
    b.rig('ForearmBlade', 'ShoulderBlade', (0, -0.15, 0))
    b.rig('WristBlade', 'ForearmBlade', (0, -0.12, 0))

    # ---------------- 腿与脚掌
    for side, leg in ((1, 'LegL'), (-1, 'LegR')):
        b.add(leg, 'fur', 'ico', pos=(0, -0.09, 0.0), scale=(0.23, 0.25, 0.24), sub=2)
        b.add(leg, 'furMid', 'ico', pos=(0, -0.19, 0.02), scale=(0.205, 0.15, 0.215), sub=1)
        b.add(leg, 'furLight', 'ico', pos=(0, -0.25, 0.055), scale=(0.245, 0.145, 0.29), sub=2)
        # 三颗脚趾与爪尖
        for tx, tz, ts in ((0.0, 0.185, 0.105), (0.085, 0.16, 0.092), (-0.085, 0.16, 0.092)):
            b.add(leg, 'furLight', 'ico', pos=(tx, -0.282, tz), scale=(ts, 0.085, ts * 0.95), sub=1)
        for tx in (0.0, 0.075, -0.075):
            b.add(leg, 'dogNose', 'cone', pos=(tx, -0.286, 0.235), scale=(0.04, 0.055, 0.04), rot=(math.radians(70), 0, 0), seg=6)

    # ---------------- 躯干（土豆身材 + 背毛层次）
    body = 'Body'
    b.add(body, 'fur', 'ico', pos=(0, 0.16, -0.02), scale=(0.86, 0.78, 0.82), sub=3)
    b.add(body, 'furLight', 'ico', pos=(0, 0.04, 0.15), scale=(0.63, 0.55, 0.6), sub=2)
    b.add(body, 'furLight', 'ico', pos=(0, 0.29, 0.26), scale=(0.42, 0.36, 0.31), sub=2)
    # 背部深色毛斑与肩背浅色毛簇
    b.add(body, 'furMid', 'ico', pos=(0, 0.25, -0.28), scale=(0.62, 0.46, 0.25), sub=2)
    b.add(body, 'furDark', 'ico', pos=(0, 0.35, -0.31), scale=(0.38, 0.24, 0.16), sub=2)
    b.add(body, 'furMid', 'ico', pos=(0, 0.02, -0.37), scale=(0.34, 0.22, 0.14), sub=1)
    # 肩部毛领
    for side in (1, -1):
        b.add(body, 'furMid', 'ico', pos=(side * 0.31, 0.39, -0.02), scale=(0.25, 0.2, 0.26), sub=2)
        b.add(body, 'furLight', 'ico', pos=(side * 0.2, 0.29, 0.3), scale=(0.2, 0.17, 0.15), sub=1)
    # 小披肩/围巾（保留原版橙色点缀，更立体）
    b.add(body, 'scarf', 'torus', pos=(0, 0.42, 0.02), scale=(0.46, 0.46, 0.46), rot=(math.radians(90), 0, 0), R=0.5, r=0.1, mseg=14, nseg=6)
    b.add(body, 'scarfDark', 'ico', pos=(0.12, 0.36, 0.34), scale=(0.11, 0.2, 0.08), rot=(0.25, 0, 0.25), sub=1)

    # ---------------- 头部
    head = 'Head'
    b.add(head, 'fur', 'ico', pos=(0, 0.07, 0), scale=(0.56, 0.49, 0.53), sub=3)
    # 后脑与头顶深色毛
    b.add(head, 'furMid', 'ico', pos=(0, 0.19, -0.16), scale=(0.46, 0.34, 0.34), sub=2)
    # 脸颊 / 口鼻奶油色
    b.add(head, 'furLight', 'ico', pos=(0, -0.012, 0.105), scale=(0.38, 0.25, 0.34), sub=2)
    for side in (1, -1):
        b.add(head, 'furLight', 'ico', pos=(side * 0.185, 0.045, 0.085), scale=(0.2, 0.185, 0.185), sub=2)
        # 脸颊小绒毛
        b.add(head, 'furLight', 'cone', pos=(side * 0.255, 0.01, 0.08), scale=(0.09, 0.14, 0.08), rot=(0, 0, side * -1.05), seg=6)
    b.add(head, 'furLight', 'ico', pos=(0, 0.03, 0.215), scale=(0.25, 0.19, 0.24), sub=2)
    b.add(head, 'furLight', 'ico', pos=(0, -0.065, 0.185), scale=(0.2, 0.11, 0.18), sub=2)
    b.add(head, 'dogNose', 'ico', pos=(0, 0.085, 0.318), scale=(0.125, 0.09, 0.105), sub=2)
    b.add(head, 'fxWhite', 'ico', pos=(0.03, 0.11, 0.36), scale=(0.03, 0.025, 0.025), sub=1)
    b.add(head, 'dogNose', 'box', pos=(0, -0.005, 0.305), scale=(0.085, 0.018, 0.02), rot=(0.18, 0, 0))
    b.add(head, 'dogTongue', 'ico', pos=(0, -0.04, 0.29), scale=(0.065, 0.06, 0.05), sub=1)
    # 眼睛、眉毛、腮红
    for side in (1, -1):
        b.add(head, 'dogEye', 'uv', pos=(side * 0.105, 0.145, 0.212), scale=(0.072, 0.082, 0.045), seg=10, rings=6)
        b.add(head, 'fxWhite', 'ico', pos=(side * 0.105 + 0.015, 0.158, 0.238), scale=(0.024, 0.024, 0.022), sub=1)
        b.add(head, 'furLight', 'ico', pos=(side * 0.09, 0.222, 0.192), scale=(0.082, 0.052, 0.036), rot=(0, 0, side * -0.25), sub=1)
        b.add(head, 'scarf', 'ico', pos=(side * 0.225, 0.025, 0.13), scale=(0.065, 0.038, 0.03), sub=1)
    # 头顶呆毛
    for tx, ty, tz, rz, sc in ((-0.055, 0.35, 0.08, 0.42, (0.09, 0.12, 0.09)), (0.0, 0.375, 0.04, 0.0, (0.095, 0.145, 0.095)),
                               (0.06, 0.35, 0.07, -0.45, (0.09, 0.12, 0.09)), (0.02, 0.32, -0.05, -0.15, (0.08, 0.1, 0.08))):
        b.add(head, 'furMid', 'cone', pos=(tx, ty, tz), scale=sc, rot=(-0.25, 0, rz), seg=7)

    # ---------------- 柴犬耳朵（自定义立体耳廓）
    def add_ear(rig_name, side):
        steps = 12
        wmax = 0.15
        height = 0.34
        def half_w(t):
            return wmax * (0.7 + 0.34 * math.sin(math.pi * t)) * (1.0 - t ** 2.1)
        pts = []
        for i in range(steps + 1):
            t = i / steps
            pts.append((half_w(t), height * t))
        for i in range(steps, -1, -1):
            t = i / steps
            pts.append((-half_w(t), height * t))
        pts = ccw(pts)
        cx, cy = 0.0, height * 0.4
        n = len(pts)
        th = 0.105
        front = [(cx, cy, th)] + [(p[0], p[1], 0.006) for p in pts]
        ffaces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
        back = [(cx, cy, -th)] + [(p[0], p[1], -0.006) for p in pts]
        bfaces = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
        sides, sfaces = [], []
        for i in range(n):
            j = (i + 1) % n
            base = len(sides)
            sides += [(pts[i][0], pts[i][1], 0.006), (pts[j][0], pts[j][1], 0.006),
                      (pts[j][0], pts[j][1], -0.006), (pts[i][0], pts[i][1], -0.006)]
            sfaces += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
        b.add_raw(rig_name, 'fur', front + back, ffaces + bfaces)
        b.add_raw(rig_name, 'furMid', sides, sfaces)
        # 内耳
        inner = []
        ih = 0.25
        for i in range(steps + 1):
            t = i / steps
            inner.append((half_w(t) * 0.62, 0.035 + ih * t))
        for i in range(steps, -1, -1):
            t = i / steps
            inner.append((-half_w(t) * 0.62, 0.035 + ih * t))
        inner = ccw(inner)
        icx, icy = 0.0, 0.035 + ih * 0.42
        iz = 0.056
        v = [(icx, icy, iz + 0.03)] + [(p[0], p[1], iz) for p in inner]
        f = [(0, 1 + i, 1 + (i + 1) % len(inner)) for i in range(len(inner))]
        b.add_raw(rig_name, 'earInner', v, f)
    add_ear('EarL', 1)
    add_ear('EarR', -1)

    # ---------------- 尾巴（卷尾 + TailMid 动效层）
    b.add('Tail', 'fur', 'ico', pos=(0, 0.12, -0.03), scale=(0.28, 0.26, 0.28), sub=2)
    b.add('Tail', 'furMid', 'ico', pos=(0, 0.06, -0.09), scale=(0.23, 0.2, 0.23), sub=1)
    b.add('TailMid', 'furMid', 'ico', pos=(0, 0.2, -0.1), scale=(0.24, 0.22, 0.24), sub=2)
    b.add('TailMid', 'furLight', 'ico', pos=(0, 0.3, -0.04), scale=(0.175, 0.17, 0.175), sub=2)
    b.add('TailMid', 'furLight', 'cone', pos=(0, 0.38, 0.02), scale=(0.11, 0.14, 0.11), rot=(0.5, 0, 0), seg=7)

    # ---------------- 手臂（肩、上臂、前臂、手掌）
    for side, rig_sh, rig_fore in ((-1, 'ShoulderShield', 'ForearmShield'), (1, 'ShoulderBlade', 'ForearmBlade')):
        b.add(rig_sh, 'fur', 'ico', pos=(0, 0, 0), scale=(0.25, 0.25, 0.25), sub=2)
        b.add(rig_sh, 'furMid', 'ico', pos=(0, 0.015, 0), scale=(0.195, 0.17, 0.195), sub=1)
        b.add(rig_sh, 'fur', 'ico', pos=(0, -0.085, 0), scale=(0.175, 0.16, 0.175), sub=1)
        b.add(rig_fore, 'fur', 'ico', pos=(0, -0.05, 0), scale=(0.16, 0.135, 0.16), sub=1)
        b.add(rig_fore, 'furLight', 'ico', pos=(0, -0.135, 0.005), scale=(0.195, 0.19, 0.195), sub=2)
        # 手指/爪尖
        for k, fx in enumerate((-0.06, 0.0, 0.06)):
            b.add(rig_fore, 'furLight', 'ico', pos=(fx, -0.2, 0.035), scale=(0.07, 0.075, 0.07), sub=1)
            b.add(rig_fore, 'dogNose', 'cone', pos=(fx, -0.245, 0.06), scale=(0.03, 0.05, 0.03), rot=(0.3, 0, 0), seg=6)

    # ---------------- 盾牌（曲面鸢形盾 + 金边 + 八角星 + 背面皮带）
    def build_shield():
        rig = 'Shield'
        poly = heater_points(0.31, 0.35, -0.43)
        n = len(poly)
        cx, cy = 0.0, -0.04
        # 前表面同心环参数（局部 xy，z 曲面）
        def scale_poly(s):
            return [(cx + (p[0] - cx) * s, cy + (p[1] - cy) * s) for p in poly]
        def zf(r):
            # 中心向外鼓起的曲面（r=0..1）
            return 0.055 + 0.045 * (1 - r * r)
        # 金边：外沿到内沿的环（稍凸出）
        inner_s = 0.84
        rings = [1.0, 0.9, inner_s]
        # 侧壁（金边厚度：从外沿 zf(1) 到背面）
        O = scale_poly(1.0)
        # 外沿金边环带：ring0(外沿) -> ring1(0.9) 在较高 z，ring2(0.84) 在面 z
        def add_surface_ring(pa, pb):
            verts = []
            faces = []
            for i in range(n):
                j = (i + 1) % n
                a0, a1 = pa(i), pa(j)
                b0, b1 = pb(i), pb(j)
                base = len(verts)
                verts += [a0, a1, b1, b0]
                faces += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
            return verts, faces
        z_outer = zf(1.0) + 0.012
        z_mid = zf(0.9) + 0.012
        z_in = zf(inner_s)
        # 金边顶面（两条带）
        ring_pts = {
            'o': [(p[0], p[1], z_outer) for p in O],
            'm': [(p[0], p[1], z_mid) for p in scale_poly(0.9)],
            'i': [(p[0], p[1], z_in) for p in scale_poly(inner_s)],
        }
        for (k0, k1, mat) in (('o', 'm', 'brass'), ('m', 'i', 'brass')):
            verts = []
            faces = []
            A, B = ring_pts[k0], ring_pts[k1]
            for i in range(n):
                j = (i + 1) % n
                base = len(verts)
                verts += [A[i], A[j], B[j], B[i]]
                faces += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
            # 向外倾斜的边缘需要正确绕序；A 在外圈，CCW 时应 (a_i, b_i, b_j) 法线朝 +Z
            faces = [(base, base + 3, base + 2, base + 1) for base in range(0, len(verts), 4)]
            faces = [tuple(f) for f in faces]
            # 上面刚才绕序反了，重新构造
            faces = []
            for i in range(n):
                j = (i + 1) % n
                base = i * 4
                # a_i -> a_j -> b_j -> b_i 在逆时针 XY 上？a_i,a_j 沿轮廓 CCW，b_i 在内侧
                # 法线 = (a_j-a_i) x (b_i-a_i)；对于 CCW 外轮廓，这指向 +Z 相反；用反向
                faces.append((base, base + 3, base + 2))
                faces.append((base, base + 2, base + 1))
            b.add_raw(rig, mat, verts, faces)
        # 面板：中心 -> 内圈 S -> 外圈 F 的同心环（灰色金属）
        F = ring_pts['i']
        S = scale_poly(0.46)
        zs = zf(0.46)
        verts = [(cx, cy, zf(0))] + [tuple(p) for p in F]
        base_s = len(verts)
        for p in S:
            verts.append((p[0], p[1], zs))
        faces = []
        for i in range(n):
            j = (i + 1) % n
            faces.append((0, base_s + i, base_s + j))          # center -> S
            faces.append((base_s + i, 1 + i, 1 + j))           # S -> F
            faces.append((base_s + i, 1 + j, base_s + j))
        b.add_raw(rig, 'shieldFace', verts, faces)
        # 盾牌侧壁（外轮廓厚度）
        z_edge = z_outer
        z_back = -0.045
        verts = []
        faces = []
        for i in range(n):
            j = (i + 1) % n
            a, b_ = O[i], O[j]
            base = len(verts)
            verts += [(a[0], a[1], z_edge), (b_[0], b_[1], z_edge), (b_[0], b_[1], z_back), (a[0], a[1], z_back)]
            faces += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
        b.add_raw(rig, 'brass', verts, faces)
        # 背板（深色金属/木背 + 凹面）
        Bp = scale_poly(1.0)
        verts = [(cx, cy, z_back - 0.025)] + [(p[0], p[1], z_back) for p in Bp]
        faces = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
        b.add_raw(rig, 'shieldBack', verts, faces)
        # 背板上的皮带、握把、铆钉
        for yy in (0.09, -0.09):
            b.add(rig, 'leatherDark', 'box', pos=(0, yy - 0.04, -0.075), scale=(0.38, 0.06, 0.026), rot=(0, 0, 0))
            for sx in (-0.16, 0.16):
                b.add(rig, 'brass', 'ico', pos=(sx, yy - 0.04, -0.092), scale=(0.035, 0.035, 0.02), sub=1)
        b.add(rig, 'leather', 'box', pos=(0, -0.04, -0.095), scale=(0.065, 0.27, 0.035))
        b.add(rig, 'leatherDark', 'box', pos=(0, -0.04, -0.115), scale=(0.04, 0.18, 0.024))
        # 八角星徽（凸起，双层）
        star = star_points(0.225, 0.135, 0.06)
        parts = prism_from_poly(star, 0.0, 0.03, 'brass', 'brass', 'gold')
        parts = offset_parts(parts, 0, -0.04, zf(0) + 0.012)
        for mat, v, f in parts:
            b.add_raw(rig, mat, v, f)
        star2 = star_points(0.12, 0.072, 0.032)
        parts = prism_from_poly(star2, 0.0, 0.018, 'brassBright', 'brass', 'gold')
        parts = offset_parts(parts, 0, -0.04, zf(0) + 0.042)
        for mat, v, f in parts:
            b.add_raw(rig, mat, v, f)
        # 中心圆钉
        b.add(rig, 'brass', 'ico', pos=(0, -0.04, zf(0) + 0.065), scale=(0.075, 0.075, 0.05), sub=2)
        b.add(rig, 'brassBright', 'ico', pos=(-0.018, -0.028, zf(0) + 0.105), scale=(0.022, 0.022, 0.02), sub=1)
        # 四角铆钉
        for rx, ry in ((0.245, 0.29), (-0.245, 0.29), (0.2, -0.22), (-0.2, -0.22)):
            b.add(rig, 'gold', 'ico', pos=(rx, ry - 0.04, zf(0.75) + 0.012), scale=(0.028, 0.028, 0.02), sub=1)
    build_shield()

    # ---------------- 短刀（皮柄 + 黄铜护手 + 叶形宽刃）
    rig = 'WristBlade'
    b.add(rig, 'leatherDark', 'cyl', pos=(0, 0.005, 0), scale=(0.082, 0.155, 0.082), seg=10)
    for yy in (-0.03, 0.01, 0.05):
        b.add(rig, 'leather', 'cyl', pos=(0, yy, 0), scale=(0.092, 0.02, 0.092), seg=10)
    b.add(rig, 'brass', 'ico', pos=(0, 0.095, 0), scale=(0.095, 0.08, 0.095), sub=2)
    b.add(rig, 'brassBright', 'ico', pos=(0, 0.095, 0.06), scale=(0.03, 0.03, 0.02), sub=1)
    b.add(rig, 'brass', 'box', pos=(0, -0.075, 0), scale=(0.165, 0.036, 0.07))
    b.add(rig, 'gold', 'box', pos=(0, -0.075, 0), scale=(0.19, 0.022, 0.045))
    # 刀身：带中脊的叶形刀
    wy = [0.0, -0.1, -0.22, -0.34, -0.45, -0.54, -0.60, -0.645]
    ww = [0.045, 0.07, 0.095, 0.086, 0.066, 0.045, 0.032, 0.0]
    ridge = 0.028
    verts = []
    faces = []
    # 生成左右边缘与中脊点
    def blade_mesh():
        vs = []
        # 每段：中线前(+z ridge)、中线后(-z ridge)、左缘、右缘
        rings = []
        for y, w in zip(wy, ww):
            yi = y - 0.09
            rings.append({
                'c': (0.0, yi, ridge * 0.5), 'b': (0.0, yi, -ridge * 0.5),
                'l': (-w, yi, 0.0), 'r': (w, yi, 0.0),
            })
        fs = []
        # 前侧左右面、后侧左右面
        for k in range(len(rings) - 1):
            a, bn = rings[k], rings[k + 1]
            # front (+z)
            for side in ('l', 'r'):
                p0 = a['c']; p1 = a[side]; p2 = bn[side]; p3 = bn['c']
                base = len(vs)
                vs += [p0, p1, p2, p3] if side == 'r' else [p0, p3, p2, p1]
                fs += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
            # back (-z)
            for side in ('l', 'r'):
                p0 = a['b']; p1 = a[side]; p2 = bn[side]; p3 = bn['b']
                base = len(vs)
                vs += [p0, p1, p2, p3] if side == 'l' else [p0, p3, p2, p1]
                fs += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
        return vs, fs
    bv, bf = blade_mesh()
    b.add_raw(rig, 'steel', bv, bf)
    # 刀身中脊亮线（铜色细条）
    b.add(rig, 'brass', 'box', pos=(0, -0.3, 0.018), scale=(0.012, 0.34, 0.02))
    # 刀尖高光
    b.add(rig, 'steelShade', 'box', pos=(0, -0.12, 0.02), scale=(0.05, 0.02, 0.03))

    return b


# ================================================================ 吸血鬼

def build_vampire():
    b = Builder('vampire')
    b.rig('Rig')
    b.rig('LegL', 'Rig', (0.105, 0.82, 0))
    b.rig('LegR', 'Rig', (-0.105, 0.82, 0))
    b.rig('Body', 'Rig', (0, 0.84, 0))
    b.rig('Head', 'Body', (0, 0.56, 0.02))
    b.rig('Collar', 'Body', (0, 0, -0.02))
    b.rig('Cape', 'Body', (0, 0.46, -0.07))
    b.rig('ShoulderR', 'Body', (-0.225, 0.42, 0))
    b.rig('ForearmR', 'ShoulderR', (0, -0.175, 0))
    b.rig('WristR', 'ForearmR', (0, -0.16, 0))
    b.rig('BladeTip', 'WristR', (0, -1.085, 0))
    b.rig('ShoulderL', 'Body', (0.225, 0.42, 0))
    b.rig('ForearmL', 'ShoulderL', (0, -0.175, 0))
    b.rig('HandL', 'ForearmL', (0, -0.17, 0))

    # ---------------- 腿与尖头靴
    for side, leg in ((1, 'LegL'), (-1, 'LegR')):
        b.add(leg, 'vampireSuit', 'cyl', pos=(0, -0.24, 0), scale=(0.135, 0.46, 0.135), seg=10)
        b.add(leg, 'vampireSuitLight', 'cyl', pos=(0, -0.08, 0), scale=(0.15, 0.12, 0.15), seg=10)
        b.add(leg, 'vampireSuit', 'ico', pos=(0, -0.16, 0.015), scale=(0.155, 0.2, 0.16), sub=1)
        b.add(leg, 'black', 'cyl', pos=(0, -0.58, 0), scale=(0.155, 0.26, 0.155), seg=10)
        b.add(leg, 'black', 'uv', pos=(0, -0.71, 0.07), scale=(0.15, 0.22, 0.28), seg=12, rings=8)
        b.add(leg, 'black', 'cone', pos=(0, -0.76, 0.24), scale=(0.13, 0.34, 0.11), rot=(math.radians(82), 0, 0), seg=8)
        b.add(leg, 'vampireSuitLight', 'torus', pos=(0, -0.47, 0), scale=(0.34, 0.34, 0.34), rot=(math.radians(90), 0, 0), R=0.5, r=0.08, mseg=10, nseg=4)
        b.add(leg, 'brass', 'box', pos=(side * 0.14, -0.5, 0.03), scale=(0.035, 0.045, 0.07))

    # ---------------- 躯干 / 燕尾服
    body = 'Body'
    # 下摆/裤腰
    b.add(body, 'vampireSuit', 'cyl', pos=(0, 0.03, 0), scale=(0.34, 0.2, 0.28), seg=12)
    b.add(body, 'black', 'cyl', pos=(0, 0.02, 0), scale=(0.36, 0.06, 0.31), seg=12)
    b.add(body, 'brass', 'box', pos=(0, 0.02, 0.158), scale=(0.075, 0.065, 0.025))
    # 燕尾（身体两侧向后下垂）
    for side in (-1, 1):
        b.add(body, 'vampireSuit', 'cone', pos=(side * 0.13, -0.26, -0.11), scale=(0.25, 0.62, 0.12), rot=(math.radians(8), 0, side * -0.12), seg=6)
        b.add(body, 'vampireLining', 'cone', pos=(side * 0.13, -0.27, -0.085), scale=(0.19, 0.56, 0.06), rot=(math.radians(8), 0, side * -0.12), seg=6)
    # 胸部主体
    b.add(body, 'vampireSuit', 'cyl', pos=(0, 0.27, 0), scale=(0.35, 0.5, 0.29), seg=12)
    b.add(body, 'vampireSuit', 'ico', pos=(0, 0.46, 0), scale=(0.4, 0.24, 0.3), sub=2)
    # 白衬衫 V 区 + 马甲
    b.add(body, 'vampireFang', 'cone', pos=(0, 0.33, 0.142), scale=(0.2, 0.42, 0.06), rot=(0, 0, 0), seg=4)
    b.add(body, 'vampireRedDark', 'box', pos=(0, 0.25, 0.14), scale=(0.14, 0.26, 0.035))
    for yy in (0.35, 0.27, 0.19):
        b.add(body, 'brass', 'ico', pos=(0, yy, 0.165), scale=(0.032, 0.032, 0.028), sub=1)
    # 燕尾服翻领（左右深色）
    for side in (-1, 1):
        b.add(body, 'vampireSuitLight', 'box', pos=(side * 0.135, 0.37, 0.135), scale=(0.075, 0.32, 0.04), rot=(0, 0, side * 0.38))
        b.add(body, 'black', 'box', pos=(side * 0.15, 0.4, 0.15), scale=(0.045, 0.25, 0.03), rot=(0, 0, side * 0.38))
    # 领结 / 领巾 + 红宝石胸针
    b.add(body, 'vampireRed', 'ico', pos=(0, 0.5, 0.15), scale=(0.145, 0.11, 0.07), sub=2)
    b.add(body, 'vampireRedDark', 'ico', pos=(0, 0.44, 0.155), scale=(0.11, 0.07, 0.05), sub=1)
    b.add(body, 'vampireRed', 'cone', pos=(0, 0.57, 0.12), scale=(0.16, 0.16, 0.08), rot=(0.2, 0, 0), seg=6)
    b.add(body, 'brass', 'cyl', pos=(0, 0.3, 0.18), scale=(0.11, 0.035, 0.11), rot=(math.radians(90), 0, 0), seg=12)
    b.add(body, 'vampireRed', 'ico', pos=(0, 0.3, 0.2), scale=(0.07, 0.07, 0.055), sub=2)
    # 肩垫
    for side in (-1, 1):
        b.add(body, 'vampireSuitLight', 'ico', pos=(side * 0.24, 0.44, 0), scale=(0.215, 0.17, 0.2), sub=2)
        b.add(body, 'brass', 'torus', pos=(side * 0.29, 0.42, 0), scale=(0.2, 0.2, 0.2), rot=(0, math.radians(90), 0), R=0.5, r=0.06, mseg=10, nseg=4)

    # ---------------- 高领（双层立体，内衬猩红）
    def build_collar():
        rig = 'Collar'
        # 左右各一块向上展开的尖锐立领；以内衬红面朝前(+Z)
        def panel(side):
            # 更克制、更尖锐的立领轮廓（局部 Collar 坐标）
            inner_b = (side * 0.05, 0.36, -0.10)
            outer_b = (side * 0.38, 0.33, 0.02)
            outer_m = (side * 0.55, 0.63, -0.04)
            outer_t = (side * 0.58, 0.94, -0.11)
            inner_t = (side * 0.19, 0.9, -0.2)
            inner_m = (side * 0.11, 0.62, -0.15)
            pts = [inner_b, outer_b, outer_m, outer_t, inner_t, inner_m]
            hub = (side * 0.29, 0.63, 0.0)
            th = 0.026
            front_v, front_f, back_v, back_f, edge_v, edge_f = [], [], [], [], [], []
            n = len(pts)
            for p in pts:
                front_v.append((p[0], p[1], p[2] + th))
                back_v.append((p[0], p[1], p[2] - th))
            fh = len(front_v)
            front_v.append((hub[0], hub[1], hub[2] + th))
            bh = len(back_v)
            back_v.append((hub[0], hub[1], hub[2] - th))
            xy = [(p[0], p[1]) for p in pts]
            area = signed_area(xy)
            order = list(range(n)) if area > 0 else list(range(n - 1, -1, -1))
            for k in range(n):
                i, j = order[k], order[(k + 1) % n]
                front_f.append((fh, i, j))
                back_f.append((bh, j, i))
                base = len(edge_v)
                edge_v += [front_v[i], front_v[j], back_v[j], back_v[i]]
                edge_f += [(base, base + 3, base + 2), (base, base + 2, base + 1)]
            b.add_raw(rig, 'vampireLining', front_v, front_f)
            b.add_raw(rig, 'vampireCape', back_v, back_f)
            b.add_raw(rig, 'gold', edge_v, edge_f)
            # 沿外缘一条更细的金色镶边
            edge_strip_v, edge_strip_f = [], []
            for k in range(n):
                a = pts[order[k]]
                bpt = pts[order[(k + 1) % n]]
                va = (a[0], a[1], a[2] + th + 0.008)
                vb = (bpt[0], bpt[1], bpt[2] + th + 0.008)
                ia = (a[0] + (hub[0] - a[0]) * 0.055, a[1] + (hub[1] - a[1]) * 0.055, a[2] + th + 0.008)
                ib = (bpt[0] + (hub[0] - bpt[0]) * 0.055, bpt[1] + (hub[1] - bpt[1]) * 0.055, bpt[2] + th + 0.008)
                base = len(edge_strip_v)
                edge_strip_v += [va, vb, ib, ia]
                edge_strip_f += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
            b.add_raw(rig, 'brass', edge_strip_v, edge_strip_f)
        panel(1)
        panel(-1)
    build_collar()

    # ---------------- 披风（外深紫、内猩红的两层实体）
    def build_cape():
        rig = 'Cape'
        width, height = 1.14, 1.22
        seg_x, seg_y = 8, 9
        depth = 0.19
        th = 0.022
        def surf(thick, mat, flip=False):
            verts, faces = [], []
            for iy in range(seg_y + 1):
                v = iy / seg_y
                y = -v * height
                # 下摆做出三点蝙蝠翼式尖角
                if iy == seg_y:
                    y -= 0.03
                for ix in range(seg_x + 1):
                    u = ix / seg_x
                    xn = u * 2 - 1
                    x = xn * (width / 2) * (1 + 0.5 * v * v + 0.08 * v)
                    if iy == seg_y:
                        # 底部三点尖角
                        y -= 0.075 * max(0.0, math.cos(xn * math.pi * 2.4)) * (1 if abs(xn) < 0.86 else 0.25)
                    z = -0.05 - depth * math.cos(xn * math.pi / 2) - 0.07 * v * (1 - xn * xn) + thick
                    verts.append((x, y, z))
            stride = seg_x + 1
            for iy in range(seg_y):
                for ix in range(seg_x):
                    a = iy * stride + ix
                    b_ = a + stride
                    if not flip:
                        faces.append((a, b_, a + 1))
                        faces.append((a + 1, b_, b_ + 1))
                    else:
                        faces.append((a, a + 1, b_))
                        faces.append((a + 1, b_ + 1, b_))
            return verts, faces
        # 内衬（朝镜头 +Z）
        iv, if_ = surf(th, 'iv')
        b.add_raw(rig, 'vampireLining', iv, if_)
        ov, of_ = surf(-th, 'ov')
        # 外层反面朝后(-Z)，绕序翻转
        of2 = [tuple(reversed(f)) for f in of_]
        b.add_raw(rig, 'vampireCape', ov, of2)
        # 底部/侧边厚度闭合边（简单沿轮廓连成窄条）
        stride = seg_x + 1
        edge_v, edge_f = [], []
        def add_edge(seq_a, seq_b):
            for k in range(len(seq_a) - 1):
                a1, a2 = seq_a[k], seq_a[k + 1]
                b1, b2 = seq_b[k], seq_b[k + 1]
                base = len(edge_v)
                edge_v.extend([iv[a1], iv[a2], ov[b2], ov[b1]])
                edge_f.extend([(base, base + 1, base + 2), (base, base + 2, base + 3)])
                base = len(edge_v)
                edge_v.extend([iv[b1], iv[b2], ov[a2], ov[a1]])
                edge_f.extend([(base, base + 1, base + 2), (base, base + 2, base + 3)])
        # 下摆
        add_edge([seg_y * stride + i for i in range(stride)], [seg_y * stride + i for i in range(stride)])
        # 左右侧边
        add_edge([iy * stride for iy in range(seg_y + 1)], [iy * stride for iy in range(seg_y + 1)])
        add_edge([iy * stride + seg_x for iy in range(seg_y + 1)], [iy * stride + seg_x for iy in range(seg_y + 1)])
        b.add_raw(rig, 'vampireCapeLight', edge_v, edge_f)
        # 肩上金色披风扣（在 Cape 顶部两侧）
        for side in (-1, 1):
            b.add(rig, 'brass', 'ico', pos=(side * 0.22, 0.02, 0.06), scale=(0.07, 0.06, 0.045), sub=1)
    build_cape()

    # ---------------- 头部
    head = 'Head'
    b.add(head, 'vampireSkin', 'ico', pos=(0, 0.19, 0), scale=(0.47, 0.5, 0.44), sub=3)
    # 尖下巴 / 颧骨
    b.add(head, 'vampireSkinShade', 'ico', pos=(0, 0.05, 0.08), scale=(0.26, 0.22, 0.25), sub=2)
    b.add(head, 'vampireSkin', 'cone', pos=(0, 0.01, 0.21), scale=(0.13, 0.17, 0.1), rot=(math.radians(180), 0, 0), seg=6)
    # 耳朵（尖长）
    for side in (1, -1):
        b.add(head, 'vampireSkin', 'cone', pos=(side * 0.235, 0.26, -0.02), scale=(0.125, 0.25, 0.115), rot=(0.0, 0, side * -1.05), seg=6)
        b.add(head, 'vampireSkinShade', 'cone', pos=(side * 0.26, 0.29, 0.02), scale=(0.055, 0.12, 0.05), rot=(0.0, 0, side * -1.05), seg=5)
    # 眼睛（发红光的细长眼 + 黑眼窝 + 眉）
    for side in (1, -1):
        b.add(head, 'black', 'ico', pos=(side * 0.095, 0.11, 0.20), scale=(0.125, 0.085, 0.04), sub=1)
        b.add(head, 'vampireRed', 'uv', pos=(side * 0.095, 0.075, 0.225), scale=(0.09, 0.058, 0.042), seg=10, rings=6)
        b.add(head, 'fxWhite', 'ico', pos=(side * 0.095 + 0.018, 0.086, 0.246), scale=(0.026, 0.026, 0.024), sub=1)
        # 上扬的剑眉
        b.add(head, 'vampireHair', 'box', pos=(side * 0.1, 0.152, 0.218), scale=(0.135, 0.036, 0.04), rot=(0, 0, side * 0.34))
        b.add(head, 'vampireHair', 'box', pos=(side * 0.22, 0.12, 0.04), scale=(0.045, 0.17, 0.075), rot=(0, 0, side * 0.12))
        # 獠牙
        b.add(head, 'vampireFang', 'cone', pos=(side * 0.052, -0.118, 0.225), scale=(0.05, 0.105, 0.05), rot=(math.radians(180), 0, 0), seg=6)
    # 鼻子、嘴、血迹
    b.add(head, 'vampireSkinShade', 'cone', pos=(0, 0.035, 0.24), scale=(0.06, 0.095, 0.06), rot=(math.radians(122), 0, 0), seg=6)
    b.add(head, 'black', 'box', pos=(0, -0.068, 0.225), scale=(0.115, 0.024, 0.025), rot=(0, 0, 0))
    b.add(head, 'vampireRedDark', 'ico', pos=(0.04, -0.095, 0.235), scale=(0.025, 0.02, 0.015), sub=1)
    # 头发：后梳黑发 + 美人尖 + 鬓角（利落贴头，避免尖刺像王冠）
    b.add(head, 'vampireHair', 'ico', pos=(0, 0.23, -0.02), scale=(0.55, 0.49, 0.52), sub=3)
    b.add(head, 'vampireHair', 'ico', pos=(0, 0.17, 0.16), scale=(0.36, 0.2, 0.3), sub=2)
    b.add(head, 'vampireHair', 'cone', pos=(0, 0.14, 0.24), scale=(0.13, 0.19, 0.05), rot=(math.radians(180), 0, 0), seg=6)
    for side in (-1, 1):
        b.add(head, 'vampireHair', 'cone', pos=(side * 0.21, 0.28, 0.0), scale=(0.2, 0.24, 0.18), rot=(0.0, 0, side * -1.05), seg=6)
        b.add(head, 'vampireHair', 'cone', pos=(side * 0.1, 0.35, -0.04), scale=(0.18, 0.2, 0.16), rot=(0.0, 0, side * -0.5), seg=6)
    b.add(head, 'vampireHair', 'cone', pos=(0, 0.35, -0.07), scale=(0.18, 0.17, 0.16), rot=(-0.35, 0, 0), seg=6)

    # ---------------- 持剑臂（-X）与空手（+X）
    for rig_sh, rig_fore in (('ShoulderR', 'ForearmR'), ('ShoulderL', 'ForearmL')):
        b.add(rig_sh, 'vampireSuit', 'ico', pos=(0, -0.085, 0), scale=(0.145, 0.24, 0.145), sub=2)
        b.add(rig_sh, 'vampireSuitLight', 'cyl', pos=(0, -0.06, 0), scale=(0.14, 0.14, 0.14), seg=10)
        b.add(rig_fore, 'vampireSuit', 'cyl', pos=(0, -0.075, 0), scale=(0.125, 0.22, 0.125), seg=10)
        b.add(rig_fore, 'black', 'cyl', pos=(0, -0.14, 0), scale=(0.14, 0.09, 0.14), seg=10)
        b.add(rig_fore, 'vampireSkin', 'ico', pos=(0, -0.175, 0), scale=(0.13, 0.125, 0.125), sub=2)
    # 右手：长剑握柄（WristR）
    rig = 'WristR'
    b.add(rig, 'vampireGrip', 'cyl', pos=(0, 0.0, 0), scale=(0.055, 0.17, 0.055), seg=10)
    for yy in (-0.05, 0.0, 0.05):
        b.add(rig, 'vampireSuitLight', 'cyl', pos=(0, yy, 0), scale=(0.062, 0.015, 0.062), seg=10)
    b.add(rig, 'brass', 'ico', pos=(0, 0.105, 0), scale=(0.09, 0.09, 0.09), sub=2)
    b.add(rig, 'vampireRed', 'ico', pos=(0, 0.105, 0.055), scale=(0.04, 0.04, 0.03), sub=1)
    # 护手：弯曲新月 + 金球
    b.add(rig, 'brass', 'box', pos=(0, -0.085, 0), scale=(0.27, 0.04, 0.065))
    b.add(rig, 'gold', 'box', pos=(0, -0.085, 0.012), scale=(0.18, 0.022, 0.035))
    for side in (1, -1):
        b.add(rig, 'brass', 'ico', pos=(side * 0.145, -0.065, 0), scale=(0.07, 0.075, 0.06), sub=1)
        b.add(rig, 'brass', 'cone', pos=(side * 0.19, -0.02, 0), scale=(0.055, 0.16, 0.045), rot=(0, 0, side * -0.7), seg=6)
    b.add(rig, 'vampireRed', 'ico', pos=(0, -0.1, 0.045), scale=(0.045, 0.045, 0.035), sub=1)
    # 长剑：微弯宽刃 + 血槽
    def build_sword():
        ys = [0.0, -0.12, -0.3, -0.5, -0.7, -0.86, -0.98, -1.085]
        ws = [0.065, 0.09, 0.115, 0.1, 0.082, 0.062, 0.042, 0.0]
        curve = [0.0, 0.0, 0.012, 0.025, 0.04, 0.05, 0.058, 0.062]
        ridge = 0.036
        rings = []
        for y, w, cx in zip(ys, ws, curve):
            yy = y - 0.12
            rings.append({'c': (cx, yy, ridge * 0.5), 'b': (cx, yy, -ridge * 0.5),
                          'l': (cx - w, yy, 0.0), 'r': (cx + w, yy, 0.0)})
        vs, fs = [], []
        for k in range(len(rings) - 1):
            a, bn = rings[k], rings[k + 1]
            for side in ('l', 'r'):
                p0, p1, p2, p3 = a['c'], a[side], bn[side], bn['c']
                base = len(vs)
                vs += [p0, p1, p2, p3] if side == 'r' else [p0, p3, p2, p1]
                fs += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
            for side in ('l', 'r'):
                p0, p1, p2, p3 = a['b'], a[side], bn[side], bn['b']
                base = len(vs)
                vs += [p0, p1, p2, p3] if side == 'l' else [p0, p3, p2, p1]
                fs += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
        b.add_raw(rig, 'vampireBlade', vs, fs)
        # 血槽（前景中脊红色碎石）
        for k in range(len(rings) - 1):
            pass
        for y0, y1, cx0, cx1 in ((-0.16, -0.5, 0.004, 0.02), (-0.52, -0.86, 0.022, 0.043)):
            a = (cx0, y0, ridge * 0.5 + 0.008)
            b_ = (cx1, y1, ridge * 0.5 + 0.008)
            base = len(vs)
            wv = 0.015
            # 细条四边形
            v2 = [(a[0] - wv, a[1], a[2]), (a[0] + wv, a[1], a[2]),
                  (b_[0] + wv * 0.6, b_[1], b_[2]), (b_[0] - wv * 0.6, b_[1], b_[2])]
            f2 = [(0, 1, 2), (0, 2, 3)]
            b.add_raw(rig, 'vampireRed', v2, f2)
    build_sword()

    # 左手：尖爪
    rig = 'HandL'
    b.add(rig, 'vampireSkin', 'ico', pos=(0, 0, 0), scale=(0.125, 0.13, 0.095), sub=2)
    for i, (fx, fz, rz) in enumerate(((-0.075, 0.025, 0.35), (-0.025, 0.04, 0.12), (0.025, 0.04, -0.1), (0.075, 0.025, -0.32))):
        b.add(rig, 'vampireSkin', 'cone', pos=(fx, -0.075, fz + 0.015), scale=(0.048, 0.17, 0.042), rot=(math.radians(185), 0, rz), seg=6)
        b.add(rig, 'vampireFang', 'cone', pos=(fx + rz * 0.06, -0.15, fz + 0.035), scale=(0.032, 0.075, 0.028), rot=(math.radians(185), 0, rz), seg=6)
    b.add(rig, 'vampireSkin', 'cone', pos=(0.095, -0.03, 0.03), scale=(0.045, 0.12, 0.04), rot=(math.radians(190), 0, -0.9), seg=6)

    return b


# ================================================================ 导出与预览

def export_builder(builder, glb_name):
    os.makedirs(OUT_DIR, exist_ok=True)
    builder.finalize()
    bpy.context.view_layer.update()
    # 仅导出当前 builder 的 collection 内容
    for obj in bpy.context.scene.objects:
        obj.select_set(False)
    for obj in builder.rig_col.objects:
        obj.select_set(True)
    out = os.path.join(OUT_DIR, glb_name)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_vertex_color='ACTIVE',
        export_all_vertex_colors=True,
        export_attributes=False,
        export_tangents=False,
    )
    print('EXPORTED', out, os.path.getsize(out))
    return out

def look_at(cam, target):
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

def render_preview(path, cam_pos, target, ortho_scale=2.6, res=(720, 900)):
    bpy.context.view_layer.update()
    scene = bpy.context.scene
    # 相机
    cam_data = bpy.data.cameras.new('PreviewCam')
    cam = bpy.data.objects.new('PreviewCam', cam_data)
    scene.collection.objects.link(cam)
    cam.location = Vector(cam_pos)
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    look_at(cam, target)
    scene.camera = cam
    # 灯光（EEVEE 预览用）
    for pos, energy in (((4, -5, 7), 900), ((-5, -2, 3), 450), ((0, 6, 5), 600)):
        ld = bpy.data.lights.new('L', 'AREA')
        ld.energy = energy
        ld.size = 5
        lo = bpy.data.objects.new('L', ld)
        scene.collection.objects.link(lo)
        lo.location = Vector(pos)
        look_at(lo, target)
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    world = bpy.data.worlds.new('PreviewWorld') if not bpy.context.scene.world else bpy.context.scene.world
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = (0.035, 0.045, 0.11, 1.0)
        bg.inputs[1].default_value = 0.6
    # 尝试 EEVEE；如果失败退回 Workbench（需要 GPU 上下文）
    try:
        scene.render.engine = 'BLENDER_EEVEE'
        scene.eevee.taa_render_samples = 24
    except Exception:
        scene.render.engine = 'BLENDER_WORKBENCH'
        scene.display.shading.light = 'STUDIO'
        scene.display.shading.color_type = 'MATERIAL'
        scene.display.shading.show_shadows = True
        scene.display.shading.show_cavity = True
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)

def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    which = args[0] if args else 'enemy'
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    # 刀盾狗已改用 Tripo 模型（assets/resources/models/player_tripo.glb）；
    # 这里保留 `-- dog` 仅作为旧程序化 Blender 版本参考，默认只生成敌方吸血鬼。
    if which == 'dog':
        reset_scene(); _materials.clear(); _base_cache.clear()
        b = build_dog()
        export_builder(b, 'player_legacy.glb')
        render_preview(os.path.join(PREVIEW_DIR, 'dog_back.png'), (3.6, -4.2, 2.6), (0, 0, 1.25), 3.2)
        render_preview(os.path.join(PREVIEW_DIR, 'dog_front.png'), (3.2, 4.8, 2.5), (0, 0, 1.3), 3.0)
    if which in ('enemy', 'vampire'):
        reset_scene(); _materials.clear(); _base_cache.clear()
        b = build_vampire()
        export_builder(b, 'enemy_legacy.glb')
        render_preview(os.path.join(PREVIEW_DIR, 'vampire_front.png'), (0.6, -5.6, 2.0), (0, 0, 1.35), 3.4)
        render_preview(os.path.join(PREVIEW_DIR, 'vampire_side.png'), (4.4, -3.8, 2.2), (0, 0, 1.35), 3.4)

if __name__ == '__main__':
    main()
