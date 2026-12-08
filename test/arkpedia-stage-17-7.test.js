// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, fifth piece: the Three-Lives Flower, which strikes back at whoever hurts it, and in an area for a while
// after a Leak Source affects it (shared/arkpedia/enemy-leak-features.js); 17-7 and its six-star variant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { THORNS, thornNative, thornParams, LEAK_HEALERS, leakHealerNative } from '../shared/arkpedia/enemy-leak-features.js';
import { affectedByLeakSource } from '../server/sim/content/arkpedia-enemy-leak.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const OPS = ['char_123_fang', 'char_208_melan', 'char_122_beagle', 'char_124_kroos', 'char_120_hibisc', 'char_210_stward', 'char_240_wyvern'];
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = e => e.mem.ab.list.find(a => 'returns' in a);
let placing = false;
/** 17-7 with everything its waves send removed as it appears and its Leak Marker stopped. */
const field = async () => {
  const stage = await load('17-7');
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return b;
};
const flower = (b, row, col, key = THORNS[0], steps = [{ t: 'wait', s: 1e9 }]) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [row, col], end: [3, 8], steps } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
/** An operator that does not attack, with no DEF, so a Physical hit shows its full amount. */
const deploy = (b, key, row, col) => {
  const u = b._deployOperator(key, row, col, 'LEFT', { fromSkill: true });
  u.base.maxHp = 1e6; u.base.def = 0; u.markDirty(); void u.s; u.hp = u.s.maxHp; u.profile.noAttack = true;
  return u;
};
const hitsOn = (b, unit) => { const hits = []; b.on('damaged', c => { if (c.target === unit) hits.push({ time: b.time, amount: c.amount, type: c.type, source: c.source ?? null }); }); return hits; };
const hurt = (b, by, e, amount = 100) => b.dealDamage(by, e, { amount, type: 'true', isAttack: true, applyWay: 'melee' });

test('the Three-Lives Flower and its stronger form are reviewed; the shared talent name still reviews F-009', () => {
  for (const key of THORNS) {
    assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
    assert.equal(thornNative(record(key), nat(key)), true, key);
  }
  assert.deepEqual([thornParams(record(THORNS[0])), thornParams(record(THORNS[1]))],
    [{ delay: .7, duration: 5, value: 350, high: 550, max: 5, radius: 1 }, { delay: .7, duration: 5, value: 450, high: 650, max: 5, radius: 1 }]);
  const key = THORNS[0], edit = fn => { const r = clone(record(key)); fn(r); return r; };
  for (const [name, fn] of Object.entries({ 'no stronger answer': r => { r.talents.bb['ReverseDamage.high_atk_value'] = 300; }, 'another radius': r => { r.talents.bb['ReverseDamage.range_radius'] = 2; },
    'half a target': r => { r.talents.bb['ReverseDamage.max_target'] = 2.5; }, 'no time': r => { r.talents.bb['MuradPollut.duration'] = 0; }, 'a skill': r => { r.skills.push({ prefabKey: 'X', bb: {} }); },
    'a heal ratio too': r => { r.talents.bb['MuradPollut.hp_ratio'] = .2; }, 'ranged': r => { r.applyWay = 'RANGED'; }, 'another line': r => { r.abilities[0].text = 'another'; } }))
    assert.equal(thornNative(edit(fn), nat(key)), false, name);
  assert.equal(thornNative(record(key), nat(LEAK_HEALERS[0])), false);
  for (const healer of LEAK_HEALERS) {
    assert.equal(leakHealerNative(record(healer), nat(healer)), true, healer);
    assert.deepEqual([support.enemies[healer].policy, support.enemies[healer].features.includes('talent:MuradPollut')], ['stats-attacks-and-features', true], healer);
  }
});

test('its attack lands 0.7 s late: nothing at the blow, then its ATK as Physical damage; not on one who has left', async () => {
  const b = await field();
  const fang = deploy(b, OPS[0], 2, 5), hits = hitsOn(b, fang);
  // Its only way down runs through the operator's tile, who blocks it.
  const e = flower(b, 3, 4, THORNS[0], [{ t: 'move', p: [3, 8] }]), a = state(e);
  let struck = null; b.on('attack', c => { if (c.attacker === e && struck == null) struck = b.time; });
  assert.ok(until(b, () => struck != null, 10), 'it attacks the one blocking it');
  assert.equal(hits.length, 0, 'the blow itself deals nothing');
  assert.ok(until(b, () => hits.length === 1, struck + 1));
  assert.ok(Math.abs(hits[0].time - struck - .7) < .05, `0.7 s later: ${hits[0].time - struck}`);
  assert.deepEqual([hits[0].type, hits[0].amount, a.late], ['phys', 500, 1]);
  // The next blow's hit is lost when its target is gone before it lands.
  const before = a.late; let next = null; b.on('attack', c => { if (c.attacker === e && b.time > struck + .1 && next == null) next = b.time; });
  assert.ok(until(b, () => next != null, b.time + 10));
  b._remove(fang, 'withdraw', null, true);
  wait(b, 1);
  assert.equal(a.late, before);
  assert.deepEqual(b.errors ?? [], []);
});

