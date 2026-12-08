// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: the 'Core of Stupor'. No published stage has it yet (16-9, 16-13, 16-16 and H16-4 each wait for something
// else), so it is placed on 16-10's map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { enemyFeature, enemyRuntimeRecord } from '../shared/arkpedia/enemy-features.js';
import { MINER_GUERRILLA } from '../shared/arkpedia/enemy-miner-guerrilla-features.js';
import { STUPOR_CORE, stuporCoreNative, stuporCoreParams } from '../shared/arkpedia/enemy-stupor-features.js';
import { stuporHeld } from '../server/sim/content/arkpedia-enemy-stupor.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const record = (level = 0) => records[STUPOR_CORE].levels[level], nat = () => nativeComponents(evidence, STUPOR_CORE);
let placing = false;
/** 16-10's map with its facility gone, every unit the stage sends removed, and the Core's definition added. */
const field = async (level = 0) => {
  const stage = await loader.load(manifest.stages.find(s => s.id === '16-10'));
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies, [STUPOR_CORE]: enemyRuntimeRecord(record(level)) } },
    { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  const life = b.life;
  for (const d of b.stageMainline16.facilities) b.kill(d.unit, null);
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.kill(enemy, null); } });
  b.step();
  const g = b.grid;
  for (let r = 0; r < g.rows; r++) for (let c = 1; c + 3 < g.cols; c++) if ([0, 1, 2, 3].every(i => g.blockable(r, c + i))) return { b, row: r, col: c, life };
  throw Error('no road');
};
const spawn = (b, key, row, col) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [Math.round(row), Math.round(col)], steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
/** A Miner Guerrilla that does not strike, with HP to last. */
const miner = (b, row, col) => { const e = spawn(b, MINER_GUERRILLA, row, col); b.addBuff(e, { key: 'test:still', persist: true, flags: { disarm: true } }); return e; };

test("the 'Core of Stupor' is reviewed at both levels; its three record talents are dormant and other shapes are refused", () => {
  assert.deepEqual([support.enemies[STUPOR_CORE].policy, support.enemies[STUPOR_CORE].reasons, support.enemies[STUPOR_CORE].levels], ['stats-attacks-and-features', [], [0, 1]]);
  assert.deepEqual(Object.values(support.enemies[STUPOR_CORE].native).map(n => [n.enemyAbilityWrappers, n.activeGeneralOrCommonAbilities, n.claimedWrappers, n.claimedActive]), [[0, 1, 0, 1]]);
  for (const level of [0, 1]) assert.equal(stuporCoreNative(record(level), nat()), true);
  const edit = fn => { const r = clone(record()); fn(r); return r; };
  assert.equal(stuporCoreNative(edit(r => { r.stats.motion = 'WALK'; }), nat()), false);
  assert.equal(stuporCoreNative(edit(r => { r.applyWay = 'MELEE'; }), nat()), false);
  assert.equal(stuporCoreNative(edit(r => { r.stats.dmgType = 'phys'; }), nat()), false);
  assert.equal(stuporCoreNative(edit(r => { r.talents.bb['Other.value'] = 1; }), nat()), false);
  assert.equal(stuporCoreNative(edit(r => { r.skills.push({ prefabKey: 'Any' }); }), nat()), false);
  // A prefab that did carry one of the dormant talents would be another unit.
  for (const name of ['M0Shield', 'CrazyBonus', 'BlockMcreep']) {
    const n = nat(); Object.defineProperty(n, name, { value: [{}], enumerable: true });
    assert.equal(stuporCoreNative(record(), n), false, name);
  }
  assert.equal(stuporCoreNative(record(), nativeComponents(evidence, 'enemy_10126_rkbomb')), false);
  // The shared keys give this record no barrier and no engagement of Miner Guerrillas.
  for (const key of ['talent:M0Shield', 'talent:BlockMcreep']) {
    const f = enemyFeature(key);
    assert.deepEqual([f.matchesRecord(record()), f.ability(record()), f.nativeClaim({ rootName: STUPOR_CORE }).active], [true, null, 0], key);
  }
  assert.equal(enemyFeature('talent:CrazyBonus').ability(record()).kind, 'stuporCore');
  assert.deepEqual(stuporCoreParams(), { radius: 1, speed: 10, check: .5 });
});

