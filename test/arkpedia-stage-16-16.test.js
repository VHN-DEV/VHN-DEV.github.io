// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16's last boss, Yurodstvo (shared/arkpedia/enemy-folchr-features.js, kind yurodstvo), and its stages 16-16,
// six-star 16-16 and H16-4: two arenas on one board (stage-relocation.js), the second above the first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { MINER_GUERRILLA } from '../shared/arkpedia/enemy-miner-guerrilla-features.js';
import { STUPOR_CORE } from '../shared/arkpedia/enemy-stupor-features.js';
import { YURODSTVO, YURODSTVO_AREA, yurodstvoChecks, yurodstvoNative, yurodstvoParams, yurodstvoBranchBindings } from '../shared/arkpedia/enemy-folchr-features.js';
import { yurodstvoDomains } from '../server/sim/content/arkpedia-enemy-folchr.js';
import { stuporHeld } from '../server/sim/content/arkpedia-enemy-stupor.js';
import { levelRelocation, inSecondArena } from '../shared/arkpedia/stage-relocation.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang', MELANTHA = 'char_208_melan';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-6, `${text ?? ''} ${a} vs ${b}`);
const about = (a, b, text) => assert.ok(Math.abs(a - b) < .05, `${text ?? ''} ${a} vs ${b}`);
const record = (level = 0) => records[YURODSTVO].levels[level], nat = () => nativeComponents(evidence, YURODSTVO);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = e => e.mem.ab.list.find(a => 'weights' in a);
const sturdy = u => { u.base.maxHp = 1e9; u.markDirty(); void u.s; u.hp = u.s.maxHp; return u; };
const put = (b, id, row, col) => sturdy(b._deployOperator(id, row, col, 'LEFT', { fromSkill: true, predefined: true }));
let placing = false;
/** 16-16 with every unit the stage sends removed as it appears; `keep` lets the stage's own boss through. */
const field = async ({ keep = false, id = '16-16' } = {}) => {
  const stage = await load(id);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
    { operators: [FANG, MELANTHA].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999;
  let boss = null;
  b.on('enemySpawn', ({ enemy }) => {
    if (placing) return;
    if (keep && enemy.defId === YURODSTVO) { boss = enemy; return; }
    if (!keep || !boss || state(boss).form === 1) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); }
  });
  b.step();
  return { b, m: b.stageMainline16, boss: () => boss };
};
const spawn = (b, key, row, col) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [Math.round(row), Math.round(col)], steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
const hits = (b, e) => { const out = []; b.on('damaged', ({ source, target, type, dmg }) => { if (source === e) out.push({ target, type, raw: dmg?.amount, tag: (dmg?.tags ?? []).find(t => t.startsWith('yurodstvo:')), time: b.time }); }); return out; };