test('hurt, it answers the one that hurt it with 350 Physical damage that has no source; damage without a source gets no answer', async () => {
  const b = await field();
  const e = flower(b, 5, 2), a = state(e); e.profile.noAttack = true;
  const fang = deploy(b, OPS[0], 3, 2), beside = deploy(b, OPS[1], 3, 4), hits = hitsOn(b, fang), others = hitsOn(b, beside);
  hurt(b, fang, e); hurt(b, fang, e);
  assert.deepEqual(hits.map(h => [h.type, h.amount, h.source]), [['phys', 350, null], ['phys', 350, null]]);
  assert.deepEqual([others.length, a.returns, a.areas], [0, 2, 0]);
  b.dealDamage(null, e, { amount: 100, type: 'true', sourceless: true });
  const twin = flower(b, 5, 4); twin.profile.noAttack = true;
  b.dealDamage(twin, e, { amount: 100, type: 'true' });
  assert.deepEqual([hits.length, a.returns, state(twin).returns], [2, 2, 0]);
});

test('for 5 s after a Leak Source affects it, it answers with 550 to up to five units within 1.0 of the one that hurt it', async () => {
  const b = await field();
  const e = flower(b, 5, 2), a = state(e); e.profile.noAttack = true;
  // A cross on 17-7: a ranged operator on the high tile (2,6), three on the ground around it, one more on the high
  // tile beside it; and one far away.
  const cross = [[OPS[3], 2, 6], [OPS[0], 1, 6], [OPS[1], 3, 6], [OPS[2], 2, 5], [OPS[4], 2, 7]];
  const units = cross.map(([key, r, c]) => deploy(b, key, r, c)), far = deploy(b, OPS[6], 5, 8);
  const hits = units.map(u => hitsOn(b, u)), farHits = hitsOn(b, far);
  assert.equal(affectedByLeakSource(b, e), 1);
  hurt(b, units[0], e);
  assert.deepEqual(hits.map(h => h.map(x => x.amount)), [[550], [550], [550], [550], [550]], 'the one that hurt it and the four beside it');
  assert.deepEqual([farHits.length, a.areas, a.returns], [0, 1, 0]);
  // Hurt by one at the end of an arm: only it and the centre are within 1.0 of it.
  hurt(b, units[1], e);
  assert.deepEqual(hits.map(h => h.length), [2, 2, 1, 1, 1]);
  wait(b, 4.5);
  affectedByLeakSource(b, e);
  wait(b, 4.5);
  hurt(b, far, e);
  assert.equal(farHits.at(-1).amount, 550, 'affected again, the 5 s start over');
  wait(b, .7);
  hurt(b, far, e);
  assert.deepEqual([farHits.map(h => h.amount), a.leaks], [[550, 350], 2], 'then it is itself again');
  assert.deepEqual(b.errors ?? [], []);
});

test('17-7 and its six-star variant run to the end with PRTS\'s 28 enemies', async () => {
  for (const [id, life] of [['17-7', 3], ['17-7_six_star', 1]]) {
    const stage = await load(id);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [OPS[0]].map(k => defaultBuild(mvp.operators[k])) }, { seed: 2 });
    assert.deepEqual([b.life, b.total], [life, 28], id);
    b.life = 999;
    const seen = {}; let splits = 0;
    b.on('enemySpawn', ({ enemy }) => { seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
    while (!b.finished && b.time < 900) b.step();
    assert.deepEqual([b.finished, (b.errors ?? []).length, b.result().perPlayer.arkpedia.killed], [true, 0, 0], id);
    // PRTS: 13 of F-009, 3 of R-044, 6 Stonebreaker Grass (and their copies), 6 Three-Lives Flowers.
    splits = seen.enemy_10204_mudia - 6;
    assert.deepEqual([seen.enemy_10201_muinf, seen.enemy_10202_mubow, seen[THORNS[0]], b.total], [13, 3, 6, 28 + splits], id);
    assert.ok(splits >= 0 && splits <= 6, id);
  }
});
