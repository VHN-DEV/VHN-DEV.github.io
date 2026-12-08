#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Bounded original-code replay of ordering, queue insertion and pass snapshots.

Metadata/Unity checks, list storage and callbacks are explicit synthetic inputs.
No game process or live Lua/hotfix execution is involved.
"""
import argparse
import hashlib
import itertools
import json
import random
import struct
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_64, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_RAX,UC_X86_REG_RCX,UC_X86_REG_RDX,UC_X86_REG_R8,UC_X86_REG_R9,UC_X86_REG_RSP,UC_X86_REG_RIP

SHA='496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26'
MASK=(1<<64)-1


def verify(cache,out):
    index=json.loads((cache/'native-disassembly-index.json').read_text())
    raw=Path(index['source']['path']).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==index['source']['sha256']==SHA
    pe=struct.unpack_from('<I',raw,60)[0]
    base=struct.unpack_from('<Q',raw,pe+48)[0]
    size=struct.unpack_from('<I',raw,pe+80)[0]
    sections=pe+24+struct.unpack_from('<H',raw,pe+20)[0]
    uc=Uc(UC_ARCH_X86,UC_MODE_64)
    uc.mem_map(base,(size+4095)&~4095)
    for i in range(struct.unpack_from('<H',raw,pe+6)[0]):
        rva,length,offset=struct.unpack_from('<III',raw,sections+i*40+12)
        if length:
            uc.mem_write(base+rva,raw[offset:offset+length])
    for address,length in [(0x100000,0x10000),(0x400000,0x10000),(0x2000000,0x20000),(0x3000000,0x10000),(0x5000000,0x20000)]:
        uc.mem_map(address,length)
    def q(address,value):
        uc.mem_write(address,struct.pack('<Q',value&MASK))
    def getq(address):
        return struct.unpack('<Q',bytes(uc.mem_read(address,8)))[0]
    def d(address,value):
        uc.mem_write(address,struct.pack('<I',value&0xffffffff))
    def getd(address):
        return struct.unpack('<I',bytes(uc.mem_read(address,4)))[0]
    def ret(value=0):
        rsp=uc.reg_read(UC_X86_REG_RSP)
        uc.reg_write(UC_X86_REG_RAX,value&MASK)
        uc.reg_write(UC_X86_REG_RSP,rsp+8)
        uc.reg_write(UC_X86_REG_RIP,getq(rsp))
    for i,pointer in enumerate([0x187ae30b8,0x187afa320,0x187b975e8]):
        klass=0x2000000+i*4096
        q(pointer,klass);q(klass+0xb8,0x3000000+i*4096);d(klass+0xe0,1)
    selected=['object-compare','entity-compare','uint-compare','int-compare','queue-add',
              'object-update','object-late-update','object-allocate','object-priority','buff-priority','enemy-skill-priority']
    allowed=[(int(r['start'],16),int(r['end'],16)) for item in index['records']
             if item['id'] in selected for r in item['ranges']]
    state={'queue':[],'cache':[],'valid':set(),'events':[],'mutation':None,'phase':''}
    priorities={}
    stubs={0x1804104b0:lambda:ret(),0x180410720:lambda:ret(),0x18040ff90:lambda:ret(),
           0x185ebec60:lambda:ret(uc.reg_read(UC_X86_REG_RCX)==0)}
    stubs[0x400100]=lambda:ret(priorities[uc.reg_read(UC_X86_REG_RCX)])
    def hook(uc,address,size,user):
        if address in stubs:
            stubs[address]()
        elif not any(begin<=address<end for begin,end in allowed):
            raise AssertionError('Unmodelled execution '+hex(address))
    uc.hook_add(UC_HOOK_CODE,hook)
    def run(address,a=0,b=0,c=0):
        rsp=0x10f000-8;q(rsp,0x400000)
        for reg,value in [(UC_X86_REG_RSP,rsp),(UC_X86_REG_RCX,a),(UC_X86_REG_RDX,b),(UC_X86_REG_R8,c),(UC_X86_REG_R9,0)]:
            uc.reg_write(reg,value&MASK)
        uc.emu_start(address,0x400000,count=100000)
        assert uc.reg_read(UC_X86_REG_RIP)==0x400000,'Instruction budget exhausted'
        value=uc.reg_read(UC_X86_REG_RAX)&0xffffffff
        return value-(1<<32) if value&(1<<31) else value
    klass,interface,imap=0x2004000,0x2005000,0x2006000
    q(klass+0x2a8,0x400100)
    uc.mem_write(klass+0x12a,struct.pack('<H',1))
    q(klass+0xb0,imap);q(imap,interface);d(imap+8,17)
    q(klass+0x138+17*16,0x183997cf0)
    uc.mem_write(interface+0x132,b'\x01')
    def obj(index,priority,uid):
        address=0x5000000+index*0x100
        q(address,klass);d(address+24,uid);priorities[address]=priority
        return address
    values=list(itertools.product([-2147483648,-2,-1,0,1,2,2147483647],[0,1,2,0x7fffffff,0x80000000,0xfffffffe,0xffffffff]))
    rng=random.Random(0x41524b)
    pairs=list(itertools.product(values,values))+[((rng.randint(-(1<<31),(1<<31)-1),rng.getrandbits(32)),(rng.randint(-(1<<31),(1<<31)-1),rng.getrandbits(32))) for _ in range(1024)]
    for left,right in pairs:
        a=obj(0,*left);b=obj(1,*right)
        expected=(right[0]>left[0])-(right[0]<left[0]) if left[0]!=right[0] else (left[1]>right[1])-(left[1]<right[1])
        assert run(0x183997cf0,a,b)==expected,(left,right)
        assert run(0x183a19750,a,b)==(left[1]>right[1])-(left[1]<right[1])
    # Shared generic Add's list/rgctx dependencies are supplied explicitly.
    queue,storage,method,context,rgctx=0x500a000,0x500b000,0x2007000,0x2008000,0x2009000
    q(queue+16,storage);q(method+32,context);q(context+0xc0,rgctx)
    for i,(slot,callback) in enumerate([(8,0x400200),(24,0x400210),(120,0x400220),(128,0x400230)]):
        mi=0x200a000+i*0x100;q(rgctx+slot,mi);q(mi+8,callback)
    q(rgctx+104,interface)
    stubs[0x400200]=lambda:ret(len(state['queue']))
    stubs[0x400210]=lambda:ret(state['queue'][uc.reg_read(UC_X86_REG_RDX)])
    def insert():
        state['queue'].insert(uc.reg_read(UC_X86_REG_RDX),uc.reg_read(UC_X86_REG_R8));ret()
    def append():
        state['queue'].append(uc.reg_read(UC_X86_REG_RDX));ret()
    stubs[0x400220]=insert;stubs[0x400230]=append
    items=[obj(i,priority,uid) for i,(priority,uid) in enumerate([(0,1),(0,2),(1,3),(-1,4),(0,0x80000000)])]
    expected=sorted(items,key=lambda a:(-priorities[a],getd(a+24)))
    insertion_example=[dict(priority=priorities[a],uid=getd(a+24)) for a in expected]
    insertion_cases=0
    for order in itertools.permutations(items):
        state['queue']=[]
        for item in order:
            run(0x1847b40e0,queue,item,method)
        assert state['queue']==expected
        insertion_cases+=1
    duplicate_a=obj(5,0,7);duplicate_b=obj(6,0,7)
    state['queue']=[]
    for item in [duplicate_a,duplicate_b]:
        run(0x1847b40e0,queue,item,method)
    assert state['queue']==[duplicate_b,duplicate_a]
    # Allocation UID section: PRD reset, virtual reset and registration are stubs.
    stubs[0x183998360]=lambda:ret()
    stubs[0x1848f5cb0]=lambda:ret(0x500c000)
    stubs[0x183980a30]=lambda:ret()
    stubs[0x400240]=lambda:ret()
    q(klass+0x308,0x400240)
    allocation_vectors=[]
    for counter in [0,1,0x7ffffffe,0xfffffffe,0xffffffff]:
        d(0x3001000,counter)
        uc.mem_write(items[0]+36,b'\x01\x01\x01')
        run(0x183998210,items[0])
        actual=getd(items[0]+24)
        assert actual==(counter+1)&0xffffffff and getd(0x3001000)==actual
        assert bytes(uc.mem_read(items[0]+36,3))==b'\0\0\0'
        allocation_vectors.append(dict(counterBefore=counter,assignedUid=actual))
    # ObjectManager snapshot behavior, with explicit supplied queue/list storage.
    manager,cached=0x500d000,0x500e000
    priorities[items[2]]=0
    d(items[2]+24,3)  # Same-priority new object appends in these mutation inputs.
    q(manager+16,queue);q(manager+24,cached);q(cached+16,0x500f000)
    stubs[0x1841fcd50]=lambda:ret(len(state['queue']))
    stubs[0x1844db610]=lambda:ret(state['queue'][uc.reg_read(UC_X86_REG_RDX)])
    stubs[0x183998970]=lambda:ret(uc.reg_read(UC_X86_REG_RCX) in state['valid'])
    def clear():
        state['cache'].clear();ret()
    def cached_add():
        state['cache'].append(uc.reg_read(UC_X86_REG_RDX))
        d(cached+24,len(state['cache']));ret()
    stubs[0x1851ce000]=clear
    stubs[0x1804fc090]=cached_add
    stubs[0x184527e70]=lambda:ret(state['cache'][uc.reg_read(UC_X86_REG_RDX)])
    names={items[0]:'A',items[1]:'B',items[2]:'C'}
    def tick_callback():
        current=uc.reg_read(UC_X86_REG_RCX)
        state['events'].append(state['phase']+names[current])
        if current==items[0] and state['mutation']:
            state['mutation']()
            state['mutation']=None
        ret()
    q(klass+0x2e8,0x400250);q(klass+0x2f8,0x400250)
    stubs[0x400250]=tick_callback
    snapshots=[]
    for scenario in ['normal','invalidate-B-early','unregister-B-early','register-C-early','register-C-late']:
        state.update(queue=items[:2].copy(),cache=[],valid=set(items[:3]),events=[],mutation=None,phase='early:')
        d(cached+24,0)
        if scenario=='invalidate-B-early':state['mutation']=lambda:state['valid'].discard(items[1])
        elif scenario=='unregister-B-early':state['mutation']=lambda:state['queue'].remove(items[1])
        elif scenario=='register-C-early':state['mutation']=lambda:state['queue'].append(items[2])
        run(0x180676690,manager)
        if scenario=='register-C-late':state['mutation']=lambda:state['queue'].append(items[2])
        state['phase']='late:'
        run(0x180676860,manager)
        expected=['early:A','early:B','late:A']
        if scenario not in ['invalidate-B-early','unregister-B-early']:expected+=['late:B']
        if scenario=='register-C-early':expected+=['late:C']
        assert state['events']==expected,(scenario,state['events'])
        snapshots.append(dict(scenario=scenario,events=state['events'].copy()))
    result=dict(schemaVersion=1,passed=True,source=index['source'],
        producer='Unicorn original-instruction replay with explicit metadata, Unity and list-storage stubs',
        tests=dict(objectComparatorCases=len(pairs),entityComparatorCases=len(pairs),queuePermutationCases=insertion_cases,
                   equalKeyInsertionCases=1,allocationCases=len(allocation_vectors),snapshotMutationCases=len(snapshots)),
        rule='BObject: descending signed priority, then ascending unsigned instanceUid; Entity.CompareTo(Entity): ascending unsigned instanceUid only',
        sortedExample=insertion_example,
        allocationVectors=allocation_vectors,snapshotVectors=snapshots,
        duplicateKeyRule='Add inserts before the first element comparing >= incoming; exact equal keys are not stable FIFO.',
        limitations=['Priority getters supply input values; no live priority override/hotfix observed.',
          'Queue insertion executes original shared generic code and original BObject comparator; .NET list/rgctx storage is synthetic.',
          'Manager mutation replay supplies queue contents, validity predicates and callbacks; callback internals and engine lifecycle are not replayed.',
          'Allocation replay stubs PRD reset, virtual reset and registration; does not certify all pool lifecycle paths.',
          'No claim of every game mode, targeting tie, physics order or live Lua parity.'])
    out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(passed=True,tests=result['tests'])))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights/lua-entity-order'))
    parser.add_argument('--out',type=Path,default=Path('data/arkpedia-native-entity-order-replay.json'))
    args=parser.parse_args()
    verify(args.cache,args.out)
