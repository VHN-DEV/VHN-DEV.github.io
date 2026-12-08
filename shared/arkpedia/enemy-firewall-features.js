// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17's firewall bosses. Runtime: server/sim/content/arkpedia-enemy-firewall.js. The firewall itself belongs to
// the boss system (stage-mainline17-boss.js), whose rules come from PRTS; what is in the boss's own data is here.
//
// AMa-10 `enemy_1590_muama` (kind firewallBoss): it cannot move.
// - Attack: `projectile_enemy_muama` (Arts, speed 10).
// - SameTargetAtkUp: each attack on the same target as the last adds `atk` (100) ATK, up to `max_stack_cnt` (4); another
//   target, and it starts over at one.
// - DamageResistance `enemy_muama_t[damage_resistance]` ON_TAKE_DAMAGE: CheckFirewallDamageSource, then Physical and
//   Arts damage scaled by one minus `damage_resistance` (0.9): what comes through a standing wall is cut to 10%.
// - HorizontalLineAttack / VerticalLine (clips Skill_Begin 1 s, Skill_Loop 1.5 s, Skill_End 2 s with its event at
//   0.633 s; needs a ground unit of the players' side in its three rows / columns): one shot along each of the three
//   rows (columns) toward the target's side, `projectile_enemy_muama_line_h` / `_v`: speed 10, at most 10 s, a 0.25
//   circle, the first ground unit it passes whether or not it can be selected. That unit takes ATK as Physical damage
//   and `enemy_muama_line_buff` for `stun` s: Stun, and `value` True damage each second.
// - Blink (cannot be silenced): to its next checkpoint (BlinkNode `_toNextCheckpoint`, never to the route's end), 2 s
//   before (clip Move) and 1.5 s after (clip Start). `enemy_muama_blink` for 5 s: when its tile changes,
//   `enemy_muama_trriger_env` triggers the boss system 0.1 s later (its wall is whole again around it).
import clocks from '../../data/arkpedia-leak-animations.json' with { type: 'json' };
import { mainline17BossNativeReviewed, BOSS_ROOM_VIEW } from './stage-mainline17-boss.js';

const f32 = Math.fround;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const sorted = o => Object.keys(o ?? {}).sort();
export const AMA10 = 'enemy_1590_muama';
const AMA_TEXTS = ['无法移动，无法被传送', '攻击同一目标时攻击力逐渐提升', '【防火墙】自身周围8格的边界拥有“防火墙”，受到来自“防火墙”外的物理与法术伤害大幅降低；“防火墙”内无法直接部署我方单位',
  '【刷新】每隔一段时间将自己转移至指定地块，并重新生成“防火墙”', '【信息洪流】对一个方向内三格发射信息洪流，使首个击中的单位<$ba.stun>晕眩</>一段时间，期间持续受到真实伤害'];
