// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17's boss system `env_v073_mainline17_boss_ctrl`: the firewalls of AMa-10, its two Isomers and the last boss.
// Its serialized data is configuration only (per boss: the wall's shape, how long a hole stays and how many strikes
// break it). The rules themselves are compiled code, so they are taken from PRTS (the bosses' pages) and marked
// [PRTS] below; the simulator's own readings are marked [inference]. Runtime: arkpedia-stage-mainline17.js.
//
// A firewall [PRTS]:
// - AMa-10 and the Isomers: around the boss's eight tiles (range `x-4`), one wall on each of the four sides.
// - Tiles inside it cannot be deployed on.
// - Physical or Arts damage that has a source is cut to 10% when a wall lies between the source and the boss.
// - When the players remove a Leak Source (by holding it), a hole shows on one side for `vulnerabilityButtonDuration`
//   (5) s; struck `vulnerabilityRequiredClickCount` (3) times it breaks that side: its three tiles can be deployed on
//   and nothing is cut through it.
// Readings [inference]:
// - "Between": a source on the boss's tile or one of the eight around it is inside, and nothing is cut. From outside,
//   the side is the one the straight line from the source to the boss comes in through. On an exact diagonal both
//   sides at that corner count: the cut stands unless both are broken.
// - A tile of the ring can be deployed on once any side it belongs to is broken (a corner belongs to two).
// - With several bosses standing, each gets a hole: on its unbroken side nearest to the Leak Source that was removed.
import environments from '../../data/arkpedia-environment-native-source.json' with { type: 'json' };

export const MAINLINE17_BOSS_SYSTEM = 'env_v073_mainline17_boss_ctrl';
export const FIREWALL_BOSSES = Object.freeze(['enemy_1590_muama', 'enemy_1591_mutwin', 'enemy_1591_mutwin_2']);
export const LAST_BOSS = 'enemy_1593_musnake';
export const FIREWALL_SIDES = Object.freeze(['top', 'bottom', 'left', 'right']);
const BOSS_UI = 'mainline17_battle_ui_plugin_boss';

export function mainline17BossNativeReviewed(e = environments) {
  const rows = (e.envSystems?.[MAINLINE17_BOSS_SYSTEM] ?? []).map(r => r.data), [system, config] = rows, walls = config?._bossFirewallEffectConfigs ?? [];
  const ring = id => walls.find(w => w.bossId === id);
  return rows.length === 2 && system?._sideType === 2 && walls.length === 4 && config._bossIdForStory === LAST_BOSS
    && FIREWALL_BOSSES.every(id => ring(id)?.firewallRangeId === 'x-4' && ring(id).vulnerabilityButtonDuration === 5 && ring(id).vulnerabilityRequiredClickCount === 3)
    && ring(LAST_BOSS)?.firewallWidth === 7 && ring(LAST_BOSS).firewallHeight === 4 && ring(LAST_BOSS).vulnerabilityButtonDuration === 5
    && ring(LAST_BOSS).vulnerabilityRequiredClickCount === 3;
}

/** What the runtime needs of a boss's wall: the hole's time and strikes. The ring is the eight tiles around it; the last
 * boss's wall is a rectangle `width` by `height` centred on it, the size of its hit area. */
export function firewallDefinition(bossId) {
  if (!mainline17BossNativeReviewed() || ![...FIREWALL_BOSSES, LAST_BOSS].includes(bossId)) throw Error(`Unsupported firewall boss: ${bossId}`);
  return { holeSeconds: 5, strikes: 3, cut: .1, ...(bossId === LAST_BOSS ? { width: 7, height: 4 } : {}) };
}

const BOSS_CAMERA = 'mainline_17_camera_move_plugin', BOSS_STORY = 'obt/tutorial/level/main_17_17_AVG';
const named = (x, key, value) => x?.key === key && x.valueStr === value && x.value === 0;
/** The level's rule, in one of two forms: the boss interface alone (H17-4), or with the view's move to a second area
 * and the story played at the end (17-18). The story is not played here. */
export function compileMainline17BossRule(rune) {
  const bb = rune?.blackboard ?? [];
  if (!mainline17BossNativeReviewed() || !named(bb[0], 'key', MAINLINE17_BOSS_SYSTEM)) throw Error('Unsupported chapter 17 boss rule');
  if (bb.length === 2 && named(bb[1], 'ui_plugin_name', BOSS_UI)) return true;
  if (mainline17BossRoom(rune)) return true;
  throw Error('Unsupported chapter 17 boss rule');
}
/** True for the form with a second area (17-18). */
export function mainline17BossRoom(rune) {
  const bb = rune?.blackboard ?? [];
  return bb.length === 4 && named(bb[0], 'key', MAINLINE17_BOSS_SYSTEM) && named(bb[1], 'camera_plugin_name', BOSS_CAMERA)
    && named(bb[2], 'ui_plugin_name', BOSS_UI) && named(bb[3], 'story', BOSS_STORY);
}
/** Where the view goes, as the Isomers of 17-18 carry it (`DamageResistance.boss_room`). Read by the game's camera
 * only; the board here shows both areas at once. */
export const BOSS_ROOM_VIEW = '(0,10,0)';

/** The sides of a wall `{ x0, x1, y0, y1 }` that the straight line from a source at (y, x) to a point (ay, ax) inside
 * it comes in through; null for a source inside it; two sides through a corner. Rows grow upward on the board: `top`
 * is the higher row. [inference: "between" is read along that line] */
export function wallSidesThrough(rect, ay, ax, y, x) {
  const eps = 1e-9;
  if (x >= rect.x0 - eps && x <= rect.x1 + eps && y >= rect.y0 - eps && y <= rect.y1 + eps) return null;
  const crossed = [];
  if (y > rect.y1 + eps) crossed.push(['top', (rect.y1 - y) / (ay - y)]);
  if (y < rect.y0 - eps) crossed.push(['bottom', (rect.y0 - y) / (ay - y)]);
  if (x > rect.x1 + eps) crossed.push(['right', (rect.x1 - x) / (ax - x)]);
  if (x < rect.x0 - eps) crossed.push(['left', (rect.x0 - x) / (ax - x)]);
  // The line is inside once it has passed the last of the edges it starts beyond.
  const last = Math.max(...crossed.map(c => c[1]));
  return crossed.filter(c => Math.abs(c[1] - last) < 1e-9).map(c => c[0]);
}
/** The same for the ring around (row, col): the square one and a half tiles to each side of the boss. */
export function firewallSidesFrom(row, col, y, x) {
  return wallSidesThrough({ x0: col - 1.5, x1: col + 1.5, y0: row - 1.5, y1: row + 1.5 }, row, col, y, x);
}
/** The middle of a side of a wall, as [row, col]: where its hole shows. */
export function wallSideCentre(rect, side) {
  const y = (rect.y0 + rect.y1) / 2, x = (rect.x0 + rect.x1) / 2;
  return side === 'top' ? [rect.y1, x] : side === 'bottom' ? [rect.y0, x] : side === 'left' ? [y, rect.x0] : [y, rect.x1];
}
/** The three tiles of a side of the ring around (row, col). */
export function firewallSideTiles(row, col, side) {
  return [-1, 0, 1].map(k => side === 'top' ? [row + 1, col + k] : side === 'bottom' ? [row - 1, col + k] : side === 'left' ? [row + k, col - 1] : [row + k, col + 1]);
}