test('Yurodstvo is reviewed at both levels; a changed number, skill list or text, and another prefab, are refused', () => {
  for (const level of [0, 1]) {
    assert.deepEqual(Object.entries(yurodstvoChecks(record(level), nat())).filter(([, ok]) => ok !== true), [], `level ${level}`);
    assert.equal(yurodstvoNative(record(level), nat()), true);
  }
  assert.deepEqual([support.enemies[YURODSTVO].policy, support.enemies[YURODSTVO].reasons], ['stats-attacks-and-features', []]);
  const edit = fn => { const r = clone(record()); fn(r); return yurodstvoNative(r, nat()); };
  assert.equal(edit(r => { r.talents.bb['GuoDu.attack_speed'] = 70; }), false);
  assert.equal(edit(r => { r.talents.bb['M0Reborn.hp_ratio'] = 0; }), false);
  assert.equal(edit(r => { r.talents.bb['M1Passive.interval'] = 2; }), false);
  assert.equal(edit(r => { r.talents.bb['HpRatioTriggerS2.hp_ratio'] = 1; }), false);
  assert.equal(edit(r => { r.talents.bbStr['MovedShadowTile.range_id'] = 'x-1'; }), false);
  assert.equal(edit(r => { r.talents.bb['Another.key'] = 1; }), false);
  assert.equal(edit(r => { r.skills.reverse(); }), false);
  assert.equal(edit(r => { r.skills[1].spCost = 0; }), false);
  assert.equal(edit(r => { r.skills[0].bb.range = 3; }), false);
  assert.equal(edit(r => { r.abilities[1].text = 'another'; }), false);
  assert.equal(edit(r => { r.applyWay = 'MELEE'; }), false);
  assert.equal(yurodstvoNative(record(), nativeComponents(evidence, STUPOR_CORE)), false);
  const p = yurodstvoParams(record(1));
  assert.deepEqual([p.pollution.length, p.domain, p.cocoon, p.weight, p.reborn, p.move.duration, p.move.at, p.move.branchId, p.second, p.summon, p.chaos],
    [21, { aspd: -70, hold: .31, tiles: [[1, 0], [0, -1], [0, 0], [0, 1], [-1, 0]] }, { cooldown: 20, init: 10, scale: .5, radius: 1.7 }, { sp: 3, scale: 2 },
      { duration: .766, hpRatio: 1 }, 1, .99, 'folchr_m2_route', { bat: 4, scale: .7, hits: 5, gap: .25, reach: 3 },
      { cooldown: 30, init: 15, branchId: 'folchr_fearpj_route' }, { step: .2, scale: 1.5, radius: 1.7 }]);
  assert.deepEqual(yurodstvoBranchBindings({ enemyDbRefs: [{ id: YURODSTVO }] }), { route: ['folchr_m2_route'], sequence: ['folchr_fearpj_route'] });
  assert.deepEqual(yurodstvoBranchBindings({ enemyDbRefs: [{ id: STUPOR_CORE }] }), { route: [], sequence: [] });
});

test('form 1: three shots, then Weight of the Spirit makes a Domain; a target already in a Domain is knocked out', async () => {
  const { b, m } = await field();
  const e = spawn(b, YURODSTVO, 3, 5), a = state(e), log = hits(b, e);
  const fang = put(b, FANG, 3, 8);
  // It cannot be blocked, and it pollutes the 21 tiles around it.
  wait(b, .2);
  assert.deepEqual([e.blockedBy ?? null, m.sources.get(`yurodstvo:${e.id}`).length, m.polluted(3, 7), m.polluted(3, 8)], [null, 21, true, false]);
  const speed = fang.s.aspd;
  assert.ok(until(b, () => a.weights === 1, 40));
  assert.deepEqual(log.map(h => h.tag), ['yurodstvo:attack', 'yurodstvo:attack', 'yurodstvo:attack', 'yurodstvo:weight']);
  assert.ok(log.every(h => h.target === fang && h.type === 'arts'));
  near(log[0].raw, e.s.atk); near(log[3].raw, e.s.atk * 2);
  // One shot each interval; the Domain: her tile and the four around it, attack speed -70.
  near(log[1].time - log[0].time, 4, 'interval');
  assert.deepEqual(yurodstvoDomains(b).sort(), ['2,8', '3,7', '3,8', '3,9', '4,8']);
  wait(b, .1);
  assert.equal(fang.s.aspd, speed - 70);
  // The next weighted shot finds her in the Domain.
  assert.ok(until(b, () => a.felled === 1, b.time + 40));
  assert.deepEqual([fang.alive, a.weights, yurodstvoDomains(b).length], [false, 2, 5]);
  assert.deepEqual(b.errors ?? [], []);
});

