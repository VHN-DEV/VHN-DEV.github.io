import {plainHuiMingNative,HUI_MING_ABILITY,isHuiMingFury,HUI_MING_FURY_DESCRIPTION,isHuiMingRecord,huiMingNative,isHuiMingArcher,isHuiMingBlockee,HUI_MING_ARCHER_DESCRIPTION,HUI_MING_BLOCK_DESCRIPTION,HUI_MING_BLOCK_ABILITY,isHuiMingBlaster,HUI_MING_BLAST_DESCRIPTION,HUI_MING_BLAST_ABILITY,isHuiMingCharger,HUI_MING_CHARGE_DESCRIPTION,HUI_MING_CHARGE_ABILITY} from './enemy-hui-ming-features.js';
import {FATHER_AGENIR_FEATURES,isFatherAgenir,fatherAgenirNative} from './enemy-father-agenir-features.js';
import {FAMIGLIA_LIMO_FEATURES,FAMIGLIA_LIMO_DEATH,isFamigliaLimo,famigliaLimoNative,famigliaLimoChild,famigliaLimoExplains} from './enemy-famiglia-limo-features.js';
import {FAMIGLIA_CASTER_FEATURES} from './enemy-famiglia-caster-features.js';
import {STRAIGHT_SHOT_FEATURES,AMBUSHER_STEALTH_ABILITY,isCrossbowmanAmbusher,crossbowmanAmbusherNative} from './enemy-straight-shot-features.js';
import {MATEO_GUARD_FEATURES} from './enemy-mateo-guard-features.js';
import {SHANHAIZHONG_ASSASSIN_FEATURES} from './enemy-shanhaizhong-assassin-features.js';
import {NOVA_KNIGHT_FEATURES,isNovaKnight,novaKnightNative} from './enemy-nova-knight-features.js';
import {DYLNPP_FEATURES} from './enemy-dylnpp-features.js';
import {DIRESWINE_FEATURES,DIRESWINE_DESCRIPTION,direswineParams,isDireswine,direswineNative} from './enemy-direswine-features.js';
import {SKZ_RO4_FEATURES,SKZIRN_DESCRIPTION,SKZIRN_ABILITY,isSkzirn,skzirnNative} from './enemy-skz-ro4-features.js';
import {EMPERORS_BLADE_FEATURES,isEmperorsBlade,emperorsBladeNative} from './enemy-emperors-blade-features.js';
import {ANDOAIN_FEATURES,isAndoain,andoainNative} from './enemy-andoain-features.js';
import {THE_LEADER_FEATURES,isTheLeader,theLeaderNative} from './enemy-the-leader-features.js';
import {MANDRAGORA_FEATURES,isMandragora,mandragoraNative} from './enemy-mandragora-features.js';
import {AWAKEN_BOSS_FEATURES,isAwaken,awakenBossNative} from './enemy-awaken-boss-features.js';
import {MEPHISTO_FEATURES,isMephisto,mephistoNative} from './enemy-mephisto-features.js';
import {BIG_UGLY_THING_FEATURES,isBigUglyThing,bigUglyThingNative} from './enemy-big-ugly-thing-features.js';
import {MANFRED_FEATURES,isManfred,manfredNative} from './enemy-manfred-features.js';
import {COCOON_CAGE_FEATURES} from './enemy-cocoon-cage-features.js';
import {THERESA_FEATURES,isTheresa,theresaNative} from './enemy-theresa-features.js';
import {PATRIOT_FEATURES,isPatriot,patriotNative} from './enemy-patriot-features.js';
import {TALULAH_FEATURES} from './enemy-talulah-features.js';
import { TALULAH_FIGHTER_FEATURES, isTalulahFighter, talulahFighterNative, isTalulahFighterStory, talulahFighterStoryNative, talulahFighterStoryParams } from './enemy-talulah-fighter-features.js';
import { EMBALD_FEATURES } from './enemy-embald-features.js';
import { BOMB_FEATURES, isBombCart, bombCartNative } from './enemy-bomb-features.js';
import { BLOOD_COLLECTOR_FEATURES } from './enemy-blood-collector-features.js';
import { BONEGUARD_FEATURES, isBoneguard, boneguardNative, boneguardParams } from './enemy-boneguard-features.js';
import { PILOT_CHARGE, PILOT_REBORN, isPilot } from './enemy-pilot-features.js';
import { BLOOD_LORD_FEATURES, isBloodLord, bloodLordNative, isBloodLordTwo, bloodLordTwoNative } from './enemy-blood-lord-features.js';
import { REVENANT_FEATURES, REVENANT_SHARED_FEATURES, isRevenant, isRevenantSecond, revenantSecondNative } from './enemy-kindling-revenant-features.js';
import { REVENANT_FIRST, REVENANT_SECOND } from './stage-kindling-revenant-beams.js';
import { MINER_GUERRILLA_FEATURES } from './enemy-miner-guerrilla-features.js';
import { ARMY_FEATURES, engageNative } from './enemy-army-features.js';
import { isAbnormalSlug, abnormalBarrierFeature } from './enemy-abnormal-features.js';
import { RAMPAGING_BEAST_FEATURES } from './enemy-mirbst-features.js';
import { STUPOR_FEATURES } from './enemy-stupor-features.js';
import { YURODSTVO_FEATURES } from './enemy-folchr-features.js';
import { LEAK_FEATURES, SEEKER_CHARGE, isSeeker } from './enemy-leak-features.js';
import { FIREWALL_FEATURES, FIREWALL_BLINK, isAma10, isTwin, ama10Native } from './enemy-firewall-features.js';
import { LAST_BOSS_FEATURES, LAST_BOSS_WALL, isLastBoss } from './enemy-last-boss-features.js';
import { INK_FEATURES, isInkEnemy, inkEnemyNative, inkTalentAbility } from './enemy-ink-features.js';
import { WEALTH_FEATURES, isWealth, wealthNative } from './enemy-wealth-features.js';
const SLUG_BARRIER = abnormalBarrierFeature(engageNative);
import { PRTS_SOURCE_FEATURES, PRTS_SOURCE_SHARED_FEATURES, isPrtsBoss, PRTS_SOURCE, MIMIC_MACHINE } from './enemy-prts-source-features.js';
import { INTRUSIVE_CALL_FEATURE } from './enemy-intrusive-call-features.js';
import {FROSTNOVA_FEATURES,isFrostNova,frostNovaNative} from './enemy-frostnova-features.js';
import {PHANTOM_MIDBOSS_FEATURES,isLostColossus,lostColossusNative,LOST_COLOSSUS_STUN_ATTACK,LOST_COLOSSUS_EXPLAINS} from './enemy-phantom-midboss-features.js';
/** Bosses whose own contract implements their forms and revive: the shared form/reborn keys defer to it. */
const FORM_BOSSES=[[isRevenantSecond,revenantSecondNative],[isDamaztiCluster,damaztiNative],[isEmperorsBlade,emperorsBladeNative],[isAndoain,andoainNative],[isTheLeader,theLeaderNative],[isMandragora,mandragoraNative],[isAwaken,awakenBossNative],[isMephisto,mephistoNative],[isBigUglyThing,bigUglyThingNative],[isManfred,manfredNative],[isTheresa,theresaNative],[isPatriot,patriotNative],[isFrostNova,frostNovaNative],[isWintersScar,wintersScarNative],[isBlackSnake,blackSnakeNative],[isSteamKnight,steamKnightNative],[isSteamKnightS,steamKnightSNative],[isBloodLord,bloodLordNative]];
const formBoss=r=>FORM_BOSSES.find(([is])=>is(r))?.[1]??null;
const FORM_BOSS_ROOTS=[REVENANT_SECOND,'enemy_1542_wdslm','enemy_1542_wdslm_2','enemy_1520_empgrd','enemy_1527_martyr','enemy_1536_ncrmcr','enemy_1523_mandra','enemy_1531_bbrain','enemy_1514_smephi','enemy_1512_mcmstr','enemy_1528_manfri','enemy_1554_lrtsia','enemy_1506_patrt','enemy_1505_frstar','enemy_1533_stmkgt','enemy_1547_blord'];
import {isIcefieldArts,icefieldArtsNative,icefieldBlastParams,ICEFIELD_BLAST_DESCRIPTION} from './enemy-icefield-arts-features.js';
import {FAMIGLIA_CAPO_FEATURES} from './enemy-famiglia-capo-features.js';
import {FAMIGLIA_SILENCER_FEATURES,isFamigliaSilencer,famigliaSilencerNative,FAMIGLIA_SILENCER_STEALTH} from './enemy-famiglia-silencer-features.js';
import {FAMIGLIA_CROSSBOW_FEATURES} from './enemy-famiglia-crossbow-features.js';
import {FAMIGLIA_BASIC_FEATURES,isFamigliaBasic,famigliaBasicNative} from './enemy-famiglia-basic-features.js';
import {RADIOACTIVE_FEATURES,isRadioactiveSlug,radioactiveNative} from './enemy-radioactive-features.js';
import {BLOCKER_FEATURES,isBlocker,blockerNative} from './enemy-blocker-features.js';
// SPDX-License-Identifier: GPL-3.0-or-later
import {ENERGY_FEATURES} from './enemy-energy-features.js';
import {FUNLIVE_CASTER_FEATURES} from './enemy-funlive-caster-features.js';
import {BLIGHT_ARCHER_FEATURES} from './enemy-blight-archer-features.js';
import {NIGHT_ARCHER_FEATURES} from './enemy-night-archer-features.js';
import {SILVERNWHITE_FEATURES} from './enemy-silvernwhite-features.js';
import {REDMARK_FEATURE,REDMARK_DESCRIPTION} from './enemy-redmark-features.js';
import {EXPLETIVE_FEATURE,EXPLETIVE_DESCRIPTION} from './enemy-expletive-features.js';
import {NIGHT_CRAWLER_FEATURES} from './enemy-night-crawler-features.js';
import {WEAKSAUCE_FEATURE} from './enemy-weaksauce-features.js';
import {TREE_SHIELD_FEATURES} from './enemy-tree-shield-features.js';
import {SIEGEBREAKER_FEATURES} from './enemy-siegebreaker-features.js';
import {isNativeInspiration,inspirationNative,nativeInspirationAbility} from './enemy-inspiration-features.js';
import {ZEALOUS_EXTRA_FEATURES} from './enemy-zealous-extra-features.js';
import {GNAWBEAST_FEATURES} from './enemy-gnawbeast-features.js';
import {SAINT_STATUE_FEATURES} from './enemy-saint-statue-features.js';
import {corruptionDamageValue} from './enemy-corruption-contracts.js';
import {isFlayer,flayerNative,FLAYER_DEPARTURE_ABILITY,FLAYER_FEATURES} from './enemy-flayer-features.js';
import {SURFING_INSTRUCTOR_FEATURES} from './enemy-surfing-instructor-features.js';
import {LOGGED_CHEST_FEATURE} from './enemy-logged-chest-features.js';
import {isDerisiveAudience,derisiveAudienceNative} from './enemy-ordinary-element-features.js';
import { BEJEWELED_FEATURES } from './enemy-bejeweled-features.js';
import { isBeachBus, BEACH_BUS_FEATURE } from './enemy-beach-bus-features.js';
import { FLYING_BOOTS_FEATURE } from './enemy-flying-boots-features.js';
import { isJesselton, jesseltonNative, jesseltonExplains, JESSELTON_ABILITY } from './enemy-jesselton-features.js';
import { isPrisonerLeader, prisonerLeaderNative, PRISONER_LEADER_ABILITY, PRISONER_SPEED_AURA } from './enemy-prisoner-leaders-features.js';
import { isSelfFearEnemy, selfFearNative } from './enemy-self-fear.js';
import { isSniperPrisoner, SNIPER_PRISONER_ABILITY, SNIPER_PRISONER_PRIORITY } from './enemy-prisoner-features.js';
import { DEPOSITOR_FEATURE } from './enemy-depositor-features.js';
import { DEVOUR_FEATURES } from './enemy-devour-features.js';
import { EPOCH_GUARD_FEATURE } from './enemy-epoch-guard-features.js';
import { THERESIS_FEATURE } from './enemy-theresis-features.js';
import { STEAM_TANK_FEATURE } from './enemy-steam-tank-features.js';
import { WITHER_TANK_FEATURES } from './enemy-wither-tank-features.js';
import { rotEaterNative } from './enemy-rot-eater-features.js';
import { WITHER_CASTER_FEATURE } from './enemy-wither-caster-features.js';
import { PRAYER_FEATURE } from './enemy-prayer-features.js';
import { AMMO_THEFT_FEATURE } from './enemy-ammo-theft-features.js';
import { HEAVY_POWER_ARMOR_FEATURES } from './enemy-heavy-power-armor.js';
import { DOROTHY_ENEMY_FEATURES } from './enemy-dorothy-features.js';
import { AWAKEN_DAMAGE_SHARE_FEATURE } from './enemy-awaken-features.js';
import { POWER_ARMOR_ENGINEER_FEATURES } from './enemy-power-armor-engineers.js';
import { POWER_ARMOR_DRIVER_FEATURES } from './enemy-power-armor-drivers.js';
import { isAssaultPowerArmor, assaultPowerArmorNative, ASSAULT_POWER_ARMOR_ABILITY } from './enemy-power-armor-features.js';
import { EBLANA_AURA_FEATURE } from './enemy-eblana-features.js';
import { isExhaustedFlame, exhaustedFlameNative, EXHAUSTED_FLAME_ABILITY } from './enemy-exhausted-flame-features.js';
import { FIRELIGHT_SPECOPS_FEATURES } from './enemy-firelight-specops-features.js';
import { isFlamecaller, flamecallerNative, FLAMECALLER_ABILITY, FLAMECALLER_TEXT } from './enemy-firelight-ranged-features.js';
import { FLAMECHASER_FEATURES, FLAMECHASER_AURA, FLAMECHASER_BURN, FLAMECHASER_GUARD_BURN, isFlamechaser, flamechaserNative } from './enemy-flamechaser-features.js';
import { FLUX_FIELD_FEATURES, crimsonFormationNative } from './enemy-flux-field-features.js';
import { FLUX_CASTER_FEATURES } from './enemy-flux-caster-features.js';
import { FLUX_SAXOPHONE_FEATURES } from './enemy-flux-saxophone-features.js';
import { GERTRUDE_FEATURES } from './enemy-gertrude-features.js';
import { ICEFIELD_FEATURES, icefieldCasterNative, icefieldBerserkerNative, isIcefieldBerserker } from './enemy-icefield-features.js';
import { MAGIC_CIRCUIT_ENEMY_FEATURES } from './enemy-magic-circuit-features.js';
import { BEACON_FEATURE } from './enemy-beacon-features.js';
import { EPOCH_MARK_FEATURE, isDreadkaz, dreadkazNative, DREADKAZ_ABILITY, DREADKAZ_TEXT, EPOCH_MARK } from './enemy-epoch-features.js';
import { SPIDER_FEATURE, mutantSpider, mutantSpiderNative } from './enemy-spider-features.js';
import { INFANTRY_FEATURES } from './enemy-infantry-features.js';
import { DIRECTIONAL_FEATURES } from './enemy-directional-features.js';
import { BASOROBEAST_FEATURES } from './enemy-basorobeast-features.js';
import { FIELDMUS_FEATURES } from './enemy-fieldmus-features.js';
import { DRIFTER_FEATURES } from './enemy-drifter-features.js';
import { CROSSROADS_FEATURES } from './enemy-crossroads-features.js';
import { HOARDER_FEATURES } from './enemy-hoarder-features.js';
import { isBurnSlug, burnSlugNative, BURN_SLUG_ABILITY, BURN_SLUG_EXPLAINS } from './enemy-burn-slug-features.js';
import { isNethersea, isSpewer, isPredator, netherseaNative, NETHERSEA_ABILITY, NETHERSEA_EXPLAINS } from './enemy-nethersea-features.js';
import { YUMEN_FEATURES, isSandwalker, SANDWALKER_BUS } from './enemy-yumen-features.js';
import { HOLY_ESCORT_FEATURES } from './enemy-holy-escort-features.js';
import { ABANDONED_FEATURES } from './enemy-abandoned-features.js';
import { VCBLVA_FEATURES } from './enemy-vcblva-features.js';
import { LEAFCARPET_FEATURES } from './enemy-leafcarpet-features.js';
import { UPROAR_FEATURES, isUproar, uproarNative } from './enemy-uproar-features.js';
import { RUSTHAMMER_FEATURES } from './enemy-rusthammer-features.js';
import { GRAVESTONE_FEATURES } from './enemy-gravestone-features.js';
import { FAUST_FEATURES } from './enemy-faust-features.js';
import { REUNION_MEPHISTO_FEATURES } from './enemy-reunion-mephisto-features.js';
import { WINTERS_SCAR_FEATURES, isWintersScar, wintersScarNative } from './enemy-wintersscar-features.js';
import { BLACK_SNAKE_FEATURES, isBlackSnake, blackSnakeNative } from './enemy-black-snake-features.js';
import { isReviewedIdentity, isUnreviewedIdentity, norportIdentityNative, norportIdentityParams, isEblana, eblanaNative, eblanaParams } from './enemy-norport-identity-features.js';
import { STEAM_KNIGHT_FEATURES, isSteamKnight, steamKnightNative, isSteamKnightS, steamKnightSNative } from './enemy-steam-knight-features.js';
import { DAMAZTI_FEATURES, isDamaztiCluster, damaztiNative } from './enemy-damazti-features.js';
import { isChargeDrone, isArtificer, artilleryChargerNative, droneChargeParams, artificerChargeParams } from './enemy-artillery-charge-features.js';
import { HERALD_FEATURES } from './enemy-herald-features.js';
import { BLADE_FEATURES, bladeNative, isBladeKnight } from './enemy-blade-features.js';
import { KNIGHT_FEATURES } from './enemy-knight-features.js';
import { SUPPLY_ENEMY_FEATURES } from './enemy-supply-features.js';
import { isSwampRover, swampRoverNative, SWAMP_ROVER_AURA, ROVER_REVEAL, MIRE_IMMUNITY } from './enemy-reveal-features.js';
import { reedsSoldierNative, REEDS_SOLDIER_TEXT } from './enemy-reeds-features.js';
import { gloompincerNative, GLOOMPINCER_TEXT } from './enemy-mire-features.js';
// Enemy feature registry: behaviour attaches by feature, not by enemy id. A
// feature is a handbook ability line (`ability:<text>`), a talent group
// (`talent:<group>`) or a skill prefab key (`skill:<prefabKey>`). Each entry is
// reviewed against the data it covers:
//   covers(record, native)
//                  — true when the compiled record already models the feature
//                    (checked for every database level of every enemy using it);
//                    `native` holds the record prefab's retained original
//                    components by object name (enemy-support.js nativeComponents);
//   matchesRecord(record) — optional cheap family match, shared by runtime
//     dispatch and dependency collection. A reused skill name alone is not a
//     family identity. This match never replaces native admission checks.
//   trait          — a spawn-time behaviour the battle applies (applyEnemyFeatures).
// An enemy is supported only when every feature it uses is registered and
// covered (shared/arkpedia/enemy-support.js).
import { cheeringDrone, cheeringAbility, CHEERING_DESCRIPTION } from './enemy-drone-features.js';
import { axeDamageRamp, axeRampAbility, AXE_DESCRIPTION } from './enemy-ramp-features.js';
import { AREA_ENEMY_FEATURES } from './enemy-area-features.js';
import { DUEL_ENEMY_FEATURES } from './enemy-duel-features.js';
import { DEATH_ENEMY_FEATURES } from './enemy-death-features.js';
import { REACTIVE_ENEMY_FEATURES } from './enemy-reactive-features.js';
import { SCREEN_ENEMY_FEATURES } from './enemy-screen-features.js';
import { SHIFT_ENEMY_FEATURES } from './enemy-shift-features.js';
import { wakerRageNative } from './enemy-hp-buff-features.js';
import { SHREDDER_FEATURES } from './enemy-shredder-features.js';
import { OUTCOME_ENEMY_FEATURES, windowNative } from './enemy-outcome-features.js';
import { PORTAL_FEATURES, portalNative } from './enemy-portal-features.js';
import { dublinnHoverNative, lostHovercraftNative, hoverGroundVisual } from './enemy-hover-features.js';
import { PROJECTILE_ENEMY_FEATURES } from './enemy-projectile-features.js';
import { sarkazStandbyNative, SARKAZ_ALARM_FEATURES } from './enemy-sarkaz-alarm-features.js';
import { stormNative } from './originium-pollution-features.js';
import { CHIMERA_ENEMY_FEATURES } from './enemy-chimera-features.js';
import { POMPEII_ENEMY_FEATURES } from './enemy-pompeii-features.js';
import { PULSE_ENEMY_FEATURES } from './enemy-pulse-features.js';
import { CHARGE_ENEMY_FEATURES } from './enemy-charge-features.js';
import { withererNative } from './enemy-witherer-features.js';
import { MARKSMAN_ENEMY_FEATURES, fanaticNative } from './enemy-marksman-features.js';
import { BARRIER_ENEMY_FEATURES } from './enemy-barrier-features.js';
import { GRAMOPHONE_ENEMY_FEATURES } from './enemy-gramophone-features.js';
import { RAT_KING_FEATURES, ratKingNative } from './enemy-ratking-features.js';
import { MUDROCK_FEATURES, mudrockNative } from './enemy-mudrock-features.js';
import { brokenBlades, brokenBladesNative, BROKEN_BLADE_ABILITY, BROKEN_BLADE_TEXT, lampBearer, lampBearerNative, LAMP_FEATURES, porcelainCaster, porcelainCasterNative, PORCELAIN_FEATURES } from './enemy-wine-features.js';
import { SNACK_ENEMY_FEATURES, cart, cartNative, cartAbility } from './enemy-snack-features.js';
import { AMMO_ENEMY_FEATURES } from './enemy-ammo-features.js';
import { TAGGED_PROJECTILE_ENEMY_FEATURES } from './enemy-tagged-projectile-features.js';

/** The group's parameter keys are exactly `params`. */
const sig = (r, g, params) => JSON.stringify(r.talents.groups[g] ?? null) === JSON.stringify([...params].sort());
const dormantCompanionFlame = r => /^enemy_1174_duholy(?:_2)?$/.test(r.prefabKey) && r.level === 0
  && r.skills.length === 1 && r.skills[0].prefabKey === 'Flame'
  && ['priority','cooldown','initCooldown','spCost'].every(k => r.skills[0][k] === 0)
  && Object.keys(r.skills[0].bb).length === 5 && Object.entries({ 'duspfr_flame[cd].duration': 7, 'duspfr_flame[cd].cooldown': 10,
    atk_scale: .2, ep_damage_ratio: 1, hit_interval: .5 }).every(([k,v]) => r.skills[0].bb[k] === v)
  && Object.keys(r.skills[0].bbStr).length === 0;
const flameRecord = r => r.skills.some(s => s.prefabKey === 'Flame')
  && (/^enemy_1173_duspfr(?:_2)?$/.test(r.prefabKey) || dormantCompanionFlame(r));
