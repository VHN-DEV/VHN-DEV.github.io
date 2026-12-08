// SPDX-License-Identifier: GPL-3.0-or-later
import { POWER_ARMOR_DEVICE_KEYS } from '../../shared/arkpedia/stage-power-armor.js';
import { originalRoute } from './stage-waves.mjs';
import { readOriginalLevel } from './original-level.mjs';
import { validateStaticDeviceInstances } from './stage-device-instances.mjs';
import { STAGE_DEVICES } from '../../shared/arkpedia/stage-devices.js';
import { damaztiBranchBindings } from '../../shared/arkpedia/enemy-damazti-features.js';
import { BLOOD_THRONE, BLOOD_LORD, BLOOD_LORD_TWO, bloodThroneDefinition } from '../../shared/arkpedia/stage-blood-throne.js';
import { REVENANT_CORE } from '../../shared/arkpedia/stage-kindling-revenant.js';
import { HIDDEN_TUNNEL, MINER_BRANCH } from '../../shared/arkpedia/stage-mainline16-devices.js';
import { MINER_GUERRILLA } from '../../shared/arkpedia/enemy-miner-guerrilla-features.js';
import { rampagingBeastBranchBindings } from '../../shared/arkpedia/enemy-mirbst-features.js';
import { yurodstvoBranchBindings } from '../../shared/arkpedia/enemy-folchr-features.js';
import { mainline17BranchBindings } from '../../shared/arkpedia/stage-mainline17.js';
import { inkContractBranch } from '../../shared/arkpedia/stage-ink.js';
// The Throne's branch ids are fixed by sktok_bldore, not by the instance.
const THRONE = bloodThroneDefinition({ level: 1, skillLevel: 1, direction: 'UP', branchId: 'bldore' });

const near = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= .00101;
const delay = n => Number.isFinite(n) && n >= 0;

/** Explicitly bound, single-phase spawn branches. Never flatten a trigger into
 * the main wave or silently discard an unknown branch/controller. */
