// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../data/arkpedia-mvp.json' with { type: 'json' };
import clock from '../data/arkpedia-fang-attack-clock.json' with { type: 'json' };
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { createOperatorRuntime } from '../server/sim/content/arkpedia-operator-runtime.js';

function fixture({ aspd = 0 } = {}) {
  const isolated = structuredClone(data);
  delete isolated.stage.waveProgram;
  isolated.stage.geometry.waves[0].spawns = [{ enemy_id: 'enemy_1007_slime', count: 1, time: 0, interval: 1, route: 1 }];
  Object.assign(isolated.enemies.enemy_1007_slime.stats, { maxHp: 100000, atk: 0, moveSpeed: 0 });
  const b = new StandardBattle(isolated, { operators: [defaultBuild(isolated.operators.char_123_fang)] });
  b.setViewport('fullscreen-workspace'); b.addDp('arkpedia', 99);
  const u = b.deployOperator('char_123_fang', 2, 7, 'RIGHT');
  if (aspd) b.addBuff(u, { key: 'test:aspd', mods: { aspd } });
  const starts = [], hits = [], visuals = [], emit = b._ev.bind(b);
  b._ev = event => { if (event[0] === 'atk' && event[1] === u.id) visuals.push(event); emit(event); };
  b.on('beforeAttack', ctx => { if (ctx.attacker === u) starts.push(b.time); });
  b.on('damaged', ctx => { if (ctx.source === u) hits.push({ time: b.time, loss: ctx.hpLoss }); });
  const run = seconds => { for (let i = 0; i < Math.round(seconds / b.dt); i++) b.step(); };
  return { b, u, starts, hits, visuals, run };
}

test('Fang release receipt matches the pinned default front/back animation markers', () => {
  for (const facing of ['front', 'back']) {
    const model = data.sd.models[`operator/char_123_fang/default/${facing}`];
    assert.equal(model.source.commit, clock.source.commit);
    assert.equal(model.skeleton.sha256, clock.source[`${facing}SkeletonSha256`]);
    for (const markers of Object.values(model.hits))
      assert.ok(Math.abs(markers[0] - clock.releaseFrames / clock.fps) < .001);
  }
});

test('ordinary Fang attacks release 13 frames after acquisition while preserving swing cadence and one target', () => {
  const h = fixture(); h.run(5);
  assert.ok(h.hits.length >= 4);
  for (let i = 0; i < h.hits.length; i++) {
    assert.ok(Math.abs(h.hits[i].time - h.starts[i] - 13 / 30) < 1e-8);
    if (i) assert.ok(Math.abs(h.starts[i] - h.starts[i - 1] - 32 / 30) < 1e-8);
  }
  assert.equal(h.visuals[0][4].windup, 13 / 30);
  assert.deepEqual(h.b.errors, []);
});

test('ASPD scales Fang release through the existing logic tick without retiming an ongoing swing', () => {
  const h = fixture({ aspd: 100 }); h.run(2);
  assert.ok(h.hits.length >= 2);
  assert.equal(h.visuals[0][4].windup, 13 / 60);
  assert.ok(Math.abs(h.hits[0].time - h.starts[0] - 7 / 30) < 1e-8);
  assert.deepEqual(h.b.errors, []);
  const changed = fixture(); changed.run(.2);
  changed.b.addBuff(changed.u, { key: 'test:mid-swing-aspd', mods: { aspd: 100 } });
  changed.run(.3);
  assert.equal(changed.hits.length, 1);
  assert.ok(Math.abs(changed.hits[0].time - changed.starts[0] - 13 / 30) < 1e-8);
});

test('retreat during Fang windup cancels the unfired hit', () => {
  const h = fixture(); h.run(.2);
  assert.equal(h.starts.length, 1); assert.equal(h.hits.length, 0);
  h.b.retreatOperator('char_123_fang'); h.run(.5);
  assert.equal(h.hits.length, 0); assert.deepEqual(h.b.errors, []);
});

test('Fang S1 still grants DP and does not cancel a normal swing already in progress', () => {
  const h = fixture(); h.run(.2);
  assert.equal(h.hits.length, 0);
  const dp = h.b.dp;
  h.u.skill.sp = h.u.skill.spCost;
  h.run(.1);
  assert.ok(h.u.skill.activations > 0);
  assert.ok(h.b.dp >= dp + h.u.skill.bb.cost);
  h.run(.3);
  assert.equal(h.hits.length, 1);
  assert.ok(Math.abs(h.hits[0].time - h.starts[0] - 13 / 30) < 1e-8);
});

test('the prepared browser runtime loads the Fang adapter only for Fang', async () => {
  const runtime = createOperatorRuntime();
  await runtime.prepare(['char_208_melan']);
  assert.ok(!runtime.stats().loaded.includes('arkpedia-fang'));
  await runtime.prepare(['char_123_fang']);
  assert.ok(runtime.stats().loaded.includes('arkpedia-fang'));
  const kit = {};
  runtime.customize({ id: 'char_123_fang', kit });
  assert.equal(kit.trait.windup(null, { s: { aspd: 100 } }), 13 / 30);
});
