// SPDX-License-Identifier: GPL-3.0-or-later
// The movable-type printing of the ink event (PRTS 辞岁行, stages TA): the system
// `env_037_act49side_print_manager` and its character tiles `tile_character` / `tile_characterf` (PRTS 字格).
// Runtime: server/sim/content/arkpedia-stage-ink.js.
//
// The system's serialized data is configuration only: which tile and which rune keys it reads, what each character
// summons, and who can stop a print. Its rules are compiled code, so they are taken from PRTS (the event page, the
// tile's page and the units' pages) and marked [PRTS]; the simulator's own readings are marked [inference].
//
// - A character tile is low ground a melee unit can be deployed on and everything can cross. The level gives each one
//   a character (`zi_tile_type`), or none (`Empty`).
// - The stamp [PRTS, the levels' pages]: the system gains 1 SP a second from `print_initial_sp`; at `print_sp` the stamps
//   drop on every character tile, bottom row first and then leftmost column. A unit of the players' side standing on
//   one takes `print_dmg_to_ally` True damage; a neutral or enemy unit takes `print_dmg_to_enemy`. Then, 0.3 s later
//   (`_printFuncDelay`), each tile's character is printed and takes effect.
// - Characters built so far:
//   - `Fortune` (PRTS 财): one `enemy_3012_tjgcb`, a friendly unit that walks to an objective and gives DP there.
//   - `Camp` (PRTS 兵): `camp_tile_summon_cnt` (2) of the rune's `camp_tile_summon_enemy_id`. Every Soldier tile of the
//     field summons one after another, in the tiles' order, 0.3 s between each soldier.
//   - `Trigger` (PRTS 印): being printed does nothing. While a unit that is no device stands on it and its own clock
//     is full (`char_yin_initial_sp` of `char_yin_sp`, 1 SP a second, one clock for the whole field), the print's SP
//     is filled (`_charYinChargeValue` 999): the stamps drop at once and the print's clock starts again.
//   - `Food` (PRTS 食): one `enemy_3013_tjglb`, a friendly unit that gives an operator near it SP.
//   - `Highland` (PRTS 山): a Ridge `trap_285_tjggt` is put on the tile (reviewed in stage-ink-ridge.js, compiled into
//     the device runtime as `ridgeDefinition`). The Ridge is a device of
//     the players' side with block 5 that enemies must break to pass (an obstacle with the obstacle's move cost); a
//     ranged operator can be deployed on top of it and is on high ground there, without blocking
//     (`highland_common[block]`). Enemies' ranged attacks do not pick it, it cannot be healed, and when it goes the
//     operator on it dies [PRTS]. While it stands its tile is no character tile at all: not stamped, not printed,
//     and not joined to the tiles around it [PRTS].
//   - `Anchor` (PRTS 友): the operator on a ground tile who is nearest to the tile is deployed anew on it [PRTS].
// - What stops a print [PRTS]: an operator or summon of the players' side (no device), or a 拔山
//   (`_enemyAbleToBlockPrintingKeys`), standing on a character tile stops the characters of that tile and of every
//   character tile joined to it (up, down, left, right) from being printed. The damage still falls.
// - A writer changes an empty tile's character during the battle: 挟潮 to `Camp`, 扶潮 to `Anchor` (enemy-ink-features.js).
// - A thief (云中墨贼) empties the tile it hovers over (enemy-ink-features.js).
// - Two characters exist only during a battle: `Pure` (PRTS 占: a 浪里玄条 is diving into the tile) and `Carp` (PRTS 鱼:
//   it is in the tile). Neither is printed to any effect but on the fish itself: a printed `Carp` tile throws its fish
//   out. Neither can be taken; the Knife on a `Carp` tile kills the fish [PRTS].
// - The Writing Knife takes a tile's character into the hand as a card, and the card writes it on an empty tile
//   (stage-ink-cards.js). A special tile (`tile_characterf`) takes only the Knife and the cards [PRTS].
// Readings [inference]:
// - What a character summons appears on that tile and walks to the nearest objective.
// - A summoned unit is not counted among the level's enemies.
// - The characters take effect 0.3 s after the stamp, if nothing stops them at that later moment.
// - The print puts a Ridge at level 1 (4,000 HP), also under an enemy that stands on the tile. A tile that still has
//   its Ridge gets no second one.
// - A friendly walker that meets a Ridge waits behind it like anything that walks.
// - Anchor: the move is the game's 【移动】 (the operator keeps HP, buffs and skill, and counts as newly deployed); the
//   nearest is by straight distance, the earlier deployed first; the character stays on the tile.
// - The Trigger's clock stops at full and waits for a unit; a friendly walker sets it off like any other unit.
import environments from '../../data/arkpedia-environment-native-source.json' with { type: 'json' };

