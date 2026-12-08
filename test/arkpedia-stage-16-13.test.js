// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: 16-13, whose placed operator Mantra wears her module (shared/arkpedia/predefined-modules.js, PRI-X
// stage 3, reviewed from the CN tables because Global does not have her yet), and its six-star variant, which adds
// 10,000 max HP to each Heavily Polluted Facility.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import source from '../data/arkpedia-predefined-module-source.json' with { type: 'json' };
import { MANTRA, MANTRA_MODULE, LOGOS_MODULE, mantraModuleReviewed, predefinedModuleDefinition } from '../shared/arkpedia/predefined-modules.js';
import { withPredefinedModule } from '../shared/arkpedia/predefined-module-record.js';
import { compilePredefinedOperators } from '../tools/arkpedia/stage-predefined-operators.mjs';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild, recordFor } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { elementBurst } from '../server/sim/damage.js';
import { compileStageRules } from '../shared/arkpedia/stage-rules.js';
import { loadStageRuleReceipt } from '../tools/arkpedia/stage-rule-storage.mjs';
import { fileURLToPath } from 'node:url';

const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const load = id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry?.availability, 'available', id); return loader.load(entry); };
const clone = v => JSON.parse(JSON.stringify(v));
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-6, `${text ?? ''} ${a} vs ${b}`);
// The stage's preset: Elite 2 level 90, Potential 6, skill 3 at rank 10.
const BUILD = { id: MANTRA, elite: 2, level: 90, potential: 6, trust: 4, skillId: 'skchr_mantra_3', skillRank: 10 };
/** 16-13 with every wave enemy removed as it appears. */
const quiet = async () => {
  const stage = await load('16-13');
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
    { operators: [defaultBuild(mvp.operators.char_123_fang)] }, { seed: 1 });
  b.life = 999; b.autoFinish = false;
  b.on('enemySpawn', ({ enemy }) => { if (!enemy.mem.test) b.after(0, () => enemy.alive && !enemy.mem.test && b._remove(enemy, 'withdraw', null, true)); });
  b.step();
  return b;
};
const dummy = (b, pos) => {
  const e = b.spawnEnemy('enemy_1007_slime', { pos, routeClock: { wave: 0, fragment: 0 } }); e.mem.test = true;
  b.addBuff(e, { key: 'test:hold', persist: true, flags: { noMove: true, disarm: true } });
  Object.assign(e.base, { maxHp: 1e9, def: 0, res: 0 }); e.markDirty(); e.hp = e.s.maxHp;
  return e;
};

test("Mantra's module is reviewed; changed numbers, parts, template steps and another table are refused", () => {
  assert.equal(mantraModuleReviewed(), true);
  assert.deepEqual([source.cnTableSource.commit, source.modules[MANTRA_MODULE].tables, source.modules[LOGOS_MODULE].tables],
    [source.nativeSource.commit, 'cn', undefined]);
  const phase = e => e.modules[MANTRA_MODULE].battle.phases[2];
  const tr = e => e.templates['mantra_e_002[tr]'].eventToActions.ON_OUTPUT_DAMAGE[0];
  const cases = {
    'a stronger trait': e => { phase(e).parts[0].overrideTraitDataBundle.candidates[0].blackboard[0].value = 1.2; },
    'a stronger talent': e => { phase(e).parts[1].addOrOverrideTalentDataBundle.candidates[1].blackboard[0].value = 2; },
    'a likelier kept layer': e => { phase(e).parts[1].addOrOverrideTalentDataBundle.candidates[0].blackboard[1].value = .5; },
    'another talent': e => { phase(e).parts[1].addOrOverrideTalentDataBundle.candidates[0].talentIndex = 1; },
    'a talent prefab': e => { phase(e).parts[1].resKey = 'mantra_equip_1_3_p2'; },
    'more ATK': e => { phase(e).attributeBlackboard[1].value = 100; },
    'a third part': e => { phase(e).parts.push(clone(phase(e).parts[1])); },
    'another owner': e => { e.modules[MANTRA_MODULE].equip.charId = 'char_4133_logos'; },
    'a row from the Global tables': e => { delete e.modules[MANTRA_MODULE].tables; },
    'tables of another commit': e => { e.cnTableSource.commit = 'f'.repeat(40); },
    'one element only': e => { tr(e)._conditionNode._checkRecoveryType = true; },
    'a damage type filter': e => { tr(e)._succeedNodes[0]._filterDamageType = true; },
    'a named scale key': e => { tr(e)._succeedNodes[0]._customKey = 'atk_scale'; },
    'a scale outside a burst': e => { tr(e)._failNodes = clone(tr(e)._succeedNodes); },
    'another event': e => { const a = e.templates['mantra_e_002[tr]'].eventToActions; a.ON_AFTER_OUTPUT_DAMAGE = a.ON_OUTPUT_DAMAGE; },
    'another trait buff': e => { e.prefabs.mantra_equip_1_3_p1.components[0].data._buffs[0].templateKey = 'mantra_t_1'; },
    'a timed trait buff': e => { e.prefabs.mantra_equip_1_3_p1.components[0].data._buffs[0].lifeTimeType = 0; },
    'a talent overwritten by the prefab': e => { e.prefabs.mantra_equip_1_3_p1.components[0].data._overwriteTalentKey = '1'; },
    'a buff on the root': e => { e.prefabs[MANTRA_MODULE].components[0].data._buffs = []; },
  };
  for (const [name, change] of Object.entries(cases)) { const e = clone(source); change(e); assert.equal(mantraModuleReviewed(e), false, name); }
});

