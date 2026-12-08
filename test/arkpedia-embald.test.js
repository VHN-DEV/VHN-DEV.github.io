// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeBattle, chessRec } from './helpers/battleHarness.js';
import { ENEMY_RECORDS } from './helpers/enemyHarness.js';
import { installEnemyFeatures } from '../server/sim/content/arkpedia-enemy-features.js';
import { enemySupport, nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { embaldNative, embaldParams } from '../shared/arkpedia/enemy-embald-features.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import native from '../data/arkpedia-enemy-native-abilities.json' with { type: 'json' };
import clocks from '../data/arkpedia-enemy-clock-source.json' with { type: 'json' };

const EMBALD = 'enemy_1115_embald';
const FIGHTER = 'enemy_3002_ftrtal';
const entry = ENEMY_RECORDS.enemies[EMBALD];
const record = entry.levels[0];
const fighterRecord = ENEMY_RECORDS.enemies[FIGHTER].levels[0];
const PREFAB = 'dyn/battle/prefabs/enemies/enemy_1115_embald.prefab';

const withComponent = (pred, edit) => {
  const n = structuredClone(native);
  for (const row of n.prefabs[PREFAB]) {
    const d = JSON.parse(row.originalJson);
    if (pred(d)) { edit(d); row.originalJson = JSON.stringify(d); }
  }
  return nativeComponents(n, EMBALD);
};

function makeFixture({ fighterHp, bladePositions = [[10, 4]], fighterPos = [10, 8], withOperator = false, holdBlades = true } = {}) {
  const op = chessRec({ id: 'embald_tester', stats: { maxHp: 1e6, atk: 5000, def: 500, res: 0, blockCnt: 3, rangeId: '3-1' } });
  const h = makeBattle({
    content: 'generic',
    autoFinish: false,
    timeLimit: 2000,
    defs: {
      chess: withOperator ? { [op.chessId]: op } : {},
      enemies: { [EMBALD]: record, [FIGHTER]: { ...fighterRecord, side: 'neutral' } },
    },
    units: withOperator ? [{ chessId: op.chessId, row: 10, col: 5, dir: 'LEFT' }] : [],
    setup: b => installEnemyFeatures(b),
  });
  const b = h.b;
  b.start();
  const fighter = b.spawnEnemy(FIGHTER, { pos: fighterPos, countInTotal: false });
  b.addBuff(fighter, { key: 'holdFighter', persist: true, flags: { noMove: true } });
  if (fighterHp != null) fighter.hp = fighterHp;
  const blades = bladePositions.map(pos => {
    const blade = b.spawnEnemy(EMBALD, { pos, countInTotal: false, unharmful: true });
    if (holdBlades) b.addBuff(blade, { key: 'holdBlade', persist: true, flags: { noMove: true } });
    return blade;
  });
  return { ...h, b, fighter, blades, ops: h.allies(), p: embaldParams(record) };
}

test('enemy_1115_embald is admitted only with its pinned record, prefab components, and Skill clock', () => {
  const sup = enemySupport(entry, clocks.prefabs, native);
  assert.deepEqual(sup.reasons, []);
  const n = nativeComponents(native, EMBALD);
  assert.equal(embaldNative(record, n), true);
  assert.equal(embaldNative({ ...record, stats: { ...record.stats, lpr: 1 } }, n), false, 'lpr must remain 0');
  assert.equal(embaldNative({
    ...record,
    skills: [{ ...record.skills[0], bb: { ...record.skills[0].bb, def: -0.6 } }],
  }, n), false, 'BringDown def shred pinned');
  assert.equal(embaldNative({
    ...record,
    skills: [{ ...record.skills[0], bb: { ...record.skills[0].bb, magic_resistance: -0.3 } }],
  }, n), false, 'BringDown res shred pinned');
  assert.equal(embaldNative(record, withComponent(d => d._preDelay === 0.5, d => { d._preDelay = 0.2; })), false, 'preDelay pinned');
  assert.equal(embaldNative(record, withComponent(d => d._buffs?.[0]?.buffKey === 'embald_t_invi', d => { d._buffs[0].isSilenceable = 0; })), false, 'invincible silenceable pinned');
  assert.equal(embaldNative(record, nativeComponents(native, FIGHTER)), false, 'wrong prefab tree');

  const p = embaldParams(record);
  assert.equal(p.skill.key, 'BringDown');
  assert.equal(p.skill.initial, 7);
  assert.equal(p.skill.cooldown, 10000);
  assert.equal(p.skill.def, -0.5);
  assert.equal(p.skill.res, -0.5);
  assert.equal(p.targetMark, 'mark_neutral_ftrtal[effect]');
});

test('Emperor\'s Blade is unattackable, unblockable, displace/sleep immune, silenceable-invincible, and exits at 0 LP cost', () => {
  const h = makeFixture({ bladePositions: [[10, 5]], withOperator: true });
  const { b, blades: [blade], ops: [op] } = h;
  const startLife = b.life;
  assert.equal(blade.profile.noAttack, true);
  assert.equal(blade.s.flags.untargetable, true);
  assert.equal(blade.s.flags.invulnerable, true);
  assert.equal(blade.s.flags.unblockable, true);
  assert.equal(blade.s.flags.noDisplace, true);
  assert.equal(blade.def.immune.has('sleep'), true);
  assert.equal(blade.lpr, 0);

  const hpBefore = op.hp;
  h.run(2);
  assert.equal(blade.hp, blade.s.maxHp, 'invulnerable/untargetable takes no damage');
  assert.equal(op.hp, hpBefore, 'Emperor\'s Blade never attacks');
  assert.equal(blade.blockedBy, null, 'unblockable');

  // Invincible talent has isSilenceable: 1; silence drops embald_t_invi, unsilencing restores it.
  b.addBuff(blade, { key: 'testSilence', duration: 0.5, flags: { silence: true } });
  h.run(0.05);
  assert.equal(Boolean(blade.s.flags.invulnerable), false);
  assert.equal(Boolean(blade.s.flags.untargetable), false);
  h.run(0.6);
  assert.equal(blade.s.flags.invulnerable, true);
  assert.equal(blade.s.flags.untargetable, true);

  // Reaching exit (flatStage walk goal is [9, 2]) costs 0 LP.
  const exitBlade = b.spawnEnemy(EMBALD, { pos: [9, 3] });
  h.run(5);
  assert.equal(exitBlade.alive, false);
  assert.equal(b.life, startLife);
  assert.deepEqual(b.errors, []);
});

test('BringDown permanently halves Talulah Fighter DEF/RES, does not stack across two Blades, and compounds with halfhp', () => {
  const h = makeFixture({ bladePositions: [[10, 8], [12, 8]], fighterPos: [10, 5], holdBlades: false });
  const { b, fighter, blades, p } = h;
  assert.ok(fighter.findBuff(p.targetMark), 'Talulah Fighter carries mark_neutral_ftrtal[effect]');
  const baseDef = fighterRecord.stats.def;
  const baseRes = fighterRecord.stats.res;
  assert.equal(fighter.s.def, baseDef);
  assert.equal(fighter.s.res, baseRes);

  // Before 7 s initCooldown: blades advance along the lane and have not applied Weaken yet.
  h.run(p.skill.initial - 0.1);
  assert.equal(fighter.findBuff(p.buffs.weaken), null);
  assert.ok(blades.every(blade => blade.x < 7.5), 'Emperor\'s Blades walk before cast');

  // At 7 s cast starts (ab:embaldCast noMove buff + skill anim); released at OnAttack (~0.533 s).
  h.run(0.2);
  assert.ok(blades.every(blade => blade.findBuff('ab:embaldCast') && blade.s.flags.noMove), 'casting holds Emperor\'s Blades still');
  h.run(p.skill.anim.hit);
  const debuff = fighter.findBuff(p.buffs.weaken);
  assert.ok(debuff, 'BringDown applied embald_s_toTLL_debuff');
  assert.equal(fighter.buffs.filter(x => x.key === p.buffs.weaken).length, 1, 'maxStackCnt: 1 replaces cleanly');
  assert.equal(fighter.s.def, baseDef * 0.5);
  assert.equal(fighter.s.res, baseRes * 0.5);

  // Wait for cast to finish, remove both Emperor's Blades: debuff persists permanently.
  h.run(p.skill.anim.dur);
  for (const blade of blades) b._remove(blade, 'withdraw', null, true);
  assert.ok(fighter.findBuff(p.buffs.weaken));
  assert.equal(fighter.s.def, baseDef * 0.5);
  assert.equal(fighter.s.res, baseRes * 0.5);

  // Talulah Fighter below 50% HP adds halfhp defPct +0.5 / resPct +0.5; FINAL_SCALER 0.5x multiplies after: 1.5 * 0.5 = 0.75x.
  fighter.hp = fighter.s.maxHp * 0.4;
  h.run(0.2);
  assert.ok(Math.abs(fighter.s.def - baseDef * 1.5 * 0.5) < 1e-6);
  assert.ok(Math.abs(fighter.s.res - Math.min(100, baseRes * 1.5 * 0.5)) < 1e-6);
  assert.deepEqual(b.errors, []);
});

for (const stageId of ['r8-11', 'r8-11_challenge_mode']) {
  test(`compiled ${stageId}: both Emperor's Blades spawn, weaken Talulah Fighter, and exit with 0 LP cost`, async () => {
    const mvp = JSON.parse(await readFile(new URL('../data/arkpedia-mvp.json', import.meta.url)));
    const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
    const entryMeta = manifest.stages.find(s => s.id === stageId);
    assert.equal(entryMeta?.availability, 'available', `${stageId} must be available in library`);
    const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
    const stage = await loader.load(entryMeta);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [{ ...defaultBuild(mvp.operators.char_151_myrtle) }] }, { seed: 1 });
    const p = embaldParams(record);
    const startLife = b.life;
    let fighter = null;
    const seenBlades = new Set();

    const clearOthers = () => {
      for (const e of b.enemies) {
        if (e.alive && e.defId !== EMBALD && !e.mem.stageUnitDevice) b.kill(e);
      }
      if (!fighter) fighter = b.neutralUnits.find(u => u.alive && u.defId === FIGHTER) ?? null;
      for (const e of b.enemies) if (e.alive && e.defId === EMBALD) seenBlades.add(e);
    };

    const until = (pred, maxSeconds) => {
      const limit = b.time + maxSeconds;
      while (!b.finished && b.time < limit) {
        clearOthers();
        if (pred()) return true;
        b.step();
      }
      clearOthers();
      return pred();
    };

    assert.ok(until(() => fighter && seenBlades.size === 2, 15), 'Talulah Fighter and two Emperor\'s Blades spawn');
    b.addBuff(fighter, { key: 'holdFighterTest', persist: true, flags: { noMove: true } });
    assert.equal(fighter.findBuff(p.buffs.weaken), null, 'not weakened before BringDown');

    assert.ok(until(() => !!fighter.findBuff(p.buffs.weaken), 15), 'BringDown weakens Talulah Fighter');
    assert.equal(fighter.buffs.filter(x => x.key === p.buffs.weaken).length, 1);

    // Wait for both Emperor's Blades to finish waiting and reach exit.
    assert.ok(until(() => [...seenBlades].every(e => !e.alive), 30), 'both Emperor\'s Blades exit the field');
    assert.equal(b.life, startLife, 'exiting Emperor\'s Blades cost 0 LP');
    assert.ok(fighter.findBuff(p.buffs.weaken), 'Weaken debuff persists after Emperor\'s Blades leave');
    assert.equal(b.finished, false);
    assert.deepEqual(b.errors, []);
  });
}
