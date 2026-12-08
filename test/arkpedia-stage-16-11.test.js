// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: the Abnormal Originium Slug and the Abnormal Manglerbeast (16-8; 16-10, 16-11, 16-14 and 16-15 with their
// six-star variants).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { MINER_GUERRILLA } from '../shared/arkpedia/enemy-miner-guerrilla-features.js';
import { engageNative, minerEngageParams } from '../shared/arkpedia/enemy-army-features.js';
import { ABNORMAL_SLUGS, ABNORMAL_MANGLERBEASTS, BARRIER_SIZE, abnormalNative, minerBarrierParams } from '../shared/arkpedia/enemy-abnormal-features.js';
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
const open = async id => {
  const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id);
  const stage = await loader.load(entry);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
    { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  const life = b.life; b.life = 999;
  return { b, stage, life, m: b.stageMainline16 };
};
/** 16-10 (it has both creatures) with its facility gone and every unit the stage itself sends removed as it appears. */
let placing = false;
const bare = async () => {
  const o = await open('16-10');
  for (const d of o.m.facilities) o.b.kill(d.unit, null);
  o.b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; o.b.kill(enemy, null); } });
  o.b.step(); assert.equal(o.m.pollutedTiles().length, 0);
  return o;
};
const [SLUG] = ABNORMAL_SLUGS, [BEAST] = ABNORMAL_MANGLERBEASTS;
const record = key => records[key].levels[0], nat = key => nativeComponents(evidence, key);
/** A standing unit that neither attacks nor moves, so that every hit in a test is the test's own. */
const place = (b, key, row, col) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [Math.round(row), Math.round(col)], steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false;
  e.profile.holdsBattle = false; b.addBuff(e, { key: 'test:still', persist: true, flags: { disarm: true } });
  return e;
};
const barrier = e => e.mem.ab.list.find(a => 'pool' in a);
/** More HP for a long test, after the barrier has taken its size from the real max HP. */
const sturdy = u => { u.base.maxHp = 1e6; u.markDirty(); u.hp = u.s.maxHp; return u; };
const hit = (b, source, target, amount, type = 'phys') => { const before = target.hp; b.dealDamage(source, target, { amount, type, isAttack: !!source, applyWay: source ? 'melee' : 'none', tags: ['test'] }); return Math.round(before - target.hp); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const road = async () => { const { b, stage } = await bare(); const g = b.grid; for (let r = 0; r < g.rows; r++) for (let c = 1; c + 3 < g.cols; c++) if ([0, 1, 2, 3].every(i => g.blockable(r, c + i))) return { b, row: r, col: c }; throw Error('no road'); };

test('both Abnormal creatures and their α forms are reviewed; other numbers are refused', () => {
  for (const key of [...ABNORMAL_SLUGS, ...ABNORMAL_MANGLERBEASTS]) {
    assert.equal(abnormalNative(record(key), nat(key), engageNative), true, key);
    assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
  }
  const edit = (key, fn) => { const r = clone(record(key)); fn(r); return r; };
  assert.equal(abnormalNative(edit(SLUG, r => { r.talents.bb['Shield.init_shield_hp_ratio'] = 1; }), nat(SLUG), engageNative), false);
  assert.equal(abnormalNative(edit(SLUG, r => { r.talents.bb['Shield.value'] = 0; }), nat(SLUG), engageNative), false);
  assert.equal(abnormalNative(edit(BEAST, r => { r.talents.bb['M0Shield.attack_speed'] = 0; }), nat(BEAST), engageNative), false);
  assert.equal(abnormalNative(edit(BEAST, r => { r.skills[0].cooldown = 5; }), nat(BEAST), engageNative), false);
  assert.equal(abnormalNative(record(SLUG), nat(BEAST), engageNative), false);
  assert.deepEqual(minerBarrierParams(record(SLUG)), { ratio: .1, reduction: .5, taunt: 1, answer: 200 });
  assert.deepEqual(minerBarrierParams(record(BEAST)), { ratio: .05, reduction: .5, taunt: 1, aspd: 100, immune: ['fear', 'sleep'] });
  assert.deepEqual(minerEngageParams(record(SLUG)), { mark: 'mark_neutral[effect]', neutralOnly: false, reach: 1, soldier: false, engage: { interval: .3, radius: .9, add: .1, count: 1 } });
  assert.equal(minerEngageParams(record(BEAST)).engage.count, 3);
});

test("an Abnormal Originium Slug's barrier halves damage, answers its attacker with 200 Arts, and is broken only by Miner Guerrillas", async () => {
  const { b, row, col } = await road();
  const slug = place(b, SLUG, row, col + 1), a = barrier(slug);
  assert.equal(a.pool, 450); sturdy(slug);
  const miner = sturdy(place(b, MINER_GUERRILLA, row, col + 3)), op = b._deployOperator(FANG, row, col, 'RIGHT', { fromSkill: true }); op.profile.noAttack = true;
  wait(b, .1);
  // 4,500 HP gave a barrier of 450. Taunt +1.
  assert.deepEqual([a.pool, slug.s.taunt, slug.s.def, slug.s.res], [450, 1, 100, 20]);
  // Damage with no source: Physical and Arts halved after DEF and RES, true damage whole.
  assert.deepEqual([hit(b, null, slug, 1000), hit(b, null, slug, 1000, 'arts'), hit(b, null, slug, 1000, 'true')], [450, 400, 1000]);
  // An operator's hit is halved too, and answered.
  const before = op.hp;
  assert.equal(hit(b, op, slug, 1000), 450);
  assert.ok(Math.abs(before - op.hp - Math.max(200 * (1 - op.s.res / 100), 10)) < 1e-6, String(before - op.hp));
  assert.equal(a.pool, 450);
  // A Miner Guerrilla's 500 against 100 DEF: 400 into the barrier, nothing through, and it is answered as well.
  const hp = miner.hp;
  assert.deepEqual([hit(b, miner, slug, 500), a.pool, Math.round(hp - miner.hp)], [0, 50, 200]);
  // The second breaks it: 50 absorbed, 350 through.
  assert.deepEqual([hit(b, miner, slug, 500), a.pool, a.broken], [350, 0, true]);
  wait(b, .1);
  // Without it: no taunt, full damage, no answer.
  const opHp = op.hp;
  assert.deepEqual([slug.s.taunt, hit(b, null, slug, 1000), hit(b, op, slug, 1000), op.hp === opHp, hit(b, miner, slug, 500)], [0, 900, 900, true, 400]);
});

test("an untargetable attacker is not answered, and its hit is then not reduced", async () => {
  const { b, row, col } = await road();
  const slug = place(b, SLUG, row, col + 1), a = barrier(slug);
  const op = b._deployOperator(FANG, row, col, 'RIGHT', { fromSkill: true }); op.profile.noAttack = true;
  b.addBuff(op, { key: 'test:away', persist: true, flags: { untargetable: true } }); wait(b, .1);
  const before = op.hp;
  assert.deepEqual([hit(b, op, slug, 1000), op.hp === before, a.answers], [900, true, 0]);
});

test("an Abnormal Manglerbeast's barrier gives it double attack speed and immunity to Fear; three Miner Guerrilla hits break it", async () => {
  const { b, row, col } = await road();
  const beast = place(b, BEAST, row, col + 1), a = barrier(beast);
  assert.equal(a.pool, 1000); sturdy(beast);
  const miners = [.2, 1.8, 1.9, 2.1].map(c => place(b, MINER_GUERRILLA, row, col + c));
  wait(b, 1.5);
  // 20,000 HP: a barrier of 1,000. It holds three of the four Miner Guerrillas beside it.
  assert.deepEqual([a.pool, beast.s.taunt, beast.s.aspd, miners.filter(u => u.findBuff('ab:minerEngaged')).length], [1000, 1, 200, 3]);
  b.applyStatus(beast, 'fear', { duration: 5, source: null });
  assert.equal(!!beast.s.flags.fear, false);
  assert.equal(hit(b, null, beast, 1100), 500);
  // 400 a hit: two are absorbed whole, the third leaves 200 and breaks it. No answer: the Miner Guerrilla is unhurt.
  const hp = miners[0].hp;
  assert.deepEqual([hit(b, miners[0], beast, 500), hit(b, miners[0], beast, 500), hit(b, miners[0], beast, 500), a.broken, miners[0].hp === hp], [0, 0, 200, true, true]);
  wait(b, .1);
  assert.deepEqual([beast.s.taunt, beast.s.aspd, hit(b, null, beast, 1100)], [0, 100, 1000]);
  b.applyStatus(beast, 'fear', { duration: 5, source: null }); wait(b, .1);
  assert.equal(!!beast.s.flags.fear, true);
});

test('unblocked, an Abnormal Originium Slug strikes the Miner Guerrilla it holds, and that Miner Guerrilla breaks its barrier', async () => {
  const { b, row, col } = await road();
  placing = true;
  const slug = b.spawnEnemy(SLUG, { pos: [row, col + 1], countInTotal: false, route: { start: [row, col + 1], steps: [{ t: 'wait', s: 1e9 }] } });
  const miner = b.spawnEnemy(MINER_GUERRILLA, { pos: [row, col + 1.8], countInTotal: false, route: { start: [row, col + 2], steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false;
  for (const u of [slug, miner]) { u.profile.holdsBattle = false; u.base.maxHp = 1e5; u.markDirty(); u.hp = u.s.maxHp; }
  const a = barrier(slug), taken = [];
  b.on('damaged', x => { if (x.source === slug) taken.push([x.target, x.type, x.amount]); });
  until(b, () => a.broken && taken.length >= 2, 20);
  // 300 ATK against the Miner Guerrilla's 150 DEF.
  assert.ok(taken.length >= 2 && taken.every(h => h[0] === miner && h[1] === 'phys' && h[2] === 150), JSON.stringify(taken.map(h => h.slice(1))));
  assert.deepEqual([a.broken, !!miner.findBuff('ab:minerEngaged'), a.answers >= 2], [true, true, true]);
});

test("six-star 16-8 doubles the Slug's barrier: a fifth of its raised max HP, where the stage itself gives a tenth", async () => {
  const pool = async id => {
    const { b } = await open(id); let slug = null;
    b.on('enemySpawn', ({ enemy }) => { if (enemy.def?.key === SLUG) slug ??= enemy; });
    until(b, () => slug, 400);
    return [slug.maxHp, barrier(slug).pool];
  };
  assert.deepEqual(await pool('16-8'), [4500, 450]);
  assert.deepEqual(await pool('16-8_six_star'), [5400, 1080]);
  // Only a size that stays a part of max HP is accepted.
  assert.deepEqual(Object.keys(BARRIER_SIZE), ['Shield.init_shield_hp_ratio', 'M0Shield.init_shield_hp_ratio']);
  for (const [value, ok] of [[.2, true], [.999, true], [1, false], [0, false], [-1, false], [2, false]]) assert.equal(BARRIER_SIZE['Shield.init_shield_hp_ratio'](value), ok, String(value));
});

test('16-8, 16-10, 16-11, 16-14 and 16-15 and their six-star variants run to the end; in 16-11 the stage\'s own Miner Guerrillas break barriers', async () => {
  const send = ({ m }) => { for (const t of m.tunnels) if (t.state === 'standby' && !m.error(t.id) && m.waiting(t).length >= 3) m.activate(t.id); };
  const run = async (id, drive) => {
    const o = await open(id), seen = new Set();
    o.b.on('enemySpawn', ({ enemy }) => seen.add(enemy.def?.key));
    until(o.b, () => { send(o); drive?.(o); return o.b.finished; }, 1200);
    assert.deepEqual([(o.b.errors ?? []).length, o.b.finished], [0, true], id);
    return { ...o, seen };
  };
  const totals = { '16-8': 35, '16-8_six_star': 35, '16-10': 27, '16-10_six_star': 27, '16-11_six_star': 32, '16-14': 28, '16-14_six_star': 31, '16-15': 27, '16-15_six_star': 28 };
  for (const [id, total] of Object.entries(totals)) {
    const o = await run(id);
    assert.deepEqual([o.b.total, o.life], [total, id.endsWith('six_star') ? 1 : 3], id);
  }
  let broken = 0;
  const eleven = await run('16-11', o => { broken = Math.max(broken, o.b.enemies.filter(e => e.mem.ab?.list.some(a => a.broken === true)).length); });
  assert.deepEqual([eleven.b.total, eleven.seen.has(SLUG), eleven.seen.has(BEAST), broken > 0], [28, true, true, true]);
});
