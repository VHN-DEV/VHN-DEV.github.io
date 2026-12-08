// SPDX-License-Identifier: GPL-3.0-or-later
import { SIGHT_SYSTEM, sightNativeReviewed } from './stage-sight.js';
import { REVENANT_SYSTEM, compileRevenantBeamRule } from './stage-kindling-revenant-beams.js';
import { PRTS_CONTROL_SYSTEM, compilePrtsControlRule } from './stage-prts-control.js';
import { PROFESSION_BITS, BUILDABLE_BITS, cardRuleMask } from './stage-card-rules.js';
import { nativeStageRuleReviewed, STAGE_DYNAMIC_ABILITIES } from './stage-native-rules.js';
/** One enemy's contract buffs: the enemies each may name, its parameters, and the rule it becomes (by enemy). */
const WEALTH_FROGS = Object.freeze(['enemy_10058_cjfrog', 'enemy_10058_cjfrog_2']);
const ENEMY_RULES = Object.freeze({
  enemy_add_block_volume: { rule: 'enemyBlockVolume', keys: ['block_volume'], valid: b => Number.isSafeInteger(b.block_volume) && b.block_volume > 0, make: b => b.block_volume },
  enemy_status_resistance: { rule: 'enemyStatusResistance', keys: [''], valid: () => true, make: () => true },
  crisisv2_05_tjgtsz_check_erase_mode: { rule: 'inkThiefAfterSteal', ink: true, enemies: INK_THIEVES, keys: ['atk', 'ABILITY_RANGE_FORWARD_EXTEND,atk'],
    valid: b => pos(b.atk) && (b.ABILITY_RANGE_FORWARD_EXTEND == null || pos(b.ABILITY_RANGE_FORWARD_EXTEND)), make: b => ({ atk: b.atk, range: b.ABILITY_RANGE_FORWARD_EXTEND ?? 0 }) },
  crisisv2_05_cjfrog_switch_mode_multiple_times: { rule: 'wealthCoins', enemies: WEALTH_FROGS, keys: ['coin_count'], valid: b => Number.isSafeInteger(b.coin_count) && b.coin_count >= 2 && b.coin_count <= 99, make: b => b.coin_count },
  // [inference] the rune's `branch_id` is the branch that moves (the template's own node names another, which no level has).
  crisisv2_05_trigger_branch_on_reach_exit: { rule: 'inkExitBranch', ink: true, enemies: ['enemy_3012_tjgcb'], text: ['branch_id'], keys: ['branch_id'], valid: b => b.branch_id === INK_CONTRACT_BRANCH, make: b => b.branch_id },
});
/** The players'-side contract buffs: the class mask each comes with, its parameters, and the rule it becomes. */
const pos = v => Number.isFinite(v) && v > 0;
const SIDE_RULES = Object.freeze({
  common_apply_deploy_cost_post_delta: { professions: 1023, rule: 'deployCostApply', valid: b => !Object.keys(b).length, make: () => true },
  character_deploy_bleed: { professions: 512, rule: 'deployBleed', valid: b => Object.keys(b).sort().join() === 'duration,value' && pos(b.value) && pos(b.duration), make: b => ({ professionMask: 512, damage: b.value, duration: b.duration, interval: 1 }) },
  character_deploy_stun: { professions: 4, rule: 'deployStun', valid: b => Object.keys(b).join() === 'stun' && pos(b.stun), make: b => ({ professionMask: 4, duration: b.stun }) },
  crisisv2_05_sp_recovery_down: { professions: 639, rule: 'inkSpDown', valid: b => Object.keys(b).join() === 'SP_RECOVER_RATIO' && b.SP_RECOVER_RATIO < 0 && b.SP_RECOVER_RATIO > -1, make: b => ({ professionMask: 639, ratio: b.SP_RECOVER_RATIO }) },
  crisisv2_05_stun_on_hit_by_print: { professions: 639, rule: 'inkStampStun', valid: b => Object.keys(b).join() === 'duration' && pos(b.duration), make: b => ({ professionMask: 639, duration: b.duration }) },
  crisisv2_05_withdraw_surrounded_character: { professions: 'TRAP', rule: 'inkKnifeWithdraw', valid: b => Object.keys(b).join() === 'char' && b.char === 'trap_286_tjgsd', make: () => true },
});
const DAMAGE_TAKEN = Object.freeze({ 'enemy_damage_scale[phy][additive]': 'phys', 'enemy_damage_scale[mag][additive]': 'arts' });
import { compileStageEnvironments } from './stage-environments.js';
import { ORIGINIUM_BURST_SYSTEM, compileOriginiumBurstRule } from './stage-originium-bursts.js';
import { MAINLINE16_SYSTEM, MAINLINE16_HIDE, compileMainline16Rule } from './stage-mainline16.js';
import { MAINLINE17_BOSS_SYSTEM, compileMainline17BossRule, mainline17BossRoom } from './stage-mainline17-boss.js';
import { levelRelocation } from './stage-relocation.js';
import { MAINLINE17_SYSTEM, compileMainline17Rule, compileMainline17Areas } from './stage-mainline17.js';
import { INK_SYSTEM, INK_CHARACTERS, INK_THIEVES, INK_CONTRACT_BRANCH, compileInkRule } from './stage-ink.js';
import { compileReedTileRule, compileReedIgnitionRule } from './stage-reeds.js';
const ATTRIBUTES = Object.freeze({ max_hp: 'maxHp', atk: 'atk', def: 'def', move_speed: 'moveSpeed', attack_speed: 'aspd', magic_resistance: 'res', mass_level: 'massLevel' });

/** A replacement applies once to the original wave identity, never recursively. */
export const stageEnemyKey = (rules, id) => rules?.enemyReplacements?.[id] ?? id;

/** Only reviewed, per-stage rule receipts can enable a variant. Unknown rune
 * keys, targeting masks and parameters fail before compilation writes files. */
// A six-star rule may carry `rune_alias`: a name by which the level's optional conditions (`optionalRunes`, the
// `add_other_rune_blackb` rules) add to this rule's numbers. Alone it changes nothing. The optional conditions are not
// offered, so the name is dropped; only the reviewed names on six-star rules are accepted.
const SIX_STAR_RUNE_ALIASES = Object.freeze(['sixstar_basic_attribute', 'sixstar_basic_attribute_trap', 'enemy_skill_cd', 'sixstar_basic']);
function withoutSixStarAlias(rune) {
  const tags = (rune.blackboard ?? []).filter(x => x.key === 'rune_alias');
  // 17-10 also puts the name on the hidden-group rule of its normal difficulty; it is dropped there the same way.
  if (!tags.length || rune.difficultyMask !== 'SIX_STAR' && !(rune.difficultyMask === 'NORMAL' && rune.key === 'level_hidden_group_enable')) return rune;
  if (tags.length !== 1 || tags[0].value !== 0 || !SIX_STAR_RUNE_ALIASES.includes(tags[0].valueStr))
    throw Error(`Invalid rune parameter: ${rune.key}.rune_alias`);
  return { ...rune, blackboard: rune.blackboard.filter(x => x.key !== 'rune_alias'), sixStarAlias: tags[0].valueStr };
}

