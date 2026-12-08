#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Extract Lua-named TextAssets from previously indexed bundles, without execution.

Opaque payloads are retained as opaque; lack of readable matches proves nothing
about decoded behavior. No bundle precedence or hotfix activation is assumed.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/local-extract'))
import aklz4  # noqa: F401,E402
import UnityPy  # noqa: E402

NEEDLES=['fixedDeltaTime','deltaPlayTimeFP','ReqChangeDeltaTimeFPInStepMode',
         'RestoreDeltaTimeScale','timeScale','hotfix','OnTick','CompareTo','PriorityQueue']


def inspect(parent,cache):
    output=cache/'lua-payloads'
    output.mkdir(parents=True,exist_ok=True)
    records=[]
    bundles=[]
    for report in sorted((parent/'prefabs/bundles').glob('*.json')):
        source=json.loads(report.read_text())
        entries=[a for a in source['assets'] if a['path'].lower().endswith('.lua.bytes')]
        if not entries:
            continue
        bundle=Path(source['path']).read_bytes()
        assert hashlib.sha256(bundle).hexdigest()==source['sha256']
        env=UnityPy.load(bundle)
        wanted={(a['file'],int(a['asset']['m_PathID'])):a for a in entries if a['asset']['m_FileID']==0}
        seen=set()
        for obj in env.objects:
            key=(obj.assets_file.name,obj.path_id)
            if key not in wanted:
                continue
            assert obj.type.name=='TextAsset'
            tree=obj.read_typetree()
            payload=tree['m_Script']
            payload=payload.encode('utf-8','surrogateescape') if isinstance(payload,str) else bytes(payload)
            digest=hashlib.sha256(payload).hexdigest()
            (output/(digest+'.bin')).write_bytes(payload)
            state='opaque'
            text=None
            if payload.startswith(b'\x1bLua'):
                state='lua-bytecode'
            elif payload.startswith(b'\x1bLJ'):
                state='luajit-bytecode'
            else:
                try:
                    candidate=payload.decode('utf-8')
                    if '\0' not in candidate and sum(c.isprintable() or c in '\r\n\t' for c in candidate)/max(1,len(candidate))>.98:
                        state='utf8-text'
                        text=candidate
                except UnicodeError:
                    pass
            matches=[] if text is None else [dict(line=i+1,needle=needle,text=line[:240])
                for i,line in enumerate(text.splitlines()) for needle in NEEDLES if needle in line]
            records.append(dict(layer=source['layer'],bundle=source['relativePath'],bundleSha256=source['sha256'],
                assetPath=wanted[key]['path'],name=tree['m_Name'],file=key[0],pathId=str(obj.path_id),
                bytes=len(payload),sha256=digest,prefixHex=payload[:16].hex(),representation=state,matches=matches))
            seen.add(key)
        assert seen==set(wanted),'Unresolved file-local Lua asset reference'
        bundles.append(dict(path=source['path'],sha256=source['sha256'],layer=source['layer'],luaEntries=len(entries)))
    result=dict(schemaVersion=1,producer='UnityPy file-local TextAsset extraction; no execution',bundles=bundles,
        counts=dict(assets=len(records),opaque=sum(r['representation']=='opaque' for r in records)),records=records,
        limitations=['Scope is Lua-named assets in the previous explicit bundle index, not all disk or runtime Lua.',
                     'Opaque is an observed representation, not a claim of a cipher or absence of timing overrides.',
                     'No active base/update precedence, loader selection or hotfix installation observed.'])
    (cache/'lua-inventory.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(counts=result['counts'],bundles=len(bundles))))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--parent-cache',type=Path,default=Path('.cache/rea-arknights'))
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/lua-entity-order'))
    args=parser.parse_args()
    inspect(args.parent_cache,args.cache)
