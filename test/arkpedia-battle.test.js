import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { StandardBattle, stageAdapter } from "../server/sim/arkpedia.js";
import { defaultBuild, recordFor } from "../shared/arkpedia/loadout.js";
import { maxedSupport } from "../shared/arkpedia/squad.js";
import { catalogueFor } from "../shared/arkpedia/loadout.js";
const data = JSON.parse(
  fs.readFileSync(new URL("../data/arkpedia-mvp.json", import.meta.url)),
);
const selection = {
  operators: Object.values(data.operators).slice(0, 12).map(defaultBuild),
};
const make = () => {
  const b = new StandardBattle(data, selection);
  b.setViewport("fullscreen-workspace");
  return b;
};
const advance = (b, seconds) => {
  for (let i = 0; i < seconds / b.dt && !b.finished; i++) b.step();
};
test("source geometry preserves all 11 spawns, overrides, and the soldier route wait", () => {
  const a = stageAdapter(data.stage);
  assert.equal(a.spawns.length, 11);
  assert.equal(a.spawns.at(-1).time, 63.7);
  assert.equal(a.routes[2].checkpoints[1].type, "WAIT");
  assert.equal(a.routes[2].checkpoints[1].time, 3);
  assert.equal(data.enemies.enemy_1002_nsabr.stats.def, 30);
});
test("legacy viewer waves run sequentially without adding their embedded delays twice", () => {
  const stage = structuredClone(data.stage);
  stage.geometry.waves = [
    { index: 0, duration: 10, pre_delay: 0, post_delay: 2, spawns: [{ enemy_id: "enemy_1007_slime", count: 1, time: 1, route: 1 }] },
    { index: 1, duration: 6, pre_delay: 3, post_delay: 0, spawns: [{ enemy_id: "enemy_1002_nsabr", count: 2, time: 4, interval: 2, route: 2 }] },
  ];
  const a = stageAdapter(stage);
  assert.deepEqual(a.spawns.map(spawn => [spawn.enemyKey, spawn.time]), [
    ["enemy_1007_slime", 1], ["enemy_1002_nsabr", 14], ["enemy_1002_nsabr", 16],
  ]);
});
test("an appear_at_pos teleport becomes DISAPPEAR/APPEAR without a tunnel hold", () => {
  const stage = JSON.parse(fs.readFileSync(new URL('../data/arkpedia-stage-10-8.json', import.meta.url), 'utf8'));
  const route = stageAdapter(stage).routes[4], kinds = route.checkpoints.map(c => c.type);
  assert.ok(kinds.includes('DISAPPEAR') && kinds.includes('APPEAR'), kinds.join(','));
});
test("unsupported tokens and conditional spawns remain refused", () => {
  assert.throws(() => stageAdapter({ ...data.stage, geometry: { ...data.stage.geometry,
    suppliedUnits: { fixed_squad: [], deployable_tokens: [{}] } } }), /Unsupported stage tokens/);
  for (const patch of [
    { hasConditionalSpawns: true },
    { rows: 20 },
  ]) {
    assert.throws(() => stageAdapter({ ...data.stage, geometry: { ...data.stage.geometry, ...patch } }), /Unsupported stage mechanics/);
  }
});
test("loadouts use real promotion/trust/potential caps and talents", () => {
  const op = data.operators.char_208_melan;
  let b = defaultBuild(op);
  assert.equal(recordFor(b, data).stats.atk, 738);
  assert.equal(recordFor(b, data).arkpedia.modifiers.atkPct, 0.08);
  b.trust = 100;
  assert.equal(recordFor(b, data).stats.atk, 803);
  b.trust = 200;
  assert.equal(recordFor(b, data).stats.atk, 803);
  b.potential = 6;
  assert.equal(recordFor(b, data).stats.atk, 828);
  assert.equal(recordFor(b, data).stats.cost, 13);
  assert.equal(recordFor(b, data).stats.respawnTime, 60);
  assert.throws(() => recordFor({ ...b, elite: 2 }, data));
});
test("maxed support stats are resolved by the simulator", () => {
  const cat = catalogueFor(data);
  const b = maxedSupport(
    { id: "char_123_fang", skillId: data.operators.char_123_fang.skills[0].id },
    cat,
  );
  assert.equal(b.level, 55);
  assert.equal(recordFor(b, data).stats.cost, 8);
});
test("deployment requires fullscreen, valid terrain, funds and a unique vacant tile", () => {
  const b = make();
  b.setViewport("preview");
  assert.throws(
    () => b.deployOperator("char_123_fang", 2, 3, "RIGHT"),
    /fullscreen/,
  );
  b.setViewport("fullscreen-workspace");
  assert.throws(
    () => b.deployOperator("char_124_kroos", 2, 3, "RIGHT"),
    /ranged/,
  );
  assert.throws(() => b.deployOperator("char_208_melan", 2, 3, "RIGHT"), /DP/);
  const u = b.deployOperator("char_123_fang", 2, 3, "RIGHT");
  assert.equal(b.dp, 0);
  assert.equal(u.alive, true);
  assert.throws(
    () => b.deployOperator("char_123_fang", 2, 5, "RIGHT"),
    /unavailable/,
  );
  assert.equal(b.bench.char_123_fang.deployments, 1);
});
test("manual retreat refunds DP, clears tile, and never automatically redeploys", () => {
  const b = make();
  const u = b.deployOperator("char_123_fang", 2, 3, "RIGHT");
  b.retreatOperator(u.defId);
  assert.equal(b.dp, 5);
  assert.equal(u.alive, false);
  assert.equal(b.cost(u.defId), 15);
  assert.throws(() => b.deployOperator(u.defId, 2, 5, "RIGHT"), /redeploying/);
  b.autoFinish = false;
  advance(b, 72);
  assert.equal(b.bench[u.defId].unit.alive, false);
  assert.equal(b.placementError(u.defId, 2, 5), null);
  const next = b.deployOperator(u.defId, 2, 5, "LEFT");
  assert.notEqual(next.id, u.id);
  assert.equal(next.tileC, 5);
  assert.equal(b.cost(u.defId), 20);
});
test("Fang blocks and attacks, auto skill creates DP, stage finishes without leaks", () => {
  const b = make();
  const u = b.deployOperator("char_123_fang", 2, 3, "RIGHT");
  advance(b, 100);
  assert.equal(b.reason, "cleared");
  assert.equal(b.killed, 11);
  assert.equal(b.life, 20);
  assert.ok(u.stats.attacks > 0);
  assert.ok(u.skill.activations > 0);
  assert.equal(b.errors.length, 0);
});
test("manual skills stay ready until clicked and then boost ATK", () => {
  const b = make();
  b.addDp("arkpedia", 99);
  const u = b.deployOperator("char_208_melan", 2, 3, "RIGHT");
  advance(b, 41);
  assert.equal(u.skill.activations, 0);
  assert.equal(u.skill.ready, true);
  const before = u.s.atk;
  assert.equal(b.activateOperator(u.defId), true);
  assert.ok(u.s.atk > before);
  assert.equal(b.activateOperator(u.defId), false);
});
test("a healer restores injured ally HP; no heals on healthy allies", () => {
  const b = make();
  b.addDp("arkpedia", 99);
  const fang = b.deployOperator("char_123_fang", 2, 3, "RIGHT");
  const hibiscus = b.deployOperator("char_120_hibisc", 1, 3, "UP");
  fang.hp -= 500;
  advance(b, 5);
  assert.equal(fang.hp, fang.s.maxHp);
  assert.ok(hibiscus.stats.attacks > 0);
  assert.equal(b.errors.length, 0);
});
test("escaping enemies consume life and zero life ends in defeat", () => {
  const b = make();
  b.life = 1;
  advance(b, 50);
  assert.equal(b.reason, "defeated");
  assert.equal(b.life, 0);
  assert.equal(b.leakedCount, 1);
});
test("simultaneous leaks keep the final life total at zero", () => {
  const stage = structuredClone(data.stage);
  const spawn = { enemy_id: "enemy_1007_slime", count: 1, time: 0, route: 1 };
  stage.geometry.waves = [{
    index: 0, duration: 0, pre_delay: 0, post_delay: 0,
    spawns: [spawn, { ...spawn }],
  }];
  const b = new StandardBattle({ ...data, stage }, selection);
  b.life = 1;
  advance(b, 50);

  assert.equal(b.reason, "defeated");
  assert.equal(b.life, 0);
  assert.equal(b.leakedCount, 2);
});
test("every spawn names a route index, never an explicit numeric route", () => {
  const a = stageAdapter(data.stage);
  for (const spawn of a.spawns) {
    assert.equal(typeof spawn.routeIndex, "number");
    assert.equal(spawn.route, undefined);
    assert.deepEqual(a.routes[spawn.routeIndex].start, [2, 8]);
  }
});
test("an unused route may lack a viewer path, but a used one may not", () => {
  const stage = structuredClone(data.stage);
  stage.geometry.waves[0].spawns = [{ enemy_id: "enemy_1007_slime", count: 1, time: 0, route: 1 }];
  delete stage.pathing.paths[2];
  const a = stageAdapter(stage);
  assert.equal(a.spawns.length, 1); assert.deepEqual(a.routes[2].checkpoints, []);
  delete stage.pathing.paths[1];
  assert.throws(() => stageAdapter(stage), /Missing stage viewer path for route 1/);
});
test("a viewer tunnel break becomes disappear, wait and appear legs", () => {
  const stage = JSON.parse(fs.readFileSync(new URL("../data/arkpedia-stage-6-4.json", import.meta.url)));
  const a = stageAdapter(stage);
  const route = a.routes.find(r => r.checkpoints.some(c => c.type === "DISAPPEAR"));
  assert.ok(route, "a tunnel route exists");
  const at = route.checkpoints.findIndex(c => c.type === "DISAPPEAR");
  assert.equal(route.checkpoints[at + 1].type, "WAIT");
  assert.equal(route.checkpoints[at + 1].time, 5);
  assert.equal(route.checkpoints[at + 2].type, "APPEAR");
  const source = { ...structuredClone(data), stage, enemies: { ...data.enemies, ...stage.enemies } };
  const b = new StandardBattle(source, selection); b.setViewport("fullscreen-workspace");
  for (let i = 0; i < Math.round(40 / b.dt) && !b.finished; i++) b.step();
  assert.deepEqual(b.errors, []);
});
test("missing viewer routes fail rather than switching to a different path", () => {
  assert.throws(
    () => stageAdapter({ ...data.stage, pathing: { paths: {} } }),
    /Missing stage viewer path/,
  );
});
test("unblocked enemies follow the existing viewer path and hold timing, including the diagonal", () => {
  for (const index of [1, 2]) {
    const isolated = structuredClone(data);
    isolated.stage.geometry.waves[0].spawns = [
      { enemy_id: "enemy_1002_nsabr", count: 1, time: 0, route: index },
    ];
    const b = new StandardBattle(isolated, selection);
    const path = data.stage.pathing.paths[index];
    const expectedAt = (time, speed) => {
      for (let i = 0; i < path.points.length; i++) {
        for (const hold of path.holds.filter(
          (h) => h.at === path.distances[i],
        )) {
          if (time <= hold.seconds) return path.points[i];
          time -= hold.seconds;
        }
        if (i === path.points.length - 1) return path.points[i];
        const duration = (path.distances[i + 1] - path.distances[i]) / speed;
        if (time <= duration)
          return path.points[i].map(
            (v, k) => v + ((path.points[i + 1][k] - v) * time) / duration,
          );
        time -= duration;
      }
    };
    for (let i = 0; i < Math.round(15 / b.dt); i++) {
      b.step();
      const enemy = b.units.find((u) => u.side === "enemy" && u.alive);
      if (!enemy) break;
      const [x, y] = expectedAt(
        b.time,
        enemy.s.moveSpeed * data.stage.pathing.moveScale,
      );
      assert.ok(
        Math.hypot(enemy.x - x, enemy.y - y) < 1e-5,
        `route ${index} at ${b.time}: (${enemy.x},${enemy.y}) expected (${x},${y})`,
      );
    }
    assert.equal(b.errors.length, 0);
  }
});
