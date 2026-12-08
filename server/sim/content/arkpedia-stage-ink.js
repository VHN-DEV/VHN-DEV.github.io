// SPDX-License-Identifier: GPL-3.0-or-later
// The ink event's printing (env_037_act49side_print_manager). Reviewed in shared/arkpedia/stage-ink.js.
// The system gains 1 SP a second; full, the stamps drop on every character tile: each unit standing on one takes True
// damage, and 0.3 s later each tile's character takes effect, unless a unit of the players' side or a 拔山 stands on
// that tile or on a character tile joined to it. A Trigger tile with a unit on it fills the SP at once.
// The Writing Knife and the character cards are marks on their tiles (`marks`), not bodies: the Knife goes where a
// Ridge stands, an operator may be deployed where the Knife is, and neither is stamped or stops a print.
import { inkTiles, PRINT_BLOCKERS, INK_KNIFE, INK_CARD_OF, INK_CHARACTERS } from '../../../shared/arkpedia/stage-ink.js';
import { ridgeDefinition } from '../../../shared/arkpedia/device-runtime.js';
import { attachRangedPlatform } from './arkpedia-platforms.js';
import { stageEnemyKey } from '../../../shared/arkpedia/stage-rules.js';
import { PROFESSION_BITS } from '../../../shared/arkpedia/stage-card-rules.js';

const key = (row, col) => `${row},${col}`;
const live = u => !!u && u.alive && u.deployed !== false && !u.hidden;
const tileOf = u => key(Math.round(u.y), Math.round(u.x));
const NAMES = { Pure: 'Taken', Carp: 'Fish', Empty: 'no character', Fortune: 'Wealth', Camp: 'Soldier', Trigger: 'Stamp', Food: 'Food', Highland: 'Mountain', Anchor: 'Friend' };

