// SPDX-License-Identifier: GPL-3.0-or-later
// Closure's module TAC-X `uniequip_002_closur` stage 3, which 17-14's preset Closure wears
// (shared/arkpedia/predefined-modules.js): its review, its record, and what it does in a battle. 17-14 itself stays
// blocked: its Closure carries her third skill, which is only allowed against enemies without abilities.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import source from '../data/arkpedia-predefined-module-source.json' with { type: 'json' };
import { CLOSURE, CLOSURE_MODULE, closureModuleReviewed, predefinedModuleDefinition } from '../shared/arkpedia/predefined-modules.js';
import { withPredefinedModule } from '../shared/arkpedia/predefined-module-record.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild, recordFor } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
const report = JSON.parse(await readFile(new URL('../data/arkpedia-library-report.json', import.meta.url)));
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const BUILD = { id: CLOSURE, elite: 2, level: 90, potential: 1, trust: 4, skillId: 'skchr_closur_2', skillRank: 10 };
const FANG = 'char_123_fang';

test('Closure\'s module is reviewed; changed numbers, parts and template steps are refused', () => {
  assert.equal(closureModuleReviewed(), true);
  const phase = e => e.modules[CLOSURE_MODULE].battle.phases[2];
  for (const [name, change] of Object.entries({
    'another DEF': e => { phase(e).attributeBlackboard[2].value = 30; }, 'another scale': e => { phase(e).parts[1].addOrOverrideTalentDataBundle.candidates[0].blackboard[0].value = .8; },
    'another floor': e => { phase(e).parts[2].addOrOverrideTalentDataBundle.candidates[0].blackboard[0].value = -7; }, 'another talent': e => { phase(e).parts[2].addOrOverrideTalentDataBundle.candidates[0].talentIndex = 0; },
    'a fourth part': e => { phase(e).parts.push(clone(phase(e).parts[1])); }, 'a damage type filter': e => { e.templates.closur_e_002_tr.eventToActions.ON_TAKE_DAMAGE[1]._filterDamageType = true; },
    'any attacker': e => { e.templates.closur_e_002_tr.eventToActions.ON_TAKE_DAMAGE.shift(); }, 'the Global tables': e => { delete e.modules[CLOSURE_MODULE].tables; },
    'another operator': e => { e.modules[CLOSURE_MODULE].equip.charId = 'char_123_fang'; },
  })) { const e = clone(source); change(e); assert.equal(closureModuleReviewed(e), false, name); }
});

test('only stage 3 on an Elite 2 Closure of level 60 or more is accepted; the record gains HP, ATK, DEF and the second talent\'s numbers', () => {
  const worn = { id: CLOSURE_MODULE, stage: 3 };
  for (const [module, build] of [[{ ...worn, stage: 2 }, BUILD], [worn, { ...BUILD, elite: 1, level: 70 }], [worn, { ...BUILD, level: 59 }], [worn, { ...BUILD, id: FANG }], [{ id: 'uniequip_003_closur', stage: 3 }, BUILD]])
    assert.throws(() => predefinedModuleDefinition(module, build), /Unsupported predefined operator module/);
  const first = predefinedModuleDefinition(worn, BUILD), third = predefinedModuleDefinition(worn, { ...BUILD, potential: 3 });
  assert.deepEqual([first.stats, first.blockedDamageScale, first.talent.index, first.talent.bb, third.talent.bb],
    [{ maxHp: 180, atk: 30, def: 25 }, .85, 1, { cost: -5, atk: .08 }, { cost: -6, atk: .08 }]);
  const bare = recordFor(BUILD, mvp), record = withPredefinedModule(bare, first);
  assert.deepEqual([record.stats.maxHp - bare.stats.maxHp, record.stats.atk - bare.stats.atk, record.stats.def - bare.stats.def], [180, 30, 25]);
  assert.deepEqual([record.talents[1].bb, bare.talents[1].bb, record.talents[0], record.module.blockedDamageScale], [{ cost: -5, atk: .08 }, { cost: -3, atk: .04 }, bare.talents[0], .85]);
  for (const bad of [{ ...first, blockedDamageScale: 0 }, { ...first, blockedDamageScale: 1.2 }, { ...first, burstDamageScale: 1.1 }, { ...first, stats: { ...first.stats, def: -1 } }])
    assert.throws(() => withPredefinedModule(bare, bad), /Invalid predefined operator module/);
});

