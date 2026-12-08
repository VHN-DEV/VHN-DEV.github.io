// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17: where Leak Sources come from. Reviewed in shared/arkpedia/stage-mainline17.js (the system) and
// stage-mainline17-devices.js (the Leak Marker). What a Leak Source does is in arkpedia-enemy-leak.js.
// - A Leak Marker gains 1 SP a second (and more from a Xenofungus charging it). At 55 SP it asks the system for a Leak
//   Source; when one was placed the SP is spent and it starts over, otherwise it stays full and asks again.
// - The system puts the Leak Source on one tile picked at random among the tiles an operator could be deployed on and
//   a walking unit could cross, that hold no deployed unit and no Leak Source.
import { leakMarkerDefinition, stageDeviceSpec } from '../../../shared/arkpedia/device-runtime.js';
import { stageEnemyKey } from '../../../shared/arkpedia/stage-rules.js';
import { LEAK_SOURCE, BOSS_ROOM_BRANCH, BOSS_ROOM_OPENER } from '../../../shared/arkpedia/stage-mainline17.js';
import { firewallDefinition, wallSidesThrough, wallSideCentre, firewallSideTiles, FIREWALL_SIDES } from '../../../shared/arkpedia/stage-mainline17-boss.js';

const FIREWALL_TEXT = 'Cuts Physical and Arts damage from outside it to 10% and forbids deploying on the tiles around the boss. Hold a Leak Source to open a hole for 5 s, then strike the hole 3 times to break that side.';
const LAST_FIREWALL_TEXT = 'Cuts Physical and Arts damage from outside it to 10%. Holes open on three sides when it comes in, and on one side each time a Leak Source is held: strike a hole 3 times within 5 s to break that side. A hole above it opens when it has lost 20% of its HP (10 strikes within 10 s, or it heals) and when it would fall (15 strikes kill it).';
const MARKER_TEXT = 'Gains 1 SP a second. At 55 SP a Leak Source appears on a random free ground tile.';
const key = (row, col) => `${row},${col}`;
const live = u => !!u && u.alive && u.deployed !== false && !u.hidden;
export const isLeakSource = u => u?.mem?.leakSource === true;

export class StageMainline17 {
  constructor(b, devices, geometry, stage = null) {
    this.battle = b; this.entries = new Map(); this.markers = []; this.rules = stage?.rules ?? null; this.placed = 0;
    this.firewalls = []; this.walled = new Set(); this.autoBreak = false;
    // 17-18: the two areas of the board; Leak Sources are put on the one the view is on.
    this.areas = stage?.rules?.mainline17Areas ?? null; this.area = 0; this.away = new Set();
    if (stage?.rules?.mainline17 !== true) {
      if (devices.some(d => stageDeviceSpec(d)?.mainline17)) throw Error('Chapter 17 devices require the leak system');
      return;
    }
    b.noDeployTiles ??= new Set();
    this.syncView();
    for (const d of devices.filter(x => stageDeviceSpec(x)?.mainline17)) {
      if (d.hidden) throw Error(`Hidden chapter 17 device requires an activation controller: ${d.key}`);
      this.placeMarker(d, `stage-device:${d.key}:${d.row}:${d.col}`);
    }
    b.on('tick', ({ dt }) => { if (this.markers.length) this.tick(dt); if (this.firewalls.length) this.tickFirewalls(dt); });
    // CreateFirewallVulnerabilityButton: only a Leak Source the players removed by holding it opens holes.
    b.on('leakSourceCountered', ({ source }) => this.openHoles(source));
    // A boss that is gone for good, killed or through the exit, takes its wall with it.
    b.on('death', ({ unit }) => this.gone(unit));
    b.on('enemyLeak', ({ enemy }) => this.gone(enemy));
  }
  gone(unit) {
    if (unit?.mem?.firewall) this.dropFirewall(unit.mem.firewall);
    if (unit?.defId === BOSS_ROOM_OPENER && this.rules?.mainline17BossRoom === true) this.enterBossRoom();
  }
  /** enemy_mutwin_move_camera (`Mainline17MoveCameraWithWithdraw`, then `MoveNextLevelBranch`): the view moves to the
   * second area and the level's branch brings the last boss on. The board here shows both areas, so nothing moves on
   * screen. What the node does is compiled code; from its name, every unit of the players' side is withdrawn as the
   * view leaves [inference]. A scripted withdrawal gives no DP back (as WITHDRAW_PREDEFINED). Enemies stay. Leak
   * Sources are put on the second area from now on, and only that area can be deployed on. */
  enterBossRoom() {
    if (this.area === 1) return;
    const b = this.battle;
    for (const u of [...b.allyUnits]) if (u.alive && u.deployed !== false && u.kind !== 'device') b.retreat(u, { reason: 'withdraw', permanent: true });
    this.area = 1; this.syncView();
    b.stageBranches.start(BOSS_ROOM_BRANCH, { blockGameFinish: true });
  }
  /** With two areas, only the one the view is on can be deployed on: the game shows no other. */
  syncView() {
    const b = this.battle, g = b.grid, area = this.areas?.[this.area];
    if (!area) return;
    const fixed = new Set(this.markers.map(d => key(d.row, d.col)));
    for (const k of this.away) if (!this.walled.has(k) && !fixed.has(k)) b.noDeployTiles.delete(k);
    this.away = new Set();
    for (let r = g.rect.r0; r <= g.rect.r1; r++) for (let c = g.rect.c0; c <= g.rect.c1; c++)
      if (r < area.minRow || r > area.maxRow || c < area.minCol || c > area.maxCol) { this.away.add(key(r, c)); b.noDeployTiles.add(key(r, c)); }
  }

