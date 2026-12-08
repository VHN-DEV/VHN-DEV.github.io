// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContentContext, planStage } from '../tools/arkpedia/content-inventory.mjs';
import { compileStageEnemyAlias } from '../tools/arkpedia/stage-enemy-aliases.mjs';
import { loadStageRuleReceipt } from '../tools/arkpedia/stage-rule-storage.mjs';
import { readOriginalLevel } from '../tools/arkpedia/original-level.mjs';
import { assertRegularEnemies } from '../shared/arkpedia/enemies.js';
import { enemyModelKey } from '../shared/arkpedia/facing.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { compileStage } from '../tools/arkpedia/build-stage.mjs';
import { prepareStageWaves } from '../tools/arkpedia/stage-waves.mjs';
import { prepareStageMode } from '../tools/arkpedia/stage-mode-rules.mjs';
import { prepareStageEnemyAliases } from '../tools/arkpedia/stage-enemy-aliases.mjs';
import { compileStageRules } from '../shared/arkpedia/stage-rules.js';
import { mergePristineHiddenGroups } from '../shared/arkpedia/stage-conditional.js';
const c = await loadContentContext(), { receipt } = await loadStageRuleReceipt(c.root, 'bh-6');
const { level } = await readOriginalLevel(c.root, receipt), ref = level.enemyDbRefs.find(r => r.useDb === false);
const id = ref.id, base = ref.overwrittenData.prefabKey.m_value;

test('original Sponsor aliases keep their own complete stats/reward while reusing the reviewed prefab behavior and artwork', () => {
  const before = structuredClone(c.records.enemies[base]), input = structuredClone(ref);
  const { record, decision } = compileStageEnemyAlias(ref, c.records, c.support);
  assert.equal(decision.policy, 'stats-attacks-and-features');
  assert.equal(record.stats.maxHp, 10000); assert.equal(record.stats.res, 40); assert.equal(record.stats.motion, 'FLY');
  assert.equal(record.talents.bb['loot.cnt'], 4); assert.equal(record.talents.bbStr['loot.token_key'], 'trap_019_electric');
  assert.equal(enemyModelKey(id, record), enemyModelKey(base, before.levels[0]));
  assert.deepEqual(c.records.enemies[base], before); assert.deepEqual(ref, input); assert.equal(c.records.enemies[id], undefined);
  const data = { enemies: { [id]: record }, stage: { enemyAliases: { [id]: base }, geometry: { waves: [{ spawns: [{ enemy_id: id }] }] } } };
  assert.doesNotThrow(() => assertRegularEnemies(data));
  for (const change of [r => r.abilities.pop(), r => r.talents.bb['loot.cnt'] = -1, r => r.talents.bb.unknown = 1,
    r => r.talents.bbStr['loot.token_key'] = 'char_123_fang', r => r.stats.motion = 'WALK', r => r.assetPrefabKey = 'enemy_other']) {
    const changed = structuredClone(data); change(changed.enemies[id]); assert.throws(() => assertRegularEnemies(changed), /Unsupported stage-local/);
  }
});

test('a supply alias cannot hide a new skill, malformed reward, duplicate definition, or different motion', () => {
  for (const change of [d => d.skills = [{ prefabKey: 'new' }], d => d.talentBlackboard.pop(),
    d => d.talentBlackboard.push(d.talentBlackboard[0]), d => d.talentBlackboard[1].value = -3,
    d => d.talentBlackboard[1].key = 'unknown', d => d.motion = { m_defined: true, m_value: 'WALK' }]) {
    const changed = structuredClone(ref); change(changed.overwrittenData);
    assert.throws(() => compileStageEnemyAlias(changed, c.records, c.support));
  }
});

test('BH-6 variants use the same alias delivery once; the challenge adds 40 RES to every enemy without changing the source', async () => {
  const normal = await planStage(c, 'bh-6'), challenge = await planStage(c, 'bh-6_challenge_mode');
  assert.deepEqual(normal.blockers, []); assert.deepEqual(challenge.blockers, []);
  for (const [key, record] of Object.entries(normal.stage.enemies)) {
    assert.equal(challenge.stage.enemies[key].stats.res, record.stats.res + 40);
    assert.equal(challenge.stage.enemies[key].stats.maxHp, record.stats.maxHp * 1.1);
  }
  for (const plan of [normal, challenge]) {
    const b = new StandardBattle({ ...c.mvp, stage: plan.stage, enemies: { ...c.mvp.enemies, ...plan.stage.enemies } }, { operators: [defaultBuild(c.mvp.operators.char_123_fang)] });
    b.setViewport('fullscreen-workspace'); b.autoFinish = false; b.life = 1e6;
    const e = b.spawnEnemy(id, { pos: [2, 3] }); assert.equal(e.counted, false); assert.equal(e.isFlying, true);
    b.kill(e); for (let i = 0; i < 35; i++) b.step();
    assert.equal(b.mvpStageTokens.get('trap_019_electric'), 4); assert.equal(b.killed, 0); assert.deepEqual(b.errors, []);
  }
});

