// SPDX-License-Identifier: GPL-3.0-or-later
// Gas Controller (`trap_115_gasctrl`): Stationary Security Service LT-8 hazard controller.
// Ally-side invincible device (`trap_gasctrl_passive`, AbnormalFlag INVINCIBLE = 5) at 0 deployment slot cost.
// Its global aura `sktok_gasctrl` attaches `legion_poison[g]` (`legion_gas_periodic_damage`) to every selectable
// allied character (ground and air), dealing `Math.abs((dangerLevel + bossAdd + levelAdd) * damage)` True
// environment damage every `interval` s (ignoring SP recovery, modified by target True damage-taken/shields).
// Reviewed in shared/arkpedia/stage-gas-controller.js.
import { gasControllerDefinition, stageDeviceSpec } from '../../../shared/arkpedia/device-runtime.js';
import { stageDeviceAttributes } from '../../../shared/arkpedia/stage-character-attributes.js';
import { characterLikeTarget } from '../targeting.js';

const AURA_BUFF_KEY = 'legion_poison[g]';
const BOSS_LEVEL_BUFF_KEY = 'legion_gas_boss_level';

const eligibleTarget = (b, owner, u) => !!u && u !== owner && u.alive && u.deployed !== false && !u.hidden
  && u.side === 'ally' && characterLikeTarget(u)
  && !u.s.flags.untargetable && !u.s.flags.sleep && b.allySelectable(u, owner);

export class StageGasControllers {
  constructor(b, devices = []) {
    this.battle = b;
    this.entries = [];
    const gasDevices = devices.filter(d => stageDeviceSpec(d)?.gasController);
    if (!gasDevices.length) return;
    for (const [i, d] of gasDevices.entries()) {
      if (d.hidden) throw Error('Hidden Gas Controller requires an activation controller');
      const spec = gasControllerDefinition(d.instance);
      const stats = stageDeviceAttributes(b.stageCardRules, d.key, {
        hp: spec.hp, atk: spec.atk, def: spec.def, res: spec.res, block: spec.block,
      });
      const unit = b.spawnDevice(d.key, d.row, d.col, {
        name: d.name ?? spec.name,
        hp: stats.hp,
        atk: stats.atk,
        def: stats.def,
        res: stats.res,
        blockCnt: stats.block,
        obstacle: false,
        dir: spec.direction,
      });
      if (!unit) throw Error(`Occupied Gas Controller tile: ${d.row},${d.col}`);
      unit.def.profession = 'TRAP';
      unit.deploymentSlotCost = 0;
      unit.base.tauntLevel = spec.taunt;
      unit.mem.stageDeviceId = `stage-device:${d.key}:${d.row}:${d.col}`;
      unit.mem.stageGasController = spec;
      unit.markDirty();
      // `trap_gasctrl_passive`: AbnormalFlag INVINCIBLE (5); non-moving/non-displaceable static device.
      b.addBuff(unit, {
        key: 'trap_gasctrl_passive',
        persist: true,
        flags: { invulnerable: true, noMove: true, noDisplace: true, disarm: true },
      });
      const buffKey = gasDevices.length === 1 ? AURA_BUFF_KEY : `${AURA_BUFF_KEY}:${i}`;
      this.entries.push({ d, spec, unit, buffKey, affected: new Set() });
    }
    b.on('deploy', () => this.sync(), { priority: 200 });
    b.on('death', ({ unit }) => {
      for (const entry of this.entries) {
        entry.affected.delete(unit);
        if (entry.unit === unit) this.clearAura(entry);
      }
    });
    b.on('tick', () => this.sync(), { priority: 200 });
    this.sync();
  }

  clearAura(entry) {
    const b = this.battle;
    for (const u of entry.affected) if (u.alive) b.removeBuff(u, entry.buffKey);
    entry.affected.clear();
  }

  sync() {
    const b = this.battle;
    for (const entry of this.entries) {
      const owner = entry.unit;
      if (!owner.alive || !owner.deployed) {
        this.clearAura(entry);
        continue;
      }
      for (const u of [...entry.affected]) {
        if (!eligibleTarget(b, owner, u)) {
          entry.affected.delete(u);
          if (u.alive) b.removeBuff(u, entry.buffKey);
        }
      }
      for (const u of b.allyUnits) {
        if (!eligibleTarget(b, owner, u)) continue;
        if (!u.findBuff(entry.buffKey)) {
          b.addBuff(u, {
            key: entry.buffKey,
            source: owner,
            interval: entry.spec.interval,
            onTick: () => this.applyDamage(entry, u),
          });
        }
        entry.affected.add(u);
      }
    }
  }

  applyDamage(entry, u) {
    const b = this.battle, owner = entry.unit;
    if (!owner.alive || !owner.deployed || !eligibleTarget(b, owner, u)) return;
    const dangerLevel = b.stageDanger?.level ?? 0;
    const bossAdd = owner.buffs?.reduce((sum, buff) => (
      buff.key === BOSS_LEVEL_BUFF_KEY ? sum + (buff.stacks || 1) : sum
    ), 0) ?? 0;
    const amount = Math.abs((dangerLevel + bossAdd + entry.spec.levelAdd) * entry.spec.damage);
    if (!(amount > 0)) return;
    b.dealDamage(null, u, {
      amount,
      type: 'true',
      sourceless: true,
      noSp: true,
      isEnvironment: true,
      canDodge: false,
      ignoreSelect: true,
      tags: ['dot', 'periodic', 'stageEnvironment'],
    });
  }
}
