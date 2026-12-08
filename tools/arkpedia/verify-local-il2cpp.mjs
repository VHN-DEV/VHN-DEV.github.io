// SPDX-License-Identifier: GPL-3.0-or-later
// Cross-check the focused index with REA's separately implemented metadata decoder.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args[i + 1];
};
const packagePath = option('--rea-package');
if (!packagePath) throw Error('Pass --rea-package with the installed rea-agents package directory.');
const cache = resolve(option('--cache', '.cache/rea-arknights'));
const identity = JSON.parse(await readFile(join(packagePath, 'package.json'), 'utf8'));
assert.equal(identity.name, 'rea-agents');
const decoder = join(packagePath, 'dist/il2cpp/Il2cppMetadataFile.js');
const { readIl2cppMetadataSteps } = await import(pathToFileURL(decoder));
const focused = JSON.parse(await readFile(join(cache, 'battle-declarations.json'), 'utf8'));
const bytes = await readFile(focused.source.path);
assert.equal(createHash('sha256').update(bytes).digest('hex'), focused.source.sha256);
const generator = readIl2cppMetadataSteps(bytes);
let step;
do { step = generator.next(); } while (!step.done);
const parsed = step.value;
const qualified = index => {
  const row = parsed.types[index];
  return row.declaring_type >= 0 ? `${qualified(row.declaring_type)}+${row.name}`
    : [row.namespace, row.name].filter(Boolean).join('.');
};
const fields = new Map();
for (const row of parsed.fields) {
  if (!fields.has(row.declaring_type)) fields.set(row.declaring_type, []);
  fields.get(row.declaring_type).push(row.name);
}
for (const row of focused.types) {
  assert.equal(row.name, qualified(row.index));
  assert.deepEqual(row.fields.map(f => f.name), fields.get(row.index) ?? []);
  assert.equal(row.methods.length, parsed.types[row.index].method_count);
  for (const method of row.methods) {
    assert.equal(parsed.methods[method.index].name, method.name);
    assert.equal(parsed.methods[method.index].declaring_type, row.index);
  }
}
const result = {
  passed: true,
  validator: `REA ${identity.version} shipped IL2CPP decoder, direct library validation; not an MCP Evidence record`,
  metadataVersion: parsed.metadata_version,
  metadataSha256: focused.source.sha256,
  counts: focused.counts,
  checked: 'All selected qualified type names, method names/ownership/counts and field names/ownership',
};
await writeFile(join(cache, 'declaration-verification.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result));
