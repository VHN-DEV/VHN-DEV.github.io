// SPDX-License-Identifier: GPL-3.0-or-later
// Original ProfessionMask bits (the game's ProfessionCategory; distinct from handbook class order). A rune writes its
// mask as a name or as a number. The numbers are settled by stage texts beside their runes: 1 Guard (PS-2 Challenge),
// 3 Guard and Sniper (2-5 Challenge), 5 Guard and Defender (LE-EX-1 Challenge), 12 Medic and Defender (3-5 Challenge),
// 34 Sniper and Caster (5-7 Challenge), 68 Defender and Specialist (BW-2 Challenge), and Ink-Stained Archive's
// contracts (4 Defender, 17 Guard and Supporter, 96 Caster and Specialist). Until 2026-12-01 this table had Caster,
// Medic, Supporter, Guard and Defender on each other's bits, so numeric masks named the wrong classes.
export const PROFESSION_BITS = Object.freeze({ WARRIOR: 1, SNIPER: 2, TANK: 4, MEDIC: 8,
  SUPPORT: 16, CASTER: 32, SPECIAL: 64, TOKEN: 128, TRAP: 256, PIONEER: 512 });
export const BUILDABLE_BITS = Object.freeze({ NONE: 0, MELEE: 1, RANGED: 2, ALL: 3 });
export function cardRuleMask(value, bits, maximum) {
  const mask = typeof value === 'string' ? bits[value] : value;
  return Number.isSafeInteger(mask) && mask > 0 && mask <= maximum ? mask : null;
}
// Deployment bans retain the squad card: its squad-wide talents still apply.
// Only operator professions with ALL buildable targeting are admitted so far.
export function stageCardDeploymentBlocked(rules, record) {
  const profession = PROFESSION_BITS[record.profession ?? record.raw?.profession];
  return ((rules?.deploymentExcludedProfessionMask ?? 0) & profession) !== 0;
}
export function stageCardMultiplier(rules, record, attribute) {
  const profession = PROFESSION_BITS[record.profession ?? record.raw?.profession];
  const position = BUILDABLE_BITS[record.position ?? record.raw?.position];
  const id = record.id ?? record.unitId;
  return (rules?.allyCards ?? []).reduce((scale, rule) => rule.attribute === attribute && rule.add == null
    && (!rule.ids || rule.ids.includes(id))
    && (rule.professionMask & profession) !== 0 && (rule.buildableMask === 3 || (rule.buildableMask & position) !== 0) ? scale * rule.scale : scale, 1);
}
/** Additive card rules (char_respawntime_add): seconds added after the multipliers. */
export function stageCardAddition(rules, record, attribute) {
  const profession = PROFESSION_BITS[record.profession ?? record.raw?.profession];
  const position = BUILDABLE_BITS[record.position ?? record.raw?.position];
  const id = record.id ?? record.unitId;
  return (rules?.allyCards ?? []).reduce((sum, rule) => rule.attribute === attribute && rule.add != null
    && (!rule.ids || rule.ids.includes(id))
    && (rule.professionMask & profession) !== 0 && (rule.buildableMask === 3 || (rule.buildableMask & position) !== 0) ? sum + rule.add : sum, 0);
}
/** Skill SP cost multiplier for a stage device (`char_skill_cd_mul`), combining named device rules with matching TRAP/all-ally rules. */
export function stageDeviceSkillCost(rules, id, position = 'NONE') {
  const pos = BUILDABLE_BITS[position] ?? 0;
  let scale = rules?.deviceSkillCost?.[id] ?? 1;
  for (const rule of rules?.allyCards ?? []) {
    if (rule.attribute !== 'skillCost' || rule.add != null) continue;
    if (rule.ids && !rule.ids.includes(id)) continue;
    if ((rule.professionMask & PROFESSION_BITS.TRAP) === 0) continue;
    if (rule.buildableMask === 3 || (pos ? (rule.buildableMask & pos) !== 0 : rule.buildableMask === 0)) scale *= rule.scale;
  }
  return scale;
}