export const isAma10 = r => r?.prefabKey === AMA10 && r.key === AMA10;
// The AMa-10 copies (PRTS AMa-10异构体): AMa-10's kit under their own keys, a Physical attack, and a fake death that
// each one's copy ends. Mode 1 `FakeDeath` (no attack, no skill; flags 5 invincible, 3 unblockable, 22 bound):
// - Knocked out (`Reborn`, any number of times): `Reborn.duration` s later it stands in mode 1 with `Reborn.hp_ratio`
//   of its HP, keeping its wall, its same-target ATK and its bind.
// - In mode 1 it marks the other copy (`enemy_mutin_mark_alive`): if that one is not itself being reborn the marker
//   holds `ally_alive` for as long as the mark lasts. The mark ends when the other is knocked out or leaves, and then a
//   marker still in mode 1 is killed for good.
// - Every second in mode 1 (`enemy_mutiwin_t[heal]`): holding `ally_alive` it heals `FakeDeath.hp_ratio` of its max HP
//   and at `FakeDeath.target_hp_ratio` returns to its first mode; without it, it is killed for good.
// - `enemy_mutwin_move_camera` (on its wall's ability): when it is gone for good the view moves and the level's branch
//   `boss` comes. H17-4 has neither a second arena nor that branch; a level that has is not built.
export const TWINS = Object.freeze(['enemy_1591_mutwin', 'enemy_1591_mutwin_2']);
export const isTwin = r => TWINS.includes(r?.key) && r.prefabKey === r.key;
export const otherTwin = key => TWINS[1 - TWINS.indexOf(key)];
const TWIN_TEXT = '另一个AMa-10异构体在场且未进入假死时，生命值降至0后会进入假死，期间生命持续恢复，生命值为满时复活';
const kitOf = r => isAma10(r) ? { name: 'muama', dmg: 'arts', nativeDmg: 2, modes: 1, texts: AMA_TEXTS, extra: [], bbStr: {}, wall: ['enemy_muama_t[damage_resistance]'] }
  : isTwin(r) ? { name: 'mutwin', dmg: 'phys', nativeDmg: 1, modes: 2, texts: [...AMA_TEXTS.slice(0, 2), TWIN_TEXT, ...AMA_TEXTS.slice(2)],
    extra: ['FakeDeath.hp_ratio', 'FakeDeath.target_hp_ratio', 'Reborn.duration', 'Reborn.hp_ratio'], bbStr: { 'DamageResistance.boss_room': '(0,6,0)' },
    // Only the first copy carries the camera buff.
    wall: ['enemy_mutwin_t[damage_resistance]', ...(r.key === TWINS[0] ? ['enemy_mutwin_move_camera'] : [])] } : null;
const bossClock = (key, c = clocks) => {
  const e = c.enemies?.[key], d = e?.durations ?? {}, at = name => { const ev = e?.events?.[name] ?? []; return ev.length === 1 && ev[0].name === 'OnAttack' ? ev[0].time : NaN; };
  return { line: { fire: d.Skill_Begin + d.Skill_Loop + at('Skill_End'), duration: d.Skill_Begin + d.Skill_Loop + d.Skill_End }, blink: { before: d.Move, after: d.Start } };
};
const validClock = k => [k.line.fire, k.line.duration, k.blink.before, k.blink.after].every(v => v > 0) && k.line.fire < k.line.duration;

