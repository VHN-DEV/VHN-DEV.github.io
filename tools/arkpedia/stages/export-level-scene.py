#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Export one level's original scene: the general form of export-scene.py (which stays 0-1's).

Inputs are bundles already verified against a pinned client manifest (fetch-pinned-bundles.mjs for the CN client), and
the level's compiled gameplay geometry (its tile keys and geometry hash). Every tile of the scene must carry the key
the gameplay map has there, so one map is never dressed with another's scene. Static-batched meshes are already in
world space; a renderer left out of the batch is moved by its own transform chain.
"""
import argparse, hashlib, json, re, struct, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'local-extract'))
import aklz4  # noqa: F401  Registers the existing, attributed LZ4AK decoder.
import UnityPy
from UnityPy.helpers.MeshHelper import MeshHandler

def digest(path):
    b = path.read_bytes()
    return {'path': path.name, 'bytes': len(b), 'sha256': hashlib.sha256(b).hexdigest()}

def quat_rotate(q, v):
    x, y, z, w = q.x, q.y, q.z, q.w
    vx, vy, vz = v
    tx, ty, tz = 2*(y*vz - z*vy), 2*(z*vx - x*vz), 2*(x*vy - y*vx)
    return (vx + w*tx + (y*tz - z*ty), vy + w*ty + (z*tx - x*tz), vz + w*tz + (x*ty - y*tx))

def chain(transform):
    """A transform's ancestors, innermost first."""
    out = []
    while transform is not None:
        out.append(transform)
        transform = transform.m_Father.read() if transform.m_Father.path_id else None
    return out

def to_world(links, v, direction=False):
    for t in links:
        s = t.m_LocalScale
        v = quat_rotate(t.m_LocalRotation, (v[0]*s.x, v[1]*s.y, v[2]*s.z))
        if not direction: v = (v[0]+t.m_LocalPosition.x, v[1]+t.m_LocalPosition.y, v[2]+t.m_LocalPosition.z)
    return v

