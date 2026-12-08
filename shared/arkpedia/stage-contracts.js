// SPDX-License-Identifier: GPL-3.0-or-later
// The contracts of a Contingency Contract level (data/arkpedia-ccb-contracts.json, tools/arkpedia/ccb-contracts.mjs).
//
// A contract is a list of runes, in the game's own rune form but with a selector instead of a level rune's masks.
// `contractRunes` turns them into level runes, so the one rule compiler (stage-rules.js) reads them. The selector of
// each rune kind is stated here: a rune whose selector is not the one its kind is known with is refused, never
// guessed. (Checked against the upstream season file for Ink-Stained Archive: of a selector's fields only
// `professionMask`, `buildableMask` and `heightTypeMask` ever carry a value there; the archive leaves out zeros.)
import { withEnemyImmunities } from './stage-native-rules.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const selectorOf = s => ({ professionMask: s?.professionMask ?? 0, buildableMask: s?.buildableMask ?? 0, heightTypeMask: s?.heightTypeMask ?? 0 });

/** Rune kinds that name no card: the selector is the game's empty one (no class, no tile kind; both heights or none).
 * As a level rune this is the form that applies to the whole level. */
const WHOLE_LEVEL = new Set(['assign_other_rune_blackb', 'global_lifepoint', 'global_squad_num_limit', 'global_placable_char_num_add', 'global_forbid_location', 'level_hidden_group_enable',
  'enemy_attribute_additive_mul', 'enemy_attribute_add', 'enemy_weight_add', 'enemy_life_reduce_add', 'enemy_abnormal_immune', 'enemy_dynamic_ability_new', 'enemy_talent_blackb_add',
  'enemy_mode_range_extendable', 'enemy_reuse_existent_selector', 'enemy_change_select_target_source', 'assign_other_rune_blackb', 'map_tile_blackb_assign']);
/** Global buffs (`env_gbuff_new_with_verify`), by the buff's key: the selector each is known with. */
const GLOBAL_BUFFS = Object.freeze({ 'enemy_damage_scale[phy][additive]': [0, 0, 3], 'enemy_damage_scale[mag][additive]': [0, 0, 3], enemy_block_free: [0, 0, 0],
  common_apply_deploy_cost_post_delta: [1023, 3, 3], character_deploy_bleed: [512, 3, 3], character_deploy_stun: [4, 3, 3], crisisv2_05_sp_recovery_down: [639, 3, 3],
  crisisv2_05_stun_on_hit_by_print: [639, 3, 3], crisisv2_05_withdraw_surrounded_character: [256, 0, 3],
  enemy_add_block_volume: [0, 0, 3], enemy_status_resistance: [0, 0, 0], crisisv2_05_tjgtsz_check_erase_mode: [0, 0, 3], crisisv2_05_cjfrog_switch_mode_multiple_times: [0, 0, 3],
  crisisv2_05_trigger_branch_on_reach_exit: [0, 0, 3] });
/** The class mask a players'-side buff keeps as its rule (the others apply to everything they name). */
const BUFF_MASKS = Object.freeze({ character_deploy_bleed: [512, 'ALL'], character_deploy_stun: [4, 'ALL'], crisisv2_05_sp_recovery_down: [639, 'ALL'], crisisv2_05_stun_on_hit_by_print: [639, 'ALL'], crisisv2_05_withdraw_surrounded_character: ['TRAP', 'NONE'] });
/** Rune kinds for every card of the players' side: all ten classes, both tile kinds. */
const ALL_CARDS = new Set(['global_cost_recovery_mul', 'global_deploy_cost_post_delta', 'char_attribute_additive_mul']);
/** Rune kinds that name classes of cards: the masks are the rule. */
const CLASS_CARDS = new Set(['char_cost_mul', 'char_respawntime_mul']);
/** Rune kinds that name one device card: the TRAP class, no tile kind. */
const ONE_TRAP = new Set(['char_cost_add']);