test('in a battle the worn module lowers the deploy-cost floor to -5, gives Rhodes Island operators ATK +8%, and scales what a reinforcement takes from a unit it blocks', async () => {
  const entry = manifest.stages.find(s => s.id === '0-1'), stage = clone(await loader.load(entry));
  const module = predefinedModuleDefinition({ id: CLOSURE_MODULE, stage: 3 }, BUILD);
  // A ranged tile for her: the level's first high tile an operator can stand on.
  const tiles = [];
  const probe = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [defaultBuild(mvp.operators[FANG])] }, { seed: 1 });
  for (let r = 0; r < probe.grid.rows; r++) for (let c = 0; c < probe.grid.cols; c++) if (probe.grid.inRect(r, c) && probe.grid.canStand(r, c, { ranged: true }) && !probe.grid.isLow(r, c)) tiles.push([r, c]);
  assert.ok(tiles.length, 'a high tile');
  stage.waveProgram = { ...stage.waveProgram, predefined: { squadMode: 'player', entries: [{ key: CLOSURE, kind: 'actor', hidden: false, build: BUILD, row: tiles[0][0], col: tiles[0][1], direction: 'RIGHT', module }] } };
  const make = withModule => {
    const s = clone(stage); if (!withModule) delete s.waveProgram.predefined.entries[0].module;
    const b = new StandardBattle({ ...mvp, stage: s, enemies: { ...mvp.enemies, ...s.enemies } }, { operators: [defaultBuild(mvp.operators[FANG])] }, { seed: 1 });
    b.life = 999; b.step();
    return b;
  };
  const plain = make(false), worn = make(true);
  const closure = b => b.allyUnits.find(u => u.def.charId === CLOSURE);
  assert.ok(closure(plain)?.deployed && closure(worn)?.deployed, 'the preset stands from the start');
  assert.deepEqual([worn.regularDpFloors.get('arkpedia'), plain.regularDpFloors.get('arkpedia'), worn.regularClosurRoster.atk, plain.regularClosurRoster.atk], [-5, -3, .08, .04]);
  assert.deepEqual([closure(worn).s.maxHp - closure(plain).s.maxHp, closure(worn).def.stats.def - closure(plain).def.stats.def], [180, 25]);
  // Her reinforcement: a unit holding her mark. Damage from an enemy it blocks is scaled by 0.85; from any other, not.
  const results = {};
  for (const [name, b] of [['plain', plain], ['worn', worn]]) {
    const point = closure(b).mem.closur.point, row = b.grid.rows, spot = [];
    for (let r = 0; r < row; r++) for (let c = 0; c < b.grid.cols; c++) if (b.grid.inRect(r, c) && b.grid.canStand(r, c) && !b._occ[r * b.grid.cols + c]) spot.push([r, c]);
    const fang = b._deployOperator(FANG, spot[0][0], spot[0][1], 'RIGHT', { fromSkill: true });
    fang.base.maxHp = 1e6; fang.base.def = 0; fang.markDirty(); void fang.s; fang.hp = fang.s.maxHp;
    b.addBuff(fang, { key: point.friendKey, source: closure(b) }); point.recipients.add(fang);
    const blocked = b.spawnEnemy('enemy_1007_slime', { pos: spot[0], countInTotal: false, route: { start: spot[0], steps: [{ t: 'wait', s: 1e9 }] } });
    const other = b.spawnEnemy('enemy_1007_slime', { pos: spot[0], countInTotal: false, route: { start: spot[0], steps: [{ t: 'wait', s: 1e9 }] } });
    blocked.blockedBy = fang; other.blockedBy = null;
    const hp = fang.hp;
    b.dealDamage(blocked, fang, { amount: 1000, type: 'phys' }); const first = hp - fang.hp;
    b.dealDamage(blocked, fang, { amount: 1000, type: 'arts' }); const second = hp - fang.hp - first;
    b.dealDamage(other, fang, { amount: 1000, type: 'phys' }); const third = hp - fang.hp - first - second;
    results[name] = [Math.round(first), Math.round(second / (1 - fang.s.res / 100)) || Math.round(second), Math.round(third)];
  }
  assert.deepEqual(results.plain[0], 1000); assert.deepEqual(results.plain[2], 1000);
  assert.deepEqual([results.worn[0], results.worn[2]], [850, 1000], 'only from the unit it blocks');
  assert.ok(Math.abs(results.worn[1] / results.plain[1] - .85) < .01, 'whatever the damage type');
});

test('17-14 stays blocked for a reason of its own: Closure\'s third skill against enemies with abilities', () => {
  assert.equal(manifest.stages.find(s => s.id === '17-14').availability, 'blocked');
  const reasons = [];
  const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (Array.isArray(o.stages) && o.stages.includes('17-14')) reasons.push(o.reason); Object.values(o).forEach(walk); } };
  walk(report);
  assert.deepEqual(reasons, ["Unsupported predefined operator: Closure's third skill against enemies with abilities"]);
});
