// SPDX-License-Identifier: GPL-3.0-or-later
import { alladyNativeReviewed } from './stage-allerdale.js';
import { carapaceNativeReviewed } from './stage-carapaces.js';
import { twigsNativeReviewed } from './stage-twigs.js';
import { powerArmorDeviceNativeReviewed } from './stage-power-armor.js';
import { magicCircuitNativeReviewed, resonatorNativeReviewed, fluxReflectorNativeReviewed } from './stage-magic-circuit.js';
import { altarSelectorReviewed } from './stage-altar.js';
import { mineNativeReviewed } from './stage-mines.js';
import { demolitionNativeReviewed } from './stage-demolition.js';
import { sceneryNativeReviewed } from './stage-scenery.js';
import { rewardDeviceNativeReviewed } from './stage-reward-devices.js';
import { gramophoneNativeReviewed } from './stage-gramophones.js';
import { flowGeneratorNativeReviewed } from './stage-flow-generators.js';
import { turretNativeReviewed } from './stage-turrets.js';
import { electricCoilNativeReviewed } from './stage-electric-coils.js';
import DEVICE_SOURCE from '../../data/arkpedia-device-source.json' with { type: 'json' };
import { manualDeviceNativeReviewed } from './stage-manual-devices.js';
import { capturableDeviceNativeReviewed } from './stage-capturable-devices.js';
import { shieldguardNativeReviewed } from './stage-shieldguard.js';
import { burdenbeastNativeReviewed } from './stage-burdenbeast.js';
import { bloodAltarNativeReviewed } from './stage-blood-altar.js';
import { bloodThroneNativeReviewed } from './stage-blood-throne.js';
import { lightOfGloryNativeReviewed } from './stage-light-of-glory.js';
import { charlesLynchNativeReviewed } from './stage-charles-lynch.js';
import { revenantCoreNativeReviewed, revenantGunNativeReviewed } from './stage-kindling-revenant.js';
import { weakeningNodeNativeReviewed } from './stage-weakening-node.js';
import { pollutedFacilityNativeReviewed, rockWallNativeReviewed, hiddenTunnelNativeReviewed } from './stage-mainline16-devices.js';
import { leakMarkerNativeReviewed } from './stage-mainline17-devices.js';
import { heatVentNativeReviewed } from './stage-heat-vent.js';
import { cartsNativeReviewed } from './stage-carts.js';
import { bombLoaderNativeReviewed } from './stage-bomb-loader.js';
import { frostsFriendNativeReviewed, oreFriendNativeReviewed } from './stage-r8-friendly-devices.js';
import { gasControllerNativeReviewed } from './stage-gas-controller.js';