const ELEMENT_TERMS = Object.freeze({ 'ba.dt.neural': 'neural', 'ba.dt.burning': 'burn', 'ba.dt.apoptosis': 'apoptosis', 'ba.dt.erosion': 'erosion' });
/** The one element an enemy's handbook lines name (null when none or several). */
export function elementOf(r) {
  const found = new Set(r.abilities.flatMap(a => [...a.text.matchAll(/<\$(ba\.dt\.[a-z]+)>/g)].map(m => ELEMENT_TERMS[m[1]]).filter(Boolean)));
  return found.size === 1 ? [...found][0] : null;
}
/** One feature per spelling of a talent group with an exact parameter signature. */
function family(groups, params, ability, extra, note, dependsOn = null, explains = null, stageMultipliers = null) {
  return Object.fromEntries(groups.map(g => [`talent:${g}`, { covers: r => sig(r, g, params) && extra(r), ability: ability(g), note,
    ...(dependsOn ? { dependsOn } : {}), ...(explains ? { explains } : {}), ...(stageMultipliers ? { stageMultipliers } : {}) }]));
}
/** One feature per group, accepting any of several exact parameter signatures. */
function familyAny(groups, signatures, ability, extra, note, dependsOn = null, explains = null, stageMultipliers = null) {
  return Object.fromEntries(groups.map(g => [`talent:${g}`, { covers: r => signatures.some(signature => sig(r, g, signature)) && extra(r), ability: ability(g), note,
    ...(dependsOn ? { dependsOn } : {}), ...(explains ? { explains } : {}), ...(stageMultipliers ? { stageMultipliers } : {}) }]));
}
const CONFINEMENT_SIGS = [['attack_speed', 'max_stack_cnt', 'max_valid_stack_cnt', 'times']], LIBERTY_SIGS = [['atk'], ['atk', 'def_penetrate'], ['atk', 'hp_recovery_per_sec', 'magic_resistance']];
const REBORN_PARAMS = new Set(['duration', 'hp_ratio', 'invincible']);

const crusherPrefab = r => ['enemy_1045_hammer', 'enemy_1045_hammer_2'].includes(r.prefabKey);
function isDefenseCrusher(r, nat) {
  if (!crusherPrefab(r) || r.skills.length !== 1 || r.applyWay !== 'MELEE') return false;
  const s = r.skills[0], rows = nat.StunCombat ?? [];
  const wrapper = rows.find(c => '_familyMask' in c), cast = rows.find(c => '_activeBuffs' in c);
  const buff = cast?._activeBuffs?.[0];
  return s.prefabKey === 'stuncombat' && s.spCost === 2 && s.cooldown === 1 && s.initCooldown === 1
    && Object.keys(s.bb).join() === 'stun' && s.bb.stun === 7
    && r.sp?.type === 'INCREASE_WHEN_ATTACK' && r.sp.maxSp === 2 && r.sp.initSp === 0 && r.sp.increment === 1
    && wrapper?._ignoreSilence === 0 && wrapper._maxTriggerTime === -1 && wrapper._familyMask === 3
    && wrapper._immuneStunWhenAffecting === 0 && wrapper._resetMainAbilityCdWhenCastEnd === 0
    && wrapper._trigger?.m_PathID === '0' && wrapper._castLikeAttack === 0
    && cast?._waitForAttackEvent === 1 && cast._animKey === 'Attack' && cast._endAnimKey === 'Idle'
    && cast._timeMode === 0 && cast._atkScale === 1 && cast._damageType === 1 && cast._allowNoTarget === 0
    && cast._alwaysIncludeTarget === 1 && cast._selector?.m_PathID === '0' && cast._selectTargetSource === 2
    && cast._activeBuffs.length === 1 && buff?.buffKey === 'stun' && buff.loadFromDB === 1 && buff.statusResistable === 2
    && buff.blackboard?.length === 0;
}

function isRockbreaker(r, nat) {
  if (!['enemy_1048_hirman', 'enemy_1048_hirman_2'].includes(r.prefabKey) || r.skills.length
    || r.applyWay !== 'MELEE' || !sig(r, 'MagicResistance', ['magic_resistance'])) return false;
  const toggle = (nat.MagicResistance ?? []).find(c => '_buffs' in c), checker = toggle && nat.$ref?.(toggle._checker);
  const buff = toggle?._buffs?.[0], modifiers = buff?.attributes?.attributeModifiers, mod = modifiers?.[0];
  return r.talents.bb['MagicResistance.magic_resistance'] === (r.prefabKey.endsWith('_2') ? 50 : 40)
    && checker?._blockMinCnt === 1 && checker._blockMaxCnt === -1 && checker._useBlockAsMin === 1
    && checker._buffsToBlockee?.length === 0
    && toggle?._isInverseToggle === 0 && toggle._selector?.m_PathID === '0' && toggle._buffsWhenToggleOff?.length === 0
    && toggle._unmanagedBuffsWhenToggleOn?.length === 0
    && toggle._buffs.length === 1 && buff?.buffKey === 'hirman_t_buff' && buff.lifeTimeType === 2 && buff.isSilenceable === 1
    && modifiers?.length === 1 && mod.attributeType === 3 && mod.formulaItem === 0 && mod.loadFromBlackboard === 1
    && mod.fetchBaseValueFromSourceEntity === 0 && mod.value === 0;
}

// Bombtail's single-use projectile cast. Admit only the reviewed normal/elite
// prefabs and wrapper semantics; a similarly named skill is not enough.
function isBombtail(r, nat) {
  if (!['enemy_1040_bombd', 'enemy_1040_bombd_2'].includes(r.prefabKey) || r.skills.length !== 1) return false;
  const s = r.skills[0];
  return s.prefabKey === 'boomb' && s.cooldown === 1 && s.initCooldown === 1 && s.spCost === 0
    && Object.keys(s.bb).join() === 'move_speed' && s.bb.move_speed === 2
    && r.stats.motion === 'FLY' && r.stats.dmgType === 'phys'
    && isDroneBombNative(nat.Boomb ?? [], nat, r.prefabKey.replace('enemy_1040_', 'projectile_'), 1);
}
function isOneiros(r, nat) {
  if (r.prefabKey !== 'enemy_1070_iced' || r.skills.length !== 1) return false;
  const s = r.skills[0];
  return s.prefabKey === 'bomb' && s.cooldown === 5 && s.initCooldown === 5 && s.spCost === 0
    && Object.keys(s.bb).join() === 'freeze' && s.bb.freeze === 10
    && r.stats.motion === 'FLY' && r.stats.dmgType === 'arts'
    && isDroneBombNative(nat.Bomb ?? [], nat, 'projectile_iced', 2, true);
}
function isDroneBombNative(rows, nat, projectileKey, damageType, cold = false) {
  const wrapper = rows.find(c => '_familyMask' in c), cast = rows.find(c => '_projectileKey' in c);
  const trigger = wrapper && nat.$ref?.(wrapper._trigger);
  const projectile = nat.$projectile?.(projectileKey) ?? [];
  const motion = projectile.find(c => '_speed' in c), hit = projectile.find(c => '_targetOptions' in c);
  const lifetime = projectile.find(c => '_lifeTime' in c), collider = projectile.find(c => 'm_Size' in c);
  const buffs = cast?._activeBuffs ?? [];
  return wrapper?._maxTriggerTime === 1 && wrapper._ignoreSilence === 1 && wrapper._immuneStunWhenAffecting === 0
    && wrapper._familyMask === 3 && wrapper._castLikeAttack === 0 && wrapper._overwriteInitCooldown === -1
    && trigger?._minTargetNum === 1 && trigger._keepTarget === 0
    && cast?._projectileKey === projectileKey && cast._atkScale === 1 && cast._damageType === damageType
    && cast._waitForAttackEvent === 1 && cast._animKey === 'Attack' && cast._endAnimKey === 'Idle_2'
    && cast._fireAttackFinishWhenProjectileInvalid === 1 && Math.abs(cast._minPostDelayWhenProjectileInvalid - 0.667) < 1e-6
    && (cold ? buffs.length === 1 && buffs[0].buffKey === 'e2c_cold' && buffs[0].loadFromDB === 1 && buffs[0].statusResistable === 2
      : buffs.length === 0) && Array.isArray(cast._extraProjectileKeys) && cast._extraProjectileKeys.length === 0
    && motion?._speed === 5 && motion._flyToTargetLocationOnly === 0
    && hit?._onlyCheckHitWhenReachTarget === 1 && hit._ignoreCamouflage === 1
    && lifetime?._lifeTime === 10 && lifetime._canHitSameTargetMultipleTimes === 0 && lifetime._stopWhenSourceInvalid === 0
    && collider?.m_Size?.x === 3 && collider.m_Size.y === 3 && collider.m_Offset?.x === 0 && collider.m_Offset.y === 0;
}

// The reviewed death-blast handbook lines. Each names the damage its explosion deals; the talent blackboard carries
// the multiplier (and, for the cold/elemental variants, the status duration and elemental ratio).
const DEATH_BLAST_PHYSICAL = /^(?:Death deals a large amount of Physical damage to surrounding units|Deals Physical damage to surrounding units upon death)$/;
const DEATH_BLAST_COLD = /^Upon death, deals Physical damage in an area and applies <\$ba\.cold>Cold<\/> to affected targets$/;
const DEATH_BLAST_NEURAL = /^Upon death, deals Arts damage to all surrounding units and inflicts <\$ba\.dt\.neural>Nervous Impairment<\/>$/;
const deathBlastText = text => DEATH_BLAST_PHYSICAL.test(text) || DEATH_BLAST_COLD.test(text) || DEATH_BLAST_NEURAL.test(text);
/** Explosion parameters of one `boom`-family record; the handbook line picks the damage type and element. */
function deathBlastParams(r, group) {
  const bb = r.talents.bb, text = r.abilities.map(a => a.text).join('\n');
  const params = { scale: bb[`${group}.atk_scale`] ?? 0, type: /Arts damage/.test(text) ? 'arts' : 'phys' };
  const freeze = bb[`${group}.freeze`] ?? 0, ep = bb[`${group}.ep_damage_ratio`] ?? 0;
  if (freeze > 0) params.status = { key: 'cold', dur: freeze };
  if (ep > 0) { params.element = elementOf(r); params.epRatio = ep; }
  return params;
}
/** The death-blast feature covers exactly the reviewed signatures and handbook lines, never an unreviewed record. */
function coversDeathBlast(r, group) {
  if (!r.abilities.length) return sig(r, group, ['atk_scale']) || sig(r, group, ['atk_scale', 'freeze']);
  if (sig(r, group, ['atk_scale'])) return r.abilities.length === 1 && DEATH_BLAST_PHYSICAL.test(r.abilities[0].text);
  if (sig(r, group, ['atk_scale', 'freeze'])) return r.abilities.length === 1 && DEATH_BLAST_COLD.test(r.abilities[0].text);
  if (sig(r, group, ['atk_scale', 'ep_damage_ratio'])) return r.abilities.every(a => a.text === 'Flying unit.' || DEATH_BLAST_NEURAL.test(a.text));
  return false;
}
function rebornFamily(group) {
  return { [`talent:${group}`]: {
    covers: (r, n) => isTwin(r) ? ama10Native(r, n) : formBoss(r) ? formBoss(r)(r, n) : isBoneguard(r) ? boneguardNative(r, n) : isPilot(r) ? PILOT_REBORN.covers(r, n) : isJesselton(r) ? jesseltonNative(r,n) : isBladeKnight(r) ? bladeNative(r, n) : isUproar(r) ? uproarNative(r, n) : r.key === 'enemy_1522_captan'
      || (r.talents.groups[group].includes('duration') && r.talents.groups[group].every(p => REBORN_PARAMS.has(p))),
    ability: r => isTwin(r) ? null : isBoneguard(r) ? { kind: 'boneguard', params: () => boneguardParams(r) } : isPilot(r) ? PILOT_REBORN.ability(r) : formBoss(r) || isJesselton(r) || isBladeKnight(r) || r.key === 'enemy_1522_captan' ? null : { kind: 'reborn', params: () => ({ dur: r.talents.bb[`${group}.duration`], hpRatio: r.talents.bb[`${group}.hp_ratio`] ?? 1,
      invincible: r.talents.bb[`${group}.invincible`] ?? 0 }) },
    note: 'reborn(): first KO → rebirth of duration s, then hp_ratio of max HP and invincible s', explains: /^Rebirth$/ } };
}

// The reviewed DefDown component (pinned CN prefabs, data/arkpedia-enemy-native-abilities.json): one additive active
// buff on the attacked operator, DEF ADDITION (attributeType 2, formulaItem 0) loaded from the blackboard, INFINITY
// lifetime (lifeTimeType 2), no stack cap (maxStackCnt -1), no probability key. Only the buff key differs per enemy.
function isStackingDefDown(nat) {
  if (nat.DefDown?.length !== 1) return false;
  const c = nat.DefDown[0], b = c._additiveActiveBuffs?.[0], a = b?.attributes;
  return c._buffs.length === 0 && c._additiveActiveBuffs.length === 1 && c._probKey === '' && c._targetFamilyMask === 3
    && a.attributeModifiers.length === 1 && Object.entries({ attributeType: 2, formulaItem: 0, value: 0, loadFromBlackboard: 1, fetchBaseValueFromSourceEntity: 0 })
      .every(([k, v]) => a.attributeModifiers[0][k] === v) && Object.keys(a.attributeModifiers[0]).length === 5
    && ['abnormalFlags', 'abnormalImmunes', 'abnormalAntis', 'abnormalCombos', 'abnormalComboImmunes'].every(k => a[k].length === 0)
    && b.lifeTimeType === 2 && b.maxStackCnt === -1 && b.maxValidStackCnt === -1 && b.templateKey === 'empty' && b.loadFromDB === 0
    && b.durationKey === '' && b.triggerLifeType === 0 && b.blackboard.length === 0;
}

// The reviewed Skullshatterer grenade component: a 5 s, one-stack active buff on the target family that multiplies DEF
// by the record's defdown.def (-0.5) and has no selector of its own (the attack supplies the target area).
function isGrenadeDefDown(r, nat) {
  if (nat.DefDown?.length !== 1) return false;
  const c = nat.DefDown[0], b = c._additiveActiveBuffs?.[0], a = b?.attributes;
  return c._buffs.length === 0 && c._additiveActiveBuffs.length === 1 && c._probKey === '' && c._selector.m_PathID === '0'
    && c._targetValidator.m_PathID === '0' && c._targetFamilyMask === 1
    && a.attributeModifiers.length === 1 && Object.entries({ attributeType: 2, formulaItem: 1, value: r.talents.bb['defdown.def'],
      loadFromBlackboard: 0, fetchBaseValueFromSourceEntity: 0 }).every(([k, v]) => a.attributeModifiers[0][k] === v)
    && Object.keys(a.attributeModifiers[0]).length === 5
    && ['abnormalFlags', 'abnormalImmunes', 'abnormalAntis', 'abnormalCombos', 'abnormalComboImmunes'].every(k => a[k].length === 0)
    && b.lifeTimeType === 1 && b.lifeTime === 5 && b.maxStackCnt === 1 && b.maxValidStackCnt === -1 && b.buffKey === 'skulsr_attack'
    && b.templateKey === 'empty' && b.loadFromDB === 0 && b.durationKey === '' && b.triggerLifeType === 0 && b.blackboard.length === 0;
}

// The reviewed checkpoint Blink pair: the lowercase blink wrapper/ability on the 1322 family. The ability's action
// graph triggers on the second attack and teleports dist towards the next checkpoint.
function isCheckpointBlink(r, nat) {
  const rows = nat.blink ?? [], wrapper = rows.find(c => '_familyMask' in c), ability = rows.find(c => '_actions' in c);
  if (!wrapper || !ability || r.skills.length !== 1) return false;
  const skill = r.skills[0];
  return skill.prefabKey === 'blink' && skill.bb.dist === 1.5 && skill.cooldown === 0 && skill.initCooldown === 0 && skill.spCost === 2
    && r.abilities.some(a => a.text === 'After several attacks, moves towards the next checkpoint for the next attack')
    && wrapper._familyMask === 3 && wrapper._trigger?.m_PathID === '0' && wrapper._castLikeAttack === 0
    && wrapper._ignoreSilence === 0 && wrapper._overwriteInitCooldown === -1 && wrapper._checkParentActive === 0
    && wrapper._maxTriggerTime === -1 && wrapper._resetCdWaitFirstPeriod === 1 && wrapper._resetMainAbilityCdWhenCastEnd === 0;
}

// The reviewed Crownslayer Blink pair: one EnemyAbility wrapper (familyMask 2, castLikeAttack 0, default init cooldown)// The reviewed Crownslayer Blink pair: one EnemyAbility wrapper (familyMask 2, castLikeAttack 0, default init cooldown)
// and its Blink ability (waitForAttackEvent, no selector, one 1 s buff with abnormalFlags [3]). It is the only shape the
// skill:blink feature claims, and it claims exactly one native wrapper for the support gate.
function isCrownslayerBlink(r, nat) {
  const rows = nat.Blink ?? [], wrapper = rows.find(c => '_familyMask' in c), ability = rows.find(c => '_waitForAttackEvent' in c);
  if (!wrapper || !ability || r.skills.length !== 1) return false;
  const skill = r.skills[0], b = ability._buffs?.[0];
  return skill.prefabKey === 'blink' && skill.bb.dist === 1.5 && skill.cooldown === 15 && skill.initCooldown === 15
    && r.abilities.some(a => a.text === 'When blocked, can quickly move behind the unit')
    && wrapper._familyMask === 2 && wrapper._trigger?.m_PathID === '0' && wrapper._castLikeAttack === 0
    && wrapper._ignoreSilence === 0 && wrapper._overwriteInitCooldown === -1 && wrapper._checkParentActive === 0
    && wrapper._maxTriggerTime === -1 && wrapper._resetCdWaitFirstPeriod === 1 && wrapper._resetMainAbilityCdWhenCastEnd === 0
    && ability._waitForAttackEvent === 1 && ability._selector?.m_PathID === '0' && ability._resetCdStrategy === 1
    && ability._preDelay === 0 && ability._escapeTime === 0 && ability._waitForCasting === 0 && ability._checkBuffEarlyFinish === 0
    && ability._buffs?.length === 1 && b.lifeTime === 1 && b.lifeTimeType === 1 && b.buffKey === '' && b.durationKey === '_'
    && b.templateKey === 'empty' && JSON.stringify(b.attributes?.abnormalFlags) === '[3]';
}

// The reviewed Reborn Creation components: the damage-reduction template, the blocker block-count template and the
// bloodsucker marker that the active common ability attaches. The three together identify the Sarkaz Heirbearer family.
function isRebornCreation(nat) {
  const dmg = nat.dmg_res?.find(c => c._buffs?.[0]?.templateKey === 'damage_resistance');
  const toggle = nat.buff_to_blocker?.find(c => c._checker);
  const block = toggle?._checker ? nat.$ref?.(toggle._checker) : null;
  const host = Object.values(nat).flat().find(c => Array.isArray(c._commonAbilities));
  const mark = host?._commonAbilities?.[0] ? nat.$ref?.(host._commonAbilities[0]) : null;
  if (!dmg || !block || !mark) return false;
  return true
    && dmg._buffs.length === 1 && dmg._buffs[0].lifeTimeType === 2 && dmg._selector.m_PathID === '0'
    && (block._buffs ?? []).length === 0 && Array.isArray(block._buffsToBlockee) && block._buffsToBlockee.length === 1
    && block._blockMinCnt === 1 && block._blockMaxCnt === -1
    && block._useBlockAsMin === 1
    && mark._buffs.length === 1 && mark._buffs[0].lifeTimeType === 2 && mark._selector.m_PathID === '0';
}

// The reviewed Punisher StunAttack pair: a familyMask-3 wrapper with a real trigger plus the area Stun ability
// (DB stun buff, 4 s from the skill blackboard). The skill is every third attack.
function isPunisherStunAttack(r, nat) {
  const rows = nat.StunAttack ?? [], wrapper = rows.find(c => '_familyMask' in c), ability = rows.find(c => '_activeBuffs' in c);
  if (!wrapper || !ability || r.skills.length !== 1) return false;
  const skill = r.skills[0], buff = ability._activeBuffs?.[0];
  return skill.prefabKey === 'StunAttack' && skill.bb.stun === 4 && skill.spCost === 3
    && r.abilities.some(a => a.text === 'After several attacks, <$ba.stun>Stuns</> friendly units in an area.')
    && wrapper._familyMask === 3 && wrapper._castLikeAttack === 0 && wrapper._ignoreSilence === 0
    && wrapper._overwriteInitCooldown === -1 && wrapper._trigger?.m_PathID !== '0'
    && ability._waitForAttackEvent === 1 && ability._damageType === 1 && ability._selector?.m_PathID !== '0'
    && buff?.buffKey === 'stun' && buff.loadFromDB === 1 && buff.lifeTimeType === 1;
}

// The reviewed Yeti Caster ColdAttack pair: a familyMask-3 wrapper plus the snow-magic ability that applies the
// e2c_cold DB buff from the skill's reviewed freeze duration. The handbook names every third attack.
function isYetiColdAttack(r, nat) {
  const rows = nat.ColdAttack ?? [], wrapper = rows.find(c => '_familyMask' in c), ability = rows.find(c => '_waitForAttackEvent' in c);
  if (!wrapper || !ability || r.skills.length !== 1) return false;
  const skill = r.skills[0], buff = ability._activeBuffs?.[0];
  const projectile = nat.$projectile('projectile_enemy_snow_magic_ball');
  const motion = projectile.find(c => '_speed' in c), life = projectile.find(c => '_lifeTime' in c);
  const ordinary = (nat.Attack ?? []).find(c => '_projectileKey' in c);
  return ['enemy_1068_snmage', 'enemy_1068_snmage_2'].includes(r.prefabKey)
    && skill.prefabKey === 'coldattack' && Number.isFinite(skill.bb.freeze) && skill.bb.freeze > 0
    && Object.keys(skill.bb).join() === 'freeze' && Object.keys(skill.bbStr).length === 0
    && skill.priority === 0 && skill.cooldown === 0 && skill.initCooldown === 0 && skill.spCost === 2
    && r.sp?.type === 'INCREASE_WHEN_ATTACK' && r.sp.maxSp === 2 && r.sp.increment === 1
    && Number.isInteger(r.sp.initSp) && r.sp.initSp >= 0 && r.sp.initSp <= 2
    && motion?._speed === 10 && motion._moveType === 1 && motion._delayToStart === 0 && motion._deltaSpeedPerSec === 0
    && motion._flyToTargetLocationOnly === 0 && motion._forceReachedWhenTimeup === 1
    && life?._lifeTime === 10 && life._maxHitNum === 1 && life._hitNumType === 1 && life._stopAfterMaxHit === 1
    && life._stopWhenSourceInvalid === 0 && life._alwaysHitTraceTargetInTheEnd === 1
    && life._canHitSameTargetMultipleTimes === 0 && life._actionController?._dontAddBuffs === 0
    && [ordinary, ability].every(a => a?._projectileKey === 'projectile_enemy_snow_magic_ball' && a._atkScale === 1
      && a._damageType === 2 && a._attackType === 1 && a._timeMode === 0 && a._useCachedAtkOnly === 0
      && a._waitForAttackEvent === 1 && a._selector?.m_PathID === '0' && a._extraProjectileKeys?.length === 0)
    && ordinary._activeBuffs?.length === 0 && ability._activeBuffs?.length === 1
    && buff?.isDamageMissable === 0 && buff.statusResistable === 2 && buff.lifeTimeType === 1
    && r.abilities.some(a => a.text === 'After two attacks, the next attack applies the <$ba.cold>Cold</> effect')
    && wrapper._familyMask === 3 && wrapper._trigger?.m_PathID === '0' && wrapper._castLikeAttack === 0
    && wrapper._ignoreSilence === 0 && wrapper._overwriteInitCooldown === -1 && wrapper._checkParentActive === 0
    && wrapper._maxTriggerTime === -1 && wrapper._resetCdWaitFirstPeriod === 1 && wrapper._resetMainAbilityCdWhenCastEnd === 0
    && ability._waitForAttackEvent === 1 && ability._selector?.m_PathID === '0' && ability._projectileKey === 'projectile_enemy_snow_magic_ball'
    && ability._damageType === 2 && buff?.buffKey === 'e2c_cold' && buff.loadFromDB === 1;
}

