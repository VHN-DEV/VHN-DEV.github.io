// SPDX-License-Identifier: GPL-3.0-or-later
// Source inventory only. Recovered Lua is never executed by this tool.
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const args=process.argv.slice(2),at=args.indexOf('--cache');
const cache=resolve(at<0?'.cache/rea-arknights/chatmask':args[at+1]);
const hash=b=>createHash('sha256').update(b).digest('hex');
const decoding=JSON.parse(await readFile(join(cache,'lua-decoding.json'),'utf8'));
const sources=[];
for(const record of decoding.records){
 assert.equal(record.representation,'utf8-text');
 const bytes=await readFile(join(cache,record.cachedFile));assert.equal(hash(bytes),record.plaintextSha256);
 const text=new TextDecoder('utf8',{fatal:true}).decode(bytes);
 sources.push({assetPath:record.assetPath,sha256:record.plaintextSha256,bytes:bytes.length,text,lines:text.split(/\r?\n/)});
}
const moduleName=path=>path.split('[uc]lua/')[1].replace(/\.lua\.bytes$/,'').toLowerCase();
const byModule=new Map(sources.map(s=>[moduleName(s.assetPath),s]));
const entry=byModule.get('entry'),defined=byModule.get('hotfixes/definedfix');assert(entry&&defined);
const fixes=[...defined.text.matchAll(/"(HotFixes\/[^"\r\n]+)"/g)].map(m=>m[1]);assert.equal(fixes.length,12);
const patches=[];
for(const name of fixes){
 const source=byModule.get(name.toLowerCase());assert(source,'Listed module missing: '+name);
 const aliases=new Map([...source.text.matchAll(/local\s+(\w+)\s*=\s*(CS\.[\w.]+)/g)].map(m=>[m[1],m[2]]));
 for(const match of source.text.matchAll(/self:(Fix(?:_ex)?)\(\s*([^,\r\n]+),\s*["']([^"']+)["']/g)){
  const expression=match[2].trim(),line=source.text.slice(0,match.index).split('\n').length;
  patches.push({module:name,assetPath:source.assetPath,sha256:source.sha256,line,
   helper:match[1],classExpression:expression,resolvedClass:aliases.get(expression)??expression,
   method:match[3],hasHotfixEnableGuard:/if\s+HOTFIX_ENABLE\s+then/.test(source.text)});
 }
}
assert.equal(patches.length,12,'Review patch extractor if list shape changes');
const clockNames=['fixedDeltaTime','deltaPlayTimeFP','deltaPlayTime','ReqChangeDeltaTimeFPInStepMode',
 'RestoreDeltaTimeScale','set_timeScale','set_fixedDeltaTime','timeScale'];
const clockMatches=[];
for(const source of sources)for(const name of clockNames){
 const pattern=new RegExp('\\b'+name+'\\b');
 source.lines.forEach((line,i)=>{if(pattern.test(line))clockMatches.push({assetPath:source.assetPath,sha256:source.sha256,line:i+1,name,text:line.trim()});});
}
const evidenceModules=['entry','globalconfig','base/hotfix/hotfixprocesser','base/hotfix/hotfixbase',
 'base/battle/battlemgr','base/timer/timermodel','base/timer/timer','base/timer/tweenmodel',
 'hotfixes/sandboxv3battlesavemanagerhotfixer'];
const relevant=/(CUR_FUNC_VER|HOTFIX_ENABLE|pairs\(fixes\)|xpcall\(mo.Init|HotfixProcesser.Do|HotfixProcesser.Dispose|LuaEntry\.|BindCallback|TimerModel.me:Update|function TimerModel:Update|_newborn|timer:Update|_ClearAvgActionIfRoomActiveAfterFirstDay|actionData.isValid|actionData.preDelay|info.isActive|IsFirstDay|Time\.|timeScaled)/;
const excerpts=evidenceModules.flatMap(name=>{
 const source=byModule.get(name);assert(source);
 return source.lines.flatMap((line,i)=>relevant.test(line)?[{assetPath:source.assetPath,sha256:source.sha256,line:i+1,text:line.trim()}]:[]);
});
const report={schemaVersion:1,producer:'Static lexical extraction plus reviewed source chain; no Lua execution',
 corpus:sources.map(({assetPath,sha256,bytes,lines})=>({assetPath,sha256,bytes,lineCount:lines.length})),
 entry:{assetPath:entry.assetPath,sha256:entry.sha256,versionGuard:'Native CUR_FUNC_VER must equal GlobalConfig.CUR_FUNC_VER',
  luaVersion:'V074',initialization:'EntryTable.Init loads DefinedFix and calls HotfixProcesser.Do before feature/battle initialization'},
 definedFixes:fixes,patches,clockNames,clockMatches,excerpts,
 limitations:['Lexical matches and named patch declarations are not a complete dynamic call graph.',
 'No direct clock-name matches in this corpus does not exclude indirect effects, other modules, native changes or live overrides.',
 'HOTFIX_ENABLE, version compatibility, loader selection and successful initialization affect activation.',
 'HotfixProcesser uses pairs and xpcall; list order and universal successful installation are not asserted.']};
await writeFile(join(cache,'decoded-lua-timing.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({scripts:sources.length,listedFixes:fixes.length,patches:patches.length,directClockNameMatches:clockMatches.length}));