// Reviewed stage devices. The source data only carries position and name; the
// device parameters live here with their source descriptions.
export const STAGE_DEVICES = Object.freeze({
  'Excrescent Carapace': Object.freeze({ keys: Object.freeze(['trap_156_dsshell']), carapace: true, staticLevelReview: true, maxLevel: 30 }),
  "'Twigs That Crave'": Object.freeze({keys:Object.freeze(['trap_086_larva']),twigs:true,scheduled:true,staticLevelReview:true,maxLevel:30}),
  'R-31 Heavy Power Armor': Object.freeze({keys:Object.freeze(['trap_075_bgarmn']),powerArmor:true,staticLevelReview:true,maxLevel:30}),
  'R-31a Heavy Power Armor': Object.freeze({keys:Object.freeze(['trap_076_bgarms']),powerArmor:true,staticLevelReview:true,maxLevel:30}),
  'R-11 Assault Power Armor': Object.freeze({keys:Object.freeze(['trap_077_rmtarmn']),powerArmor:true,staticLevelReview:true,maxLevel:30}),
  'R-11a Assault Power Armor': Object.freeze({keys:Object.freeze(['trap_078_rmtarms']),powerArmor:true,staticLevelReview:true,maxLevel:30}),
  'Mire Control': Object.freeze({ keys: Object.freeze(['trap_098_mire']), staticLevelReview: true, mire: true }),
  'Treasure Chest': Object.freeze({ keys: Object.freeze(['trap_757_skzbox']), reward: true,
    scheduled: true, staticLevelReview: true, maxLevel: 30 }),
  'Spines of Epoch': Object.freeze({ keys: Object.freeze(['trap_760_skztzs']), reward: true,
    scheduled: true, staticLevelReview: true, maxLevel: 30, skillIndices: Object.freeze([-1]), spawns: Object.freeze(['enemy_2088_skzdwz']) }),
  'Dying Fowlbeast': Object.freeze({ keys: Object.freeze(['trap_759_skzwyx']), reward: true,
    scheduled: true, staticLevelReview: true, maxLevel: 30 }),
  'Stagnant Contraption': Object.freeze({ keys: Object.freeze(['trap_758_skzmbx']), reward: true, mimic: true,
    scheduled: true, staticLevelReview: true, maxLevel: 30 }),
  'Idle Exquisicart': Object.freeze({ keys: Object.freeze(['trap_758_skzmbx']), reward: true, mimic: true,
    scheduled: true, staticLevelReview: true, maxLevel: 30 }),
  "L-7 'Whisperer'": Object.freeze({ keys: Object.freeze(['trap_063_magicturn']), magicCircuit: true, reflector: true, staticLevelReview: true, maxLevel: 30, skillIndices: Object.freeze([-1]) }),
  "'Resonator'": Object.freeze({ keys: Object.freeze(['trap_064_magiccircle']), magicCircuit: true, resonator: true, staticLevelReview: true, maxLevel: 30, skillIndices: Object.freeze([0]) }),
  "'Tuba'": Object.freeze({ keys: Object.freeze(['trap_062_magicstart']), magicCircuit: true, staticLevelReview: true, maxLevel: 30, skillIndices: Object.freeze([-1]) }),
  'Interference Mine': Object.freeze({ keys: Object.freeze(['trap_012_mine']), mine: true, staticLevelReview: true, maxLevel: 30 }),
  'Roadblock': Object.freeze({ keys: Object.freeze(['trap_001_crate']), scenery: true, staticLevelReview: true, maxLevel: 30 }),
  'Rubble': Object.freeze({ keys: Object.freeze(['trap_027_stone']), scenery: true, staticLevelReview: true, maxLevel: 30, skillIndices: Object.freeze([0, -1]) }),
  'Giant Mushroom': Object.freeze({ keys: Object.freeze(['trap_015_tree']), scenery: true, staticLevelReview: true, maxLevel: 30 }),
  "L-44 'Gramophone'": Object.freeze({ keys: Object.freeze(['trap_014_tower']), staticLevelReview: true, gramophone: true, skillLevels: Object.freeze([1, 2, 3]), tile: Object.freeze({ pass: 'FLY', build: 'NONE' }) }),
  'Originium Flow Generator': Object.freeze({ keys: Object.freeze(['trap_013_blower']), staticLevelReview: true, flowGenerator: true, skillLevels: Object.freeze([1, 2]) }),
  'Turret': Object.freeze({ keys: Object.freeze(['trap_007_ballis']), staticLevelReview: true, turret: true,
    tile: Object.freeze({ pass: 'FLY', build: 'NONE' }) }),
  'Mieszko Coil': Object.freeze({ keys: Object.freeze(['trap_019_electric']), staticLevelReview: true, electricCoil: true }),
  "'Gelato Stop'": Object.freeze({ keys: Object.freeze(['trap_057_wpnsts']), staticLevelReview: true,
    capturable: true, skillIndices: Object.freeze([0, 1]), dynamicTile: Object.freeze({ pass: 'FLY', build: 'NONE' }) }),
  'Imprisonment Device': Object.freeze({ keys: Object.freeze(['trap_025_prison']), staticLevelReview: true,
    manual: true, directional: true, maxLevel: 30, dynamicTile: Object.freeze({ pass: 'FLY', build: 'NONE' }) }),
  'Stun Generator': Object.freeze({ keys: Object.freeze(['trap_002_emp']), staticLevelReview: true,
    manual: true }),
  'Detector': Object.freeze({ keys: Object.freeze(['trap_005_sensor']), staticLevelReview: true,
    manual: true, tile: Object.freeze({ pass: 'FLY', build: 'NONE' }) }),
  'Command Terminal': Object.freeze({ keys: Object.freeze(['trap_008_farm']), staticLevelReview: true,
    manual: true, dynamicTile: Object.freeze({ pass: 'FLY', build: 'NONE' }) }),
  'Originium Ice Crystal': Object.freeze({
    keys: Object.freeze(['trap_010_frosts']), staticLevelReview: true,
    tile: Object.freeze({ pass: 'FLY', build: 'NONE' }),
    statusPulse: Object.freeze({ status: 'cold', duration: 10, spCost: 15, spPerSecond: 1, range: 'x-1' }),
  }),
  "FrostNova's Originium Ice Crystal": Object.freeze({
    keys: Object.freeze(['trap_022_frosts_friend']), staticLevelReview: true, frostsFriend: true,
    tile: Object.freeze({ pass: 'FLY', build: 'NONE' }),
    statusPulse: Object.freeze({ status: 'cold', duration: 10, spCost: 15, spPerSecond: 1, range: 'x-1', targetSide: 'enemy', ignoreTargetFree: false }),
  }),
  'EP14 Mechanics Controller': Object.freeze({
    // PRTS: every unit on an Originium pollution tile loses 80% natural SP
    // recovery and takes 50 True environment damage per second (skill 1).
    environment: Object.freeze({ damage: 50, spMul: 0.2, interval: 1 }),
  }),
  'Tattered Pillar': Object.freeze({ keys: Object.freeze(['trap_043_dupilr']), demolition: true, staticLevelReview: true, maxLevel: 30,
    // PRTS: 5000 HP, 12000 ATK, 0 DEF/RES. Only adjacent friendlies can damage it;
    // the first lethal hit leaves it at 1 HP and invulnerable for 2 s; the next
    // destroys it and collapses two tiles away from the damage source.
    unit: Object.freeze({ hp: 5000, atk: 12000, def: 0, res: 0, block: 0, dpMax: 0, dp: 0, obstacle: 'crate', pillar: true }),
  }),
  'Kite': Object.freeze({
    unit: Object.freeze({ hp: 6000, atk: 3000, def: 150, res: 0, block: 0, dpMax: 0, dp: 0, kite: true, range: 1.25, spCost: 7 }),
  }),
  'Custom Floating Platform': Object.freeze({
    unit: Object.freeze({ hp: 100, atk: 0, def: 0, res: 0, block: 0, dpMax: 0, dp: 0, platformDevice: true }),
  }),
  'Tide Controller': Object.freeze({
    keys: Object.freeze(['trap_042_tidectrl']),
    // Hidden static controller for Dossoles High Tide; the tide schedule and
    // erosion values live on the stage's `tide` record.
    unit: Object.freeze({ hp: 100, atk: 0, def: 0, res: 0, block: 0, dpMax: 0, dp: 0, tide: true }),
  }),
  'Static Roadblock': Object.freeze({
    // PRTS: 8000 HP / 200 DEF / 20 RES, enemy-faction obstacle; destroyed by
    // operators, no DP reward.
    unit: Object.freeze({ hp: 8000, def: 200, res: 20, block: 0, dpMax: 0, dp: 0, obstacle: 'crate', blocksEscort: true }),
  }),
  'Roadside Emergency Reserves': Object.freeze({
    // PRTS: enemy-faction, targetable, 8000 HP / 100 DEF, block 5; blocks the
    // route and restores 5 DP cap + 5 DP when defeated.
    unit: Object.freeze({ hp: 8000, def: 100, block: 5, dpMax: 5, dp: 5, obstacle: 'crate' }),
  }),
  "Allerdale's Guard": Object.freeze({
    // PRTS 阿勒黛的卫护 placed as hidden instances (11-19): a wave action or the Steam Knight S's checkpoint branch makes
    // one appear; skill index 0 is the barrier, 1 the protection-point mode (stage-allerdale.js). The card itself is
    // STAGE_TOKEN_UNITS.trap_087_allady.
    keys: Object.freeze(['trap_087_allady']), staticLevelReview: true, guard: true, activatable: true, skillIndices: Object.freeze([0, 1]),
  }),
  // Ideal City's Self-Driving Carts (stage-carts.js; runtime arkpedia-stage-carts.js). PRTS 自走车出发点: its button sends
  // a cart the way it faces. PRTS 自走车单行道 placed by a level: a cart passing over it turns its way. (The same device
  // as a card is STAGE_TOKEN_UNITS.trap_081_turngear.)
  'Self-Driving Cart Launchpoint': Object.freeze({ keys: Object.freeze(['trap_080_garage']), staticLevelReview: true, cartLaunchpoint: true, directional: true, maxLevel: 30 }),
  'Self-Driving Cart One-Way Road': Object.freeze({ keys: Object.freeze(['trap_081_turngear']), staticLevelReview: true, cartRoad: true, directional: true, maxLevel: 30 }),
  'Waste Heat Vent': Object.freeze({
    // PRTS 废热喷口: an enemy-side device operators charge by hitting it; full, it blows down its line for 10 s, hurting
    // both sides, slowing enemies and giving them Energy (stage-heat-vent.js; runtime arkpedia-stage-heat-vents.js).
    // Its skill level is its starting state. A hidden one is switched on by a wave action.
    keys: Object.freeze(['trap_124_eradio']), staticLevelReview: true, activatable: true, heatVent: true, directional: true, maxLevel: 30,
    skillLevels: Object.freeze([1, 2, 3, 4]),
  }),
  'Energy Aggregate': Object.freeze({
    // PRTS 能量聚合体: the Black Snake's summon. Hidden instances appear when his SummonFlame advances the level branch
    // (stage-flames.js; runtime arkpedia-stage-flames.js). Enemy-side and attackable; 25 s later it fires four fireballs.
    keys: Object.freeze(['trap_021_flame']), staticLevelReview: true, flame: true, skillLevels: Object.freeze([1, 2]),
  }),
  'Londinium Secondary Defense Artillery': Object.freeze({
    // PRTS: 1 meter/s, target = highest-Block visible ally (newest on a tie),
    // 3000 True damage to both sides in the 3x3 core plus 1x3 arms. The cost and starting
    // SP come from the original instance's skill level (stage-artillery.js); 120 is level 1.
    // Original instances are reviewed so that a hidden artillery stays off unless a rune enables it.
    keys: Object.freeze(['trap_058_gunctrl']), staticLevelReview: true, skillLevels: Object.freeze([1, 2, 3]),
    // A hidden artillery switched on by an ACTIVATE_PREDEFINED of its alias (AW-1 Challenge) stays off until then.
    activatable: true,
    artillery: Object.freeze({ damage: 3000, spCost: 120, spPerSecond: 1, area: 'artillery' }),
  }),
  'Shieldguard': Object.freeze({
    // PRTS 盾卫: an ally-side placed blocker (stage-shieldguard.js; runtime arkpedia-stage-shieldguards.js). A hidden
    // instance appears when a wave action names its alias (Integrated Strategies).
    keys: Object.freeze(['trap_024_npcsld']), staticLevelReview: true, shieldguard: true, activatable: true, maxLevel: 30,
  }),
  'Burdenbeast Traveler': Object.freeze({
    // PRTS 驮兽旅行家 (IS4): an ally-side placed blocker that recovers 2 DP every 5 s (stage-burdenbeast.js; runtime
    // arkpedia-stage-burdenbeasts.js). Hidden instances appear when an ACTIVATE_PREDEFINED wave action names their alias.
    keys: Object.freeze(['trap_764_skzshp']), staticLevelReview: true, burdenbeast: true, activatable: true, maxLevel: 30,
    skillIndices: Object.freeze([-1]),
  }),
  'Bloodcalling Altar': Object.freeze({
    // PRTS 唤血祭坛 (chapter 13): an enemy-side trap whose pulse turns Blood Amber into Bloodborn Spawn on its own branch
    // (stage-blood-altar.js; runtime arkpedia-stage-blood-altars.js).
    keys: Object.freeze(['trap_125_bonore']), staticLevelReview: true, bloodAltar: true, maxLevel: 30,
  }),
  'Throne of Blood': Object.freeze({
    // PRTS 沥血王座 (13-21): an enemy-side trap bound to Duq'arael, 'Regent's Crimson': Blood Amber, Blood Mist, his
    // revival and Blood Surge; a bomb destroys it and calls his second form (stage-blood-throne.js; runtime
    // arkpedia-stage-blood-throne.js).
    keys: Object.freeze(['trap_127_bldore']), staticLevelReview: true, bloodThrone: true, maxLevel: 30,
  }),
  'Light of Glory': Object.freeze({
    // PRTS 振奋荣光 (14-10, 14-12): an ally-side trap a wave action switches on; a circle spreading from it buffs operators,
    // slows enemies and clears Originium pollution (stage-light-of-glory.js; runtime arkpedia-stage-light-of-glory.js).
    keys: Object.freeze(['trap_164_lrsiege']), staticLevelReview: true, activatable: true, lightOfGlory: true, maxLevel: 30,
  }),
  'Charles Lynch': Object.freeze({
    // PRTS 查尔斯·林奇 (14-10): an ally-side blocker a wave action deploys; it bombards the 3x3 area two tiles ahead
    // (stage-charles-lynch.js; runtime arkpedia-stage-charles-lynch.js).
    keys: Object.freeze(['trap_158_lrsteam']), staticLevelReview: true, activatable: true, charlesLynch: true, maxLevel: 30,
  }),
  'Weakening Node': Object.freeze({
    // PRTS 弱化节点(装置) (chapter 15): an ally-side trap PRTS activates against operators, or the player first against
    // enemies (stage-weakening-node.js; runtime arkpedia-stage-weakening-nodes.js).
    keys: Object.freeze(['trap_227_mpweak']), staticLevelReview: true, weakeningNode: true, maxLevel: 1,
  }),
  // PRTS 冰镇饮料机(装置), 加热饮料机(装置) (15-3, 15-7, 15-11): the level places them hidden and a wave action switches
  // them on. The battle places the paired enemy as its fixed form (stage-prts-static-forms.js, reviewed at build time;
  // runtime placePrtsStatic in arkpedia-stage-prts-control.js).
  'Cold Drink Machine': Object.freeze({ keys: Object.freeze(['trap_229_mpcata']), staticLevelReview: true, activatable: true,
    prtsStatic: 'enemy_10074_mpcata', spawns: Object.freeze(['enemy_10074_mpcata']), maxLevel: 1, skillIndices: Object.freeze([-1]) }),
  'Hot Drink Machine': Object.freeze({ keys: Object.freeze(['trap_230_mpcatab']), staticLevelReview: true, activatable: true,
    prtsStatic: 'enemy_10074_mpcata_2', spawns: Object.freeze(['enemy_10074_mpcata_2']), maxLevel: 1, skillIndices: Object.freeze([-1]) }),
  // PRTS 活性态萨卡兹术师结晶(装置) (H15-3): seven level-placed crystals, switched on at 0 s like the drink machines.
  'Active Sarkaz Caster Crystal': Object.freeze({ keys: Object.freeze(['trap_234_mpmageb']), staticLevelReview: true, activatable: true,
    prtsStatic: 'enemy_10079_mpmage_2', spawns: Object.freeze(['enemy_10079_mpmage_2']), maxLevel: 1, skillIndices: Object.freeze([-1]) }),
  // Chapter 16 (stage-mainline16-devices.js; runtime arkpedia-stage-mainline16.js). PRTS 严重污染设施: pollutes the tiles
  // around it while it stands. PRTS 阻道岩壁: holds a tile until Miner Guerrillas break it. PRTS 隐蔽矿道: gathers Miner
  // Guerrillas along its own action of the level's branch; its skill switches them between waiting and setting out.
  // A hidden facility or tunnel is switched on by a wave action on its alias (16-13, 16-16); until then it is not on
  // the field.
  'Heavily Polluted Facility': Object.freeze({ keys: Object.freeze(['trap_271_fowstn']), staticLevelReview: true, pollutedFacility: true,
    mainline16: true, activatable: true, maxLevel: 1, skillIndices: Object.freeze([-1]) }),
  'Rock Wall': Object.freeze({ keys: Object.freeze(['trap_272_nomstn']), staticLevelReview: true, rockWall: true, mainline16: true,
    maxLevel: 1, skillIndices: Object.freeze([-1]) }),
  'Hidden Tunnel': Object.freeze({ keys: Object.freeze(['trap_270_spawnp']), staticLevelReview: true, hiddenTunnel: true, mainline16: true,
    activatable: true, maxLevel: 1, spawns: Object.freeze(['enemy_3010_mcreep']) }),
  // Chapter 17 (stage-mainline17-devices.js; runtime arkpedia-stage-mainline17.js). PRTS 泄漏标记: every 55 s it puts a
  // Leak Source on a random free ground tile.
  'Leak Marker': Object.freeze({ keys: Object.freeze(['trap_329_rift']), staticLevelReview: true, leakMarker: true, mainline17: true,
    maxLevel: 1, spawns: Object.freeze(['enemy_10211_murad']) }),
  'Torrent Beam Activator': Object.freeze({
    // PRTS 洪流束激发器 (14-18): the Kindling Revenant's enemy-side beam guns (stage-kindling-revenant.js; runtime
    // arkpedia-stage-kindling-revenant.js).
    keys: Object.freeze(['trap_160_lrlgun']), staticLevelReview: true, revenantGun: true, maxLevel: 1,
  }),
  'Core Amplifier': Object.freeze({
    // PRTS 核心增幅器 (14-18): the cores the first form dwells in; in the second form their manual skill pushes the gold
    // beams. Its level is its skill level; `branch_id` names the branch whose next phase runs when it is broken.
    keys: Object.freeze(['trap_159_lrcore']), staticLevelReview: true, revenantCore: true, maxLevel: 4,
    skillLevels: Object.freeze([1, 2, 3, 4]), spawns: Object.freeze(['enemy_1553_lrdead']),
  }),
  'Bomb Loading Point': Object.freeze({
    // PRTS 炸弹载荷点 (chapter 13): spend 10 DP to send an Anti-Witchcraft bomb along its own branch route, one at a time
    // (stage-bomb-loader.js; runtime arkpedia-stage-bomb-loaders.js).
    keys: Object.freeze(['trap_126_outset']), staticLevelReview: true, bombLoader: true, maxLevel: 30,
  }),
  'Originium Altar': Object.freeze({
    // PRTS 源石祭坛: auto-recovery/auto-trigger skill, initial 0, SP cost 7,
    // 500 True damage to allied and enemy characters in the 13-tile x-1 diamond, including
    // air and units normally untargetable; units immune to the pulse take none.
    keys: Object.freeze(['trap_011_ore']), altar: true,
    pulse: Object.freeze({ damage: 500, spCost: 7, spPerSecond: 1, range: 'x-1' }),
  }),
  "Patriot's Originium Altar": Object.freeze({
    // PRTS 爱国者的源石祭坛 (R8-6): ally-side auto-recovery/auto-trigger pulse,
    // initial 0, SP cost 15, 2,000 True damage to enemy characters in x-1, obeying _ignoreTargetFree: 0.
    keys: Object.freeze(['trap_023_ore_friend']), staticLevelReview: true, oreFriend: true,
    tile: Object.freeze({ pass: 'FLY', build: 'NONE' }),
    pulse: Object.freeze({ damage: 2000, spCost: 15, spPerSecond: 1, range: 'x-1', targetSide: 'enemy', ignoreTargetFree: false }),
  }),
  'Gas Controller': Object.freeze({
    // PRTS 毒雾塔控制 (Stationary Security Service LT-8): ally-side invincible trap whose global aura inflicts
    // True environment damage to selectable allied characters every 0.5 s, scaling with Danger Level.
    keys: Object.freeze(['trap_115_gasctrl']), staticLevelReview: true, gasController: true, maxLevel: 30,
  }),
});