/** One clause for each part, so a failing one names itself. */
export function ama10Checks(r, n, c = clocks) {
  const kit = kitOf(r);
  if (!kit) return { record: false };
  const skill = k => r?.skills?.find(s => s.prefabKey === k), bb = r?.talents?.bb ?? {};
  const [h, v, blink] = ['HorizontalLineAttack', 'VerticalLine', 'Blink'].map(k => r?.skills && skill(k));
  const line = s => s && same(sorted(s.bb), ['stun', 'value']) && s.bb.stun > 0 && s.bb.value > 0 && s.cooldown > 0 && s.initCooldown >= 0 && s.spCost === 0;
  const record = r.applyWay === 'RANGED' && r.stats.motion === 'WALK' && r.stats.dmgType === kit.dmg && r.stats.rangeRadius > 0
    && same(r.skills.map(s => s.prefabKey), ['HorizontalLineAttack', 'VerticalLine', 'Blink']) && line(h) && line(v)
    && !Object.keys(blink.bb).length && blink.cooldown > 0 && blink.initCooldown >= 0 && blink.spCost === 0
    && same(sorted(bb), ['DamageResistance.damage_resistance', 'SameTargetAtkUp.atk', 'SameTargetAtkUp.max_stack_cnt', ...kit.extra].sort())
    && bb['DamageResistance.damage_resistance'] > 0 && bb['DamageResistance.damage_resistance'] < 1 && bb['SameTargetAtkUp.atk'] > 0
    && Number.isSafeInteger(bb['SameTargetAtkUp.max_stack_cnt']) && bb['SameTargetAtkUp.max_stack_cnt'] >= 1
    && same(r.talents.bbStr ?? {}, kit.bbStr) && same(r.abilities.map(a => a.text), kit.texts);
  if (!record) return { record };
  const T = k => n?.$template?.(k)?.eventToActions, ref = x => n?.$ref?.(x), root = n?.[r.prefabKey]?.find(x => '_modes' in x), attack = ref(ref(root?._modes?.[0])?._combat);
  const rows = name => n?.[name] ?? [], wrap = name => rows(name).find(x => '_maxTriggerTime' in x), cast = name => rows(name).find(x => x._projectileKey);
  const shot = key => { const p = n?.$projectile?.(key) ?? [], pick = p.find(x => '_ignoreTargetFree' in x);
    return p.some(x => x.m_Radius === .25) && p.some(x => x._speed === 10 && x._moveType === 4) && p.some(x => x._hitPasserby === 1) && p.some(x => x._lifeTime === 10 && x._maxHitNum === 1 && x._stopAfterMaxHit === 1)
      && pick?._targetSide === 2 && pick._targetMotion === 1 && pick._ignoreTargetFree === 1 && pick._maxNum === 1; };
  const lineCast = (name, key) => { const x = cast(name), clip = rows(name).find(y => '_beginAnim' in y);
    return wrap(name)?._maxTriggerTime === -1 && wrap(name)._ignoreSilence === 0 && x?._projectileKey === key && x._duoProjectileKey === key && x._multiProjectilePerTarget === 1 && x._damageType === 1
      && same((x._activeBuffs ?? []).map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.durationKey, b.triggerInterval]), [[`enemy_${kit.name}_line_buff`, 'enemy_muama_line_buff', 1, 'stun', 1]])
      && same([clip?._beginAnim, clip?._oneshotAnim, clip?._endAnim], ['Skill_Begin', 'Skill_Loop', 'Skill_End']) && shot(key); };
  const buff = T('enemy_muama_line_buff'), blinkBuffs = rows('Blink').find(x => x._buffs?.length)?._buffs ?? [];
  const cut = T('enemy_muama_t[damage_resistance]')?.ON_TAKE_DAMAGE, wall = rows('DamageResistance').find(x => x._buffs?.length)?._buffs ?? [];
  const stack = rows('SameTargetAtkUp').find(x => x._stackBuff)?._stackBuff, clock = bossClock(r.prefabKey, c);
  return { record,
    body: root?._modes?.length === kit.modes && root._sideTypeIndex === 1 && attack?._projectileKey === `projectile_enemy_${kit.name}` && attack._damageType === kit.nativeDmg
      && (n.$projectile?.(`projectile_enemy_${kit.name}`) ?? []).some(x => x._speed === 10),
    sameTarget: stack?.buffKey === 'enemy_muama_t' && stack.lifeTimeType === 2 && same(stack.attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [[1, 0, 1]]),
    wall: mainline17BossNativeReviewed() && same(wall.filter(b => !/^immune_/.test(b.buffKey)).map(b => b.buffKey), kit.wall) && wall[0].templateKey === 'enemy_muama_t[damage_resistance]' && wall[0].lifeTimeType === 2
      && types(cut) === 'CheckFirewallDamageSource,DamageScale' && cut[1]._filterDamageType === true && cut[1]._damageMask === 'PHYSICAL_AND_MAGICAL' && cut[1]._isOneMinus === true,
    lines: lineCast('HorizontalLineAttack', `projectile_enemy_${kit.name}_line_h`) && lineCast('VerticalLine', `projectile_enemy_${kit.name}_line_v`)
      && types(buff?.ON_BUFF_START) === 'CreateBuff' && buff.ON_BUFF_START[0]._buff.buffKey === 'stun' && buff.ON_BUFF_START[0]._isDerivedBuff === true
      && types(buff.ON_BUFF_TRIGGER) === 'FixedValueDamage' && buff.ON_BUFF_TRIGGER[0]._damageType === 'PURE' && buff.ON_BUFF_TRIGGER[0]._damageKey === 'value',
    blink: wrap('Blink')?._maxTriggerTime === -1 && wrap('Blink')._ignoreSilence === 1
      && same(blinkBuffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.lifeTime]), [[`enemy_${kit.name}_blink`, 'enemy_muama_blink_buff', 1, 5]])
      // (The component holding the BlinkNode itself, to the next checkpoint and never to the route's end, is not kept by
      // the native view; it is in the prefab dump.)
      && types(T('enemy_muama_blink_buff')?.ON_OWNER_ROOT_TILE_CHANGED) === 'CreateBuff,PlayAudio'
      && T('enemy_muama_blink_buff').ON_OWNER_ROOT_TILE_CHANGED[0]._buff.templateKey === 'enemy_muama_trriger_env' && T('enemy_muama_blink_buff').ON_OWNER_ROOT_TILE_CHANGED[0]._buff.triggerInterval === f32(.1)
      && type(T('enemy_muama_trriger_env')?.ON_BUFF_TRIGGER?.[0]) === 'TriggerEnvSystem' && T('enemy_muama_trriger_env').ON_BUFF_TRIGGER[0]._envKey === 'env_v073_mainline17_boss_ctrl',
    clocks: validClock(clock),
    ...(isTwin(r) ? { twin: twinLink(r, n, bb, T, ref, rows, root) } : {}) };
}
function twinLink(r, n, bb, T, ref, rows, root) {
  const fake = rows('FakeDeath').find(x => x._passiveBuffs), heal = T('enemy_mutiwin_t[heal]')?.ON_BUFF_TRIGGER, mark = T('enemy_mutin_mark_alive'), camera = T('enemy_mutwin_move_camera');
  const [h] = heal ?? [], [ended] = mark?.ON_BUFF_FINISH ?? [], [begun] = mark?.ON_BUFF_START ?? [], given = begun?._failNodes?.[0];
  return ref(root._modes[1])?._combat?.m_PathID === '0' && ref(root._modes[1])._attack.m_PathID === '0'
    && ref(fake?._targetValidator)?._targetId === otherTwin(r.key) && fake._removeBuffWhenAbilityDetached === 1 && fake._listenUnitRebornEvent === 1
    && same(fake._buffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_mutin_mark_alive', 'enemy_mutin_mark_alive', 2]])
    && same(fake._passiveBuffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.triggerInterval, b.attributes.abnormalFlags]), [['enemy_mutiwin_t[heal]', 'enemy_mutiwin_t[heal]', 2, 1, [5, 3, 22]]])
    && heal?.length === 1 && type(h) === 'IfElse' && type(h._conditionNode) === 'CheckContainsBuff' && same(h._conditionNode._buffKeys, ['ally_alive']) && h._conditionNode._targetType === 'BUFF_OWNER'
    && types(h._succeedNodes) === 'HealViaMaxHpRatio,IfElse' && h._succeedNodes[0]._healTarget === 'BUFF_OWNER'
    && type(h._succeedNodes[1]._conditionNode) === 'FilterByTargetHpRatio' && h._succeedNodes[1]._conditionNode._condType === 'GE' && h._succeedNodes[1]._conditionNode._blackboardPrefix === 'target_'
    && types(h._succeedNodes[1]._succeedNodes) === 'SwitchMode' && h._succeedNodes[1]._succeedNodes[0]._restoreDefault === true
    && types(h._failNodes) === 'InstantKill' && h._failNodes[0]._skipReborn === true
    && mark.ON_BUFF_FINISH.length === 1 && type(ended._conditionNode) === 'CheckUnitCurrentMode' && ended._conditionNode._targetType === 'SOURCE' && ended._conditionNode._checkCurModeIndex === 1
    && types(ended._succeedNodes) === 'InstantKill' && ended._succeedNodes[0]._killSource === true && ended._succeedNodes[0]._skipReborn === true
    && mark.ON_BUFF_START.length === 1 && type(begun._conditionNode) === 'CheckUnitInRebornState' && begun._conditionNode._ownerType === 'BUFF_OWNER' && !(begun._succeedNodes ?? []).length
    && types(begun._failNodes) === 'CreateBuff' && given._buff.buffKey === 'ally_alive' && given._buffOwner === 'SOURCE' && given._isDerivedBuff === true && given._finishDerivedBuffIfParentFinish === true
    && (r.key !== TWINS[0] || types(camera?.ON_BUFF_FINISH) === 'Mainline17MoveCameraWithWithdraw,MoveNextLevelBranch' && camera.ON_BUFF_FINISH[1]._branchId === 'boss')
    // Its one common ability: the bind (flag 22) and two blink immunities.
    && same(rows('PassiveBuff').flatMap(x => x._buffs ?? []).map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.attributes.abnormalFlags]),
      [['enemy_mutwin_passiveBuff', 'empty', 2, [22]], ['immune_shu_blink', 'empty', 2, []], ['immune_yu_blink', 'empty', 2, []]])
    && bb['Reborn.duration'] > 0 && bb['Reborn.hp_ratio'] > 0 && bb['Reborn.hp_ratio'] < 1 && bb['FakeDeath.hp_ratio'] > 0 && bb['FakeDeath.hp_ratio'] < 1 && bb['FakeDeath.target_hp_ratio'] === 1;
}
export const ama10Native = (r, n, c = clocks) => Object.values(ama10Checks(r, n, c)).every(v => v === true);
export function firewallBossParams(r) {
  const skill = k => r.skills.find(s => s.prefabKey === k), bb = r.talents.bb, clock = bossClock(r.prefabKey);
  const line = k => ({ cooldown: skill(k).cooldown, init: skill(k).initCooldown, stun: skill(k).bb.stun, value: skill(k).bb.value });
  return { sameTarget: { atk: bb['SameTargetAtkUp.atk'], max: bb['SameTargetAtkUp.max_stack_cnt'] }, cut: Math.round((1 - bb['DamageResistance.damage_resistance']) * 1e6) / 1e6,
    shot: { speed: 10, radius: .25, life: 10, every: 1, ...clock.line }, rows: line('HorizontalLineAttack'), columns: line('VerticalLine'),
    blink: { cooldown: skill('Blink').cooldown, init: skill('Blink').initCooldown, ...clock.blink, reset: .1 },
    ...(isTwin(r) ? { twin: { other: otherTwin(r.key), delay: bb['Reborn.duration'], hp: bb['Reborn.hp_ratio'], heal: bb['FakeDeath.hp_ratio'], full: bb['FakeDeath.target_hp_ratio'], every: 1 } } : {}) };
}

