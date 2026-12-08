// SPDX-License-Identifier: GPL-3.0-or-later
// 旺财 `enemy_10058_cjfrog` and 招财 `enemy_10058_cjfrog_2` ('Wealth'; PRTS 旺财). Runtime: arkpedia-enemy-wealth.js.
//
// - Two modes. `Default` (it has its coin): its attack is a shot, ATK x `Attack.attack@atk_scale`, Physical, at a unit
//   of the players' side on the ground within its range (`rangeRadius`: the record keeps it as the raw radius, 2.5; a
//   level may rewrite it). When the shot was fired (`enemy_cjfrog_hit[success]`), the attack's end switches it to
//   `Melee` (`enemy_cjfrog_hit[end]`: SwitchMode). [PRTS: it never shoots a 饮啄, and nothing in the air.]
// - `Melee` (no coin): it attacks only what blocks it, at 100% of its ATK. Its skill `Prey` (first after
//   `initCooldown`, then every `cooldown`; the clock runs from the start, PRTS) takes one 无谓 or 饮啄 (the marks
//   `enemy_cjgfod[mark]`, `enemy_cjbfod[mark]`) within `range_radius`: the target is removed (`enemy_cjfrog_prey`:
//   InstantKill), and when the cast ends it is back in `Default` with a coin.
// - A level may write `Attack.attack@max_target` (Ink-Stained Archive writes 1, the selector's own number).
import clocks from '../../data/arkpedia-wealth-animations.json' with { type: 'json' };

export const WEALTH = Object.freeze(['enemy_10058_cjfrog', 'enemy_10058_cjfrog_2']);
/** What it preys on: 无谓 and 饮啄. */
export const WEALTH_PREY = Object.freeze(['enemy_10059_cjgfod', 'enemy_10060_cjbfod']);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
export const isWealth = r => !!r?.prefabKey && r.key === r.prefabKey && WEALTH.includes(r.key);
const TEXTS = {
  enemy_10058_cjfrog: ['Spits copper coins to deal heavy damage at long range; Uses only melee attacks when out of coins', 'Can absorb nearby <Vapidity> or <Sapidity> to regain 1 copper coin'],
  enemy_10058_cjfrog_2: ['Spits gold coins to deal heavy damage at long range; Uses only melee attacks when out of coins', 'Can absorb nearby <Vapidity> or <Sapidity> to regain 1 gold coin'],
};
const ALL_TEXTS = Object.values(TEXTS).flat();
const clock = (key, c = clocks) => {
  const e = c.enemies?.[key], at = clip => { const list = (e?.events?.[clip] ?? []).filter(x => x.name === 'OnAttack'); return list.length === 1 ? list[0].time : NaN; };
  return { shot: { clip: 'Attack', duration: e?.durations?.Attack_a, at: at('Attack_a') }, prey: { clip: 'Skill', duration: e?.durations?.Skill, at: at('Skill') } };
};
export function wealthNative(r, n, c = clocks) {
  const bb = r?.talents?.bb ?? {}, T = n?.$template, end = T?.('enemy_cjfrog_hit[end]')?.eventToActions?.ON_BUFF_START, eat = T?.('enemy_cjfrog_prey')?.eventToActions?.ON_BUFF_START;
  const root = n?.[r?.prefabKey]?.find(x => '_modes' in x), prey = (n?.Prey ?? []).find(x => '_animKey' in x), k = clock(r?.prefabKey, c);
  const keys = Object.keys(bb).sort();
  return isWealth(r) && r.applyWay === 'MELEE' && r.stats.motion === 'WALK' && r.stats.rawRangeRadius > 0 && same(r.abilities.map(a => a.text), TEXTS[r.key])
    && (same(keys, ['Attack.attack@atk_scale']) || same(keys, ['Attack.attack@atk_scale', 'Attack.attack@max_target']) && bb['Attack.attack@max_target'] === 1) && bb['Attack.attack@atk_scale'] > 0
    && same(r.skills.map(x => [x.prefabKey, Object.keys(x.bb)]), [['Prey', ['range_radius']]]) && r.skills[0].cooldown > 0 && r.skills[0].initCooldown >= 0 && r.skills[0].bb.range_radius > 0
    && root?._sideTypeIndex === 1 && root._modes.length === 2
    && types(T?.('enemy_cjfrog_hit[success]')?.eventToActions?.ON_BUFF_START) === 'FinishBuffsById'
    && types(end) === 'CheckContainsBuff,FinishBuffsById,SwitchMode' && types(eat) === 'InstantKill,AlwaysNext,CreateBuff,LogExtraBattleInfo'
    && prey?._animKey === 'Skill' && prey._waitForAttackEvent === 1
    && [k.shot, k.prey].every(x => x.duration > x.at && x.at > 0);
}
export function wealthParams(r) {
  return { range: r.stats.rangeRadius > 0 ? r.stats.rangeRadius : r.stats.rawRangeRadius, scale: r.talents.bb['Attack.attack@atk_scale'],
    prey: { radius: r.skills[0].bb.range_radius, cooldown: r.skills[0].cooldown, initial: r.skills[0].initCooldown, ids: [...WEALTH_PREY] }, ...(({ shot, prey }) => ({ shot, preyClip: prey }))(clock(r.prefabKey)) };
}
const part = note => ({ matchesRecord: isWealth, covers: wealthNative, note });
export const WEALTH_FEATURES = Object.freeze({
  [`ability:${TEXTS.enemy_10058_cjfrog[0]}`]: { ...part('旺财: one coin shot, then melee (kind wealthFrog, on its skill)'), explains: text => ALL_TEXTS.includes(text) },
  [`ability:${TEXTS.enemy_10058_cjfrog_2[0]}`]: { ...part('招财: one coin shot, then melee (kind wealthFrog, on its skill)'), explains: text => ALL_TEXTS.includes(text) },
  [`ability:${TEXTS.enemy_10058_cjfrog[1]}`]: part('旺财: Prey gives the coin back'),
  [`ability:${TEXTS.enemy_10058_cjfrog_2[1]}`]: part('招财: Prey gives the coin back'),
  'skill:Prey': { ...part('旺财, 招财: the coin shot, the two modes and Prey'), nativeClaim: () => ({ wrappers: 1, active: 1 }),
    stageOverrides: { 'Attack.attack@atk_scale': v => Number.isFinite(v) && v > 0 && v <= 10 },
    stageInjectedParameters: { 'Attack.attack@max_target': { type: 'number', validate: v => v === 1 } },
    ability: r => ({ kind: 'wealthFrog', params: () => wealthParams(r) }) },
});
