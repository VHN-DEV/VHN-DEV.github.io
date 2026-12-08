// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import envNative from '../data/arkpedia-environment-native-source.json' with { type: 'json' };
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { compileStageRules } from '../shared/arkpedia/stage-rules.js';
import { compileStageEnvironments, environmentNativeReviewed } from '../shared/arkpedia/stage-environments.js';
import { applyStageEnemySkillInitPeriod } from '../shared/arkpedia/stage-enemy-talents.js';
import { turretDefinition } from '../shared/arkpedia/stage-turrets.js';
import { manualDeviceDefinition } from '../shared/arkpedia/stage-manual-devices.js';
import { heatVentDefinition } from '../shared/arkpedia/stage-heat-vent.js';
import { powerArmorDeviceDefinition } from '../shared/arkpedia/stage-power-armor.js';
import { sceneryDefinition } from '../shared/arkpedia/stage-scenery.js';
import { loadContentContext, planStage } from '../tools/arkpedia/content-inventory.mjs';
import { loadStageRuleReceipt } from '../tools/arkpedia/stage-rule-storage.mjs';

const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const context = await loadContentContext();

const loadStage = async id => {
  const entry = manifest.stages.find(s => s.id === id);
  assert.equal(entry?.availability, 'available', `${id} must be available`);
  return loader.load(entry);
};

