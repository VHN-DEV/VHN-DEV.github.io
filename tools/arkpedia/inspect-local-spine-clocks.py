#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Inspect selected local Spine event clocks without assuming active bundle order.

Requires local-extract dependencies and the repo's existing Spine Node parser.
Original skeletons remain in ignored cache; only hashes and clocks are archived.
"""
import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/local-extract'))
import aklz4  # noqa: F401,E402
import UnityPy  # noqa: E402

NODE_QUERY="""
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {parseSkel}=await import(pathToFileURL(process.argv[1]));
let input='';for await(const chunk of process.stdin)input+=chunk;
const items=JSON.parse(input);
for(const item of items){
 try { const parsed=parseSkel(await readFile(item.cachedSkeleton),undefined,
  {includeEventPayloads:true,includeExactDurations:true});
  item.clocks={durations:parsed.exactDurations,events:parsed.eventPayloads};
 }catch(e){item.error=String(e);}
 delete item.cachedSkeleton;
}
process.stdout.write(JSON.stringify(items));
"""


def inspect(game,cache,out,ids):
    cache.mkdir(parents=True,exist_ok=True)
    records=[]
    roots=[('base',game/'Arknights_Data/StreamingAssets/AB/Windows'),
           ('update',game/'Arknights_Data/PersistentData/Bundles')]
    for layer,root in roots:
        for character in ids:
            path=root/'chararts'/(character+'.ab')
            if not path.exists():
                continue
            bundle=path.read_bytes()
            env=UnityPy.load(bundle)
            for obj in env.objects:
                if obj.type.name!='TextAsset':
                    continue
                tree=obj.read_typetree()
                name=tree.get('m_Name','')
                if not name.endswith('.skel'):
                    continue
                raw=tree['m_Script']
                if isinstance(raw,str):
                    raw=raw.encode('utf-8','surrogateescape')
                else:
                    raw=bytes(raw)
                digest=hashlib.sha256(raw).hexdigest()
                dest=cache/(digest+'.skel')
                dest.write_bytes(raw)
                records.append(dict(character=character,layer=layer,bundle=str(path),
                    bundleSha256=hashlib.sha256(bundle).hexdigest(),pathId=str(obj.path_id),
                    skeletonName=name,skeletonSha256=digest,bytes=len(raw),cachedSkeleton=str(dest.resolve())))
    assert records,'No selected skeletons found'
    result=subprocess.run(['node','--input-type=module','-e',NODE_QUERY,str(ROOT/'tools/assets/skel.mjs')],
                          input=json.dumps(records),text=True,encoding='utf-8',capture_output=True,check=True,timeout=120)
    records=json.loads(result.stdout)
    report=dict(schemaVersion=1,researchDate='2026-12-06',producer='UnityPy extraction and existing repo Spine 3.8 parser',
                records=records,limitations=['Animation event times are float32 asset observations, not the fixed simulation quantum.',
                 'No active base/update precedence, runtime dispatch, attack-speed scaling, skill override or hit-resolution time established.',
                 'Selected character art only; parsing errors remain explicit.'])
    out.write_text(json.dumps(report,ensure_ascii=True,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(skeletons=len(records),errors=sum('error' in r for r in records),output=str(out))))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game',type=Path,default=Path('D:/YostarGames/Arknights_EN'))
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/local-spine-clocks'))
    parser.add_argument('--out',type=Path,default=Path('data/arkpedia-rea-local-spine-clocks.json'))
    parser.add_argument('--characters',nargs='+',default=['char_123_fang','char_503_rang','char_502_nblade','char_210_stward'])
    args=parser.parse_args()
    inspect(args.game,args.cache,args.out,args.characters)