test('the original 60-second Cheering Drone alias extends the shared buff duration without stacking modifiers or copying assets', async () => {
  const { receipt } = await loadStageRuleReceipt(c.root, 'isw-df_level_obt_roguelike_ro3_level_rogue3_b-4');
  const { level } = await readOriginalLevel(c.root, receipt), ref = level.enemyDbRefs.find(r => r.id === 'enemy_1106_byokai_b');
  const { record } = compileStageEnemyAlias(ref, c.records, c.support);
  assert.equal(record.talents.bb['buff.duration'], 60);
  assert.equal(c.records.enemies.enemy_1106_byokai.levels[0].talents.bb['buff.duration'], 20);
  const { makeBattle, chessRec } = await import('./helpers/battleHarness.js');
  const { installEnemyFeatures } = await import('../server/sim/content/arkpedia-enemy-features.js');
  const guard = chessRec({ id: 'alias-target', stats: { maxHp: 100000, atk: 0, def: 200 }, skill: null });
  const h = makeBattle({ content: 'none', autoFinish: false, timeLimit: 180,
    defs: { chess: { [guard.chessId]: guard }, enemies: { [ref.id]: record } }, units: [{ chessId: guard.chessId, row: 9, col: 6 }],
    setup: b => installEnemyFeatures(b) });
  const b = h.b; b.start(); const target = b.allyUnits[0];
  const kill = () => b.kill(b.spawnEnemy(ref.id, { pos: [9, 8] }));
  kill(); const buff = target.findBuff('ab:cheeringDrone'); assert.equal(buff.timeLeft, 60); assert.equal(target.s.def, 300); assert.equal(target.s.aspd, 200);
  h.run(10); const remaining = buff.timeLeft; kill();
  assert.equal(target.findBuff('ab:cheeringDrone'), buff); assert.equal(buff.timeLeft, remaining + 60);
  assert.equal(target.s.def, 300); assert.equal(target.s.aspd, 200); assert.equal(b.killed, 0);
  h.run(110.1); assert.equal(target.findBuff('ab:cheeringDrone'), null); assert.deepEqual(b.errors, []);
  for (const change of [d => d.talentBlackboard[0].value = 600, d => d.attributes.spRecoveryPerSec.m_value = 10,
    d => d.spData.maxSp = 1, d => d.attributes.silenceImmune.m_value = false]) {
    const changed = structuredClone(ref); change(changed.overwrittenData);
    assert.throws(() => compileStageEnemyAlias(changed, c.records, c.support));
  }
});