export const SUPPORTED_STAGE_DEVICE_NAMES = Object.freeze(Object.keys(STAGE_DEVICES));

/** Display names are not identities: alternate devices may share a translation. */
export function stageDeviceSpec(device) {
  const spec = STAGE_DEVICES[device?.name];
  // A hidden Turret or Ice Crystal is accepted only when an activation branch switches it on (Faust's ballistae).
  if (!spec || spec.keys && !spec.keys.includes(device.key) || spec.staticLevelReview && !spec.scheduled && device.hidden !== false
    && !((spec.turret || (spec.statusPulse && !spec.frostsFriend) || spec.flame || spec.guard) && device.hidden === true && device.branchActivated === true && typeof device.alias === 'string'
      || spec.activatable && device.hidden === true && device.scheduledActivation === true && typeof device.alias === 'string'
      // A Loading Point a Bloodcalling Altar's ActiveOutset reveals on the Altar's tile.
      || spec.bombLoader && device.hidden === true && device.altarActivated === true && typeof device.alias === 'string')
    || spec.carapace && !carapaceNativeReviewed()
    || spec.twigs && !twigsNativeReviewed()
    || spec.powerArmor && !powerArmorDeviceNativeReviewed(device.key)
    || spec.reward && !rewardDeviceNativeReviewed(device.key)
    || spec.magicCircuit && !(spec.resonator ? resonatorNativeReviewed() : spec.reflector ? fluxReflectorNativeReviewed() : magicCircuitNativeReviewed())
    || spec.altar && !altarSelectorReviewed()
    || spec.frostsFriend && !frostsFriendNativeReviewed()
    || spec.oreFriend && !oreFriendNativeReviewed()
    || spec.mine && !mineNativeReviewed()
    || spec.demolition && !demolitionNativeReviewed()
    || spec.scenery && !sceneryNativeReviewed(device.key)
    || spec.manual && !manualDeviceNativeReviewed(device.key)
    || spec.capturable && !capturableDeviceNativeReviewed(device.key)
    || spec.gramophone && !gramophoneNativeReviewed()
    || spec.flowGenerator && !flowGeneratorNativeReviewed()
    || spec.turret && !turretNativeReviewed()
    || spec.guard && !alladyNativeReviewed()
    || spec.shieldguard && !shieldguardNativeReviewed()
    || spec.burdenbeast && !burdenbeastNativeReviewed()
    || spec.bloodAltar && !bloodAltarNativeReviewed()
    || spec.bloodThrone && !bloodThroneNativeReviewed()
    || spec.lightOfGlory && !lightOfGloryNativeReviewed()
    || spec.charlesLynch && !charlesLynchNativeReviewed()
    || spec.weakeningNode && !weakeningNodeNativeReviewed()
    || spec.pollutedFacility && !pollutedFacilityNativeReviewed()
    || spec.rockWall && !rockWallNativeReviewed()
    || spec.hiddenTunnel && !hiddenTunnelNativeReviewed()
    || spec.leakMarker && !leakMarkerNativeReviewed()
    || spec.heatVent && !heatVentNativeReviewed()
    || (spec.cartLaunchpoint || spec.cartRoad) && !cartsNativeReviewed()
    || spec.revenantGun && !revenantGunNativeReviewed()
    || spec.revenantCore && !revenantCoreNativeReviewed()
    || spec.bombLoader && !bombLoaderNativeReviewed()
    || spec.gasController && !gasControllerNativeReviewed()
    || spec.electricCoil && !electricCoilNativeReviewed()) return null;
  return spec;
}

