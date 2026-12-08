#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Archive source-checked Lua-loader and queue-order research, without raw assets."""
import argparse
import hashlib
import json
from pathlib import Path


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write(path,value):
    path.write_text(json.dumps(value,ensure_ascii=True,indent=2)+'\n',encoding='utf-8')


def build(cache,data):
    linked=read(cache/'linkage/linked-battle-methods.json')
    generics=read(cache/'linkage/queue-generic-methods.json')
    usages=read(cache/'linkage/generic-usage-names.json')
    index=read(cache/'native-disassembly-index.json')
    ghidra=read(cache/'focused-ghidra-typed.json')
    lua=read(cache/'lua-inventory.json')
    replay=read(data/'arkpedia-native-entity-order-replay.json')
    for source in [*linked['sources'].values(),*lua['bundles']]:
        assert hashlib.sha256(Path(source['path']).read_bytes()).hexdigest()==source['sha256']
    assert replay['passed'] and replay['source']==index['source']==linked['sources']['binary']
    assert generics['sources']==usages['sources']==linked['sources'] and not generics['issues']
    assert len(index['records'])==len(ghidra['results'])==33
    indexed={r['start'] for r in index['records']}
    assert all(r['completed'] and r['pseudocode'] and r['address'] in indexed for r in ghidra['results'])
    assert lua['counts']==dict(assets=292,opaque=292)
    for record in lua['records']:
        payload=cache/'lua-payloads'/(record['sha256']+'.bin')
        assert hashlib.sha256(payload.read_bytes()).hexdigest()==record['sha256']
    records=[]
    for record in index['records']:
        assert hashlib.sha256((cache/record['output']).read_bytes()).hexdigest()==record['disassemblySha256']
        records.append({k:v for k,v in record.items() if k!='output'})
    extra_types=['Torappu.Lua.LuaScriptLoaderUtil','Torappu.Lua.LuaManager','Torappu.Lua.LuaBattleMgr',
        'Torappu.Lua.LuaOptions','Torappu.DB.ConverterFactory','Torappu.DB.CrypticConverter_A',
        'Torappu.DB.CrypticConverter_B','Torappu.DB.CrypticConverter','Torappu.DB.DBOptions',
        'Torappu.DB.IConverter','System.UInt32','System.Int32','System.Security.Cryptography.SymmetricAlgorithm']
    retained=set(extra_types)|{'Torappu.Battle.BObject','Torappu.Battle.ObjectManager'}
    fields=[f for f in linked['fields'] if f['type'] in retained and not f['name'].startswith('__Hotfix')]
    slot_types={'System.Security.Cryptography.SymmetricAlgorithm','Torappu.DB.IConverter'}
    slots=[m for m in linked['methods'] if m['type'] in slot_types and m.get('slot',65535)!=65535]
    sources=linked['sources']
    write(data/'arkpedia-native-lua-entity-order-ghidra.json',dict(schemaVersion=1,sources=sources,**ghidra))
    report=dict(schemaVersion=1,researchDate='2026-12-06',
        scope='Compiled object queue ordering and static Lua loader/decoder dependencies; active Lua behavior unverified',
        sources=sources,provenance=dict(linkage=linked['producer'],generics=generics['producer'],
                                     ghidra=ghidra['producer'],disassembly=index['producer']),
        functions=records,fields=fields,converterVirtualSlots=slots,
        genericLinkage=dict(totalInstances=generics['totalInstances'],queueInstances=len(generics['instances']),
                            reportedIssues=len(generics['issues']),instances=generics['instances']),
        concreteMethodRefUsages=usages['usages'],
        objectQueue=dict(comparator='Descending signed priority, then ascending unsigned instanceUid',
            compareAddress='0x183997cf0',entityCompareAddress='0x183a19750',
            entityCompareRule='Entity.CompareTo(Entity) compares unsigned UID only',
            addAddress='0x1847b40e0',insertion='Insert before first existing entry for which incoming.CompareTo(existing) <= 0; else append',
            duplicateKeyRule='Not stable FIFO for exact equal comparator keys',
            uidAllocation=dict(address='0x183998210',counterStaticOffset=0,uidInstanceOffset=24,
                               rule='Increment uint32 counter with wrap; assign on allocation callback'),
            snapshots=dict(earlyAddress='0x180676690',lateAddress='0x180676860',
                           rule='Each pass independently snapshots validAndBorned queue entries before callbacks',
                           validity='No recheck between snapshot capture and virtual callback dispatch; callbacks may check internally')),
        luaCorpus=lua,
        luaDependency=dict(status='unresolved-decoding-input-and-active-runtime-selection',
            optionsDefaultConverterType=2,converter='Torappu.DB.CrypticConverter_A',
            decodeAddress='0x1834f4020',tokenSource='Singleton<PlayerData>.instance.chatMask',
            tokenLengthCheck=32,tokenValueRetained=False,
            staticDecoder=dict(algorithm='RijndaelManaged',modeEnum=1,paddingEnum=2,
                               key='UTF8(token.Substring(0,16))',
                               iv='first 16 content bytes XOR first 16 bytes of UTF8(token.Substring(16,16))',
                               ciphertext='content after 16-byte prefix'),
            successfulDecryption=False,activeTimingOverrideObserved=False,
            boundary='No active Lua/DB options, decoding token value or installed hotfix chain established'),
        validation=dict(focusedGhidraFunctions=33,replayCases=sum(replay['tests'].values()),tests=replay['tests'],
                        sourceHashesVerified=True,luaPayloadHashesVerified=292),
        reproduction=dict(linkerExtraTypes=extra_types,genericInstances=True,
                          genericUsageAddresses=[u['address'] for u in usages['usages']],
                          methodSelection='tools/arkpedia/lua-entity-order-methods.json'),
        limitations=['No live game, Lua/hotfix installation or current decoding token observed.',
                     'Lua corpus is scoped to previously indexed bundles, not all disk/runtime modules.',
                     'Queue replay list storage, metadata and callback internals are explicit stubs.',
                     'Ordering is for the object manager, not every targeting, physics or event-priority tie.',
                     'Priority changes, counter reset callers and all pool lifecycle paths remain unverified.',
                     'Ghidra signatures are inferred and metadata labels are analyst-applied; warnings retained.'],
        report='docs/REA-LUA-AND-ENTITY-ORDER.md')
    write(data/'arkpedia-native-lua-entity-order-review.json',report)
    print(json.dumps(dict(functions=33,replayCases=report['validation']['replayCases'],lua=lua['counts'],hashesVerified=True)))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/lua-entity-order'))
    parser.add_argument('--data',type=Path,default=Path('data'))
    args=parser.parse_args()
    build(args.cache,args.data)
