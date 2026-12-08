// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { StandardBattle } from '../server/sim/arkpedia.js';
import { canTargetAlly } from '../server/sim/targeting.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { compileStageTerrain } from '../shared/arkpedia/stage-terrain.js';
const id = 'char_123_fang';
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, `${a} != ${b}`);
function fixture(terrain) {
  const geometry = structuredClone(mvp.stage.geometry);
  geometry.waves = [];
  const type = geometry.tileLegend.length;
  geometry.tileLegend.push(terrain ?? { key: 'tile_infection', height: 'low', walkable: true, deployable: 'melee', flyable: true,
    blackboard: { atk: .5, attack_speed: 50, damage: 60, duration: 2 } });
  geometry.tileGrid[2][7] = type;
  const source = { ...mvp, stage: { ...mvp.stage, geometry, terrain: compileStageTerrain(geometry) } };
  const b = new StandardBattle(source, { operators: [defaultBuild(mvp.operators[id])] });
  b.autoFinish = false; b.setViewport('fullscreen-workspace'); b.addDp('arkpedia', 99);
  return { b, geometry };
}
function advance(b, seconds) { for(let n=0;n<Math.ceil(seconds/b.dt);n++)b.step(); assert.deepEqual(b.errors, []); }

test('Active Originium uses level values, drains once per second and does not stack on repeated contact', () => {
  const { b } = fixture(), u = b.deployOperator(id, 2, 7, 'RIGHT');
  const atk = u.s.atk, hp = u.hp;
  assert.ok(u.findBuff('terrain:infection'));
  near(u.findBuff('terrain:infection').mods.atkPct, .5);
  near(u.findBuff('terrain:infection').mods.aspd, 50);
  advance(b, 3.05);
  near(hp-u.hp, 180);
  near(u.s.atk, atk);
  assert.equal(u.buffs.filter(x=>x.key==='terrain:infection').length, 1);
});

test('leaving retains the timed effect; withdrawal and a new deployment do not inherit it', () => {
  const { b } = fixture(), u = b.deployOperator(id, 2, 7, 'RIGHT');
  advance(b, .1);
  assert.ok(b.relocate(u, 2, 6));
  advance(b, 1.1);
  assert.ok(u.findBuff('terrain:infection'));
  advance(b, 1.1);
  assert.equal(u.findBuff('terrain:infection') ?? null, null);
  assert.ok(b.relocate(u, 2, 7)); advance(b, .1);
  assert.ok(u.findBuff('terrain:infection'));
  b.retreatOperator(id); b.bench[id].readyAt=0; b.addDp('arkpedia', 99);
  const replacement = b.deployOperator(id, 2, 6, 'RIGHT');
  assert.equal(replacement.findBuff('terrain:infection') ?? null, null);
});

test('ground enemies acquire the effect; airborne units do not', () => {
  const { b } = fixture();
  const ground = b.spawnEnemy('enemy_1007_slime', { pos: [2,7] });
  assert.ok(ground.findBuff('terrain:infection'));
  b.removeBuff(ground,'terrain:infection'); ground.motion = 'FLY';
  advance(b,.1);
  assert.equal(ground.findBuff('terrain:infection') ?? null,null);
});

test('missing or unknown terrain parameters block compilation', () => {
  const { geometry } = fixture(), tile=geometry.tileLegend.at(-1);
  tile.blackboard.unreviewed_rule=1;
  assert.throws(()=>compileStageTerrain(geometry),/Unsupported Active Originium/);
  delete tile.blackboard;
  assert.throws(()=>compileStageTerrain(geometry),/Unsupported Active Originium/);
});

test('R8-11 cd_min/cd_max keys are accepted only when retained tile_infection native evidence is intact', async () => {
  const { readFile } = await import('node:fs/promises');
  const nativeSource = JSON.parse(await readFile(new URL('../data/arkpedia-device-native-source.json', import.meta.url)));
  const { geometry } = fixture(), tile = geometry.tileLegend.at(-1);
  tile.blackboard = { atk: 0.5, attack_speed: 50, cd_max: 12, cd_min: 8, damage: 70, duration: 300 };
  assert.deepEqual(compileStageTerrain(geometry), [
    { row: 2, col: 7, kind: 'infection', damage: 70, atk: 0.5, aspd: 50, duration: 300 },
  ]);

  const badScript = structuredClone(nativeSource);
  badScript.prefabs.tile_infection.components[0].data.m_Script.m_PathID = '0';
  assert.throws(() => compileStageTerrain(geometry, { nativeSource: badScript }), /Unsupported Active Originium/);

  const badMod = structuredClone(nativeSource);
  badMod.prefabs.tile_infection.components[0].data._buffs[0].attributes.attributeModifiers[1].attributeType = 2;
  assert.throws(() => compileStageTerrain(geometry, { nativeSource: badMod }), /Unsupported Active Originium/);

  const cdTemplate = structuredClone(nativeSource);
  cdTemplate.templates.periodic_damage.eventToActions.ON_BUFF_TRIGGER[0]._cdKey = 'cd_min';
  assert.throws(() => compileStageTerrain(geometry, { nativeSource: cdTemplate }), /Unsupported Active Originium/);
});