// The reviewed enhance component (enemy_1103_wdkght family): a whole-field passive (no selector, no interval) marking
// every unit of the owner's own side (validator targetSide 1, all motions, ignoring isolation) with template
// enemy_wdkght_t, whose only event ON_OWNER_KILLED gives the mark's source one INFINITY stack of ATK MULTIPLIER and
// ATTACK_SPEED ADDITION (maxStackCnt 10). Its full-stack SwitchMode only selects the Skill clip of the same attack.
function isAllyDeathEnhance(r, nat) {
  if (nat.enhance?.length !== 1) return false;
  const c = nat.enhance[0], b = c._buffs?.[0], o = nat.$ref(c._targetValidator)?._targetOptions, t = nat.$template('enemy_wdkght_t');
  const on = t?.eventToActions, make = on?.ON_OWNER_KILLED?.[0]?._buff, mods = make?.attributes?.attributeModifiers ?? [];
  return c._buffs.length === 1 && b.templateKey === 'enemy_wdkght_t' && b.lifeTimeType === 2 && c._selector.m_PathID === '0' && c._interval === 0
    && c._selfOption === 0 && !!o && o.targetSide === 1 && o.targetMotion === 3 && o.ignoreTargetFree === 1 && o.targetCategory === 1
    && o.professionMask === 0 && o.unitTypeMask === 0 && o.checkUnitType === 0 && o.enableAdvancedOptions === 1
    && Object.keys(on).join() === 'ON_OWNER_KILLED' && on.ON_OWNER_KILLED[0]._buffOwner === 'BUFF_SOURCE'
    && mods.map(m => `${m.attributeType}:${m.formulaItem}:${m.loadFromBlackboard}`).join() === 'ATK:MULTIPLIER:true,ATTACK_SPEED:ADDITION:true'
    && make.overrideType === 'STACK' && make.lifeTimeType === 'INFINITY' && make.maxStackCnt === r.talents.bb['enhance.max_stack_cnt'];
}

/** The ASV's dynamic aura keys: aura.<template>[attr_buff].atk + max_valid_stack_cnt + aura.ep_damage_ratio. */
function asvAura(r) {
  const bb = r.talents.bb, maxKey = Object.keys(bb).find(k => /^aura\..*max_valid_stack_cnt$/.test(k));
  if (!maxKey) return null;
  const prefix = maxKey.slice(0, -'max_valid_stack_cnt'.length);
  return { atk: bb[`${prefix}atk`], max: bb[maxKey], ep: bb['aura.ep_damage_ratio'] };
}
const ASV_TEXT = 'While in battle, Reborn Creations have increased ATK, and their attacks will additionally deal <$ba.dt.apoptosis>Necrosis damage</>';
const HATEDRINKER_TEXT = 'Gains increased ATK for each Reborn Creation on the battlefield';

// Native-only stage props: the game record has no talent/ability/skill text, but the prefab still has one active
// component. These explicit keys keep the support gate honest without inventing a behaviour for a prop (the Beacon is
// picked up by the Altar Keeper, not by its own code).
const NATIVE_ONLY_FEATURES = Object.freeze({
  enemy_1541_wdslms:'native:damaztiDisguise',
  enemy_1109_uabone:'native:neutralPreference',enemy_1109_uabone_2:'native:neutralPreference',
  enemy_1284_sgprst:'native:fatherAgenirLog',
  enemy_1432_lrccon:'native:cocoonCage',
  enemy_1184_cadkgt_3:'native:vivianaLog',
  enemy_2125_dylnpp:'native:dylnppLog',
  enemy_1281_sgcar:'native:famigliaLimoMelee',enemy_1281_sgcar_2:'native:famigliaLimoMelee',
  enemy_1280_sgmag:'native:famigliaCasterLog',enemy_1280_sgmag_2:'native:famigliaCasterLog',
  enemy_1282_sgelder:'native:famigliaCapoMelee',enemy_1282_sgelder_2:'native:famigliaCapoMelee',
  enemy_1283_sgkill:'native:famigliaSilencerLog',enemy_1283_sgkill_2:'native:famigliaSilencerLog',
  enemy_1278_sgbow:'native:famigliaCrossbowLog',enemy_1278_sgbow_2:'native:famigliaCrossbowLog',
  enemy_1277_sgman:'native:famigliaBasicMelee',enemy_1277_sgman_2:'native:famigliaBasicMelee',enemy_1279_sgbdg:'native:famigliaBasicMelee',enemy_1279_sgbdg_2:'native:famigliaBasicMelee',
  enemy_1352_eslime:'native:radioactiveMelee',enemy_1352_eslime_2:'native:radioactiveMelee',
  enemy_1357_erob:['native:energyMeleeAttack'],enemy_1357_erob_2:['native:energyMeleeAttack'],
  enemy_1359_ekulsr:['native:energyGrenadeAttack'],enemy_1359_ekulsr_2:['native:energyGrenadeAttack'],
  enemy_1353_esabr:['native:energyMeleeAttack'],enemy_1353_esabr_2:['native:energyMeleeAttack'],
  enemy_1358_esheld:['native:energyMeleeAttack'],enemy_1358_esheld_2:['native:energyMeleeAttack'],
  enemy_1354_eghost:['native:energyGhostBody'],enemy_1354_eghost_2:['native:energyGhostBody'],
  enemy_1364_spnaxe:'native:flayerAttackMode',enemy_1364_spnaxe_2:'native:flayerAttackMode',
  enemy_5021_tmagfd:['native:funliveCaster'],
  enemy_1179_aruarw:['native:nightArcherLog'],
  enemy_2047_smtree:['native:silvernwhiteBody','native:silvernwhitePresence'],
  enemy_1178_dscorp:['native:nightCrawlerLog'],
  enemy_10069_ftlsj:['native:treeShieldBody','native:treeShieldMelee'], enemy_10069_ftlsj_2:['native:treeShieldBody','native:treeShieldMelee'],
  enemy_1083_sotiab:['native:siegebreakerLanding','native:siegebreakerMelee'], enemy_1083_sotiab_2:['native:siegebreakerLanding','native:siegebreakerMelee'],
  enemy_10091_hlsttu: ['native:saintBody','native:saintAttack'], enemy_10091_hlsttu_2: ['native:saintBody','native:saintAttack'], enemy_10091_hlsttu_3: ['native:saintBody','native:saintAttack'],
  enemy_2035_sybox: 'native:loggedChest', enemy_2059_smbox: 'native:loggedChest',
  enemy_1189_krgaxe: 'native:icefieldWarrior', enemy_1189_krgaxe_2: 'native:icefieldWarrior',
  enemy_1112_emppnt: 'native:imperialShell', enemy_1112_emppnt_2: 'native:imperialShell',
  enemy_1421_lrchld: 'native:beacon', enemy_1421_lrchld_2: 'native:beacon',
  enemy_10072_mpprhd: 'native:intrusiveCall', enemy_10072_mpprhd_2: 'native:prtsProp',
  enemy_10082_mpweak: 'native:prtsProp', enemy_10082_mpweak_2: 'native:prtsProp',
});

/** A family whose records reuse feature keys other families own: for the family's records its entry answers; every
 * other record keeps the existing entry (a key only the family uses is added as it is). */