  // ----- firewalls (shared/arkpedia/stage-mainline17-boss.js) -----
  /** A boss takes its wall where it stands: the ring of its eight tiles, or (the last boss) the rectangle of its body. */
  registerFirewall(unit) {
    const spec = firewallDefinition(unit.defId), id = `firewall:${unit.id}`, wide = spec.width > 0;
    if (this.rules?.mainline17Boss !== true) throw Error('A firewall boss requires the chapter 17 boss system');
    const entry = { id, name: `${unit.name}: firewall`, key: unit.defId, unit, row: Math.round(unit.y), col: Math.round(unit.x), broken: new Set(), holes: [],
      opened: 0, struck: 0, brokenCount: 0, resets: 0, wide,
      spec: { ...spec, kind: 'firewall', description: wide ? LAST_FIREWALL_TEXT : FIREWALL_TEXT, range: [] } };
    // The hole a strike lands on: the one above the boss first, then the oldest.
    Object.defineProperty(entry, 'hole', { get: () => entry.holes.find(h => h.head) ?? entry.holes[0] ?? null, set: v => { if (v == null) entry.holes = []; else throw Error('Open holes through the service'); } });
    Object.defineProperty(entry, 'rect', { get: () => wide ? { x0: unit.x - spec.width / 2, x1: unit.x + spec.width / 2, y0: unit.y - spec.height / 2, y1: unit.y + spec.height / 2 }
      : { x0: entry.col - 1.5, x1: entry.col + 1.5, y0: entry.row - 1.5, y1: entry.row + 1.5 } });
    // The tiles inside the wall, the boss's own left out: the eight of the ring, or every tile the rectangle covers.
    const R = entry.rect;
    for (let r = Math.ceil(R.y0 - .5 + 1e-9); r <= Math.floor(R.y1 + .5 - 1e-9); r++) for (let c = Math.ceil(R.x0 - .5 + 1e-9); c <= Math.floor(R.x1 + .5 - 1e-9); c++)
      if (r !== entry.row || c !== entry.col) entry.spec.range.push([r - entry.row, c - entry.col]);
    const where = h => h.head ? 'above it' : `on the ${h.side} side`;
    Object.defineProperty(entry.spec, 'statusLabel', { enumerable: true, get: () => {
      const note = entry.note?.(), walls = `${FIREWALL_SIDES.length - entry.broken.size} of 4 sides standing${note ? ` · ${note}` : ''}`, h = entry.hole, more = entry.holes.length - 1;
      return h ? `Hole ${where(h)} · ${h.left > 9999 ? 'stays' : `${Math.max(0, h.left).toFixed(1)} s`} · ${h.strikes} more${more > 0 ? ` · ${more} more hole${more > 1 ? 's' : ''}` : ''} · ${walls}` : walls;
    } });
    Object.defineProperty(entry.spec, 'actionLabel', { enumerable: true, get: () => entry.hole ? `Strike the hole ${where(entry.hole)} · ${entry.hole.strikes}` : 'No hole' });
    unit.mem.stageDeviceId = id; unit.mem.firewall = entry;
    this.firewalls.push(entry); this.entries.set(id, entry);
    this.syncWalls();
    return entry;
  }
  dropFirewall(entry) {
    const i = this.firewalls.indexOf(entry); if (i < 0) return;
    this.firewalls.splice(i, 1); this.entries.delete(entry.id); entry.holes = [];
    this.syncWalls();
  }
  /** The boss stands on another tile: its wall is whole again around it (enemy_muama_blink_buff). */
  resetFirewall(unit) {
    const entry = unit.mem.firewall; if (!entry || !this.firewalls.includes(entry)) return;
    entry.row = Math.round(unit.y); entry.col = Math.round(unit.x); entry.broken.clear(); entry.holes = []; entry.resets += 1;
    this.syncWalls();
  }
  /** The tiles no operator can be deployed on: the boss's own tile, and every tile inside the wall. A tile of the ring
   * is free once a side it belongs to is broken; the last boss's rectangle has no such tiles. */
  syncWalls() {
    const b = this.battle, wanted = new Set();
    b.noDeployTiles ??= new Set();
    for (const f of this.firewalls) {
      const free = new Set(f.wide ? [] : [...f.broken].flatMap(side => firewallSideTiles(f.row, f.col, side).map(([r, c]) => key(r, c))));
      // Range `x-4` is the 3x3 with its centre: no side holds that tile, so it is never freed.
      wanted.add(key(f.row, f.col));
      for (const [r, c] of f.spec.range) { const k = key(f.row + r, f.col + c); if (b.grid.inRect(f.row + r, f.col + c) && !free.has(k)) wanted.add(k); }
    }
    const fixed = new Set(this.markers.map(d => key(d.row, d.col)));
    for (const k of this.walled) if (!wanted.has(k) && !fixed.has(k) && !this.away.has(k)) b.noDeployTiles.delete(k);
    for (const k of wanted) b.noDeployTiles.add(k);
    this.walled = wanted;
  }
  /** True when a wall lies between `source` and the boss: the damage is cut. */
  wallBetween(unit, source) {
    const f = unit.mem.firewall; if (!f || !source || !this.firewalls.includes(f)) return false;
    const sides = f.wide ? wallSidesThrough(f.rect, unit.y, unit.x, source.y, source.x) : wallSidesThrough(f.rect, f.row, f.col, source.y, source.x);
    return !!sides && sides.some(side => !f.broken.has(side));
  }
  _open(f, hole) {
    const b = this.battle;
    f.holes.push(hole); f.opened += 1;
    const [r, c] = hole.head ? [f.unit.y, f.unit.x] : wallSideCentre(f.rect, hole.side);
    b.fx?.('pulse', { x: c, y: r, id: f.unit.id, kind: 'firewallHole' });
    // Whoever opens a hole sets its own state first: with `autoBreak` it is broken before this returns.
    if (this.autoBreak) while (f.holes.includes(hole) && f.unit.alive) this._strike(f, hole);
  }
  /** A hole on each standing boss's unbroken side nearest to the Leak Source that was removed. It takes the place of
   * any hole still open on a side. */
  openHoles(source) {
    const at = source ? [source.y, source.x] : null;
    for (const f of [...this.firewalls]) {
      if (!f.unit.alive || !at) continue;
      const centre = side => { const [r, c] = f.wide ? wallSideCentre(f.rect, side) : firewallSideTiles(f.row, f.col, side)[1]; return Math.hypot(r - at[0], c - at[1]); };
      const side = FIREWALL_SIDES.filter(s => !f.broken.has(s)).sort((x, y) => centre(x) - centre(y) || FIREWALL_SIDES.indexOf(x) - FIREWALL_SIDES.indexOf(y))[0];
      if (!side) continue;
      f.holes = f.holes.filter(h => h.head);
      this._open(f, { side, left: f.spec.holeSeconds, strikes: f.spec.strikes });
    }
  }
  /** Holes on several sides at once (the last boss as it comes in). */
  openSideHoles(unit, sides) {
    const f = unit.mem.firewall; if (!f || !this.firewalls.includes(f)) return;
    for (const side of sides) if (FIREWALL_SIDES.includes(side) && !f.broken.has(side) && !f.holes.some(h => h.side === side))
      this._open(f, { side, left: f.spec.holeSeconds, strikes: f.spec.strikes });
  }
  /** The hole above the last boss (Mainline17CreateBossClickCounterButton): broken or run out, it calls back. One at a time. */
  openHeadHole(unit, { strikes, seconds, onBreak, onExpire }) {
    const f = unit.mem.firewall; if (!f || !this.firewalls.includes(f)) return false;
    f.holes = f.holes.filter(h => !h.head);
    this._open(f, { head: true, side: null, left: seconds, strikes, onBreak, onExpire });
    return true;
  }
  /** One strike on a boss's hole; the last one breaks it. Returns true when it broke. */
  strikeHole(id) {
    const error = this.error(id); if (error) throw Error(error);
    const f = this.entries.get(id);
    return this._strike(f, f.hole);
  }
  _strike(f, hole) {
    const b = this.battle;
    f.struck += 1; hole.strikes -= 1;
    if (hole.strikes > 0) return false;
    f.holes.splice(f.holes.indexOf(hole), 1); f.brokenCount += 1;
    b.fx?.('pulse', { x: f.unit.x, y: f.unit.y, id: f.unit.id, kind: 'firewallBroken' });
    if (hole.head) { hole.onBreak?.(); return true; }
    f.broken.add(hole.side);
    this.syncWalls();
    return true;
  }
  /** The client's button on a selected boss. */
  activate(id) { return this.strikeHole(id); }
  error(id) {
    const f = this.entries.get(id), b = this.battle;
    if (!f || f.spec.kind !== 'firewall') return 'Unknown firewall.';
    if (b.finished) return 'The battle has ended.';
    if (!f.unit.alive) return 'The boss is gone.';
    if (!f.hole) return 'No hole is open.';
    return null;
  }
  tickFirewalls(dt) {
    for (const f of [...this.firewalls]) for (const h of [...f.holes]) {
      h.left -= dt;
      if (h.left > 1e-9 || !f.holes.includes(h)) continue;
      f.holes.splice(f.holes.indexOf(h), 1);
      if (h.head) h.onExpire?.();
    }
  }
  placeMarker(d, id) {
    const b = this.battle, spec = leakMarkerDefinition(d.instance);
    const unit = b.spawnDevice(d.key, d.row, d.col, { side: 'enemy', name: d.name, hp: 100, blockCnt: 0 });
    if (!unit) throw Error(`Occupied Leak Marker tile: ${d.row},${d.col}`);
    // Its prefab rewrites the tile to fly-only: no walking unit crosses it and nothing is deployed on it.
    b.setObstacle(d.row, d.col, true); b.noDeployTiles.add(key(d.row, d.col));
    unit.def.profession = 'TRAP'; unit.deploymentSlotCost = 0; unit.mem.stageDeviceId = id; unit.mem.leakMarker = true; unit.profile.holdsBattle = false;
    unit.markDirty();
    // trap_rift_passive_buff: invincible; an obstacle-category trap, so no attack selects it.
    b.addBuff(unit, { key: 'stage:leakMarker', persist: true, flags: { untargetable: true, invulnerable: true, noMove: true, noDisplace: true, disarm: true, noHeal: true } });
    const entry = { id, name: d.name, key: d.key, row: d.row, col: d.col, unit, sp: Math.max(0, spec.initSp), flagT: 0, summoned: 0,
      spec: { ...spec, kind: 'leak-marker', passive: true, description: MARKER_TEXT, range: [[0, 0]] } };
    Object.defineProperty(entry.spec, 'statusLabel', { enumerable: true, get: () => `${Math.floor(entry.sp)} / ${spec.spCost} SP` });
    unit.mem.leakMarkerEntry = entry;
    this.markers.push(entry); this.entries.set(id, entry);
  }
  /** `trap_rift[sp_full]`: the Marker's skill is ready (a Xenofungus passes over it). */
  full(entry) { return entry.sp + 1e-9 >= entry.spec.spCost; }
  /** enemy_mumag_s[modify_sp]: SP from outside; it never goes past the cost. */
  charge(entry, sp) { entry.sp = Math.min(entry.spec.spCost, entry.sp + sp); }

