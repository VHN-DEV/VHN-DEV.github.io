// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: the Fortbreaker Mk-II, the "every enemy but" attribute rule, a name repeated in an attribute rule, and
// the supplied Roadblock under Toxic Pollution (six-star 16-6, H16-1, H16-3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { MINER_GUERRILLA } from '../shared/arkpedia/enemy-miner-guerrilla-features.js';
import { FORTBREAKER, FORTBREAKER_MK2, fortbreakerNative, missileBarrageParams, minerEngageParams } from '../shared/arkpedia/enemy-army-features.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const open = async id => {
  const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id);
  const stage = await loader.load(entry);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
    { operators: ['char_123_fang'].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  const life = b.life; b.life = 999;
  return { b, stage, life, m: b.stageMainline16 };
};
const record = key => records[key].levels[0], nat = key => nativeComponents(evidence, key);
const stats = (stage, key) => { const s = stage.enemies[key].stats; return [Math.round(s.maxHp), Math.round(s.atk), Math.round(s.def)]; };
const send = ({ m }) => { for (const t of m.tunnels) if (t.state === 'standby' && !m.error(t.id) && m.waiting(t).length >= 3) m.activate(t.id); };

test('the Fortbreaker Mk-II is the Fortbreaker with two talents nothing carries', () => {
  assert.equal(fortbreakerNative(record(FORTBREAKER_MK2), nat(FORTBREAKER_MK2)), true);
  assert.deepEqual([support.enemies[FORTBREAKER_MK2].policy, support.enemies[FORTBREAKER_MK2].reasons], ['stats-attacks-and-features', []]);
  // With an object for either talent in its prefab, they would no longer be dormant.
  for (const name of ['AttackParam', 'KillBonusAura']) {
    const carried = Object.create(nat(FORTBREAKER_MK2)); carried[name] = [{}];
    assert.equal(fortbreakerNative(record(FORTBREAKER_MK2), carried), false, name);
  }
  // The base Fortbreaker does not get the extra talents.
  const more = JSON.parse(JSON.stringify(record(FORTBREAKER))); more.talents.bb['AttackParam.attack@max_target'] = 3;
  assert.equal(fortbreakerNative(more, nat(FORTBREAKER)), false);
  assert.deepEqual(missileBarrageParams(record(FORTBREAKER_MK2)), missileBarrageParams(record(FORTBREAKER)));
  assert.deepEqual(minerEngageParams(record(FORTBREAKER_MK2)), minerEngageParams(record(FORTBREAKER)));
});

test("H16-1's rule raises every enemy but the Miner Guerrilla by 30%", async () => {
  const { stage } = await open('h16-1');
  assert.deepEqual(stage.rules.enemyExcluding, [{ exclude: [MINER_GUERRILLA], values: { atk: 1.3, def: 1.3, maxHp: 1.3 } }]);
  assert.deepEqual(stats(stage, MINER_GUERRILLA), [3000, 500, 150]);
  // 35,000 HP, 1,000 ATK and 1,600 DEF.
  assert.deepEqual(stats(stage, FORTBREAKER_MK2), [45500, 1300, 2080]);
  assert.deepEqual(stats(stage, 'enemy_10124_uashld'), [19500, 1040, 1950]);
});

test("six-star 16-6 names the Patrol Captain twice in its attribute rule; it is raised once", async () => {
  const base = await open('16-6'), six = await open('16-6_six_star');
  const [hp, atk, def] = stats(base.stage, 'enemy_1107_uoffcr'), raised = stats(six.stage, 'enemy_1107_uoffcr');
  assert.deepEqual(raised, [Math.round(hp * 1.2), Math.round(atk * 1.1), Math.round(def * 1.1)]);
  assert.deepEqual(stats(six.stage, FORTBREAKER), [30000, 880, 1430]);
  assert.equal(six.life, 1);
});

test("H16-3's Roadblock cannot be placed on a polluted tile, and placed beside one it clears nothing", async () => {
  const { b, m } = await open('h16-3');
  const polluted = m.pollutedTiles(), count = polluted.length;
  // Every polluted road tile refuses it for the pollution.
  const roads = polluted.filter(([r, c]) => b.grid.blockable(r, c));
  assert.ok(roads.length > 3, 'polluted road tiles');
  for (const tile of roads) assert.throws(() => b.deployToken('trap_001_crate', ...tile), /Toxic Pollution covers this tile/, tile.join());
  let free = null;
  for (let r = 0; r < b.grid.rows && !free; r++) for (let c = 0; c < b.grid.cols && !free; c++)
    if (b.grid.blockable(r, c) && !m.polluted(r, c)) { try { b.deployToken('trap_001_crate', r, c); free = [r, c]; } catch { /* occupied or reserved */ } }
  assert.ok(free, 'a Roadblock is placed on a clear tile');
  assert.equal(m.pollutedTiles().length, count);
});

test('six-star 16-6, H16-1 and H16-3 run to the end; in H16-1 the Mk-II fires', async () => {
  const run = async (id, drive) => {
    const o = await open(id);
    until(o.b, () => { send(o); drive?.(o); return o.b.finished; }, 1200);
    assert.deepEqual([(o.b.errors ?? []).length, o.b.finished], [0, true], id);
    return o;
  };
  assert.equal((await run('16-6_six_star')).b.total, 21);
  let volleys = 0;
  const hard = await run('h16-1', o => { for (const e of o.b.enemies) if (e.def?.key === FORTBREAKER_MK2) volleys = Math.max(volleys, e.mem.ab?.list.find(a => 'volleys' in a)?.volleys ?? 0); });
  assert.deepEqual([hard.b.total, hard.life, volleys > 0], [43, 3, true]);
  assert.deepEqual([(await run('h16-3')).b.total], [64]);
});
