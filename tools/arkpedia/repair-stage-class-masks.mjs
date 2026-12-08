#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// File-backed stage files (data/arkpedia-stage-*.json) compiled while PROFESSION_BITS had five classes on each other's
// bits (stage-card-rules.js, corrected 2026-12-01) hold class masks that were compiled from class NAMES with the old
// numbers. A mask a rune wrote as a number was never translated and is right. This recompiles each file's rules from
// the stage's own receipt and replaces exactly the class-mask fields that differ, nothing else:
//   rules.deploymentExcludedProfessionMask, rules.allyCards[].professionMask, rules.characterAttributes[].professionMask,
//   rules.deploymentDamage[].professionMask, battle.excluded_profession_mask, rules.battle.excluded_profession_mask.
// A file whose rules differ from a fresh compile in any other way is left alone and reported.
// `--check` fails while any file still holds a stale mask.
import { readFile, readdir, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { compileStageRules } from '../../shared/arkpedia/stage-rules.js';
import { loadStageRuleReceipt } from './stage-rule-storage.mjs';
import { isStageFile } from './stage-index.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), source = join(root, '../arkpedia-data/source/data/stages');
const escapeAscii = text => text.replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LISTS = ['allyCards', 'characterAttributes', 'deploymentDamage'];
/** The object with its class-mask fields taken from `fresh`; null when the two differ anywhere else. */
function withMasks(rules, fresh) {
  const out = structuredClone(rules); let changed = 0;
  const set = (holder, key, value) => { if (!same(holder[key], value)) { if (value === undefined) delete holder[key]; else holder[key] = value; changed++; } };
  set(out, 'deploymentExcludedProfessionMask', fresh.deploymentExcludedProfessionMask);
  if (out.battle || fresh.battle) { out.battle ??= {}; set(out.battle, 'excluded_profession_mask', fresh.battle?.excluded_profession_mask); }
  for (const key of LISTS) {
    if ((out[key]?.length ?? 0) !== (fresh[key]?.length ?? 0)) return null;
    for (const [i, row] of (out[key] ?? []).entries()) set(row, 'professionMask', fresh[key][i].professionMask);
  }
  return same(out, fresh) ? { rules: out, changed } : null;
}
const check = process.argv.includes('--check'), report = { repaired: [], unchanged: 0, skipped: [] };
for (const file of (await readdir(join(root, 'data'))).filter(isStageFile).sort()) {
  const path = join(root, 'data', file), text = await readFile(path, 'utf8'), stage = JSON.parse(text);
  if (!stage.rules) { report.unchanged++; continue; }
  const id = file.slice('arkpedia-stage-'.length, -'.json'.length);
  let fresh;
  try {
    const record = JSON.parse(await readFile(join(source, `${id}.json`), 'utf8')), { receipt } = await loadStageRuleReceipt(root, id);
    fresh = compileStageRules(record, receipt);
  } catch (error) { report.skipped.push(`${id}: ${error.message}`); continue; }
  const next = withMasks(stage.rules, fresh);
  if (!next) { if (!same(stage.rules, fresh)) report.skipped.push(`${id}: its rules differ from a fresh compile beyond class masks`); else report.unchanged++; continue; }
  const battleMask = fresh.battle?.excluded_profession_mask, battleStale = !same(stage.battle?.excluded_profession_mask, battleMask);
  if (!next.changed && !battleStale) { report.unchanged++; continue; }
  const indent = text.match(/^\{\n( +)"/)?.[1].length;
  if (!indent || escapeAscii(JSON.stringify(stage, null, indent)) + '\n' !== text && JSON.stringify(stage, null, indent) + '\n' !== text) { report.skipped.push(`${id}: unrecognized file layout`); continue; }
  const ascii = escapeAscii(JSON.stringify(stage, null, indent)) + '\n' === text;
  stage.rules = next.rules;
  if (battleStale) { if (battleMask === undefined) delete stage.battle.excluded_profession_mask; else stage.battle.excluded_profession_mask = battleMask; }
  report.repaired.push(id);
  if (check) continue;
  const body = JSON.stringify(stage, null, indent) + '\n', tmp = `${path}.${randomUUID()}.tmp`;
  await writeFile(tmp, ascii ? escapeAscii(body) : body); await rename(tmp, path);
}
console.log(JSON.stringify({ ...report, repaired: report.repaired.length, ids: report.repaired, skipped: report.skipped.length, skippedList: report.skipped.slice(0, 40) }, null, 1));
if (check && report.repaired.length) { console.error('Stale class masks: run node tools/arkpedia/repair-stage-class-masks.mjs'); process.exit(1); }