function withFamily(base, is, shared, rootKeys) {
  const out = { ...base };
  for (const [key, f] of Object.entries(shared)) {
    const g = base[key];
    if (!g) { out[key] = f; continue; }
    if (g.unitProperties || g.trait || g.stageOverrides || g.stageInjectedParameters) throw Error(`Cannot share enemy feature: ${key}`);
    const resolve = (ability, r) => typeof ability === 'function' ? ability(r) : ability ?? null;
    out[key] = { ...g,
      matchesRecord: r => is(r) ? f.matchesRecord(r) : g.matchesRecord ? g.matchesRecord(r) : true,
      covers: (r, n) => is(r) ? f.covers(r, n) : g.covers(r, n),
      ability: r => is(r) ? resolve(f.ability, r) : resolve(g.ability, r),
      ...(g.nativeClaim ? { nativeClaim: (p, n) => rootKeys.some(k => n?.[k]) ? {} : g.nativeClaim(p, n) } : {}),
      ...(g.explains ? { explains: (text, r) => !is(r) && (typeof g.explains === 'function' ? g.explains(text, r) : g.explains.test(text)) } : {}),
      ...(g.dependsOn ? { dependsOn: r => is(r) ? [] : g.dependsOn(r) } : {}),
      note: `${g.note ?? ''} / ${f.note}` };
  }
  return out;
}
export const ENEMY_FEATURES = Object.freeze(withFamily(withFamily({
  ...FLAYER_FEATURES,
  ...SAINT_STATUE_FEATURES,
  ...SIEGEBREAKER_FEATURES,
  ...NIGHT_ARCHER_FEATURES,
  ...BLIGHT_ARCHER_FEATURES,
  ...FUNLIVE_CASTER_FEATURES,
  ...ENERGY_FEATURES,
  ...BLOCKER_FEATURES,
  ...RADIOACTIVE_FEATURES,
  ...FAMIGLIA_BASIC_FEATURES,
  ...FAMIGLIA_LIMO_FEATURES,
  ...FATHER_AGENIR_FEATURES,
  // Hui-Ming (yin/yang): start-only attribute choice and same/opposite output scales through the shared account.
  'talent:yinyang': { matchesRecord: isHuiMingRecord, covers: huiMingNative, ability: HUI_MING_ABILITY, note: 'shared Hui-Ming attribute account',
    // A level may fix or free the attribute (Ink-Stained Archive writes -1): the three values the native choice reads.
    stageOverrides: { 'yinyang.dynamic': v => [-1, 0, 1].includes(v) },
    explains: (text, r) => isHuiMingArcher(r) && text === HUI_MING_ARCHER_DESCRIPTION },
  // 'Blindey': same-attribute block admission plus the blocker-side release check; claims the checker toggle and the visual passive.
  [`ability:${HUI_MING_BLOCK_DESCRIPTION}`]: { matchesRecord: r => isHuiMingBlockee(r) || isHuiMingBlaster(r), covers: huiMingNative, nativeClaim: (_p, n) => n.BlockableTick ? { active: 2 } : {},
    ability: r => isHuiMingBlaster(r) ? null : HUI_MING_BLOCK_ABILITY },
  // 'Smarty': the blast component owns block admission, the death blast, the neighbour auras and all three scale talents.
  [`ability:${HUI_MING_BLAST_DESCRIPTION}`]: { matchesRecord: isHuiMingBlaster, covers: huiMingNative, ability: HUI_MING_BLAST_ABILITY },
  'talent:boomtosame': { matchesRecord: isHuiMingBlaster, covers: huiMingNative },
  'talent:boomtodiff': { matchesRecord: isHuiMingBlaster, covers: huiMingNative },
  ...FAMIGLIA_CASTER_FEATURES,
  ...STRAIGHT_SHOT_FEATURES,
  ...MATEO_GUARD_FEATURES,
  ...SHANHAIZHONG_ASSASSIN_FEATURES,
  ...DYLNPP_FEATURES,
  ...DIRESWINE_FEATURES,
  ...SKZ_RO4_FEATURES,
  'talent:Rush': {
    matchesRecord: r => isSkzirn(r) || isDireswine(r),
    covers: (r, n) => isSkzirn(r) ? skzirnNative(r, n) : direswineNative(r, n),
    explains: (text, r) => isSkzirn(r) ? text === SKZIRN_DESCRIPTION : text === DIRESWINE_DESCRIPTION,
    ability: r => isSkzirn(r) ? SKZIRN_ABILITY : { kind: 'direswineRush', params: direswineParams },
    nativeClaim: (_p, n) => n?.enemy_2068_skzirn ? { active: 1 } : {},
    note: 'Direswine rush, first-attack packet and contact crash / Holy Automaton Rush speed ramp and REACH_EXIT global Physical boom',
  },
  ...EMPERORS_BLADE_FEATURES,
  ...ANDOAIN_FEATURES,
  ...THE_LEADER_FEATURES,
  ...MANDRAGORA_FEATURES,
  ...AWAKEN_BOSS_FEATURES,
  ...MEPHISTO_FEATURES,
  ...BIG_UGLY_THING_FEATURES,
  ...MANFRED_FEATURES,
  ...COCOON_CAGE_FEATURES,
  ...THERESA_FEATURES,
  ...PATRIOT_FEATURES,
  ...TALULAH_FEATURES,
  // Talulah, the Fighter shares Talulah's talent and skill keys; her neutral runtime is on Burning Breath and her JT8-1 story variant is on halfhp.
  ...Object.fromEntries(Object.entries(TALULAH_FEATURES).map(([key, f]) => [key, { ...f,
    matchesRecord: r => f.matchesRecord(r) || isTalulahFighter(r) || isTalulahFighterStory(r),
    covers: (r, n) => isTalulahFighter(r) ? talulahFighterNative(r, n) : isTalulahFighterStory(r) ? talulahFighterStoryNative(r, n) : f.covers(r, n),
    ...(f.explains ? { explains: (text, r) => !isTalulahFighter(r) && !isTalulahFighterStory(r) && f.explains(text, r) } : {}),
    ...(f.nativeClaim ? { nativeClaim: (p, n) => n?.enemy_3002_ftrtal ? {} : n?.enemy_3002_ftrtal_s ? { wrappers: 4, active: 2 } : f.nativeClaim(p, n) } : {}),
    ...(f.ability ? { ability: r => isTalulahFighter(r) ? null : isTalulahFighterStory(r) ? { kind: 'talulahFighterStory', params: talulahFighterStoryParams } : f.ability } : {}) }])),
  ...TALULAH_FIGHTER_FEATURES,
  ...EMBALD_FEATURES,
  ...BOMB_FEATURES,
  ...BLOOD_COLLECTOR_FEATURES,
  ...BONEGUARD_FEATURES,
  ...FROSTNOVA_FEATURES,
  ...PHANTOM_MIDBOSS_FEATURES,
  ...BASOROBEAST_FEATURES,
  ...FIELDMUS_FEATURES,
  ...DRIFTER_FEATURES,
  ...CROSSROADS_FEATURES,
  ...HOARDER_FEATURES,
  ...YUMEN_FEATURES,
  ...HOLY_ESCORT_FEATURES,
  ...ABANDONED_FEATURES,
  ...VCBLVA_FEATURES,
  ...LEAFCARPET_FEATURES,
  ...UPROAR_FEATURES,
  ...RUSTHAMMER_FEATURES,
  ...GRAVESTONE_FEATURES,
  ...FAUST_FEATURES,
  ...REUNION_MEPHISTO_FEATURES,
  ...WINTERS_SCAR_FEATURES,
  ...BLACK_SNAKE_FEATURES,
  ...STEAM_KNIGHT_FEATURES,
  ...DAMAZTI_FEATURES,
  ...HERALD_FEATURES,
  // Andoain's and Theresa's second-form passives share this key; each defers to its own contract.
  'talent:PassiveP2': { matchesRecord: r => isAndoain(r) || isTheresa(r), covers: (r, n) => isTheresa(r) ? theresaNative(r, n) : andoainNative(r, n),
    note: 'second-form passive (Andoain: talent:SmokeBomb; Theresa: talent:HpCounter)' },
  ...FAMIGLIA_CAPO_FEATURES,
  ...FAMIGLIA_SILENCER_FEATURES,
  ...FAMIGLIA_CROSSBOW_FEATURES,
  ...SILVERNWHITE_FEATURES,
  [`ability:${REDMARK_DESCRIPTION}`]:REDMARK_FEATURE,
  [`ability:${EXPLETIVE_DESCRIPTION}`]:EXPLETIVE_FEATURE,
  ...NIGHT_CRAWLER_FEATURES,
  'ability:-':WEAKSAUCE_FEATURE,
  ...TREE_SHIELD_FEATURES,
  ...SURFING_INSTRUCTOR_FEATURES,
  'native:loggedChest': LOGGED_CHEST_FEATURE,
  ...BEJEWELED_FEATURES,
  'ability:More likely to be attacked': { covers: r => r.stats.tauntLevel > 0, note: 'record taunt level participates in ordinary priority' },
  // The Sandwalkers share the key: they dispatch to their own contract (enemy-yumen-features.js).
  'talent:Bus': { ...BEACH_BUS_FEATURE, matchesRecord: r => BEACH_BUS_FEATURE.matchesRecord(r) || isSandwalker(r),
    covers: (r, n) => isSandwalker(r) ? SANDWALKER_BUS.covers(r, n) : BEACH_BUS_FEATURE.covers(r, n),
    ability: r => isSandwalker(r) ? SANDWALKER_BUS.ability : BEACH_BUS_FEATURE.ability,
    explains: (text, r) => isSandwalker(r) ? SANDWALKER_BUS.explains.test(text) : BEACH_BUS_FEATURE.explains.test(text) },
  'talent:PhysicalEvade': FLYING_BOOTS_FEATURE,
  'ability:Spawns an <@eb.key>Excrescent Carapace</> at its location when defeated.': DEPOSITOR_FEATURE,
  'ability:Prioritizes attacking Imprisonment Devices': SNIPER_PRISONER_PRIORITY,
  ...DEVOUR_FEATURES,
  'ability:Attacks hit 2 times when on a Mark of Epoch.': EPOCH_GUARD_FEATURE,
  'skill:InfiniteAttack': THERESIS_FEATURE,
  'skill:Cannon': STEAM_TANK_FEATURE,
  ...WITHER_TANK_FEATURES,
  'talent:DamageOrBullet': AMMO_THEFT_FEATURE,
  'skill:Roar': PRAYER_FEATURE,
  'skill:Heallarva': WITHER_CASTER_FEATURE,
  'talent:DamageSplit': AWAKEN_DAMAGE_SHARE_FEATURE,
  ...POWER_ARMOR_DRIVER_FEATURES,
  ...HEAVY_POWER_ARMOR_FEATURES,
  ...DOROTHY_ENEMY_FEATURES,
  ...POWER_ARMOR_ENGINEER_FEATURES,
  // Duq'arael, 'Regent's Crimson' (13-21): both forms; his talent:Attack (Blood Affliction) is under talent:Attack.
  ...BLOOD_LORD_FEATURES,
  // Two records share the skill key: the R-Series engineers and Commander Ulšulah (whose runtime is talent:Reborn's).
  // Experimental Sample A-000 (chapter 17) has it too; its runtime is talent:DefaultBoom's.
  'skill:Charge': ((eng, pilot) => ({ ...eng, matchesRecord: r => isPilot(r) || isSeeker(r) || eng.matchesRecord(r),
    covers: (r, n) => isSeeker(r) ? SEEKER_CHARGE.covers(r, n) : isPilot(r) ? pilot.covers(r, n) : eng.covers(r, n),
    explains: (text, r) => isSeeker(r) ? SEEKER_CHARGE.explains(text) : isPilot(r) ? pilot.explains(text) : eng.explains.test(text),
    ability: r => isPilot(r) || isSeeker(r) ? null : eng.ability,
    note: `${eng.note} / ${pilot.note} / ${SEEKER_CHARGE.note}` }))(POWER_ARMOR_ENGINEER_FEATURES['skill:Charge'], PILOT_CHARGE),
  ...ICEFIELD_FEATURES,
  ...AMMO_ENEMY_FEATURES,
  ...SNACK_ENEMY_FEATURES,
  ...TAGGED_PROJECTILE_ENEMY_FEATURES,
  ...MARKSMAN_ENEMY_FEATURES,
  ...BARRIER_ENEMY_FEATURES,
  ...GRAMOPHONE_ENEMY_FEATURES,
  ...MUDROCK_FEATURES,
  ...RAT_KING_FEATURES,
  ...LAMP_FEATURES,
  ...PORCELAIN_FEATURES,
  'skill:SummonToken': SPIDER_FEATURE,
  ...INFANTRY_FEATURES,
  ...MAGIC_CIRCUIT_ENEMY_FEATURES,
  ...FLUX_CASTER_FEATURES,
  ...FLUX_SAXOPHONE_FEATURES,
  ...GERTRUDE_FEATURES,
  // Native talent names are not globally unique. Keep both reviewed Weak
  // contracts; adding Virtual Images must not replace Flux Colossi.
  'talent:Weak': {
    covers: (r, n) => MAGIC_CIRCUIT_ENEMY_FEATURES['talent:Weak'].covers(r, n) || GERTRUDE_FEATURES['talent:Weak'].covers(r, n),
    ability: r => (r.prefabKey === 'enemy_1248_ltholo' ? GERTRUDE_FEATURES : MAGIC_CIRCUIT_ENEMY_FEATURES)['talent:Weak'].ability,
    explains: MAGIC_CIRCUIT_ENEMY_FEATURES['talent:Weak'].explains,
  },
  ...FLUX_FIELD_FEATURES,
  ...REACTIVE_ENEMY_FEATURES,
  ...SCREEN_ENEMY_FEATURES,
  ...SHIFT_ENEMY_FEATURES,
  ...SHREDDER_FEATURES,
  ...OUTCOME_ENEMY_FEATURES,
  ...PORTAL_FEATURES,
  ...DEATH_ENEMY_FEATURES,
  ...DUEL_ENEMY_FEATURES,
  ...AREA_ENEMY_FEATURES,
  ...ZEALOUS_EXTRA_FEATURES,
  ...GNAWBEAST_FEATURES,
  ...SUPPLY_ENEMY_FEATURES,
  ...KNIGHT_FEATURES,
  // Shared skill key: the Withered Knight's charge, the Hui-Ming 'Envy' charged tile shift, or the Nova Knights' Glimmering Touch.
  'skill:ChargeAttack': { covers: (r, n) => isHuiMingCharger(r) ? huiMingNative(r, n) : isNovaKnight(r) ? novaKnightNative(r, n) : KNIGHT_FEATURES['skill:ChargeAttack'].covers(r, n),
    nativeClaim: (p, n) => n.ChargeAttack && n.YinYang || isNovaKnight({ prefabKey: p.rootName }) ? { wrappers: 1 } : {},
    ability: r => isHuiMingCharger(r) ? HUI_MING_CHARGE_ABILITY : isNovaKnight(r) ? NOVA_KNIGHT_FEATURES['skill:ChargeAttack'].ability : null,
    explains: (text, r) => isHuiMingCharger(r) && text === HUI_MING_CHARGE_DESCRIPTION || isNovaKnight(r) && NOVA_KNIGHT_FEATURES['skill:ChargeAttack'].explains(text) },
  'native:vivianaLog': NOVA_KNIGHT_FEATURES['native:vivianaLog'],
  ...BLADE_FEATURES,
  ...DIRECTIONAL_FEATURES,
  ...PROJECTILE_ENEMY_FEATURES,
  ...PULSE_ENEMY_FEATURES,
  ...POMPEII_ENEMY_FEATURES,
  ...SARKAZ_ALARM_FEATURES,
  ...CHARGE_ENEMY_FEATURES,
  // Handbook lines restating what the record's stats already model.
  'ability:Flying unit.': { covers: r => r.stats.motion === 'FLY', note: 'motion FLY' },
  'ability:Regenerates HP over time.': { covers: r => r.stats.hpRecoveryPerSec > 0, note: 'hpRecoveryPerSec' },
  // The engine's normal leak already removes `lpr` Life Points; this line only restates the record's stat.
  'ability:Drains 1 Life Point when entering the Objective Point': { covers: r => r.stats.lpr === 1, note: 'the engine drains lpr Life Points on a leak' },
  // Spawn traits.
  'ability:Cannot be blocked.': { covers: () => true, trait: { flags: { unblockable: true } }, note: 'unblockable for life' },
  'ability:<$ba.invisible>Invisible</>': { covers: (r,n) => isFamigliaSilencer(r)?famigliaSilencerNative(r,n):isCrossbowmanAmbusher(r)?crossbowmanAmbusherNative(r,n):true,
    // The Ambushers' Invisible common ability (claims receive the prefab, not the record).
    nativeClaim: p => isCrossbowmanAmbusher({ prefabKey: p.rootName }) ? { active: 1 } : {},
    trait:r=>isFamigliaSilencer(r)||isCrossbowmanAmbusher(r)?null:{ flags: { stealth: true } }, ability:r=>isFamigliaSilencer(r)?FAMIGLIA_SILENCER_STEALTH:isCrossbowmanAmbusher(r)?AMBUSHER_STEALTH_ABILITY:null,
    note: 'Invisible (ba.invisible): untargetable until revealed or blocked; blocking lifts it for the engine STEALTH_RESTORE window' },
  'ability:Attacks two targets simultaneously.': { covers: r => r.applyWay === 'RANGED' && r.stats.rangeRadius > 0, trait: { maxTargets: 2 }, note: 'two ranged targets per attack' },
  // Talent families. 重生 (Reborn/reborn talent): the first knock-out starts a rebirth of `duration` s, then the
  // enemy stands up with `hp_ratio` of its max HP (full when absent) and `invincible` s of invulnerability.
  ...rebornFamily('Reborn'), ...rebornFamily('reborn'),
  // 禁锢 → 解放: starts imprisoned (ASPD/DEF from confinement), freed after `times` attacks with the liberty buffs.
  'talent:confinement': { covers: (r,n) => isPrisonerLeader(r) ? prisonerLeaderNative(r,n) : CONFINEMENT_SIGS.some(p => sig(r, 'confinement', p)) && LIBERTY_SIGS.some(p => sig(r, 'liberty', p)),
    ability: r => isPrisonerLeader(r) ? PRISONER_LEADER_ABILITY : isSniperPrisoner(r) ? SNIPER_PRISONER_ABILITY : { kind: 'prisoner', params: () => ({ freeAll: false }) }, note: 'prisoner(): confined until times attacks, then liberty',
    explains: /^(Starts imprisoned\. When imprisoned, ASPD is reduced|Freed after a few attacks, gaining increased ATK)/ },
  'talent:liberty': { covers: (r,n) => isPrisonerLeader(r) ? prisonerLeaderNative(r,n) : CONFINEMENT_SIGS.some(p => sig(r, 'confinement', p)) && LIBERTY_SIGS.some(p => sig(r, 'liberty', p)),
    note: 'the liberty buffs of the confinement feature' },
  'talent:atkspeedup': { matchesRecord: isPrisonerLeader, covers: prisonerLeaderNative, ability: PRISONER_SPEED_AURA,
    explains: /^All enemies gain (?:significantly )?increased ASPD when on the field$/, note: 'non-stacking same-side ASPD aura' },
  'ability:Starts imprisoned. When imprisoned, does not attack but gains increased DEF': {
    matchesRecord: isPrisonerLeader, covers: prisonerLeaderNative },
  'ability:After being freed, attacks 2 enemies simultaneously and prioritizes attacking Imprisonment Devices': {
    matchesRecord: isPrisonerLeader, covers: prisonerLeaderNative },
  'ability:When freed for the first time, immediately frees all other enemies': {
    matchesRecord: isPrisonerLeader, covers: prisonerLeaderNative, nativeClaim: () => ({ active: 1 }) },
  'skill:ironsandstorm': { matchesRecord: isJesselton, covers: jesseltonNative, nativeClaim: () => ({ wrappers: 1, active: 1 }) },
  'skill:armorpiercing': { matchesRecord: isJesselton, covers: jesseltonNative, nativeClaim: () => ({ wrappers: 1 }) },
  // 嘲讽: "More likely to be targeted by attacks" — taunt level +taunt_level.
  'talent:taunt': { covers: (r, n) => isPatriot(r) ? patriotNative(r, n) : sig(r, 'taunt', ['taunt_level']), ability: r => isPatriot(r) ? null : { kind: 'taunt', params: r => ({ n: r.talents.bb['taunt.taunt_level'] }) },
    note: 'taunt level', explains: /^More likely to be targeted by attacks\.$/ },
  // Crownslayer: a cooldown blink past the blocker, proven against the reviewed Blink wrapper/ability pair.
  'skill:blink': { covers: (r, nat) => formBoss(r) ? formBoss(r)(r, nat) : isCrownslayerBlink(r, nat) || isCheckpointBlink(r, nat),
    stageSkillCooldown: { blink: (r, skill) => r.prefabKey === 'enemy_1502_crowns' && skill.cooldown === 15 && skill.initCooldown === 15 },
    ability: r => formBoss(r) ? null : ({ kind: 'blink', params: r => r.skills[0].cooldown === 0 && r.skills[0].spCost === 2 ? { mode: 'attacks', every: r.skills[0].spCost ?? 2, dist: r.skills[0].bb.dist ?? 1.5 }
      : { mode: 'blocked', dist: r.skills[0].bb.dist ?? 1.5,
        cooldown: r.skills[0].cooldown * (r.stageSkillCooldownScale ?? 1), initCooldown: r.skills[0].initCooldown * (r.stageSkillCooldownScale ?? 1) } }),
    note: 'blink past the blocker, or towards the next checkpoint after several attacks', nativeClaim: () => ({ wrappers: 1 }),
    explains: text => text === 'When blocked, can quickly move behind the unit'
      || text === 'After several attacks, moves towards the next checkpoint for the next attack' },
  // Yeti Caster: every third attack applies the reviewed 10 s Cold.
  'skill:coldattack': { covers: (r, nat) => isYetiColdAttack(r, nat) || icefieldCasterNative(r, nat),
    ability: { kind: 'coldAttack', params: r => ({ duration: r.skills[0].bb.freeze,
      initialSp: r.sp.initSp, cost: r.skills[0].spCost, increment: r.sp.increment,
      ...(r.prefabKey.startsWith('enemy_1192_krgscr') ? {maxTargets:2,groundOnly:true} : {}) }) },
    stageSkillOverrides: { coldattack: { freeze: value => Number.isFinite(value) && value > 0 } },
    stageSpOverrides: { initSp: (value, sp) => Number.isInteger(value) && value >= 0 && value <= sp.maxSp },
    note: 'every third attack applies Cold', nativeClaim: () => ({ wrappers: 1 }),
    explains: (text,r) => /^After two attacks, the next attack applies the <\$ba\.cold>Cold<\/> effect$/.test(text)
      || r.prefabKey.startsWith('enemy_1192_krgscr') && /^(?:Every 3rd attack inflicts <\$ba\.cold>Cold<\/> to the target|Attacks 2 enemies simultaneously)$/.test(text) },
  'ability:Upon death, deals Physical damage in an area and causes Originium pollution.': {
    covers: r => sig(r, 'Boom', ['atk_scale']) && r.abilities.some(a => a.text === 'Upon death, deals Physical damage in an area and causes Originium pollution.'),
    ability: { kind: 'causticSlug', params: r => ({ scale: r.talents.bb['Boom.atk_scale'] }) },
    note: 'death blast plus pollution', explains: /^Upon death, deals Physical damage in an area and causes Originium pollution\.$/,
    // 14-12 adverse names a stronger blast (5): the blast's scale is the only number its kit reads.
    stageOverrides: { 'Boom.atk_scale': v => Number.isFinite(v) && v > 0 && v <= 10 },
  },
  'ability:Death deals Physical damage and <$ba.dt.erosion>Corrosion damage</> to surrounding units': {
    covers: r => sig(r, 'Boom', ['atk_scale', 'ep_damage_ratio']) && sig(r, 'Bleed', ['hp_ratio']),
    ability: { kind: 'bmbmot', params: r => ({ scale: r.talents.bb['Boom.atk_scale'], epRatio: r.talents.bb['Boom.ep_damage_ratio'] }) },
    note: 'death blast Physical + Corrosion; Bleed drains hp_ratio of max HP per second', explains: /^Death deals Physical damage and .*Corrosion damage/,
  },
  'talent:Bleed': { covers: (r,n) => isExhaustedFlame(r) ? exhaustedFlameNative(r,n) : sig(r, 'Bleed', ['hp_ratio']), ability: r => isExhaustedFlame(r) ? null : { kind: 'bleed', params: r => ({ ratio: r.talents.bb['Bleed.hp_ratio'] }) },
    note: 'loses hp_ratio of max HP per second' },
  'ability:Enemies prioritize attacking this unit, unit will deplete Life Points upon dying': {
    covers: r => sig(r, 'Dead', ['value']) && r.talents.bb['Dead.value'] < 0,
    ability: { kind: 'almot', params: r => ({ life: r.talents.bb['Dead.value'] }) },
    note: 'does not count as defeated; removes |Dead.value| Life Points on death', nativeClaim: () => ({ active: 1 }),
    explains: /^Enemies prioritize attacking this unit/,
  },
  'talent:Dead': { covers: r => sig(r, 'Dead', ['value']), note: 'death life loss is attached by the handbook-line feature' },
  'ability:Does not count towards the defeated enemies counter': { covers: r => r.abilities.some(a => a.text === 'Does not count towards the defeated enemies counter'), note: 'normalization excludes these records before scheduled and direct-spawn totals are computed' },
  'ability:More likely to be attacked by allied units': {
    covers: r => r.stats.tauntLevel === 1,
    note: 'source base taunt level +1 participates in ordinary target priority; does not override blockers or explicit skill priority' },
  'ability:Can only be blocked by units with at least 3 Block, and deals Physical damage by colliding with player\'s units': {
    covers: r => sig(r, 'Crash', ['atk_scale']) && r.talents.bb['Crash.atk_scale'] > 0,
    ability: { kind: 'crash', params: r => ({ scale: r.talents.bb['Crash.atk_scale'], block: 3 }) },
    note: 'block weight 3; the first blocker takes ATK × Crash.atk_scale', explains: /^Can only be blocked by units with at least 3 Block, and deals Physical damage by colliding/,
  },
  'talent:Crash': { covers: (r, n) => isDireswine(r) ? direswineNative(r, n) : sig(r, 'Crash', ['atk_scale']), note: 'collision damage is attached by the handbook-line feature, or by the Direswine rush' },
  'talent:DeathRattle': { covers: (r,n) => isFamigliaLimo(r)?famigliaLimoNative(r,n):isFamigliaBasic(r)?famigliaBasicNative(r,n):sig(r, 'DeathRattle', ['enemy_key']) && /^enemy_[a-z0-9_]+$/.test(r.talents.bbStr['DeathRattle.enemy_key']??''),
    ability: r=>isFamigliaLimo(r)?FAMIGLIA_LIMO_DEATH:isFamigliaBasic(r)?FAMIGLIA_BASIC_FEATURES['talent:DeathRattle'].ability:({ kind: 'deathSpawn', params: r => ({ key: r.talents.bbStr['DeathRattle.enemy_key'], cnt: 1 }) }),
    dependsOn: r => isFamigliaLimo(r)?[famigliaLimoChild(r)]:[r.talents.bbStr['DeathRattle.enemy_key']].filter(Boolean),
    nativeClaim:(p,n)=>n.enemy_1281_sgcar||n.enemy_1281_sgcar_2?{active:1}:FAMIGLIA_BASIC_FEATURES['talent:DeathRattle'].nativeClaim(p,n),note: 'source-gated death SP or named crew spawn', explains:(value,r)=>isFamigliaLimo(r)?famigliaLimoExplains(value,r):isFamigliaBasic(r)?FAMIGLIA_BASIC_FEATURES['talent:DeathRattle'].explains(value,r):/will continue battle after the vehicle is destroyed$/.test(value) },
  'talent:Drown': { covers: r => sig(r, 'Drown', ['damage']) && r.abilities.some(a => /^Quickly loses HP while under the effects of 'Erosion'$/.test(a.text)),
    ability: { kind: 'drown', params: r => ({ damage: r.talents.bb['Drown.damage'] }) },
    note: 'takes Drown.damage True damage per second while Erosion is active', explains: /^Quickly loses HP while under the effects of 'Erosion'$/ },
  'skill:stuncombat': { covers: (r, nat) => crusherPrefab(r) ? isDefenseCrusher(r, nat)
    : r.skills.some(s => s.prefabKey === 'stuncombat' && s.spCost === 3 && s.bb.stun > 0),
    ability: r => crusherPrefab(r)
      ? { kind: 'chargedMeleeStun', params: r => ({ duration: r.skills[0].bb.stun,
        cooldown: r.skills[0].cooldown, initialCooldown: r.skills[0].initCooldown }) }
      : { kind: 'stunAttack', params: r => ({ every: 3, duration: r.skills[0].bb.stun }) },
    note: 'reviewed stun target shape; Crushers charge two ordinary attacks and retain readiness during silence', nativeClaim: () => ({ wrappers: 1 }),
    explains: /^(?:<\$ba\.stun>Stuns<\/> ?(?:friendly|allied) units? after several attacks|After two attacks, the next attack <\$ba\.stun>Stuns<\/> its target)$/ },
  'talent:MagicResistance': { covers: isRockbreaker,
    ability: { kind: 'blockedRes', params: r => ({ res: r.talents.bb['MagicResistance.magic_resistance'] }) },
    note: 'flat RES bonus while blocked; removed synchronously on release',
    explains: /^Gains (?:greatly )?increased RES when blocked$/ },
  // Punisher: every third attack stuns allies in the target's area; on death it is reborn as its reviewed child.
  // Lost Colossus shares the key: it dispatches to its own contract (enemy-phantom-midboss-features.js).
  'skill:StunAttack': { covers: (r, nat) => isLostColossus(r) ? lostColossusNative(r, nat) : isPunisherStunAttack(r, nat),
    ability: r => isLostColossus(r) ? LOST_COLOSSUS_STUN_ATTACK : { kind: 'stunAttack', params: r => ({ every: 3, duration: r.skills[0].bb.stun }) },
    note: 'Punisher: every third attack stuns the target area; Lost Colossus: a stunning rock every 13 s', nativeClaim: () => ({ wrappers: 1 }),
    explains: (text, r) => isLostColossus(r) ? LOST_COLOSSUS_EXPLAINS(text) : /^After several attacks, <\$ba\.stun>Stuns<\/> friendly units in an area\.$/.test(text) },
  // The Nethersea Spewers' Attack (max_target) is covered by their contract (enemy-nethersea-features.js).
  'talent:Attack': { covers: (r, n) => isWealth(r) ? wealthNative(r, n) : isBloodLordTwo(r)?bloodLordTwoNative(r,n):isSpewer(r)?netherseaNative(r,n):isFlayer(r)?flayerNative(r,n):r.prefabKey==='enemy_1245_ltseal' ? crimsonFormationNative(r,n) : isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan' || (
      ((sig(r, 'Attack', ['enemy_key'])
        || sig(r, 'Attack', ['attack@projectile_delay_time', 'attack@projectile_radius', 'delay', 'enemy_key']))
        && r.abilities.some(a => /^Will be reborn as a <[^>]+> after falling in battle for the first time$/.test(a.text)))
      || (sig(r, 'Attack', ['atk', 'attack@ranged_atk_scale', 'hp_ratio', 'max_stack_cnt', 'range_radius']) && r.abilities.some(a => a.text.startsWith('Recovers a portion of HP')))),
    // Attack is also a descriptive group on unrelated families. Only its
    // reviewed enemy-key form owns a child-spawning component.
    ability: r => isWealth(r) || isBloodLordTwo(r)?null:isFlayer(r)?FLAYER_DEPARTURE_ABILITY:r.talents.bbStr['Attack.enemy_key'] ? { kind: 'deathSpawn', params: r => ({ key: r.talents.bbStr['Attack.enemy_key'], cnt: 1 }) } : null,
    note: 'reborn as its reviewed child on death', dependsOn: r => [r.talents.bbStr['Attack.enemy_key']].filter(Boolean),
    explains: (text, r) => isSpewer(r) ? NETHERSEA_EXPLAINS(text, r) : /^Will be reborn as a <[^>]+> after falling in battle for the first time$/.test(text) },
  // Technical Scout: reveals camouflaged/stealthed Operators to enemies within the detection area.
  'talent:antiinvi': { covers: r => sig(r, 'antiinvi', ['range_radius'])
      && r.abilities.some(a => a.text === 'Reveals <$ba.invisible>invisible</> allied units in its surroundings'),
    ability: { kind: 'revealCamouflage', params: r => ({ range: r.talents.bb['antiinvi.range_radius'] }) },
    note: 'reveals Operators within range to all enemy ranged attacks',
    explains: /^Reveals <\$ba\.invisible>invisible<\/> allied units in its surroundings$/ },
  // Senior Caster: the normal ranged attack also splashes the primary target's four cardinal neighbours.
  'ability:Deals area damage to Operators on the four cardinal tiles next to the primary target.': {
    covers: r => r.applyWay === 'RANGED' && r.stats.rangeRadius > 0
      && r.abilities.some(a => a.text === 'Deals area damage to Operators on the four cardinal tiles next to the primary target.'),
    ability: { kind: 'cardinalSplash', params: () => ({}) }, note: 'normal attack splashes the four cardinal neighbours of its target' },
  // The level's route places these enemies on the field; the record needs nothing more.
  'ability:Able to land directly onto the battlefield.': { covers: () => true, note: 'the stage route starts at its landing tile' },
  'ability:Can appear in the battlefield': { covers: () => true, note: 'the stage route starts on the field' },
  // "Has a chance to dodge Physical attacks when not blocked": Physical dodge `prob` while unblocked.
  'talent:Evade': { covers: r => sig(r, 'Evade', ['prob']) && r.abilities.some(a => a.text === 'Has a chance to dodge Physical attacks when not blocked'),
    ability: { kind: 'dodgeUnblocked', params: r => ({ prob: r.talents.bb['Evade.prob'] }) }, note: 'Physical dodge prob while unblocked',
    explains: /^Has a chance to dodge Physical attacks when not blocked$/ },
  // 持续损失生命: `damage` HP lost every second (PRTS "自身每秒损失生命值").
  'talent:periodic_damage': { covers: r => sig(r, 'periodic_damage', ['damage']), ability: { kind: 'periodicLoss', params: r => ({ amount: r.talents.bb['periodic_damage.damage'] }) },
    stageMultipliers: { 'periodic_damage.damage': value => Number.isFinite(value) && value >= 0 },
    note: 'loses damage HP every second', explains: /^(Will gradually lose HP over time)$/ },
  // 折射 (ba.refraction): RES +magic_resistance while not silenced.
  ...family(['refracting'], ['magic_resistance'], g => ({ kind: 'refraction', params: r => ({ res: r.talents.bb[`${g}.magic_resistance`] }) }),
    r => r.abilities.some(a => a.text.includes('<$ba.refraction>')) || !r.abilities.some(a => a.text.includes('<$ba.refraction>')), 'RES +magic_resistance while not silenced', null, /^<\$ba\.refraction>Refraction<\/>$/),
  // "Gains significantly increased ATK when HP is under 50%": ATK +atk once HP first drops below half.
  'talent:checker': { covers: axeDamageRamp, note: 'Reset damage stacks after four seconds outside attack/combat state.' },
  'talent:atkup': {
    covers: (r, nat) => {
      if (isHuiMingFury(r)) return plainHuiMingNative(r, nat);
      if (isIcefieldBerserker(r)) return icefieldBerserkerNative(r, nat);
      if (fanaticNative(r, nat)) return true;
      if (axeDamageRamp(r, nat)) return true;
      if (sig(r, 'atkup', ['atk_scale'])) return r.abilities.some(a => /^Attack power increases( greatly)? when attacking <\$ba\.frozen>Frozen<\/> targets$/.test(a.text));
      if (sig(r, 'atkup', ['atk']) || sig(r, 'atkup', ['atk', 'hp_ratio'])) return r.abilities.some(a => /under 50%/.test(a.text) && /ATK/.test(a.text));
      return false;
    },
    ability: r => isHuiMingFury(r) ? null : isIcefieldBerserker(r) ? { kind: 'atkup', params: r => ({ scale: r.talents.bb['atkup.enemy_krgbsk_t[frozen].atk_scale'] }) }
      : /^enemy_1059_buster(?:_2)?$/.test(r.prefabKey) ? { kind: 'buildingAttack', params: r => ({ scale: r.talents.bb['atkup.atk_scale'] }) }
      : r.prefabKey === 'enemy_2005_axetro' ? axeRampAbility : { kind: 'atkup', params: r => sig(r, 'atkup', ['atk_scale'])
      ? { scale: r.talents.bb['atkup.atk_scale'] }
      : { ratio: r.talents.bb['atkup.hp_ratio'] ?? 0.5, atkPct: r.talents.bb['atkup.atk'] } },
    // 6-9 Challenge: ebuff_talent_blackb_mul atkup.atk_scale x1.667; the atkup/buildingAttack params read it.
    stageMultipliers: { 'atkup.atk_scale': v => Number.isFinite(v) && v > 0 },
    note: 'Reviewed damage stacks with combat-state reset, ATK ×atk_scale against Frozen, or +atk below the hp_ratio threshold',
    explains: text => text === AXE_DESCRIPTION || text === HUI_MING_FURY_DESCRIPTION || /^A berserker of the icefields whose attack power (greatly )?increases when attacking <\$ba\.frozen>Frozen<\/> targets$/.test(text)
      || /^Attack power increases( greatly)? when attacking <\$ba\.frozen>Frozen<\/> targets$/.test(text)
      || /^Gains significantly increased ATK when HP is under 50%$/.test(text) },

  // Dublinn Flying Soldier: low-altitude hovering and its native recovery animation.
  'ability:<$ba.float>Low-Altitude Hovering</>': { covers: (r, n) => dublinnHoverNative(r, n) || lostHovercraftNative(r, n),
    ability: { kind: 'hover', params: r => ({ dropOnControl: true, fallStun: r.prefabKey === 'enemy_2070_skzfbx' ? 0 : .5,
      passiveAir: r.prefabKey === 'enemy_2070_skzfbx', groundSpeed: r.prefabKey === 'enemy_2070_skzfbx' ? r.talents.bb['1.move_speed'] : 0,
      groundVisual: hoverGroundVisual(r) }) },
    note: 'Reviewed Dublinn hovering state: airborne targeting on a ground route, unblockable and displacement-immune until a disabling control; then permanently grounded melee with half-second fall stun. Native attack/recovery animation timing remains uncertified.',
    explains: /^<\$ba\.float>Low-Altitude Hovering<\/>$/ },
  'skill:RecoverAnim': { covers: (r, n) => dublinnHoverNative(r, n) || lostHovercraftNative(r, n),
    nativeClaim: p => ({ wrappers: 1, active: p.rootName === 'enemy_2070_skzfbx' ? 3 : 1 }), note: 'Source one-shot ground recovery has no gameplay actions; native animation timing remains uncertified.' },
  // Worry-Free Cargo Helper: flies and self-destructs on a nearby operator.
  'skill:Boom': { covers: r => r.skills.some(s => s.prefabKey === 'Boom')
      && r.abilities.some(a => a.text === 'Self-destructs immediately when there is an Operator nearby, dealing a large amount of Arts damage to surrounding units'),
    ability: { kind: 'suicideBoom', params: () => ({}) }, nativeClaim: () => ({ wrappers: 1, active: 1 }),
    note: 'flying suicide bomber', explains: text => text === 'Flying unit.'
      || text === 'Self-destructs immediately when there is an Operator nearby, dealing a large amount of Arts damage to surrounding units' },
  // Dublinn Companion Guard / Shadowblade: the paired field and haste.
  'talent:traitAbility': { covers: r => sig(r, 'traitAbility', ['attack_speed', 'range_radius', 'taunt_level'])
      || sig(r, 'traitAbility', ['base_attack_time']),
    ability: { kind: 'companion', params: r => sig(r, 'traitAbility', ['attack_speed', 'range_radius', 'taunt_level'])
      ? { mode: 'guard', aspd: r.talents.bb['traitAbility.attack_speed'], range: r.talents.bb['traitAbility.range_radius'] }
      : { mode: 'shadow', bat: r.talents.bb['traitAbility.base_attack_time'] } },
    note: 'paired ASPD field and Shadowblade haste',
    explains: text => /^When a <Dublinn (?:Elite )?Companion Shadowblade> is nearby, activates a field that reduces nearby allied units' ASPD$/.test(text)
      || /^When a <Dublinn (?:Elite )?Companion Guard> is nearby, significantly increases ASPD$/.test(text) },
  'ability:More likely to get attacked by your units': { covers: r => r.abilities.some(a => a.text === 'More likely to get attacked by your units'),
    ability: { kind: 'tauntEnemy', params: () => ({ taunt: 1 }) }, note: 'higher enemy taunt', explains: /^More likely to get attacked by your units$/ },
  // Purifying Flame: Arts hit that adds Burn and Weakens the target.
  'talent:Weaken': { covers: r => sig(r, 'Weaken', ['atk', 'duration']),
    stageMultipliers: { 'Weaken.atk': value => Number.isFinite(value) && value >= -1 && value <= 0 },
    ability: { kind: 'purifyingFlame', params: r => ({ atk: r.talents.bb['Weaken.atk'], duration: r.talents.bb['Weaken.duration'],
      ratio: r.talents.bb['epdamage.attack@ep_damage_ratio'] ?? 1 }) },
    note: 'Burn and ATK weakening on hit', explains: /^Controls <Purifying Flames>/ },
  // Dublinn Evocator: summons the Purifying Flames.
  'skill:SummonFireBall': { covers: r => r.skills.some(s => s.prefabKey === 'SummonFireBall'),
    ability: { kind: 'periodicSpawn', params: r => ({ key: r.skills[0].bbStr.enemy_key, count: r.skills[0].bb.cnt, cooldown: r.skills[0].cooldown, init: r.skills[0].initCooldown }) },
    nativeClaim: () => ({ wrappers: 2 }), dependsOn: r => [r.skills[0].bbStr.enemy_key], note: 'summons one Purifying Flame at a time',
    explains: /^Controls <Purifying Flames> that move along the ground/ },
  'ability:Periodically summons 1 <Confused Maintenance Helper>': { covers: r => r.abilities.some(a => a.text === 'Periodically summons 1 <Confused Maintenance Helper>'),
    ability: { kind: 'periodicSpawn', params: r => ({ key: r.skills[0]?.bbStr?.enemy_key ?? 'enemy_10073_mpcar', count: 1, cooldown: r.skills[0]?.cooldown ?? 5, init: r.skills[0]?.initCooldown ?? 3 }) },
    dependsOn:r=>[r.skills[0]?.bbStr?.enemy_key??'enemy_10073_mpcar'],
    nativeClaim: () => ({ wrappers: 1 }), note: 'one confused helper every cooldown', explains: /^Periodically summons 1 <Confused Maintenance Helper>$/ },
  'skill:SummonFireBall2': { covers: r => r.skills.some(s => s.prefabKey === 'SummonFireBall2'), note: 'second reviewed summon timer' },
  // Tombkeeper Grotesque: the first lethal hit turns it into a stone statue, then it revives airborne.
  'talent:stone': { covers: r => sig(r, 'stone', ['def', 'duration', 'magic_resistance'])
      && r.abilities.some(a => a.text === 'After first defeat, temporarily transforms into a stone statue with extremely high DEF, then revives as an aerial unit'),
    ability: { kind: 'stoneRevive', params: r => ({ def: r.talents.bb['stone.def'], res: r.talents.bb['stone.magic_resistance'], duration: r.talents.bb['stone.duration'] }) },
    nativeClaim: () => ({ active: 1 }), note: 'first lethal hit becomes a stone statue, then an airborne revive',
    explains: /^After first defeat, temporarily transforms into a stone statue with extremely high DEF, then revives as an aerial unit$/ },
  // Dublinn Flamerazer: a 10.6 s burning aura every 6 s, and a death blast that also kills other Flamerazers.
  'skill:DeadBoom': { covers: r => r.skills.some(s => s.prefabKey === 'DeadBoom'),
    note: 'death blast driven by the Flamerazer skill', explains: /^Upon death, explodes and deals Arts damage, knocking down nearby Tattered Pillars and instantly defeating other <Dublinn Flamerazers>$/ },
  // Companion Guards also carry dormant Flame database rows. Their pinned
  // prefabs have no Flame wrapper: a skill's name alone must not attach a kit.
  'skill:Flame': { covers: flameRecord, matchesRecord: flameRecord,
    ability: r => dormantCompanionFlame(r) ? null : { kind: 'flamerazer', params: r => ({ duration: r.skills[0].bb['duspfr_flame[cd].duration'], interval: r.skills[0].bb['duspfr_flame[cd].interval'],
      hitInterval: r.skills[0].bb.hit_interval, scale: r.skills[0].bb.atk_scale, ep: r.skills[0].bb.ep_damage_ratio, deathScale: r.skills[1]?.bb.atk_scale ?? 1 }) },
    nativeClaim: p => String(p.rootName ?? p.key ?? p.prefabKey ?? '').includes('duspfr') ? { wrappers: 2 } : {}, note: 'burning aura and death blast',
    explains: text => text === 'Continuously deals Arts damage and <$ba.dt.burning>Burn damage</> for the skill duration'
      || text === 'Upon death, explodes and deals Arts damage, knocking down nearby Tattered Pillars and instantly defeating other <Dublinn Flamerazers>' },
  // Prototype Auto Meal Distributor: summons one maintenance helper every few seconds.
  'ability:Periodically summons 1 <Rampaging Maintenance Helper>': { covers: r => r.abilities.some(a => /^Periodically summons 1 <(Rampaging|Confused) Maintenance Helper>$/.test(a.text)),
    ability: { kind: 'periodicSpawn', params: r => ({ key: r.skills[0]?.bbStr?.enemy_key ?? 'enemy_10073_mpcar_2', count: 1, cooldown: r.skills[0]?.cooldown ?? 5, init: r.skills[0]?.initCooldown ?? 3 }) },
    dependsOn:r=>[r.skills[0]?.bbStr?.enemy_key??'enemy_10073_mpcar_2'],
    nativeClaim: () => ({ wrappers: 1 }), note: 'one helper every cooldown', explains: /^Periodically summons 1 <(Rampaging|Confused) Maintenance Helper>$/ },
  'skill:Spawn': { covers: r => r.skills.some(s => s.prefabKey === 'Spawn'), note: 'native Spawn skill consumed by periodicSpawn' },
  // Bloodborn Spawn: Arts damage scaled by the target's blocking count, and a Blood Amber death spawn.
  'talent:DamageUp': { covers: r => sig(r, 'DamageUp', ['add_on', 'scale_ratio'])
      && r.abilities.some(a => a.text.startsWith('Deals Arts damage and gains increased ATK depending on the number of units the target is blocking.')),
    stageOverrides: { 'DamageUp.scale_ratio': v => Number.isFinite(v) && v >= 0 },
    ability: { kind: 'blockDamageUp', params: r => ({ ratio: r.talents.bb['DamageUp.scale_ratio'], addOn: r.talents.bb['DamageUp.add_on'] }) },
    note: 'Arts attacks scale with the target block count', explains: /^Deals Arts damage and gains increased ATK depending on the number of units the target is blocking\.$/ },
  'ability:Recovers a portion of HP and gains increased ATK when either enemy or friendly units are defeated within range (can stack).': {
    covers: r => r.abilities.some(a => a.text === 'Recovers a portion of HP and gains increased ATK when either enemy or friendly units are defeated within range (can stack).'),
    note: 'kill-stack healing/ATK handled by the flayer kit',
    explains: /^Recovers a portion of HP and gains increased ATK when either enemy or friendly units are defeated within range \(can stack\)\.$/ },
  'ability:Leaves behind 2 <Blood Amber> when defeated.': {
    covers: r => r.abilities.some(a => a.text === 'Leaves behind 2 <Blood Amber> when defeated.'),
    note: 'two Blood Amber on death', explains: /^Leaves behind 2 <Blood Amber> when defeated\.$/ },
  'ability:More likely to be attacked by friendly units.': {
    covers: r => r.abilities.some(a => a.text === 'More likely to be attacked by friendly units.'),
    note: 'tauntLevel in the record', explains: /^More likely to be attacked by friendly units\.$/ },
  'ability:Upon receiving damage, reduces the ASPD of the attacker.': {
    covers: r => r.abilities.some(a => a.text === 'Upon receiving damage, reduces the ASPD of the attacker.'),
    note: 'boneguard retaliation handled by the boneguard kit',
    explains: /^Upon receiving damage, reduces the ASPD of the attacker\.$/ },
  'ability:Prevents <Anti-Witchcraft Repositionable Bombs> from moving when nearby.': {
    covers: r => r.abilities.some(a => a.text === 'Prevents <Anti-Witchcraft Repositionable Bombs> from moving when nearby.'),
    note: 'the bomb stop is talent:BmbcarBuff (enemy-bomb-features.js)', explains: /^Prevents <Anti-Witchcraft Repositionable Bombs> from moving when nearby\.$/ },
  'talent:Summon': { covers: r => (sig(r, 'Summon', ['cnt', 'enemy_key']) || sig(r, 'Summon', ['attack_speed', 'cnt', 'duration', 'enemy_key']))
      && r.abilities.some(a => a.text === 'Leaves behind <Blood Amber> when defeated.' || a.text === 'Leaves behind 2 <Blood Amber> when defeated.'),
    ability: { kind: 'deathSpawn', params: r => ({ key: r.talents.bbStr['Summon.enemy_key'], cnt: r.talents.bb['Summon.cnt'] }) },
    note: 'leaves the reviewed child on death', dependsOn: r => [r.talents.bbStr['Summon.enemy_key']].filter(Boolean),
    explains: /^Leaves behind <Blood Amber> when defeated\.$/ },
  'talent:Passive': { matchesRecord: r => isFatherAgenir(r)||isFamigliaSilencer(r)||isAssaultPowerArmor(r)||isBombCart(r)
      || sig(r, 'Passive', ['damage_resistance', 'hp_ratio']) || sig(r, 'Passive', ['magic_max_count', 'phy_max_count']),
    covers: (r, n) => isBombCart(r) ? bombCartNative(r, n) : fatherAgenirNative(r,n)||famigliaSilencerNative(r,n)||assaultPowerArmorNative(r, n) || (sig(r, 'Passive', ['damage_resistance', 'hp_ratio'])
      && r.abilities.some(a => a.text === 'When affected by the pulse of a Bloodcalling Altar, will be reborn as a Bloodborn Spawn at the altar.'))
      || (sig(r, 'Passive', ['magic_max_count', 'phy_max_count'])
        && r.abilities.some(a => a.text === 'Does not initially attack; transforms into different forms when certain conditions are met')),
    ability: r => isFatherAgenir(r)||isFamigliaSilencer(r)||isBombCart(r)?null:isAssaultPowerArmor(r) ? ASSAULT_POWER_ARMOR_ABILITY : { kind: 'decodeBasis', params: r => sig(r, 'Passive', ['magic_max_count', 'phy_max_count']) ? {
      fuchou: { hp: r.talents.bb['Mode_Fuchou_Passive.max_hp'], atk: r.talents.bb['Mode_Fuchou_Passive.atk'], def: r.talents.bb['Mode_Fuchou_Passive.def'],
        res: r.talents.bb['Mode_Fuchou_Passive.magic_resistance'], move: r.talents.bb['Mode_Fuchou_Passive.move_speed'], bat: r.talents.bb['Mode_Fuchou_Passive.base_attack_time'] },
      youling: { hp: r.talents.bb['Mode_Youling_Passive.max_hp'], atk: r.talents.bb['Mode_Youling_Passive.atk'], def: r.talents.bb['Mode_Youling_Passive.def'],
        res: r.talents.bb['Mode_Youling_Passive.magic_resistance'], move: r.talents.bb['Mode_Youling_Passive.move_speed'], bat: r.talents.bb['Mode_Youling_Passive.base_attack_time'] },
      shushi: { hp: r.talents.bb['Mode_Shushi_Passive.max_hp'], atk: r.talents.bb['Mode_Shushi_Passive.atk'], def: r.talents.bb['Mode_Shushi_Passive.def'],
        res: r.talents.bb['Mode_Shushi_Passive.magic_resistance'], move: r.talents.bb['Mode_Shushi_Passive.move_speed'], bat: r.talents.bb['Mode_Shushi_Passive.base_attack_time'] },
    } : {} },
    note: 'Reviewed conditional stat polling, Assault Power Armor modes, inert Blood Amber, or Decode Basis modes', nativeClaim: (_p,n) => n.enemy_1284_sgprst||n.enemy_1283_sgkill||n.enemy_1283_sgkill_2||n.enemy_1369_bmbcar1?{}:({ active: 1 }),
    explains: (text, r) => isAssaultPowerArmor(r) && text === 'Attacks 4 enemies simultaneously'
      || /^When affected by the pulse of a Bloodcalling Altar, will be reborn as a Bloodborn Spawn at the altar\.$/.test(text)
      || text === 'Does not initially attack; transforms into different forms when certain conditions are met'
      || text === 'Transforms into different forms once it has taken 4 Physical attacks, 4 Arts attacks, or if it is blocked' },
  'ability:Deals long-ranged attacks that explode after a delay, inflicting Physical damage in an area.': {
    covers: r => r.abilities.some(a => a.text === 'Deals long-ranged attacks that explode after a delay, inflicting Physical damage in an area.'),
    ability: { kind: 'bombard', params: r => ({ delay: r.talents.bb['Attack.delay'] ?? 1, radius: r.talents.bb['Attack.attack@projectile_radius'] ?? 1.1 }) },
    note: 'delayed projectile explosion', explains: /^Deals long-ranged attacks that explode after a delay, inflicting Physical damage in an area\.$/ },
  // Ursus Civilian: spared at the objective, but costs a life when killed; not counted as defeated.
  'ability:Does not deplete Life Points when spared, but will deplete a Life Point upon dying': {
    covers: r => r.abilities.some(a => a.text === 'Does not deplete Life Points when spared, but will deplete a Life Point upon dying'),
    unitProperties: { side: 'neutral' },
    ability: { kind: 'sparedCivilian', params: r => ({ value: r.talents.bb['dead.value'] ?? -1 }) },
    note: 'no life loss when spared; one life on death; not counted', nativeClaim: () => ({ active: 1 }),
    explains: text => text === 'Does not deplete Life Points when spared, but will deplete a Life Point upon dying'
      || text === 'Does not count towards the defeated enemies counter' },
  'talent:dead': { covers: r => sig(r, 'dead', ['value']),
    stageOverrides: { 'dead.value': v => Number.isSafeInteger(v) && v <= 0 },
    note: 'the spared civilian life value' },
  // The same source talent key has distinct reviewed HP-checker programs.
  'talent:Rage': { covers: (r, n) => wakerRageNative(r, n) || sig(r, 'Rage', ['attack_speed', 'move_speed'])
      && r.abilities.some(a => a.text.startsWith('When HP drops to 50%, ASPD and Movement Speed are greatly increased')),
    stageMultipliers: { 'Rage.duration': value => Number.isFinite(value) && value > 0 && value <= 3600 },
    ability: r => r.talents.groups.Rage.includes('duration')
      ? { kind: 'oneShotHpBuff', params: r => ({ threshold: 1, duration: r.talents.bb['Rage.duration'],
        aspd: r.talents.bb['Rage.attack_speed'], move: r.talents.bb['Rage.move_speed'], silenceable: true }) }
      : { kind: 'steamRage', params: r => ({ aspd: r.talents.bb['Rage.attack_speed'], move: r.talents.bb['Rage.move_speed'] }) },
    note: 'Steam Tank: half-HP permanent boost/control immunity. Waker-Uppers: once below full HP, 30-second ASPD/movement buff; no added control immunity.',
    explains: /^(?:When HP drops to 50%, ASPD and Movement Speed are greatly increased, and becomes immune to most control effects\.|Upon taking damage for the first time, gains significantly increased ASPD and Movement Speed for a period of time)$/ },
  // Sarkaz Royal Court Caster: Necrosis on normal attacks, plus the DeathEye lock-on cast.
  'talent:empty': { covers: r => sig(r, 'empty', ['attack@ep_damage_ratio']),
    ability: { kind: 'elementOnHit', params: r => ({ element: 'apoptosis', ratio: r.talents.bb['empty.attack@ep_damage_ratio'] }) },
    note: 'Necrosis on every normal attack', explains: /^Attacks deal additional <\$ba\.dt\.apoptosis>Necrosis damage<\/>$/ },
  'skill:DeathEye': { covers: r => r.skills.some(s => s.prefabKey === 'DeathEye')
      && r.abilities.some(a => a.text === 'Locks on to your units, dealing continuous Arts damage, and causing area <$ba.dt.apoptosis>Necrosis damage</> when casting is complete'),
    ability: { kind: 'deathEye', params: r => ({ cooldown: r.skills[0].cooldown, init: r.skills[0].initCooldown, duration: r.skills[0].bb.hit_duration,
      scale: r.skills[0].bb.atk_scale, ep: r.skills[0].bb.ep_damage_ratio }) },
    nativeClaim: () => ({ wrappers: 1 }), note: 'lock-on Arts ticks then an area Necrosis burst',
    explains: /^Locks on to your units, dealing continuous Arts damage, and causing area <\$ba\.dt\.apoptosis>Necrosis damage<\/> when casting is complete$/ },
  // Dublinn Phalanx: DEF scales with the number of other Phalanx units on the field.
  'talent:auraDefup': { covers: r => sig(r, 'auraDefup', ['def'])
      && r.abilities.some(a => /^When other Phalanx (Infantry|Commanders) are nearby, DEF increases \(stacks\)$/.test(a.text)),
    ability: { kind: 'phalanxAura', params: r => ({ def: r.talents.bb['auraDefup.def'] }) },
    note: 'DEF +def per other Phalanx unit', explains: /^When other Phalanx (Infantry|Commanders) are nearby, DEF increases \(stacks\)$/ },
  // Infused Soul Husk: pick up Soul Maelstroms, then spend one on an orbiting damaging orb.
  'skill:summonFireball': { covers: r => r.skills.some(s => s.prefabKey === 'summonFireball')
      && r.abilities.some(a => a.text === 'Can pick up and retain up to 3 Soul Maelstroms.'),
    ability: { kind: 'soulHusk', params: r => ({ cooldown: r.skills[0].cooldown, scale: r.skills[0].bb.atk_scale }) },
    nativeClaim: () => ({ wrappers: 1, active: 1 }), note: 'soul pickup and a five-tick orbiting orb',
    explains: text => text === 'Can pick up and retain up to 3 Soul Maelstroms.'
      || text === 'When carrying a Soul Maelstrom, expends Soul Maelstrom to summon an orbiting soul orb that deals heavy Arts damage to your units that collide into it.' },
  // Focused Soul Remnant: pick up Soul Maelstroms, then fire a line of Arts damage.
  'skill:Laser': { covers: r => r.skills.some(s => s.prefabKey === 'Laser')
      && r.abilities.some(a => a.text === 'Attacks deal Arts damage. Can pick up and retain up to 3 Soul Maelstroms.'),
    ability: { kind: 'soulRemnant', params: r => ({ cooldown: r.skills[0].cooldown, scale: r.skills[0].bb.atk_scale, ladder: r.skills[0].bb.atk_ladder }) },
    nativeClaim: () => ({ wrappers: 1, active: 1 }), note: 'soul pickup and a three-tick line attack',
    explains: text => text === 'Attacks deal Arts damage. Can pick up and retain up to 3 Soul Maelstroms.'
      || text === 'When carrying a Soul Maelstrom, expends all Soul Maelstroms to deal continuous Arts damage to the target and all your units in a line.' },
  // Rot Eater: scales with the defeated count and emits a pollution aura.
  'talent:PollutedArea': { covers: rotEaterNative,
    stageOverrides: { 'PollutedArea.guaranteed_percentage': value => value === 1 },
    stageMultipliers: {'PollutedArea.Polluted_damage_low':corruptionDamageValue,'PollutedArea.Polluted_damage_high':corruptionDamageValue},
    ability: { kind: 'rotEater', params: r => ({ low: r.talents.bb['PollutedArea.Polluted_damage_low'], high: r.talents.bb['PollutedArea.Polluted_damage_high'],
      radius: r.talents.bb['PollutedArea.range_Radius'], guaranteed: r.talents.bb['PollutedArea.guaranteed_percentage'], max: r.talents.bb['PollutedArea.max_percentage'] }) },
    note: 'defeated-count stat scaling and a pollution aura',
    explains: text => text === 'The more enemies defeated, the higher its HP, ATK, and DEF when spawned from the Twigs That Crave'
      || text === 'Releases Corruption, causing your nearby units to continuously lose HP' },
  ...CHIMERA_ENEMY_FEATURES,
  // Caustic Originium Slug: death blast + pollution, and a storm-strength boost when consumed.
  'talent:Boom': { covers: (r,n) => isRadioactiveSlug(r)?radioactiveNative(r,n):isExhaustedFlame(r) ? exhaustedFlameNative(r,n) : isFlamecaller(r) ? flamecallerNative(r,n) : (sig(r, 'Boom', ['atk_scale'])
      && r.abilities.some(a => a.text === 'Upon death, deals Physical damage in an area and causes Originium pollution.'))
      || sig(r, 'Boom', ['atk_scale', 'ep_damage_ratio']),
    ability: r => isRadioactiveSlug(r)?RADIOACTIVE_FEATURES['talent:Boom'].ability:isExhaustedFlame(r) ? EXHAUSTED_FLAME_ABILITY : isFlamecaller(r) ? FLAMECALLER_ABILITY : null,
    stageAdditions: RADIOACTIVE_FEATURES['talent:Boom'].stageAdditions,
    nativeClaim: (_p,n) => n.enemy_1294_duchns ? {active:2} : {},
    note: 'death blast is attached by the handbook-line feature',
    note: 'death blast, pollution and a storm boost when consumed',
    explains: text => RADIOACTIVE_FEATURES['talent:Boom'].explains(text)||FLAMECALLER_TEXT.includes(text) || text === 'Upon death, deals Physical damage in an area and causes Originium pollution.'
      || text === 'Increases the strength of an Active Originium Storm when consumed by it.' },
  'talent:DetectStorm': { covers: r => sig(r, 'DetectStorm', ['range_radius']), note: 'the slug detects the storm' },
  // Chalice of Regret: shares a fraction of nearby non-flying enemies' damage.
  'talent:takeDmg': { covers: r => sig(r, 'takeDmg', ['damage_scale', 'range_radius'])
      && r.abilities.some(a => a.text === 'Shares a fraction of the damage taken by non-aerial enemies around itself.'),
    ability: { kind: 'damageShare', params: r => ({ scale: r.talents.bb['takeDmg.damage_scale'], range: r.talents.bb['takeDmg.range_radius'] }) },
    note: 'takes a fraction of nearby non-flying enemies damage', explains: /^Shares a fraction of the damage taken by non-aerial enemies around itself\.$/ },
  // Altar Keeper: unblockable, slowed when hit, picks up a Beacon and drops it on death.
  'talent:ModeCtrl': { covers: r => sig(r, 'ModeCtrl', ['mode_1', 'move_speed', 'move_speed_duration'])
      && r.abilities.some(a => a.text === 'Unblockable and has reduced movement speed when taking damage.')
      && r.abilities.some(a => a.text === 'Picks up nearby Beacons if it is not carrying a Beacon, and drops them on death.'),
    ability: { kind: 'altarKeeper', params: r => ({ slow: r.talents.bb['ModeCtrl.move_speed'], duration: r.talents.bb['ModeCtrl.move_speed_duration'] }) },
    note: 'unblockable; slows when hit; carries one Beacon and drops it on death',
    explains: text => text === 'Unblockable and has reduced movement speed when taking damage.'
      || text === 'Picks up nearby Beacons if it is not carrying a Beacon, and drops them on death.' },
  'skill:GrabBegin': { covers: r => r.skills.some(s => s.prefabKey === 'GrabBegin'), nativeClaim: () => ({ wrappers: 4 }), note: 'PRTS scripted action' },
  'skill:GrabEnd': { covers: r => r.skills.some(s => s.prefabKey === 'GrabEnd'), note: 'PRTS scripted action' },
  'skill:Click': { covers: r => r.skills.some(s => s.prefabKey === 'Click'), note: 'PRTS scripted action' },
  'skill:Angry': { covers: r => r.skills.some(s => s.prefabKey === 'Angry'), note: 'PRTS scripted action' },
  // W: the C4 kit is already installed by KITS; the features document the two ability lines.
  'ability:Can use explosives to deal heavy Physical damage to allied units': {
    covers: r => r.abilities.some(a => a.text === 'Can use explosives to deal heavy Physical damage to allied units'),
    nativeClaim: () => ({ wrappers: 2 }), note: 'C4 kit',
    explains: /^Can use explosives to deal heavy Physical damage to allied units$/ },
  'ability:Uses more explosives when HP is under 50%': {
    covers: r => r.abilities.some(a => a.text === 'Uses more explosives when HP is under 50%'),
    note: 'two C4s below half HP', explains: /^Uses more explosives when HP is under 50%$/ },
  'skill:C4': { covers: r => r.skills.some(s => s.prefabKey === 'C4'), note: 'C4 skill' },
  // Artificer: charges the artillery, with the reviewed deathrattle child.
  'ability:Continuously charges up Londinium Secondary Defense Artillery; when interrupted, the Defense Artillery will lose a portion of its charge progress': {
    covers: (r, n) => isArtificer(r) ? artilleryChargerNative(r, n) : r.abilities.some(a => a.text.startsWith('Continuously charges up Londinium Secondary Defense Artillery')),
    // Heirbearer Artificers: the pinned charge_gunctrl link (enemy-artillery-charge-features.js).
    ability: r => isArtificer(r) ? { kind: 'artificerArtilleryCharge', params: artificerChargeParams } : { kind: 'artilleryCharge', params: () => ({}) },
    nativeClaim: () => ({ wrappers: 1 }),
    note: 'Heirbearer Artificers: a 20 s link adding 1 SP per second to the artillery, -15 when interrupted',
    explains: /^Continuously charges up Londinium Secondary Defense Artillery; when interrupted, the Defense Artillery will lose a portion of its charge progress$/ },
  // 10-6 adverse: enemy_skill_blackb_mul charge_gunctrl.sp x2 (artificerChargeParams reads the stage record).
  'skill:charge_gunctrl': { covers: r => r.skills.some(s => s.prefabKey === 'charge_gunctrl'), note: 'artillery charge skill',
    stageSkillMultipliers: { charge_gunctrl: { sp: v => Number.isFinite(v) && v > 0 } } },
  'skill:boomb': { covers: isBombtail,
    ability: { kind: 'bombtail', params: () => ({}) }, nativeClaim: () => ({ wrappers: 1 }),
    note: 'one non-silenceable projectile cast, 3x3 physical blast, then double movement speed; shared Bombtail runtime',
    explains: text => text === 'Can launch a warhead to deal AoE physical damage'
      || text === 'Gains significantly increased Movement Speed after launching warhead' },
  'skill:bomb': { covers: isOneiros,
    ability: { kind: 'oneiros', params: r => ({ rangeScale: r.stageSkillRadiusScale ?? 1 }) },
    stageSkillRadius: (r, scale) => r.prefabKey === 'enemy_1070_iced' && r.skills.length === 1 && scale > 0 && scale <= 10, nativeClaim: () => ({ wrappers: 1 }),
    note: 'one non-silenceable 3x3 Arts projectile, applying the source Cold duration; no post-cast movement bonus',
    explains: text => text === 'Can launch a warhead to deal AoE Arts damage and apply the <$ba.cold>Cold</> effect to targets' },
  // Flying text shared by several records.
  'ability:Flying unit.': { covers: (r,n) => isBlocker(r)?blockerNative(r,n):r.abilities.some(a => a.text === 'Flying unit.'), ability: r=>isBlocker(r)?null:({ kind: 'hover', params: () => ({}) }), note: 'flying unit', explains: /^Flying unit\.$/ },
  // Recon drone: invisible, self-draining, and its attacks charge the artillery (charge state is inert without the device).
  'ability:<$ba.invisible>Invisible</>, gradually loses HP over time': {
    covers: r => r.abilities.some(a => a.text === '<$ba.invisible>Invisible</>, gradually loses HP over time'),
    ability: { kind: 'invisibleDrain', params: () => ({}) },
    nativeClaim: () => ({ active: 3 }), note: 'invisible and self-draining',
    explains: /^<\$ba\.invisible>Invisible<\/>, gradually loses HP over time$/ },
  'ability:Attacks charge Londinium Secondary Defense Artillery': {
    covers: (r, n) => isChargeDrone(r) ? artilleryChargerNative(r, n) : r.abilities.some(a => a.text === 'Attacks charge Londinium Secondary Defense Artillery'),
    ability: r => isChargeDrone(r) ? { kind: 'droneArtilleryCharge', params: droneChargeParams } : null,
    note: 'each attack cast on a target adds charge.sp to the artillery (enemy-artillery-charge-features.js)', explains: /^Attacks charge Londinium Secondary Defense Artillery$/ },
  // 10-14 adverse: enemy_talent_blackb_mul charge.sp x3 on the drones (droneChargeParams reads the stage record).
  'talent:charge': { stageMultipliers: { 'charge.sp': v => Number.isFinite(v) && v > 0 }, covers: (r, n) => sig(r, 'charge', ['sp']) || mudrockNative(r, n), note: 'Artillery charge amount, or Mudrock attack stacks managed by her shared cast/barrier controller.' },
  // Inspired extra target.
  'ability:When Inspired, attacks one additional target.': { covers: r => r.abilities.some(a => a.text === 'When Inspired, attacks one additional target.'),
    ability: { kind: 'inspiredTargets', params: () => ({ base: 1, inspired: 2 }) }, note: 'one extra target while Inspired',
    explains: /^When Inspired, attacks one additional target\.$/ },
  // Tile-denial on death.
  'ability:When defeated, the tile underneath becomes unavailable for deployment': {
    covers: r => r.abilities.some(a => a.text === 'When defeated, the tile underneath becomes unavailable for deployment'),
    ability: { kind: 'tileDenied', params: () => ({}) }, nativeClaim: () => ({ active: 1 }),
    note: 'denies deployment on the death tile', explains: /^When defeated, the tile underneath becomes unavailable for deployment$/ },
  // DP-lock caster: halts DP regeneration for a reviewed duration.
  'skill:StopCost': { covers: r => r.skills.some(s => s.prefabKey === 'StopCost'),
    ability: { kind: 'stopCost', params: r => ({ delay: r.skills[0].initCooldown, duration: r.skills[0].bb.projectile_life_time }) },
    nativeClaim: () => ({ wrappers: 1 }), note: 'halts DP regeneration after a delay',
    explains: /^Temporarily halts your DP regeneration shortly after it enters the battlefield$/ },
  'talent:Mode_Fuchou_Anger': { covers: r => sig(r, 'Mode_Fuchou_Anger', ['atk']), note: 'Decode Basis anger ATK value' },
  'talent:Mode_Fuchou_Passive': { covers: r => sig(r, 'Mode_Fuchou_Passive', ['atk', 'base_attack_time', 'def', 'magic_resistance', 'mass_level', 'max_hp', 'move_speed']), note: 'Decode Basis Fuchou table' },
  'talent:Mode_Youling_Passive': { covers: r => sig(r, 'Mode_Youling_Passive', ['atk', 'base_attack_time', 'def', 'magic_resistance', 'mass_level', 'max_hp', 'move_speed']), note: 'Decode Basis Youling table' },
  'talent:Mode_Shushi_Passive': { covers: r => sig(r, 'Mode_Shushi_Passive', ['atk', 'base_attack_time', 'def', 'magic_resistance', 'mass_level', 'max_hp', 'move_speed']), note: 'Decode Basis Shushi table' },
  'skill:ChangeToB': { covers: r => r.skills.some(s => s.prefabKey === 'ChangeToB'), nativeClaim: () => ({ wrappers: 3 }), note: 'Decode Basis form change' },
  'skill:ChangeToC': { covers: r => r.skills.some(s => s.prefabKey === 'ChangeToC'), note: 'Decode Basis form change' },
  'skill:ChangeToD': { covers: r => r.skills.some(s => s.prefabKey === 'ChangeToD'), note: 'Decode Basis form change' },
  // Flying ice bomb: its only effect is disabling a waiting-zone operator; the engine has no waiting zone, so the
  // bomb is inert and stages containing it stay testOnly.
  'skill:CardBoom': { covers: r => r.skills.some(s => s.prefabKey === 'CardBoom'),
    ability: { kind: 'cardBoom', params: () => ({}) }, nativeClaim: () => ({ wrappers: 1 }),
    note: 'flying bomb; waiting-zone disable is not modeled', explains: text => text === 'Flying unit.'
      || text === 'Shortly after it enters the battle, throws a bomb to temporarily disable the Operator with the highest DP cost in your Deployment Waiting Zone' },
  // PRTS stage props: hidden, no-damage controller/node entities. Until the PRTS activation rules are reviewed they are inert,
  // untargetable and do not move or leak; stages that contain them stay testOnly.
  'native:intrusiveCall': INTRUSIVE_CALL_FEATURE,
  'native:prtsProp': { covers: r => (NATIVE_ONLY_FEATURES[r.key] ?? null) === 'native:prtsProp',
    ability: { kind: 'prtsProp', params: () => ({}) }, nativeClaim: () => ({}),
    note: 'inert PRTS controller/node; activation not yet modeled' },
  'native:beacon': BEACON_FEATURE,
  // Ursus patrol: the Captains' neutral-mark shots (enemy-talulah-fighter-features.js).
  // Witherer: a lingering corruption zone on death.
  'talent:PollutedDie': { covers: (r, n) => withererNative(r, n)
      && r.abilities.some(a => a.text === 'Releases Corruption when defeated, causing your nearby units to continuously lose HP'),
    ability: { kind: 'pollutedDie', params: r => ({ range: r.talents.bb['PollutedDie.projectile_range'], life: r.talents.bb['PollutedDie.projectile_life_time'],
      low: r.talents.bb['PollutedDie.polluted_damage_low'], high: r.talents.bb['PollutedDie.polluted_damage_high'] }) },
    stageMultipliers: { 'PollutedDie.polluted_damage_low': v => Number.isFinite(v) && v >= 0,
      'PollutedDie.polluted_damage_high': v => Number.isFinite(v) && v >= 0 },
    note: 'leaves a pollution zone on death',
    explains: /^Releases Corruption when defeated, causing your nearby units to continuously lose HP$/ },
  // Rotchaser: an Arts bleed on hit, removed by healing.
  'talent:Bleeding': { covers: r => sig(r, 'Bleeding', ['attack@bleeding_damage', 'attack@duration'])
      && r.abilities.some(a => a.text === 'Attacks cause the target to take Arts damage over time; effect removed when the target is healed'),
    ability: { kind: 'bleedFeature', params: r => ({ bb: r.talents.bb }) }, note: 'Arts damage over time on hit, removed by healing',
    explains: /^Attacks cause the target to take Arts damage over time; effect removed when the target is healed$/ },
  // Sarkaz Caster lasso: an Arts attack that stuns its target for the skill's hit_duration.
  'skill:lasso': { covers: (r, nat) => r.skills.some(s => s.prefabKey === 'lasso' && s.bb.hit_duration === 20 && s.bb.atk_scale === 0.35)
      && r.abilities.some(a => a.text === 'Uses chains to paralyze allied Operators.'),
    ability: { kind: 'lasso', params: r => ({ scale: r.skills[0].bb.atk_scale, duration: r.skills[0].bb.hit_duration }) },
    nativeClaim: () => ({ wrappers: 1 }), note: 'Arts lasso that stuns for hit_duration',
    explains: /^Uses chains to paralyze allied Operators\.$/ },
  // 1321: periodically drops three Seeds of Withering.
  'skill:BornBugs': { covers: r => r.skills.some(s => s.prefabKey === 'BornBugs'), note: 'native BornBugs skill consumed by the seed summoner' },
  'ability:Periodically summons several <Seeds of Decay>': { covers: r => r.abilities.some(a => a.text === 'Periodically summons several <Seeds of Decay>'),
    nativeClaim: () => ({ wrappers: 1 }), note: 'three Seeds of Decay every 10 s',
    explains: /^Periodically summons several <Seeds of Decay>$/ },
  'ability:Periodically summons several <Seeds of Withering>': { covers: r => r.abilities.some(a => a.text === 'Periodically summons several <Seeds of Withering>'),
    ability: { kind: 'seedSummoner', params: () => ({ key: 'enemy_1269_nhfly', count: 3, cooldown: 10, init: 10 }) },
    dependsOn: () => ['enemy_1269_nhfly'],
    nativeClaim: () => ({ wrappers: 1 }), note: 'three Seeds of Withering every 10 s',
    explains: /^Periodically summons several <Seeds of Withering>$/ },
  // 1320: a three-Block gate and a first-attack splash.
  'ability:Can only be blocked by Operators with 3 or more Block': {
    covers: (r, nat) => r.abilities.some(a => a.text === 'Can only be blocked by Operators with 3 or more Block')
      && (!(['enemy_1058_traink', 'enemy_1058_traink_2'].includes(r.prefabKey) || isBeachBus(r))
        || nat[r.prefabKey]?.[0]?._blockVolume === 3),
    ability: r => (['enemy_1058_traink', 'enemy_1058_traink_2'].includes(r.prefabKey) || isBeachBus(r))
      ? { kind: 'blockWeight', params: () => ({ n: 3 }) }
      : { kind: 'requiredBlock', params: () => ({ block: 3 }) }, note: 'Bully and beach buggies occupy three slots; other reviewed gate-only enemies require a blocker with 3 Block',
    explains: /^Can only be blocked by Operators with 3 or more Block$/ },
  'ability:First attack deals Splash damage': { covers: r => r.abilities.some(a => a.text === 'First attack deals Splash damage') && r.skills.some(s => s.prefabKey === 'AOEAttack'),
    ability: { kind: 'firstSplash', params: r => ({ scale: r.talents.bb['AOEAttack.atk_scale'] ?? 1.5 }) },
    nativeClaim: () => ({ wrappers: 1 }), note: 'the first attack splashes around its target', explains: /^First attack deals Splash damage$/ },
  'talent:AOEAttack': { covers: r => sig(r, 'AOEAttack', ['atk_scale']), note: 'firstSplash reads AOEAttack.atk_scale' },
  'skill:AOEAttack': { covers: r => r.skills.some(s => s.prefabKey === 'AOEAttack'), note: 'native AOEAttack skill consumed by firstSplash' },
  // Splitcaster: at half HP it leaves a Virtual Image clone; the clone cannot split again.
  'talent:summon': { covers: r => sig(r, 'summon', ['hp_ratio'])
      && r.abilities.some(a => a.text === 'When HP is below half, creates a <Virtual Image> at their location'),
    ability: { kind: 'virtualImage', params: r => ({ ratio: r.talents.bb['summon.hp_ratio'], key: r.key }) },
    note: 'one Virtual Image clone at the HP threshold',
    explains: /^When HP is below half, creates a <Virtual Image> at their location$/ },
  // Absurdist Operative: three ammo, each attack drains DP and target SP.
  'ability:Attacks reduce DP when carrying ammo. Ammo capacity: 3': { covers: r => r.abilities.some(a => a.text === 'Attacks reduce DP when carrying ammo. Ammo capacity: 3'),
    ability: { kind: 'dpDrain', params: r => ({ cost: r.talents.bb['1.attack@cost'] ?? 0, sp: r.talents.bb['1.attack@sp'] ?? 0 }) },
    note: 'three ammo: each attack drains DP/SP', explains: /^Attacks reduce DP when carrying ammo\. Ammo capacity: 3$/ },
  'talent:Apoptosis': EPOCH_MARK_FEATURE,
  'talent:1': { covers: (r, n) => isInkEnemy(r) ? inkEnemyNative(r, n) : sig(r, '1', ['attack@cost', 'attack@sp']) || windowNative(r, n) || portalNative(r, n) || lostHovercraftNative(r, n) || dreadkazNative(r, n),
    // The ink event's enemies name their one talent `1` too (enemy-ink-features.js).
    ability: r => isInkEnemy(r) ? inkTalentAbility(r) : isDreadkaz(r) ? DREADKAZ_ABILITY : null,
    // 饷事's DP may be rewritten by a level (Ink-Stained Archive: 5).
    stageOverrides: { '1.cost': v => Number.isSafeInteger(v) && v > 0 && v <= 99 },
    dependsOn: r => isDreadkaz(r) ? [EPOCH_MARK] : [], explains: DREADKAZ_TEXT,
    note: 'dpDrain reads attack@cost/attack@sp. Window and Portal each require their complete native contract; effect_duration is visual only.' },
  // Instigator: while unblocked, unrevealed civilians/spies cannot be blocked.
  // Chapter-12 identification: the reviewed Pathfinder Spy and Norport Civilian run the norportIdentity contract
  // (enemy-norport-identity-features.js); other identity-bearing records wait for their own review.
  'ability:When not blocked, all unrevealed Civilians or Spies cannot be blocked': { covers: r => r.abilities.some(a => a.text === 'When not blocked, all unrevealed Civilians or Spies cannot be blocked'),
    ability: { kind: 'identityLock', params: () => ({}) }, note: 'locks unrevealed civilian/spy blocking while unblocked',
    explains: /^When not blocked, all unrevealed Civilians or Spies cannot be blocked$/ },
  // Spy support talents: the movement bonus and the EnhancedAttack scale.
  'talent:moveSpeed': { covers: (r, n) => isReviewedIdentity(r) ? norportIdentityNative(r, n) : !isUnreviewedIdentity(r) && sig(r, 'moveSpeed', ['move_speed']),
    ability: r => isReviewedIdentity(r) ? null : { kind: 'moveSpeedBonus', params: r => ({ mul: 1 + r.talents.bb['moveSpeed.move_speed'] }) },
    note: 'passive movement multiplier' },
  'talent:EnhancedAttack': { covers: (r, n) => isReviewedIdentity(r) ? norportIdentityNative(r, n) : !isUnreviewedIdentity(r) && sig(r, 'EnhancedAttack', ['atk_scale']),
    note: 'the reveal ability consumes EnhancedAttack.atk_scale' },
  // Spies: profile marker plus the two reviewed reveal consequences.
  // 12-20's 'Damazti Cluster' and its first fragment run their identification inside skill:syncAttackWithSummon.
  'ability:Spy': { covers: (r, n) => isDamaztiCluster(r) ? damaztiNative(r, n) : isReviewedIdentity(r) ? norportIdentityNative(r, n) : !isUnreviewedIdentity(r) && r.abilities.some(a => a.text === 'Spy'),
    ability: r => isDamaztiCluster(r) ? null : isReviewedIdentity(r) ? { kind: 'norportIdentity', params: norportIdentityParams } : { kind: 'spyProfile', params: () => ({}) }, note: 'spy profile; reveal via Battle.revealIdentity',
    nativeClaim: (p, n) => Object.keys(n).some(k => k.startsWith('enemy_1542_wdslm')) ? null : { active: 1 }, explains: /^Spy$/ },
  'ability:When their identity is revealed, becomes <$ba.invisible>Invisible</>': { covers: (r, n) => isReviewedIdentity(r) ? norportIdentityNative(r, n)
      : !isUnreviewedIdentity(r) && r.abilities.some(a => a.text === 'When their identity is revealed, becomes <$ba.invisible>Invisible</>'),
    ability: r => isReviewedIdentity(r) ? null : { kind: 'revealedStealth', params: () => ({}) }, note: 'revealed Sentry Spy becomes Invisible (identity contract)',
    explains: /^When their identity is revealed, becomes <\$ba\.invisible>Invisible<\/>$/ },
  "ability:When their identity is revealed, the next attack's ATK is greatly increased": { covers: (r, n) => isReviewedIdentity(r) ? norportIdentityNative(r, n) : !isUnreviewedIdentity(r) && r.abilities.some(a => a.text === "When their identity is revealed, the next attack's ATK is greatly increased"),
    ability: r => isReviewedIdentity(r) ? null : { kind: 'revealedAttack', params: r => ({ scale: r.talents.bb['EnhancedAttack.atk_scale'] ?? 2 }) },
    note: 'revealed Pathfinder Spy arms one scaled attack', explains: /^When their identity is revealed, the next attack's ATK is greatly increased$/ },
  // Norport Civilian: a friendly unit that is not targetable and grants max DP on reaching the objective.
  'ability:Friendly Unit': { covers: (r, n) => isReviewedIdentity(r) ? norportIdentityNative(r, n) : !isUnreviewedIdentity(r) && r.abilities.some(a => a.text === 'Friendly Unit'),
    ability: r => isReviewedIdentity(r) ? { kind: 'norportIdentity', params: norportIdentityParams } : { kind: 'friendlyUnit', params: () => ({}) }, note: 'friendly, untargetable, objective reward',
    explains: text => text === 'Friendly Unit' || /^Once their identity is confirmed, restores your max DP after retreating to the Objective Point$/.test(text) },
  // 12-16: the disguised 'Damazti Cluster' (no handbook lines; routed by key) and Eblana, who forces disguised units
  // to switch (enemy-norport-identity-features.js).
  'native:damaztiDisguise': { covers: (r, n) => NATIVE_ONLY_FEATURES[r.key] === 'native:damaztiDisguise' && isReviewedIdentity(r) && norportIdentityNative(r, n),
    ability: { kind: 'norportIdentity', params: norportIdentityParams }, nativeClaim: () => ({ active: 1 }),
    note: 'disguised like a spy; once revealed INVINCIBLE and BLOCK_FREE with an empty attack' },
  'skill:detectAll': { matchesRecord: isEblana, covers: (r, n) => eblanaNative(r, n),
    ability: { kind: 'eblanaReveal', params: eblanaParams }, nativeClaim: () => ({ wrappers: 1 }),
    note: 'Eblana: her attack and her one detectAll make disguised units switch; she never fights' },
  'talent:civilianTalent': { covers: (r, n) => isReviewedIdentity(r) ? norportIdentityNative(r, n) : !isUnreviewedIdentity(r) && sig(r, 'civilianTalent', ['max_cost']),
    ability: r => isReviewedIdentity(r) ? null : { kind: 'civilianReward', params: r => ({ dp: r.talents.bb['civilianTalent.max_cost'] }) },
    note: 'adds max DP when the civilian reaches the objective' },
  // Sudaram: its attack hits everything around it, and pollution/storm extends the hit to polluted allies.
  'ability:Attacks deal Physical damage to all surrounding units.': {
    covers: r => r.abilities.some(a => a.text === 'Attacks deal Physical damage to all surrounding units.')
      && r.abilities.some(a => a.text === 'When inside Originium pollution or an Active Originium Storm, attacks deal Physical damage to all surrounding allied units and all your units inside Originium pollution or Active Originium Storms.'),
    ability: { kind: 'sudaram', params: () => ({ radius: 1.5 }) }, note: 'self-centred physical AoE; pollution/storm widens the target set',
    explains: text => text === 'Attacks deal Physical damage to all surrounding units.'
      || text === 'When inside Originium pollution or an Active Originium Storm, attacks deal Physical damage to all surrounding allied units and all your units inside Originium pollution or Active Originium Storms.' },
  // Guerrilla Herald: a battlefield-wide ATK/DEF buff for every enemy.
  'talent:strength': { covers: (r,n) => isPatriot(r) ? patriotNative(r,n) : (!isNativeInspiration(r)||inspirationNative(r,n))&&((sig(r, 'strength', ['atk', 'def'])
      && r.abilities.some(a => a.text === 'Increases the ATK and DEF of enemy units when on the battlefield.'))
      || (sig(r, 'strength', ['move_speed']) && r.abilities.some(a => a.text === 'When Inspired, gains Movement Speed.'))
      || (sig(r, 'strength', ['atk']) && r.abilities.some(a => (a.text === 'When Inspired, gains greatly increased ATK.' || r.prefabKey==='enemy_1083_sotiab_2'&&a.text==='When Inspired, gains massively increased ATK.')))
      || (sig(r, 'strength', ['attack_speed']) && r.abilities.some(a => a.text === 'When Inspired, gains greatly increased ASPD.'))),
    ability: r=>isPatriot(r)?null:isNativeInspiration(r)?nativeInspirationAbility(r):({ kind: 'strengthAura', params: r => sig(r, 'strength', ['move_speed'])
      ? { mode: 'inspired', move: r.talents.bb['strength.move_speed'] }
      : sig(r, 'strength', ['atk'])
        ? { mode: 'inspired', atkPct: r.talents.bb['strength.atk'] }
        : sig(r, 'strength', ['attack_speed'])
          ? { mode: 'inspired', aspd: r.talents.bb['strength.attack_speed'] }
          : { mode: 'aura', atkPct: r.talents.bb['strength.atk'], defFlat: r.talents.bb['strength.def'] } }),
    note: 'all living enemies +atk%/+def while the Herald lives, or Inspired movement/ATK/ASPD',
    explains: text => text === 'Increases the ATK and DEF of enemy units when on the battlefield.'
      || text === 'When Inspired, gains Movement Speed.'
      || text === 'When Inspired, gains greatly increased ATK.' || text === 'When Inspired, gains massively increased ATK.'
      || text === 'When Inspired, gains greatly increased ASPD.' },
  'ability:Able to land directly onto the battlefield.': {
    covers: r => r.abilities.some(a => a.text === 'Able to land directly onto the battlefield.'),
    note: 'Landing is the stage spawn placement', explains: /^Able to land directly onto the battlefield\.$/ },
  // Active Originium Storm: a growing storm aura that damages and slows SP recovery.
  'talent:StormAura': { stageSpInitialization: (r, sp) => r.key === 'enemy_1420_lrmm' && r.skills.length === 0
      && sp.spType === 'INCREASE_WITH_TIME' && sp.maxSp === 0 && sp.initSp === 0 && sp.increment === 1,
    covers: (r, n) => stormNative(r, n) && sig(r, 'StormAura', ['damage', 'damage_step', 'max_damage', 'max_radius', 'radius_step', 'range_radius', 'sp_recover_ratio']),
    stageOverrides: { 'StormAura.max_damage': v => Number.isFinite(v) && v > 0,
      'StormAura.max_radius': v => Number.isFinite(v) && v > 0, 'StormAura.radius_step': v => Number.isFinite(v) && v >= 0 },
    ability: { kind: 'stormAura', params: r => ({ damage: r.talents.bb['StormAura.damage'], damageStep: r.talents.bb['StormAura.damage_step'],
      maxDamage: r.talents.bb['StormAura.max_damage'], radius: r.talents.bb['StormAura.range_radius'], radiusStep: r.talents.bb['StormAura.radius_step'],
      maxRadius: r.talents.bb['StormAura.max_radius'], spRatio: r.talents.bb['StormAura.sp_recover_ratio'] }) },
    note: 'growing storm: damage and SP-recovery debuff', nativeClaim: () => ({ active: 1 }) },
  // Wither Vanguard: ordinary attacks become Arts while standing on an Originium-pollution tile.
  'ability:Attacks deal Arts damage when inside Originium pollution.': { covers: r => r.abilities.some(a => a.text === 'Attacks deal Arts damage when inside Originium pollution.'),
    ability: { kind: 'pollutionArts', params: () => ({}) }, note: 'Arts attacks on toxic tiles',
    explains: /^Attacks deal Arts damage when inside Originium pollution\.$/ },
  // Theater Golem: a four-Block requirement plus a splash around its own body.
  'ability:Can only be blocked by units with at least 4 Block': { covers: r => r.abilities.some(a => a.text === 'Can only be blocked by units with at least 4 Block'),
    ability: { kind: 'requiredBlock', params: () => ({ block: 4 }) }, note: 'needs a blocker with 4 Block',
    explains: /^Can only be blocked by units with at least 4 Block$/ },
  'ability:Attacks deal Splash damage to allied units in a small area around self': { covers: r => r.abilities.some(a => a.text === 'Attacks deal Splash damage to allied units in a small area around self'),
    ability: { kind: 'selfSplash', params: () => ({ radius: 1.5 }) }, note: 'splashes allies around itself',
    explains: /^Attacks deal Splash damage to allied units in a small area around self$/ },
  // Seed of Withering/Decay: detonates when an ally enters its attack range.
  'ability:Self-destructs when near an Operator, dealing Physical damage': { covers: r => r.abilities.some(a => a.text === 'Self-destructs when near an Operator, dealing Physical damage'),
    ability: { kind: 'selfDestruct', params: () => ({ radius: 2 }) }, note: 'physical blast then dies when an ally is near',
    explains: /^Self-destructs when near an Operator, dealing Physical damage$/ },
  // Snowball thrower: the first attack uses first_atk_scale.
  'talent:FirstAttack': { covers: (r, n) => isDireswine(r) ? direswineNative(r, n) : sig(r, 'FirstAttack', ['attack@first_atk_scale']),
    // The Direswine's first-attack packet belongs to its rush (talent:Rush).
    ability: r => isDireswine(r) ? null : { kind: 'firstAttack', params: r => ({ scale: r.talents.bb['FirstAttack.attack@first_atk_scale'] }) },
    note: 'first attack ×scale' },
  // Ability-only melee splash (Originium Colossus): the record carries no talent group, only the sentence.
  'ability:Attacks deal splash damage': { covers: r => r.abilities.some(a => a.text === 'Attacks deal splash damage'),
    ability: { kind: 'splashMelee', params: () => ({}) }, note: 'melee attack splashes around its target',
    explains: /^Attacks deal splash damage$/ },
  'ability:Prioritizes attacking the target with the lowest DEF': { covers: r => r.abilities.some(a => a.text === 'Prioritizes attacking the target with the lowest DEF'),
    ability: { kind: 'targetPriority', params: () => ({ priority: 'lowestDef' }) }, note: 'targets the lowest-DEF ally',
    explains: /^Prioritizes attacking the target with the lowest DEF$/ },
  'ability:Prioritizes attacking the target with the current lowest HP percentage within a small area': { covers: r => r.abilities.some(a => a.text === 'Prioritizes attacking the target with the current lowest HP percentage within a small area'),
    ability: { kind: 'targetPriority', params: () => ({ priority: 'lowestHp' }) }, note: 'targets the lowest-HP-fraction ally in range',
    explains: /^Prioritizes attacking the target with the current lowest HP percentage within a small area$/ },
  // Sarkaz Grudgebearer/Bladeweaver: standby until the first injury (or unmove_duration), then combat-ready.
  'talent:revive': { covers: sarkazStandbyNative,
    stageOverrides: { 'revive.unmove_duration': value => Number.isFinite(value) && value >= 0 },
    ability: { kind: 'standbyRevive', params: r => ({ ratio: r.talents.bb['revive.hp_ratio'], speed: r.talents.bb['revive.move_speed'],
      unmove: r.talents.bb['revive.unmove_duration'], targets: /attacks two targets/.test(r.abilities.map(a => a.text).join(' ')) ? 2 : 1 }) },
    note: 'standby disarm persists after temporary self-bind ends; injury/alarm wakes it with additive +move_speed',
    explains: text => /^Starts battle in Standby and will not attack; upon being injured, becomes Combat-Ready/.test(text) },
  // Volleyball cart: ATK stacks per attack, lost on a negative status.
  'talent:Atkup': { covers: brokenBladesNative },
  'talent:AtkUp': { covers: (r, n) => formBoss(r) ? formBoss(r)(r, n) : brokenBladesNative(r, n) || sig(r, 'AtkUp', ['atk', 'max_stack_cnt'])
      && r.abilities.some(a => a.text === 'Gains increased ATK with each attack (up to a limit); when affected by certain <$ba.debuff>Negative Statuses</>, these stacks will be lost'),
    ability: r => formBoss(r) || brokenBlades(r) ? null : { kind: 'atkUpStacks', params: r => ({ atk: r.talents.bb['AtkUp.atk'], max: r.talents.bb['AtkUp.max_stack_cnt'] }) },
    note: 'ATK +atk per attack, capped, cleared by negative statuses',
    explains: /^Gains increased ATK with each attack \(up to a limit\); when affected by certain <\$ba\.debuff>Negative Statuses<\/>, these stacks will be lost$/ },
  // Evade: dodge while unblocked, an initial timed dodge, or a one-time low-HP dodge.
  // The Nethersea Predators' Evade is covered by their contract (enemy-nethersea-features.js).
  'talent:Evade': { covers: (r, n) => {
      if (isPredator(r)) return netherseaNative(r, n);
      if (sig(r, 'Evade', ['prob']) && r.abilities.some(a => a.text === 'Has a chance to dodge Physical attacks when not blocked')) return true;
      if (sig(r, 'Evade', ['duration', 'prob']) && r.abilities.some(a => a.text === 'Initially has 100% Physical Dodge for a period of time')) return true;
      return sig(r, 'Evade', ['duration', 'hp_ratio', 'prob'])
        && r.abilities.some(a => a.text === 'Upon dropping below half HP for the first time, gains 100% Physical Dodge for a period of time');
    },
    ability: r => isPredator(r) ? null : ({ kind: 'evade', params: r => {
      const bb = r.talents.bb;
      if (sig(r, 'Evade', ['prob'])) return { mode: 'unblocked', prob: bb['Evade.prob'] };
      if (sig(r, 'Evade', ['duration', 'prob'])) return { mode: 'timed', prob: bb['Evade.prob'], duration: bb['Evade.duration'], silent: true };
      return { mode: 'low', prob: bb['Evade.prob'], duration: bb['Evade.duration'], ratio: bb['Evade.hp_ratio'], silent: true };
    } }),
    stageMultipliers: { 'Evade.duration': value => Number.isFinite(value) && value > 0 && value <= 3600 },
    note: 'physical dodge: unblocked, initial timed, or first low-HP', explains: (text, r) => (isPredator(r) && NETHERSEA_EXPLAINS(text, r))
      || text === 'Has a chance to dodge Physical attacks when not blocked'
      || text === 'Initially has 100% Physical Dodge for a period of time'
      || text === 'Upon dropping below half HP for the first time, gains 100% Physical Dodge for a period of time' },
  // Rhine Defense: a one-hit Physical/Arts shield.
  'talent:Shield': { covers: (r, n) => isAbnormalSlug(r) ? SLUG_BARRIER.covers(r, n) : isManfred(r) ? manfredNative(r, n) : sig(r, 'Shield', ['block_damage_cnt', 'max_block_damage_cnt'])
      && r.abilities.some(a => a.text === 'Blocks 1 instance of Physical or Arts damage'),
    ability: r => isAbnormalSlug(r) ? SLUG_BARRIER.ability(r) : isManfred(r) ? null : { kind: 'hitShield', params: r => ({ count: r.talents.bb['Shield.max_block_damage_cnt'] }) },
    note: 'blocks max_block_damage_cnt Physical/Arts hits; the Abnormal Originium Slug: its barrier (enemy-abnormal-features.js)',
    stageMultipliers: SLUG_BARRIER.stageMultipliers,
    explains: (text, r) => isAbnormalSlug(r) ? SLUG_BARRIER.explains(text, r) : /^Blocks 1 instance of Physical or Arts damage$/.test(text) },
  // Roar Knightclub: a timed flat DEF/RES buff declared by the record.
  'talent:buff': { covers: (r, nat) => cheeringDrone(r, nat) || sig(r, 'buff', ['def', 'duration', 'magic_resistance'])
      && r.abilities.some(a => /^(Has significantly increased DEF and RES for a period of time|Starts with significantly increased DEF and RES, persists for a long period\.)$/.test(a.text)),
    ability: r => r.prefabKey === 'enemy_1106_byokai' ? cheeringAbility : { kind: 'timedStatBuff', params: r => ({ def: r.talents.bb['buff.def'], res: r.talents.bb['buff.magic_resistance'], duration: r.talents.bb['buff.duration'] }) },
    note: 'Reviewed death reward with cumulative duration, or timed DEF +def and RES +res', explains: text => text === CHEERING_DESCRIPTION || /^(Has significantly increased DEF and RES for a period of time|Starts with significantly increased DEF and RES, persists for a long period\.)$/.test(text) },
  // Sankta: first HP drop below half applies self-fear and a temporary movement multiplier.
  'talent:SelfFear': { matchesRecord: isSelfFearEnemy, covers: (r, n) => selfFearNative(r, n)
      && r.abilities.some(a => a.text === 'Gains <$ba.fear>Fear</> for several seconds when its HP drops below 50% for the first time'),
    ability: { kind: 'selfFear', params: r => ({ fear: r.talents.bb['SelfFear.fear'], moveSpeed: r.talents.bb['SelfFear.move_speed'],
      duration: r.talents.bb['SelfFear.speed_duration'] }) },
    note: 'First living HP check at or below 50%: independent movement multiplier, then resistance-aware self-fear; does not rearm after healing.',
    explains: /^Gains <\$ba\.fear>Fear<\/> for several seconds when its HP drops below 50% for the first time$/ },
  // Tiacauh: flat DEF while blocked; the Ritualist/Shaman also has a reviewed 4× melee attack.
  'talent:Def': { covers: r => sig(r, 'Def', ['def']) && r.abilities.some(a => a.text.startsWith('Gains DEF when blocked')),
    ability: { kind: 'blockedDef', params: r => ({ def: r.talents.bb['Def.def'] }) },
    note: 'flat DEF while blocked', explains: text => text.startsWith('Gains DEF when blocked') },
  'talent:combat': { covers: (r,n) => isBigUglyThing(r) ? bigUglyThingNative(r,n) : isDerisiveAudience(r) ? derisiveAudienceNative(r,n)
      : sig(r, 'combat', ['attack@ccwitch_rage_attack.atk_scale'])
        && r.abilities.some(a => /deals (high )?Physical damage with melee attacks/.test(a.text)),
    ability: r => isBigUglyThing(r) ? null : isDerisiveAudience(r) ? {kind:'elementOnHit',params:r=>({element:'neural',ratio:r.talents.bb['combat.attack@ep_damage_ratio']})}
      : { kind: 'meleeAttackScale', params: r => ({ scale: r.talents.bb['combat.attack@ccwitch_rage_attack.atk_scale'] }) },
    note: 'Reviewed ordinary melee scale or elemental blackboard binding', explains: (text,r) => isDerisiveAudience(r)
      ? text === 'Attacks inflict additional <$ba.dt.neural>Nervous Impairment</>'
      : /deals (high )?Physical damage with melee attacks/.test(text) },
  // Reborn-Creation auras. Hatedrinker buffs itself per creation; the ASV buffs the creations and makes their
  // attacks add Necrosis. Both read the bloodsucker marker from E10.
  [`ability:${MIRE_IMMUNITY}`]: { covers: swampRoverNative, trait: { flags: { mireImmune: true } }, note: 'source mire immunity marker' },
  [`ability:${REEDS_SOLDIER_TEXT}`]: { covers: reedsSoldierNative, ability: { kind: 'reedsStealth', params: () => ({}) },
    note: 'Source-polled Reeds invisibility, disabled by attacks/blocking with a three-second restoration delay' },
  'talent:mire[immune]': { covers: gloompincerNative, trait: { flags: { mireImmune: true } },
    ability: { kind: 'mireWalker', params: r => ({ speed: r.talents.bb['mire[immune].move_speed'] }) },
    explains: text => text === GLOOMPINCER_TEXT, note: 'Mire immunity and source-polled movement bonus while in Mire' },
  ...FLAMECHASER_FEATURES,
  ...FIRELIGHT_SPECOPS_FEATURES,
  'talent:Aura': EBLANA_AURA_FEATURE,
  'talent:aura': {
    stageMultipliers: { 'aura.enemy_dsuply_t[attr_buff].atk': v => Number.isFinite(v) && v >= 0 },
    covers: (r, n) => isManfred(r) ? manfredNative(r, n) : isFlamechaser(r) ? flamechaserNative(r, n) : isSwampRover(r) ? swampRoverNative(r, n) : r.abilities.some(a => a.text === ASV_TEXT) ? !!asvAura(r)
      : sig(r, 'aura', ['atk', 'max_valid_stack_cnt']) && r.abilities.some(a => a.text === HATEDRINKER_TEXT),
    ability: r => isManfred(r) ? null : isFlamechaser(r) ? FLAMECHASER_AURA : isSwampRover(r) ? SWAMP_ROVER_AURA : { kind: 'aura', params: r => r.abilities.some(a => a.text === ASV_TEXT)
      ? { mode: 'asv', ...asvAura(r) }
      : { mode: 'rebornAtk', atk: r.talents.bb['aura.atk'], max: r.talents.bb['aura.max_valid_stack_cnt'] } },
    note: 'reviewed creation and visibility auras', explains: text => text === FLAMECHASER_BURN || text === FLAMECHASER_GUARD_BURN || text === HATEDRINKER_TEXT || text === ASV_TEXT || text === ROVER_REVEAL },
  // 吸血 (vampire): attacks up to max_target and heals heal_scale × the damage actually dealt. The single-target
  // signature omits max_target; the record then keeps the engine's one target.
  ...familyAny(['vampire'], [['attack@max_target', 'heal_scale'], ['heal_scale']], g => ({ kind: 'vampireOnHit', params: r => ({
    maxTargets: r.talents.bb[`${g}.attack@max_target`] ?? 1, healScale: r.talents.bb[`${g}.heal_scale`] }) }),
    r => r.abilities.some(a => /restore HP proportional to damage dealt/i.test(a.text) || /Restores a certain amount of HP after each attack/.test(a.text)),
    'attacks up to max_target and heals heal_scale × damage dealt', null,
    (text, record) => /^Attacks restore HP proportional to damage dealt$/.test(text)
      || /^Restores a certain amount of HP after each attack, based upon damage dealt$/.test(text)
      || text === `Attacks ${record.talents.bb['vampire.attack@max_target'] ?? 1} enemies simultaneously`,
    { 'vampire.heal_scale': v => Number.isFinite(v) && v >= 0 }),
  // Element damage on every attack hit: ATK x attack@ep_damage_ratio of the element its handbook line names.
  ...family(['EpDamage'], ['attack@ep_damage_ratio'], g => ({ kind: 'elementOnHit', params: r => ({ element: elementOf(r), ratio: r.talents.bb[`${g}.attack@ep_damage_ratio`] }) }),
    r => !!elementOf(r), 'element damage on every attack hit', null,
    /^(Every attack deals|Attacks inflict additional|Attacks deal) <\$ba\.dt\.(erosion|neural|apoptosis|burning)>[^<]*<\/>\.?$/),
  'talent:epdamage': { covers: r =>
      (sig(r, 'epdamage', ['attack@ep_damage_ratio']) && (!r.abilities.length || (!!elementOf(r)
        && r.abilities.some(a => /^(Every attack deals|Attacks inflict additional|Attacks deal) <\$ba\.dt\.(erosion|neural|apoptosis|burning)>[^<]*<\/>\.?$/.test(a.text)))))
      || (sig(r, 'epdamage', ['attack@chain.atk_scale', 'attack@ep_damage_ratio', 'attack@max_target', 'attack@projectile_range'])
        && r.abilities.some(a => /^Attacks deal <\$ba\.dt\.apoptosis>Necrosis damage<\/> and jump between \d+ targets, with each jump dealing reduced damage$/.test(a.text))),
    ability: { kind: 'elementOnHit', params: r => {
      if (sig(r, 'epdamage', ['attack@chain.atk_scale', 'attack@ep_damage_ratio', 'attack@max_target', 'attack@projectile_range']))
        return { chain: true, element: elementOf(r), ratio: r.talents.bb['epdamage.attack@ep_damage_ratio'],
          maxTargets: r.talents.bb['epdamage.attack@max_target'], chainScale: r.talents.bb['epdamage.attack@chain.atk_scale'],
          range: r.talents.bb['epdamage.attack@projectile_range'] };
      if (!r.abilities.length) return { element: 'burn', ratio: r.talents.bb['epdamage.attack@ep_damage_ratio'] };
      return { element: elementOf(r), ratio: r.talents.bb['epdamage.attack@ep_damage_ratio'] };
    } },
    note: 'element damage on every attack hit, or a chain that jumps with falloff', explains: text =>
      /^(Every attack deals|Attacks inflict additional|Attacks deal) <\$ba\.dt\.(erosion|neural|apoptosis|burning)>[^<]*<\/>\.?$/.test(text)
      || /^Attacks deal <\$ba\.dt\.apoptosis>Necrosis damage<\/> and jump between \d+ targets, with each jump dealing reduced damage$/.test(text) },
  // "Spawns N <X> when defeated": cnt enemy_key on death; supported only when the spawned enemy is.
  'talent:DeadSpawn': {
    covers: (r, n) => brokenBlades(r) ? brokenBladesNative(r, n) : lampBearer(r) ? lampBearerNative(r, n) : porcelainCaster(r) ? porcelainCasterNative(r, n) : sig(r, 'DeadSpawn', ['cnt', 'enemy_key']),
    ability: r => brokenBlades(r) ? BROKEN_BLADE_ABILITY
      : lampBearer(r) || porcelainCaster(r) ? { kind: 'fragmentDeath', params: r => ({ child: r.talents.bbStr['DeadSpawn.enemy_key'], count: r.talents.bb['DeadSpawn.cnt'] }) }
      : { kind: 'deathSpawn', params: r => ({ key: r.talents.bbStr['DeadSpawn.enemy_key'], cnt: r.talents.bb['DeadSpawn.cnt'] }) },
    dependsOn: r => [r.talents.bbStr['DeadSpawn.enemy_key']].filter(Boolean),
    explains: text => /^Spawns \d+ <[^>]+> when defeated$/.test(text) || BROKEN_BLADE_TEXT.test(text),
    stageMultipliers: { 'DeadSpawn.cnt': value => Number.isSafeInteger(value) && value > 0 && value <= 20 },
    note: 'Shared death children, with native bounded initial attack bonus and remaining-fragment count for broken blades',
  },
  // "Splits into N <X> upon death" (deathrattle): cnt children after `delay` s, spread around the parent's tile.
  'talent:deathrattle': { covers: (r, n) => mutantSpiderNative(r, n) || (r.skills.length === 0
      && sig(r, 'deathrattle', ['cnt', 'delay', 'enemy_key', 'offset_bound'])
      && r.abilities.some(a => /^Splits into \d+ <[^>]+> upon death$/.test(a.text)))
      || (sig(r, 'deathrattle', ['delay', 'enemy_key'])
        && r.abilities.some(a => /^Will be reborn as a <[^>]+> after falling in battle for the first time$/.test(a.text))),
    ability: r => mutantSpider(r) ? null : { kind: 'deathSpawnDelayed', params: r => ({ key: r.talents.bbStr['deathrattle.enemy_key'],
      cnt: r.talents.bb['deathrattle.cnt'] ?? 1, delay: r.talents.bb['deathrattle.delay'] ?? 0 }) },
    note: 'splits/reborn as cnt child(ren) after delay s', dependsOn: r => [r.talents.bbStr['deathrattle.enemy_key']].filter(Boolean),
    stageAdditions: { 'deathrattle.cnt': value => Number.isSafeInteger(value) && value > 0 && value <= 20 },
    explains: text => /^Splits into \d+ <[^>]+> upon death$/.test(text)
      || /^Will be reborn as a <[^>]+> after falling in battle for the first time$/.test(text) },
  // Reborn Creation (Sarkaz Heirbearer family): damage reduction from the reviewed template plus the blocker's
  // +block-count buff. The active bloodsucker marker is the native common ability both features claim.
  'talent:dmg_res': { covers: (r, nat) => sig(r, 'dmg_res', ['damage_resistance']) && isRebornCreation(nat),
    ability: { kind: 'rebornDamageRes', params: r => ({ pct: r.talents.bb['dmg_res.damage_resistance'] }) },
    note: 'Physical/Arts damage ×(1-pct) and the bloodsucker marker', nativeClaim: () => ({ active: 1 }),
    explains: /^Reborn Creation \(takes greatly reduced Physical and Arts damage\)$/ },
  'talent:buff_to_blocker': { covers: (r, nat) => sig(r, 'buff_to_blocker', ['block_cnt', 'max_valid_stack_cnt']) && isRebornCreation(nat),
    ability: { kind: 'blockerBlockUp', params: r => ({ n: r.talents.bb['buff_to_blocker.block_cnt'], max: r.talents.bb['buff_to_blocker.max_valid_stack_cnt'] }) },
    note: 'the current blocker gains +block_cnt Block', explains: /^Units blocking it gain \+1 Block \(up to a maximum of \+6\)$/ },
  // "When blocked, significantly reduces the blocker's ASPD": a flat ASPD delta while this enemy is the blocker's.
  'talent:atkSpeedDown': {
    covers: r => sig(r, 'atkSpeedDown', ['attack_speed']) && (r.abilities.some(a => a.text === "When blocked, significantly reduces the blocker's ASPD")
      || (r.abilities.some(a => a.text === 'All friendly units within range have reduced ASPD') && sig(r, 'defup', ['range_radius']))),
    ability: { kind: 'aspdDown', params: r => r.abilities.some(a => a.text === 'All friendly units within range have reduced ASPD')
      ? { mode: 'aura', aspd: r.talents.bb['atkSpeedDown.attack_speed'] * 100, range: r.talents.bb['defup.range_radius'] }
      : { mode: 'blocker', aspd: r.talents.bb['atkSpeedDown.attack_speed'] * 100 } },
    note: "blocker's flat ASPD delta, or Frost's ally aura", explains: text => text === "When blocked, significantly reduces the blocker's ASPD"
      || text === 'All friendly units within range have reduced ASPD' },
  // Defender-4: a DEF aura on other enemies within range_radius (silence-aware). Frost shares the range group but has no DEF.
  'talent:defup': { covers: (r, n) => ratKingNative(r, n) || (sig(r, 'defup', ['def', 'range_radius']) && r.abilities.some(a => a.text === 'Increases the DEF of surrounding enemy units'))
      || (sig(r, 'defup', ['range_radius']) && r.abilities.some(a => a.text === 'All friendly units within range have reduced ASPD')),
    stageOverrides: { 'defup.def': v => Number.isFinite(v) && v >= 0 },
    ability: r => r.prefabKey === 'enemy_1509_mousek' ? null : ({ kind: 'enemyDefAura', params: r => ({ def: r.talents.bb['defup.def'] ?? 0, r: r.talents.bb['defup.range_radius'] }) }),
    note: 'other enemies within range_radius gain DEF +def (zero for Frost)', explains: /^Increases the DEF of surrounding enemy units$/ },
  // Death blast (boom): atk_scale × ATK around the corpse; the cold/elemental variants add their reviewed status or
  // element. Records whose line names anything else (ignite Reeds, seize Gramophones, grant Energy) are not covered.
  'talent:boom': { covers: (r, n) => isHuiMingBlaster(r) ? huiMingNative(r, n) : isIcefieldArts(r) ? icefieldArtsNative(r, n) : coversDeathBlast(r, 'boom') || cartNative(r, n) || GRAMOPHONE_ENEMY_FEATURES['talent:boom'].covers(r, n),
    // The Icefield Arts pair's blast also hits ground enemies, with Cold.
    ability: r => isHuiMingBlaster(r) ? null : isIcefieldArts(r) ? { kind: 'bothSidesDeathBlast', params: icefieldBlastParams } : r.prefabKey.startsWith('enemy_1089_ltlntc') ? GRAMOPHONE_ENEMY_FEATURES['talent:boom'].ability
      : cart(r) ? cartAbility : { kind: 'deathBoom', params: r => deathBlastParams(r, 'boom') },
    stageAdditions: { 'boom.attack@s2mode_boom_atk': v => Number.isFinite(v) && v > 0 },
    // 4-7 Challenge: ebuff_talent_blackb_mul boom.atk_scale x1.8 on Acid Originium Slugs; deathBlastParams reads it.
    stageMultipliers: { 'boom.atk_scale': v => Number.isFinite(v) && v > 0, 'boom.attack@s2mode_boom_atk': v => Number.isFinite(v) && v > 0,
      'boom.attack@s2mode_boom_atk_totrap': v => Number.isFinite(v) && v > 0, 'boom.attack@s2mode_ep_fire_damage': v => Number.isFinite(v) && v > 0 },
    note: 'Reviewed death blasts, or the source-gated Snack Cart block/attack-triggered blast',
    explains: (text, r) => deathBlastText(text) || GRAMOPHONE_ENEMY_FEATURES['talent:boom'].explains.test(text) || isIcefieldArts(r) && text === ICEFIELD_BLAST_DESCRIPTION
      || /^Detonates when blocked, inflicting Arts damage and <\$ba.dt.burning>Burn damage<\/> to all nearby targets$/.test(text)
      || text === "Explosion deals a large amount of Arts damage to nearby 'Gelato Stops'" },
  // DefDown: every attack hit adds a permanent, uncapped stack of DEF +defdown.def (flat) to the operator hit
  // (PRTS 酸液源石虫 天赋 corroborates: 防御力-10, 可无限叠加, linear in stacks).
  'talent:defdown': { covers: (r, nat) => sig(r, 'defdown', ['def']) && r.talents.bb['defdown.def'] < 0
      && (isStackingDefDown(nat) || isGrenadeDefDown(r, nat)),
    ability: { kind: 'defDownOnHit', params: r => r.abilities.some(a => a.text.startsWith('Launches grenades'))
      ? { pct: r.talents.bb['defdown.def'], duration: 5, area: true }
      : { def: r.talents.bb['defdown.def'] } },
    note: 'acid: permanent stacking DEF; Skullshatterer grenade: 5 s DEF ×defdown.def in the target area',
    explains: text => text === "Every attack reduces the enemy's DEF" || text.startsWith('Launches grenades when not being blocked') },
  // enhance (沸血骑士团): each enemy-side unit killed anywhere on the field (isolation ignored) gives one permanent stack of
  // ATK +atk (×) and ASPD +attack_speed, up to max_stack_cnt (PRTS 沸血骑士团学徒 天赋 corroborates: 场上每有一名敌方单位
  // 死亡时 攻击力+10%，攻击速度+5，最多叠加10次).
  'talent:enhance': { covers: (r, nat) => isJesselton(r) ? jesseltonNative(r,nat) : sig(r, 'enhance', ['atk', 'attack_speed', 'max_stack_cnt']) && isAllyDeathEnhance(r, nat),
    ability: r => isJesselton(r) ? JESSELTON_ABILITY : { kind: 'allyDeathStacks', params: r => ({ atk: r.talents.bb['enhance.atk'], aspd: r.talents.bb['enhance.attack_speed'], max: r.talents.bb['enhance.max_stack_cnt'] }) },
    note: 'reviewed form enhancement or stacks ATK/ASPD per enemy-side death', explains: (text,r) => isJesselton(r) ? jesseltonExplains(text) : /^Each time an enemy is defeated, gains ATK and ASPD, stacking up to 10 times\.$/.test(text) },
  'ability:First Form': { covers: (r, n) => formBoss(r) ? formBoss(r)(r, n) : isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan' && (sig(r, 'Reborn', ['duration', 'location', 'reborn_invincible.duration']) || sig(r, 'Reborn', ['location'])) && r.skills.some(x => x.prefabKey === 'SummonBmbmot'),
    // A form boss's forms belong to its own contract, which also claims its skill wrappers.
    ability: r => formBoss(r) ? null : { kind: 'pancho', params: () => ({}) }, nativeClaim: (_p, n) => FORM_BOSS_ROOTS.some(k => n[k]) ? {} : { wrappers: 5 },
    note: 'Pancho: two forms, summons, water cannon, burst shot, whirlwind and form-two stats' },
  'ability:Summons <Kites> and <Pancho\'s Explosive Boats> in battle': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'summoned by the pancho ability' },
  'ability:Attacks the unit with the highest Max HP with its water cannon, continuously dealing Arts and <$ba.dt.erosion>Corrosion damage</>': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'water cannon in the pancho ability' },
  "ability:The first time HP drops to 0, jumps to a fixed spot and enters Second Form": { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'form transition in the pancho ability' },
  'ability:Second Form': { covers: (r, n) => formBoss(r) ? formBoss(r)(r, n) : isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'form-two state in the pancho ability' },
  'ability:Gains increased ASPD and periodically attacks all surrounding allied units': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'whirlwind in the pancho ability' },
  'ability:Attacks the unit with the highest DEF with its small arms, and reduces the target\'s DEF': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'burst shot in the pancho ability' },
  'ability:When Pancho defeats a unit or is defeated, increases the ASPD and Movement Speed of all enemy units': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'encourage in the pancho ability' },
  'talent:AttackSpeedUp': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'pancho form-two ASPD' },
  'talent:Encourage': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'pancho kill buff' },
  'talent:DeathEncourage': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'pancho death buff' },
  'skill:SummonFcanon': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'skill:SummonBmbmot': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'skill:WaterCannon': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'skill:Whirlwind': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'skill:BurstShoot': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'ability:Immune to Erosion. While in water, gains increased ATK and <$ba.invisible>Invisibility</>': {
    covers: r => sig(r, 'Swim', ['atk']) && r.talents.bb['Swim.atk'] >= 0,
    ability: { kind: 'swim', params: r => ({ atk: r.talents.bb['Swim.atk'] ?? 0 }) },
    note: 'immune to Erosion; while flooded, ATK +Swim.atk and Invisible', explains: /^Immune to Erosion\. While in water/ },
  'talent:Swim': { covers: r => sig(r, 'Swim', ['atk']), note: 'swim behaviour is attached by the handbook-line feature' },
  'ability:First Form': { covers: (r, n) => formBoss(r) ? formBoss(r)(r, n) : isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan' && (sig(r, 'Reborn', ['duration', 'location', 'reborn_invincible.duration']) || sig(r, 'Reborn', ['location'])) && r.skills.some(x => x.prefabKey === 'SummonBmbmot'),
    // A form boss's forms belong to its own contract, which also claims its skill wrappers.
    ability: r => formBoss(r) ? null : { kind: 'pancho', params: () => ({}) }, nativeClaim: (_p, n) => FORM_BOSS_ROOTS.some(k => n[k]) ? {} : { wrappers: 5 },
    note: 'Pancho: two forms, summons, water cannon, burst shot, whirlwind and form-two stats' },
  'ability:Summons <Kites> and <Pancho\'s Explosive Boats> in battle': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'summoned by the pancho ability' },
  'ability:Attacks the unit with the highest Max HP with its water cannon, continuously dealing Arts and <$ba.dt.erosion>Corrosion damage</>': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'water cannon in the pancho ability' },
  "ability:The first time HP drops to 0, jumps to a fixed spot and enters Second Form": { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'form transition in the pancho ability' },
  'ability:Second Form': { covers: (r, n) => formBoss(r) ? formBoss(r)(r, n) : isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'form-two state in the pancho ability' },
  'ability:Gains increased ASPD and periodically attacks all surrounding allied units': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'whirlwind in the pancho ability' },
  'ability:Attacks the unit with the highest DEF with its small arms, and reduces the target\'s DEF': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'burst shot in the pancho ability' },
  'ability:When Pancho defeats a unit or is defeated, increases the ASPD and Movement Speed of all enemy units': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'encourage in the pancho ability' },
  'talent:AttackSpeedUp': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'pancho form-two ASPD' },
  'talent:Encourage': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'pancho kill buff' },
  'talent:DeathEncourage': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'pancho death buff' },
  'skill:SummonFcanon': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'skill:SummonBmbmot': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'skill:WaterCannon': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'skill:Whirlwind': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'skill:BurstShoot': { covers: (r, n) => isBladeKnight(r) ? bladeNative(r, n) : r.key === 'enemy_1522_captan', note: 'handled by the pancho ability' },
  'ability:Immune to Erosion. While in water, gains increased ATK and <$ba.invisible>Invisibility</>': {
    covers: r => sig(r, 'Swim', ['atk']) && r.talents.bb['Swim.atk'] >= 0,
    ability: { kind: 'swim', params: r => ({ atk: r.talents.bb['Swim.atk'] ?? 0 }) },
    note: 'immune to Erosion; while flooded, ATK +Swim.atk and Invisible', explains: /^Immune to Erosion\. While in water/ },
  'talent:Swim': { covers: r => sig(r, 'Swim', ['atk']), note: 'swim behaviour is attached by the handbook-line feature' },
  'ability:Attacks deal damage to the target and all allied units in the target\'s four adjacent tiles, additionally inflicting <$ba.dt.erosion>Corrosion Damage</>': {
    covers: r => sig(r, 'EpDamage', ['attack@ep_damage_ratio']) && r.talents.bb['EpDamage.attack@ep_damage_ratio'] > 0,
    stageMultipliers: {'EpDamage.attack@ep_damage_ratio': value=>Number.isFinite(value)&&value>0},
    ability: { kind: 'splashCorrosion', params: r => ({ ratio: r.talents.bb['EpDamage.attack@ep_damage_ratio'] }) },
    note: 'primary and four-neighbour Corrosion equal to ATK × ep_damage_ratio', explains: /four adjacent tiles/ },
  // The Burn slugs (enemy_1305_mhslim[_2]) dispatch to their own contract (enemy-burn-slug-features.js).
  'talent:EpDamage': { covers: (r, n) => isBurnSlug(r) ? burnSlugNative(r, n) : isNethersea(r) ? netherseaNative(r, n) : sig(r, 'EpDamage', ['attack@ep_damage_ratio']),
    ability: r => isBurnSlug(r) ? BURN_SLUG_ABILITY : isNethersea(r) ? NETHERSEA_ABILITY(r) : null,
    // The Predator's BlockFree common ability is run by its netherseaPredator kind.
    nativeClaim: p => p.rootName.startsWith('enemy_1231_dsrunr') ? { active: 1 } : {},
    explains: (text, r) => isBurnSlug(r) ? BURN_SLUG_EXPLAINS(text) : isNethersea(r) && NETHERSEA_EXPLAINS(text, r),
    stageMultipliers: { 'EpDamage.attack@ep_damage_ratio': value => Number.isFinite(value) && value >= 0, 'EpDamage.ep_damage_ratio': value => Number.isFinite(value) && value >= 0 },
    note: 'splash erosion is attached by the handbook-line feature; the Burn slugs own their shot' },
  'ability:Attacks 2 targets simultaneously': { covers: r => r.applyWay === 'RANGED' && r.stats.rangeRadius > 0, trait: { maxTargets: 2 }, note: 'two ranged targets per attack' },
  // Kindling Revenant (14-18): both forms; talent:Passive, skill:Laser and skill:LaserS1 are shared keys (below).
  ...REVENANT_FEATURES,
  // PRTS, Source Code and the Mimic Machine (15-20, H15-4); talent:Reborn and skill:CardBoom are shared keys (below).
  ...PRTS_SOURCE_FEATURES,
  // Miner Guerrilla (chapter 16): a neutral route actor.
  ...MINER_GUERRILLA_FEATURES,
  // Chapter 16's army soldiers that engage Miner Guerrillas.
  ...ARMY_FEATURES,
  ...RAMPAGING_BEAST_FEATURES,
  ...STUPOR_FEATURES,
  ...YURODSTVO_FEATURES,
  ...LEAK_FEATURES,
  ...FIREWALL_FEATURES,
  ...LAST_BOSS_FEATURES,
  ...INK_FEATURES,
  ...WEALTH_FEATURES,
  // One key, two reviews: AMa-10 and its copies, and the chapter's last boss, whose wall is the same template's.
  'talent:DamageResistance': ((wall, last) => ({ ...wall, matchesRecord: r => isLastBoss(r) || wall.matchesRecord(r),
    covers: (r, n, ...rest) => isLastBoss(r) ? last.covers(r, n, ...rest) : wall.covers(r, n, ...rest),
    explains: (text, r) => !isLastBoss(r) && wall.explains(text),
    nativeClaim: (p, nat) => nat?.StepKill ? null : wall.nativeClaim(p, nat),
    ability: r => isLastBoss(r) ? null : wall.ability(r),
    note: `${wall.note} / ${last.note}` }))(FIREWALL_FEATURES['talent:DamageResistance'], LAST_BOSS_WALL),
  // One key, two bosses: 'Awaken' and AMa-10. A claim is counted per prefab, so 'Awaken''s is not AMa-10's.
  'skill:Blink': ((awake, isAma10) => ({ ...awake, matchesRecord: r => isAma10(r) || awake.matchesRecord(r),
    covers: (r, n, ...rest) => isAma10(r) ? FIREWALL_BLINK.covers(r, n, ...rest) : awake.covers(r, n, ...rest),
    explains: (text, r) => !isAma10(r) && awake.explains(text),
    nativeClaim: (p, nat) => nat?.HorizontalLineAttack ? null : awake.nativeClaim(p, nat),
    ability: r => isAma10(r) ? null : awake.ability,
    note: `${awake.note} / ${FIREWALL_BLINK.note}` }))(AWAKEN_BOSS_FEATURES['skill:Blink'], r => isAma10(r) || isTwin(r)),
}, isRevenant, REVENANT_SHARED_FEATURES, [REVENANT_FIRST, REVENANT_SECOND]), isPrtsBoss, PRTS_SOURCE_SHARED_FEATURES, [PRTS_SOURCE, MIMIC_MACHINE]));

