// SPDX-License-Identifier: GPL-3.0-or-later
// Held selected-source roster contract; this cannot register a playable operator.
import e from '../../../data/arkpedia-native-operators/char_4228_closur.json' with { type: 'json' };
import { CLOSUR_ID as ID, selectedClosurBuild } from './arkpedia-closur-source.js';
export const CLOSUR_ROSTER_CONTRACT = Object.freeze({
  scope: 'Selected Closure roster talent: strongest DP floor and Rhodes Island operator ATK; unmoduled, or with the one reviewed module of a stage preset',
  limits: 'Deck category/tag aliases and negative-DP recovery are explicit regular-stage mappings, not compiled Unity dispatch proof. No playable kit is installed.',
  frameParity: false,
});
/** `worn`: the reviewed module a stage's preset Closure wears, by build (arkpedia.js); it replaces talent 1's numbers. */
export function installClosurRoster(b, builds, { contract, worn = null } = {}) {
  if (contract !== CLOSUR_ROSTER_CONTRACT) throw Error('Closure requires its selected roster contract');
  if (!Array.isArray(builds) || !builds.length || builds.some(r => r.id !== ID) || b.regularClosurRoster)
    throw Error('Invalid or repeated Closure roster source');
  const selected = builds.map(selectedClosurBuild);
  const native = e.characters[ID].flatMap(r => r.components).find(p => p.pathId === '-794512117237428718').data;
  if (native._options.selector.filterTag !== 'rhodes' || native._options.selector.categoryMask !== 639
    || native._options.selector.excludeMe !== 0 || native._minCostExtremeSetting.key !== 'closur_t_2'
    || native._minCostExtremeSetting.takeMax !== 1) throw Error('Unreviewed Closure deck talent selector');
  const moduleOf = build => { const m = worn?.get(build) ?? null;
    if (m && (m.id !== 'uniequip_002_closur' || m.stage !== 3 || m.talent?.index !== 1)) throw Error('Unreviewed Closure module');
    return m; };
  const moduled = builds.some(moduleOf);
  const talents = selected.map((r, i) => moduleOf(builds[i])?.talent.bb ?? r.talentBb[1]).filter(Boolean);
  const floor = Math.min(0, ...talents.map(t => t.cost)), atk = Math.max(0, ...talents.map(t => t.atk));
  const playerId = 'arkpedia', key = 'closur:roster:rhodes-atk';
  if (!b.getPlayer(playerId) || !(moduled ? [-5, -6] : [0, -3, -4]).includes(floor) || !(moduled ? [.08] : [0, .04]).includes(atk))
    throw Error('Unreviewed Closure roster talent values');
  b.regularDpFloors ??= new Map();
  if (b.regularDpFloors.has(playerId)) throw Error('Existing unreviewed regular DP floor');
  b.regularDpFloors.set(playerId, floor);
  const recipients = new Set();
  const apply = u => {
    if (atk === 0 || u.ownerId !== playerId || u.side !== 'ally' || u.kind !== 'op' || !u.def.tags.includes('rhodes')) return;
    b.addBuff(u, { key, mods: { atkPct: atk }, persist: true, allowDead: true }); recipients.add(u);
  };
  for (const u of b.allyUnits) apply(u);
  const deploy = b.on('deploy', ({ unit }) => apply(unit));
  const end = b.on('battleEnd', () => { b.off(deploy); b.off(end); });
  const result = { floor, atk, selected, recipients };
  b.regularClosurRoster = result; return result;
}

/** Roster service boundary keeps the reviewed contract with its controller. */
export function installSelectedClosurRoster(battle, builds, worn = null) {
  const selected = builds.filter(build => build.id === ID);
  if (selected.length) return installClosurRoster(battle, selected, { contract: CLOSUR_ROSTER_CONTRACT, worn });
}