/** One contract effect as a level rune. */
export function contractRune(effect) {
  const s = selectorOf(effect.selector), key = effect.key;
  if (Object.keys(effect.selector ?? {}).some(k => !['professionMask', 'buildableMask', 'heightTypeMask'].includes(k)) || ![0, 3].includes(s.heightTypeMask))
    throw Error(`Unsupported contract selector: ${key}`);
  const blackboard = effect.blackboard.map(b => ({ key: b.key, value: b.value ?? 0, valueStr: b.valueStr ?? null }));
  let professionMask, buildableMask;
  const buff = key === 'env_gbuff_new_with_verify' ? GLOBAL_BUFFS[effect.blackboard.find(b => b.key === 'key')?.valueStr] : null;
  if (buff && same([s.professionMask, s.buildableMask, s.heightTypeMask], buff)) {
    const [professions, buildable] = BUFF_MASKS[effect.blackboard.find(b => b.key === 'key').valueStr] ?? [1023, 'ALL'];
    return { difficultyMask: 'ALL', key, professionMask: professions, buildableMask: buildable, blackboard };
  }
  if (WHOLE_LEVEL.has(key) && s.professionMask === 0 && s.buildableMask === 0) [professionMask, buildableMask] = [1023, 'ALL'];
  else if (ALL_CARDS.has(key) && s.professionMask === 1023 && s.buildableMask === 3) [professionMask, buildableMask] = [1023, 'ALL'];
  else if (CLASS_CARDS.has(key) && s.professionMask > 0 && s.professionMask <= 1023 && s.buildableMask === 3) [professionMask, buildableMask] = [s.professionMask, 'ALL'];
  else if (ONE_TRAP.has(key) && s.professionMask === 256 && s.buildableMask === 0) [professionMask, buildableMask] = ['TRAP', 'NONE'];
  else throw Error(`Unsupported contract selector: ${key}`);
  return { difficultyMask: 'ALL', key, professionMask, buildableMask, blackboard };
}
export const contractRunes = contract => contract.effects.map(contractRune);

/** The hidden groups a level's contracts switch on, in the source's order. */
export function contractHiddenGroups(data) {
  const names = [];
  for (const g of data.groups) for (const c of g.contracts) for (const e of c.effects) if (e.key === 'level_hidden_group_enable') {
    const name = e.blackboard.find(b => b.key === 'key')?.valueStr;
    if (!/^[a-z0-9_]+$/i.test(name ?? '')) throw Error(`Invalid hidden group: ${c.runeId}`);
    if (!names.includes(name)) names.push(name);
  }
  return names;
}
const groupKey = (names, rules) => names.filter(n => rules.hiddenGroups?.[n] === true).join('+');

/** The compiled rule keys a chosen contract may change, and who reads each:
 * - `battle`: the stage's `battle` block is rebuilt from the level's record (the engine reads Life Points, the DP
 *   rate, the deployment limit; the roster reads the squad limit).
 * - `allyCards`, `forbiddenLocations`, `characterAttributes`: the engine reads them from the stage's rules. (The build
 *   also scales a device token's numbers by `characterAttributes`; the Knife and the cards have no body, so nothing
 *   of this level is built from it. A level with a device token that has a body would need that redone here.)
 * - `tokenCostAdd`: the build writes it into each token's cost, so applying a contract rewrites those costs.
 * - `enemyAdd`, `enemyScopedAdd`, `enemyAdditiveScale`: enemy numbers; the build writes the level's own into the
 *   records, a contract's are written onto the compiled records here (`enemyWithNumbers`).
 * - `hiddenGroups`: the build compiles the waves, so the stage carries the compiled waves of every set of the groups
 *   its contracts switch on (`groupWaves`), and applying a set swaps them in.
 * - `inkPrint`, `inkTileAssign`: the printing reads them from the stage's rules when the battle starts. (The build
 *   takes the Soldier's record from `inkPrint`: the level's own Soldier is the same one, so nothing is missing.)
 * - `enemyDamageTaken`, `enemyUnblockable`: the engine reads them when an enemy appears.
 * - `enemyDynamicAbilities`: immunities; the build writes the level's own into the records, a contract's are written
 *   onto the compiled records here (the same helper).
 * A contract that changes any other key is not built yet. */
