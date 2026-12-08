// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeBattle, chessRec, enemyRec } from './helpers/battleHarness.js';
import { StandardBattle, stageAdapter } from '../server/sim/arkpedia.js';
import { STAGE_DEVICES, stageDeviceSpec, pulseTiles } from '../shared/arkpedia/stage-devices.js';
import { frostsFriendNativeReviewed, oreFriendNativeReviewed } from '../shared/arkpedia/stage-r8-friendly-devices.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import native from '../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../data/arkpedia-device-source.json' with { type: 'json' };
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import baseStage from '../data/arkpedia-stage-7-8.json' with { type: 'json' };

const FROSTS_FRIEND = { kind: 'device', name: "FrostNova's Originium Ice Crystal", key: 'trap_022_frosts_friend', hidden: false, row: 9, col: 6 };
const ORE_FRIEND = { kind: 'device', name: "Patriot's Originium Altar", key: 'trap_023_ore_friend', hidden: false, row: 9, col: 6 };

function makeDeviceBattle(devices) {
  const guard = chessRec({ id: 'r8_guard', stats: { maxHp: 100000, atk: 0 }, skill: null });
  const groundEnemy = enemyRec({ key: 'r8_ground', hp: 10000, atk: 0, speed: 0, motion: 'WALK' });
  const flyEnemy = enemyRec({ key: 'r8_fly', hp: 10000, atk: 0, speed: 0, motion: 'FLY' });
  const fighter = { ...enemyRec({ key: 'enemy_3002_ftrtal', hp: 10000, atk: 0, speed: 0, motion: 'WALK' }), side: 'neutral' };
  const h = makeBattle({
    content: 'none',
    autoFinish: false,
    timeLimit: 120,
    defs: {
      chess: { [guard.chessId]: guard },
      enemies: { [groundEnemy.key]: groundEnemy, [flyEnemy.key]: flyEnemy, [fighter.key]: fighter },
    },
    units: [
      { chessId: guard.chessId, row: 9, col: 4 },
      { chessId: guard.chessId, row: 10, col: 5 },
    ],
    setup: b => {
      b.mvpStageDevices = devices.map(d => ({ ...d, sp: 0, acc: 0, active: true }));
      b.on('tick', ({ dt }) => StandardBattle.prototype._tickMvpStageDevices.call(b, dt));
    },
  });
  const b = h.b;
  b.start();
  for (const u of b.allyUnits) b.addBuff(u, { key: 'stationary', flags: { noMove: true, disarm: true } });
  const spawn = (key, pos) => {
    const e = b.spawnEnemy(key, { pos });
    e.profile.noAttack = true;
    b.addBuff(e, { key: 'hold', flags: { noMove: true } });
    return e;
  };
  return { h, b, spawn, allies: b.allyUnits };
}