/** Original x-1 grid (13 tiles), shared by altar and ice-crystal pulses. */
export function pulseTiles(row, col) {
  return DEVICE_SOURCE.ranges['x-1'].grids.map(p => [row + p.row, col + p.col]);
}

export { artilleryTiles } from './stage-device-geometry.js';

/** Deployable token behaviors the battle engine can execute. Stats come from data/arkpedia-deployable-tokens.json. */
export const STAGE_TOKEN_UNITS = Object.freeze({
  trap_161_lrcage: Object.freeze({ behavior: 'withered-altar', supplyCard: true, spawns: Object.freeze(['enemy_1421_lrchld']) }),
  trap_016_peon: Object.freeze({ behavior: 'mushroom-worker', supplyCard: true }),
  trap_012_mine: Object.freeze({ behavior: 'interference-mine', supplyCard: true }),
  trap_045_dublst: Object.freeze({ behavior: 'demolition', supplyCard: true }),
  trap_006_antidr: Object.freeze({ behavior: 'range-supply', supplyCard: true }),
  trap_009_battery: Object.freeze({ behavior: 'range-supply', supplyCard: true }),
  trap_019_electric: Object.freeze({ behavior: 'electric-coil', supplyCard: true }),
  trap_018_bomb: Object.freeze({ behavior: 'stun-pulse', supplyCard: true }),
  trap_001_crate: Object.freeze({ behavior: 'roadblock', obstacle: 'crate', supplyCard: true }),
  trap_087_allady: Object.freeze({ behavior: 'barrier' }),
  // One-way Traffic (stage-carts.js): on a ground tile, with a facing; nothing walks around it.
  trap_081_turngear: Object.freeze({ behavior: 'cart-road', obstacle: false, groundBuildOnly: true }),
  trap_040_canoe: Object.freeze({ behavior: 'platform', water: true, platform: true }),
  // The ink event's Writing Knife and character cards (stage-ink-cards.js; runtime arkpedia-stage-ink.js). Neither is a
  // body on the field: the Knife goes where a Ridge stands, so the printing keeps them as marks on their tiles.
  trap_286_tjgsd: Object.freeze({ behavior: 'ink-knife', obstacle: false }),
  ...Object.fromEntries(['trap_289_zicai', 'trap_290_zishi', 'trap_291_zibin', 'trap_292_zishan', 'trap_294_ziyou', 'trap_295_ziyin'].map(id => [id, Object.freeze({ behavior: 'ink-card', obstacle: false })])),
});
