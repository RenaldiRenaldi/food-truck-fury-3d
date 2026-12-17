#!/usr/bin/env python3
"""Repack roster GLBs: embedded opaque PNG textures -> JPEG q88.

Textures are 1024x1024 RGBA with alpha=255 everywhere, so JPEG is lossless
enough visually and cuts ~13MB from the initial download. Geometry, skins,
animations and materials are untouched; only image bufferViews change.
"""
import io, json, struct, glob, os, sys
from PIL import Image

def repack(path):
    d = open(path, 'rb').read()
    assert d[:4] == b'glTF'
    jlen = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + jlen])
    off = 20 + jlen
    blen = struct.unpack('<I', d[off:off + 4])[0]
    assert d[off + 4:off + 8] == b'BIN\x00'
    bin_data = d[off + 8:off + 8 + blen]
    views = j['bufferViews']
    # Replace image payloads, keep every other bufferView byte-identical.
    replacements = {}
    for img in j.get('images', []):
        v = views[img['bufferView']]
        raw = bin_data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        im = Image.open(io.BytesIO(raw))
        if im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] < 255:
            print(f"skip {path}: texture has real alpha"); return
        buf = io.BytesIO()
        im.convert('RGB').save(buf, 'JPEG', quality=88, optimize=True)
        replacements[img['bufferView']] = buf.getvalue()
        img['mimeType'] = 'image/jpeg'
    # Rebuild binary chunk with 4-byte alignment per view.
    out = bytearray()
    for i, v in enumerate(views):
        while len(out) % 4: out.append(0)
        payload = replacements.get(i, bin_data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
        v['byteOffset'] = len(out)
        v['byteLength'] = len(payload)
        out += payload
    while len(out) % 4: out.append(0)
    j['buffers'][0]['byteLength'] = len(out)
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    total = 12 + 8 + len(js) + 8 + len(out)
    with open(path, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, total))
        f.write(struct.pack('<I', len(js)) + b'JSON' + js)
        f.write(struct.pack('<I', len(out)) + b'BIN\x00' + out)
    print(f"{os.path.basename(path)}: {len(d)//1024}KB -> {total//1024}KB")

if __name__ == '__main__':
    for path in sorted(glob.glob('assets/models/rocketbox*.glb')):
        repack(path)