test('form 1: Cocoon of Ignorance at 10 s on a unit within 1.7; a Miner Guerrilla hit is held by fear; Miner Guerrillas nearby walk to the boss', async () => {
  const { b } = await field();
  const e = spawn(b, YURODSTVO, 3, 6), a = state(e), log = hits(b, e);
  const fang = put(b, FANG, 3, 7);
  const miner = sturdy(spawn(b, MINER_GUERRILLA, 3, 8)), far = spawn(b, MINER_GUERRILLA, 6, 10);
  miner.hp = miner.s.maxHp - 1;
  wait(b, .6);
  // Within 3 it is sent to the boss's tile; the one further away keeps its route.
  assert.deepEqual([miner.route.legs.map(l => [l.t, l.r, l.c]), far.route.legs.some(l => l.t === 'move' && l.r === 3 && l.c === 6)], [[['move', 3, 6]], false]);
  assert.equal(a.cocoons, 0);
  assert.ok(until(b, () => a.cocoons === 1, 12));
  assert.ok(b.time > 9.9 && b.time < 10.2, `at ${b.time}`);
  const cocoon = log.filter(h => h.tag === 'yurodstvo:cocoon');
  assert.ok(cocoon.some(h => h.target === fang) && cocoon.every(h => Math.abs(h.raw - e.s.atk * .5) < 1e-6 && h.type === 'arts'));
  if (cocoon.some(h => h.target === miner)) assert.ok(stuporHeld(b).includes(miner));
  // Again 20 s later (no weighted shot meanwhile, so she is still there).
  a.sp = -1000;
  assert.ok(until(b, () => a.cocoons === 2, b.time + 21));
  assert.ok(b.time > 29.9 && b.time < 30.3, `at ${b.time}`);
  assert.deepEqual(b.errors ?? [], []);
});

test('16-16: knocked out, the boss comes back, releases the wave, clears the field and moves to the second arena, which stays polluted', async () => {
  const { b, m, boss } = await field({ keep: true });
  assert.ok(until(b, () => !!boss(), 200), 'the stage sends it');
  const e = boss(), a = state(e), spec = levelRelocation(m.levelBlob);
  assert.deepEqual([b.stageWaveScheduler.wave, a.form, m.pending.size], [0, 1, 2]);
  wait(b, 1);
  const fang = put(b, FANG, 3, 8), other = spawn(b, STUPOR_CORE, 4, 6), killed = b.killed;
  assert.equal(m.tunnels.filter(t => t.unit.alive).length, 2);
  b.dealDamage(null, e, { amount: 1e9, type: 'true' });
  assert.deepEqual([e.alive, a.state], [true, 'reborn']);
  const at = b.time;
  assert.ok(until(b, () => a.form === 'move', at + 2));
  about(b.time - at, .766, 'rebirth');
  assert.deepEqual([e.hp, !!e.s.flags.invulnerable, a.moved, fang.alive], [e.s.maxHp, true, false, true]);
  assert.ok(until(b, () => a.moved, b.time + 2));
  // Everything else is gone; her redeployment is a fifth of the usual.
  assert.deepEqual([fang.alive, other.alive, b.enemies.filter(u => u.alive).map(u => u.defId), m.tunnels.filter(t => t.unit.alive).length], [false, false, [YURODSTVO], 0]);
  assert.ok(b.killed >= killed);
  about(b.bench[FANG].readyAt - b.time, fang.base.respawnTime * .2, 'redeployment');
  // The area of the boss's template, on this board: the whole second arena, and nothing of the first.
  const area = m.sources.get(`yurodstvo:${e.id}:arena`);
  assert.equal(area.length, 8 * 13);
  assert.ok(area.every(([row]) => row >= spec.rows + spec.gap) && m.polluted(15, 5) && m.polluted(18, 0));
  assert.deepEqual([YURODSTVO_AREA.cols[0] < spec.split, inSecondArena(spec, YURODSTVO_AREA.cols[1])], [true, true]);
  assert.ok(until(b, () => a.form === 2, b.time + 1));
  // It appears on its branch route's tile and waits there 10 s.
  wait(b, .2);
  assert.deepEqual([Math.round(e.y), Math.round(e.x), e.hp, e.s.interval, !!e.s.flags.invulnerable], [12, 11, e.s.maxHp, 8, false]);
  wait(b, 6);
  assert.deepEqual([Math.round(e.y), Math.round(e.x)], [12, 11]);
  // Wave 3 runs in the second arena: both hidden tunnels are switched on, once.
  assert.ok(until(b, () => m.pending.size === 0, b.time + 10));
  assert.equal(b.stageWaveScheduler.wave, 2);
  assert.deepEqual(m.tunnels.filter(t => t.unit.alive).map(t => [t.row, t.col]).sort(), [[12, 5], [15, 9]]);
  wait(b, 12);
  assert.deepEqual(b.errors ?? [], []);
  assert.ok(Math.hypot(e.x - 11, e.y - 12) > .5, 'it walks on');
});