  /** The tiles the system may pick: buildable, crossed on foot, holding no deployed unit and no Leak Source. */
  candidateTiles() {
    const b = this.battle, g = b.grid, taken = new Set(), area = this.areas?.[this.area];
    for (const u of b.enemies) if (u.alive && isLeakSource(u)) taken.add(key(Math.round(u.y), Math.round(u.x)));
    const out = [];
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      // `_occ`: the unit placed on the tile (an operator, a summon or a device of either side).
      if (area && (r < area.minRow || r > area.maxRow || c < area.minCol || c > area.maxCol)) continue;
      if (!g.inRect(r, c) || taken.has(key(r, c)) || live(b._occ[r * g.cols + c])) continue;
      const t = g.tile(r, c);
      if (t.build !== 'NONE' && g.groundPassable(r, c)) out.push([r, c]);
    }
    return out;
  }
  /** SummonEnemyToTilesByMainline17: one Leak Source on one picked tile; null when no tile can be picked. */
  summonLeakSource() {
    const b = this.battle, tiles = this.candidateTiles();
    if (!tiles.length) return null;
    const [row, col] = b.rng.pick(tiles);
    return this.placeLeakSource(row, col);
  }
  /** The same on up to `count` of the given tiles (an enemy's own summon: the tiles around where it fell). */
  summonLeakSources(tiles, count = 1) {
    const b = this.battle, wanted = new Set(tiles.map(([r, c]) => key(r, c))), out = [];
    for (let i = 0; i < count; i++) {
      const free = this.candidateTiles().filter(([r, c]) => wanted.has(key(r, c)));
      if (!free.length) break;
      const e = this.placeLeakSource(...b.rng.pick(free));
      if (!e) break;
      out.push(e);
    }
    return out;
  }
  placeLeakSource(row, col) {
    const b = this.battle;
    const e = b.spawnEnemy(stageEnemyKey(this.rules, LEAK_SOURCE), { pos: [row, col], countInTotal: false, tag: `stage-leak-source:${++this.placed}`,
      ownerPlayerId: 'arkpedia', route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }] } });
    if (!e) return null;
    // `_unharmful`: it never costs a Life Point and the battle does not wait for it.
    e.profile.holdsBattle = false; e.mem.unharmful = true;
    return e;
  }

  tick(dt) {
    const b = this.battle;
    if (b.finished) return;
    for (const d of this.markers) {
      if (!d.unit.alive) continue;
      d.flagT = Math.max(0, d.flagT - dt);
      d.sp = Math.min(d.spec.spCost, d.sp + d.spec.spPerSecond * dt);
      // trap_rift_t: ready and without the flag, it asks the system; only a placed Leak Source spends the SP.
      if (d.flagT > 0 || !this.full(d)) continue;
      const e = this.summonLeakSource();
      if (!e) continue;
      d.sp = 0; d.flagT = d.spec.flagSeconds; d.summoned += 1;
      b.fx?.('pulse', { x: d.col, y: d.row, id: d.unit.id, kind: 'leakMarker' });
    }
  }
}
