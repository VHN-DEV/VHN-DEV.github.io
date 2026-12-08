#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Capture bounded static instructions with PE unwind ranges and source hashes.

LLVM output is independent tool evidence, not REA MCP Evidence. The target is
never loaded or executed. Leaf fallback bounds are explicitly marked.
"""
import argparse
import hashlib
import json
import struct
import subprocess
from pathlib import Path

METHODS=[
 ('fp-multiply','Torappu.FP','op_Multiply'),('fp-round','Torappu.FP','Round'),
 ('fp-divide','Torappu.FP','op_Division'),
 ('fp-init','Torappu.FP','.cctor'),
 ('attribute-formula','Torappu.Battle.Attributes','_CalculateAttributeValue'),
 ('attribute-round','Torappu.Battle.Attributes','GetValueRoundToInt'),
 ('damage-internal','Torappu.Battle.BattleFormula','CalculateDamageInternal'),
 ('attack-interval','Torappu.Battle.BattleFormula','CalculateAttackInterval'),
 ('formula-constants','Torappu.Battle.BattleFormula','.cctor'),
 ('skill-sp-recovery','Torappu.Battle.BasicSkill','UpdateSpRecovery'),
 ('skill-sp-spend','Torappu.Battle.BasicSkill','ReduceSp'),
 ('skill-tick','Torappu.Battle.BasicSkill','OnTick'),
 ('battle-tick','Torappu.Battle.BattleController','OnTick'),
 ('sp-controller-tick','Torappu.Battle.Entity+SpController','OnTick'),
 ('sp-controller-recover','Torappu.Battle.Entity+SpController','_RecoverMp'),
 ('sp-on-attack','Torappu.Battle.Entity+SpController','OnOutputAttackOrHeal'),
 ('sp-on-hit','Torappu.Battle.Entity+SpController','OnTakeDamage'),
 ('final-attack','Torappu.Battle.BattleFormula+AttackInfo','GetFinalAtk'),
 ('battle-clock-init','Torappu.Battle.BattleController','.cctor'),
 ('battle-delta-fp','Torappu.Battle.BattleController','get_deltaPlayTimeFP'),
 ('battle-fixed-update','Torappu.Battle.BattleController','FixedUpdate'),
 ('precise-timer-update','Torappu.PrecisePeriodicTimer','UpdateMultiple'),
 ('precise-timer-consume','Torappu.PrecisePeriodicTimer','NextMultiple'),
 ('mathutil-gt-fp','Torappu.MathUtil','GT','0x185a412a0'),
 ('mathutil-init','Torappu.MathUtil','.cctor'),
 ('precise-timer-ready','Torappu.PrecisePeriodicTimer','get_isReady'),
 ('sp-controller-rate','Torappu.Battle.Entity+SpController','UpdateSpRecoveryPerSec'),
]


def capture(cache,objdump,methods=None,linkage=None):
    linked=json.loads((linkage or cache/'linked-battle-methods.json').read_text(encoding='utf-8'))
    binary=Path(linked['sources']['binary']['path'])
    raw=binary.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==linked['sources']['binary']['sha256']
    base=int(linked['binary']['imageBase'],16)
    pe=struct.unpack_from('<I',raw,0x3c)[0]
    section_count=struct.unpack_from('<H',raw,pe+6)[0]
    optional_size=struct.unpack_from('<H',raw,pe+20)[0]
    sections=[]
    for i in range(section_count):
        at=pe+24+optional_size+i*40
        size,rva,file_size,file_offset=struct.unpack_from('<4I',raw,at+8)
        sections.append((rva,file_size,file_offset))
    def offset(rva,size):
        matches=[file+rva-start for start,length,file in sections if start<=rva and rva+size<=start+length]
        assert len(matches)==1,'Unambiguous file-backed range required'
        return matches[0]
    unwind_rva,unwind_size=struct.unpack_from('<II',raw,pe+24+112+3*8)
    assert unwind_size%12==0
    entries=list(struct.iter_unpack('<III',raw[offset(unwind_rva,unwind_size):offset(unwind_rva,unwind_size)+unwind_size]))
    unwind={entry[0]:entry for entry in entries}
    def primary(entry,seen=None):
        seen=set() if seen is None else seen
        assert entry not in seen,'Cyclic unwind chain'
        seen.add(entry)
        at=offset(entry[2],4)
        flags=raw[at]>>3
        if flags&4:
            codes=raw[at+2]
            parent_at=offset(entry[2]+4+((codes+1)//2)*4,12)
            return primary(struct.unpack_from('<III',raw,parent_at),seen)
        return entry
    chains={}
    for entry in entries:
        chains.setdefault(primary(entry),[]).append(entry)
    next_addresses=sorted(set(int(m['address'],16) for m in linked['methods'] if m['state']=='code'))
    out=cache/'native-disassembly'
    out.mkdir(parents=True,exist_ok=True)
    records=[]
    for spec in methods if methods is not None else METHODS:
        key,type_name,name=spec[:3]
        matches=[m for m in linked['methods'] if m['type']==type_name and m['name']==name and m['state']=='code']
        if len(spec)>3:
            matches=[m for m in matches if m['address']==spec[3]]
        assert len(matches)==1,(type_name,name)
        method=matches[0]
        start=int(method['address'],16)
        if start-base in unwind:
            selected_ranges=sorted(chains[primary(unwind[start-base])])
            bounds='PE RUNTIME_FUNCTION and all chained unwind fragments sharing its primary'
        else:
            end=next(a for a in next_addresses if a>start)
            assert end-start<=65536,'Leaf fallback exceeds bounded range allowance'
            selected_ranges=[(start-base,end-base,0)]
            bounds='Next linked method address; may include padding/unlinked leaf code'
        chunks,ranges=[],[]
        for begin,end,info in selected_ranges:
            at=offset(begin,end-begin)
            args=[str(objdump),'--disassemble','--no-show-raw-insn',f'--start-address={hex(base+begin)}',f'--stop-address={hex(base+end)}',str(binary)]
            result=subprocess.run(args,capture_output=True,check=True,timeout=60)
            chunks.append(result.stdout)
            ranges.append(dict(start=hex(base+begin),end=hex(base+end),fileOffset=at,
                               codeSha256=hashlib.sha256(raw[at:at+end-begin]).hexdigest()))
        output=b'\n'.join(chunks)
        (out/(key+'.txt')).write_bytes(output)
        records.append(dict(id=key,method=method,start=hex(start),bounds=bounds,ranges=ranges,
                            disassemblySha256=hashlib.sha256(output).hexdigest(),
                            output='native-disassembly/'+key+'.txt'))
    report=dict(schemaVersion=1,producer='LLVM static disassembly, separate from REA Evidence',
                source=linked['sources']['binary'],records=records,
                limitations=['Static shipped-code analysis does not establish runtime hotfix selection or frame parity.',
                             'Unwind declarations bound compiler regions, not every semantic call path.'])
    (cache/'native-disassembly-index.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(captured=len(records),index=str(cache/'native-disassembly-index.json'))))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights'))
    parser.add_argument('--objdump',type=Path,default=Path('C:/Program Files/LLVM/bin/llvm-objdump.exe'))
    parser.add_argument('--methods',type=Path,help='Explicit JSON method selection, replacing the default review set')
    parser.add_argument('--linkage',type=Path,help='Existing REA library linkage report; source hashes are checked')
    args=parser.parse_args()
    capture(args.cache,args.objdump,json.loads(args.methods.read_text(encoding='utf-8')) if args.methods else None,args.linkage)