export class StageInk {
  constructor(b, devices, geometry, stage = null) {
    this.battle = b; this.rule = stage?.rules?.inkPrint ?? null; this.tiles = new Map(); this.prints = 0; this.summoned = 0; this.pending = []; this.line = []; this.lineWait = 0; this.ridges = new Map(); this.marks = []; this.held = null; this.fish = new Map();
    if (!this.rule) return;
    // [PRTS] the tiles' order: bottom row first, then leftmost column. Row 0 is the bottom row of the field, as in the
    // game's own numbering (the level file lists its rows from the top; the stage's grid is indexed from the bottom).
    for (const t of inkTiles(stage.geometry).sort((m, n) => m.row - n.row || m.col - n.col)) this.tiles.set(key(t.row, t.col), { ...t });
    if (!this.tiles.size) throw Error('The ink printing needs character tiles');
    this.rules = stage.rules; this.sp = this.rule.initialSp; this.trigger = this.rule.stampInitialSp; this.exits = (stage.geometry.objectiveTiles ?? []).map(t => [t.row, t.col]);
    if (!this.exits.length) throw Error('The ink printing needs an objective');
    // A contract's tiles: a character written before the battle (rules.inkTileAssign).
    for (const a of stage.rules.inkTileAssign ?? []) { const t = this.tiles.get(key(a.row, a.col)); if (!t) throw Error('A character is assigned to a tile that is no character tile'); t.character = a.character; }
    // [PRTS] a special character tile takes only what goes on character tiles alone: the Knife and the cards.
    for (const [k, t] of this.tiles) if (t.special) (b.noDeployTiles ??= new Set()).add(k);
    this.cards = new Set((stage.tokens ?? []).map(t => t.unitId));
    b.on('tick', ({ dt }) => this.tick(dt));
  }
  /** A character tile counts while no Ridge stands on it: a Ridge's tile is not stamped, printed or joined. */
  valid(k) { return this.tiles.has(k) && !this.ridges.get(k)?.alive; }
  /** True for a unit standing on a character tile (act49side_on_char_tile). */
  onTile(u) { return !!this.rule && live(u) && this.valid(tileOf(u)); }
  character(row, col) { return this.valid(key(row, col)) ? this.tiles.get(key(row, col)).character : null; }
  /** A writer's or a card's character: only an empty tile takes one, and only a character that is built. */
  write(row, col, character) {
    const t = this.tiles.get(key(row, col));
    if (!t || !this.valid(key(row, col)) || t.character !== 'Empty' || character === 'Empty' || !INK_CHARACTERS.includes(character)) return false;
    t.character = character;
    return true;
  }
  /** 浪里玄条's own characters: `Pure` (占) while it dives into an empty tile, `Carp` (鱼) while it is in it, and `Empty`
   * when it leaves. `unit` is the fish; only the fish that holds a tile gives it back. */
  swim(row, col, character, unit) {
    const k = key(row, col), t = this.tiles.get(k);
    if (!t || !this.valid(k) || !['Pure', 'Carp', 'Empty'].includes(character)) return false;
    if (character === 'Pure' ? t.character !== 'Empty' : this.fish.get(k) !== unit) return false;
    t.character = character;
    if (character === 'Empty') this.fish.delete(k); else this.fish.set(k, unit);
    return true;
  }
  /** True for a tile whose character a thief can take: any but none, 占 and 鱼. A Ridge on the tile does not hide it. [inference] */
  takeable(row, col) { const c = this.tiles.get(key(row, col))?.character; return !!c && !['Empty', 'Pure', 'Carp'].includes(c); }
  /** A thief's taking: the tile is empty. */
  erase(row, col) { if (!this.takeable(row, col)) return false; this.tiles.get(key(row, col)).character = 'Empty'; return true; }
  /** Why the Knife or a card cannot be put on this tile ('' when it can). The Knife goes on any character tile, a
   * Ridge's too; a card on an empty one. Neither goes where a unit of the players' side stands. */
  cardError(token, row, col) {
    const b = this.battle, k = key(row, col), t = this.tiles.get(k), ridge = this.ridges.get(k)?.alive ? this.ridges.get(k) : null;
    if (!t) return 'Choose a character tile.';
    if (this.marks.some(m => m.row === row && m.col === col) || b.downOn(row, col) || b.tileReservation(row, col)
      || b.allyUnits.some(u => live(u) && u !== ridge && u.tileR === row && u.tileC === col)) return 'Tile is occupied.';
    if (token.behavior === 'ink-card' && (ridge || t.character !== 'Empty')) return 'Choose an empty character tile.';
    return '';
  }
  /** The Knife or a card goes down. A card writes its character at once; either leaves after its own delay. */
  useCard(token, row, col) {
    const knife = token.behavior === 'ink-knife';
    if (!(token.delay > 0 && token.cooldown >= 0) || !knife && !this.write(row, col, token.character)) throw Error('Invalid character card');
    const mark = { kind: knife ? 'knife' : 'card', unitId: token.unitId, row, col, left: token.delay, cooldown: token.cooldown, mem: {} };
    this.marks.push(mark);
    this.battle.fx?.('pulse', { x: col, y: row, kind: knife ? 'inkKnife' : 'inkCard' });
    return mark;
  }
  /** The mark leaves. A card gives the Knife back. The Knife, in the source's order: breaks the Ridge on its tile, then
   * takes the tile's character into the hand as its card (and stays out of the hand until that card is placed). */
  leave(mark) {
    const b = this.battle, back = () => b.mvpStageTokens.set(INK_KNIFE, (b.mvpStageTokens.get(INK_KNIFE) ?? 0) + 1);
    b.stageTokenReadyAt.set(mark.unitId, b.time + mark.cooldown);
    if (mark.kind === 'card') { this.held = null; back(); return; }
    this.cut(mark);
    this.withdraw(mark);
  }
  /** What the Knife does to its own tile as it leaves. */
  cut(mark) {
    const b = this.battle, k = key(mark.row, mark.col), t = this.tiles.get(k), back = () => b.mvpStageTokens.set(INK_KNIFE, (b.mvpStageTokens.get(INK_KNIFE) ?? 0) + 1);
    const ridge = this.ridges.get(k);
    if (ridge?.alive) b.kill(ridge, null);
    // The fish in the tile is killed and the tile is empty; the Knife comes back.
    // (A contract keeps the fish from the Knife: then nothing is cut and the Knife just comes back. [inference])
    if (t.character === 'Carp' && this.rule.carpKept) { back(); return; }
    if (t.character === 'Carp') { const fish = this.fish.get(k); fish?.mem.inkFish?.cut(); t.character = 'Empty'; this.fish.delete(k); back(); return; }
    const card = INK_CARD_OF[t.character];
    // [inference] a character whose card the level does not list stays where it is.
    if (!card || !this.cards.has(card)) { back(); return; }
    this.held = t.character; t.character = 'Empty';
    b.grantStageToken(card, 1);
  }
  /** A contract (rules.inkKnifeWithdraw): as the Knife leaves, the operators on the four tiles around it are removed.
   * The template kills them (`InstantKill`, `_skipReborn`); the contract's text calls it a forced retreat. [inference:
   * a death nothing brings back from, with no DP back.] */
  withdraw(mark) {
    const b = this.battle;
    if (!this.rules.inkKnifeWithdraw) return;
    for (const u of [...b.allyUnits]) if (live(u) && u.kind !== 'device' && (PROFESSION_BITS[u.def?.profession] & 639)
      && Math.abs(u.tileR - mark.row) + Math.abs(u.tileC - mark.col) === 1) { u.hp = 0; b._remove(u, 'killed', null); }
  }
  /** True while a unit that is no device stands on a Trigger tile. */
  triggered() {
    const b = this.battle;
    return [...b.allyUnits, ...b.enemies, ...(b.neutralUnits ?? [])].some(u => live(u) && u.kind !== 'device' && this.character(Math.round(u.y), Math.round(u.x)) === 'Trigger');
  }
  /** The tiles whose characters cannot be printed now: every patch (joined up, down, left, right) that holds a unit of
   * the players' side or one of the system's blockers. */
  blocked() {
    const b = this.battle, seeds = new Set(), out = new Set();
    for (const u of b.allyUnits) if (live(u) && u.kind !== 'device' && this.valid(tileOf(u))) seeds.add(tileOf(u));
    for (const u of b.enemies) if (live(u) && PRINT_BLOCKERS.includes(u.defId) && this.valid(tileOf(u))) seeds.add(tileOf(u));
    const todo = [...seeds];
    while (todo.length) {
      const k = todo.pop(); if (out.has(k)) continue;
      out.add(k);
      const [r, c] = k.split(',').map(Number);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.valid(key(r + dr, c + dc)) && !out.has(key(r + dr, c + dc))) todo.push(key(r + dr, c + dc));
    }
    return out;
  }
  /** The stamps drop: True damage to every unit on a character tile. */
  stamp() {
    const b = this.battle, r = this.rule, stun = this.rules.inkStampStun;
    this.prints += 1;
    for (const [k, t] of this.tiles) if (this.valid(k)) b.fx?.('pulse', { x: t.col, y: t.row, kind: 'inkStamp' });
    // [PRTS] 1,000 to the players' units, 3,000 to neutral and enemy units (a friendly walker is a neutral unit).
    for (const u of [...b.enemies, ...(b.neutralUnits ?? [])]) if (live(u) && u.kind !== 'device' && this.valid(tileOf(u)))
      b.dealDamage(null, u, { amount: r.enemyDamage * (u.mem.inkStampScale ?? 1), type: 'true', canDodge: false, applyWay: 'none', sourceless: true, tags: ['stage:inkStamp'] });
    for (const u of [...b.allyUnits]) if (live(u) && u.kind !== 'device' && this.valid(tileOf(u)))
    { b.dealDamage(null, u, { amount: r.allyDamage, type: 'true', canDodge: false, applyWay: 'none', sourceless: true, tags: ['stage:inkStamp'] });
      // A contract (rules.inkStampStun): whoever takes the stamps' damage is stunned.
      if (stun && live(u) && (PROFESSION_BITS[u.def?.profession] & stun.professionMask)) b.applyStatus(u, 'stun', { duration: stun.duration, source: null }); }
    this.pending.push({ left: r.delay });
  }
  /** Each tile's character takes effect, where nothing stops it. Tiles go bottom row first, then leftmost column. */
  print() {
    const r = this.rule, stopped = this.blocked();
    for (const [k, t] of this.tiles) {
      if (stopped.has(k) || !this.valid(k)) continue;
      if (t.character === 'Food') for (let i = 0; i < r.foodCount; i++) this.summon(t, r.foodEnemy);
      else if (t.character === 'Highland') this.ridge(t);
      else if (t.character === 'Anchor') this.anchor(t);
      // [PRTS] a 浪里玄条 printed out of its tile leaves its character form.
      else if (t.character === 'Carp') this.fish.get(k)?.mem.inkFish?.printed();
      else if (t.character === 'Fortune') for (let i = 0; i < r.fortuneCount; i++) this.summon(t, r.fortuneEnemy);
      // [PRTS] every Soldier tile of the field summons one after another: one line, 0.3 s between each soldier.
      else if (t.character === 'Camp') for (let i = 0; i < r.campCount; i++) this.line.push({ tile: t, enemy: r.campEnemy });
    }
  }
  /** True for a special character tile (only the Knife and the cards are deployed there). */
  special(row, col) { return this.tiles.get(key(row, col))?.special === true; }
  /** Anchor [PRTS]: the operator on a ground tile nearest to this tile is deployed anew on it. */
  anchor(tile) {
    const b = this.battle, far = u => Math.hypot(u.tileR - tile.row, u.tileC - tile.col);
    const u = b.allyUnits.filter(x => live(x) && x.kind === 'op' && x.ground && !x.mem.regularHostedBy).sort((m, n) => far(m) - far(n) || m.deploySeq - n.deploySeq)[0];
    if (!u || !b.moveRedeploy(u, tile.row, tile.col)) return null;
    b.fx?.('pulse', { x: tile.col, y: tile.row, kind: 'inkAnchor' });
    return u;
  }
  /** Highland: a Ridge on the tile, whoever walks there (a device can be put down under an enemy). [inference] */
  ridge(tile) {
    const b = this.battle, d = ridgeDefinition({ level: 1, skillLevel: 1 }), k = key(tile.row, tile.col);
    const u = b.spawnDevice(d.unitId, tile.row, tile.col, { name: d.name, hp: d.hp, def: d.def, res: d.res, blockCnt: d.block, blockRadiusSquare: d.blockRadiusSquare, obstacle: true });
    if (!u) return null;
    u.def = { ...u.def, profession: 'TRAP', immune: new Set(d.immune) }; u.base.tauntLevel = d.taunt; u.deploymentSlotCost = 0; u.markDirty();
    // Enemies' ranged attacks do not pick it; whoever it blocks still hits it. No healing.
    b.addBuff(u, { key: 'trap_tjggt[mark]', persist: true, flags: { targetFree: true, noHeal: true } });
    attachRangedPlatform(b, u, { onLost: guest => { b.removeBuff(guest, `ridge:highland:${u.id}`); b.kill(guest); } });
    b.on('deploy', ({ unit: guest }) => { if (guest.mem.regularHostedBy === u) b.addBuff(guest, { key: `ridge:highland:${u.id}`, flags: { noBlock: true } }); }, { owner: u });
    this.ridges.set(k, u);
    return u;
  }
  /** What a character summons appears on its tile and walks to the nearest objective. [inference] */
  summon(tile, enemy) {
    const b = this.battle, end = [...this.exits].sort((m, n) => Math.hypot(m[0] - tile.row, m[1] - tile.col) - Math.hypot(n[0] - tile.row, n[1] - tile.col))[0];
    const e = b.spawnEnemy(stageEnemyKey(this.rules, enemy), { pos: [tile.row, tile.col], countInTotal: false, tag: `stage-ink:${++this.summoned}`, ownerPlayerId: 'arkpedia',
      route: { start: [tile.row, tile.col], steps: [{ t: 'move', p: end }], end } });
    if (e) e.mem.inkSummon = tile.summonedAs ?? tile.character;
    return e;
  }
  tick(dt) {
    const b = this.battle, r = this.rule;
    if (b.finished) return;
    for (const p of [...this.pending]) { p.left -= dt; if (p.left <= 1e-9) { this.pending.splice(this.pending.indexOf(p), 1); this.print(); } }
    for (const m of [...this.marks]) { m.left -= dt; if (m.left <= 1e-9) { this.marks.splice(this.marks.indexOf(m), 1); this.leave(m); } }
    this.lineWait = Math.max(0, this.lineWait - dt);
    if (this.line.length && this.lineWait <= 1e-9) { const next = this.line.shift(); this.summon({ ...next.tile, summonedAs: 'Camp' }, next.enemy); this.lineWait = r.campInterval; }
    // The Trigger's own clock, one for the field: full, it waits for a unit, then fills the print's SP.
    this.trigger = Math.min(r.stampSp, this.trigger + dt);
    if (this.trigger + 1e-9 >= r.stampSp && this.triggered()) { this.trigger = 0; this.sp += r.triggerCharge; }
    this.sp += dt;
    if (this.sp + 1e-9 >= r.sp) { this.sp = 0; this.stamp(); }
  }
  /** For the HUD: how long until the stamps drop. */
  get status() { return this.rule ? `Stamp in ${Math.max(0, this.rule.sp - this.sp).toFixed(0)} s${this.held ? ` · holding ${NAMES[this.held]}` : ''}` : null; }
  tileName(row, col) { const c = this.character(row, col); return c ? NAMES[c] ?? c : null; }
}