test('only stage 3 on an Elite 2 Mantra is accepted; the record gains its attributes, talent numbers and trait', () => {
  const definition = predefinedModuleDefinition({ id: MANTRA_MODULE, stage: 3 }, BUILD);
  assert.deepEqual([definition.stats, definition.talent.bb, definition.burstDamageScale, definition.talent.index],
    [{ maxHp: 145, atk: 87 }, { atk_scale: 1.7, prob: .18 }, 1.1, 0]);
  assert.equal('epDamageRatio' in definition || 'element' in definition, false);
  assert.deepEqual(predefinedModuleDefinition({ id: MANTRA_MODULE, stage: 3 }, { ...BUILD, potential: 4 }).talent.bb, { atk_scale: 1.6, prob: .15 });
  for (const [module, build] of [[{ id: MANTRA_MODULE, stage: 2 }, BUILD], [{ id: MANTRA_MODULE, stage: 1 }, BUILD],
    [{ id: 'uniequip_003_mantra', stage: 3 }, BUILD], [{ id: LOGOS_MODULE, stage: 3 }, BUILD],
    [{ id: MANTRA_MODULE, stage: 3 }, { ...BUILD, elite: 1, level: 80 }], [{ id: MANTRA_MODULE, stage: 3 }, { ...BUILD, level: 59 }],
    [{ id: MANTRA_MODULE, stage: 3 }, { ...BUILD, id: 'char_4133_logos' }], [null, BUILD]])
    assert.throws(() => predefinedModuleDefinition(module, build), /Unsupported predefined operator module/);
  // A player's Mantra has no module.
  const plain = recordFor(BUILD, mvp), worn = withPredefinedModule(plain, definition);
  assert.deepEqual([plain.talents[0].bb, plain.module], [{ atk_scale: 1.45, prob: .13 }, undefined]);
  assert.deepEqual([worn.stats.maxHp - plain.stats.maxHp, worn.stats.atk - plain.stats.atk, worn.talents[0].bb], [145, 87, { atk_scale: 1.7, prob: .18 }]);
  assert.deepEqual(worn.talents[1], plain.talents[1]);
  assert.deepEqual(worn.module, { id: MANTRA_MODULE, stage: 3, name: definition.name, burstDamageScale: 1.1, trait: definition.trait });
  assert.equal(plain.stats.atk, recordFor(BUILD, mvp).stats.atk, 'the input record is not changed');
  for (const bad of [{ ...definition, operator: 'char_4133_logos' }, { ...definition, burstDamageScale: 3 }, { ...definition, burstDamageScale: .9 },
    { ...definition, epDamageRatio: .08, element: 'apoptosis' }, { ...definition, burstDamageScale: undefined },
    { ...definition, stats: { atk: 87 } }, { ...definition, talent: { ...definition.talent, index: 5 } }])
    assert.throws(() => withPredefinedModule(plain, bad), /Invalid predefined operator module/);
});

test('the compiler carries the module on 16-13\'s preset entry and refuses another stage of it', async () => {
  const entries = (await load('16-13')).waveProgram.predefined.entries;
  assert.deepEqual(entries.map(e => [e.key, e.hidden, e.build, e.module]),
    [[MANTRA, true, BUILD, predefinedModuleDefinition({ id: MANTRA_MODULE, stage: 3 }, BUILD)]]);
  const inst = uniEquipIds => ({ predefines: { characterInsts: [{ position: { row: 0, col: 0 }, direction: 'DOWN', hidden: false, alias: null,
    uniEquipIds, masterInfos: null, inst: { characterKey: MANTRA, level: 90, phase: 'PHASE_2', favorPoint: 50, potentialRank: 5 },
    skillIndex: 2, mainSkillLvl: 10, tmplId: null, overrideSkillBlackboard: null, overrideTalents: null }] }, options: { isTrainingLevel: false }, waves: [] });
  const compile = uniEquipIds => compilePredefinedOperators(inst(uniEquipIds), { rows: 2, cols: 2 }, mvp.operators);
  assert.equal(compile([{ key: MANTRA_MODULE, level: 3 }]).entries[0].module.burstDamageScale, 1.1);
  assert.equal(compile(null).entries[0].module, undefined);
  for (const worn of [[{ key: MANTRA_MODULE, level: 2 }], [{ key: 'uniequip_003_mantra', level: 3 }], [{ key: LOGOS_MODULE, level: 3 }]])
    assert.throws(() => compile(worn), /Unsupported predefined operator override: char_4204_mantra/);
});

