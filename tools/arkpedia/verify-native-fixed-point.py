#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Replay isolated original x64 arithmetic instructions in Unicorn.

This does not execute the game or attach to a game process. Round's metadata and
class-init state are explicitly stubbed as already initialized; only FP.One is
supplied in its static fields. Results certify these isolated paths, not combat.
"""
import argparse
import hashlib
import json
import random
import struct
from pathlib import Path
import unicorn
from unicorn import Uc, UC_ARCH_X86, UC_MODE_64
from unicorn.x86_const import UC_X86_REG_RCX, UC_X86_REG_RDX, UC_X86_REG_RSP, UC_X86_REG_RAX

ONE=1<<32
MASK=(1<<64)-1
REVIEWED_BINARY_SHA256='496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26'


def signed(value):
    value&=MASK
    return value-(1<<64) if value&(1<<63) else value


def verify(cache,out):
    index=json.loads((cache/'native-disassembly-index.json').read_text(encoding='utf-8'))
    raw=Path(index['source']['path']).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==index['source']['sha256']
    assert index['source']['sha256']==REVIEWED_BINARY_SHA256, 'Review hardcoded metadata/static slots for this build first'
    def machine(key):
        uc=Uc(UC_ARCH_X86,UC_MODE_64)
        pages=set()
        def put(address,data):
            for page in range(address&~4095,(address+len(data)+4095)&~4095,4096):
                if page not in pages:
                    uc.mem_map(page,4096)
                    pages.add(page)
            uc.mem_write(address,data)
        entry=next(r for r in index['records'] if r['id']==key)
        for region in entry['ranges']:
            begin,end=int(region['start'],16),int(region['end'],16)
            body=raw[region['fileOffset']:region['fileOffset']+end-begin]
            assert hashlib.sha256(body).hexdigest()==region['codeSha256']
            put(begin,body)
        # Win64 stack/shadow space and a synthetic return address.
        put(0x100000,b'\0'*0x10000)
        put(0x400000,b'\x90')
        if key=='fp-round':
            put(0x187f43ccf,b'\x01')
            put(0x187bb0c08,struct.pack('<Q',0x2000000))
            put(0x2000000+0xe0,struct.pack('<I',1))
            put(0x2000000+0xb8,struct.pack('<Q',0x3000000))
            put(0x3000000+0x20,struct.pack('<Q',ONE))
        def run(a,b=0):
            rsp=0x10f000-8
            uc.mem_write(rsp,struct.pack('<Q',0x400000))
            uc.reg_write(UC_X86_REG_RSP,rsp)
            uc.reg_write(UC_X86_REG_RCX,a&MASK)
            uc.reg_write(UC_X86_REG_RDX,b&MASK)
            uc.emu_start(int(entry['start'],16),0x400000,count=10000)
            return signed(uc.reg_read(UC_X86_REG_RAX))
        return run,entry
    multiply,mul_source=machine('fp-multiply')
    rounding,round_source=machine('fp-round')
    rng=random.Random(0x41524b)
    values=[0,1,-1,ONE,-ONE,ONE//2,-ONE//2,(1<<63)-1,-(1<<63)]
    pairs=[(a,b) for a in values for b in values]+[(signed(rng.getrandbits(64)),signed(rng.getrandbits(64))) for _ in range(2048)]
    for a,b in pairs:
        assert multiply(a,b)==signed((a*b)>>32),(a,b)
    values=[n*ONE+f for n in range(-20,21) for f in [0,1,ONE//2-1,ONE//2,ONE//2+1,ONE-1]]
    values += [rng.randrange(-(1<<61),(1<<61)) for _ in range(2048)]
    def expected(n):
        q,r=divmod(n,ONE)
        if r>ONE//2 or (r==ONE//2 and q&1):
            q+=1
        return signed(q*ONE)
    for value in values:
        assert rounding(value)==expected(value),value
    ties=[dict(inputRaw=str(n*ONE+ONE//2),roundedRaw=str(rounding(n*ONE+ONE//2)),roundedInteger=rounding(n*ONE+ONE//2)//ONE) for n in range(-4,4)]
    result=dict(schemaVersion=1,passed=True,producer='Unicorn '+unicorn.__version__,
                scope='Controlled replay of original FP multiply and Round machine instructions only',
                source=index['source'],format='signed Q32.32',
                tests=dict(multiplyCases=len(pairs),roundCases=len(values)),
                multiply=dict(address=mul_source['start'],ranges=mul_source['ranges'],rule='signed64((a*b) arithmetic_shift_right 32)'),
                rounding=dict(address=round_source['start'],ranges=round_source['ranges'],rule='Nearest integer; exact halves choose even; result remains Q32.32'),
                tieVectors=ties,
                limitations=['Metadata/class-init state is stubbed, FP.One is supplied as 2^32.',
                             'No game process, skill execution, runtime hotfix or frame parity was observed.',
                             'Division, special sentinels and overflow policies of other functions are not certified.'])
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(passed=True,tests=result['tests'],output=str(out))))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights'))
    parser.add_argument('--out',type=Path,default=Path('data/arkpedia-native-fixed-point-review.json'))
    args=parser.parse_args()
    verify(args.cache,args.out)