test('form 2: five hits a quarter second apart, Chaos of Nothingness at each fifth of its HP, and Cores from the level branch, looped', async () => {
  const { b, boss } = await field({ keep: true });
  assert.ok(until(b, () => !!boss(), 200));
  const e = boss(), a = state(e), log = hits(b, e);
  b.dealDamage(null, e, { amount: 1e9, type: 'true' });
  assert.ok(until(b, () => a.form === 2, b.time + 3));
  const second = b.time, cores = () => b.enemies.filter(u => u.alive && u.defId === STUPOR_CORE).length;
  const op = put(b, MELANTHA, 13, 11);
  assert.ok(until(b, () => log.filter(h => h.tag === 'yurodstvo:attack2').length === 5, b.time + 5));
  const five = log.filter(h => h.tag === 'yurodstvo:attack2');
  assert.ok(five.every(h => h.target === op && h.type === 'arts' && Math.abs(h.raw - e.s.atk * .7) < 1e-6));
  near(five[4].time - five[0].time, 1, 'four gaps');
  // 20% and 40% lost at once: two bursts of ATK x1.5.
  b.dealDamage(null, e, { amount: e.s.maxHp * .45, type: 'true' });
  wait(b, .1);
  const chaos = log.filter(h => h.tag === 'yurodstvo:chaos');
  assert.deepEqual([a.chaos, chaos.length], [2, 2]);
  assert.ok(chaos.every(h => h.target === op && Math.abs(h.raw - e.s.atk * 1.5) < 1e-6));
  b.dealDamage(null, e, { amount: e.s.maxHp * .1, type: 'true' });
  wait(b, .1);
  assert.equal(a.chaos, 2, 'not before the next fifth');
  // The Cores: first after 15 s, then every 30 s; the branch has two phases of two and starts again.
  assert.equal(a.summons, 0);
  assert.ok(until(b, () => a.summons === 1, second + 16));
  about(b.time - second, 15, 'first summon');
  wait(b, .2);
  assert.equal(cores(), 2);
  assert.ok(until(b, () => a.summons === 2, second + 46));
  about(b.time - second, 45, 'second summon');
  assert.ok(until(b, () => a.summons === 3, second + 76));
  wait(b, .2);
  assert.ok(cores() >= 2, 'the third cast is the first phase again');
  assert.deepEqual(b.errors ?? [], []);
});

test('16-16, six-star 16-16 and H16-4 run to the end with the totals PRTS gives; H16-4 sets when its Cores come', async () => {
  for (const [id, total, life, hp] of [['16-16', 50, 3, 80000], ['16-16_six_star', 50, 1, 96000], ['h16-4', 59, 3, 130000]]) {
    const stage = await load(id);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed: 2 });
    assert.equal(b.life, life, id);
    b.life = 999;
    let boss = null, forms = new Set();
    b.on('enemySpawn', ({ enemy }) => { if (enemy.defId === YURODSTVO) boss = enemy; });
    while (!b.finished && b.time < 2000) {
      b.step();
      if (!boss?.alive) continue;
      const a = state(boss); forms.add(a.state === 'reborn' ? 'reborn' : a.form);
      boss.mem.since ??= b.time;
      // Nobody fights it here: knock it out 30 s in, and again 60 s into its second form.
      if (a.form === 1 && !a.state && b.time > boss.mem.since + 30) b.dealDamage(null, boss, { amount: 1e9, type: 'true' });
      if (a.form === 2) { boss.mem.second ??= b.time; if (a.summons > 0) boss.mem.firstSummon ??= b.time - boss.mem.second; if (b.time > boss.mem.second + 60) b.dealDamage(null, boss, { amount: 1e9, type: 'true' }); }
    }
    assert.deepEqual([b.finished, b.total, (b.errors ?? []).length, [...forms], boss.s.maxHp, boss.alive], [true, total, 0, [1, 'reborn', 'move', 2], hp, false], id);
    // The first Cores: 15 s into the second form, or the 20 s H16-4 sets.
    assert.ok(Math.abs(boss.mem.firstSummon - (id === 'h16-4' ? 20 : 15)) < .1, `${id}: ${boss.mem.firstSummon}`);
  }
});
