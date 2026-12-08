#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Bounded Windows ReadProcessMemory observation using reviewed REA-derived slots.

Never injects, writes target memory, pauses threads, invokes target functions or
reads account data/token values. Requires an already-running selected client.
"""
import argparse
import ctypes
from ctypes import wintypes
from datetime import datetime,timezone
import hashlib
import json
import os
from pathlib import Path
import struct
import time

SHA='496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26'


def observe(pid,out,samples,interval,parent,delay=0):
    assert os.name=='nt','Windows only'
    assert 2<=samples<=10 and .1<=interval<=2
    assert 0<=delay<=30
    if delay:time.sleep(delay)
    kernel=ctypes.WinDLL('kernel32',use_last_error=True)
    psapi=ctypes.WinDLL('psapi',use_last_error=True)
    kernel.OpenProcess.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD]
    kernel.OpenProcess.restype=wintypes.HANDLE
    kernel.CloseHandle.argtypes=[wintypes.HANDLE]
    kernel.ReadProcessMemory.argtypes=[wintypes.HANDLE,ctypes.c_void_p,ctypes.c_void_p,ctypes.c_size_t,ctypes.POINTER(ctypes.c_size_t)]
    kernel.ReadProcessMemory.restype=wintypes.BOOL
    psapi.EnumProcessModulesEx.argtypes=[wintypes.HANDLE,ctypes.c_void_p,wintypes.DWORD,ctypes.POINTER(wintypes.DWORD),wintypes.DWORD]
    psapi.GetModuleFileNameExW.argtypes=[wintypes.HANDLE,ctypes.c_void_p,wintypes.LPWSTR,wintypes.DWORD]
    handle=kernel.OpenProcess(0x400|0x10,False,pid)  # QUERY_INFORMATION | VM_READ only
    if not handle:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        modules=(ctypes.c_void_p*2048)();needed=wintypes.DWORD()
        if not psapi.EnumProcessModulesEx(handle,modules,ctypes.sizeof(modules),ctypes.byref(needed),3):
            raise ctypes.WinError(ctypes.get_last_error())
        assert needed.value<=ctypes.sizeof(modules),'Module list exceeded bound'
        selected=[]
        for module in modules[:needed.value//ctypes.sizeof(ctypes.c_void_p)]:
            buffer=ctypes.create_unicode_buffer(32768)
            if psapi.GetModuleFileNameExW(handle,module,buffer,len(buffer)) and Path(buffer.value).name.lower()=='gameassembly.dll':
                selected.append((module,Path(buffer.value)))
        assert len(selected)==1,'Expected one GameAssembly.dll in selected process'
        base,path=selected[0]
        digest=hashlib.sha256(path.read_bytes()).hexdigest()
        assert digest==SHA,'Loaded module path differs from reviewed build'
        def read(address,size):
            assert 0<size<=256,'Read exceeds explicit bound'
            data=ctypes.create_string_buffer(size);read_count=ctypes.c_size_t()
            if not kernel.ReadProcessMemory(handle,address,data,size,ctypes.byref(read_count)) or read_count.value!=size:
                raise ctypes.WinError(ctypes.get_last_error())
            return data.raw
        def u64(address):return struct.unpack('<Q',read(address,8))[0]
        def class_static(image_address):
            klass=u64(base+image_address-0x180000000)
            if klass<=0xffffffff:
                return None
            return u64(klass+0xb8)
        def hooks(image_address,fields):
            static=class_static(image_address)
            return None if not static else {name:bool(u64(static+offset)) for name,offset in fields.items()}
        linked=json.loads((parent/'chatmask/linkage/linked-battle-methods.json').read_text())
        assert linked['sources']['binary']['sha256']==digest
        hook_names=['__Hotfix0_get_deltaPlayTimeFP','__Hotfix0_get_deltaPlayTime',
            '__Hotfix0_OnTick','__Hotfix0_FixedUpdate','__Hotfix0_ReqChangeDeltaTimeFPInStepMode',
            '__Hotfix0_RestoreDeltaTimeScale']
        offsets={f['name']:f['offsetAsRegistered'] for f in linked['fields'] if
                 f['type']=='Torappu.Battle.BattleController' and f['name'] in hook_names}
        assert set(offsets)==set(hook_names)
        observations=[]
        for i in range(samples):
            static=class_static(0x187b08980)
            row=dict(timeUtc=datetime.now(timezone.utc).isoformat(),battleClassResolved=bool(static))
            if static:
                row.update(frameCounter=struct.unpack('<I',read(static+20,4))[0],
                           playTimeRaw=str(struct.unpack('<q',read(static+24,8))[0]),
                           storedDeltaRaw=str(struct.unpack('<q',read(static+72,8))[0]),
                           battleHooks=hooks(0x187b08980,offsets))
            row['defaultGameModeTickHook']=hooks(0x187b2f928,{'Tick':176})
            row['chatMaskGetterHook']=hooks(0x187b2a468,{'get_chatMask':32})
            version_static=class_static(0x187b0df10)
            if version_static:
                text=u64(version_static)
                if text:
                    length=struct.unpack('<I',read(text+16,4))[0]
                    assert length<=32,'Unexpected version-string length'
                    row['nativeFunctionVersion']=read(text+20,length*2).decode('utf-16-le') if length else ''
            if static:
                row['frameCounterAfterRead']=struct.unpack('<I',read(static+20,4))[0]
                row['frameCounterStableWithinSample']=row['frameCounter']==row['frameCounterAfterRead']
            observations.append(row)
            if i+1<samples:time.sleep(interval)
        frames=[r['frameCounter'] for r in observations if 'frameCounter' in r]
        report=dict(schemaVersion=1,producer='Windows read-only process observation with REA-derived static slots',
            pid=pid,source=dict(path=str(path),sha256=digest),processAccessMask='0x410',
            targetMutation=False,tokenValueRead=False,samples=observations,
            frameCounterAdvanced=len(set(frames))>1,
            limitations=['A bounded snapshot, not a complete callback execution trace.',
              'Null hook slots do not exclude indirect Lua actions or native game-mode timing changes.',
              'Actual game-mode instance, Lua globals and full active module list were not read.',
              'Reads are not atomic; per-sample frame counters flag crossing a tick during collection.',
              'storedDeltaRaw is the static backing field, not the evaluated result of a hotfixed getter.',
              'Class slots can be unresolved before initialization; no zero/default inference from missing state.'])
        out.parent.mkdir(parents=True,exist_ok=True)
        out.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
        print(json.dumps(dict(saved=str(out),samples=len(observations),frameCounterAdvanced=report['frameCounterAdvanced'])))
    finally:
        kernel.CloseHandle(handle)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pid',type=int,required=True)
    parser.add_argument('--out',type=Path,default=Path('.cache/rea-arknights/chatmask/live-combat-state.json'))
    parser.add_argument('--parent-cache',type=Path,default=Path('.cache/rea-arknights'))
    parser.add_argument('--samples',type=int,default=3)
    parser.add_argument('--interval',type=float,default=.5)
    parser.add_argument('--delay',type=float,default=0,help='Seconds to return focus to the game before opening the read handle (0-30)')
    args=parser.parse_args()
    observe(args.pid,args.out,args.samples,args.interval,args.parent_cache,args.delay)