test('five IS3 stages verify enemy_1106_byokai_b identically, omit disabled totem1 aliases, and run cleanly', async () => {
  const is3Stages = [
    'isw-df_level_obt_roguelike_ro3_level_rogue3_t-3',
    'isw-df_level_obt_roguelike_ro3_level_rogue3_t-4',
    'isw-sp_level_obt_roguelike_ro3_level_rogue3_ev-3',
    'isw-sp_level_obt_roguelike_ro3_level_rogue3_ev-4',
    'isw-sp_level_obt_roguelike_ro3_level_rogue3_ev-9',
  ];
  const { receipt: b4Receipt } = await loadStageRuleReceipt(c.root, 'isw-df_level_obt_roguelike_ro3_level_rogue3_b-4');
  const { level: b4Level } = await readOriginalLevel(c.root, b4Receipt);
  const byokaiRef = b4Level.enemyDbRefs.find(e => e.id === 'enemy_1106_byokai_b');
  const baseModel = enemyModelKey('enemy_1106_byokai', c.records.enemies.enemy_1106_byokai.levels[0]);
  for (const slug of is3Stages) {
    const { receipt: r } = await loadStageRuleReceipt(c.root, slug);
    const { level: lvl } = await readOriginalLevel(c.root, r);
    const aliasRef = lvl.enemyDbRefs.find(e => e.id === 'enemy_1106_byokai_b');
    assert.deepEqual(aliasRef, byokaiRef, `${slug} original enemy_1106_byokai_b`);
    const { record } = compileStageEnemyAlias(aliasRef, c.records, c.support);
    assert.equal(enemyModelKey(aliasRef.id, record), baseModel);
    const plan = await planStage(c, slug, { waves: true });
    assert.deepEqual(plan.blockers, [], `${slug} blockers`);
    assert.equal(plan.stage.enemyAliases, undefined, `${slug} disabled totem1 alias omitted`);
    assert.equal(plan.stage.enemies.enemy_1106_byokai_b, undefined, `${slug} disabled totem1 record omitted`);
  }
  const ev9 = await planStage(c, is3Stages[4], { waves: true });
  const ev9Battle = new StandardBattle({ ...c.mvp, stage: ev9.stage, enemies: { ...c.mvp.enemies, ...ev9.stage.enemies } },
    { operators: [defaultBuild(c.mvp.operators.char_123_fang)] });
  ev9Battle.setViewport('fullscreen-workspace');
  for (let i = 0; i < Math.round(10 / ev9Battle.dt) && !ev9Battle.finished; i++) ev9Battle.step();
  assert.deepEqual(ev9Battle.errors, []);

  // When a rule enables totem1, compileStage ships both enemy_1106_byokai_b and its stage.enemyAliases entry.
  const t3Slug = is3Stages[0];
  const source = JSON.parse(await readFile(join(c.source, 'stages', `${t3Slug}.json`), 'utf8'));
  const geometry = JSON.parse(await readFile(join(c.source, 'stage-geometry', `${t3Slug}.json`), 'utf8'));
  const conditional = JSON.parse(await readFile(join(c.source, 'stage-conditional', `${t3Slug}.json`), 'utf8'));
  const { receipt: t3Receipt } = await loadStageRuleReceipt(c.root, t3Slug);
  const totemRules = { ...t3Receipt, runes: [{ difficultyMask: 'ALL', key: 'level_hidden_group_enable',
    professionMask: 1023, buildableMask: 'ALL', blackboard: [{ key: 'key', value: 0, valueStr: 'totem1' }] }] };
  const compiledRules = compileStageRules(source, totemRules);
  const localEnemies = await prepareStageEnemyAliases({ root: c.root, rules: t3Receipt, geometry, records: c.records, support: c.support });
  const records = { ...c.records, enemies: { ...c.records.enemies, ...localEnemies.records } };
  const support = { ...c.support, enemies: { ...c.support.enemies, ...localEnemies.support } };
  const mergedGeometry = structuredClone(geometry);
  assert.equal(mergePristineHiddenGroups(mergedGeometry, conditional, compiledRules.hiddenGroups), true);
  const { waveProgram, geometry: waveGeometry } = await prepareStageWaves({
    root: c.root, rules: t3Receipt, compiledRules, geometry: mergedGeometry,
    operators: { ...c.mvp.operators, ...c.supportOperators.operators }, devices: [],
  });
  const { mode } = await prepareStageMode({ root: c.root, rules: t3Receipt, source });
  const totemStage = compileStage({ ...c, devices: [], records, support, source, geometry: waveGeometry, conditional,
    rules: totemRules, waveProgram, mode, enemyAliases: localEnemies.aliases });
  assert.deepEqual(totemStage.enemyAliases, { enemy_1106_byokai_b: 'enemy_1106_byokai' });
  assert.equal(totemStage.enemies.enemy_1106_byokai_b.talents.bb['buff.duration'], 60);
  assert.equal(totemStage.enemies.enemy_1106_byokai_b.stats.lpr, 0);
  assert.equal(totemStage.enemies.enemy_1106_byokai_b.notCountInTotal, true);
  assert.doesNotThrow(() => assertRegularEnemies({ stage: totemStage, enemies: totemStage.enemies }));
  const b = new StandardBattle({ ...c.mvp, stage: totemStage, enemies: { ...c.mvp.enemies, ...totemStage.enemies } },
    { operators: [defaultBuild(c.mvp.operators.char_123_fang)] });
  b.setViewport('fullscreen-workspace'); b.autoFinish = false; b.life = 1e6;
  let ally = null;
  for (let row = 0; row < totemStage.geometry.rows && !ally; row++) {
    for (let col = 0; col < totemStage.geometry.cols && !ally; col++) {
      if (b.placementError('char_123_fang', row, col) === null) ally = b.deployOperator('char_123_fang', row, col, 'RIGHT');
    }
  }
  assert.ok(ally, 'deployed Fang on t-3');
  const baseAspd = ally.s.aspd, baseDef = ally.s.def;
  const drone = b.spawnEnemy('enemy_1106_byokai_b', { pos: [ally.x, ally.y] });
  assert.equal(drone.counted, false);
  b.kill(drone);
  const buff = ally.findBuff('ab:cheeringDrone');
  assert.equal(buff.timeLeft, 60);
  assert.equal(ally.s.aspd, baseAspd + 100);
  assert.equal(ally.s.def, Math.round(baseDef * 1.5));
  assert.equal(b.killed, 0);
  assert.deepEqual(b.errors, []);
});