const CONSUMED = Object.freeze(['battle', 'allyCards', 'forbiddenLocations', 'tokenCostAdd', 'characterAttributes', ...['enemyAdd', 'enemyScopedAdd', 'enemyAdditiveScale'], 'hiddenGroups', 'inkPrint', 'inkTileAssign', 'enemyDamageTaken', 'enemyUnblockable', 'enemyDynamicAbilities',
  'deployCostExtra', 'deployBleed', 'deployStun', 'inkSpDown', 'inkStampStun', 'inkKnifeWithdraw',
  'enemyBlockVolume', 'enemyStatusResistance', 'inkThiefAfterSteal', 'wealthCoins', 'inkExitBranch', 'enemyTalentAddScoped']);
/** The rule keys that write enemy numbers. The build writes the level's own into each record: scale first, then add.
 * A contract's are written the same way onto the compiled records, which is the same sum only while the level itself
 * has none of them (checked when the contracts are compiled). */
const ENEMY_NUMBERS = Object.freeze(['enemies', 'enemyScoped', 'enemyExcluding', 'enemyAdd', 'enemyScopedAdd', 'enemyAdditiveScale']);
const empty = v => v == null || (Array.isArray(v) ? !v.length : !Object.keys(v).length);
/** An enemy record with the chosen contracts' numbers: each attribute x (1 + the sum of its additive scales, for all
 * enemies and for this one), then + the additions. */
function enemyWithNumbers(record, id, rules) {
  const scale = { ...rules.enemyAdditiveScale?.['*'] }, add = { ...rules.enemyAdd };
  for (const [k, v] of Object.entries(rules.enemyAdditiveScale?.[id] ?? {})) scale[k] = (scale[k] ?? 0) + v;
  for (const [k, v] of Object.entries(rules.enemyScopedAdd?.[id] ?? {})) add[k] = (add[k] ?? 0) + v;
  if (!Object.keys(scale).length && !Object.keys(add).length) return record;
  const stats = { ...record.stats };
  for (const [k, v] of Object.entries(scale)) { if (!Number.isFinite(stats[k]) || !(1 + v > 0)) throw Error(`Invalid enemy scale: ${id}.${k}`); stats[k] *= 1 + v; }
  for (const [k, v] of Object.entries(add)) { if (!Number.isFinite(stats[k])) throw Error(`Invalid enemy addition: ${id}.${k}`); stats[k] += v; }
  return { ...record, stats };
}
/** A talent number a contract adds to, by the kind of the ability the build compiled it into, and that ability's
 * parameter. The build compiles abilities from talents; a contract's addition is written onto the compiled parameter
 * (and the record's talent), after checking that the parameter still is the talent's number. A parameter the build
 * leaves out stands for the default given here. */
const TALENT_PARAMS = Object.freeze({ inkWarden: { '1.damage_scale': ['scale'] }, wealthFrog: { 'Attack.attack@max_target': ['targets', 1] } });
function enemyWithTalents(record, id, adds) {
  if (!adds || !Object.keys(adds).length) return record;
  const bb = { ...record.talents?.bb }, entries = (record.runtimeFeatures?.entries ?? []).map(e => ({ ...e, ...(e.ability ? { ability: { ...e.ability, params: { ...e.ability.params } } } : {}) }));
  for (const [key, add] of Object.entries(adds)) {
    const entry = entries.find(e => TALENT_PARAMS[e.ability?.kind]?.[key]), [param, fallback] = TALENT_PARAMS[entry?.ability.kind]?.[key] ?? [];
    if (!entry || !Number.isFinite(bb[key]) || (entry.ability.params[param] ?? fallback) !== bb[key]) throw Error(`Contract talent not built: ${id}.${key}`);
    bb[key] = entry.ability.params[param] = Math.round((bb[key] + add) * 1e9) / 1e9;
  }
  return { ...record, talents: { ...record.talents, bb }, runtimeFeatures: { ...record.runtimeFeatures, entries } };
}
const changedKeys = (a, b) => Object.keys({ ...a, ...b }).filter(k => !same(a?.[k], b?.[k]));
const TRAP_BIT = 256;