test('native review guards accept pinned Chapter 8 friendly devices and refuse tampered selectors or tables', () => {
  assert.equal(frostsFriendNativeReviewed(), true);
  assert.equal(oreFriendNativeReviewed(), true);

  for (const edit of [
    n => { n.prefabs.sktok_frosts_friend.components.find(c => '_targetSide' in c.data).data._targetSide = 3; },
    n => { n.prefabs.sktok_frosts_friend.components.find(c => '_targetSide' in c.data).data._targetMotion = 1; },
    n => { n.prefabs.sktok_frosts_friend.components.find(c => '_targetSide' in c.data).data._targetCategory = 3; },
    n => { n.prefabs.sktok_frosts_friend.components.find(c => '_targetSide' in c.data).data._postFilter = 0; },
    n => { n.prefabs.sktok_frosts_friend.components.find(c => '_targetSide' in c.data).data._ignoreTargetFree = 1; },
    n => { n.prefabs.trap_022_frosts_friend.components.find(c => '_modes' in c.data).data._sideType = 2; },
  ]) {
    const tampered = structuredClone(native);
    edit(tampered);
    assert.equal(frostsFriendNativeReviewed(tampered, tables), false);
  }
  const tamperedCold = structuredClone(tables);
  tamperedCold.skills.sktok_frosts_friend.levels[0].blackboard[0].value = 5;
  assert.equal(frostsFriendNativeReviewed(native, tamperedCold), false);

  for (const edit of [
    n => { n.prefabs.sktok_ore_friend.components.find(c => '_targetSide' in c.data).data._targetSide = 3; },
    n => { n.prefabs.sktok_ore_friend.components.find(c => '_targetSide' in c.data).data._targetMotion = 1; },
    n => { n.prefabs.sktok_ore_friend.components.find(c => '_targetSide' in c.data).data._targetCategory = 3; },
    n => { n.prefabs.sktok_ore_friend.components.find(c => '_targetSide' in c.data).data._ignoreTargetFree = 1; },
    n => { n.prefabs.trap_023_ore_friend.components.find(c => '_buffs' in c.data).data._buffs[0].attributes.abnormalFlags = []; },
    n => { n.templates.ore_s.eventToActions.ON_BUFF_FINISH[2]._damageType = 'MAGICAL'; },
  ]) {
    const tampered = structuredClone(native);
    edit(tampered);
    assert.equal(oreFriendNativeReviewed(tampered, tables), false);
  }
  const tamperedOre = structuredClone(tables);
  tamperedOre.skills.sktok_ore_friend.levels[0].blackboard[0].value = 500;
  assert.equal(oreFriendNativeReviewed(native, tamperedOre), false);
});

test("FrostNova's Originium Ice Crystal pulses every 15 s, applies Cold 10 s and Freeze on stack to enemies in x-1, leaving allies and neutral Fighter untouched", () => {
  const { h, b, spawn, allies } = makeDeviceBattle([FROSTS_FRIEND]);
  const outer = spawn('r8_ground', [9, 4]);
  const diagonal = spawn('r8_fly', [10, 5]);
  const outside = spawn('r8_ground', [10, 4]);
  const targetFree = spawn('r8_ground', [9, 5]);
  b.addBuff(targetFree, { key: 'untargetable', flags: { untargetable: true } });
  const neutralFighter = spawn('enemy_3002_ftrtal', [9, 5]);
  assert.equal(neutralFighter.side, 'neutral');

  assert.equal(pulseTiles(0, 0).length, 13);
  h.run(14.9);
  assert.equal(outer.findBuff('cold'), null);

  h.run(0.2);
  assert.ok(outer.findBuff('cold'));
  assert.ok(outer.findBuff('cold').timeLeft > 9.8);
  assert.ok(diagonal.findBuff('cold'));
  assert.equal(outside.findBuff('cold'), null);
  assert.equal(targetFree.findBuff('cold'), null);
  assert.equal(neutralFighter.findBuff('cold'), null);
  for (const ally of allies) assert.equal(ally.findBuff('cold'), null);

  // Cold expires after 10 s, then the 30 s pulse applies Cold again.
  h.run(10.1);
  assert.equal(outer.findBuff('cold'), null);
  h.run(4.9);
  assert.ok(outer.findBuff('cold'));

  // Two overlapping crystals stack Cold into Freeze.
  const overlap = makeDeviceBattle([FROSTS_FRIEND, FROSTS_FRIEND]);
  const target = overlap.spawn('r8_ground', [9, 5]);
  const overlapNeutral = overlap.spawn('enemy_3002_ftrtal', [9, 5]);
  overlap.h.run(15.1);
  assert.ok(target.findBuff('freeze'));
  assert.equal(overlapNeutral.findBuff('cold'), null);
  assert.equal(overlapNeutral.findBuff('freeze'), null);
  assert.deepEqual(b.errors, []);
  assert.deepEqual(overlap.b.errors, []);
});

