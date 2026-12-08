#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Replay reviewed getter/prefix branches; no game execution or account reads."""
import argparse
import hashlib
import json
import struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_64,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_RAX,UC_X86_REG_RCX,UC_X86_REG_RDX,UC_X86_REG_R8,UC_X86_REG_RSP,UC_X86_REG_RIP


def verify(cache,out):
    index=json.loads((cache/'native-disassembly-index.json').read_text())
    raw=Path(index['source']['path']).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==index['source']['sha256']=='496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26'
    pe=struct.unpack_from('<I',raw,60)[0]
    base=struct.unpack_from('<Q',raw,pe+48)[0]
    size=struct.unpack_from('<I',raw,pe+80)[0]
    sections=pe+24+struct.unpack_from('<H',raw,pe+20)[0]
    uc=Uc(UC_ARCH_X86,UC_MODE_64);uc.mem_map(base,(size+4095)&~4095)
    for i in range(struct.unpack_from('<H',raw,pe+6)[0]):
        rva,length,offset=struct.unpack_from('<III',raw,sections+i*40+12)
        if length:uc.mem_write(base+rva,raw[offset:offset+length])
    for address,length in [(0x100000,0x10000),(0x400000,0x10000),(0x2000000,0x10000),(0x3000000,0x10000),(0x5000000,0x10000)]:
        uc.mem_map(address,length)
    def q(address,value):uc.mem_write(address,struct.pack('<Q',value))
    def getq(address):return struct.unpack('<Q',bytes(uc.mem_read(address,8)))[0]
    def ret(value=0):
        rsp=uc.reg_read(UC_X86_REG_RSP);uc.reg_write(UC_X86_REG_RAX,value)
        uc.reg_write(UC_X86_REG_RSP,rsp+8);uc.reg_write(UC_X86_REG_RIP,getq(rsp))
    q(0x187b2a468,0x2000000);q(0x2000000+0xb8,0x3000000)
    q(0x187bf4a28,0x5000000)
    allowed=[(int(r['start'],16),int(r['end'],16)) for row in index['records']
             if row['id'] in ['chatmask-getter','signed-read-content','signed-options'] for r in row['ranges']]
    state={}
    def hotfix():
        state['hotfixCalled']=True;ret(0x5003000)
    def read_stream():
        state['skip']=uc.reg_read(UC_X86_REG_RDX);ret(0x5006000)
    stubs={0x1804104b0:lambda:ret(),0x18335e2c0:hotfix,
           0x400100:lambda:ret(state['options']),0x185a7dc40:read_stream}
    def hook(uc,address,size,user):
        if address in stubs:stubs[address]()
        elif not any(a<=address<b for a,b in allowed):raise AssertionError('Unmodelled execution '+hex(address))
    uc.hook_add(UC_HOOK_CODE,hook)
    def run(address,rcx=0,rdx=0):
        rsp=0x10f000-8;q(rsp,0x400000)
        for reg,value in [(UC_X86_REG_RSP,rsp),(UC_X86_REG_RCX,rcx),(UC_X86_REG_RDX,rdx),(UC_X86_REG_R8,0)]:uc.reg_write(reg,value)
        uc.emu_start(address,0x400000,count=10000)
        assert uc.reg_read(UC_X86_REG_RIP)==0x400000
        return uc.reg_read(UC_X86_REG_RAX)
    getter=[]
    for present in [False,True]:
        q(0x3000000+32,0x5002000 if present else 0);state['hotfixCalled']=False
        result=run(0x18216ffe0,0x5001000)
        assert result==(0x5003000 if present else 0x5000000) and state['hotfixCalled']==present
        getter.append(dict(hotfixPresent=present,returnsLiteralPointer=not present,hotfixCalled=state['hotfixCalled']))
    q(0x5004000,0x2001000);q(0x2001000+0x298,0x400100)
    prefixes=[]
    for flags in [0,1,2,3,255]:
        state['options']=flags;state['skip']=None
        assert run(0x1834f6300,0x5004000,0x5005000)==0x5006000
        assert state['skip']==(128 if flags&2 else 0)
        prefixes.append(dict(flags=flags,skipBytes=state['skip']))
    assert run(0x1805b9210)==3
    result=dict(schemaVersion=1,passed=True,source=index['source'],
        producer='Unicorn original-instruction replay with synthetic initialized metadata and recording stubs',
        tests=dict(getterBranches=2,signedPrefixBranches=5,signedDefaultOptions=1),
        getterVectors=getter,prefixVectors=prefixes,signedDefaultOptions=3,
        limitations=['Literal pointer is supplied to model metadata initialization; no account data or live key was read.',
                     'Hotfix delegate and stream reader are stubs; their internals and signature authenticity are not certified.',
                     'No live process, loaded Lua set or active callback execution was observed.'])
    out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(passed=True,tests=result['tests'])))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/chatmask'))
    parser.add_argument('--out',type=Path,default=Path('data/arkpedia-chatmask-native-replay.json'))
    args=parser.parse_args();verify(args.cache,args.out)
