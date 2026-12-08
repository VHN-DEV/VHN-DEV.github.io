#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Recover an operator's original battle effects for the operator page viewer:
//   node tools/arkpedia/extract-operator-effects.mjs texas:char_102_texas [key:charId ...]
// Bundles come from the publisher's pinned manifest (size and MD5 checked), are
// exported by the shared native-effect tools, and the playable files are copied
// to local-assets/native-effects/<key>/ (ignored by git). Needs Python with UnityPy:
// ARKPEDIA_PYTHON, else .cache/pyenv, else python3.
import {readFile, writeFile, mkdir, cp, rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {decodeNativeEffectAnimations} from './native-effect-animation-export.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const cache = path.join(ROOT, '.cache/arkpedia'), VERSION = '26-09-23-17-49-43_b9cc4a';
const CDN = `https://ark-us-static-online.yo-star.com/assetbundle/official/Android/assets/${VERSION}/`;
const venv = path.join(ROOT, '.cache/pyenv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const python = process.env.ARKPEDIA_PYTHON || (existsSync(venv) ? venv : 'python3');
const hash = (algorithm, data) => createHash(algorithm).update(data).digest('hex');
const kits = process.argv.slice(2).map(arg => {
  const [key, operator] = arg.split(':');
  if (!/^[a-z0-9_]+$/.test(key ?? '') || !/^char_\d+_[a-z0-9]+$/.test(operator ?? '')) throw Error('Expected key:char_id, got ' + arg);
  return {key, operator};
});
if (!kits.length) throw Error('Name at least one key:char_id, e.g. texas:char_102_texas');

async function download(name) {
  const archive = name.replaceAll('/', '_').replaceAll('#', '__').replace(/\.ab$/, '.dat');
  const response = await fetch(CDN + encodeURIComponent(archive), {signal: AbortSignal.timeout(120000)});
  if (!response.ok) throw Error(`Publisher response ${response.status}: ${name}`);
  return Buffer.from(await response.arrayBuffer());
}
const manifestPath = path.join(cache, 'map-source/hot_update_list.json');
if (!existsSync(manifestPath)) {
  await mkdir(path.dirname(manifestPath), {recursive: true});
  await writeFile(manifestPath, await download('hot_update_list.json'));
}
const manifest = JSON.parse(await readFile(manifestPath));
if (manifest.versionId !== VERSION) throw Error('Wrong pinned native resource version');

// One bundle, verified against the manifest; publisher archives are ZIPs holding exactly that member.
async function bundle(name, local) {
  const row = manifest.abInfos.find(r => r.name === name);
  if (!row) throw Error('Not in the pinned manifest: ' + name);
  let data = existsSync(local) ? await readFile(local) : null;
  if (!data) {
    const zip = path.join(cache, 'archives', name.replaceAll('/', '_') + '.zip');
    await mkdir(path.dirname(zip), {recursive: true}); await mkdir(path.dirname(local), {recursive: true});
    await writeFile(zip, await download(name));
    execFileSync(python, ['-I', '-c', 'import sys,zipfile,pathlib; z=zipfile.ZipFile(sys.argv[1]); pathlib.Path(sys.argv[3]).write_bytes(z.read(z.getinfo(sys.argv[2])))', zip, name, local]);
    await rm(zip);
    data = await readFile(local);
  }
  if (data.length !== row.abSize || hash('md5', data) !== row.md5) throw Error('Bundle differs from the pinned manifest: ' + name);
  return {path: name, bytes: data.length, md5: row.md5, sha256: hash('sha256', data)};
}
const shared = ['[uc]shaders.ab', 'arts/[pack]common.ab', 'battle/[pack]common.ab',
  ...manifest.abInfos.filter(r => r.name.startsWith('refs/fx/') && !r.name.includes('/overseas/')).map(r => r.name)];
const sharedSources = [];
for (const name of shared) sharedSources.push(await bundle(name, path.join(cache, 'map-source/ab', name)));

const py = (code, ...args) => execFileSync(python, ['-I', '-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'tools/arkpedia'))})\n` + code, ...args], {stdio: ['ignore', 'pipe', 'inherit']}).toString();
const index = {schemaVersion: 1, version: VERSION, operators: {}};
const indexPath = path.join(ROOT, 'local-assets/native-effects/index.json');
if (existsSync(indexPath)) Object.assign(index.operators, JSON.parse(await readFile(indexPath)).operators);
async function extract(key, operator) {
  const directory = `operator-effects/${key}`, dir = path.join(cache, directory), name = `battle/prefabs/effects/${key}.ab`;
  const main = await bundle(name, path.join(dir, `${key}-effects.ab`));
  await writeFile(path.join(dir, 'effect-bundles.json'), JSON.stringify({version: VERSION, sources: [main, ...sharedSources]}, null, 2) + '\n');
  const spec = {operator, bundle: name, source_directory: directory, local_bundle: `${directory}/${key}-effects.ab`, root_prefix: '', core: []};
  const sourceManifest = `.cache/arkpedia/${directory}/effects-manifest.json`;
  console.log(key, 'effects', py('from pathlib import Path; import json; from native_effect_source import export\nexport(Path(sys.argv[1]), Path(sys.argv[2]), json.loads(sys.argv[3]), Path(sys.argv[4]))',
    cache, path.join(dir, 'effects'), JSON.stringify(spec), path.join(ROOT, sourceManifest)).trim().split('\n').at(-1));
  console.log(key, 'shaders', py('import json; from native_effect_shader_source import extract\nextract(json.loads(sys.argv[1]))',
    JSON.stringify({operator, source_directory: directory, source_manifest: sourceManifest, manifest: `.cache/arkpedia/${directory}/shaders-manifest.json`})).trim());
  await decodeNativeEffectAnimations({operator, sourceDirectory: directory, sourceManifest, ignoreMissingPaths: true,
    manifestPath: `.cache/arkpedia/${directory}/animations-manifest.json`, fixturePath: `.cache/arkpedia/${directory}/animation-fixtures.json`});
  const target = path.join(ROOT, 'local-assets/native-effects', key);
  await rm(target, {recursive: true, force: true}); await mkdir(target, {recursive: true});
  for (const file of ['native-effects.bin', 'native-shaders.json', 'native-animations.json', 'textures'])
    await cp(path.join(dir, 'effects', file), path.join(target, file), {recursive: true});
  const pack = JSON.parse(gunzipSync(await readFile(path.join(target, 'native-effects.bin'))));
  index.operators[operator] = {key, roots: Object.keys(pack.roots).sort()};
  console.log(key, Object.keys(pack.roots).length, 'roots:', Object.keys(pack.roots).sort().join(' '));
}
// An operator whose effects use source features the tools do not read yet is reported and skipped.
for (const {key, operator} of kits) await extract(key, operator).catch(error => {
  delete index.operators[operator]; process.exitCode = 1;
  console.error(key, 'SKIPPED:', error.message);
});
await writeFile(indexPath, JSON.stringify(index, null, 2) + '\n');
