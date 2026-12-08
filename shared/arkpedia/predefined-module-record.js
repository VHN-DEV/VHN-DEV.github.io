// SPDX-License-Identifier: GPL-3.0-or-later
// Applies a preset operator's compiled module (tools/arkpedia/stage-predefined-operators.mjs stores the definition that
// shared/arkpedia/predefined-modules.js reviewed) to its operator record. No source data is imported here.
const finite = (...values) => values.every(v => typeof v === 'number' && Number.isFinite(v));

// The one effect each reviewed module's trait has: Logos's Necrosis injury, Mantra's scale on damage to a unit in an
// element burst, or Closure's scale on the damage her reinforcements take from units they block. A definition carries
// exactly one of them.
const traitOf = module => {
  const injury = 'epDamageRatio' in module || 'element' in module, scale = 'burstDamageScale' in module, guard = 'blockedDamageScale' in module;
  if (guard) return !injury && !scale && finite(module.blockedDamageScale) && module.blockedDamageScale > 0 && module.blockedDamageScale <= 1
    ? { blockedDamageScale: module.blockedDamageScale } : null;
  if (injury && !scale && finite(module.epDamageRatio) && module.epDamageRatio >= 0 && module.epDamageRatio <= 1
    && module.element === 'apoptosis') return { epDamageRatio: module.epDamageRatio, element: module.element };
  if (scale && !injury && finite(module.burstDamageScale) && module.burstDamageScale >= 1 && module.burstDamageScale <= 2)
    return { burstDamageScale: module.burstDamageScale };
  return null;
};

/** An operator record (loadout.js `recordFor`) wearing `module`. The input record is not changed. */
export function withPredefinedModule(record, module) {
  const talent = module?.talent, old = record?.talents?.[talent?.index], effect = module && traitOf(module);
  if (!module || record.charId !== module.operator || !old || !effect || !finite(module.stats?.maxHp, module.stats?.atk)
    || module.stats.maxHp < 0 || module.stats.atk < 0 || 'def' in module.stats && !(finite(module.stats.def) && module.stats.def >= 0) || !talent.bb || !Object.values(talent.bb).every(v => finite(v)))
    throw Error(`Invalid predefined operator module: ${module?.id}`);
  const talents = record.talents.map((t, i) => i === talent.index
    ? { ...t, name: talent.name, description: talent.description, blackboard: talent.blackboard, bb: { ...talent.bb } } : t);
  return { ...record, talents,
    stats: { ...record.stats, maxHp: record.stats.maxHp + module.stats.maxHp, atk: record.stats.atk + module.stats.atk,
      ...(module.stats.def ? { def: record.stats.def + module.stats.def } : {}) },
    module: { id: module.id, stage: module.stage, name: module.name, ...effect, trait: module.trait } };
}
