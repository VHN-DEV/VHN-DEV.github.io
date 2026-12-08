// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../data/arkpedia-mvp.json' with { type: 'json' };
import clock from '../data/arkpedia-rangers-attack-clock.json' with { type: 'json' };
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { acquireTargets } from '../server/sim/ai.js';
import { createOperatorRuntime } from '../server/sim/content/arkpedia-operator-runtime.js';

function fixture() {
  const isolated = structuredClone(data);
  delete isolated.stage.waveProgram;
  isolated.stage.geometry.waves[0].spawns = [{ enemy_id: 'enemy_1007_slime', count: 1, time: 0, interval: 1, route: 1 }];
  Object.assign(isolated.enemies.enemy_1007_slime.stats, { maxHp: 100000, atk: 0, moveSpeed: 0 });
  const build = { ...defaultBuild(isolated.operators.char_503_rang), potential: 6 };
  const b = new StandardBattle(isolated, { operators: [build] });
  b.setViewport('fullscreen-workspace'); b.addDp('arkpedia', 99);
  const u = b.deployOperator(build.id, 1, 7, 'UP');
  assert.ok(u);
  const starts = [], arrows = [], hits = [], add = b.addProjectile.bind(b);
  b.addProjectile = p => { if (p.source === u) arrows.push(b.time); return add(p); };
  b.on('beforeAttack', c => { if (c.attacker === u) starts.push(b.time); });
  b.on('damaged', c => { if (c.source === u) hits.push(b.time); });
  const run = seconds => { for (let i = 0; i < Math.round(seconds / b.dt); i++) b.step(); };
  return { b, u, starts, arrows, hits, run };
}

test('Rangers release receipt matches both pinned default attack animations', () => {
  for (const facing of ['front', 'back']) {
    const model = data.sd.models[`operator/char_503_rang/default/${facing}`];
    assert.equal(model.source.commit, clock.source.commit);
    assert.equal(model.skeleton.sha256, clock.source[`${facing}SkeletonSha256`]);
    assert.deepEqual(model.hits.Attack, [clock.releaseFrames / clock.fps]);
  }
});

test('Rangers creates an arrow after the ASPD-scaled marker and damage follows projectile travel', () => {
  const h = fixture(); h.run(4);
  assert.ok(h.arrows.length >= 3);
  for (let i = 0; i < h.hits.length; i++) {
    assert.ok(Math.abs(h.arrows[i] - h.starts[i] - 14 / 30) < 1e-8);
    assert.ok(h.hits[i] > h.arrows[i], 'flight remains separate from release');
    if (i) assert.ok(Math.abs(h.starts[i] - h.starts[i - 1] - 27 / 30) < 1e-8);
  }
  assert.deepEqual(h.b.errors, []);
});

test('Rangers acquires a drone by its collider at the edge of the last range tile', () => {
  const h = fixture();
  h.run(h.b.dt);
  const [enemy] = h.b.enemies;
  enemy.motion = 'FLY';
  enemy.y = 4;
  enemy.x = 7.55;
  h.b._buildEnemyIndex();
  assert.deepEqual(acquireTargets(h.b, h.u, h.u.profile), [enemy]);
  assert.equal(h.b.anyEnemyInKeys(h.u.rangeKeys), false);

  enemy.x = 7.61;
  h.b._buildEnemyIndex();
  assert.deepEqual(acquireTargets(h.b, h.u, h.u.profile), []);
});

test('retreat before the marker cancels the arrow and its damage', () => {
  const h = fixture(); h.run(.2); assert.equal(h.starts.length, 1);
  h.b.retreatOperator('char_503_rang'); h.run(1);
  assert.deepEqual(h.arrows, []); assert.deepEqual(h.hits, []);
});

test('selected runtime loads the Rangers adapter only for Rangers', async () => {
  const runtime = createOperatorRuntime(); await runtime.prepare(['char_123_fang']);
  assert.ok(!runtime.stats().loaded.includes('arkpedia-rangers'));
  await runtime.prepare(['char_503_rang']);
  assert.ok(runtime.stats().loaded.includes('arkpedia-rangers'));
});
