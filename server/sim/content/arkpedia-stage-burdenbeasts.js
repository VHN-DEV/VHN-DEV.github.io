// SPDX-License-Identifier: GPL-3.0-or-later
// Burdenbeast Traveler (trap_764_skzshp): an ally-side placed blocker (Integrated Strategies #4).
// Blocks 2, strikes one blocked ground enemy with an ordinary melee attack (the engine's ally attack loop over its own
// tile), cannot be healed, and recovers 2 DP every 5 s via a permanent non-silenceable/non-stunnable/non-freezable/
// non-levitatable/non-groundboundable trigger buff (`skzshp_t[cost_recover]`).
// Reviewed in shared/arkpedia/stage-burdenbeast.js.
import { burdenbeastDefinition, stageDeviceSpec } from '../../../shared/arkpedia/device-runtime.js';
import { stageDeviceAttributes } from '../../../shared/arkpedia/stage-character-attributes.js';
import { resolveProfile } from '../professions.js';
import { updateAlly } from '../ai.js';

export class StageBurdenbeasts {
  constructor(b, devices) {
    this.battle = b; this.units = []; this.hidden = new Map();
    for (const d of devices) {
      if (!stageDeviceSpec(d)?.burdenbeast) continue;
      if (d.hidden) {
        if (!d.alias || this.hidden.has(d.alias)) throw Error('Missing or ambiguous hidden Burdenbeast Traveler alias');
        this.hidden.set(d.alias, { d, activated: false }); continue;
      }
      if (!this.spawn(d)) throw Error(`Occupied Burdenbeast Traveler tile: ${d.row},${d.col}`);
    }
    // The core skips devices in its ally loop; a Burdenbeast Traveler runs the ordinary one after it.
    b.on('tick', ({ dt }) => {
      for (const u of this.units) if (u.alive && u.deployed) updateAlly(b, u, dt);
    });
  }
  spawn(d) {
    const b = this.battle, spec = burdenbeastDefinition(d.instance);
    const stats = stageDeviceAttributes(b.stageCardRules, d.key, { hp: spec.hp, atk: spec.atk, def: spec.def, res: spec.res, block: spec.block });
    const unit = b.spawnDevice(d.key, d.row, d.col, { name: d.name ?? spec.name, hp: stats.hp, atk: stats.atk, def: stats.def, res: stats.res,
      blockCnt: stats.block, bat: spec.bat, aspd: spec.aspd, dir: spec.direction, obstacle: false, blockRadiusSquare: spec.blockRadiusSquare });
    if (!unit) return null;
    unit.def.profession = 'TRAP'; unit.deploymentSlotCost = 0;
    unit.mem.stageBurdenbeast = spec;
    unit.profile = { ...resolveProfile({ type: 'device', profession: 'WARRIOR', subProf: null, stats: { atk: stats.atk } }),
      canHitFly: false, groundOnly: true, maxTargets: 1, characterLikeDevice: true, noHeal: true };
    unit.base.tauntLevel = spec.taunt;
    unit.markDirty();
    b.refreshRange(unit);
    // `skzshp_passive`: permanent HEAL_FREE (flag 7).
    b.addBuff(unit, { key: 'skzshp_passive', persist: true, flags: { healFree: true, noHeal: true } });
    // `skzshp_t[cost_recover]`: triggers every `interval` (5 s), waiting the first interval, unaffected by Stun/Freeze/Silence/Levitate/Sleep.
    b.addBuff(unit, {
      key: 'skzshp_t[cost_recover]',
      persist: true,
      interval: spec.interval,
      onTick: ({ battle }) => { if (unit.alive && unit.deployed) battle.addDp('arkpedia', spec.cost); },
    });
    this.units.push(unit);
    return unit;
  }
  /** ACTIVATE_PREDEFINED on a hidden Burdenbeast Traveler alias; false when the alias is not a Burdenbeast Traveler. */
  activate(alias) {
    const entry = this.hidden.get(alias);
    if (!entry) return false;
    // As for Shieldguards and Turrets, an activation onto an occupied tile finishes without a body.
    if (!entry.activated) { entry.activated = true; this.spawn(entry.d); }
    return true;
  }
}