def export(args):
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    info = {x['name']: x for x in json.loads(args.manifest.read_text())['abInfos']}
    sources = []
    for name in args.bundle:
        data = (args.bundles / name).read_bytes()
        expected = info[name]
        if hashlib.md5(data).hexdigest() != expected['md5'] or len(data) != expected['abSize']:
            raise ValueError(f'Bundle checksum mismatch: {name}')
        sources.append({'bundle': name, 'md5': expected['md5'], 'bytes': len(data),
                        'sha256': hashlib.sha256(data).hexdigest()})
    env = UnityPy.load(*[str(args.bundles / name) for name in args.bundle])
    scene = env.files[str(args.bundles / args.bundle[0])]
    objs = [o for f in scene.files.values() if hasattr(f, 'objects') for o in f.objects.values()]
    g = json.loads(args.geometry.read_text())
    rows, cols = g['rows'], g['cols']
    heights = [[None] * cols for _ in range(rows)]
    anchors = []
    lightmaps = next(o.read() for o in objs if o.type.name == 'LightmapSettings').m_Lightmaps
    if len(lightmaps) != 1: raise ValueError('Expected one baked lightmap')
    lightmaps[0].m_Lightmap.read().image.save(out / 'lightmap.webp', lossless=True)
    textures = {'lightmap': digest(out / 'lightmap.webp')}
    for o in objs:
        if o.type.name == 'Transform':
            t = o.read()
            if t.m_GameObject.read().m_Name == 'Anchor': anchors.append(t.m_LocalPosition)
        if o.type.name == 'MonoBehaviour':
            t = o.read_typetree()
            if t.get('_tileKey'):
                go = o.read().m_GameObject.read()
                match = re.fullmatch(r'\((\d+),(\d+)\)#(.+)', go.m_Name)
                if not match: raise ValueError('Unrecognized tile coordinate')
                row, col = map(int, match.groups()[:2])
                if g['tileKeys'][row][col] != t['_tileKey']:
                    raise ValueError(f"Source tile ({row},{col}) {t['_tileKey']} is not the gameplay map's {g['tileKeys'][row][col]}")
                p = next(p.component.read().m_LocalPosition for p in go.m_Component if p.component.type.name == 'Transform')
                if abs(p.x-col) > 1e-5 or abs(p.y-row) > 1e-5: raise ValueError('Tile transform mismatch')
                heights[row][col] = round(t['_height'] + t['_locateHeightOffset'], 6)
    if len(anchors) != 1 or any(h is None for row in heights for h in row):
        raise ValueError('Incomplete stage anchor or tile heights')
    anchor = anchors[0]
    if abs(anchor.x+(cols-1)/2) > 1e-5 or abs(anchor.y+(rows-1)/2) > 1e-5:
        raise ValueError('Unexpected centered map anchor')
    materials, batches, handlers, seen, loose = {}, {}, {}, set(), 0
    for o in objs:
        if o.type.name != 'MeshRenderer': continue
        renderer = o.read()
        if not renderer.m_Enabled: continue
        go = renderer.m_GameObject.read()
        if not go.m_IsActive: continue
        mf = next(p.component.read() for p in go.m_Component if p.component.type.name == 'MeshFilter')
        if not mf.m_Mesh.path_id: continue  # Runtime-only selection drawer.
        batch = renderer.m_StaticBatchInfo
        if renderer.m_StaticBatchRoot.path_id: raise ValueError(f'Unsupported non-world static batch: {go.m_Name}')
        mesh_id = mf.m_Mesh.path_id
        if mesh_id not in handlers:
            handler = MeshHandler(mf.m_Mesh.read()); handler.process()
            handlers[mesh_id] = handler, handler.get_triangles()
        handler, groups = handlers[mesh_id]
        links = None
        if batch.subMeshCount: subs = [batch.firstSubMesh + slot for slot in range(batch.subMeshCount)]
        else:
            subs = list(range(len(groups))); loose += 1
            links = chain(next(p.component.read() for p in go.m_Component if p.component.type.name == 'Transform'))
        for slot, sub in enumerate(subs):
            if batch.subMeshCount:
                if (mesh_id, sub) in seen: raise ValueError('Duplicate static submesh')
                seen.add((mesh_id, sub))
            mat = renderer.m_Materials[min(slot, len(renderer.m_Materials)-1)].read()
            key = mat.m_Name
            if key not in materials:
                tex = {}
                for name, value in mat.m_SavedProperties.m_TexEnvs:
                    if value.m_Texture.path_id and name in ['_MainTex', '_EmissionMap']:
                        image = value.m_Texture.read()
                        image.image.save(out / f'{image.m_Name}.webp', lossless=True)
                        textures[image.m_Name] = digest(out / f'{image.m_Name}.webp')
                        tex[name] = image.m_Name
                materials[key] = {'map': tex['_MainTex'], 'emissiveMap': tex.get('_EmissionMap')}
                batches[key] = {'position': [], 'normal': [], 'uv': [], 'uv1': [], 'index': []}
            b = batches[key]; remap = {}
            for tri in groups[sub]:
                face = []
                for i in tri:
                    if i not in remap:
                        remap[i] = len(b['position'])//3
                        v, n = tuple(handler.m_Vertices[i][:3]), tuple(handler.m_Normals[i][:3])
                        if links: v, n = to_world(links, v), to_world(links, n, True)
                        # Unity's WORLD coordinates include the centered map anchor. The gameplay plane is col,row with
                        # positive height; reflecting Z needs reversed face winding.
                        b['position'].extend([v[0]-anchor.x, v[1]-anchor.y, -v[2]])
                        b['normal'].extend([n[0], n[1], -n[2]])
                        b['uv'].extend(handler.m_UV0[i][:2])
                        # Static batching has ALREADY applied lightmap scale/offset; an unbatched mesh has no baked light.
                        b['uv1'].extend(handler.m_UV1[i][:2] if handler.m_UV1 is not None and not links else (0.0, 0.0))
                    face.append(remap[i])
                b['index'].extend(reversed(face))
    blob = bytearray(); meshes = []
    for key, b in batches.items():
        attrs = {}
        for name, values in b.items():
            size = 3 if name in ['position', 'normal'] else 1 if name == 'index' else 2
            attrs[name] = {'byteOffset': len(blob), 'count': len(values)//size, 'itemSize': size,
                           'type': 'Uint32' if name == 'index' else 'Float32'}
            blob.extend(struct.pack('<'+('I' if name == 'index' else 'f')*len(values), *values))
        meshes.append({'material': key, 'attributes': attrs})
    (out/'geometry.bin').write_bytes(blob)
    result = {'schemaVersion': 1, 'stage': g['code'], 'level': g['id'], 'geometryHash': g['geometryHash'],
        'source': {'provider': args.provider, 'version': args.version, 'baseUrl': args.base_url, 'bundles': sources},
        'coordinates': 'column,row,height', 'tileHeights': heights,
        'staticSubmeshes': len(seen), 'unbatchedRenderers': loose, 'materials': materials, 'textures': textures,
        'lightmap': 'lightmap', 'meshes': meshes, 'buffer': digest(out/'geometry.bin')}
    (out/'scene.json').write_text(json.dumps(result, indent=2)+'\n')
    print(f'Exported {len(seen)} static submeshes, {loose} unbatched renderers, {len(blob)} geometry bytes, {len(textures)} textures')

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--bundles', type=Path, required=True); p.add_argument('--manifest', type=Path, required=True)
    p.add_argument('--bundle', action='append', required=True, help='scene bundle first, then the art and lighting bundles')
    p.add_argument('--geometry', type=Path, required=True, help='{id, code, geometryHash, rows, cols, tileKeys}')
    p.add_argument('--out', type=Path, required=True); p.add_argument('--version', required=True)
    p.add_argument('--provider', required=True); p.add_argument('--base-url', required=True)
    export(p.parse_args())
