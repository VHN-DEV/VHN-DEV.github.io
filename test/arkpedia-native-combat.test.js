// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import mvp from '../data/arkpedia-mvp.json' with {type:'json'};
import replay from '../data/arkpedia-native-mitigation-review.json' with {type:'json'};
import live from '../data/arkpedia-decoded-lua-timing-review.json' with {type:'json'};
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { COMBAT_STEP, attackInterval, combatMitigation, combatAttribute, roundCombatInt, RecoveryTimer } from '../server/sim/native-combat.js';

const scale = 2 ** 32;
function battle() {
  const b = new StandardBattle(mvp, {operators:[defaultBuild(mvp.operators.char_123_fang)]}, {nativeCombat:true});
  b.setViewport('fullscreen-workspace');
  b.addDp('arkpedia', 99);
  return b;
}

test('running stage matches every recorded native frame and accumulated time', () => {
  const b = battle();
  for (const sample of live.runtimeObservation.samples) {
    while (b.tickCount < sample.frameCounter && !b.finished) b.step();
    assert.equal(b.tickCount, sample.frameCounter);
    assert.equal(b.time * scale, Number(sample.playTimeRaw));
    assert.equal(b.dt * scale, Number(sample.storedDeltaRaw));
  }
  assert.deepEqual(b.errors, []);
});

test('ordinary attack intervals and mitigation reproduce native replay values', () => {
  for (const row of replay.intervalVectors)
    assert.equal(attackInterval(Number(row.baseAttackTimeRaw)/scale, row.attackSpeed)*scale, Number(row.intervalRaw));
  const b = battle();
  const u = b.deployOperator('char_123_fang', 2, 7, 'RIGHT');
  const target = b.spawnEnemy('enemy_1007_slime', {pos:[2,8]});
  Object.assign(target.base, {def:200,maxHp:10000}); target.markDirty(); target.hp=target.s.maxHp;
  const before = target.hp;
  b.dealDamage(u, target, {amount:1000,type:'phys',defIgnoreFlat:150,defIgnorePct:.5});
  assert.equal(before-target.hp, replay.discrepancyVectors[0].nativeValue);
  assert.equal(combatMitigation(1000,'arts',{res:50},{resIgnoreFlat:10,resIgnorePct:.5}), 80000 * 42949672 / scale);
  assert.equal(combatMitigation(1000,'elemental',{}, {elementalRes:100,resIgnoreFlat:100}), 1000 * 214748368 / scale);
  assert.equal(combatAttribute(100,10,.5,5,2),120);
  assert.deepEqual([-1.5,2.5,3.5].map(roundCombatInt),[-2,2,4]);
});

test('SP timer retains overshoot, uses the strict native threshold and keeps elapsed time on a rate change', () => {
  for (const vector of replay.periodicTimer.boundaryVectors) {
    const timer = new RecoveryTimer();
    timer.period = BigInt(scale); timer.remaining = BigInt(vector.remainingRaw);
    assert.equal(timer.update(1,0), vector.expiredPeriods);
    assert.equal(timer.remaining, BigInt(vector.remainingRaw) + BigInt(vector.expiredPeriods) * BigInt(scale));
  }
  const timer = new RecoveryTimer();
  assert.equal(timer.update(1,.25),0);
  assert.equal(timer.update(2,.25),1);
  assert.equal(timer.update(2,1.25),2);
  assert.equal(timer.update(2,.25),1);
});

test('natural SP can ready and cast Fang in the same tick before a player operation', () => {
  const b = battle(), u = b.deployOperator('char_123_fang',2,7,'RIGHT');
  u.skill.setSpTotal(u.skill.spCost-1);
  const order=[];
  b.on('spGain', ({unit,amount})=>{ if(unit===u) order.push(['sp',amount]); });
  b.on('skillStart',({unit})=>{ if(unit===u) order.push(['cast']); });
  for(let i=0;i<29;i++) b.step();
  assert.deepEqual(order,[]);
  b.queuePlayerOperation(()=>order.push(['input',b.time]));
  b.step();
  assert.deepEqual(order,[['sp',1],['cast'],['input',30*COMBAT_STEP]]);
  assert.deepEqual(b.errors,[]);
});
test('a fixed pass snapshots members and a fresh late pass includes the new deployment', () => {
  const b = battle();
  const events = [];
  const operator = b.deployOperator('char_123_fang', 2, 7, 'RIGHT');
  const target = b.spawnEnemy('enemy_1007_slime', {pos:[2,8]});
  let newborn;
  for (const u of [target, operator]) {
    b.addBuff(u, {key:'order-probe', onTick:() => {
      events.push(u);
      if (u === operator) {
        newborn = b.spawnEnemy('enemy_1007_slime', {pos:[2,8]});
        b.addBuff(newborn, {key:'newborn', onTick:()=>events.push(newborn)});
      }
    }});
  }
  b.queuePlayerOperation(() => events.push('input'));
  b.on('entityLateTick', ({unit}) => events.push(unit.id));
  b.step();
  assert.deepEqual(events.filter(event => typeof event === 'object'),[operator,target]);
  assert.ok(events.indexOf('input') > events.indexOf(target));
  assert.ok(events.indexOf(newborn.id) > events.indexOf('input'));
  assert.deepEqual(b.errors,[]);
});