/** What one contract does to the compiled rules, or why it is not built. Pure: the compiler is passed in so this
 * module pulls nothing new into the battle. */
function planContract(compile, source, receipt, base, contract) {
  let runes;
  try { runes = contractRunes(contract); } catch (error) { return { built: false, reason: error.message }; }
  let rules;
  try { rules = compile(source, { ...receipt, runes: [...receipt.runes, ...runes] }); } catch (error) { return { built: false, reason: error.message }; }
  const keys = changedKeys(base, rules), other = keys.filter(k => !CONSUMED.includes(k));
  if (other.length) return { built: false, reason: `Not built: ${other.join(', ')}` };
  if (!keys.length) return { built: false, reason: 'The contract changes nothing' };
  const talents = Object.values(rules.enemyTalentAddScoped ?? {}).flatMap(Object.keys).filter(k => !Object.values(TALENT_PARAMS).some(m => m[k]));
  if (talents.length) return { built: false, reason: `Not built: talent ${talents.join(', ')}` };
  // A cost rule for device cards would have to go through each token's cost: none of this level's does.
  if ((rules.allyCards ?? []).some(r => r.attribute === 'cost' && r.professionMask & TRAP_BIT)) return { built: false, reason: 'Not built: a device card cost scale' };
  return { built: true, runes, keys };
}

/** Build time: a level's contracts as the stage carries them. `data` is the level's entry of
 * data/arkpedia-ccb-contracts.json; `stage` the compiled base stage; `receipt` the level's own rules. */
export function compileStageContracts({ compile, source, receipt, stage, data, origin }) {
  const base = stage.rules, seen = new Set();
  if (ENEMY_NUMBERS.some(k => !empty(base[k]))) throw Error('The level writes enemy numbers itself: contracts cannot be added onto its records');
  const add = base.tokenCostAdd ?? {}, tokenBase = {};
  for (const t of stage.tokens ?? []) {
    const before = t.cost - (add[t.unitId] ?? 0);
    // A cost the level's own rule pushed to the floor cannot be taken back apart.
    if (!Number.isSafeInteger(before) || before < 0 || t.cost === 0 && (add[t.unitId] ?? 0) < 0) throw Error(`Ambiguous token cost: ${t.unitId}`);
    tokenBase[t.unitId] = before;
  }
  const groups = data.groups.map(g => ({ id: g.id, name: g.name, originalName: g.originalName, bonus: g.bonus, contracts: g.contracts.map(c => {
    if (!/^[a-z0-9_]+$/.test(c.runeId ?? '') || seen.has(c.runeId)) throw Error(`Invalid or duplicate contract id: ${c.runeId}`);
    seen.add(c.runeId);
    if (!Number.isSafeInteger(c.score) || c.score < 0 || typeof c.group !== 'string' || !c.group) throw Error(`Invalid contract: ${c.runeId}`);
    const plan = planContract(compile, source, receipt, base, c);
    return { id: c.runeId, name: c.name, description: c.description, score: c.score, group: c.group, exclusion: c.exclusion ?? null,
      built: plan.built, ...(plan.built ? { runes: plan.runes } : { reason: plan.reason }) };
  }) }));
  const hidden = contractHiddenGroups(data), groupWaves = stage.contractGroupWaves ?? {};
  for (let mask = 1; mask < 1 << hidden.length; mask++) if (!groupWaves[hidden.filter((_, i) => mask & 1 << i).join('+')]) throw Error('Missing compiled waves of a hidden-group set');
  if (!empty(base.hiddenGroups)) throw Error('The level switches hidden groups itself');
  delete stage.contractGroupWaves;
  return { season: data.season, map: data.map, origin, hiddenGroups: hidden, groupWaves, source: { slug: source.slug, id: source.id, stage_type: source.stage_type, variant: source.variant ?? null, battle: source.battle },
    receipt: { ...receipt }, tokenBase, groups };
}

