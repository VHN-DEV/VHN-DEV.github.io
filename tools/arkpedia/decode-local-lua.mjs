// SPDX-License-Identifier: GPL-3.0-or-later
// Decode only the inventoried local payloads. Never evaluate recovered scripts.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash,createDecipheriv} from 'node:crypto';
import assert from 'node:assert/strict';

const argv=process.argv.slice(2),option=(name,fallback)=>argv.includes(name)?argv[argv.indexOf(name)+1]:fallback;
const cache=resolve(option('--cache','.cache/rea-arknights/chatmask'));
const corpus=resolve(option('--corpus','.cache/rea-arknights/lua-entity-order'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const receipt=JSON.parse(await readFile(join(cache,'chatmask-recovery.json'),'utf8'));
const token=await readFile(join(cache,'chatmask-fallback.bin'));assert.equal(hash(token),receipt.sha256);
const inventory=JSON.parse(await readFile(join(corpus,'lua-inventory.json'),'utf8'));
const destination=join(cache,'decoded-lua');await mkdir(destination,{recursive:true});
const records=[];
for(const item of inventory.records){
 const encrypted=await readFile(join(corpus,'lua-payloads',item.sha256+'.bin'));
 assert.equal(hash(encrypted),item.sha256);
 // Signed converter ReadContentBytes skips a 0x80-byte prefix when option bit 2 is set.
 // This reviewed corpus is decoded through that explicitly selected container path.
 const signaturePrefixBytes=128,content=encrypted.subarray(signaturePrefixBytes);
 const iv=Buffer.from(content.subarray(0,16));for(let i=0;i<16;i++)iv[i]^=token[16+i];
 const row={assetPath:item.assetPath,layer:item.layer,bundleSha256:item.bundleSha256,
  ciphertextSha256:item.sha256,ciphertextBytes:encrypted.length};
 try{
  assert(content.length>16&&(content.length-16)%16===0);
  const decipher=createDecipheriv('aes-128-cbc',token.subarray(0,16),iv);
  const plain=Buffer.concat([decipher.update(content.subarray(16)),decipher.final()]);
  const digest=hash(plain);
  const bytecode=plain.subarray(0,4).equals(Buffer.from([27,76,117,97]));
  let representation=bytecode?'lua-bytecode':'opaque-decoded';
  if(!bytecode){try{const text=new TextDecoder('utf8',{fatal:true}).decode(plain);if(!text.includes('\0'))representation='utf8-text';}catch{}}
  const file=digest+(representation==='utf8-text'?'.lua':'.bin');await writeFile(join(destination,file),plain);
  Object.assign(row,{decoded:true,signaturePrefixBytes,plaintextBytes:plain.length,plaintextSha256:digest,representation,headerHex:plain.subarray(0,16).toString('hex'),cachedFile:'decoded-lua/'+file});
 }catch(error){Object.assign(row,{decoded:false,error:String(error)});}
 records.push(row);
}
const result={schemaVersion:1,producer:'Node crypto AES-128-CBC/PKCS7 using statically recovered fallback; scripts never executed',
 tokenReceipt:{sha256:receipt.sha256,length:receipt.length,getter:receipt.getter},records,
 counts:{payloads:records.length,decoded:records.filter(r=>r.decoded).length,text:records.filter(r=>r.representation==='utf8-text').length,bytecode:records.filter(r=>r.representation==='lua-bytecode').length},
 limitations:['Signature prefix is skipped according to the signed container decoder; signature authenticity is not verified.',
 'Successful decryption establishes this token fits these payloads, not runtime loading or active hotfix selection.']};
await writeFile(join(cache,'lua-decoding.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result.counts));
assert.equal(result.counts.decoded,records.length,'Some payloads failed to decode; inspect retained errors');
assert.equal(result.counts.text,records.length,'Reviewed corpus should decode as UTF8 Lua source');
