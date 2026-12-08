#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Locate local level/table TextAssets; preserve opaque payloads without guessing a decoder."""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'local-extract'))
import aklz4  # noqa: F401
import UnityPy


def inspect(root):
    index=json.loads((root/'prefabs/index.json').read_text(encoding='utf-8'))
    objects, errors = [], []
    selected=re.compile(r'^(level_|(?:character|char_patch|skill|range|enemy|stage|buff|gamedata_const|battle_equip|uniequip|token|trap).*table|gamedata_const)')
    payloads=root/'table-payloads'
    payloads.mkdir(exist_ok=True)
    for bundle in index['bundles']:
        if not bundle['relativePath'].startswith('anon/') or not bundle['objectCounts'].get('TextAsset'):
            continue
        base=Path(index['gameRoot'])/'Arknights_Data'/('StreamingAssets/AB/Windows' if bundle['layer']=='base' else 'PersistentData/Bundles')
        path=base/bundle['relativePath']
        raw=path.read_bytes()
        if hashlib.sha256(raw).hexdigest()!=bundle['sha256']:
            raise ValueError(f'Bundle changed since prefab extraction: {path}')
        for obj in UnityPy.load(raw).objects:
            if obj.type.name!='TextAsset':
                continue
            try:
                data=obj.read_typetree()
                name=data['m_Name']
                if not selected.match(name):
                    continue
                raw=data['m_Script']
                if isinstance(raw,str):
                    raw=raw.encode('utf-8','surrogateescape')
                digest=hashlib.sha256(raw).hexdigest()
                (payloads/(digest+'.bin')).write_bytes(raw)
                state='opaque-non-json'
                try:
                    json.loads(raw)
                    state='json'
                except (ValueError,UnicodeError):
                    pass
                objects.append(dict(layer=bundle['layer'],bundle=bundle['relativePath'],bundleSha256=bundle['sha256'],
                                    pathId=str(obj.path_id),name=name,bytes=len(raw),sha256=digest,
                                    representation=state,payload='table-payloads/'+digest+'.bin'))
            except Exception as error:
                errors.append(dict(bundle=bundle['relativePath'],pathId=str(obj.path_id),error=str(error)))
    result=dict(schemaVersion=1,scope='Level and selected combat-table TextAssets in the indexed anonymous bundles',
                limitations=['Opaque payloads are not decoded; non-JSON does not identify encryption or compression.',
                             'Base and update payloads do not establish active runtime selection.'],
                counts=dict(selected=len(objects),json=sum(x['representation']=='json' for x in objects),
                            levels=sum(x['name'].startswith('level_') for x in objects),errors=len(errors)),
                objects=objects,errors=errors)
    (root/'table-index.json').write_text(json.dumps(result,indent=2,ensure_ascii=True)+'\n',encoding='utf-8')
    print(json.dumps(result['counts']))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=Path('.cache/rea-arknights'))
    inspect(parser.parse_args().root)