/** Ability lines that carry a number: matched by pattern, then checked against the record. */
export const ENEMY_FEATURE_PATTERNS = Object.freeze([
  // 频次 ("Must be damaged N times to defeat"): N hits; the record's max HP is N.
  { re: /^Must be damaged (\d+) times to defeat$/, make: m => ({ covers: r => r.stats.maxHp === Number(m[1]), ability: { kind: 'times', params: () => ({ artsOnly: false }) },
    note: 'hit count equal to max HP' }) },
  { re: /^Must be damaged (\d+) times by Arts or True damage to defeat$/, make: m => ({ covers: r => r.stats.maxHp === Number(m[1]),
    ability: { kind: 'times', params: () => ({ artsOnly: true }) }, note: 'Arts/True hit count equal to max HP' }) },
  // "Can only be blocked by units with at least N Block": block weight N.
  { re: /^Can only be blocked by units with at least (\d+) Block$/, make: m => ({ covers: () => true, ability: { kind: 'blockWeight', params: () => ({ n: Number(m[1]) }) },
    note: 'block weight N' }) },
]);
/** The registered feature for an id, exact or by pattern. */
export function enemyFeature(id) {
  if (Object.hasOwn(ENEMY_FEATURES, id)) return ENEMY_FEATURES[id];
  if (!id.startsWith('ability:')) return null;
  const text = id.slice('ability:'.length);
  for (const p of ENEMY_FEATURE_PATTERNS) { const m = text.match(p.re); if (m) return p.make(m); }
  return null;
}

/** The features one compiled record uses. */
export function recordFeatureIds(record) {
  return [...new Set([
    ...record.abilities.map(a => `ability:${a.text}`),
    ...Object.keys(record.talents.groups).map(g => `talent:${g}`),
    ...record.skills.map(s => `skill:${s.prefabKey}`),
    ...(NATIVE_ONLY_FEATURES[record.key] ? [NATIVE_ONLY_FEATURES[record.key]].flat() : []),
  ])];
}

/** Small engine-facing properties owned by the same atomic feature as its
 * behavior. Catalogue/source records remain immutable. */
export function enemyRuntimeRecord(record) {
  if (!record?.abilities || !record.talents?.groups) return record;
  let out = record;
  for (const id of recordFeatureIds(record)) {
    const feature = enemyFeature(id);
    if (!feature?.unitProperties || feature.matchesRecord && !feature.matchesRecord(record)) continue;
    out = { ...out, ...feature.unitProperties };
  }
  return out;
}