export const stageContractList = stage => (stage?.contracts?.groups ?? []).flatMap(g => g.contracts.map(c => ({ ...c, pack: g.id })));

/** Battle creation: the stage with a chosen set of contracts applied. Throws on an id the level does not have, on two
 * contracts of one group or one exclusion, on a contract that is not built, and on any compiled rule key this function
 * does not consume. With no contract the stage is returned as it is. */
export function applyStageContracts(stage, ids, compile) {
  if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string')) throw Error('Invalid contract selection');
  if (!ids.length) return stage;
  const K = stage.contracts, all = stageContractList(stage);
  if (!K || !all.length) throw Error('This stage has no contracts');
  if (typeof compile !== 'function') throw Error('Contracts need the rule compiler');
  const chosen = ids.map(id => { const c = all.find(x => x.id === id); if (!c) throw Error(`Unknown contract: ${id}`); return c; });
  if (new Set(ids).size !== ids.length) throw Error('A contract is chosen twice');
  for (const [i, c] of chosen.entries()) for (const d of chosen.slice(i + 1)) {
    if (c.group === d.group) throw Error(`Contracts of one group: ${c.id}, ${d.id}`);
    if (c.exclusion && c.exclusion === d.exclusion) throw Error(`Contracts that exclude each other: ${c.id}, ${d.id}`);
  }
  const unbuilt = chosen.filter(c => !c.built);
  if (unbuilt.length) throw Error(`Contract not built: ${unbuilt.map(c => c.id).join(', ')}`);
  const base = compile(K.source, K.receipt);
  if (changedKeys(base, stage.rules).length) throw Error('The stage\'s rules are not its level\'s own');
  const rules = compile(K.source, { ...K.receipt, runes: [...K.receipt.runes, ...chosen.flatMap(c => c.runes)] });
  const keys = changedKeys(base, rules), other = keys.filter(k => !CONSUMED.includes(k));
  if (other.length) throw Error(`Contracts change rules that are not built: ${other.join(', ')}`);
  const add = rules.tokenCostAdd ?? {}, group = groupKey(K.hiddenGroups ?? [], rules), waves = group ? K.groupWaves?.[group] : null;
  if (Object.keys(rules.hiddenGroups ?? {}).some(n => rules.hiddenGroups[n] === true && !(K.hiddenGroups ?? []).includes(n)) || group && !waves) throw Error(`Hidden groups without compiled waves: ${group}`);
  return { ...stage, rules, battle: { ...K.source.battle, ...rules.battle },
    ...(waves ? { geometry: { ...stage.geometry, waves: waves.geometryWaves, spawnTiles: waves.spawnTiles, hiddenGroupsMerged: waves.hiddenGroupsMerged }, pathing: waves.pathing,
      ...(waves.waveProgramWaves ? { waveProgram: { ...stage.waveProgram, waves: waves.waveProgramWaves } } : {}) } : {}),
    enemies: Object.fromEntries(Object.entries(stage.enemies).map(([id, record]) => [id, withEnemyImmunities(enemyWithTalents(enemyWithNumbers(record, id, rules), id, rules.enemyTalentAddScoped?.[id]), rules.enemyDynamicAbilities?.[id])])),
    tokens: (stage.tokens ?? []).map(t => ({ ...t, cost: Math.max(0, K.tokenBase[t.unitId] + (add[t.unitId] ?? 0)) })),
    contractsChosen: { ids: [...ids], score: chosen.reduce((n, c) => n + c.score, 0) } };
}

/** The client's battle data (`data.stage`, and `data.enemies` which holds the stage's enemy records beside the
 * embedded ones) with a chosen set applied. Both are replaced: a battle reads enemy records from `data.enemies`. */
export function applyContractsToData(data, ids, compile) {
  const stage = applyStageContracts(data.stage, ids, compile);
  if (stage !== data.stage) { data.stage = stage; data.enemies = { ...data.enemies, ...stage.enemies }; }
  return data;
}