test('its shot hits every ground unit within 1.0 of where it lands for Arts damage at its ATK, and then it dies without costing a life', async () => {
  const { b, row, col, life } = await field();
  const op = b._deployOperator(FANG, row, col, 'RIGHT', { fromSkill: true }); op.profile.noAttack = true;
  const near = miner(b, row, col + 1), far = miner(b, row, col + 3);
  const before = [op.hp, near.hp, far.hp];
  const core = spawn(b, STUPOR_CORE, row, col + .6);
  assert.equal(core.isFlying, true);
  until(b, () => !core.alive, 10);
  assert.equal(core.alive, false);
  wait(b, .5);
  // 700 ATK; the operator's RES and the Miner Guerrilla's 0.
  const arts = u => Math.round(700 * (1 - Math.min(100, u.s.res) / 100));
  assert.equal(Math.round(before[0] - op.hp), arts(op));
  assert.ok(before[1] - near.hp >= 700, String(before[1] - near.hp));
  assert.equal(far.hp, before[2]);
  assert.deepEqual([b.life, b.finished], [life, false]);
  // A counted Core's own death is a kill like any other (16-13 and 16-16 count theirs).
  placing = true; const counted = b.spawnEnemy(STUPOR_CORE, { pos: [row, col + .6], route: { start: [row, col + 1], steps: [{ t: 'wait', s: 1e9 }] } }); placing = false;
  const kills = b.killed, counts = counted.counted;
  until(b, () => !counted.alive, b.time + 10);
  assert.deepEqual([counts, counted.alive, b.killed - kills, b.life], [true, false, 1, life]);
  // Only the Miner Guerrilla is feared and disarmed.
  assert.deepEqual(stuporHeld(b), [near]);
  assert.deepEqual([!!near.s.flags.fear, !!near.s.flags.disarm, !!op.s.flags.fear, !!far.s.flags.fear], [true, true, false, false]);
});

test('a feared Miner Guerrilla loses HP each second and stays feared until a check every 0.5 s finds it at full HP', async () => {
  const { b, row, col } = await field();
  const m = spawn(b, MINER_GUERRILLA, row, col + 1);
  const core = spawn(b, STUPOR_CORE, row, col + .6);
  until(b, () => stuporHeld(b).includes(m), 10);
  assert.deepEqual([stuporHeld(b).includes(m), core.alive || b.time < 3], [true, true]);
  const at = m.hp; wait(b, 3.05);
  // mcreep_t[fear_blood]: 200 true damage a second.
  assert.equal(Math.round(at - m.hp), 600);
  assert.equal(!!m.s.flags.fear, true);
  // Healed to full (a Medic's work in the game): both end at the next check.
  m.hp = m.s.maxHp; b.step();
  let lifted = null; const from = b.time;
  until(b, () => { if (!m.s.flags.fear && lifted == null) lifted = b.time - from; if (m.s.flags.fear) m.hp = m.s.maxHp; return lifted != null; }, b.time + 2);
  assert.ok(lifted != null && lifted <= .5 + 1e-6, String(lifted));
  assert.deepEqual([!!m.s.flags.fear, !!m.s.flags.disarm, stuporHeld(b).length], [false, false, 0]);
});

test('with nothing in range it waits; stunned as its attack ends, it lives to attack again', async () => {
  const { b, row, col } = await field();
  const core = spawn(b, STUPOR_CORE, row, col + .6);
  wait(b, 3);
  assert.deepEqual([core.alive, core.stats.attacks], [true, 0]);
  const op = b._deployOperator(FANG, row, col, 'RIGHT', { fromSkill: true }); op.profile.noAttack = true;
  op.base.maxHp = 1e6; op.markDirty(); op.hp = op.s.maxHp;
  let stunned = 0;
  b.on('attack', c => { if (c.attacker === core && !stunned) { stunned += 1; b.applyStatus(core, 'stun', { duration: 2, source: op }); } }, { priority: 10 });
  until(b, () => core.stats.attacks >= 1, 20); wait(b, .5);
  assert.deepEqual([core.alive, core.stats.attacks, stunned], [true, 1, 1]);
  until(b, () => !core.alive, 30);
  assert.deepEqual([core.alive, core.stats.attacks], [false, 2]);
});