/** `randomKeys`: branches run by PickRandomBranchPhase (the Bloodcalling Altar); only they may have several phases. */
/** `sequenceKeys`: branches run one phase at a time by MoveNextLevelBranch (the Core Amplifiers); they keep every phase. */
/** `unmanagedKeys`: branches whose actions the wave scheduler does not manage (Ink-Stained Archive's, run by a contract). */
export function compileStageBranches(level, input, conditional, bindings, randomKeys = new Set(), sequenceKeys = new Set(), unmanagedKeys = new Set()) {
  const geometry = structuredClone(input), branches = {}, remaining = conditional.filter(e => e.source === 'branch' || e.branch);
  const names = Object.keys(level.branches ?? {}), bound = new Set(bindings);
  if (bound.has(undefined) || bound.has('') || names.some(key => !bound.has(key)) || [...bound].some(key => !names.includes(key)))
    throw Error('Missing or unsupported stage branch binding');
  for (const key of names) {
    const branch = level.branches[key];
    if (!(branch.phases?.length === 1 || (randomKeys.has(key) || sequenceKeys.has(key)) && branch.phases?.length > 1) || Object.keys(branch).some(k => k !== 'phases'))
      throw Error(`Unsupported branch phase selection: ${key}`);
    const phaseSpawns = [];
    // The viewer lists a sequence branch's phases one after another: each phase's times follow the previous phase's
    // last spawn. The compiled offsets stay relative to their own phase.
    let viewerBase = 0;
    for (const [phaseIndex, phase] of branch.phases.entries()) {
    const spawns = [];
    if (!delay(phase.preDelay) || !Array.isArray(phase.actions)) throw Error('Invalid branch phase');
    for (const [order, action] of phase.actions.entries()) {
      if (!['SPAWN', 0].includes(action.actionType) || !action.key || action.managedByScheduler !== !unmanagedKeys.has(key)
        || !Number.isSafeInteger(action.count) || action.count < 1 || action.count > 10000
        || !delay(action.preDelay) || !delay(action.interval) || action.hiddenGroup || action.randomSpawnGroupKey
        || action.randomSpawnGroupPackKey || action.extraMeta != null || action.notCountInTotal
        // H16-4 marks its tunnel actions unharmful; a Hidden Tunnel's summon is unharmful whatever the action says.
        || action.isValid === false || (action.isUnharmfulAndAlwaysCountAsKilled && !(key === MINER_BRANCH && action.key === MINER_GUERRILLA))
        || action.forceBlockWaveInBranch
        || ![undefined, 'ALWAYS', 0].includes(action.randomType) || ![undefined, 'ALWAYS', 0].includes(action.refreshType))
        throw Error(`Unsupported branch action: ${key}`);
      for (const flag of ['blockFragment', 'dontBlockWave', 'autoPreviewRoute', 'autoDisplayEnemyInfo'])
        if (![undefined, true, false].includes(action[flag])) throw Error(`Invalid branch flag: ${flag}`);
      const raw = level.extraRoutes?.[action.routeIndex];
      // A sub-tile spawn offset, spawn jitter or reach offset (13-7: -0.15; 13-20: a 0.2 random range; TR-24's bomb track:
      // -0.33) is dropped, as originalRoute does for every wave route; a randomized reach offset or a reach distance is
      // still refused.
      const small = p => !p || Math.abs(p.x) < .5 && Math.abs(p.y) < .5;
      if (!raw || !small(raw.spawnOffset) || !small(raw.spawnRandomRange)
        || raw.checkpoints?.some(cp => !['MOVE', 0, 'WAIT_FOR_SECONDS', 1, 'DISAPPEAR', 5, 'APPEAR_AT_POS', 6].includes(cp.type)
          || cp.randomizeReachOffset || !small(cp.reachOffset) || cp.reachDistance) )
        throw Error('Unsupported branch route');
      let hidden=false;
      for(const cp of raw.checkpoints??[]){
        if(['MOVE',0,'APPEAR_AT_POS',6].includes(cp.type)&&(!cp.position
          ||!Number.isInteger(cp.position.row)||!Number.isInteger(cp.position.col)
          ||cp.position.row<0||cp.position.row>=geometry.rows||cp.position.col<0||cp.position.col>=geometry.cols))
          throw Error('Invalid branch checkpoint position');
        if(['WAIT_FOR_SECONDS',1].includes(cp.type)&&!delay(cp.time))throw Error('Invalid branch wait');
        if(['DISAPPEAR',5].includes(cp.type)){if(hidden)throw Error('Nested branch disappearance');hidden=true;}
        else if(['APPEAR_AT_POS',6].includes(cp.type)){if(!hidden)throw Error('Unpaired branch appearance');hidden=false;}
        else if(hidden&&!['WAIT_FOR_SECONDS',1].includes(cp.type))throw Error('Unsupported hidden branch movement');
      }
      if(hidden)throw Error('Unfinished branch tunnel');
      const route = originalRoute(raw, geometry);
      if (!['walk', 'fly'].includes(route.motion) || [route.start, route.end].some(p => !p
        || !Number.isInteger(p.row) || !Number.isInteger(p.col) || p.row < 0 || p.row >= geometry.rows || p.col < 0 || p.col >= geometry.cols))
        throw Error('Invalid branch route position');
      const offset = phase.preDelay + action.preDelay;
      const i = remaining.findIndex(e => e.source === 'branch' && e.branch === key && e.phase === phaseIndex
        && !e.condition && e.enemy_id === action.key && e.count === action.count && e.route === action.routeIndex
        && near(e.time, offset + (sequenceKeys.has(key) ? viewerBase : 0)) && (action.count === 1 || near(e.interval ?? 0, action.interval)));
      if (i < 0) throw Error('Original/viewer branch spawn mismatch');
      remaining.splice(i, 1);
      let routeIndex = geometry.routes.findIndex(r => JSON.stringify(r) === JSON.stringify(route));
      if (routeIndex < 0) { routeIndex = geometry.routes.length; geometry.routes.push(route); }
      spawns.push({ enemyKey: action.key, routeIndex, count: action.count, offset, interval: action.interval, order });
    }
    phaseSpawns.push(spawns);
    viewerBase += Math.max(0, ...spawns.map(a => a.offset + (a.count - 1) * a.interval));
    }
    branches[key] = { spawns: phaseSpawns[0], ...(randomKeys.has(key) ? { randomPhases: phaseSpawns } : {}),
      ...(sequenceKeys.has(key) ? { sequencePhases: phaseSpawns } : {}) };
  }
  if (remaining.length) throw Error('Unmatched viewer branch spawn');
  return { geometry, branches };
}

const TWIGS = 'trap_086_larva', TWIGS_PAYLOAD = 'enemy_1266_nhapos';
/** Every branch is a single one-seed Twigs payload and the level places no Twigs anywhere. */
export function inertTwigsPayload(level) {
  const branches = Object.values(level.branches ?? {});
  if (!branches.length || !branches.every(b => b.phases?.length === 1 && b.phases[0].actions?.length === 1
    && b.phases[0].actions[0].key === TWIGS_PAYLOAD && b.phases[0].actions[0].count === 1)) return false;
  const placed = [level.predefines, level.hardPredefines].flatMap(p => [...(p?.tokenInsts ?? []), ...(p?.tokenCards ?? []),
    ...(p?.characterInsts ?? []), ...(p?.characterCards ?? [])]);
  return !placed.some(p => p?.inst?.characterKey === TWIGS);
}