const isFirewallBoss = r => isAma10(r) || isTwin(r);
const part = note => ({ matchesRecord: isFirewallBoss, covers: ama10Native, note });
const timing = { cooldown: v => Number.isFinite(v) && v > 0, initCooldown: v => Number.isFinite(v) && v >= 0 };
export const FIREWALL_FEATURES = Object.freeze({
  'talent:DamageResistance': { ...part('AMa-10: its firewall, its same-target ATK, its two line attacks and its blink (kind firewallBoss)'),
    nativeClaim: (p, nat) => ({ wrappers: 3, ...(nat?.FakeDeath ? { active: 1 } : {}) }), explains: text => AMA_TEXTS.includes(text) || text === TWIN_TEXT,
    // H17-4 sets when each skill comes.
    stageSkillTimingOverrides: { HorizontalLineAttack: timing, VerticalLine: timing, Blink: timing },
    // 17-18 gives the Isomers the place the view moves to; only the game's camera reads it.
    stageInjectedParameters: { 'DamageResistance.boss_room': { type: 'string', validate: v => v === BOSS_ROOM_VIEW } },
    ability: r => ({ kind: 'firewallBoss', params: () => firewallBossParams(r) }) },
  'talent:SameTargetAtkUp': part('AMa-10: ATK on the same target'),
  'skill:HorizontalLineAttack': part('AMa-10: the shots along its rows'),
  'skill:VerticalLine': part('AMa-10: the shots along its columns'),
  'talent:FakeDeath': part('The AMa-10 copies: the fake death each one\'s copy ends'),
});
/** `skill:Blink` is also 'Awaken''s key: enemy-features.js sends each record to its own review. */
export const FIREWALL_BLINK = Object.freeze(part('AMa-10: its blink'));