test('16-13: Mantra arrives by wave action wearing the module; a palsy trigger deals ATK x1.7 Elemental damage', async () => {
  const b = await quiet(), bench = () => b.bench[MANTRA]?.unit;
  assert.ok(!bench()?.deployed, 'not on the field at the start');
  assert.ok(until(b, () => !!bench()?.deployed, 90), 'she is switched on');
  // 15 s into the second fragment.
  assert.ok(b.time > 15 && b.time < 60, `at ${b.time}`);
  assert.equal(b.stageMainline16.polluted(7, 6), true, 'inside the pollution');
  const u = bench(), plain = recordFor(BUILD, mvp);
  assert.deepEqual([u.s.maxHp, u.base.atk, u.tileR, u.tileC], [plain.stats.maxHp + 145, plain.stats.atk + 87, 7, 5]);
  assert.deepEqual([u.def.talents[0].bb, u.def.raw.module.burstDamageScale], [{ atk_scale: 1.7, prob: .18 }, 1.1]);
  u.profile.noAttack = true;
  // Out of her reach, so only the talent hits it.
  const e = dummy(b, [1, 15]), hits = [];
  b.on('damaged', ({ source, target, amount, type, dmg }) => { if (source === u && target === e) hits.push({ type, amount, tags: dmg?.tags ?? [] }); });
  b.emit('palsyTriggered', { unit: e, source: null });
  assert.equal(hits.length, 1);
  assert.ok(hits[0].type === 'elemental' && hits[0].tags.includes('mantra:t1'));
  near(hits[0].amount, u.s.atk * 1.7, 'talent');
});

test('16-13: every damage Mantra outputs to an enemy in an element burst is x1.1, of any element; injury and the burst itself are not', async () => {
  const b = await quiet();
  assert.ok(until(b, () => !!b.bench[MANTRA]?.unit?.deployed, 90));
  const u = b.bench[MANTRA].unit; u.profile.noAttack = true;
  const e = dummy(b, [1, 15]), hits = [];
  b.on('damaged', ({ source, target, amount, type, dmg }) => { if (target === e) hits.push({ own: source === u, type, amount, sourceless: !!dmg?.sourceless }); });
  const deal = (type, extra = {}) => { hits.length = 0; b.dealDamage(u, e, { amount: 1000, type, ...extra }); return hits.find(h => h.type === type)?.amount; };
  const before = { arts: deal('arts'), phys: deal('phys'), true: deal('true'), elemental: deal('elemental', { element: 'neural' }) };
  assert.deepEqual(before, { arts: 1000, phys: 1000, true: 1000, elemental: 1000 });
  // A burn burst (not her own element): its own hit has no source and is not scaled.
  hits.length = 0;
  elementBurst(b, u, e, 'burn');
  assert.ok(e.findBuff('burnBurst') && e.s.flags.burstLock);
  const own = hits.filter(h => h.sourceless);
  assert.ok(own.length >= 1 && own.every(h => h.type === 'elemental'));
  const fresh = b.spawnEnemy('enemy_1007_slime', { pos: [1, 14], routeClock: { wave: 0, fragment: 0 } }); fresh.mem.test = true;
  Object.assign(fresh.base, { maxHp: 1e9, def: 0, res: 0 }); fresh.markDirty(); fresh.hp = fresh.s.maxHp;
  let other = 0; const off = b.on('damaged', ({ target, amount, dmg }) => { if (target === fresh && dmg?.sourceless) other = amount; });
  elementBurst(b, null, fresh, 'burn'); b.off(off);
  near(own[0].amount, other, 'the burst hit is the same with or without her');
  for (const [type, extra] of [['phys', {}], ['true', {}], ['elemental', { element: 'neural' }]]) near(deal(type, extra), 1100, type);
  // Arts: the burn burst also lowers RES, which is 0 here already.
  near(deal('arts'), 1100, 'arts');
  // Element injury is not damage.
  const gauge = () => e.elem?.neural ?? 0;
  assert.equal(deal('element', { element: 'neural' }), undefined);
  // Another operator's damage is not scaled.
  hits.length = 0; b.dealDamage(null, e, { amount: 1000, type: 'true' });
  near(hits[0].amount, 1000, 'no source'); void gauge;
  // After the burst it is plain again.
  b.removeBuff(e, 'burnBurst');
  assert.equal(!!e.s.flags.burstLock, false);
  near(deal('true'), 1000, 'after the burst');
});

