#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Controlled replay of shipped mitigation/interval code with declared stubs.

Never launches the game. Hotfix slots are zero, metadata is already initialized,
and GetFinalAtk/target-stat getters are explicit input stubs. This checks these
compiled fallback paths, not the complete damage pipeline or live hotfixes.
"""
import argparse
import hashlib
import json
import struct
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_64, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_RCX, UC_X86_REG_RDX, UC_X86_REG_R8, UC_X86_REG_R9, UC_X86_REG_RSP, UC_X86_REG_RIP, UC_X86_REG_RAX

ONE=1<<32
MASK=(1<<64)-1
REVIEWED_BINARY_SHA256='496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26'


def signed(n):
    n&=MASK
    return n-(1<<64) if n&(1<<63) else n


def multiply(a,b):
    return signed((a*b)>>32)


def division(a,b):
    assert b
    q,r=divmod(abs(a)<<32,abs(b))
    q+=r*2>=abs(b)
    return -q if (a<0)!=(b<0) else q


def verify(cache,out):
    index=json.loads((cache/'native-disassembly-index.json').read_text(encoding='utf-8'))
    raw=Path(index['source']['path']).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==index['source']['sha256']
    assert index['source']['sha256']==REVIEWED_BINARY_SHA256, 'Review hardcoded functions/metadata slots for this build first'
    linked=json.loads((cache/'linked-battle-methods.json').read_text(encoding='utf-8'))
    symbols=json.loads((cache/'native-symbols.json').read_text(encoding='utf-8'))
    base=int(linked['binary']['imageBase'],16)
    pe=struct.unpack_from('<I',raw,0x3c)[0]
    size=struct.unpack_from('<I',raw,pe+24+56)[0]
    section_start=pe+24+struct.unpack_from('<H',raw,pe+20)[0]
    uc=Uc(UC_ARCH_X86,UC_MODE_64)
    uc.mem_map(base,(size+4095)&~4095)
    for i in range(struct.unpack_from('<H',raw,pe+6)[0]):
        at=section_start+i*40
        rva,length,file=struct.unpack_from('<III',raw,at+12)
        if length:
            uc.mem_write(base+rva,raw[file:file+length])
    uc.mem_map(0x100000,0x10000)
    uc.mem_map(0x400000,4096)
    uc.mem_map(0x2000000,0x10000)
    uc.mem_map(0x3000000,0x10000)
    uc.mem_map(0x6000000,4096)
    def qword(address,value):
        uc.mem_write(address,struct.pack('<Q',value&MASK))
    for ordinal,pointer in enumerate([0x187b110d0,0x187bb0c08,0x187b87d88,0x187c07a48]):
        klass=0x2000000+ordinal*4096
        static=0x3000000+ordinal*4096
        qword(pointer,klass)
        qword(klass+0xb8,static)
        uc.mem_write(klass+0xe0,struct.pack('<I',1))
    min_factor=int(struct.unpack('<f',bytes(uc.mem_read(0x1862c9f94,4)))[0]*ONE)
    percent_factor=int(struct.unpack('<f',bytes(uc.mem_read(0x1862ca4f4,4)))[0]*ONE)
    assert min_factor==214748368 and percent_factor==42949672
    for offset,value in [(0,min_factor),(8,600*ONE),(16,10*ONE),(24,100*ONE)]:
        qword(0x3000000+offset,value)
    for offset,value in [(16,(1<<63)-1),(24,-(1<<63)),(32,ONE),(40,10*ONE),(48,ONE//2),(56,0)]:
        qword(0x3001000+offset,value)
    allowed=[]
    for key in ['damage-internal','attack-interval','fp-divide','precise-timer-update','precise-timer-consume','precise-timer-ready']:
        entry=next(r for r in index['records'] if r['id']==key)
        for region in entry['ranges']:
            allowed.append((int(region['start'],16),int(region['end'],16)))
    addresses=sorted(set(int(m['address'],16) for m in symbols))
    for address in [0x185a3b800,0x185a3b9a0,0x184175da0,0x185a3da10,0x185a3da20,0x185a5c940,0x185a5c4a0,
                    0x1851df0c0,0x1851df0f0,0x184175fe0,0x185a3da90,0x185a41050,0x185a41ca0]:
        end=next(a for a in addresses if a>address)
        assert end-address<65536
        allowed.append((address,end))
    state={}
    stubs={0x183996ab0:'atk',0x183a2a2a0:'def',0x183a2dd10:'res',0x183a2a770:'elementalRes'}
    def ret(value):
        rsp=uc.reg_read(UC_X86_REG_RSP)
        destination=struct.unpack('<Q',bytes(uc.mem_read(rsp,8)))[0]
        uc.reg_write(UC_X86_REG_RAX,value&MASK)
        uc.reg_write(UC_X86_REG_RSP,rsp+8)
        uc.reg_write(UC_X86_REG_RIP,destination)
    def hook(machine,address,length,user):
        if address in stubs:
            ret(state[stubs[address]])
        elif address==0x1804104b0:
            ret(0)  # Metadata pointers are explicitly supplied above.
        elif address==0x180410720:
            klass=uc.reg_read(UC_X86_REG_RCX)
            uc.mem_write(klass+0xe0,struct.pack('<I',1))
            ret(0)
        elif not any(begin<=address<end for begin,end in allowed):
            raise AssertionError(f'Unexpected execution outside declared code/stubs: {address:#x}')
    uc.hook_add(UC_HOOK_CODE,hook)
    def run(address,rcx,rdx=0,r8=0,r9=0):
        rsp=0x10f000-8
        qword(rsp,0x400000)
        for register,value in [(UC_X86_REG_RCX,rcx),(UC_X86_REG_RDX,rdx),(UC_X86_REG_R8,r8),(UC_X86_REG_R9,r9),(UC_X86_REG_RSP,rsp)]:
            uc.reg_write(register,value&MASK)
        uc.emu_start(address,0x400000,count=100000)
        return signed(uc.reg_read(UC_X86_REG_RAX))
    count=0
    vectors=[]
    for damage_type in range(1,6):
        for atk in [1,100,1000]:
            for defense in [0,20,200,1500]:
                for flat in [0,30,150]:
                    for ratio in [0,ONE//4,ONE//2]:
                        state.update(atk=atk*ONE,**{'def':defense*ONE,'res':defense*ONE,'elementalRes':defense*ONE})
                        uc.mem_write(0x6000000,struct.pack('<I',damage_type))
                        actual=run(0x1839a2f30,0x6000000,ratio,flat*ONE,0x5000000)
                        a=atk*ONE
                        floor=multiply(a,min_factor)
                        if damage_type==1:
                            expected=max(floor,a-multiply(max(0,(defense-flat)*ONE),ONE-ratio))
                        elif damage_type==2:
                            resistance=multiply(max(0,(defense-flat)*ONE),ONE-ratio)
                            expected=max(floor,multiply(multiply(a,max(0,100*ONE-resistance)),percent_factor))
                        elif damage_type==5:
                            expected=max(floor,multiply(multiply(a,max(0,100*ONE-max(0,defense*ONE))),percent_factor))
                        else:
                            expected=a
                        assert actual==expected,(damage_type,atk,defense,flat,ratio,actual,expected)
                        count+=1
                        if atk==1000 and defense==200 and flat==150 and ratio==ONE//2 and damage_type==1:
                            vectors.append(dict(type='physical',atk=atk,defense=defense,flatPenetration=flat,ratio='0.5',nativeRaw=str(actual),nativeValue=actual/ONE,existingSimulatorValue=max(atk-max(0,defense*.5-flat),atk*.05)))
    interval_vectors=[]
    for bat in [ONE//4,ONE,2*ONE]:
        for aspd in [0,5,10,20,100,600,700]:
            actual=run(0x1839a2de0,bat,aspd*ONE)
            expected=division(bat,division(min(600,max(10,aspd))*ONE,100*ONE))
            assert actual==expected,(bat,aspd,actual,expected)
            interval_vectors.append(dict(baseAttackTimeRaw=str(bat),attackSpeed=aspd,intervalRaw=str(actual)))
    # MathUtil's FP_LARGE_EPS is assigned FP.EN4. The native FP initializer
    # constructs this slot as FP.One / (100000 << 32), not a float epsilon.
    epsilon=run(0x185a3d680,ONE,100000*ONE)
    assert epsilon==42950
    qword(0x3003000,epsilon)
    qword(0x6000000,0x2004000)
    qword(0x2004000+0x178,0x181c5eb90)
    qword(0x2004000+0x180,0)
    timer_cases=0
    timer_boundaries=[]
    for period in [ONE//4,ONE,3*ONE]:
        for remaining in [epsilon-1,epsilon,epsilon+1,0,-1,-period,-3*period,period]:
            for delta in [0,1,ONE//30,4*period]:
                qword(0x6000000+16,period)
                qword(0x6000000+24,remaining)
                actual=run(0x181c5e920,0x6000000,delta)
                after=remaining-delta
                expected=max(0,division(-after,period)//ONE)+1 if after<epsilon else 0
                assert actual==expected,(period,remaining,delta,actual,expected)
                if actual:
                    assert run(0x181c5e7a0,0x6000000,actual)&255==1
                    retained=struct.unpack('<q',bytes(uc.mem_read(0x6000000+24,8)))[0]
                    assert retained==after+period*actual
                timer_cases+=1
                if period==ONE and delta==0:
                    timer_boundaries.append(dict(remainingRaw=str(remaining),expiredPeriods=actual))
    report=dict(schemaVersion=1,passed=True,source=index['source'],
                scope='Original CalculateDamageInternal and CalculateAttackInterval fallback machine code with explicit input stubs',
                tests=dict(mitigationCases=count,attackIntervalCases=len(interval_vectors),periodicTimerCases=timer_cases),
                constants=dict(minAttackFactorRaw=str(min_factor),percentFactorRaw=str(percent_factor),minimumAttackSpeed=10,maximumAttackSpeed=600,attackSpeedDivider=100),
                discrepancyVectors=vectors,intervalVectors=interval_vectors,
                periodicTimer=dict(epsilonRaw=str(epsilon),readyRule='remainingRaw < epsilonRaw (strict)',boundaryVectors=timer_boundaries,
                                   consumeRule='remaining += period * expiredCount; overshoot retained'),
                limitations=['GetFinalAtk and target-stat getters are supplied inputs, not the full pipeline.',
                             'Hotfix delegates are null and runtime metadata/class state is synthetic.',
                             'No game process or frame parity was observed; event/buff ordering is not certified.'])
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(passed=True,tests=report['tests'],discrepancies=vectors)))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights'))
    parser.add_argument('--out',type=Path,default=Path('data/arkpedia-native-mitigation-review.json'))
    args=parser.parse_args()
    verify(args.cache,args.out)