export const INK_SYSTEM = 'env_037_act49side_print_manager';
export const CHARACTER_TILES = Object.freeze(['tile_character', 'tile_characterf']);
export const INK_FRIEND = 'enemy_3012_tjgcb';
export const INK_COOK = 'enemy_3013_tjglb';
export const INK_SOLDIERS = Object.freeze(['enemy_10164_tjgxb', 'enemy_10164_tjgxb_2']);
export const PRINT_BLOCKERS = Object.freeze(['enemy_10166_tjgdlb', 'enemy_10166_tjgdlb_2']);
/** The characters a level may write on its tiles, as far as they are built. */
export const INK_CHARACTERS = Object.freeze(['Empty', 'Fortune', 'Camp', 'Trigger', 'Food', 'Highland', 'Anchor']);
export const INK_RIDGE = 'trap_285_tjggt';
export const INK_KNIFE = 'trap_286_tjgsd';
/** The character each card writes, and so the card a character is taken as. */
export const INK_CARD_OF = Object.freeze({ Fortune: 'trap_289_zicai', Food: 'trap_290_zishi', Camp: 'trap_291_zibin', Highland: 'trap_292_zishan', Anchor: 'trap_294_ziyou', Trigger: 'trap_295_ziyin' });
/** 挟潮: writes `Camp` on an empty tile. */
export const INK_WRITERS = Object.freeze(['enemy_10167_tjgsfj', 'enemy_10167_tjgsfj_2']);
/** 扶潮: writes `Anchor` on an empty tile that is not a special one. */
export const INK_SCRIBES = Object.freeze(['enemy_10173_tjgbsf', 'enemy_10173_tjgbsf_2']);
/** 云中墨贼: takes the character of the first tile with one that it flies over. */
export const INK_THIEVES = Object.freeze(['enemy_10169_tjgtsz', 'enemy_10169_tjgtsz_2']);
/** 浪里玄条: swims between empty character tiles as the character 鱼. */
export const INK_FISH = Object.freeze(['enemy_10168_tjgly', 'enemy_10168_tjgly_2']);
/** Enemies whose part in the printing is built (enemy-ink-features.js). */
export const INK_ENEMIES = Object.freeze([...INK_SOLDIERS, 'enemy_10165_tjggb', 'enemy_10165_tjggb_2', ...PRINT_BLOCKERS, INK_FRIEND, ...INK_WRITERS, INK_COOK, ...INK_SCRIBES, ...INK_THIEVES, ...INK_FISH]);
const UI = ['act49side_battle_ui_plugin'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function inkNativeReviewed(e = environments) {
  const rows = (e.envSystems?.[INK_SYSTEM] ?? []).map(r => r.data), [system, c] = rows;
  return rows.length === 2 && system?._sideType === 1 && c?._printFuncDelay === Math.fround(.3)
    && c._characterTileKey === 'tile_character' && c._characterTileTypeKey === 'zi_tile_type'
    && same([c._printDmgToEnemyKey, c._printDmgToAllyKey, c._printSpKey, c._printInitialSpKey], ['print_dmg_to_enemy', 'print_dmg_to_ally', 'print_sp', 'print_initial_sp'])
    && same(c._enemyAbleToBlockPrintingKeys, PRINT_BLOCKERS) && same(c._entityAbleToBlockPrintDmgKeys, ['trap_285_tjggt', 'trap_287_baizi'])
    && c._enemyCampTileRuneKey === 'camp_tile_summon_enemy_id' && c._enemyCampTileKey === INK_SOLDIERS[0] && c._enemyCampTileSummonCountKey === 'camp_tile_summon_cnt'
    && c._enemyCampTileSummonCount === 2 && c._enemyCampTileSummonInterval === Math.fround(.3)
    && c._enemyFortuneTileKey === INK_FRIEND && c._enemyFortuneTileSummonCountKey === 'fortune_tile_summon_cnt' && c._enemyFortuneTileSummonCount === 1
    && c._enemyFoodTileKey === INK_COOK && c._enemyFoodTileSummonCountKey === 'food_tile_summon_cnt' && c._enemyFoodTileSummonCount === 1 && c._trapHighlandKey === INK_RIDGE
    && c._charYinInitialSPKey === 'char_yin_initial_sp' && c._charYinSPKey === 'char_yin_sp' && c._charYinChargeValueKey === 'char_yin_charge_value' && c._charYinChargeValue === 999;
}

/** The level's rune: the stamp's clock and damage, the soldier a `Camp` tile summons, and the Stamp character's own
 * clock. Exactly these keys, as every level of the event writes them, and the Contingency Contract level's three more. */
export function compileInkRule(rune, assign = {}) {
  const [id, ...rest] = rune?.blackboard ?? [], at = Object.fromEntries(rest.map(x => [x.key, x]));
  const keys = ['ui_plugin_name', 'print_initial_sp', 'print_sp', 'print_dmg_to_enemy', 'print_dmg_to_ally', 'camp_tile_summon_enemy_id', 'char_yin_initial_sp', 'char_yin_sp'];
  const number = k => (at[k].valueStr == null || at[k].valueStr === '') && Number.isFinite(at[k].value) ? at[k].value : NaN;
  // The Contingency Contract level writes three more keys after these: the name its contracts call the rule by, the
  // Soldier tiles' count (the system's `_enemyCampTileSummonCountKey`), and a mark that is a comment. [inference: the
  // last one changes nothing.]
  const extra = rest.slice(keys.length).map(x => x.key), EXTRA = ['rune_alias', 'camp_tile_summon_cnt', 'crisis_v2_comment'];
  const extraOk = !extra.length || same(extra, EXTRA) && at.rune_alias.valueStr === 'env_rune' && at.rune_alias.value === 0
    && at.camp_tile_summon_cnt.valueStr == null && Number.isSafeInteger(at.camp_tile_summon_cnt.value) && at.camp_tile_summon_cnt.value >= 1 && at.camp_tile_summon_cnt.value <= 9
    && at.crisis_v2_comment.valueStr == null && at.crisis_v2_comment.value === 1;
  if (!inkNativeReviewed() || id?.key !== 'key' || id.valueStr !== INK_SYSTEM || id.value !== 0 || !same(rest.slice(0, keys.length).map(x => x.key), keys) || !extraOk
    || !UI.includes(at.ui_plugin_name.valueStr) || at.ui_plugin_name.value !== 0 || !INK_SOLDIERS.includes(at.camp_tile_summon_enemy_id.valueStr) || at.camp_tile_summon_enemy_id.value !== 0)
    throw Error('Unsupported ink printing rule');
  const out = { initialSp: number('print_initial_sp'), sp: number('print_sp'), enemyDamage: number('print_dmg_to_enemy'), allyDamage: number('print_dmg_to_ally'),
    campEnemy: at.camp_tile_summon_enemy_id.valueStr, campCount: assign.camp_tile_summon_cnt ?? (extra.length ? at.camp_tile_summon_cnt.value : 2), campInterval: .3, fortuneEnemy: INK_FRIEND, fortuneCount: 1, foodEnemy: INK_COOK, foodCount: 1, delay: .3,
    stampInitialSp: number('char_yin_initial_sp'), stampSp: number('char_yin_sp'), triggerCharge: 999 };
  // A contract's assignments (stage-rules.js): another Soldier count, and 浪里玄条 kept from the Knife.
  if (Object.keys(assign).some(k => !['camp_tile_summon_cnt', 'forbid_carp_being_erased'].includes(k)) || assign.forbid_carp_being_erased != null && assign.forbid_carp_being_erased !== 1
    || !(out.campCount >= 1 && out.campCount <= 9)) throw Error('Unsupported ink printing rule');
  if (assign.forbid_carp_being_erased === 1) out.carpKept = true;
  if (!(out.sp > 0 && out.initialSp >= 0 && out.initialSp < out.sp && out.enemyDamage > 0 && out.allyDamage > 0 && out.stampSp > 0 && out.stampInitialSp >= 0))
    throw Error('Unsupported ink printing rule');
  return out;
}

/** True when everything in the original level that takes part in the printing is built: only the built characters on
 * its tiles, only the built enemies of the event, no card handed out but the Writing Knife, no placed device, and no
 * branch but a contract's. */
export function inkSupported(level) {
  const tiles = (level.mapData?.tiles ?? []).filter(t => CHARACTER_TILES.includes(t.tileKey));
  const typed = t => { const bb = t.blackboard ?? []; return bb.length === 1 && bb[0].key === 'zi_tile_type' && bb[0].value === 0 && INK_CHARACTERS.includes(bb[0].valueStr); };
  const shaped = t => t.heightType === 'LOWLAND' && t.buildableType === 'MELEE' && t.passableMask === 'ALL' && !(t.effects ?? []).length;
  const cards = [level.predefines, level.hardPredefines].flatMap(x => x?.tokenCards ?? []), insts = [level.predefines, level.hardPredefines].flatMap(x => x?.tokenInsts ?? []);
  const ids = (level.enemyDbRefs ?? []).map(r => r.id).filter(id => /tjg/.test(id));
  return tiles.length > 0 && tiles.every(t => typed(t) && shaped(t))
    // A card with no copies (the Ridge every level lists; a character card until the Knife takes its character) is not
    // in the hand. The one card a level hands out is the Writing Knife.
    && cards.every(c => c.initialCnt === 0 || c.initialCnt === 1 && c.inst?.characterKey === INK_KNIFE && c.hidden !== true) && !insts.length
    // No branch, or the Contingency Contract level's one (a contract's; inkContractBranch).
    && (!Object.keys(level.branches ?? {}).length || inkContractBranch(level))
    // (A record a level rewrites is checked like any other enemy's: stage-enemy-talents.js.)
    && ids.every(id => INK_ENEMIES.includes(id));
}

/** Ink-Stained Archive's branch `cai_fish`: one 浪里玄条. Nothing in the level or the system runs it; the contract
 * `char_tile_summon_1` names it (a buff on each 饷事 that moves the branch on at the exit: stage-rules.js
 * `inkExitBranch`). Without that contract it never runs. */
export const INK_CONTRACT_BRANCH = 'cai_fish';
export function inkContractBranch(level) {
  const names = Object.keys(level?.branches ?? {}), phases = level?.branches?.[INK_CONTRACT_BRANCH]?.phases, actions = phases?.[0]?.actions;
  return names.length === 1 && names[0] === INK_CONTRACT_BRANCH && phases.length === 1 && actions?.length === 1
    && ['SPAWN', 0].includes(actions[0].actionType) && INK_FISH.includes(actions[0].key) && actions[0].count === 1 && actions[0].managedByScheduler === false
    && !actions[0].hiddenGroup && !actions[0].randomSpawnGroupKey && Number.isSafeInteger(actions[0].routeIndex) && !!level.extraRoutes?.[actions[0].routeIndex]
    && (level.runes ?? []).some(r => r.key === 'env_system_new' && r.blackboard?.[0]?.valueStr === INK_SYSTEM);
}

/** The character tiles of a compiled stage's geometry, as { row, col, character, special }. */
export function inkTiles(geometry) {
  const out = [];
  for (const [row, cells] of (geometry?.tileGrid ?? []).entries()) for (const [col, type] of cells.entries()) {
    const tile = geometry.tileLegend[type];
    if (!CHARACTER_TILES.includes(tile?.key)) continue;
    const character = tile.blackboard?.zi_tile_type;
    if (!INK_CHARACTERS.includes(character)) throw Error(`Unsupported character tile: ${character}`);
    out.push({ row, col, character, special: tile.key === 'tile_characterf' });
  }
  return out;
}

/** The enemies the stage's characters can summon: their records must be in the stage. A writer among the stage's
 * enemies can make a Soldier tile where the level wrote none. */
export function inkSummons(rule, geometry, enemies = []) {
  const written = new Set(inkTiles(geometry).map(t => t.character));
  return [...(written.has('Fortune') ? [rule.fortuneEnemy] : []), ...(written.has('Food') ? [rule.foodEnemy] : []), ...(written.has('Camp') || enemies.some(id => INK_WRITERS.includes(id)) ? [rule.campEnemy] : [])];
}