const makeBattle = (stage, operators = [defaultBuild(mvp.operators.char_123_fang)], opts = {}) => {
  const b = new StandardBattle(
    { ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
    { operators },
    { seed: 1, ...opts },
  );
  b.life = 1e6;
  b.autoFinish = false;
  b.setViewport('fullscreen-workspace');
  return b;
};

const findDeployTile = (b, stage, kind) => {
  const g = stage.geometry;
  for (let r = 0; r < g.tileGrid.length; r++) {
    for (let c = 0; c < g.tileGrid[r].length; c++) {
      const tile = g.tileLegend[g.tileGrid[r][c]];
      const ok = kind === 'MELEE' ? tile?.deployable === 'melee' || tile?.deployable === 'all'
        : tile?.deployable === 'ranged' || tile?.deployable === 'all';
      if (ok && !b.stageForbiddenTiles?.has(`${r},${c}`)
        && !b.noDeployTiles?.has(`${r},${c}`) && !b.downOn(r, c) && !b.grid.isCrate(r, c)
        && !b._occ[r * b.grid.cols + c] && !b.tileReservation(r, c)) {
        return [r, c];
      }
    }
  }
  return null;
};

const deployFirst = (b, stage, id, kind) => {
  const g = stage.geometry;
  for (let r = 0; r < g.tileGrid.length; r++) {
    for (let c = 0; c < g.tileGrid[r].length; c++) {
      const tile = g.tileLegend[g.tileGrid[r][c]];
      const ok = kind === 'MELEE' ? tile?.deployable === 'melee' || tile?.deployable === 'all'
        : tile?.deployable === 'ranged' || tile?.deployable === 'all';
      if (!ok) continue;
      if (!b._placementError(id, r, c)) return b.deployOperator(id, r, c, 'RIGHT');
    }
  }
  throw Error(`No deployable ${kind} tile found for ${id}`);
};

const advance = (b, seconds) => {
  const steps = Math.round(seconds / b.dt);
  for (let i = 0; i < steps; i++) b.step();
};

test('TB-1 and TB-1 Challenge unlock via difficultyMask 3 and double Rubble maxHp', async () => {
  const baseHp = sceneryDefinition('trap_027_stone', { level: 1, skillLevel: 1 }).hp;
  for (const [id, life] of [['tb-1', 3], ['tb-1_challenge_mode', 1]]) {
    const stage = await loadStage(id);
    const b = makeBattle(stage);
    assert.equal(b.life, 1e6);
    assert.equal(stage.battle.max_life, life);
    const rubbles = b.allyUnits.filter(u => u.def?.id === 'trap_027_stone');
    assert.ok(rubbles.length > 0);
    for (const r of rubbles) assert.equal(r.s.maxHp, baseHp * 2);
    assert.deepEqual(b.errors, []);
  }
});

test('TB-9 unlocks via difficultyMask 3 and halves Command Terminal spCost (120 -> 60)', async () => {
  const stage = await loadStage('tb-9');
  const placed = stage.devices.find(d => d.key === 'trap_008_farm');
  const orig = manualDeviceDefinition(placed.key, placed.instance);
  const b = makeBattle(stage);
  const d = [...b.manualStageDevices.entries.values()].find(x => x.key === 'trap_008_farm');
  assert.ok(d);
  assert.equal(d.spec.spCost, orig.spCost * 0.5);
  assert.equal(d.spec.spCost, 60);
  b.addBuff(d.unit, { key: 'test:protect', flags: { invulnerable: true } });
  b.addDp('arkpedia', 99);
  const slots = b.unitLimit;
  advance(b, (d.spec.spCost - orig.initSp) / d.spec.spPerSecond - 0.5);
  assert.match(b.manualStageDevices.error(d.id), /charging/);
  advance(b, 0.6);
  assert.equal(b.manualStageDevices.error(d.id), null);
  b.manualStageDevices.activate(d.id);
  advance(b, 0.5);
  assert.ok(b.unitLimit > slots);
  assert.deepEqual(b.errors, []);
});

test('VI-4 and VI-4 Challenge apply +250 Turret ATK, and Challenge applies sp_recovery_reduction (0.25x SP/s) to operators/tokens only', async () => {
  const normalStage = await loadStage('vi-4');
  const chalStage = await loadStage('vi-4_challenge_mode');
  assert.deepEqual(normalStage.environment ?? [], []);
  assert.deepEqual(chalStage.environment, [{ kind: 'sp_recovery_reduction', sp_recovery_per_sec: 0.25 }]);

  const normalBattle = makeBattle(normalStage);
  const chalBattle = makeBattle(chalStage);

  // Turrets on both VI-4 and VI-4 Challenge get +250 ATK and deal that on projectile impact.
  for (const [b, stage] of [[normalBattle, normalStage], [chalBattle, chalStage]]) {
    const t = [...b.stageTurrets.entries.values()][0];
    const placed = stage.devices.find(d => d.row === t.unit.tileR && d.col === t.unit.tileC && d.key === 'trap_007_ballis');
    assert.equal(t.unit.s.atk, turretDefinition(placed.instance).atk + 250);
    t.spec.direction = 'RIGHT';
    t.unit.x = 1;
    t.unit.y = 2;
    const dummy = b.spawnDevice('test:target', 2, 3, { hp: 10000, def: 100, blockCnt: 0 });
    dummy.profile.enemyTargetableDevice = true;
    b.stageTurrets.fire(t);
    advance(b, 0.3);
    assert.equal(dummy.hp, 10000 - (t.unit.s.atk - 100));
  }

  // Operator SP recovery: 1.0/s on normal vs 0.25/s on Challenge (FINAL_SCALER after flat buffs).
  normalBattle.addDp('arkpedia', 99);
  chalBattle.addDp('arkpedia', 99);
  const opN = deployFirst(normalBattle, normalStage, 'char_123_fang', 'MELEE');
  const opC = deployFirst(chalBattle, chalStage, 'char_123_fang', 'MELEE');
  assert.equal(opN.s.spRecovery, 1);
  assert.equal(opC.s.spRecovery, 0.25);

  // Confirm FINAL_SCALER order: +1 spRecoveryFlat => (1 + 1) * 0.25 = 0.5/s.
  chalBattle.addBuff(opC, { key: 'test:flatSp', mods: { spRecoveryFlat: 1 } });
  assert.equal(opC.s.spRecovery, 0.5);
  chalBattle.removeBuff(opC, 'test:flatSp');

  const sp0N = opN.skill.sp, sp0C = opC.skill.sp;
  advance(normalBattle, 4);
  advance(chalBattle, 4);
  assert.ok(Math.abs((opN.skill.sp - sp0N) - 4) < 1e-6);
  assert.ok(Math.abs((opC.skill.sp - sp0C) - 1) < 1e-6);

  // Devices (targetCategory 1 excludes devices) never get stage:environment SP scaling.
  const turretUnit = [...chalBattle.stageTurrets.entries.values()][0].unit;
  assert.equal(turretUnit.findBuff('stage:environment:0'), null);
  assert.deepEqual(normalBattle.errors, []);
  assert.deepEqual(chalBattle.errors, []);
});

test('AW-6 Challenge scales trap_076_bgarms spCost to 50 (0.5x) so fewer drivers activate Power Armor', async () => {
  const stage = await loadStage('aw-6_challenge_mode');
  const placed = stage.devices.find(d => d.key === 'trap_076_bgarms');
  const orig = powerArmorDeviceDefinition(placed.key, placed.instance);
  const b = makeBattle(stage);
  const armor = b.stagePowerArmor.entries.find(e => e.entry.key === 'trap_076_bgarms');
  assert.ok(armor);
  assert.equal(armor.spec.spCost, orig.spCost * 0.5);
  assert.equal(armor.unit.skill.spCost, 50);

  // Spawn an experimental driver on the armor's tile: one kill grants its SP (50) and triggers activation at 50 SP.
  const driverId = Object.keys(stage.enemies).find(k => stage.enemies[k].talents?.bb?.['Driver.sp'] != null);
  assert.ok(driverId, 'AW-6 has a Power Armor driver enemy');
  const driver = b.spawnEnemy(driverId, { pos: [armor.entry.row, armor.entry.col] });
  assert.ok(driver);
  advance(b, 0.2);
  assert.equal(armor.activated, true);
  assert.deepEqual(b.errors, []);
});

test('CV-EX-2 Challenge scales Waste Heat Vent spCost to 75 (1.5x) via TRAP+NONE without changing initSp', async () => {
  const stage = await loadStage('cv-ex-2_challenge_mode');
  const placed = stage.devices.find(d => d.key === 'trap_124_eradio');
  const orig = heatVentDefinition(placed.instance);
  assert.equal(orig.spCost, 50);
  assert.equal(orig.initSp, 25);

  const b = makeBattle(stage);
  const vent = [...b.stageHeatVents.entries.values()][0];
  assert.ok(vent);
  assert.equal(vent.spec.spCost, 75);
  assert.equal(vent.sp, 25);
  assert.match(vent.spec.statusLabel, /\/ 75 SP/);

  // At 25.5 s (when normal 50-SP vent would have blown), challenge vent is at ~50.5/75 and has not cast.
  advance(b, 25.5);
  assert.equal(vent.casts, 0);
  // At 50.5 s total (25 + 50 = 75 SP), it casts once.
  advance(b, 25);
  assert.equal(vent.casts, 1);
  assert.deepEqual(b.errors, []);
});

test('SV-2 Challenge (scale 2) doubles operator, token, and Detector spCost while preserving initSp', async () => {
  const stage = await loadStage('sv-2_challenge_mode');
  const siegeBuild = { ...defaultBuild(mvp.operators.char_112_siege), skillId: 'skchr_siege_2', skillRank: 10 };
  const b = makeBattle(stage, [
    defaultBuild(mvp.operators.char_123_fang),
    defaultBuild(mvp.operators.char_124_kroos),
    siegeBuild,
    defaultBuild(mvp.operators.char_242_otter),
  ]);
  b.addDp('arkpedia', 99);

  // Stage device: trap_005_sensor (Detector) spCost 15 -> 30.
  const placedDetector = stage.devices.find(d => d.key === 'trap_005_sensor');
  const origDetector = manualDeviceDefinition(placedDetector.key, placedDetector.instance);
  const detector = [...b.manualStageDevices.entries.values()].find(d => d.key === 'trap_005_sensor');
  assert.ok(detector);
  assert.equal(detector.spec.spCost, origDetector.spCost * 2);

  // Operators: Fang (time, 25 -> 50), Kroos (attack, 4 -> 8), Siege S2 (initSp 10 == baseSpCost 10 -> 10/20, NOT ready!).
  const fang = deployFirst(b, stage, 'char_123_fang', 'MELEE');
  const kroos = deployFirst(b, stage, 'char_124_kroos', 'RANGED');
  const siege = deployFirst(b, stage, 'char_112_siege', 'MELEE');
  assert.equal(fang.skill.spCost, 50);
  assert.equal(fang.skill.sp, 6);
  assert.equal(kroos.skill.spCost, 8);
  assert.equal(siege.skill.spCost, 20);
  assert.equal(siege.skill.sp, 10);
  assert.equal(siege.skill.charges, 0);
  assert.equal(siege.skill.ready, false);

  // Operator token (TOKEN = 128 in 1023): summon a token with an active skill and confirm spCost doubled.
  const tokPos = findDeployTile(b, stage, 'MELEE');
  assert.ok(tokPos);
  const tok = b.spawnToken('arkpedia', 'token_10002_otter_tentac', tokPos[0], tokPos[1], {
    def: { name: 'Test Token', profession: 'TOKEN', position: 'MELEE', stats: { maxHp: 1000, atk: 100, def: 0, res: 0, aspd: 100, bat: 1, blockCnt: 1, cost: 5, respawnTime: 5 },
      skill: { skillType: 'AUTO', spType: 'INCREASE_WITH_TIME', spCost: 12, initSp: 3 } },
    kit: { skill: { id: 'test:tok', kind: 'instant', spCost: 12, initSp: 3 } },
  });
  assert.ok(tok);
  assert.equal(tok.skill.spCost, 24);
  assert.equal(tok.skill.sp, 3);
  assert.deepEqual(b.errors, []);
});

test('TA-S-2 Challenge (scale 1.5) scales operator spCost by 1.5 (floored) and leaves passive Writing Knife unchanged', async () => {
  const stage = await loadStage('ta-s-2_challenge_mode');
  const siegeBuild = { ...defaultBuild(mvp.operators.char_112_siege), skillId: 'skchr_siege_2', skillRank: 10 };
  const b = makeBattle(stage, [
    defaultBuild(mvp.operators.char_123_fang),
    defaultBuild(mvp.operators.char_151_myrtle),
    siegeBuild,
  ]);
  b.addDp('arkpedia', 99);
  const fang = deployFirst(b, stage, 'char_123_fang', 'MELEE');
  const myrtle = deployFirst(b, stage, 'char_151_myrtle', 'MELEE');
  const siege = deployFirst(b, stage, 'char_112_siege', 'MELEE');
  assert.equal(fang.skill.spCost, 37);   // floor(25 * 1.5)
  assert.equal(myrtle.skill.spCost, 33); // 22 * 1.5
  assert.equal(siege.skill.spCost, 15);  // 10 * 1.5 (initSp 10 < 15 -> not ready)
  assert.equal(siege.skill.ready, false);
  const knife = stage.tokens.find(t => t.unitId === 'trap_286_tjgsd');
  assert.equal(knife.cost, 20);
  assert.deepEqual(b.errors, []);
});

test('TA-EX-4 Challenge scales Writing Knife DP cost to 30 (1.5x) without changing operator costs', async () => {
  const stage = await loadStage('ta-ex-4_challenge_mode');
  const knife = stage.tokens.find(t => t.unitId === 'trap_286_tjgsd');
  assert.equal(knife.cost, 30);

  const b = makeBattle(stage, [defaultBuild(mvp.operators.char_123_fang)]);
  const [tile] = [...b.stageInk.tiles.values()];
  assert.ok(tile);

  // 29 DP cannot deploy Writing Knife; 30 DP deploys it and spends 30 DP.
  b.getPlayer('arkpedia').dp = 29;
  assert.throws(() => b.deployToken('trap_286_tjgsd', tile.row, tile.col), /Not enough DP/);
  b.getPlayer('arkpedia').dp = 30;
  b.deployToken('trap_286_tjgsd', tile.row, tile.col);
  assert.equal(b.getPlayer('arkpedia').dp, 0);

  // Operators are unaffected by the trap_286_tjgsd char_cost_mul rule.
  b.getPlayer('arkpedia').dp = 10;
  const fang = deployFirst(b, stage, 'char_123_fang', 'MELEE');
  assert.ok(fang);
  assert.equal(b.getPlayer('arkpedia').dp, 0);
  assert.deepEqual(b.errors, []);
});

test('VI-5 Challenge scales Faust CriticalHit initCooldown (12.75 s), cooldown (12.75 s), and atk_scale (2.4) in battle', async () => {
  const stage = await loadStage('vi-5_challenge_mode');
  const faustRecord = stage.enemies.enemy_1508_faust;
  const crit = faustRecord.skills.find(s => s.prefabKey === 'CriticalHit');
  assert.equal(crit.initCooldown, 12.75);
  assert.equal(crit.cooldown, 12.75);
  assert.equal(crit.bb.atk_scale, 2.4);

  const b = makeBattle(stage, [defaultBuild(mvp.operators.char_123_fang)]);
  b.addDp('arkpedia', 99);
  const target = deployFirst(b, stage, 'char_123_fang', 'MELEE');
  b.addBuff(target, { key: 'test:tank', persist: true, mods: { hpFlat: 100000, defFlat: -target.s.def }, flags: {} });
  target.hp = target.s.maxHp;

  const faust = b.spawnEnemy('enemy_1508_faust', { pos: [3, 3] });
  b.addBuff(faust, { key: 'test:hold', persist: true, flags: { noMove: true } });

  const hits = [];
  b.on('damaged', c => { if (c.source === faust && c.target === target) hits.push({ time: b.time, amount: c.amount, visual: faust.profile.attackVisual }); });

  // CriticalHit triggers on the first attack at >= 12.75 s (at BAT=5: attacks at ~0, 5, 10, 15 s -> 15 s + 1.333 s release).
  advance(b, 17);
  const critHits = hits.filter(h => h.visual === 'Skill_1');
  assert.equal(critHits.length, 1);
  // Faust ATK = 1000 * 1.1 = 1100; CriticalHit atk_scale = 2 * 1.2 = 2.4 -> 2640 physical damage against 0 DEF.
  assert.ok(Math.abs(critHits[0].amount - 2640) < 1e-6, `expected 2640, got ${critHits[0].amount}`);
  // Next CriticalHit is at 15 + 12.75 = 27.75 s (next BAT at 30 s + 1.333 s release), whereas 17 s cooldown would wait until 35 s.
  advance(b, 15.5);
  assert.equal(hits.filter(h => h.visual === 'Skill_1').length, 2);
  assert.deepEqual(b.errors, []);
});

test('parked stages and unreviewed rune variants remain strictly rejected', async () => {
  for (const id of ['dv-s-1', 'dh-ex-3_challenge_mode', 'dh-ex-7_challenge_mode', 'se-1', 'se-1_challenge_mode', 'tb-8_challenge_mode']) {
    const plan = await planStage(context, id, { waves: true });
    assert.ok(plan.blockers.some(b => b.kind === 'stage-rules'), `${id} must stay blocked on stage-rules`);
  }

  const fakeSource = { id: 'fixture', variant: { kind: 'challenge_mode', of_stage_id: 'fixture_base' } };
  const makeReceipt = runes => ({
    schemaVersion: 1, stageId: 'fixture', parentStageId: 'fixture_base',
    source: { commit: 'a'.repeat(40), sha256: 'b'.repeat(64) }, runes,
  });

  // Unreviewed char_skill_cd_mul forms: TRAP + ALL (no char), character: key, unknown device, non-1023 mask.
  for (const bad of [
    { difficultyMask: 'ALL', key: 'char_skill_cd_mul', professionMask: 'TRAP', buildableMask: 'ALL', blackboard: [{ key: 'scale', value: 0.5 }] },
    { difficultyMask: 'ALL', key: 'char_skill_cd_mul', professionMask: 'TRAP', buildableMask: 'ALL', blackboard: [{ key: 'scale', value: 0.75 }, { key: 'character', value: 0, valueStr: 'trap_041_fcanon' }] },
    { difficultyMask: 'ALL', key: 'char_skill_cd_mul', professionMask: 1023, buildableMask: 'ALL', blackboard: [{ key: 'scale', value: 0.5 }, { key: 'char', value: 0, valueStr: 'trap_171_trpot' }] },
    { difficultyMask: 'ALL', key: 'char_skill_cd_mul', professionMask: 639, buildableMask: 'ALL', blackboard: [{ key: 'scale', value: 0.5 }] },
  ]) {
    assert.throws(() => compileStageRules(fakeSource, makeReceipt([bad])), /Unsupported|Invalid/);
  }

  // Unreviewed char_cost_mul char targets.
  for (const target of ['char_123_fang', 'trap_001_crate']) {
    assert.throws(() => compileStageRules(fakeSource, makeReceipt([
      { difficultyMask: 'ALL', key: 'char_cost_mul', professionMask: 1023, buildableMask: 'ALL', blackboard: [{ key: 'char', value: 0, valueStr: target }, { key: 'scale', value: 1.5 }] },
    ])), /Invalid card-rule scale/);
  }

  // Unreviewed enemy_skill_init_cd_mul target or base initCooldown.
  const { receipt: vi5 } = await loadStageRuleReceipt(context.root, 'vi-5_challenge_mode');
  const badVi5 = structuredClone(vi5);
  badVi5.runes.find(r => r.key === 'enemy_skill_init_cd_mul').blackboard.find(x => x.key === 'skill').valueStr = 'SummonBallis';
  const compiledBad = compileStageRules({ id: vi5.stageId, variant: { kind: 'challenge_mode', of_stage_id: vi5.parentStageId } }, badVi5);
  assert.throws(() => applyStageEnemySkillInitPeriod({ key: 'enemy_1508_faust', skills: [{ prefabKey: 'CriticalHit', initCooldown: 17 }, { prefabKey: 'SummonBallis', initCooldown: 15 }] }, compiledBad.enemySkillInitPeriodScoped.enemy_1508_faust), /Unsupported enemy skill cooldown/);

  // sp_recovery_reduction rejects mutated native prefab and non-positive values.
  const badEnv = structuredClone(envNative);
  badEnv.prefabs.sp_recovery_reduction[0].data._buffs[0].attributes.attributeModifiers[0].formulaItem = 1;
  assert.equal(environmentNativeReviewed('sp_recovery_reduction', badEnv), false);
  assert.throws(() => compileStageEnvironments([{ prefabKey: 'sp_recovery_reduction', blackboard: [{ key: 'sp_recovery_per_sec', value: 0, valueStr: null }] }]), /Invalid stage environment values/);
});