test("Patriot's Originium Altar pulses every 15 s for 2,000 True damage to enemies in x-1, honoring invulnerability/pulse immunity and leaving allies and neutral Fighter untouched", () => {
  const { h, b, spawn, allies } = makeDeviceBattle([ORE_FRIEND]);
  const outer = spawn('r8_ground', [9, 4]);
  const diagonal = spawn('r8_fly', [10, 5]);
  const outside = spawn('r8_ground', [10, 4]);
  const invuln = spawn('r8_ground', [9, 5]);
  b.addBuff(invuln, { key: 'invuln', flags: { invulnerable: true } });
  const targetFree = spawn('r8_ground', [9, 5]);
  b.addBuff(targetFree, { key: 'target-free', flags: { targetFree: true } });
  const pulseImmune = spawn('r8_ground', [9, 5]);
  pulseImmune.profile.pulseImmune = true;
  const neutralFighter = spawn('enemy_3002_ftrtal', [9, 5]);
  assert.equal(neutralFighter.side, 'neutral');

  h.run(14.9);
  assert.equal(outer.hp, 10000);

  h.run(0.2);
  assert.equal(outer.hp, 8000);
  assert.equal(diagonal.hp, 8000);
  assert.equal(outside.hp, 10000);
  assert.equal(invuln.hp, 10000);
  assert.equal(targetFree.hp, 10000);
  assert.equal(pulseImmune.hp, 10000);
  assert.equal(neutralFighter.hp, 10000);
  for (const ally of allies) assert.equal(ally.hp, ally.s.maxHp);

  h.run(15.0);
  assert.equal(outer.hp, 6000);
  assert.equal(diagonal.hp, 6000);
  assert.equal(neutralFighter.hp, 10000);
  for (const ally of allies) assert.equal(ally.hp, ally.s.maxHp);
  assert.deepEqual(b.errors, []);
});

test('device identity and tile rewrite block ground travel and deployment without mutating source geometry', () => {
  for (const dev of [FROSTS_FRIEND, ORE_FRIEND]) {
    assert.ok(stageDeviceSpec(dev));
    assert.equal(stageDeviceSpec({ ...dev, key: 'trap_010_frosts' }), null);
    assert.equal(stageDeviceSpec({ ...dev, hidden: true }), null);
    assert.equal(stageDeviceSpec({ ...dev, hidden: true, branchActivated: true, alias: 'x#1' }), null);

    const input = structuredClone(baseStage);
    const originalGrid = structuredClone(input.geometry.tileGrid);
    input.devices = [{ ...dev, row: 3, col: 1 }];
    const adapted = stageAdapter(input);
    const tile = adapted.stage.legend[adapted.stage.rows[3][1]];
    assert.equal(tile.pass, 'FLY');
    assert.equal(tile.build, 'NONE');
    assert.deepEqual(input.geometry.tileGrid, originalGrid);
  }
  assert.equal(STAGE_DEVICES["FrostNova's Originium Ice Crystal"].statusPulse.spCost, 15);
  assert.equal(STAGE_DEVICES["Patriot's Originium Altar"].pulse.damage, 2000);
});

test('compiled library stages r8-5, r8-5_challenge_mode, r8-6, and r8-6_challenge_mode load and run cleanly', async () => {
  const manifest = JSON.parse(readFileSync(new URL('../data/arkpedia-library.json', import.meta.url), 'utf8'));
  const loader = createStageLibraryLoader(async url => new Response(readFileSync(new URL(`..${url}`, import.meta.url))));
  const op = defaultBuild(mvp.operators.char_151_myrtle);

  for (const [id, expectedKey, expectedCount] of [
    ['r8-5', 'trap_022_frosts_friend', 4],
    ['r8-5_challenge_mode', 'trap_022_frosts_friend', 4],
    ['r8-6', 'trap_023_ore_friend', 1],
    ['r8-6_challenge_mode', 'trap_023_ore_friend', 1],
  ]) {
    const entry = manifest.stages.find(s => s.id === id);
    assert.equal(entry?.availability, 'available', `${id} should be available in arkpedia-library.json`);
    const stage = await loader.load(entry);
    const battle = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [op] }, { seed: 1 });
    battle.life = 999;
    assert.equal(battle.mvpStageDevices.filter(d => d.key === expectedKey).length, expectedCount, id);
    while (!battle.finished && battle.time < 45) battle.step();
    assert.deepEqual(battle.errors, [], id);
  }
});