export function compileStageRules(source, receipt) {
  if (!source.variant && !receipt) return null;
  if (!source.variant && receipt?.parentStageId) throw Error('Variant rules attached to a normal stage');
  if (!receipt) throw Error(`Missing executable variant rules: ${source.variant.kind ?? 'variant'}`);
  const challenge = source.variant?.kind === 'challenge_mode', adverse = source.variant?.kind === 'adverse_environment';
  const sixStar = source.variant?.kind === 'six_star';
  // IS alternates are independent original levels, not difficulty toggles on
  // their parent. The viewer links them only for navigation.
  const variation = source.stage_type === 'integrated_strategies' && source.variant?.kind === 'variation';
  const ownVariationLevel = variation && source.variant.shares_parent_level_file === false
    && /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)+$/i.test(source.id ?? '')
    && receipt.source?.path?.endsWith(`/levels/${source.id.toLowerCase()}.json`);
  // Adverse environments have their own original level, including standalone
  // H-stages with no normal parent. A normal-stage receipt cannot stand in.
  const ownLevel = adverse && source.variant.shares_parent_level_file === false
    && receipt.source?.stageTable?.stageId === source.id
    && receipt.source.path?.endsWith(`/levels/${receipt.source.stageTable.levelId?.toLowerCase()}.json`);
  const sharedSixStarLevel = sixStar && source.variant.shares_parent_level_file === true
    && receipt.source?.stageTable?.stageId === source.variant.of_stage_id
    && receipt.source.path?.endsWith(`/levels/${receipt.source.stageTable.levelId?.toLowerCase()}.json`);
  if ((source.variant && !challenge && !adverse && !sixStar && !variation) || (adverse && !ownLevel)
    || (sixStar && !sharedSixStarLevel) || (variation && !ownVariationLevel) || receipt.schemaVersion !== 1
    || receipt.stageId !== source.id || (source.variant && (receipt.parentStageId ?? null) !== (source.variant.of_stage_id ?? null))
    || !/^[a-f0-9]{40}$/.test(receipt.source?.commit ?? '') || !/^[a-f0-9]{64}$/.test(receipt.source?.sha256 ?? '')
    || !(Array.isArray(receipt.runes) || (!challenge && receipt.runes === null))
    || ((challenge || sixStar) && !receipt.runes?.length))
    throw Error('Invalid or incompatible variant rule receipt');
  const allyCards = [], forbiddenLocations = [], deviceSkillCost = {}, deviceSkillAdd = {}, enemyReplacements = {};
  let sightSystem = false, revenantBeams = null, prtsControl = false, originiumBursts = null;
  const mainline16 = { system: false, hide: false }; let mainline17 = false, mainline17Boss = false, mainline17Areas = null, mainline17Room = false, inkPrint = null;
  const enemyDynamicAbilities = {}, environmentBuffs = [], enemyScopedAdd = {};
  const deploymentDamage = [], predefinedDevices = {}, predefinedOperators = {}, environmentOverrides = {};
  const enemyTalentGlobal = {}, enemyTalentAddScoped = {}, enemyElementalDamage = {};
  const characterAttributes = [], enemySkillScoped = {}, characterAdditiveScale = {}, enemyAdditiveScale = {}, inkTileAssign = [], enemyDamageTaken = {}, enemyUnblockable = [], sideRules = {}, enemyRules = {}, rangeExtendable = [], selectorRunes = {};
  let deployCostDelta = null;
  const reedTileParameters = {}, reedIgnitions = [];
  let enemySkillCooldownScale = 1;
  const enemySkillPeriodScoped = {}, enemySkillInitPeriodScoped = {};
  let deploymentExcludedProfessionMask = 0;
  let excludePredefinedTraps = false, predefinedDeckCards = false;
  const enemyExcluding = [];
  const hiddenGroupsOff = new Set();
  const battle = {}, enemies = {}, enemyAdd = {}, hiddenGroups = {}, enemyScoped = {}, tokenCountAdd = {}, tokenCostAdd = {}, enemyTalentScoped = {}, enemySkillRadiusScoped = {};
  if (receipt.options != null) {
    if (Object.keys(receipt.options).join() !== 'maxPlayTime' || !Number.isFinite(receipt.options.maxPlayTime)
      || (receipt.options.maxPlayTime !== -1 && receipt.options.maxPlayTime <= 0))
      throw Error('Unsupported original level options');
    battle.max_play_time = receipt.options.maxPlayTime;
  }
  // `assign_other_rune_blackb` (Contingency Contract): one rune sets numbers on another, named by its `rune_alias`.
  // The only reviewed target is the ink printing's rune (`env_rune`), and only the keys below.
  const inkAssign = {};
  for (const r of receipt.runes ?? []) if (r.key === 'assign_other_rune_blackb') {
    const entries = r.blackboard ?? [], alias = entries.filter(x => x.key === 'rune_alias'), rest = entries.filter(x => x.key !== 'rune_alias');
    if (r.difficultyMask !== 'ALL' || r.professionMask !== 1023 || !['ALL', 3].includes(r.buildableMask) || alias.length !== 1 || alias[0].value !== 0 || alias[0].valueStr !== 'env_rune' || rest.length !== 1
      || !['camp_tile_summon_cnt', 'forbid_carp_being_erased'].includes(rest[0].key) || rest[0].valueStr || !Number.isSafeInteger(rest[0].value) || Object.hasOwn(inkAssign, rest[0].key))
      throw Error('Unsupported rune assignment');
    inkAssign[rest[0].key] = rest[0].value;
  }
  let inkAssigned = false;
  for (const sourceRune of receipt.runes ?? []) {
    if (Object.keys(sourceRune).sort().join() !== 'blackboard,buildableMask,difficultyMask,key,professionMask')
      throw Error(`Unsupported rune fields: ${sourceRune.key}`);
    if (sourceRune.key === 'assign_other_rune_blackb') continue;
    let rune = sourceRune;
    if (!['ALL', 'NORMAL', 'FOUR_STAR', 'EASY', 'SIX_STAR', 'NONE', 0, 2, 3].includes(rune.difficultyMask))
      throw Error(`Unsupported rune targeting: ${rune.key}`);
    const active = ['ALL', 3].includes(rune.difficultyMask)
      || (rune.difficultyMask === 'NORMAL' && (!source.variant || variation))
      || (rune.difficultyMask === 'SIX_STAR' && sixStar)
      || (['FOUR_STAR', 2].includes(rune.difficultyMask) && (challenge || adverse));
    // An inactive difficulty's rules cannot affect this stage. Retain hidden
    // group decisions so the wave compiler can explicitly exclude those groups.
    if (!active && rune.key !== 'level_hidden_group_enable') continue;
    rune = withoutSixStarAlias(rune);
    // H15-3 misspells its device rule (`char_attribute_mulkkk`, x1.6 HP, x1.3 ATK and DEF for the six fixed devices).
    // No rule of that name exists, so it is read as having no effect [inference; PRTS does not say]. Only this exact
    // rule is accepted.
    if (rune.key === 'char_attribute_mulkkk') {
      const bb = Object.fromEntries((rune.blackboard ?? []).map(x => [x.key, x.valueStr ?? x.value]));
      if (rune.blackboard?.length !== 4 || bb.max_hp !== 1.6 || bb.atk !== 1.3 || bb.def !== 1.3
        || bb.char !== 'trap_229_mpcata|trap_230_mpcatab|trap_231_mpgrou|trap_232_mpgroub|trap_233_mpmage|trap_234_mpmageb'
        || rune.professionMask !== 1023 || !['ALL', 3].includes(rune.buildableMask)) throw Error('Unsupported stage rune: char_attribute_mulkkk');
      continue;
    }
    if (rune.key === 'map_tile_blackb_add') {
      const cells = compileReedIgnitionRule(rune);
      if (cells.some(cell => reedIgnitions.some(other => cell.row === other.row && cell.col === other.col)))
        throw Error('Overlapping Reeds ignition rules');
      reedIgnitions.push(...cells); continue;
    }
    // Ink-Stained Archive (a contract): character tiles given a character before the battle.
    if (rune.key === 'map_tile_blackb_assign' && rune.blackboard?.some(x => x.key === 'zi_tile_type')) {
      const entries = rune.blackboard, type = entries.find(x => x.key === 'zi_tile_type'), where = entries.find(x => x.key === 'location');
      if (rune.professionMask !== 1023 || !['ALL', 3].includes(rune.buildableMask) || entries.length !== 2 || type.value !== 0 || !INK_CHARACTERS.includes(type.valueStr) || type.valueStr === 'Empty'
        || where?.value !== 0 || !/^\(\d+,\d+\)(?:\|\(\d+,\d+\))*$/.test(where.valueStr ?? '')) throw Error('Unsupported character tile assignment');
      for (const pair of where.valueStr.split('|')) {
        const [row, col] = pair.slice(1, -1).split(',').map(Number);
        if (inkTileAssign.some(t => t.row === row && t.col === col)) throw Error('Duplicate character tile assignment');
        inkTileAssign.push({ row, col, character: type.valueStr });
      }
      continue;
    }
    if (rune.key === 'map_tile_blackb_assign') {
      const values = compileReedTileRule(rune);
      if (Object.keys(values).some(id => Object.hasOwn(reedTileParameters, id))) throw Error('Overlapping Reeds tile rules');
      Object.assign(reedTileParameters, values); continue;
    }
    // 14-10 (a training level): the deck is shown, so its preset operators keep deployment cards
    // (stage-predefined-operators.mjs). Read from the key alone [inference]: no other stage uses it.
    if (rune.key === 'level_deck_cards_enable') {
      if (rune.blackboard?.length || cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023) !== 1023 || !['ALL', 3].includes(rune.buildableMask))
        throw Error('Unsupported deck-card rune targeting');
      predefinedDeckCards = true; continue;
    }
    if (rune.key === 'env_system_new') {
      const keys = (rune.blackboard ?? []).filter(entry => entry.key === 'key');
      if (keys.length !== 1 || keys[0].value !== 0 || !/^env_[a-z0-9_]+$/i.test(keys[0].valueStr ?? ''))
        throw Error('Invalid stage environment controller identity');
      // Chapter 12: the sight system (stage-sight.js); the level must also carry its global buff (stage-environments.mjs).
      if (keys[0].valueStr === SIGHT_SYSTEM && sightNativeReviewed() && !sightSystem) { sightSystem = true; continue; }
      // 14-18: the Kindling Revenant's beam system (stage-kindling-revenant.js); only its reviewed numbers are accepted.
      if (keys[0].valueStr === REVENANT_SYSTEM && !revenantBeams && ['ALL', 3].includes(rune.buildableMask)
        && cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023) === 1023) { revenantBeams = compileRevenantBeamRule(rune); continue; }
      // Chapter 15: the PRTS control system (stage-prts-control.js). The level must give it nothing to act with
      // (stage-environments.mjs checks the original level).
      if (keys[0].valueStr === PRTS_CONTROL_SYSTEM && !prtsControl && ['ALL', 3].includes(rune.buildableMask)
        && cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023) === 1023) { prtsControl = compilePrtsControlRule(rune); continue; }
      // Chapter 16: the pollution system (stage-mainline16.js); it must come with its global buff, and the level must
      // give both nothing to act on (stage-environments.mjs checks the original level).
      if (keys[0].valueStr === MAINLINE16_SYSTEM && !mainline16.system && ['ALL', 3].includes(rune.buildableMask)
        && cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023) === 1023) { mainline16.system = compileMainline16Rule(rune, MAINLINE16_SYSTEM, { twoArenas: !!levelRelocation(receipt.source?.gitBlob) }); continue; }
      // Six-star 15-14: Originium crystal bursts (stage-originium-bursts.js).
      if (keys[0].valueStr === ORIGINIUM_BURST_SYSTEM && !originiumBursts && ['ALL', 3].includes(rune.buildableMask)
        && cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023) === 1023) { originiumBursts = compileOriginiumBurstRule(rune); continue; }
      // Chapter 17: the system that places Leak Sources (stage-mainline17.js); the level must be one in which nothing
      // makes or uses one yet (stage-environments.mjs).
      if (keys[0].valueStr === MAINLINE17_SYSTEM && !mainline17 && ['ALL', 3].includes(rune.buildableMask)
        && cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023) === 1023) { mainline17 = compileMainline17Rule(rune); mainline17Areas = compileMainline17Areas(rune); continue; }
      // Chapter 17's bosses: their firewalls (stage-mainline17-boss.js).
      if (keys[0].valueStr === MAINLINE17_BOSS_SYSTEM && !mainline17Boss && ['ALL', 3].includes(rune.buildableMask)
        && cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023) === 1023) { mainline17Boss = compileMainline17BossRule(rune); mainline17Room = mainline17BossRoom(rune); continue; }
      // The ink event's printing (stage-ink.js).
      if (keys[0].valueStr === INK_SYSTEM && !inkPrint && ['ALL', 3].includes(rune.buildableMask)
        && cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023) === 1023) {
        // A contract's assignment reaches the rune only by the name the rune gives itself.
        if (Object.keys(inkAssign).length && !rune.blackboard.some(x => x.key === 'rune_alias' && x.valueStr === 'env_rune')) throw Error('Unsupported rune assignment');
        inkPrint = compileInkRule(rune, inkAssign); inkAssigned = true; continue;
      }
      throw Error(`Unsupported stage environment controller: ${keys[0].valueStr}`);
    }
    // 11-14 adverse: every operator's redeployment time +value s (no `char` target; other forms stay refused).
    if (rune.key === 'char_respawntime_add' && rune.blackboard?.length === 1 && rune.blackboard[0].key === 'value') {
      const professionMask = cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023);
      const buildableMask = cardRuleMask(rune.buildableMask, BUILDABLE_BITS, 3);
      const value = rune.blackboard[0].value;
      if (professionMask !== 1023 || buildableMask !== 3 || !Number.isFinite(value) || value <= 0 || rune.blackboard[0].valueStr)
        throw Error('Unsupported redeployment-time addition');
      allyCards.push({ attribute: 'respawnTime', professionMask, buildableMask, add: value });
      continue;
    }
    if (['cbuff_char_cost', 'char_cost_mul', 'cbuff_respawn_time', 'char_respawn_time_mul', 'char_respawntime_mul'].includes(rune.key)) {
      const professionMask = cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023);
      const buildableMask = cardRuleMask(rune.buildableMask, BUILDABLE_BITS, 3);
      const entries = rune.blackboard ?? [];
      const scale = entries.find(x => x.key === 'scale'), target = entries.find(x => x.key === 'char');
      if (!professionMask || !buildableMask)
        throw Error(`Unsupported card-rule targeting: ${rune.key}`);
      const scopedCost = rune.key === 'char_cost_mul' && target && entries.length === 2
        && target.value === 0 && target.valueStr === 'trap_286_tjgsd';
      if ((!scopedCost && entries.length !== 1) || !scale || !Number.isFinite(scale.value)
        || scale.value <= 0 || scale.valueStr) throw Error(`Invalid card-rule scale: ${rune.key}`);
      allyCards.push({ attribute: rune.key.includes('respawn') ? 'respawnTime' : 'cost', professionMask, buildableMask,
        ...(scopedCost ? { ids: [target.valueStr] } : {}), scale: scale.value });
      continue;
    }
    if (rune.key === 'cbuff_excluded' && rune.blackboard?.length === 1
      && rune.blackboard[0].key === 'include_predefined') {
      const entry = rune.blackboard[0];
      if (!['TRAP', PROFESSION_BITS.TRAP].includes(rune.professionMask)
        || !['ALL', 3].includes(rune.buildableMask) || entry.value !== 1 || entry.valueStr)
        throw Error('Unsupported predefined trap exclusion');
      excludePredefinedTraps = true;
      continue;
    }
    if (rune.key === 'cbuff_excluded' && rune.blackboard?.length === 0) {
      const mask = cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023);
      const operatorMask = 639;
      if (!mask || (mask & ~operatorMask) !== 0 || !['ALL', 3].includes(rune.buildableMask))
        throw Error('Unsupported deployment exclusion targeting');
      deploymentExcludedProfessionMask |= mask;
      continue;
    }
    // include_predefined 0 (11-9/11-18 adverse) keeps preplaced units, which the exclusion never touches: it only
    // refuses squad cards (stage-roster.js).
    if (rune.key === 'char_exclude' && (rune.blackboard?.length === 0 || rune.blackboard?.length === 1
      && rune.blackboard[0].key === 'include_predefined' && rune.blackboard[0].value === 0 && !rune.blackboard[0].valueStr)) {
      const mask = cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023);
      if (!mask || !['ALL', 3].includes(rune.buildableMask)) throw Error('Unsupported profession exclusion targeting');
      battle.excluded_profession_mask = (battle.excluded_profession_mask ?? 0) | mask;
      continue;
    }
    if (['char_attribute_mul', 'cbuff_attribute', 'char_attribute_add'].includes(rune.key)) {
      const additive = rune.key === 'char_attribute_add';
      const professionMask = cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023);
      const buildableMask = cardRuleMask(rune.buildableMask, BUILDABLE_BITS, 3);
      const multipliers = {}; let ids = null, side = null, stray = null;
      if (!professionMask || !buildableMask) throw Error('Unsupported character attribute targeting');
      for (const entry of rune.blackboard ?? []) {
        // `side=ALLY` (six-star 15-13, 15-18: "ally units' ATK/DEF is lowered"): the rule skips enemy-side devices.
        // Those two rules also list RES and attack speed at exactly 1, which change nothing.
        if (entry.key === 'side') {
          if (side || additive || entry.value !== 0 || entry.valueStr !== 'ALLY') throw Error('Unsupported character attribute side');
          side = 'ALLY';
        } else if (['magic_resistance', 'attack_speed'].includes(entry.key) && entry.value === 1 && !entry.valueStr && !additive) {
          continue;
        } else if (entry.key === 'enemy' && rune.difficultyMask === 'SIX_STAR' && !additive && !stray && entry.value === 0 && /^trap_[a-z0-9_]+$/.test(entry.valueStr ?? '')) {
          // Six-star 15-8's device rule also carries `enemy=trap_233_mpmage`. A character rule has no such selector;
          // it is accepted only as a note naming one of the rule's own `char` targets, and the `char` list decides.
          stray = entry.valueStr;
        } else if (entry.key === 'char') {
          if (ids || entry.value !== 0 || !/^(?:char|token|trap)_[a-z0-9_]+(?:\|(?:char|token|trap)_[a-z0-9_]+)*$/.test(entry.valueStr ?? ''))
            throw Error('Invalid character attribute selector');
          ids = entry.valueStr.split('|');
          if (new Set(ids).size !== ids.length) throw Error('Duplicate character attribute selector');
        } else {
          const field = { atk: 'atk', def: 'def', max_hp: 'maxHp' }[entry.key];
          if (!field || Object.hasOwn(multipliers, field) || !Number.isFinite(entry.value) || (!additive && entry.value <= 0) || entry.valueStr)
            throw Error(`Unsupported character attribute: ${entry.key}`);
          multipliers[field] = entry.value;
        }
      }
      if (!Object.keys(multipliers).length) throw Error('Empty character attribute rule');
      if (stray && !ids?.includes(stray)) throw Error('Unsupported character attribute: enemy');
      // The reviewed additive use is Turret ATK. Other character attributes
      // require a reviewed modifier-order contract before they can be admitted.
      // Six-star 16-13 adds max HP to the Heavily Polluted Facility, which has no other HP modifier, so there is no
      // order to decide; arkpedia-stage-mainline16.js adds it when the facility is placed.
      const facilityHp = additive && rune.difficultyMask === 'SIX_STAR' && ids?.join() === 'trap_271_fowstn'
        && Object.keys(multipliers).join() === 'maxHp' && Number.isSafeInteger(multipliers.maxHp) && multipliers.maxHp > 0;
      if (additive && !facilityHp && (!ids?.length || ids.some(id => id !== 'trap_007_ballis')
        || ![1023, PROFESSION_BITS.TRAP].includes(professionMask) || buildableMask !== 3
        || Object.keys(multipliers).join() !== 'atk')) throw Error('Unsupported additive character attribute rule');
      if (facilityHp && (![1023, PROFESSION_BITS.TRAP].includes(professionMask) || buildableMask !== 3))
        throw Error('Unsupported additive character attribute rule');
      characterAttributes.push({ professionMask, buildableMask, ...(ids ? { ids } : {}), ...(side ? { side } : {}),
        [additive ? 'additions' : 'multipliers']: multipliers });
      continue;
    }
    // Contingency Contract: every unit of the players' side, an attribute scaled by 1 + value; runes of this kind add
    // their values before the scale is taken ("同类效果叠加").
    if (rune.key === 'char_attribute_additive_mul') {
      const entries = rune.blackboard ?? [];
      if (rune.professionMask !== 1023 || !['ALL', 3].includes(rune.buildableMask) || !entries.length) throw Error('Unsupported character attribute targeting');
      for (const entry of entries) {
        const field = { atk: 'atk', def: 'def', max_hp: 'maxHp' }[entry.key];
        if (!field || !Number.isFinite(entry.value) || entry.value === 0 || entry.valueStr) throw Error(`Unsupported character attribute: ${entry.key}`);
        characterAdditiveScale[field] = (characterAdditiveScale[field] ?? 0) + entry.value;
      }
      continue;
    }
    if (rune.key === 'char_blockcnt_add') {
      const professionMask = cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023);
      const buildableMask = cardRuleMask(rune.buildableMask, BUILDABLE_BITS, 3);
      const [entry] = rune.blackboard ?? [];
      if (!professionMask || !buildableMask || rune.blackboard?.length !== 1 || entry.key !== 'value'
        || !Number.isSafeInteger(entry.value) || entry.valueStr) throw Error('Unsupported character block addition');
      characterAttributes.push({ professionMask, buildableMask, additions: { blockCnt: entry.value } });
      continue;
    }
    if (rune.key === 'env_gbuff_new' && rune.blackboard?.some(x => x.key === 'key' && x.valueStr === 'deploy_damage')) {
      const professionMask = cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023);
      const buildableMask = cardRuleMask(rune.buildableMask, BUILDABLE_BITS, 3);
      const key = rune.blackboard.find(x => x.key === 'key'), ratio = rune.blackboard.find(x => x.key === 'hp_ratio');
      if (!professionMask || !buildableMask || rune.blackboard.length !== 2 || key.value !== 0
        || !Number.isFinite(ratio?.value) || ratio.value <= 0 || ratio.value > 1 || ratio.valueStr
        || !nativeStageRuleReviewed('deploy_damage') || deploymentDamage.length)
        throw Error('Unsupported deployment damage rule');
      deploymentDamage.push({ professionMask, buildableMask, hpRatio: ratio.value });
      continue;
    }
    if (rune.key === 'cbuff_token_initial_cnt' || rune.key === 'global_token_cnt_add') {
      const mask = cardRuleMask(rune.professionMask, PROFESSION_BITS, 1023);
      const entries = rune.blackboard ?? [], target = entries.find(x => x.key === 'char'), amount = entries.find(x => x.key === 'value');
      if (rune.key === 'global_token_cnt_add' && (!target || mask !== 1023)
        || ![1023, PROFESSION_BITS.TRAP].includes(mask) || !['ALL', 3].includes(rune.buildableMask)
        || entries.length !== (target ? 2 : 1) || !Number.isSafeInteger(amount?.value) || amount.valueStr
        || target && (target.value !== 0 || !/^trap_[a-z0-9_]+$/.test(target.valueStr ?? '')))
        throw Error('Invalid stage token count rune');
      const key = target?.valueStr ?? '*';
      tokenCountAdd[key] = (tokenCountAdd[key] ?? 0) + amount.value;
      continue;
    }
    // Ink-Stained Archive (CC): the Writing Knife's DP cost + value. The rune names the TRAP profession and one card.
    if (rune.key === 'char_cost_add') {
      const entries = rune.blackboard ?? [], target = entries.find(x => x.key === 'char'), amount = entries.find(x => x.key === 'value');
      if (rune.professionMask !== 'TRAP' || !['NONE', 0].includes(rune.buildableMask) || entries.length !== 2
        || !Number.isSafeInteger(amount?.value) || amount.valueStr || target?.value !== 0 || !/^trap_[a-z0-9_]+$/.test(target.valueStr ?? ''))
        throw Error('Invalid stage token cost rune');
      tokenCostAdd[target.valueStr] = (tokenCostAdd[target.valueStr] ?? 0) + amount.value;
      continue;
    }
    // JT8-3 Challenge: the Energy Aggregate's skill `damage` + value. The rune names the TRAP profession and its
    // device; only this reviewed device parameter is accepted.
    if (rune.key === 'char_skill_blackb_add' && ['TRAP', 256].includes(rune.professionMask) && ['ALL', 3].includes(rune.buildableMask)) {
      const entries = rune.blackboard ?? [], target = entries.find(x => x.key === 'char'), amount = entries.find(x => x.key === 'damage');
      if (entries.length !== 2 || target?.value !== 0 || target.valueStr !== 'trap_021_flame'
        || !Number.isFinite(amount?.value) || amount.value <= 0 || amount.valueStr)
        throw Error('Unsupported device skill-parameter rule');
      if (active) { const add = deviceSkillAdd[target.valueStr] ??= {}; add.damage = (add.damage ?? 0) + amount.value; }
      continue;
    }
    if (rune.key === 'char_skill_cd_mul') {
      const entries = rune.blackboard ?? [], target = entries.find(x => x.key === 'char'), scale = entries.find(x => x.key === 'scale');
      const validScale = scale && Number.isFinite(scale.value) && scale.value > 0 && !scale.valueStr;
      const allMask = rune.professionMask === 1023 && ['ALL', 3].includes(rune.buildableMask);
      const trapNone = ['TRAP', PROFESSION_BITS.TRAP].includes(rune.professionMask) && ['NONE', 0].includes(rune.buildableMask);
      if (entries.length === 1 && validScale && (allMask || trapNone)) {
        allyCards.push({ attribute: 'skillCost', professionMask: trapNone ? PROFESSION_BITS.TRAP : 1023, buildableMask: trapNone ? 0 : 3, scale: scale.value });
        continue;
      }
      if (!allMask) throw Error('Unsupported rune targeting: char_skill_cd_mul');
      if (entries.length !== 2 || target?.value !== 0 || !['trap_010_frosts', 'trap_008_farm', 'trap_076_bgarms'].includes(target.valueStr) || !validScale)
        throw Error('Unsupported device skill-cost rule');
      deviceSkillCost[target.valueStr] = (deviceSkillCost[target.valueStr] ?? 1) * scale.value;
      continue;
    }
    // Original enemy-attribute runes also encode NONE/NONE for the unused
    // character selector. Their enemy IDs remain the explicit target selector.
    // Six-star 15-9 writes its four blocked tiles with a Caster selector. The stage's own text (stage_table: "4
    // positions on the field cannot hold ally units") and PRTS give no class, so the selector is read as unused.
    const unusedCharacterMask = (rune.key === 'enemy_attribute_mul'
      && ['NONE', 0].includes(rune.professionMask) && ['NONE', 0].includes(rune.buildableMask))
      || (rune.key === 'global_forbid_location' && rune.difficultyMask === 'SIX_STAR'
        && rune.professionMask === 'CASTER' && ['ALL', 3].includes(rune.buildableMask));
    // A players'-side contract buff carries its own class mask; its branch below checks it.
    const sideBuff = rune.key === 'env_gbuff_new_with_verify' && rune.blackboard?.some(x => x.key === 'key' && Object.hasOwn(SIDE_RULES, x.valueStr));
    if (!unusedCharacterMask && !sideBuff && (rune.professionMask !== 1023 || !['ALL', 3].includes(rune.buildableMask)))
      throw Error(`Unsupported rune targeting: ${rune.key}`);
    if (rune.key === 'level_predefines_enable') {
      if (!rune.blackboard?.length) throw Error('Empty predefined-device rule');
      for (const entry of rune.blackboard) {
        const target = /^trap_[a-z0-9_]+#[a-zA-Z0-9_-]+$/.test(entry.key) ? predefinedDevices
          : /^char_[a-z0-9_]+(?:#[a-zA-Z0-9_-]+)?$/.test(entry.key) ? predefinedOperators : null;
        if (!target || ![0, 1].includes(entry.value) || entry.valueStr || Object.hasOwn(target, entry.key))
          throw Error('Invalid predefined-device rule');
        target[entry.key] = entry.value === 1;
      }
      continue;
    }
    if (rune.key === 'enemy_dynamic_ability_new') {
      const entries = rune.blackboard ?? [], target = entries.find(x => x.key === 'enemy'), key = entries.find(x => x.key === 'key');
      // (The attraction immunity is written `AttractedImmune`; its asset is `attractedimmune`.)
      const name = key?.valueStr === 'AttractedImmune' ? 'attractedimmune' : key?.valueStr;
      if (entries.length !== 2 || target?.value !== 0 || !/^enemy_[a-z0-9_]+(?:\|enemy_[a-z0-9_]+)*$/.test(target.valueStr ?? '')
        || key?.value !== 0 || !STAGE_DYNAMIC_ABILITIES.includes(name) || !nativeStageRuleReviewed(name))
        throw Error('Unsupported stage dynamic ability');
      const ids = target.valueStr.split('|');
      if (new Set(ids).size !== ids.length) throw Error('Duplicate dynamic ability target');
      for (const id of ids) {
        const list = enemyDynamicAbilities[id] ??= [];
        if (list.includes(name)) throw Error('Duplicate stage dynamic ability');
        list.push(name);
      }
      continue;
    }
    // Contingency Contract: the named enemies are immune to Sleep (`sleeping` = 1).
    if (rune.key === 'enemy_abnormal_immune') {
      const entries = rune.blackboard ?? [], target = entries.find(x => x.key === 'enemy'), what = entries.find(x => x.key === 'sleeping');
      if (rune.professionMask !== 1023 || !['ALL', 3].includes(rune.buildableMask) || entries.length !== 2 || target?.value !== 0 || !/^enemy_[a-z0-9_]+(?:\|enemy_[a-z0-9_]+)*$/.test(target.valueStr ?? '')
        || what?.value !== 1 || what.valueStr) throw Error('Unsupported enemy immunity rune');
      for (const id of target.valueStr.split('|')) { const list = enemyDynamicAbilities[id] ??= []; if (list.includes('sleeping')) throw Error('Duplicate enemy immunity'); list.push('sleeping'); }
      continue;
    }
    // Contingency Contract: every enemy's Physical or Arts damage taken x (1 + the sum of the values), and enemies
    // that cannot be blocked (stage-native-rules.js reviews the three global buffs).
    if (rune.key === 'env_gbuff_new_with_verify' && rune.blackboard?.some(x => x.key === 'key' && Object.hasOwn(DAMAGE_TAKEN, x.valueStr))) {
      const entries = rune.blackboard, key = entries.find(x => x.key === 'key'), scale = entries.find(x => x.key === 'damage_scale');
      if (rune.professionMask !== 1023 || !['ALL', 3].includes(rune.buildableMask) || entries.length !== 2 || key.value !== 0 || !nativeStageRuleReviewed(key.valueStr)
        || !Number.isFinite(scale?.value) || scale.valueStr || !(scale.value > -1) || scale.value === 0) throw Error('Unsupported enemy damage scale rune');
      enemyDamageTaken[DAMAGE_TAKEN[key.valueStr]] = (enemyDamageTaken[DAMAGE_TAKEN[key.valueStr]] ?? 0) + scale.value;
      continue;
    }
    // Contingency Contract, the players' side (stage-native-rules.js reviews each buff; the class mask is the rune's).
    if (rune.key === 'env_gbuff_new_with_verify' && rune.blackboard?.some(x => x.key === 'key' && Object.hasOwn(SIDE_RULES, x.valueStr))) {
      const entries = rune.blackboard, key = entries.find(x => x.key === 'key').valueStr, spec = SIDE_RULES[key], bbv = Object.fromEntries(entries.filter(x => x.key !== 'key').map(x => [x.key, x.valueStr ?? x.value]));
      if (!['ALL', 3, 'NONE', 0].includes(rune.buildableMask) || rune.professionMask !== spec.professions || !nativeStageRuleReviewed(key) || Object.hasOwn(sideRules, spec.rule)
        || entries.some(x => x.key !== 'key' && x.valueStr != null && x.key !== 'char') || !spec.valid(bbv)) throw Error(`Unsupported side buff rune: ${key}`);
      sideRules[spec.rule] = spec.make(bbv);
      continue;
    }
    // The extra deployment cost itself; its buff above applies it.
    if (rune.key === 'global_deploy_cost_post_delta') {
      const bbv = Object.fromEntries((rune.blackboard ?? []).map(x => [x.key, x.value]));
      if (rune.professionMask !== 1023 || !['ALL', 3].includes(rune.buildableMask) || Object.keys(bbv).sort().join() !== 'min_cost,value' || !Number.isSafeInteger(bbv.value) || bbv.value >= 0 || bbv.min_cost !== 0
        || (rune.blackboard ?? []).some(x => x.valueStr) || deployCostDelta != null) throw Error('Unsupported deployment cost rune');
      deployCostDelta = -bbv.value;
      continue;
    }
    // Contingency Contract, one named enemy's buff (stage-native-rules.js reviews each).
    if (rune.key === 'env_gbuff_new_with_verify' && rune.blackboard?.some(x => x.key === 'key' && Object.hasOwn(ENEMY_RULES, x.valueStr))) {
      const entries = rune.blackboard, key = entries.find(x => x.key === 'key').valueStr, spec = ENEMY_RULES[key], id = entries.find(x => x.key === 'enemy')?.valueStr;
      const text = spec.text ?? [], bbv = Object.fromEntries(entries.filter(x => !['key', 'enemy'].includes(x.key)).map(x => [x.key, text.includes(x.key) ? x.valueStr : x.value]));
      if (new Set(entries.map(x => x.key)).size !== entries.length || !/^enemy_[a-z0-9_]+$/.test(id ?? '') || spec.enemies && !spec.enemies.includes(id) || !nativeStageRuleReviewed(key)
        || entries.some(x => (x.valueStr != null) !== ['key', 'enemy', ...text].includes(x.key)) || !spec.keys.includes(Object.keys(bbv).sort().join()) || !spec.valid(bbv)
        || Object.hasOwn(enemyRules[spec.rule] ??= {}, id)) throw Error(`Unsupported enemy buff rune: ${key}`);
      enemyRules[spec.rule][id] = spec.make(bbv);
      continue;
    }
    // With the 云中墨贼's buff above: its second mode's range can be made longer. Nothing of its own.
    if (rune.key === 'enemy_mode_range_extendable') {
      const bbv = Object.fromEntries((rune.blackboard ?? []).map(x => [x.key, x.valueStr ?? x.value]));
      if (Object.keys(bbv).sort().join() !== 'enemy,mode,range_extendable' || bbv.mode !== 1 || bbv.range_extendable !== 1 || !INK_THIEVES.includes(bbv.enemy) || rangeExtendable.includes(bbv.enemy))
        throw Error('Unsupported range rune');
      rangeExtendable.push(bbv.enemy);
      continue;
    }
    // With 旺财's second target (a talent addition, `Attack.attack@max_target`): its attack takes its own selector's
    // targets. Nothing of their own.
    if (rune.key === 'enemy_reuse_existent_selector' || rune.key === 'enemy_change_select_target_source') {
      const bbv = Object.fromEntries((rune.blackboard ?? []).map(x => [x.key, x.valueStr ?? x.value])), reuse = rune.key === 'enemy_reuse_existent_selector', set = selectorRunes[bbv.enemy] ??= {};
      if (!WEALTH_FROGS.includes(bbv.enemy) || bbv.ability_hierarchy !== 'Modes/Default/Body/Attack' || Object.hasOwn(set, rune.key)
        || (reuse ? Object.keys(bbv).sort().join() !== 'ability_hierarchy,enemy,selector_hierarchy' || bbv.selector_hierarchy !== 'Modes/Default/Body/Attack/Selector'
          : Object.keys(bbv).sort().join() !== 'ability_hierarchy,enemy,select_target_source' || bbv.select_target_source !== 1)) throw Error('Unsupported selector rune');
      set[rune.key] = true;
      continue;
    }
    // What an enemy costs in Life Points at the objective, added to.
    if (rune.key === 'enemy_life_reduce_add') {
      const bbv = Object.fromEntries((rune.blackboard ?? []).map(x => [x.key, x.valueStr ?? x.value]));
      if (Object.keys(bbv).sort().join() !== 'enemy,life_point' || !/^enemy_[a-z0-9_]+$/.test(bbv.enemy) || !Number.isSafeInteger(bbv.life_point) || bbv.life_point <= 0) throw Error('Unsupported life-point rune');
      (enemyScopedAdd[bbv.enemy] ??= {}).lpr = (enemyScopedAdd[bbv.enemy].lpr ?? 0) + bbv.life_point;
      continue;
    }
    if (rune.key === 'env_gbuff_new_with_verify' && rune.blackboard?.some(x => x.key === 'key' && x.valueStr === 'enemy_block_free')) {
      const entries = rune.blackboard, key = entries.find(x => x.key === 'key'), target = entries.find(x => x.key === 'enemy');
      if (rune.professionMask !== 1023 || !['ALL', 3].includes(rune.buildableMask) || entries.length !== 2 || key.value !== 0 || !nativeStageRuleReviewed('enemy_block_free')
        || target?.value !== 0 || !/^enemy_[a-z0-9_]+(?:\|enemy_[a-z0-9_]+)*$/.test(target.valueStr ?? '')) throw Error('Unsupported unblockable enemy rune');
      for (const id of target.valueStr.split('|')) { if (enemyUnblockable.includes(id)) throw Error('Duplicate unblockable enemy'); enemyUnblockable.push(id); }
      continue;
    }
    if (rune.key === 'env_gbuff_new') {
      const [entry] = rune.blackboard ?? [];
      if (entry?.key === 'key' && entry.value === 0 && ['periodic_damage', 'kill_to_add_cost', 'sp_recovery_reduction'].includes(entry.valueStr)) {
        if (!['ALL', 1023].includes(rune.professionMask) || !['ALL', 3].includes(rune.buildableMask)
          || Object.hasOwn(environmentOverrides, entry.valueStr)) throw Error('Unsupported environment buff targeting or duplicate');
        const [compiled] = compileStageEnvironments([{ prefabKey: entry.valueStr, blackboard: rune.blackboard.slice(1) }]);
        environmentOverrides[entry.valueStr] = compiled;
        continue;
      }
      if (entry?.valueStr === MAINLINE16_HIDE && !mainline16.hide && ['ALL', 1023].includes(rune.professionMask) && ['ALL', 3].includes(rune.buildableMask)) {
        mainline16.hide = compileMainline16Rule(rune, MAINLINE16_HIDE); continue;
      }
      if (rune.blackboard?.length !== 1 || entry.key !== 'key' || entry.value !== 0
        || entry.valueStr !== 'common_char_melee_built' || !nativeStageRuleReviewed(entry.valueStr)
        || environmentBuffs.includes(entry.valueStr)) throw Error('Unsupported environment buff');
      environmentBuffs.push(entry.valueStr);
      continue;
    }
    // 12-20: env_gbuff_new_with_verify apply_elemental_damage gives exactly the listed enemies Corrosion of
    // ep_damage_ratio x each damage they deal (stage-native-rules.js). No other with_verify buff is accepted.
    if (rune.key === 'env_gbuff_new_with_verify' && rune.blackboard?.some(x => x.key === 'key' && x.valueStr === 'apply_elemental_damage')) {
      const entries = rune.blackboard, key = entries.find(x => x.key === 'key'), ratio = entries.find(x => x.key === 'ep_damage_ratio'),
        target = entries.find(x => x.key === 'enemy');
      if (entries.length !== 3 || key.value !== 0 || !Number.isFinite(ratio?.value) || ratio.value <= 0 || ratio.value > 1 || ratio.valueStr
        || target?.value !== 0 || !/^enemy_[a-z0-9_]+(?:\|enemy_[a-z0-9_]+)*$/.test(target.valueStr ?? '')
        || !['ALL', 1023].includes(rune.professionMask) || !['ALL', 3].includes(rune.buildableMask)
        || !nativeStageRuleReviewed('apply_elemental_damage')) throw Error('Unsupported stage elemental damage rule');
      const ids = target.valueStr.split('|');
      if (new Set(ids).size !== ids.length || ids.some(id => Object.hasOwn(enemyElementalDamage, id)))
        throw Error('Duplicate stage elemental damage target');
      for (const id of ids) enemyElementalDamage[id] = { element: 'erosion', ratio: ratio.value };
      continue;
    }
    if (rune.key === 'level_enemy_replace') {
      const entries = rune.blackboard ?? [], from = entries.find(x => x.key === 'key'), to = entries.find(x => x.key === 'value');
      if (entries.length !== 2 || [from, to].some(x => x?.value !== 0 || !/^enemy_[a-z0-9_]+$/.test(x.valueStr ?? ''))
        || from.valueStr === to.valueStr || Object.hasOwn(enemyReplacements, from.valueStr))
        throw Error('Invalid stage enemy replacement');
      enemyReplacements[from.valueStr] = to.valueStr;
      continue;
    }
    // Six-star 15-6 and 15-7: one enemy's one skill recharges faster; VI-5 Challenge scales Faust's CriticalHit periodic & initial cooldowns.
    if (rune.key === 'enemy_skill_cd_mul' || rune.key === 'enemy_skill_init_cd_mul') {
      const bb = rune.blackboard ?? [], enemy = bb.find(x => x.key === 'enemy'), skill = bb.find(x => x.key === 'skill'), scale = bb.find(x => x.key === 'scale');
      const targetMap = rune.key === 'enemy_skill_init_cd_mul' ? enemySkillInitPeriodScoped : enemySkillPeriodScoped;
      if (bb.length !== 3 || enemy?.value !== 0 || !/^enemy_[a-z0-9_]+$/.test(enemy.valueStr ?? '') || skill?.value !== 0
        || !/^[A-Za-z][A-Za-z0-9_]*$/.test(skill.valueStr ?? '') || !Number.isFinite(scale?.value) || scale.value <= 0 || scale.valueStr
        || targetMap[enemy.valueStr]?.[skill.valueStr] != null) throw Error('Unsupported enemy skill cooldown rule');
      (targetMap[enemy.valueStr] ??= {})[skill.valueStr] = scale.value;
      continue;
    }
    if (rune.key === 'global_squad_num_limit') {
      const [entry] = rune.blackboard ?? [];
      if (rune.blackboard?.length !== 1 || entry.key !== 'value' || entry.valueStr
        || !Number.isSafeInteger(entry.value) || entry.value < 1 || entry.value > 13)
        throw Error('Invalid stage squad limit');
      battle.squad_limit = Math.min(battle.squad_limit ?? 13, entry.value);
      continue;
    }
    if (rune.key === 'global_forbid_location') {
      const [entry] = rune.blackboard ?? [];
      if (rune.blackboard?.length !== 1 || entry.key !== 'location' || entry.value !== 0
        || !/^\(\d+,\d+\)(?:\|\(\d+,\d+\))*$/.test(entry.valueStr ?? ''))
        throw Error('Invalid stage deployment locations');
      for (const pair of entry.valueStr.split('|')) {
        const [row, col] = pair.slice(1, -1).split(',').map(Number);
        if (!Number.isSafeInteger(row) || !Number.isSafeInteger(col)
          || forbiddenLocations.some(p => p.row === row && p.col === col)) throw Error('Duplicate or invalid stage deployment location');
        forbiddenLocations.push({ row, col });
      }
      continue;
    }
    if (['cbuff_excluded', 'char_exclude'].includes(rune.key)) {
      const [entry] = rune.blackboard ?? [];
      if (rune.blackboard?.length !== 1 || entry.key !== 'char' || entry.value !== 0
        || typeof entry.valueStr !== 'string' || !/^char_[a-z0-9_]+(?:\|char_[a-z0-9_]+)*$/.test(entry.valueStr))
        throw Error('Invalid operator exclusion rune');
      const ids = entry.valueStr.split('|');
      if (new Set(ids).size !== ids.length) throw Error('Duplicate operator exclusion');
      battle.excluded_operator_ids = [...new Set([...(battle.excluded_operator_ids ?? []), ...ids])].sort();
      continue;
    }
    if (rune.key === 'level_hidden_group_enable') {
      const [entry] = rune.blackboard ?? [];
      if (rune.blackboard?.length !== 1 || entry.key !== 'key' || entry.value !== 0
        || typeof entry.valueStr !== 'string' || !/^[a-z0-9_-]+$/i.test(entry.valueStr))
        throw Error('Invalid hidden-group rune');
      hiddenGroups[entry.valueStr] = (hiddenGroups[entry.valueStr] ?? false) || active;
      continue;
    }
    // The opposite rule (six-star 17-17 switches off the group its normal difficulty switches on): an active one
    // keeps the group out whatever switches it on. Only that six-star form is reviewed; the challenge-mode and other
    // levels that name the rule keep their refusal.
    if (rune.key === 'level_hidden_group_disable') {
      const [entry] = rune.blackboard ?? [];
      if (rune.difficultyMask !== 'SIX_STAR' || !sixStar) throw Error('Invalid rune parameter: level_hidden_group_disable.key');
      if (rune.blackboard?.length !== 1 || entry.key !== 'key' || entry.value !== 0
        || typeof entry.valueStr !== 'string' || !/^[a-z0-9_-]+$/i.test(entry.valueStr))
        throw Error('Invalid hidden-group rune');
      hiddenGroups[entry.valueStr] ??= false;
      if (active) hiddenGroupsOff.add(entry.valueStr);
      continue;
    }
    if (rune.key === 'enemy_skill_blackb_mul') {
      const values = {}, selectors = {};
      for (const entry of rune.blackboard ?? []) {
        if (['enemy', 'skill'].includes(entry.key)) {
          const pattern = entry.key === 'enemy' ? /^enemy_[a-z0-9_]+(?:\|enemy_[a-z0-9_]+)*$/ : /^[a-zA-Z][a-zA-Z0-9_]*$/;
          if (Object.hasOwn(selectors, entry.key) || entry.value !== 0 || !pattern.test(entry.valueStr ?? ''))
            throw Error('Invalid enemy skill selector');
          selectors[entry.key] = entry.valueStr;
        } else {
          if (!/^[a-zA-Z0-9_.@\[\]]+$/.test(entry.key) || Object.hasOwn(values, entry.key)
            || !Number.isFinite(entry.value) || entry.value <= 0 || entry.valueStr) throw Error('Invalid enemy skill multiplier');
          values[entry.key] = entry.value;
        }
      }
      if (!selectors.enemy || !Object.keys(values).length) throw Error('Incomplete enemy skill multiplier');
      // Without a `skill` selector each key names its skill itself ("PetrifiedRay.atk_scale", 9-19 Challenge).
      const scoped = selectors.skill ? Object.entries(values).map(([key, value]) => [selectors.skill, key, value])
        : Object.entries(values).map(([key, value]) => {
          const m = /^([a-zA-Z][a-zA-Z0-9_]*)\.(.+)$/.exec(key);
          if (!m) throw Error('Incomplete enemy skill multiplier');
          return [m[1], m[2], value];
        });
      const ids = selectors.enemy.split('|');
      if (new Set(ids).size !== ids.length) throw Error('Duplicate enemy skill target');
      for (const id of ids) {
        const skills = enemySkillScoped[id] ??= {};
        for (const [skill, key, value] of scoped) { const params = skills[skill] ??= {}; params[key] = (params[key] ?? 1) * value; }
      }
      continue;
    }
    const bb = {};
    let targets = null, excluded = null;
    for (const entry of rune.blackboard ?? []) {
      // `enemy_exclude` (H16-1, H16-3): the multiplier is for every enemy but these.
      if (entry.key === 'enemy_exclude' && rune.key === 'enemy_attribute_mul') {
        if (excluded || targets || entry.value !== 0 || typeof entry.valueStr !== 'string'
          || !/^enemy_[a-z0-9_]+(?:\|enemy_[a-z0-9_]+)*$/.test(entry.valueStr))
          throw Error(`Invalid enemy targeting: ${rune.key}`);
        excluded = entry.valueStr.split('|');
        if (new Set(excluded).size !== excluded.length) throw Error(`Duplicate enemy targeting: ${rune.key}`);
        continue;
      }
      if (entry.key === 'enemy' && ['ebuff_attribute', 'enemy_attribute_mul', 'enemy_attribute_additive_mul', 'enemy_attribute_add', 'enemy_weight_add', 'ebuff_talent_blackb_mul', 'enemy_talent_blackb_mul', 'enemy_talent_blackb_add', 'enemy_skill_radius_mul', 'enemy_attackradius_mul'].includes(rune.key)) {
        if (targets || entry.value !== 0 || typeof entry.valueStr !== 'string'
          || !/^enemy_[a-z0-9_]+(?:\|enemy_[a-z0-9_]+)*$/.test(entry.valueStr))
          throw Error(`Invalid enemy targeting: ${rune.key}`);
        if (excluded) throw Error(`Invalid enemy targeting: ${rune.key}`);
        targets = entry.valueStr.split('|');
        // The game's own six-star rule (`rune_alias` sixstar_basic_attribute) names one enemy twice in 16-6. Being on
        // the list is what counts, so it is applied once. Any other repeated name is refused as before.
        if (rune.key === 'enemy_attribute_mul' && rune.sixStarAlias === 'sixstar_basic_attribute')
          targets = [...new Set(targets)];
        else if (new Set(targets).size !== targets.length) throw Error(`Duplicate enemy targeting: ${rune.key}`);
        continue;
      }
      const signedAddition = ['global_initial_cost_add', 'global_placable_char_num_add', 'gbuff_placable_char_num', 'enemy_attribute_add', 'enemy_talent_blackb_add'].includes(rune.key);
      const nonnegativeMultiplier = ['enemy_talent_blackb_mul', 'ebuff_talent_blackb_mul'].includes(rune.key);
      if (Object.hasOwn(bb, entry.key) || !Number.isFinite(entry.value)
        || (!signedAddition && (nonnegativeMultiplier ? entry.value < 0 : entry.value <= 0)) || entry.valueStr)
        throw Error(`Invalid rune parameter: ${rune.key}.${entry.key}`);
      bb[entry.key] = entry.value;
    }
    if (rune.key === 'ebuff_skill_cd' && Object.keys(bb).join() === 'scale') {
      enemySkillCooldownScale *= bb.scale;
    } else if (rune.key === 'enemy_skill_radius_mul' && targets && Object.keys(bb).join() === 'scale') {
      for (const id of targets) enemySkillRadiusScoped[id] = (enemySkillRadiusScoped[id] ?? 1) * bb.scale;
    } else if (['ebuff_talent_blackb_mul', 'enemy_talent_blackb_mul'].includes(rune.key) && Object.keys(bb).length) {
      const sets = targets ? targets.map(id => enemyTalentScoped[id] ??= {}) : [enemyTalentGlobal];
      for (const set of sets) for (const [key, value] of Object.entries(bb)) {
        set[key] = (set[key] ?? 1) * value;
      }
    } else if (rune.key === 'enemy_talent_blackb_add' && targets && Object.keys(bb).length) {
      for (const id of targets) for (const [key, value] of Object.entries(bb)) {
        const set = enemyTalentAddScoped[id] ??= {};
        set[key] = (set[key] ?? 0) + value;
      }
    } else if (['global_initial_cost_add', 'global_placable_char_num_add', 'gbuff_placable_char_num'].includes(rune.key)
      && Object.keys(bb).join() === 'value' && Number.isSafeInteger(bb.value)) {
      const field = rune.key === 'global_initial_cost_add' ? 'initial_dp' : 'unit_limit';
      const value = (battle[field] ?? source.battle?.[field]) + bb.value;
      if (!Number.isSafeInteger(value) || value < 0) throw Error(`Invalid stage budget: ${field}`);
      battle[field] = value;
    } else if (rune.key === 'cbuff_max_cost' && Object.keys(bb).sort().join() === 'max_cost,max_cost_ceil'
      && Number.isSafeInteger(bb.max_cost) && Number.isSafeInteger(bb.max_cost_ceil) && bb.max_cost <= bb.max_cost_ceil) {
      // Chapter 12: the DP cap starts at max_cost; ModifyMaxCost (the Norport Civilian's reward) may raise it up to
      // max_cost_ceil.
      if (battle.max_dp_ceil != null) throw Error('Duplicate stage DP capacity rule');
      battle.max_dp = bb.max_cost; battle.max_dp_ceil = bb.max_cost_ceil;
    } else if (rune.key === 'cbuff_initial_cost' && Object.keys(bb).join() === 'cost' && Number.isSafeInteger(bb.cost)) {
      // The legacy starting-DP rune (only 0-6 Challenge): `cost` DP added to the level's initialCost.
      // Confirmed in game by the owner (2026-11-24): 0-6 Challenge starts with 8 + 3 = 11 DP.
      const value = (battle.initial_dp ?? source.battle?.initial_dp) + bb.cost;
      if (!Number.isSafeInteger(value) || value < 0) throw Error('Invalid stage budget: initial_dp');
      battle.initial_dp = value;
    } else if (['cbuff_cost_recovery', 'global_cost_recovery_mul'].includes(rune.key) && Object.keys(bb).join() === 'scale') {
      // This legacy rune multiplies the recovery INTERVAL: OF-EX5's scale 3
      // means one third the ordinary natural DP rate, not triple recovery.
      const rate = (battle.dp_per_second ?? source.battle?.dp_per_second) / bb.scale;
      const interval = (battle.dp_recovery_interval_seconds ?? source.battle?.dp_recovery_interval_seconds) * bb.scale;
      if (!Number.isFinite(rate) || rate < 0 || !Number.isFinite(interval) || interval <= 0)
        throw Error('Invalid stage DP recovery interval');
      battle.dp_per_second = rate; battle.dp_recovery_interval_seconds = interval;
    } else if (['gbuff_lifepoint', 'global_lifepoint'].includes(rune.key) && Object.keys(bb).join() === 'value' && Number.isSafeInteger(bb.value)) {
      if (battle.max_life != null) throw Error('Conflicting life-point runes');
      battle.max_life = bb.value;
    } else if (['enemy_weight_add', 'ebuff_weight'].includes(rune.key) && Object.keys(bb).join() === 'value' && Number.isSafeInteger(bb.value)) {
      const sets = targets ? targets.map(id => enemyScopedAdd[id] ??= {}) : [enemyAdd];
      for (const set of sets) set.massLevel = (set.massLevel ?? 0) + bb.value;
    } else if ((rune.key === 'ebuff_attack_radius' && Object.keys(bb).join() === 'range_scale')
      || (rune.key === 'enemy_attackradius_mul' && Object.keys(bb).join() === 'scale')) {
      const multiplier = bb.range_scale ?? bb.scale;
      // The raw source radius also belongs to abilities on some melee enemies.
      // Their effective ordinary-attack radius remains zero, so this never
      // turns a blocker-only enemy into a ranged attacker.
      const sets = targets ? targets.map(id => enemyScoped[id] ??= {}) : [enemies];
      for (const set of sets) for (const key of ['rangeRadius', 'rawRangeRadius'])
        set[key] = (set[key] ?? 1) * multiplier;
    } else if (rune.key === 'enemy_attribute_add' && Object.keys(bb).length) {
      for (const [key, value] of Object.entries(bb)) {
        // LE-EX-5 explicitly adds 1.3 ASPD points. Do not reinterpret a
        // fractional addition as a multiplier or a percentage bonus.
        // (A contract adds the two elemental resistances: EP_RESISTANCE, EP_DAMAGE_RESISTANCE.)
        const field = { atk: 'atk', def: 'def', magic_resistance: 'res', attack_speed: 'aspd', EP_RESISTANCE: 'elementRes', EP_DAMAGE_RESISTANCE: 'elementDmgRes' }[key];
        if (!field) throw Error(`Unsupported additive enemy rune attribute: ${key}`);
        const sets = targets ? targets.map(id => enemyScopedAdd[id] ??= {}) : [enemyAdd];
        for (const set of sets) set[field] = (set[field] ?? 0) + value;
      }
    } else if (rune.key === 'enemy_attribute_mul' && excluded && Object.keys(bb).length) {
      const values = {};
      for (const [key, value] of Object.entries(bb)) {
        if (!ATTRIBUTES[key]) throw Error(`Unsupported enemy rune attribute: ${key}`);
        values[ATTRIBUTES[key]] = value;
      }
      enemyExcluding.push({ exclude: excluded, values });
    } else if (rune.key === 'enemy_attribute_additive_mul' && Object.keys(bb).length) {
      // Contingency Contract: an attribute scaled by 1 + value, for every enemy or for the named ones. Runes of this
      // kind add their values before the scale is taken ("同类效果叠加"): the sums are kept, the scale is taken where
      // the enemies' records are written (stage-contracts.js; the stage build refuses the key).
      for (const [key, value] of Object.entries(bb)) {
        if (!ATTRIBUTES[key]) throw Error(`Unsupported enemy rune attribute: ${key}`);
        for (const id of targets ?? ['*']) { const set = enemyAdditiveScale[id] ??= {}; set[ATTRIBUTES[key]] = (set[ATTRIBUTES[key]] ?? 0) + value; }
      }
    } else if (['ebuff_attribute', 'enemy_attribute_mul'].includes(rune.key) && Object.keys(bb).length) {
      for (const [key, value] of Object.entries(bb)) {
        // The original 4-4 challenge contains this neutral legacy typo.
        // Do not reinterpret non-neutral values as a supported HP modifier.
        if (key === 'map_hp' && value === 1) continue;
        if (!ATTRIBUTES[key]) throw Error(`Unsupported enemy rune attribute: ${key}`);
        const sets = targets ? targets.map(id => enemyScoped[id] ??= {}) : [enemies];
        for (const set of sets) set[ATTRIBUTES[key]] = (set[ATTRIBUTES[key]] ?? 1) * value;
      }
    } else throw Error(`Unsupported stage rune: ${rune.key}`);
  }
  if (mainline16.system !== mainline16.hide) throw Error('Unsupported chapter 16 pollution rule');
  if (mainline17Boss && !mainline17) throw Error('Unsupported chapter 17 boss rule');
  // The two areas and the view's move between them come together (17-18).
  if (!!mainline17Areas !== mainline17Room) throw Error('Unsupported chapter 17 boss rule');
  for (const name of hiddenGroupsOff) hiddenGroups[name] = false;
  if (Object.keys(inkAssign).length && !inkAssigned || inkTileAssign.length && !inkPrint) throw Error('Unsupported rune assignment');
  // The extra cost and the buff that takes it come together; the printing's three need the printing.
  if ((deployCostDelta != null) !== (sideRules.deployCostApply === true)) throw Error('Unsupported deployment cost rune');
  if ((sideRules.inkSpDown || sideRules.inkStampStun || sideRules.inkKnifeWithdraw) && !inkPrint) throw Error('Unsupported side buff rune');
  const { deployCostApply, ...sideOut } = sideRules;
  for (const key of Object.keys(enemyRules)) if (!Object.keys(enemyRules[key]).length) delete enemyRules[key];
  if ((enemyRules.inkThiefAfterSteal || enemyRules.inkExitBranch) && !inkPrint) throw Error('Unsupported enemy buff rune');
  // The longer range and the rune that allows it come together; so do the second target and its two selector runes.
  if (JSON.stringify(Object.keys(enemyRules.inkThiefAfterSteal ?? {}).filter(id => enemyRules.inkThiefAfterSteal[id].range > 0).sort()) !== JSON.stringify([...rangeExtendable].sort())) throw Error('Unsupported range rune');
  const multi = WEALTH_FROGS.filter(id => Object.hasOwn(enemyTalentAddScoped[id] ?? {}, 'Attack.attack@max_target'));
  if (JSON.stringify(multi) !== JSON.stringify(WEALTH_FROGS.filter(id => selectorRunes[id])) || Object.values(selectorRunes).some(s => Object.keys(s).length !== 2)
    || multi.some(id => !Number.isSafeInteger(enemyTalentAddScoped[id]['Attack.attack@max_target']) || enemyTalentAddScoped[id]['Attack.attack@max_target'] <= 0)) throw Error('Unsupported selector rune');
  if (Object.keys(characterAdditiveScale).length) {
    if (Object.values(characterAdditiveScale).some(v => !(1 + v > 0))) throw Error('Invalid character attribute scale');
    characterAttributes.push({ professionMask: 1023, buildableMask: 3, multipliers: Object.fromEntries(Object.entries(characterAdditiveScale).map(([k, v]) => [k, 1 + v])) });
  }
  return { variant: source.variant?.kind ?? null, source: receipt.source, battle, enemies, enemyAdd, hiddenGroups,
    ...(sightSystem ? { sightSystem } : {}),
    ...(revenantBeams ? { revenantBeams } : {}),
    ...(prtsControl ? { prtsControl } : {}),
    ...(originiumBursts ? { originiumBursts } : {}),
    ...(mainline16.system ? { mainline16: true } : {}),
    ...(mainline17 ? { mainline17: true } : {}),
    ...(mainline17Boss ? { mainline17Boss: true } : {}),
    ...(inkPrint ? { inkPrint } : {}),
    ...(inkTileAssign.length ? { inkTileAssign } : {}),
    ...(mainline17Room ? { mainline17BossRoom: true, mainline17Areas } : {}),
    ...(Object.keys(reedTileParameters).length ? { reedTileParameters } : {}),
    ...(reedIgnitions.length ? { reedIgnitions } : {}),
    ...(deploymentExcludedProfessionMask ? { deploymentExcludedProfessionMask } : {}),
    ...(excludePredefinedTraps ? { excludePredefinedTraps } : {}),
    ...(predefinedDeckCards ? { predefinedDeckCards } : {}),
    ...(enemySkillCooldownScale !== 1 ? { enemySkillCooldownScale } : {}),
    ...(Object.keys(enemySkillPeriodScoped).length ? { enemySkillPeriodScoped } : {}),
    ...(Object.keys(enemySkillInitPeriodScoped).length ? { enemySkillInitPeriodScoped } : {}),
    ...(Object.keys(predefinedDevices).length ? { predefinedDevices } : {}),
    ...(Object.keys(predefinedOperators).length ? { predefinedOperators } : {}),
    ...(Object.keys(enemyScoped).length ? { enemyScoped } : {}),
    ...(enemyExcluding.length ? { enemyExcluding } : {}),
    ...(Object.keys(enemyTalentAddScoped).length ? { enemyTalentAddScoped } : {}),
    ...(Object.keys(enemyTalentScoped).length ? { enemyTalentScoped } : {}),
    ...(Object.keys(tokenCountAdd).length ? { tokenCountAdd } : {}),
    ...(Object.keys(tokenCostAdd).length ? { tokenCostAdd } : {}),
    ...(Object.keys(enemyAdditiveScale).length ? { enemyAdditiveScale } : {}),
    ...(Object.keys(enemyDamageTaken).length ? { enemyDamageTaken } : {}),
    ...(enemyUnblockable.length ? { enemyUnblockable } : {}),
    ...(deployCostDelta != null ? { deployCostExtra: deployCostDelta } : {}),
    ...sideOut,
    ...enemyRules,
    ...(allyCards.length ? { allyCards } : {}),
    ...(forbiddenLocations.length ? { forbiddenLocations } : {}),
    ...(Object.keys(deviceSkillCost).length ? { deviceSkillCost } : {}),
    ...(Object.keys(deviceSkillAdd).length ? { deviceSkillAdd } : {}),
    ...(Object.keys(enemyReplacements).length ? { enemyReplacements } : {}),
    ...(Object.keys(enemyDynamicAbilities).length ? { enemyDynamicAbilities } : {}),
    ...(Object.keys(enemyScopedAdd).length ? { enemyScopedAdd } : {}),
    ...(environmentBuffs.length ? { environmentBuffs } : {}),
    ...(Object.keys(environmentOverrides).length ? { environmentOverrides } : {}),
    ...(deploymentDamage.length ? { deploymentDamage } : {}),
    ...(Object.keys(enemyTalentGlobal).length ? { enemyTalentGlobal } : {}),
    ...(characterAttributes.length ? { characterAttributes } : {}),
    ...(Object.keys(enemySkillScoped).length ? { enemySkillScoped } : {}),
    ...(Object.keys(enemySkillRadiusScoped).length ? { enemySkillRadiusScoped } : {}),
    ...(Object.keys(enemyElementalDamage).length ? { enemyElementalDamage } : {}) };
}
