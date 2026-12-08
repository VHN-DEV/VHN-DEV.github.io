#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Replay bounded clock and dispatch code with explicit synthetic dependencies.

This is original-instruction replay, not a live game trace. Virtual callbacks,
Unity object checks, array lengths and metadata/class initialization are stubs.
"""
import argparse
import hashlib
import json
import struct
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_64, UC_HOOK_CODE
from unicorn.x86_const import (UC_X86_REG_RCX, UC_X86_REG_RDX, UC_X86_REG_R8,
    UC_X86_REG_R9, UC_X86_REG_RSP, UC_X86_REG_RIP, UC_X86_REG_RAX, UC_X86_REG_XMM0)

SHA='496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26'
ONE=1<<32
MASK=(1<<64)-1


def verify(cache,out):
    index=json.loads((cache/'native-disassembly-index.json').read_text())
    raw=Path(index['source']['path']).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==index['source']['sha256']==SHA
    pe=struct.unpack_from('<I',raw,60)[0]
    base=struct.unpack_from('<Q',raw,pe+24+24)[0]
    image_size=struct.unpack_from('<I',raw,pe+24+56)[0]
    sections=pe+24+struct.unpack_from('<H',raw,pe+20)[0]
    uc=Uc(UC_ARCH_X86,UC_MODE_64)
    uc.mem_map(base,(image_size+4095)&~4095)
    for i in range(struct.unpack_from('<H',raw,pe+6)[0]):
        rva,size,offset=struct.unpack_from('<III',raw,sections+i*40+12)
        if size:
            uc.mem_write(base+rva,raw[offset:offset+size])
    for address,size in [(0x100000,0x10000),(0x400000,0x10000),(0x2000000,0x10000),
                         (0x3000000,0x10000),(0x5000000,0x10000)]:
        uc.mem_map(address,size)
    def qword(address,value):
        uc.mem_write(address,struct.pack('<Q',value&MASK))
    def getq(address):
        return struct.unpack('<Q',bytes(uc.mem_read(address,8)))[0]
    def dword(address,value):
        uc.mem_write(address,struct.pack('<I',value))
    # Map only the class/static slots needed by the selected fallback paths.
    slots=[0x187b065e0,0x187c13630,0x187b08980,0x187b2f928,0x187bb0c08,0x187ae30b8]
    for i,pointer in enumerate(slots):
        klass=0x2000000+i*4096
        qword(pointer,klass)
        qword(klass+0xb8,0x3000000+i*4096)
        dword(klass+0xe0,1)
    qword(0x3004000+0x30,ONE//2)  # FP.Half
    selected=['global-clock-init','restore-delta','step-delta','default-mode-tick',
              'skill-tick','skill-cast','skill-start']
    allowed=[(int(r['start'],16),int(r['end'],16)) for item in index['records']
             if item['id'] in selected for r in item['ranges']]
    events=[]
    state={}
    stubs={}
    def ret(value=0):
        rsp=uc.reg_read(UC_X86_REG_RSP)
        destination=getq(rsp)
        uc.reg_write(UC_X86_REG_RAX,value&MASK)
        uc.reg_write(UC_X86_REG_RSP,rsp+8)
        uc.reg_write(UC_X86_REG_RIP,destination)
    def callback(name,result=0):
        def action():
            events.append(name)
            ret(result)
        return action
    stubs[0x1804104b0]=lambda:ret()  # metadata already supplied
    stubs[0x180410720]=lambda:ret()  # class init already supplied
    stubs[0x18040ff90]=lambda:ret()  # GC barrier, synthetic object graph
    stubs[0x185ebec60]=lambda:ret(uc.reg_read(UC_X86_REG_RCX)==0)  # Unity Object == null
    stubs[0x183f64f60]=lambda:ret(state['behaviours'])  # array length
    def fixed_delta():
        bits=struct.unpack('<I',struct.pack('<f',state['fixedDelta']))[0]
        uc.reg_write(UC_X86_REG_XMM0,bits)
        ret()
    stubs[0x185ecc720]=fixed_delta
    def hook(uc,address,size,user):
        if address in stubs:
            stubs[address]()
        elif not any(begin<=address<end for begin,end in allowed):
            raise AssertionError('Unmodelled execution: '+hex(address))
    uc.hook_add(UC_HOOK_CODE,hook)
    def run(address,rcx=0,rdx=0):
        events.clear()
        prefix=0x38 if address==0x185a3e625 else 0
        rsp=0x10f000-8-prefix
        qword(rsp+prefix,0x400000)
        for reg,value in [(UC_X86_REG_RSP,rsp),(UC_X86_REG_RCX,rcx),(UC_X86_REG_RDX,rdx),
                          (UC_X86_REG_R8,0),(UC_X86_REG_R9,0)]:
            uc.reg_write(reg,value&MASK)
        uc.emu_start(address,0x400000,count=100000)
        assert uc.reg_read(UC_X86_REG_RIP)==0x400000,'Instruction budget exhausted'
        return uc.reg_read(UC_X86_REG_RAX),list(events)
    timer=json.loads((cache/'time-manager.json').read_text())
    fixed=timer['records'][0]['data']['Fixed Timestep']
    clock_vectors=[]
    # Deliberately start at the FP clock portion of the initializer; regex/layer
    # construction earlier in .cctor is outside this replay's scope.
    for value in [fixed,1/30,1/60,0.02,0.05]:
        state['fixedDelta']=value
        run(0x185a3e625)
        f32=struct.unpack('<f',struct.pack('<f',value))[0]
        expected=int(struct.unpack('<f',struct.pack('<f',f32*ONE))[0])
        actual=getq(0x3001000+64)
        half=getq(0x3001000+72)
        assert actual==expected and half==expected//2
        run(0x183982350)
        assert getq(0x3002000+72)==actual
        for override in [0,1,ONE//60,ONE,2*ONE]:
            run(0x1839813e0,override)
            assert getq(0x3002000+72)==override
            run(0x183982350)
            assert getq(0x3002000+72)==actual
        clock_vectors.append(dict(unityFixedDeltaFloat=f32,deltaRaw=str(actual),halfRaw=str(half)))
    # Default game mode: exactly one delegate call when its stop flag is clear.
    mode,delegate=0x5000000,0x5001000
    qword(delegate+0x18,0x400100)
    stubs[0x400100]=callback('battle-tick')
    mode_vectors=[]
    for stopped in [0,1]:
        uc.mem_write(mode+16,bytes([stopped]))
        _,observed=run(0x18096d2f0,mode,delegate)
        expected=[] if stopped else ['battle-tick']
        assert observed==expected
        mode_vectors.append(dict(stopFlag=stopped,events=observed))
    # BasicSkill.Tick: virtual OnTick first, then behaviour OnTick in array order.
    skill,klass,array=0x5002000,0x2007000,0x5003000
    qword(skill,klass)
    qword(klass+0x5d8,0x400110)
    stubs[0x400110]=callback('skill-OnTick')
    qword(skill+216,array)
    for i in range(3):
        behaviour,bklass=0x5004000+i*0x100,0x2008000+i*0x400
        qword(array+32+i*8,behaviour)
        qword(behaviour,bklass)
        qword(bklass+0x218,0x400200+i*16)
        stubs[0x400200+i*16]=callback('behaviour-'+str(i)+'-OnTick')
        qword(bklass+0x1a8,0x400300+i*16)
        stubs[0x400300+i*16]=callback('behaviour-'+str(i)+'-OnCastFailed')
    tick_vectors=[]
    for owner in [0,0x5006000]:
        for count in range(4):
            state['behaviours']=count
            dword(array+24,count)
            qword(skill+168,owner)
            _,observed=run(0x1806f1eb0,skill)
            expected=['skill-OnTick']+['behaviour-'+str(i)+'-OnTick' for i in range(count)] if owner else []
            assert observed==expected,(owner,count,observed)
            tick_vectors.append(dict(ownerPresent=bool(owner),behaviours=count,events=observed))
    # Cast: availability -> DoCast -> success callback, or behaviour failure.
    cast_vectors=[]
    for available in [0,1]:
        for succeeds in [0,1]:
            qword(klass+0x268,0x400120)
            qword(klass+0x448,0x400130)
            qword(klass+0x518,0x400140)
            stubs[0x400120]=callback('IsAvailable',available)
            stubs[0x400130]=callback('DoCast',succeeds)
            stubs[0x400140]=callback('OnCastSucceed')
            state['behaviours']=3
            dword(array+24,3)
            returned,observed=run(0x1806ed950,skill)
            expected=['IsAvailable']
            if available:
                expected+=['DoCast']+(['OnCastSucceed'] if succeeds else ['behaviour-'+str(i)+'-OnCastFailed' for i in range(3)])
            assert observed==expected and (returned&255)==bool(available and succeeds)
            cast_vectors.append(dict(available=bool(available),doCastSucceeds=bool(succeeds),events=observed,returned=bool(returned&255)))
    # Pending start callback is invoked before the original code clears its slot.
    def pending_start():
        assert getq(skill+232)==delegate, 'Callback slot was cleared before invocation'
        events.append('pending-start')
        ret()
    stubs[0x400150]=pending_start
    qword(delegate+0x18,0x400150)
    start_vectors=[]
    for pending in [0,delegate]:
        qword(skill+232,pending)
        _,observed=run(0x1806ede20,skill)
        assert observed==(['pending-start'] if pending else []) and getq(skill+232)==0
        start_vectors.append(dict(pending=bool(pending),events=observed,cleared=True))
    report=dict(schemaVersion=1,passed=True,source=index['source'],
        producer='Unicorn original-instruction replay with allowlisted code and explicit stubs',
        tests=dict(clockInputs=5,overrideRestoreCases=25,defaultModeCases=2,skillTickCases=8,castCases=4,pendingStartCases=2),
        clockVectors=clock_vectors,defaultModeVectors=mode_vectors,skillTickVectors=tick_vectors,
        castVectors=cast_vectors,pendingStartVectors=start_vectors,
        limitations=['Unity fixedDeltaTime getter is an input stub; runtime Lua writes are not observed.',
          'Clock replay starts at 0x185a3e625, not the beginning of GlobalConsts .cctor.',
          'Virtual callbacks only record order; their internal behavior and derived overrides are not replayed.',
          'No live game, full frame/event ordering, exception path or hotfix parity established.'])
    out.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(passed=True,tests=report['tests'],defaultClock=clock_vectors[0])))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/tick-order'))
    parser.add_argument('--out',type=Path,default=Path('data/arkpedia-native-tick-order-replay.json'))
    args=parser.parse_args()
    verify(args.cache,args.out)