test('mixed terrain strengths require a separate priority/replacement implementation', () => {
  const { geometry } = fixture();
  const tile = structuredClone(geometry.tileLegend.at(-1));
  tile.blackboard.atk = .9;
  geometry.tileGrid[2][6] = geometry.tileLegend.length;
  geometry.tileLegend.push(tile);
  assert.throws(() => compileStageTerrain(geometry), /mixed Active Originium/);
});

test('Anti-Air Rune reduces attack speed and scales aerial damage before defense', () => {
  const { b } = fixture({ key: 'tile_gazebo', height: 'low', walkable: true,
    deployable: 'melee', flyable: true, blackboard: { atk_scale: 1.7, attack_speed: -20 } });
  const u = b.deployOperator(id, 2, 7, 'RIGHT');
  const air = b.spawnEnemy('enemy_1007_slime', { pos: [2, 5] });
  const ground = b.spawnEnemy('enemy_1007_slime', { pos: [2, 4] });
  air.motion = 'FLY';
  assert.ok(air.isFlying);

  near(u.findBuff('terrain:tile-effect').mods.aspd, -20);
  const attack = { amount: 100, type: 'phys', isAttack: true, canDodge: false };
  const def = ground.s.def;
  const baseDamage = Math.max(100 - def, 5);
  near(b.dealDamage(u, air, attack), Math.max(170 - def, 8.5));
  near(b.dealDamage(u, ground, attack), baseDamage);

  assert.ok(b.relocate(u, 2, 6));
  advance(b, b.dt);
  assert.equal(u.findBuff('terrain:tile-effect') ?? null, null);
  near(b.dealDamage(u, air, attack), baseDamage);
});

test('Medical Rune adds the level’s max-HP regeneration to existing regeneration', () => {
  const { b } = fixture({ key: 'tile_healing', height: 'low', walkable: true,
    deployable: 'melee', flyable: true, blackboard: { HP_RECOVERY_PER_SEC_BY_MAX_HP_RATIO: .03 } });
  const u = b.deployOperator(id, 2, 7, 'RIGHT');
  b.addBuff(u, { key: 'test:regeneration', mods: { hpRegenRatio: .07 } });
  u.hp = u.s.maxHp / 2;
  const start = u.hp;
  near(u.s.hpRegen, u.s.maxHp * .10);
  advance(b, 1);
  near(u.hp - start, u.s.maxHp * .10);

  assert.ok(b.relocate(u, 2, 6));
  advance(b, b.dt);
  near(u.s.hpRegen, u.s.maxHp * .07);
});

test('Bush camouflage prevents ranged selection while preserving ordinary damage', () => {
  const { b } = fixture({ key: 'tile_grass', height: 'low', walkable: true,
    deployable: 'melee', flyable: true });
  const u = b.deployOperator(id, 2, 7, 'RIGHT');
  const enemy = b.spawnEnemy('enemy_1007_slime', { pos: [2, 5] });
  assert.equal(canTargetAlly(enemy, u, true), false);
  const hp = u.hp;
  b.dealDamage(enemy, u, { amount: 100, type: 'true', isSplash: true });
  near(hp - u.hp, 100);
  assert.ok(b.relocate(u, 2, 6));
  advance(b, b.dt);
  assert.equal(canTargetAlly(enemy, u, true), true);
});

test('Defense Rune adds its level value before percentage DEF and ends on leaving', () => {
  const { b } = fixture({ key: 'tile_defup', height: 'low', walkable: true,
    deployable: 'melee', flyable: true, blackboard: { def: 200 } });
  const u = b.deployOperator(id, 2, 7, 'RIGHT');
  const enemy = b.spawnEnemy('enemy_1007_slime', { pos: [2, 7] });
  assert.equal(enemy.findBuff('terrain:tile-effect'), null);
  near(u.s.def, u.base.def + 200);

  b.addBuff(u, { key: 'test:defense-skill', mods: { defPct: 0.5 } });
  near(u.s.def, (u.base.def + 200) * 1.5);
  assert.ok(b.relocate(u, 2, 6));
  advance(b, b.dt);
  near(u.s.def, u.base.def * 1.5);
});

test('Heated Path eruptions damage ground occupants on both sides at level intervals', () => {
  const { b } = fixture({ key: 'tile_volcano', height: 'low', walkable: true,
    deployable: 'melee', flyable: true, blackboard: { cd_min: 2, cd_max: 2, damage: 200 } });
  advance(b, 1.5);
  const ally = b.deployOperator(id, 2, 7, 'RIGHT');
  const ground = b.spawnEnemy('enemy_1007_slime', { pos: [2, 7] });
  const air = b.spawnEnemy('enemy_1007_slime', { pos: [2, 7] });
  air.motion = 'FLY';
  for (const unit of [ally, ground, air]) {
    unit.base.moveSpeed = 0;
    unit.markDirty();
    b.addBuff(unit, { key: 'test:disarm', flags: { disarm: true } });
  }
  const [allyHp, groundHp, airHp] = [ally.hp, ground.hp, air.hp];

  advance(b, 0.6);
  near(allyHp - ally.hp, 200);
  near(groundHp - ground.hp, 200);
  near(airHp - air.hp, 0);

  assert.ok(b.relocate(ally, 2, 6));
  advance(b, 2);
  near(allyHp - ally.hp, 200);
  near(groundHp - ground.hp, 400);
  near(airHp - air.hp, 0);
});