export async function prepareStageBranches({ root, rules, compiledRules, geometry, conditional, devices, instances }) {
  const { level, source } = await readOriginalLevel(root, rules);
  // Normal/challenge variants share original branches. A source-hidden armour
  // may remain disabled in this variant, but its branch still needs validation.
  // Validate its complete instance and reject any scheduled activation before
  // accepting that binding; never create a live body for it.
  const inactive = (level.predefines?.tokenInsts ?? []).filter(p => (compiledRules?.predefinedDevices?.[p.alias] ?? !p.hidden) === false
    && POWER_ARMOR_DEVICE_KEYS.includes(p.inst?.characterKey)
    && !devices.some(d => d.key === p.inst.characterKey && d.row === p.position.row && d.col === p.position.col));
  const inactiveDevices = inactive.map(p => ({ key: p.inst.characterKey, ...p.position, hidden: false,
    name: Object.keys(STAGE_DEVICES).find(name => STAGE_DEVICES[name].keys?.includes(p.inst.characterKey)) }));
  const inactiveInstances = {};
  validateStaticDeviceInstances(inactiveDevices, { ...level, predefines: { ...level.predefines,
    tokenInsts: inactive.map(p => ({ ...p, hidden: false })) } }, inactiveInstances);
  const bindings = devices.filter(d => d.key==='trap_758_skzmbx'||d.key==='trap_086_larva'||d.key==='trap_125_bonore'||d.key==='trap_126_outset'||d.key===BLOOD_THRONE||POWER_ARMOR_DEVICE_KEYS.includes(d.key))
    // An Altar whose branch the level lacks (13-19) binds nothing; one naming two (13-8) binds both.
    .flatMap(d => { const i = instances[`${d.key}:${d.row}:${d.col}`]; return i?.branchMissing ? [] : [i?.branchId, ...(i?.shadowedBranchIds ?? [])]; })
    .concat(Object.values(inactiveInstances).map(i => i.branchId))
    // A Bloodcalling Altar's pilot branch (SummonSpilot): the returning Commander Ulšulah.
    .concat(devices.filter(d => d.key === 'trap_125_bonore').map(d => instances[`${d.key}:${d.row}:${d.col}`]?.pilotBranchId).filter(Boolean))
    // The Throne of Blood's own branches (sktok_bldore: blordreborn.branch_id, killbmbcar.branch_id): Duq'arael's two forms.
    .concat(devices.some(d => d.key === BLOOD_THRONE) ? [THRONE.rebornBranchId, THRONE.formTwoBranchId] : [])
    // 14-18: a Core Amplifier's branch (its next phase runs each time one of its cores is broken).
    .concat(devices.filter(d => d.key === REVENANT_CORE).map(d => instances[`${d.key}:${d.row}:${d.col}`]?.branchId).filter(Boolean))
    // Chapter 16: the Hidden Tunnels summon Miner Guerrillas along their own action of one shared branch.
    .concat(devices.some(d => d.key === HIDDEN_TUNNEL) ? [MINER_BRANCH] : [])
    // 12-20: the 'Damazti Cluster' and its decoy summon their fragments through the level's branches.
    .concat(damaztiBranchBindings(level))
    // 16-12, H16-2: the route the Rampaging Abnormal Manglerbeast takes from a hole back onto the field.
    .concat(rampagingBeastBranchBindings(level))
    // 16-16, H16-4: Yurodstvo's route into the second arena, and the Cores it summons phase by phase.
    .concat(yurodstvoBranchBindings(level).route, yurodstvoBranchBindings(level).sequence)
    // 17-18: the last boss and its two escorts come on when the view moves to the second area.
    .concat(mainline17BranchBindings(level, compiledRules));
  // A level can keep the Twigs payload branches (one Corrupted Seed each) without placing any Twigs (11-20 and its
  // adverse variant): nothing can advance them, and the stage's target count excludes them. Accept exactly that case:
  // validate and consume the viewer's branch entries, then compile each as a no-op (no spawns), like the unreferenced
  // activation branches in stage-branch-noops.mjs. Any other unbound branch still fails.
  if (!bindings.length && inertTwigsPayload(level)) {
    compileStageBranches(level, geometry, conditional, Object.keys(level.branches));
    // The viewer lists the payload among the stage's enemies; the level has no database entry for it (it never spawns).
    const inert = structuredClone(geometry);
    if (!(level.enemyDbRefs ?? []).some(r => r.id === TWIGS_PAYLOAD) && inert.enemyConfigurations)
      inert.enemyConfigurations = inert.enemyConfigurations.filter(c => c.enemy_id !== TWIGS_PAYLOAD);
    return { geometry: inert, branches: Object.fromEntries(Object.keys(level.branches).map(key => [key, { spawns: [] }])), sources: [source] };
  }
  // Ink-Stained Archive: the branch a contract runs (stage-ink.js checks its whole shape). Its action is not the
  // scheduler's: it is compiled like any other and marked, and nothing but that contract runs it.
  if (!bindings.length && inkContractBranch(level)) {
    const compiled = compileStageBranches(level, geometry, conditional, Object.keys(level.branches), new Set(), new Set(), new Set(Object.keys(level.branches)));
    return { ...compiled, branches: Object.fromEntries(Object.entries(compiled.branches).map(([key, b]) => [key, { ...b, unmanaged: true }])), sources: [source] };
  }
  // Bloodcalling Altars run a random phase of their branch for each Blood Amber (PickRandomBranchPhase).
  const randomKeys=new Set(devices.filter(d=>d.key==='trap_125_bonore').flatMap(d=>{const i=instances[`${d.key}:${d.row}:${d.col}`];
    return i?.branchMissing?[]:[i?.branchId,...(i?.shadowedBranchIds??[])];}).filter(Boolean));
  // The Throne's Blood Amber branch (SummonEnemiesFollowBranchRoute; a random phase where it has several).
  for (const d of devices.filter(d => d.key === BLOOD_THRONE)) randomKeys.add(instances[`${d.key}:${d.row}:${d.col}`]?.branchId);
  // Core Amplifier branches: one phase for each core that names the branch, in unlock order.
  const sequenceKeys = new Set(devices.filter(d => d.key === REVENANT_CORE).map(d => instances[`${d.key}:${d.row}:${d.col}`]?.branchId).filter(Boolean));
  for (const key of sequenceKeys) {
    const cores = devices.filter(d => d.key === REVENANT_CORE && instances[`${d.key}:${d.row}:${d.col}`]?.branchId === key);
    if (randomKeys.has(key) || level.branches[key]?.phases?.length !== cores.length) throw Error('Unsupported Core Amplifier branch phases');
  }
  for (const key of yurodstvoBranchBindings(level).sequence) sequenceKeys.add(key);
  const compiled=compileStageBranches(level, geometry, conditional, [...new Set(bindings)], randomKeys, sequenceKeys);
  for(const d of [...devices.filter(d=>POWER_ARMOR_DEVICE_KEYS.includes(d.key)), ...inactiveDevices]){
    const key=`${d.key}:${d.row}:${d.col}`,instance=instances[key]??inactiveInstances[key],branch=compiled.branches[instance.branchId];
    const action=branch?.spawns.find(a=>a.order===instance.actionIndex),route=compiled.geometry.routes[action?.routeIndex];
    if(branch?.spawns.length!==1||!action||action.count!==1||action.offset!==0||route.start.row!==d.row||route.start.col!==d.col)
      throw Error('Unsupported Power Armor branch binding');
  }
  for (const d of devices.filter(d=>d.key==='trap_125_bonore')) {
    const id=instances[`${d.key}:${d.row}:${d.col}`]?.pilotBranchId, spawns=id&&compiled.branches[id]?.spawns;
    if (id && !(spawns?.length===1&&spawns[0].enemyKey==='enemy_1368_spilot'&&spawns[0].count===1&&spawns[0].offset===0))
      throw Error('Unsupported Bloodcalling Altar pilot branch');
  }
  if (devices.some(d => d.key === BLOOD_THRONE)) for (const [id, enemy] of [[THRONE.rebornBranchId, BLOOD_LORD], [THRONE.formTwoBranchId, BLOOD_LORD_TWO]]) {
    const spawns = compiled.branches[id]?.spawns;
    if (!(spawns?.length === 1 && spawns[0].enemyKey === enemy && spawns[0].count === 1 && spawns[0].offset === 0))
      throw Error('Unsupported Throne of Blood branch');
  }
  const tunnels = devices.filter(d => d.key === HIDDEN_TUNNEL);
  if (tunnels.length) {
    const spawns = compiled.branches[MINER_BRANCH]?.spawns ?? [], orders = tunnels.map(d => instances[`${d.key}:${d.row}:${d.col}`]?.actionIndex);
    // One single Miner Guerrilla per action, and one action per tunnel.
    if (level.branches[MINER_BRANCH]?.phases?.length !== 1 || spawns.length !== tunnels.length || new Set(orders).size !== orders.length
      || orders.some(o => !spawns.some(a => a.order === o && a.enemyKey === MINER_GUERRILLA && a.count === 1 && a.offset === 0)))
      throw Error('Unsupported Hidden Tunnel branch binding');
  }
  for (const d of devices.filter(d=>d.key==='trap_086_larva')) {
    const instance=instances[`${d.key}:${d.row}:${d.col}`], branch=compiled.branches[instance.branchId];
    if (!branch?.spawns.some(a=>a.order===instance.actionIndex)) throw Error('Missing Twigs branch action');
  }
  return { ...compiled, sources: [source] };
}