test('a player\'s Mantra has no module trait', async () => {
  const stage = await load('16-3');
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [BUILD] }, { seed: 1 });
  b.life = 999; b.autoFinish = false; b.step();
  const tile = b.grid.tiles.findIndex(t => t?.key === 'tile_wall' || t?.buildable === 'RANGED' || t?.highground);
  assert.ok(tile >= 0);
  const u = b._deployOperator(MANTRA, Math.floor(tile / 21), tile % 21, 'RIGHT', { fromSkill: true });
  assert.equal(u.def.raw.module, undefined);
  assert.deepEqual(u.def.talents[0].bb, { atk_scale: 1.45, prob: .13 });
  const e = dummy(b, [0, 0]); let amount = 0;
  b.on('damaged', ({ source, target, amount: a }) => { if (source === u && target === e) amount = a; });
  b.addBuff(e, { key: 'test:burst', flags: { burstLock: true } });
  b.dealDamage(u, e, { amount: 1000, type: 'true' });
  near(amount, 1000);
});

test('headless 16-13 and its six-star variant run past her arrival to the end', async () => {
  for (const [id, life] of [['16-13', 3], ['16-13_six_star', 1]]) {
    const stage = await load(id);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
      { operators: [defaultBuild(mvp.operators.char_123_fang)] }, { seed: 3 });
    assert.equal(b.life, life, id);
    b.life = 999;
    let seen = false;
    while (!b.finished && b.time < 900) { b.step(); seen ||= !!b.bench[MANTRA]?.unit?.deployed; }
    assert.deepEqual([seen, b.finished, (b.errors ?? []).length], [true, true, 0], `${id} at ${b.time}`);
  }
});

test('six-star 16-13 adds 10,000 max HP to each Heavily Polluted Facility; no other additive rule is let through', async () => {
  const facilities = async id => {
    const stage = await load(id);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
      { operators: [defaultBuild(mvp.operators.char_123_fang)] }, { seed: 1 });
    b.life = 999; b.autoFinish = false;
    until(b, () => b.stageMainline16.facilities.length === 10, 5); b.step();
    return { hp: [...new Set(b.stageMainline16.facilities.map(f => f.unit.s.maxHp))], count: b.stageMainline16.facilities.length, life: stage.life ?? b.maxLife, b };
  };
  const normal = await facilities('16-13'), six = await facilities('16-13_six_star');
  // Two more facilities belong to a hidden group that no rule of either variant enables.
  assert.deepEqual([normal.hp, normal.count], [[30000], 10]);
  assert.deepEqual([six.hp, six.count], [[40000], 10]);
  assert.ok(six.b.stageMainline16.facilities.every(f => f.unit.hp === 40000));
  // Mantra is the same in both.
  assert.ok(until(six.b, () => !!six.b.bench[MANTRA]?.unit?.deployed, 90));
  assert.equal(six.b.bench[MANTRA].unit.def.raw.module.burstDamageScale, 1.1);
  const { receipt } = await loadStageRuleReceipt(fileURLToPath(new URL('..', import.meta.url)), '16-13_six_star');
  const source = { id: receipt.stageId, variant: { kind: 'six_star', of_stage_id: receipt.parentStageId, shares_parent_level_file: true } };
  const added = compileStageRules(source, receipt).characterAttributes.filter(r => r.additions);
  assert.deepEqual(added.map(r => [r.ids, r.additions]), [[['trap_271_fowstn'], { maxHp: 10000 }]]);
  const entry = (r, key) => r.blackboard.find(x => x.key === key);
  for (const [name, change] of Object.entries({
    'another device': r => { entry(r, 'char').valueStr = 'trap_272_nomstn'; },
    'two devices': r => { entry(r, 'char').valueStr = 'trap_271_fowstn|trap_272_nomstn'; },
    'an operator': r => { entry(r, 'char').valueStr = 'char_4204_mantra'; },
    'ATK': r => { entry(r, 'max_hp').key = 'atk'; },
    'less HP': r => { entry(r, 'max_hp').value = -10000; },
    'a part of a point': r => { entry(r, 'max_hp').value = .5; },
    'every difficulty': r => { r.difficultyMask = 'ALL'; },
    'ranged tiles only': r => { r.buildableMask = 'RANGED'; },
  })) {
    const bad = structuredClone(receipt); change(bad.runes.find(r => r.key === 'char_attribute_add'));
    assert.throws(() => compileStageRules(source, bad), /Unsupported additive|Unsupported character attribute/, name);
  }
});
