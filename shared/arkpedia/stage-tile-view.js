// SPDX-License-Identifier: GPL-3.0-or-later
import TILE_SOURCE from '../../data/arkpedia-tile-source.json' with { type: 'json' };

/** Tiles that are terrain and nothing else: the board's own colours say what they are. */
export const PLAIN_TILES = new Set(['tile_forbidden', 'tile_start', 'tile_end', 'tile_road', 'tile_floor', 'tile_wall',
  'tile_flystart', 'tile_empty', 'tile_ftstart', 'tile_end_cooperate']);
const WATER_TILES = ['tile_deepsea', 'tile_codpsea', 'tile_deepwater', 'tile_xbdpsea'];

/** What a special tile does to the units on it, by the colour it is marked with. */
export const TILE_TONES = Object.freeze({ hazard: '#d2603f', aid: '#52b47e', route: '#dcaa45', rule: '#7aa6dc' });
const TONE_KEYS = {
  hazard: ['tile_toxic', 'tile_toxicroad', 'tile_toxicwall', 'tile_toxichill', 'tile_infection', 'tile_volcano',
    'tile_volspread', 'tile_volcano_strife', 'tile_corrosion', 'tile_defbreak', 'tile_hole', 'tile_mire', 'tile_poison',
    'tile_icestr', 'tile_icetur_lb', 'tile_icetur_lt', 'tile_icetur_rb', 'tile_icetur_rt', 'tile_steam',
    'tile_quicksand', 'tile_deepsea'],
  aid: ['tile_healing', 'tile_defup', 'tile_gazebo', 'tile_bigforce', 'tile_grass', 'tile_reed', 'tile_reedw',
    'tile_smog', 'tile_rcm_crate', 'tile_rcm_operator', 'tile_passable_wall'],
  route: ['tile_telin', 'tile_telout', 'tile_fence', 'tile_fence_bound', 'tile_woodrd', 'tile_stairs', 'tile_green',
    'tile_mpprts_enemy_born'],
};
const TONE_BY_KEY = new Map(Object.entries(TONE_KEYS).flatMap(([tone, keys]) => keys.map(key => [key, tone])));

/** The surface colour of each kind of tile. A closed tile takes no operator. */
export const TILE_COLORS = Object.freeze({
  entry: '#aa4b40', goal: '#377787', water: '#1d506b',
  ground: '#3a4c52', raised: '#5f6d72',
  'ground-closed': '#222c32', 'raised-closed': '#2c373c', void: '#141d22',
});

/** Reader-facing wording of the tile kinds, kept together. */
export const TILE_TEXT = Object.freeze({
  airEntry: 'Air entry', entry: 'Enemy entry', goal: 'Defence objective', water: 'Deep water',
  raised: 'Raised tile', ground: 'Ground tile',
  kinds: Object.freeze({
    ground: 'Ground: melee operators',
    raised: 'High ground: ranged operators',
    'ground-closed': 'Passable, no deployment',
  }),
});

/**
 * The game's own name and description of a special tile, or null for plain
 * terrain and for a tile the table does not describe.
 */
export function stageTileFeature(tile = {}) {
  const info = PLAIN_TILES.has(tile.key) ? null : TILE_SOURCE.tiles[tile.key];
  if (!info) return null;
  const tone = TONE_BY_KEY.get(tile.key) ?? 'rule';
  return { key: tile.key, name: info.name, description: info.description, tone, color: TILE_TONES[tone] };
}

/** Legend numbers are local to a stage. Presentation follows semantic fields,
 * just like deployment/pathing, so arbitrary source palette ordering is safe. */
export function stageTileView(tile = {}) {
  const height = tile.height === 'high' ? .38 : 0;
  const water = WATER_TILES.includes(tile.key);
  const airborne = tile.key === 'tile_flystart';
  const entry = tile.key === 'tile_start' || airborne, goal = tile.key === 'tile_end';
  const buildable = ['melee', 'ranged', 'all', 'any'].includes(tile.deployable);
  // Deployment decides the look, not the tile's name: a "road" a stage closes is drawn closed.
  const kind = entry ? 'entry' : goal ? 'goal' : water ? 'water'
    : buildable ? (height ? 'raised' : 'ground')
    : height ? 'raised-closed' : tile.walkable ? 'ground-closed' : 'void';
  return {
    height,
    kind,
    color: TILE_COLORS[kind],
    label: airborne ? TILE_TEXT.airEntry : entry ? TILE_TEXT.entry : goal ? TILE_TEXT.goal : water ? TILE_TEXT.water
      : height ? TILE_TEXT.raised : TILE_TEXT.ground,
    focusable: buildable || water,
    feature: stageTileFeature(tile),
  };
}
