#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Read shipped Unity timing settings and bounded native call candidates.

Byte scans are candidates, not a complete call graph. The fixedDeltaTime setter
candidate is independently checked against LLVM disassembly from its linked entry.
"""
import argparse
import bisect
import hashlib
import json
import struct
import subprocess
from pathlib import Path
import UnityPy


def inspect(cache,parent,objdump):
    linked=json.loads((cache/'linkage/linked-battle-methods.json').read_text())
    source=linked['sources']['binary']
    raw=Path(source['path']).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==source['sha256']
    game=Path(source['path']).parent
    managers=game/'Arknights_Data/globalgamemanagers'
    settings=managers.read_bytes()
    env=UnityPy.load(settings)
    timing=dict(source=dict(path=str(managers),sha256=hashlib.sha256(settings).hexdigest()),
        records=[dict(type=o.type.name,pathId=str(o.path_id),data=o.read_typetree())
                 for o in env.objects if o.type.name=='TimeManager'])
    assert len(timing['records'])==1
    (cache/'time-manager.json').write_text(json.dumps(timing,indent=2)+'\n',encoding='utf-8')
    symbols=json.loads((parent/'native-symbols.json').read_text())
    by={}
    for method in symbols:
        by.setdefault(int(method['address'],16),[]).append(method)
    starts=sorted(by)
    targets={int(m['address'],16):m for m in symbols if
        (m['type']=='UnityEngine.Time' and m['name'] in ['get_fixedDeltaTime','set_fixedDeltaTime']) or
        (m['type']=='Torappu.Battle.BattleController' and m['name']=='RestoreDeltaTimeScale')}
    pe=struct.unpack_from('<I',raw,60)[0]
    base=struct.unpack_from('<Q',raw,pe+24+24)[0]
    section_start=pe+24+struct.unpack_from('<H',raw,pe+20)[0]
    hits=[]
    for i in range(struct.unpack_from('<H',raw,pe+6)[0]):
        at=section_start+i*40
        size,rva,length,offset=struct.unpack_from('<IIII',raw,at+8)
        if not struct.unpack_from('<I',raw,at+36)[0]&0x20000000:
            continue
        for opcode in [0xe8,0xe9]:
            pos=offset
            while True:
                pos=raw.find(bytes([opcode]),pos,offset+length-4)
                if pos<0:
                    break
                address=base+rva+pos-offset
                target=address+5+struct.unpack_from('<i',raw,pos+1)[0]
                if target in targets:
                    owner=starts[bisect.bisect_right(starts,address)-1]
                    row=dict(address=hex(address),fileOffset=pos,opcode=hex(opcode),
                             target=targets[target],nearestLinkedMethods=by[owner])
                    if targets[target]['name']=='set_fixedDeltaTime':
                        assert address-owner<65536
                        result=subprocess.run([str(objdump),'--disassemble','--no-show-raw-insn',
                            '--start-address='+hex(owner),'--stop-address='+hex(address+5),source['path']],
                            check=True,capture_output=True,timeout=60)
                        lines=result.stdout.decode().splitlines()
                        row['verifiedInstruction']=next(line.strip() for line in lines
                            if line.strip().startswith(hex(address)[2:]+':') and 'callq' in line
                            and hex(target) in line)
                        row['containingDisassemblySha256']=hashlib.sha256(result.stdout).hexdigest()
                    hits.append(row)
                pos+=1
    report=dict(schemaVersion=1,source=source,candidates=hits,
        limitations=['Executable-section byte scan for E8/E9 relative transfers only; operands can resemble instructions.',
                     'Nearest linked methods are candidates; folded names are retained rather than arbitrarily selecting one.',
                     'Only rows with verifiedInstruction were independently checked at a decoded instruction boundary.',
                     'No negative inference about indirect calls, Lua, native Unity engine code or runtime configuration.'])
    (cache/'time-call-candidates.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(timeManager=timing['records'],transferCandidates=len(hits),
                         verifiedSetterCandidates=sum('verifiedInstruction' in x for x in hits))))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/tick-order'))
    parser.add_argument('--parent-cache',type=Path,default=Path('.cache/rea-arknights'))
    parser.add_argument('--objdump',type=Path,default=Path('C:/Program Files/LLVM/bin/llvm-objdump.exe'))
    args=parser.parse_args()
    inspect(args.cache,args.parent_cache,args.objdump)
