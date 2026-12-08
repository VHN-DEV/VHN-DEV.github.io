// SPDX-License-Identifier: GPL-3.0-or-later
// Recover the reviewed getter's static fallback, without reading account state.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const argv=process.argv.slice(2),option=(name,fallback)=>argv.includes(name)?argv[argv.indexOf(name)+1]:fallback;
const cache=resolve(option('--cache','.cache/rea-arknights/chatmask'));
const linked=JSON.parse(await readFile(join(cache,'linkage/linked-battle-methods.json'),'utf8'));
const binary=await readFile(linked.sources.binary.path),metadata=await readFile(linked.sources.metadata.path);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(hash(binary),linked.sources.binary.sha256);
assert.equal(hash(metadata),linked.sources.metadata.sha256);
assert.equal(hash(binary),'496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26','Review getter address for this build first');
assert.equal(metadata.readUInt32LE(0),0xfab11baf);assert.equal(metadata.readUInt32LE(4),29);
const pe=binary.readUInt32LE(60),sectionStart=pe+24+binary.readUInt16LE(pe+20);
const sections=Array.from({length:binary.readUInt16LE(pe+6)},(_,i)=>{
 const at=sectionStart+i*40;return {rva:binary.readUInt32LE(at+12),size:binary.readUInt32LE(at+16),file:binary.readUInt32LE(at+20)};
});
function literalAt(address){
 const rva=address-0x180000000;
 const mappings=sections.filter(s=>s.rva<=rva&&rva+8<=s.rva+s.size);assert.equal(mappings.length,1);
 const file=mappings[0].file+rva-mappings[0].rva,handle=binary.readUInt32LE(file);
 assert.equal(handle>>>29,5,'Expected encoded string-literal usage');assert.equal(handle&1,1);
 const index=(handle&0x1fffffff)>>>1,literals=metadata.readUInt32LE(8),literalSize=metadata.readUInt32LE(12);
 assert(index*8+8<=literalSize);
 const length=metadata.readUInt32LE(literals+index*8),start=metadata.readUInt32LE(literals+index*8+4);
 const data=metadata.readUInt32LE(16),dataSize=metadata.readUInt32LE(20);assert(start+length<=dataSize);
 return {address,handle,index,metadataOffset:data+start,bytes:metadata.subarray(data+start,data+start+length)};
}
const recovered=literalAt(0x187bf4a28),token=recovered.bytes;
assert.equal(token.length,32);assert(token.every(x=>x>=0x20&&x<0x7f),'Reviewed token is expected to be ASCII');
await mkdir(cache,{recursive:true});await writeFile(join(cache,'chatmask-fallback.bin'),token);
const report={schemaVersion:1,producer:'Reviewed native getter plus direct v29 string-literal extraction; not a live value',
 sources:linked.sources,getter:'0x18216ffe0',literalUsageAddress:'0x187bf4a28',encodedHandle:`0x${recovered.handle.toString(16)}`,
 literalIndex:recovered.index,metadataDataOffset:recovered.metadataOffset,length:token.length,sha256:hash(token),
 condition:'Compiled fallback when PlayerData.__Hotfix0_get_chatMask is null',
 valueInRepository:false,accountStateRead:false,
 luaDefines:[0x187abbe20,0x187bfaa90,0x187b070c8,0x187ae7628].map(address=>{
  const item=literalAt(address);return {usageAddress:`0x${address.toString(16)}`,literalIndex:item.index,source:item.bytes.toString('utf8')};
 }),nativeFunctionVersion:(()=>{const item=literalAt(0x187ac0360);return {usageAddress:'0x187ac0360',literalIndex:item.index,value:item.bytes.toString('utf8'),authority:'VersionCompat .cctor initializes its static field; SetFuncVersion can replace it later'};})(),
 limitations:['Live hotfix replacement and active loader selection were not observed.']};
await writeFile(join(cache,'chatmask-recovery.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({recovered:true,length:token.length,sha256:hash(token),valueInRepository:false}));
