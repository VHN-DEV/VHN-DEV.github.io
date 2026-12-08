#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Archive recovered-token provenance, decoded source facts and optional live state.

Never archives the token value or full decrypted game source.
"""
import argparse
import hashlib
import json
from datetime import datetime
from pathlib import Path


def read(path):return json.loads(path.read_text(encoding='utf-8-sig'))


def write(path,value):path.write_text(json.dumps(value,ensure_ascii=True,indent=2)+'\n',encoding='utf-8')


def build(cache,data):
    recovery=read(cache/'chatmask-recovery.json')
    decoding=read(cache/'lua-decoding.json')
    analysis=read(cache/'decoded-lua-timing.json')
    native=read(cache/'native-disassembly-index.json')
    ghidra=read(cache/'focused-ghidra-typed.json')
    replay=read(data/'arkpedia-chatmask-native-replay.json')
    for source in recovery['sources'].values():
        assert hashlib.sha256(Path(source['path']).read_bytes()).hexdigest()==source['sha256']
    assert hashlib.sha256((cache/'chatmask-fallback.bin').read_bytes()).hexdigest()==recovery['sha256']
    assert recovery['length']==32 and recovery['valueInRepository'] is False
    assert decoding['counts']==dict(payloads=292,decoded=292,text=292,bytecode=0)
    assert len(analysis['corpus'])==292 and len(analysis['patches'])==12 and not analysis['clockMatches']
    for row in decoding['records']:
        assert hashlib.sha256((cache/row['cachedFile']).read_bytes()).hexdigest()==row['plaintextSha256']
    assert len(native['records'])==len(ghidra['results'])==13
    addresses={r['start'] for r in native['records']}
    assert all(r['completed'] and r['pseudocode'] and r['address'] in addresses for r in ghidra['results'])
    assert replay['passed'] and replay['source']==native['source']==recovery['sources']['binary']
    records=[]
    for row in native['records']:
        assert hashlib.sha256((cache/row['output']).read_bytes()).hexdigest()==row['disassemblySha256']
        records.append({k:v for k,v in row.items() if k!='output'})
    running_path=cache/'live-combat-state-running.json'
    runtime_path=running_path if running_path.exists() else cache/'live-combat-state.json'
    runtime=read(runtime_path) if runtime_path.exists() else None
    stationary_path=cache/'live-combat-state-stationary.json'
    prior=[read(stationary_path)] if running_path.exists() and stationary_path.exists() else []
    runtime_validation=None
    if runtime:
        for capture in [*prior,runtime]:
            assert capture['source']['sha256']==native['source']['sha256']
            assert capture['targetMutation'] is False and capture['tokenValueRead'] is False
        samples=runtime['samples']
        assert len(samples)>=2
        first,last=samples[0],samples[-1]
        elapsed=(datetime.fromisoformat(last['timeUtc'])-datetime.fromisoformat(first['timeUtc'])).total_seconds()
        steps=[int(s['storedDeltaRaw']) for s in samples]
        frame_deltas=[b['frameCounter']-a['frameCounter'] for a,b in zip(samples,samples[1:])]
        time_deltas=[int(b['playTimeRaw'])-int(a['playTimeRaw']) for a,b in zip(samples,samples[1:])]
        hooks=[{**s['battleHooks'], 'DefaultGameMode.Tick':s['defaultGameModeTickHook']['Tick'],
                'PlayerData.get_chatMask':s['chatMaskGetterHook']['get_chatMask']} for s in samples]
        runtime_validation=dict(sampleCount=len(samples),elapsedWallSeconds=elapsed,
            frameAdvance=last['frameCounter']-first['frameCounter'],adjacentFrameAdvances=frame_deltas,
            adjacentPlayTimeRawAdvances=[str(n) for n in time_deltas],
            allFramesStableWithinSample=all(s['frameCounterStableWithinSample'] for s in samples),
            storedDeltaConstant=len(set(steps))==1,storedDeltaSeconds=steps[0]/2**32,
            playTimeEqualsFrameTimesStoredDelta=all(int(s['playTimeRaw'])==s['frameCounter']*d for s,d in zip(samples,steps)),
            adjacentPlayTimeEqualsFrameAdvanceTimesStoredDelta=all(t==f*d for t,f,d in zip(time_deltas,frame_deltas,steps)),
            selectedHooksAllNull=all(v is False for h in hooks for v in h.values()),
            selectedHookCount=len(hooks[0]),nativeFunctionVersions=sorted({s['nativeFunctionVersion'] for s in samples}))
    write(data/'arkpedia-chatmask-ghidra-review.json',dict(schemaVersion=1,sources=recovery['sources'],**ghidra))
    report=dict(schemaVersion=1,researchDate='2026-12-06',
        scope='Static getter fallback recovery, signed-container Lua decoding and reviewed activation chain; live state separately recorded',
        sources=recovery['sources'],recovery=recovery,
        decoding=dict(producer=decoding['producer'],counts=decoding['counts'],
                      records=[{k:v for k,v in row.items() if k!='cachedFile'} for row in decoding['records']],
                      limitations=decoding['limitations']),
        staticLuaAnalysis=analysis,nativeFunctions=records,
        provenance=dict(nativeLinkage='REA shipped metadata/native linker invoked as library, separate from MCP Evidence',
                        disassembly=native['producer'],ghidra=ghidra['producer']),
        validation=dict(decryptedUtf8Payloads=292,hashedPlaintexts=292,reviewedListedPatches=12,
                        focusedGhidraFunctions=13,nativeReplayCases=sum(replay['tests'].values()),nativeReplayTests=replay['tests']),
        runtimeObservation=runtime,
        priorRuntimeObservations=prior,
        runtimeValidation=runtime_validation,
        runtimeStatus='captured-frame-counter-advanced' if runtime and runtime['frameCounterAdvanced'] else
                      'captured-without-frame-advance' if runtime else 'not-observed-awaiting-running-native-client',
        limitations=['Recovered fallback is not claimed to be the result of a live hotfixed getter.',
                     'Container signature authenticity was not verified; raw source and token value stay outside Git.',
                     'Named patches and compatibility defaults are not proof of successful live installation.',
                     'No direct clock-name matches applies only to this decoded corpus; indirect/other-version effects remain open.',
                     'A bounded live read, when present, is not a full execution trace or complete Lua module inventory.'],
        report='docs/REA-DECODED-LUA-TIMING.md')
    write(data/'arkpedia-decoded-lua-timing-review.json',report)
    print(json.dumps(dict(validation=report['validation'],runtimeStatus=report['runtimeStatus'],tokenValueInRepository=False)))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/chatmask'))
    parser.add_argument('--data',type=Path,default=Path('data'))
    args=parser.parse_args();build(args.cache,args.data)
