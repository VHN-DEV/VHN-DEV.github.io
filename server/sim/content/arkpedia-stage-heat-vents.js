// SPDX-License-Identifier: GPL-3.0-or-later
// Waste Heat Vents (trap_124_eradio). Reviewed in shared/arkpedia/stage-heat-vent.js.
// An enemy-side device operators can attack: no damage ever hurts it, and each one it is dealt charges it. Full, it
// blows for `seconds`: every `every` s each ground unit of either side on its line takes fixed Arts damage; an enemy is
// also slowed and gains Energy. A hidden one waits for its wave action (ACTIVATE_PREDEFINED on its alias).
import { heatVentDefinition, stageDeviceSpec } from '../../../shared/arkpedia/device-runtime.js';
import { stageDeviceSkillCost } from '../../../shared/arkpedia/stage-card-rules.js';
import { changeEnemyEnergy } from './arkpedia-enemy-energy.js';
import { bodyOnTile } from '../body.js';

const TEXT = 'Takes no damage. Gains 1 SP a second and SP for every hit it is dealt. At 50 SP it blows for 10 s: each second every ground unit on its line, yours too, takes 200 Arts damage; enemies are also slowed by 70% and gain 1 Energy.';
const live = u => !!u && u.alive && u.deployed !== false && !u.hidden;
const key = (row, col) => `${row},${col}`;
const grounded = u => !(u.flying || u.s?.flags?.flying || u.motion === 'FLY' || u.stats?.motion === 'FLY' || u.def?.stats?.motion === 'FLY' || u.def?.motion === 'FLY');

export class StageHeatVents {
  constructor(b, devices) {
    this.battle = b; this.entries = new Map(); this.hidden = new Map(); this.vents = [];
    const vents = devices.filter(d => stageDeviceSpec(d)?.heatVent);
    if (!vents.length) return;
    b.noDeployTiles ??= new Set();
    for (const d of vents) {
      const raw = heatVentDefinition(d.instance), id = `stage-device:${d.key}:${d.row}:${d.col}`;
      const spec = { ...raw, spCost: raw.spCost * stageDeviceSkillCost(b.stageCardRules, d.key) };
      const entry = { id, name: d.name, key: d.key, row: d.row, col: d.col, d, unit: null, sp: spec.initSp, left: 0, clock: 0, blasts: 0, casts: 0, hits: 0,
        tiles: spec.range.map(([r, c]) => [d.row + r, d.col + c]).filter(([r, c]) => b.grid.inRect(r, c)),
        spec: { ...spec, passive: true, description: TEXT } };
      Object.defineProperty(entry.spec, 'statusLabel', { enumerable: true, get: () => entry.left > 0 ? `Blowing · ${entry.left.toFixed(1)} s` : `${Math.floor(entry.sp)} / ${spec.spCost} SP` });
      if (d.hidden) {
        if (d.scheduledActivation !== true || typeof d.alias !== 'string' || this.hidden.has(d.alias)) throw Error('A hidden Waste Heat Vent requires its scheduled activation');
        this.hidden.set(d.alias, entry);
      } else this.place(entry);
    }
    b.on('tick', ({ dt }) => this.tick(dt));
    // trap_eradio_eradio_trait and trap_eradio_modify_sp_damaged: the damage is cancelled, and it still counts as a hit.
    b.on('damageFinal', ctx => {
      const entry = ctx.target?.mem?.heatVent; if (!entry) return;
      ctx.amount = 0; entry.hits += 1;
      if (entry.left <= 0) entry.sp = Math.min(entry.spec.spCost, entry.sp + entry.spec.spPerHit);
    });
  }
  /** ACTIVATE_PREDEFINED on a hidden vent's alias. */
  activate(alias) {
    const entry = this.hidden.get(alias);
    if (!entry) return false;
    if (!entry.unit) this.place(entry);
    return true;
  }
  place(entry) {
    const b = this.battle, { d, spec } = entry;
    const unit = b.spawnDevice(d.key, d.row, d.col, { name: d.name, hp: spec.hp, def: spec.def, res: spec.res, blockCnt: 0, dir: spec.direction });
    // An occupied tile finishes without a body, as for the other activated devices.
    if (!unit) return;
    unit.def.profession = 'TRAP'; unit.deploymentSlotCost = 0; unit.mem.stageDeviceId = entry.id; unit.mem.heatVent = entry; unit.mem.regularHideHp = true;
    b.changeDeviceSide(unit, 'enemy'); unit.profile.holdsBattle = false;
    // Its prefab rewrites the tile: high ground only fliers cross, and nothing is deployed on it.
    b.setObstacle(d.row, d.col, true); b.noDeployTiles.add(key(d.row, d.col));
    b.addBuff(unit, { key: 'stage:heatVent', persist: true, flags: { noMove: true, noDisplace: true, disarm: true, unblockable: true, noHeal: true } });
    // Taunt -1: the last thing an operator picks. (A device body may carry a taunt of its own; the record's is what counts.)
    unit.markDirty(); const own = unit.s.taunt || 0;
    if (own !== spec.taunt) b.addBuff(unit, { key: 'stage:heatVent:taunt', persist: true, mods: { taunt: spec.taunt - own } });
    entry.unit = unit; this.vents.push(entry); this.entries.set(entry.id, entry);
  }
  /** Everything one blast reaches: ground enemies and the players' ground units on its line, devices left out. */
  reached(entry) {
    const b = this.battle, on = u => entry.tiles.some(([r, c]) => u.hitArea ? bodyOnTile(u, r, c) : Math.round(u.y) === r && Math.round(u.x) === c);
    return [...b.enemies, ...b.allyUnits].filter(u => live(u) && u.kind !== 'device' && u !== entry.unit && grounded(u) && on(u));
  }
  blast(entry) {
    const b = this.battle, s = entry.spec, source = entry.unit;
    entry.blasts += 1;
    b.fx?.('pulse', { x: entry.col, y: entry.row, id: source.id, kind: 'heatVent' });
    for (const u of this.reached(entry)) {
      // FixedValueDamage, MAGICAL, of the BUFF kind: a fixed amount against RES, not an attack.
      b.dealDamage(source, u, { amount: s.damage, type: 'arts', canDodge: false, applyWay: 'none', tags: ['stage:heatVent'] });
      if (!live(u)) continue;
      b.addBuff(u, { key: 'eradio_reduce_speed', duration: s.slowSeconds, refresh: 'replace', visible: true, source, mods: { moveMul: s.speed } });
      if (u.side === 'enemy') changeEnemyEnergy(b, u, s.energy);
    }
  }
  tick(dt) {
    const b = this.battle;
    if (b.finished) return;
    for (const entry of this.vents) {
      if (!live(entry.unit)) continue;
      const s = entry.spec;
      if (entry.left <= 0) {
        entry.sp = Math.min(s.spCost, entry.sp + s.spPerSecond * dt);
        if (entry.sp + 1e-9 < s.spCost) continue;
        // The skill starts: its SP is spent and the first blast comes at once.
        entry.sp = 0; entry.left = s.seconds; entry.clock = 0; entry.casts += 1; entry.count = 0;
        this.blast(entry); entry.count = 1;
        continue;
      }
      entry.left -= dt; entry.clock += dt;
      while (entry.clock + 1e-9 >= s.every && entry.count < Math.round(s.seconds / s.every) && entry.left > -1e-9) { entry.clock -= s.every; entry.count += 1; this.blast(entry); }
      if (entry.left <= 1e-9) entry.left = 0;
    }
  }
}
