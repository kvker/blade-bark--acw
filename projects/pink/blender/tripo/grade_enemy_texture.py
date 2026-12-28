#!/usr/bin/env python3
"""对 GLB 的 BaseColor 贴图做亮度/饱和度校正，并按可选区域（面部）做额外提亮。

用法：
  python3 blender/tripo/grade_enemy_texture.py <src.glb> <dst.glb> [gamma] [saturation] [face]
  face 为 yes 时对吸血鬼面部 UV 区域（256x256 附近的苍白脸）额外提亮，
  使 BOSS 在高对比暗夜场景中五官清晰；整体仍保持暗紫哥特基调。
"""
import sys, struct, json, io
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

# BaseColor 贴图中脸部所在区域（1024x1024，Tripo retopo UV 布局）
FACE_BOX = (238, 18, 470, 226)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    gamma = float(sys.argv[3]) if len(sys.argv) > 3 else 0.84
    sat = float(sys.argv[4]) if len(sys.argv) > 4 else 1.10
    face_boost = (len(sys.argv) <= 5 or sys.argv[5] != 'no')
    data = open(src, 'rb').read()
    magic, version, length = struct.unpack_from('<III', data, 0)
    assert magic == 0x46546C67
    off = 12
    chunks = []
    while off < length:
        clen, ctype = struct.unpack_from('<II', data, off); off += 8
        chunks.append((ctype, data[off:off+clen])); off += clen
    j = json.loads(chunks[0][1])
    bin0 = bytearray(chunks[1][1])
    img_idx = None
    for m in j.get('materials', []):
        pbr = m.get('pbrMetallicRoughness', {})
        if 'baseColorTexture' in pbr:
            ti = pbr['baseColorTexture']['index']
            img_idx = j['textures'][ti]['source']; break
    assert img_idx is not None
    bv_idx = j['images'][img_idx]['bufferView']
    bv = j['bufferViews'][bv_idx]
    raw = bytes(bin0[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    w, h = im.size
    arr = np.asarray(im).astype(np.float32) / 255.0
    arr = np.clip(arr, 0, 1) ** gamma
    im2 = Image.fromarray((arr * 255.0 + 0.5).astype(np.uint8))
    im2 = ImageEnhance.Color(im2).enhance(sat)
    if face_boost and (w, h) == (1024, 1024):
        # 面部额外提亮 + 提饱和：柔和蒙版避免边界硬切
        mask = Image.new('L', (w, h), 0)
        from PIL import ImageDraw
        ImageDraw.Draw(mask).rectangle(FACE_BOX, fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(18))
        m = np.asarray(mask).astype(np.float32) / 255.0
        fa = np.asarray(im2).astype(np.float32) / 255.0
        fa = np.clip(fa, 0, 1) ** 0.72
        # 红眼/獠牙等鲜艳部分保留高饱和
        face_img = ImageEnhance.Color(Image.fromarray((fa * 255.0 + 0.5).astype(np.uint8))).enhance(1.22)
        fb = np.asarray(face_img).astype(np.float32) / 255.0
        out = np.asarray(im2).astype(np.float32) / 255.0 * (1 - m[..., None]) + fb * m[..., None]
        im2 = Image.fromarray((np.clip(out, 0, 1) * 255.0 + 0.5).astype(np.uint8))
    buf = io.BytesIO(); im2.save(buf, format='JPEG', quality=90); new_raw = buf.getvalue()
    print(f'baseColor image[{img_idx}] {len(raw)} -> {len(new_raw)} bytes, gamma={gamma}, sat={sat}, face_boost={face_boost}, size={im.size}')
    new_bin = bytearray()
    for i, b in enumerate(j['bufferViews']):
        o = b.get('byteOffset', 0); l = b['byteLength']
        content = new_raw if i == bv_idx else bytes(bin0[o:o+l])
        while len(new_bin) % 4: new_bin.append(0)
        b['byteOffset'] = len(new_bin); b['byteLength'] = len(content)
        new_bin.extend(content)
    j['buffers'][0]['byteLength'] = len(new_bin)
    while len(new_bin) % 4: new_bin.append(0)
    jb = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    while len(jb) % 4: jb += b' '
    total = 12 + 8 + len(jb) + 8 + len(new_bin)
    out = struct.pack('<III', magic, version, total)
    out += struct.pack('<II', len(jb), 0x4E4F534A) + jb
    out += struct.pack('<II', len(new_bin), 0x004E4942) + bytes(new_bin)
    open(dst, 'wb').write(out)
    print('wrote', dst, len(out))


if __name__ == '__main__':
    main()
