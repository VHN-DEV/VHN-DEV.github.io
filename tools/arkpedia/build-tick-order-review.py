#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Archive source-checked tick/skill evidence separately from MCP Evidence."""
import argparse
import hashlib
import json
import re
from pathlib import Path


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write(path,data):
    path.write_text(json.dumps(data,ensure_ascii=True,indent=2)+'\n',encoding='utf-8')


def build(cache,data):
    linked=read(cache/'linkage/linked-battle-methods.json')
    index=read(cache/'native-disassembly-index.json')
    ghidra=read(cache/'focused-ghidra-typed.json')
    timing=read(cache/'time-manager.json')
    transfers=read(cache/'time-call-candidates.json')
    replay=read(data/'arkpedia-native-tick-order-replay.json')
    for source in [*linked['sources'].values(),timing['source']]:
        assert hashlib.sha256(Path(source['path']).read_bytes()).hexdigest()==source['sha256']
    assert index['source']==linked['sources']['binary']==replay['source']==transfers['source']
    addresses={r['start'] for r in index['records']}
    assert len(ghidra['results'])==len(addresses)==39
    assert all(r['completed'] and r['pseudocode'] and r['address'] in addresses for r in ghidra['results'])
    assert replay['passed']
    assert replay['clockVectors'][0]['deltaRaw']=='143165440'
    by_address={}
    for method in linked['methods']:
        if method.get('address'):
            by_address.setdefault(method['address'],[]).append(dict(type=method['type'],name=method['name']))
    records=[]
    referenced_targets=set()
    for row in index['records']:
        disassembly=(cache/row['output']).read_bytes()
        assert hashlib.sha256(disassembly).hexdigest()==row['disassemblySha256']
        calls=[]
        for line in disassembly.decode().splitlines():
            match=re.match(r'^([0-9a-f]+):\s+callq\s+(0x[0-9a-f]+)',line)
            if match:
                calls.append(dict(address='0x'+match[1],target=match[2]))
                referenced_targets.add(match[2])
        records.append({**{k:v for k,v in row.items() if k!='output'},
                        'directCallsInAddressOrder':calls,
                        'callOrderCaveat':'Address order is not path order; consult control flow. Indirect calls are omitted.'})
    types={'Torappu.GlobalConsts','Torappu.Battle.BattleController','Torappu.Battle.ObjectManager',
           'Torappu.Battle.BasicSkill','Torappu.Battle.BasicSkill+Behaviour','Torappu.Battle.Entity',
           'Torappu.Battle.Character','Torappu.Battle.CastSkill','Torappu.Battle.ContinuousSkill',
           'Torappu.Battle.NextAttackOrCombatSkill','Torappu.Battle.GameMode.IGameMode',
           'Torappu.Battle.GameMode.GameModeFactory+DefaultGameMode'}
    slots=[dict(type=m['type'],name=m['name'],slot=m['slot'],
                classVtableOffset=None if m['type']=='Torappu.Battle.GameMode.IGameMode' else hex(0x138+16*m['slot']),
                address=m.get('address'),flags=m['flags'])
           for m in linked['methods'] if m['type'] in types and m['slot']!=65535]
    fields=[f for f in linked['fields'] if f['type'] in types and not f['name'].startswith('__Hotfix')]
    write(data/'arkpedia-native-tick-order-ghidra.json',dict(schemaVersion=1,sources=linked['sources'],**ghidra))
    phases=['advance frame and play-time counters','tweens, cost, no-enemy timer and decks',
            'object fixed update','optional UI; map update','LevelScript actions, LevelScript events, checker',
            'queued player operations or replay input','delayed buff recycling and conditional physics',
            'dialog; conditional coroutines; global buffs','global environment','object late fixed update']
    report=dict(schemaVersion=1,researchDate='2026-12-06',
        scope='Shipped default timestep and compiled partial ordering; no live-frame-parity claim',
        sources=linked['sources'],timeManager=timing,
        provenance=dict(linkage=linked['producer'],ghidra=ghidra['producer'],disassembly=index['producer'],
                        slotExtraction='v29 32-byte method records; token independently checked against REA decoder before reading flags/slot'),
        clock=dict(initializer='0x185a3e350',fpConversionStart='0x185a3e625',
            unityGetter='0x185ecc720',cachedConstantOffset=64,battleDeltaOffset=72,
            shippedDefaultFloat=0.03333330154418945,shippedDefaultRaw='143165440',halfRaw='71582720',
            nominalHz=30,authority='Shipped setting plus compiled conversion/reset path; current runtime Unity/Lua state unobserved',
            resetStore='0x183981695',restoreStore='0x1839823fd',stepOverrideStore='0x183981450'),
        defaultMode=dict(address='0x18096d2f0',rule='One action invocation when local stop flag is clear; zero when set'),
        normalBattlePhases=phases,
        localCharacterOrder=['buffs','alive check','HP/EP recovery','SP recovery',
                             'subsequent entity ability/controller work','unit work','character work',
                             'virtual skill OnTick','behaviour OnTick in array order'],
        castContract=[dict(available=False,events=['IsAvailable'],result=False),
                      dict(available=True,doCast=False,events=['IsAvailable','DoCast','behaviour OnCastFailed in array order'],result=False),
                      dict(available=True,doCast=True,events=['IsAvailable','DoCast','virtual OnCastSucceed'],result=True)],
        functions=records,fields=fields,virtualSlots=slots,
        directCalleeAliases={target:by_address.get(target,[]) for target in sorted(referenced_targets)},
        vtableOffsetCaveat='Class vtable base 0x138 plus 16-byte entries matches inspected x64 dispatches; interface slots are relative to interface maps, not class-base offsets.',
        timingTransferCandidates=transfers,
        validation=dict(focusedGhidraFunctions=39,replayCases=sum(replay['tests'].values()),tests=replay['tests'],
                        replayReceipt='data/arkpedia-native-tick-order-replay.json'),
        limitations=['No live Unity state, Lua setter use, hotfix selection or complete frame parity observed.',
                     'Normal-path partial order; special game modes, reentrancy, queue ties and object creation/removal remain open.',
                     'Replay virtual callbacks and Unity getter are explicit stubs; callback internals are not certified.',
                     'Inferred Ghidra parameters and folded method names can mislead; all candidates/warnings retained.',
                     'E8/E9 candidates are not a complete call graph; only verifiedInstruction rows have independent boundary validation.'],
        report='docs/REA-TICK-AND-SKILL-ORDER.md')
    write(data/'arkpedia-native-tick-order-review.json',report)
    print(json.dumps(dict(functions=39,replayCases=report['validation']['replayCases'],sourceHashesVerified=True)))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/tick-order'))
    parser.add_argument('--data',type=Path,default=Path('data'))
    args=parser.parse_args()
    build(args.cache,args.data)
