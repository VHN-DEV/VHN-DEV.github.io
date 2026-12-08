#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Read local battle prefab declarations without launching or modifying the game.

Requires tools/local-extract/requirements.txt. Keep extracted source in .cache.
Base/update bundles are separate observations, never an assumed load order.
No UnityPy container dereference: external references stay explicit.
"""
import argparse
import collections
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'local-extract'))
import aklz4  # noqa: F401
import UnityPy


def exact(value, key=''):
    if isinstance(value, dict):
        return {k: exact(v, k) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [exact(v, key) for v in value]
    return str(value) if key == 'm_PathID' else value


def action_types(value):
    result = set()
    def walk(v):
        if isinstance(v, dict):
            if isinstance(v.get('$type'), str):
                result.add(v['$type'])
            for key, item in v.items():
                if key == 'SerializedState' and isinstance(item, str):
                    try:
                        walk(json.loads(item))
                    except (ValueError, TypeError):
                        pass
                else:
                    walk(item)
        elif isinstance(v, list):
            for item in v:
                walk(item)
    walk(value)
    return sorted(result)


def inspect(game, out, limit=None):
    roots = [('base', game/'Arknights_Data/StreamingAssets/AB/Windows'),
             ('update', game/'Arknights_Data/PersistentData/Bundles')]
    candidates = []
    for layer, root in roots:
        paths = set(root.glob('anon/*.bin'))
        paths.update(root.glob('charpack/*.ab'))
        paths.update(root.glob('battle/enm_pfb_*.ab'))
        paths.update(root.glob('battle/prefabs/*.ab'))
        paths.update(root.glob('pkgrps/btl_pfb_tokens_*.ab'))
        paths.update(root.glob('config/*.ab'))
        candidates.extend((layer, root, path) for path in sorted(paths))
    if limit is not None:
        candidates = candidates[:limit]
    out.mkdir(parents=True, exist_ok=True)
    (out/'bundles').mkdir(exist_ok=True)
    rows, scripts = [], collections.defaultdict(set)
    for ordinal, (layer, root, path) in enumerate(candidates, 1):
        rel = path.relative_to(root).as_posix()
        raw = path.read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        record = dict(layer=layer,path=str(path),relativePath=rel,bytes=len(raw),sha256=digest,
                      objects=[],assets=[],errors=[])
        try:
            env = UnityPy.load(raw)
            objects = list(env.objects)
            record['objectCounts'] = dict(collections.Counter(o.type.name for o in objects))
            for obj in objects:
                if obj.type.name not in ('MonoScript','MonoBehaviour','GameObject','Transform','AssetBundle'):
                    continue
                try:
                    data = exact(obj.read_typetree())
                    cab = str(obj.assets_file.name).split('/')[-1]
                    if obj.type.name == 'AssetBundle':
                        for key, item in data.get('m_Container', []):
                            record['assets'].append(dict(path=key,asset=item['asset'],file=cab))
                        continue
                    external = [x.path for x in obj.assets_file.externals]
                    row = dict(file=cab,pathId=str(obj.path_id),kind=obj.type.name,data=data)
                    if obj.type.name == 'MonoScript':
                        qualified = '.'.join(filter(None,[data.get('m_Namespace'),data.get('m_ClassName')]))
                        row['className'] = qualified
                        scripts[(layer,cab,str(obj.path_id))].add(qualified)
                    if obj.type.name == 'MonoBehaviour':
                        ref = data.get('m_Script',{})
                        file_id = ref.get('m_FileID',0)
                        script_file = cab if file_id == 0 else external[file_id-1].split('/')[-1] if 0 < file_id <= len(external) else None
                        row['scriptReference'] = dict(file=script_file,pathId=ref.get('m_PathID'))
                        row['actionTypes'] = action_types(data)
                    record['objects'].append(row)
                    record.setdefault('externalFiles',{})[cab] = external
                except Exception as error:
                    record['errors'].append(dict(pathId=str(obj.path_id),kind=obj.type.name,error=str(error)))
        except Exception as error:
            record['errors'].append(dict(error=str(error)))
        filename = layer+'-'+hashlib.sha256(rel.encode()).hexdigest()[:20]+'.json'
        (out/'bundles'/filename).write_text(json.dumps(record,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
        rows.append(dict(layer=layer,relativePath=rel,sha256=digest,bytes=len(raw),
                         report='bundles/'+filename,objectCounts=record.get('objectCounts',{}),
                         assets=record['assets'],errorCount=len(record['errors'])))
        if ordinal % 25 == 0 or ordinal == len(candidates):
            print(f'Read {ordinal}/{len(candidates)} bundles',flush=True)
    classes, actions = collections.Counter(), collections.Counter()
    unresolved = collections.Counter()
    for row in rows:
        path = out/row['report']
        record = json.loads(path.read_text(encoding='utf-8'))
        for obj in record['objects']:
            if obj['kind'] != 'MonoBehaviour':
                continue
            ref = obj['scriptReference']
            key = (row['layer'],ref['file'],ref['pathId'])
            names = scripts.get(key,set())
            if not names and row['layer']=='update':
                names = scripts.get(('base',ref['file'],ref['pathId']),set())
            obj['className'] = next(iter(names)) if len(names)==1 else None
            if obj['className']:
                classes[obj['className']] += 1
            else:
                unresolved[str(key)] += 1
            actions.update(obj['actionTypes'])
        path.write_text(json.dumps(record,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    result = dict(schemaVersion=1,gameRoot=str(game),
                  scope='Local anon script libraries, charpack, battle prefab/enemy, token packs and config bundles, base and update separately',
                  limitations=['Serialized declarations do not prove method bodies, execution order or active runtime versions.',
                               'External object dependencies are retained; source closure is not guaranteed.',
                               'Art payloads, tables in other containers and unselected bundle families are excluded.',
                               'Local sources are not interchangeable with simulator CN/Global pins.'],
                  counts=dict(bundles=len(rows),errors=sum(r['errorCount'] for r in rows),
                              resolvedComponents=sum(classes.values()),unresolvedComponents=sum(unresolved.values())),
                  classes=dict(classes.most_common()),actionTypes=dict(actions.most_common()),
                  bundles=rows)
    (out/'index.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(result['counts']),flush=True)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game',required=True,type=Path)
    parser.add_argument('--out',required=True,type=Path)
    parser.add_argument('--limit',type=int)
    args=parser.parse_args()
    inspect(args.game,args.out,args.limit)
