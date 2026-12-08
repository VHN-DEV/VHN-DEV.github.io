#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Retain the original serialized content of the enemy ability components that
reviewed enemy features read (shared/arkpedia/enemy-features.js).

Each component is located through the verified timing index
(data/arkpedia-enemy-clock-source.json) and kept as the exact canonical JSON whose
sha256 the index already records as originalDataSha256, so the content is tied to
the pinned CN bundles without re-trusting this script. Same-prefab MonoBehaviours
those components reference (validators, selectors), which the index does not
hash, are kept from the same hash-verified bundles with their own sha256. Buff
templates the kept content names are copied from the pinned Global
buff_template_data (data/arkpedia-mvp.json behaviors.source).

  python tools/arkpedia/extract-enemy-native-abilities.py [--check]
"""
import hashlib
import json
import math
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools/local-extract'))
import aklz4  # noqa: F401
import UnityPy

C = ROOT / '.cache/arkpedia/cn-native-source'
OUT = ROOT / 'data/arkpedia-enemy-native-abilities.json'
index_raw = (ROOT / 'data/arkpedia-enemy-clock-source.json').read_bytes()
index = json.loads(index_raw)
source = json.loads((ROOT / 'data/arkpedia-cn-enemy-native-source.json').read_bytes())
bundles = {r['path']: r for r in source['bundles']}
# Component object names whose content a reviewed feature reads.
OBJECTS = ['DefDown', 'enhance', 'Blink', 'enemy_1220_dzoms', 'enemy_1220_dzoms_2', 'enemy_1221_dzomg', 'enemy_1221_dzomg_2', 'ColdAttack', 'StunAttack', 'StormAura', 'Lasso', 'blink', 'dmg_res', 'buff_to_blocker', 'Boomb']
SCOPED_OBJECTS = {
    'enemy_1128_spmage': ['enemy_1128_spmage', 'Default', 'Attack', 'Trigger', 'ChargeAttack', 'YinYang'],
    'enemy_1128_spmage_2': ['enemy_1128_spmage_2', 'Default', 'Attack', 'Trigger', 'ChargeAttack', 'YinYang'],

    'enemy_1126_spslme': ['enemy_1126_spslme', 'Default', 'Combat', 'YinYang', 'Boom', 'BoomToSame', 'BoomToDiff', 'BoomHint', 'BoomTrigger', 'DefaultBoomFromYin', 'DefaultBoomFromYang', 'BoomFromYin', 'BoomFromYang'],
    'enemy_1126_spslme_2': ['enemy_1126_spslme_2', 'Default', 'Combat', 'YinYang', 'Boom', 'BoomToSame', 'BoomToDiff', 'BoomHint', 'BoomTrigger', 'DefaultBoomFromYin', 'DefaultBoomFromYang', 'BoomFromYin', 'BoomFromYang'],

    'enemy_1124_spbow': ['enemy_1124_spbow', 'Default', 'Attack', 'Trigger', 'YinYang'],
    'enemy_1124_spbow_2': ['enemy_1124_spbow_2', 'Default', 'Attack', 'Trigger', 'YinYang'],
    'enemy_1127_sptrkg': ['enemy_1127_sptrkg', 'Default', 'Combat', 'YinYang', 'BlockableTick', 'Passsive'],
    'enemy_1127_sptrkg_2': ['enemy_1127_sptrkg_2', 'Default', 'Combat', 'YinYang', 'BlockableTick', 'Passsive'],

    'enemy_1129_spklr': ['enemy_1129_spklr', 'Default', 'Combat', 'YinYang', 'AtkUp'],
    'enemy_1129_spklr_2': ['enemy_1129_spklr_2', 'Default', 'Combat', 'YinYang', 'AtkUp'],

    'enemy_1122_sphond': ['enemy_1122_sphond', 'Default', 'Combat', 'YinYang'],
    'enemy_1122_sphond_2': ['enemy_1122_sphond_2', 'Default', 'Combat', 'YinYang'],
    'enemy_1123_spsbr': ['enemy_1123_spsbr', 'Default', 'Combat', 'YinYang'],
    'enemy_1123_spsbr_2': ['enemy_1123_spsbr_2', 'Default', 'Combat', 'YinYang'],
    'enemy_1125_spshld': ['enemy_1125_spshld', 'Default', 'Combat', 'YinYang', 'Taunt'],
    'enemy_1125_spshld_2': ['enemy_1125_spshld_2', 'Default', 'Combat', 'YinYang', 'Taunt'],

    'enemy_1284_sgprst': ['enemy_1284_sgprst','Default','VG','Attack','Trigger','Passive','SelectVg'],

    'enemy_1403_gunsho': ['enemy_1403_gunsho','Default','Combat','Attack','Selector','CrossAttack'],
    'enemy_1403_gunsho_2': ['enemy_1403_gunsho_2','Default','Combat','Attack','Selector','CrossAttack'],
    'enemy_1404_msnip': ['enemy_1404_msnip','Default','Combat','Attack','Selector','CrossAttack','Invisible'],
    'enemy_1404_msnip_2': ['enemy_1404_msnip_2','Default','Combat','Attack','Selector','CrossAttack','Invisible'],
    'enemy_1409_bdguad': ['enemy_1409_bdguad','Default','Combat','Attack','Selector','CrossBomb','DmgResist'],
    'enemy_1409_bdguad_2': ['enemy_1409_bdguad_2','Default','Combat','Attack','Selector','CrossBomb','DmgResist'],
    'enemy_1299_ymkilr': ['enemy_1299_ymkilr','Default','Combat','Trigger','InvisibleCombat','Invisible'],
    'enemy_1299_ymkilr_2': ['enemy_1299_ymkilr_2','Default','Combat','Trigger','InvisibleCombat','Invisible'],
    'enemy_1184_cadkgt': ['enemy_1184_cadkgt','Mode','Attack','Trigger','ChargeAttack','Passive'],
    'enemy_1184_cadkgt_2': ['enemy_1184_cadkgt_2','Mode','Attack','Trigger','ChargeAttack','Passive'],
    'enemy_1184_cadkgt_3': ['enemy_1184_cadkgt_3','Mode','Attack','Trigger','ChargeAttack','Passive'],
    'enemy_2125_dylnpp': ['enemy_2125_dylnpp','Fly','Normal','Combat','Attack','CircleDamage'],
    'enemy_1309_mhboar': ['enemy_1309_mhboar','Default','Combat','Rush','FirstAttack','Crash'],
    'enemy_1309_mhboar_2': ['enemy_1309_mhboar_2','Default','Combat','Rush','FirstAttack','Crash'],
    'enemy_1191_krgrg': ['enemy_1191_krgrg','Default','Combat','unbalanced_bleed','Boom'],
    'enemy_1191_krgrg_2': ['enemy_1191_krgrg_2','Default','Combat','unbalanced_bleed','Boom'],
    'enemy_1512_mcmstr': ['enemy_1512_mcmstr','Default','Bird','Attack','Trigger','Combat','CutTree','bird_run','combat','Reborn','bomb[reborning]'],
    'enemy_1528_manfri': ['enemy_1528_manfri','Default','Pose','Reborn','Attack','Trigger','Funnel_rage_charge','Funnel_s1','Funnel_s1_charge','Funnel_rage','selector','Funnel_s2','trigger_abilities','Funnel_s2_charge','Funnel_common','Shield[disable]','Shield','aura'],
    'enemy_1432_lrccon': ['enemy_1432_lrccon','Default','Empty','Trigger','Passive','ApplyMark','Transport'],
    'enemy_1554_lrtsia': ['enemy_1554_lrtsia','Default','s1','s2','Attack','ShieldP1','ProjectileShieldP1','Selector','ProjectileShieldP1_core','CaptureSoulS1','HpCounter','SpawnLrcconTriggeredByHpLoss','SpawnLrccon','Doom','DuplicateLrccon','DamageBuffer','SelectLrccon','ShieldP2','ProjectileShieldP2_1','ProjectileShieldP2_1_core','ProjectileShieldP2_2','ProjectileShieldP2_2_core','PassiveP2','CaptureSoulS2','HpCounterP2','DoomP2','DuplicateLrcconP2TriggeredByHpLoss','DuplicateLrcconP2','SelectLrcconP2','DuplicateLrcconP3','PassiveP3','Wingame','Reborn','CaptureSoulReborn','Animation','Passive','RebornP1','RebornP2','Immune'],
    'enemy_1506_patrt': ['enemy_1506_patrt','Default','Rage','Combat','Shield','Taunt','ReleaseWave','Attack','Trigger','ThrowSpear[Rage]','immo_trigger[rage]','Strength','Reborn','Immo[Rage]','Selector','SleepImmune','OreImmune','immo_trigger[reborning]'],
    'enemy_1503_talula': ['enemy_1503_talula','Default','HalfState','Attack','Trigger','Combat','DragonFire','DanceFire','DragonFire[Half]','DanceFire[Half]','HalfHp'],
    'enemy_1107_uoffcr': ['enemy_1107_uoffcr','Default','Attack','Combat','Trigger'],
    'enemy_1363_spnshd': ['enemy_1363_spnshd','BmbcarBuff'],
    'enemy_1363_spnshd_2': ['enemy_1363_spnshd_2','BmbcarBuff'],
    'enemy_1366_dcolle': ['enemy_1366_dcolle','Default','Attack','Collect','Passive'],
    'enemy_1366_dcolle_2': ['enemy_1366_dcolle_2','Default','Attack','Collect','Passive'],
    'enemy_1365_spnwiz': ['enemy_1365_spnwiz','Default','Ghost','Attack','Reborn','Reborning','Passive','Revive'],
    'enemy_1365_spnwiz_2': ['enemy_1365_spnwiz_2','Default','Ghost','Attack','Reborn','Reborning','Passive','Revive'],
    'enemy_1368_spilot': ['enemy_1368_spilot','Default','ChargeOre','DebuffAura','Attack','Charge','Aura','Reborn'],
    'enemy_1547_blord': ['enemy_1547_blord','Default','Attack','Selector','BloodFog','BloodFountain','BldoreMark'],
    'enemy_1547_blord_2': ['enemy_1547_blord_2','Default','Combat','Attack','BloodFog2','BloodFountain1','BloodFountain2','BloodFountain3','FountainDamage','FountainAlarm','FountainMark','FountainHint','FountainKillSelector','HpAuraCtrl','HpAura','Resistance','HpRecover','KillBmbcar'],
    'enemy_10072_mpprhd': ['enemy_10072_mpprhd','Default','SpawnEnemy','SpawnTrap','Ability0','GrabBegin','GrabEnd','Click','Angry'],
    'enemy_3010_mcreep': ['enemy_3010_mcreep','Default','Selector','Attack','TileEscapeShadowManager','GetHeal','FearLoseBlood','Passive'],
    'enemy_10120_uaghst': ['enemy_10120_uaghst','Default','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep'],
    'enemy_10120_uaghst_2': ['enemy_10120_uaghst_2','Default','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep'],
    'enemy_10124_uashld': ['enemy_10124_uashld','Default','Combat','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep','ExtraPower'],
    'enemy_10124_uashld_2': ['enemy_10124_uashld_2','Default','Combat','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep','ExtraPower'],
    'enemy_10121_uasnip': ['enemy_10121_uasnip','Default','Combat','Selector','Attack','ExtraPowerListener','Passive'],
    'enemy_10121_uasnip_2': ['enemy_10121_uasnip_2','Default','Combat','Selector','Attack','ExtraPowerListener','Passive'],
    'enemy_10122_uacann': ['enemy_10122_uacann','Default','Selector','Attack','ProjectileBoomRange','Passive'],
    'enemy_10122_uacann_2': ['enemy_10122_uacann_2','Default','Selector','Attack','ProjectileBoomRange','Passive'],
    'enemy_10123_uareap': ['enemy_10123_uareap','Default','Combat','Selector','Attack','PowerEffectManager','AssignAddtionCnt','MainMultiRangedAttack','SkyProjectile','Passive','SelectNearestMcreep','BlockMcreep'],
    'enemy_10123_uareap_2': ['enemy_10123_uareap_2','Default','Combat','Selector','Attack','PowerEffectManager','AssignAddtionCnt','MainMultiRangedAttack','SkyProjectile','Passive','SelectNearestMcreep','BlockMcreep','AttackParam','KillBonusAura'],
    'enemy_10125_uacomd': ['enemy_10125_uacomd','Default','Combat','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep','AuraOverseeBattle'],
    'enemy_10125_uacomd_2': ['enemy_10125_uacomd_2','Default','Combat','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep','AuraOverseeBattle'],
    'enemy_1571_mirbst': ['enemy_1571_mirbst','Default','M1','M2','Combat','Selector','Attack','M0CrazyBonus','RunController','M0Passive','RunToNearestHole','M1Passive','StartRun','M2LimitCrazyBonus','AttackParam','Effect','Passive','ThrowStone','TraceTarget','TileSelector','IncreasedDamage','HpRatioCtrl','RecordCharacterDamage'],
    'enemy_10128_fearpj': ['enemy_10128_fearpj','Default','Die','Combat','Selector','Attack','BornEffect'],
    'enemy_1572_folchr': ['enemy_1572_folchr','Default','M1','M2','Selector','Attack','MovedShadowTile','FogProjectile','FogEffect','GuoDu','M0Reborn','ExitBanCameraMove','RangeAttack','PowerAttack','M1Passive','ReviveEnd','AttributeUpdate','HpRatioTriggerS2','Effect','SummonFearpj','M2AOE','AttractMcreep','SelectMcreep','Passive'],
    'enemy_10201_muinf': ['enemy_10201_muinf','Default','Combat','MuradPollut'],
    'enemy_10201_muinf_2': ['enemy_10201_muinf_2','Default','Combat','MuradPollut'],
    'enemy_10202_mubow': ['enemy_10202_mubow','Default','S1','Selector','Attack','Ability0','MuradPollut'],
    'enemy_10202_mubow_2': ['enemy_10202_mubow_2','Default','S1','Selector','Attack','Ability0','MuradPollut'],
    'enemy_10211_murad': ['enemy_10211_murad','Default','S1','Selector','Attack','Ability0','HideRoundLaser','RoundLaser','LevelUp','CheckAppear'],
    'enemy_10203_mumag': ['enemy_10203_mumag','Default','Selector','Attack','ChargeRift'],
    'enemy_10204_mudia': ['enemy_10204_mudia','Default','Combat','SummonSelf','MuradPollut'],
    'enemy_10204_mudia_2': ['enemy_10204_mudia_2','Default','Combat','SummonSelf','MuradPollut'],
    'enemy_10206_muveg': ['enemy_10206_muveg','Default','Combat','MuradPollut','ReverseDamage'],
    'enemy_10207_mubrut': ['enemy_10207_mubrut','Default','S1','Combat','Ability0','MuradPollut'],
    'enemy_10208_mucow': ['enemy_10208_mucow','Default','Combat','DeadSummon'],
    'enemy_1590_muama': ['enemy_1590_muama','Default','Selector','Attack','Blink','SameTargetAtkUp','DamageResistance','HorizontalLineAttack','VerticalLine'],
    'enemy_1591_mutwin': ['enemy_1591_mutwin','Default','Selector','Attack','Blink','SameTargetAtkUp','DamageResistance','HorizontalLineAttack','VerticalLine','FakeDeath','Reborn','PassiveBuff'],
    'enemy_1591_mutwin_2': ['enemy_1591_mutwin_2','Default','Selector','Attack','Blink','SameTargetAtkUp','DamageResistance','HorizontalLineAttack','VerticalLine','FakeDeath','Reborn','PassiveBuff'],
    'enemy_1593_musnake': ['enemy_1593_musnake','Default','Combat','Attack','GlobalLineAttack','Injured','TimeOut','StepKill','DamageResistance','InitFireButton'],
    'enemy_1265_durcar': ['enemy_1265_durcar','Default','HitTurngear','HitAlly','HitEnemy','Suicide','Boom','Immune','IgnoreEvade','Log'],
    'enemy_10164_tjgxb': ['enemy_10164_tjgxb','Default','1','2','Combat'],
    'enemy_10164_tjgxb_2': ['enemy_10164_tjgxb_2','Default','1','2','Combat'],
    'enemy_10165_tjggb': ['enemy_10165_tjggb','Default','Attack','Selector'],
    'enemy_10165_tjggb_2': ['enemy_10165_tjggb_2','Default','Attack','Selector'],
    'enemy_10166_tjgdlb': ['enemy_10166_tjgdlb','Default','Combat','1'],
    'enemy_10166_tjgdlb_2': ['enemy_10166_tjgdlb_2','Default','Combat','1'],
    'enemy_3012_tjgcb': ['enemy_3012_tjgcb','Default','1','Combat'],
    'enemy_10167_tjgsfj': ['enemy_10167_tjgsfj','Default','Attack','Selector','write','1'],
    'enemy_10167_tjgsfj_2': ['enemy_10167_tjgsfj_2','Default','Attack','Selector','write','1'],
    'enemy_3013_tjglb': ['enemy_3013_tjglb','Default','1','2','Combat'],
    'enemy_10058_cjfrog': ['enemy_10058_cjfrog','Default','Melee','Attack','Combat','Selector','Prey','Ability0'],
    'enemy_10058_cjfrog_2': ['enemy_10058_cjfrog_2','Default','Melee','Attack','Combat','Selector','Prey','Ability0'],
    'enemy_10173_tjgbsf': ['enemy_10173_tjgbsf','Default','Attack','Selector','write','1'],
    'enemy_10173_tjgbsf_2': ['enemy_10173_tjgbsf_2','Default','Attack','Selector','write','1'],
    'enemy_10169_tjgtsz': ['enemy_10169_tjgtsz','Default','1','Attack','Selector','erase','Passive'],
    'enemy_10169_tjgtsz_2': ['enemy_10169_tjgtsz_2','Default','1','Attack','Selector','erase','Passive'],
    'enemy_10168_tjgly': ['enemy_10168_tjgly','Default','Combat','dive','surface','1'],
    'enemy_10168_tjgly_2': ['enemy_10168_tjgly_2','Default','Combat','dive','surface','1'],
    'enemy_10210_muwiz': ['enemy_10210_muwiz','Default','Selector','Attack','GetShield','LockDamage','MuradPollut','Shiled','StealAtk'],
    'enemy_10209_mubag': ['enemy_10209_mubag','Default','Combat','Attack','TraceTarget','GroupTraceSelector','MuradSelector','DefaultTraceSelector','AoeDamage','ReachedAura','Selector','AtkUp'],
    'enemy_10209_mubag_2': ['enemy_10209_mubag_2','Default','Combat','Attack','TraceTarget','GroupTraceSelector','MuradSelector','DefaultTraceSelector','AoeDamage','ReachedAura','Selector','AtkUp'],
    'enemy_10208_mucow_2': ['enemy_10208_mucow_2','Default','Combat','DeadSummon'],
    'enemy_10207_mubrut_2': ['enemy_10207_mubrut_2','Default','S1','Combat','Ability0','MuradPollut'],
    'enemy_10206_muveg_2': ['enemy_10206_muveg_2','Default','Combat','MuradPollut','ReverseDamage'],
    'enemy_10205_mufly': ['enemy_10205_mufly','Default','S1','S2','Combat','Attack','ReachedAura','TraceTarget','GroupTraceSelector','ParallelGroupselector','Selector0','Selector1','DefaultTraceSelector','DefaultBoom','S1Boom','S2Boom','Charge','Ability0'],
    'enemy_10205_mufly_2': ['enemy_10205_mufly_2','Default','S1','S2','Combat','Attack','ReachedAura','TraceTarget','GroupTraceSelector','ParallelGroupselector','Selector0','Selector1','DefaultTraceSelector','DefaultBoom','S1Boom','S2Boom','Charge','Ability0'],
    'enemy_10203_mumag_2': ['enemy_10203_mumag_2','Default','Selector','Attack','ChargeRift'],
    'enemy_10126_rkbomb': ['enemy_10126_rkbomb','Default','M1','Combat','Selector','Attack','Shield','M1Start','Passive','SelectNearestMcreep','BlockMcreep'],
    'enemy_10126_rkbomb_2': ['enemy_10126_rkbomb_2','Default','M1','Combat','Selector','Attack','Shield','M1Start','Passive','SelectNearestMcreep','BlockMcreep'],
    'enemy_10127_rkmbst': ['enemy_10127_rkmbst','Default','M1','Combat','Selector','Attack','M0Shield','M0Passive','M1Start','Passive','SelectNearestMcreep','BlockMcreep'],
    'enemy_10127_rkmbst_2': ['enemy_10127_rkmbst_2','Default','M1','Combat','Selector','Attack','M0Shield','M0Passive','M1Start','Passive','SelectNearestMcreep','BlockMcreep'],
    'enemy_1564_mpprts': ['enemy_1564_mpprts','Default','Dizzy','Attack','Ability0','DizzyEnd','TimeUp'],
    'enemy_1565_mpprme': ['enemy_1565_mpprme','Default','FlyMode_P1','Normal_P2','FlyMode_P2','FlyMode_Ray_P2','Combat','Attack','Selector','Reborn','RebornAnim','FireBall','StartFlyP1','StartFlyP2','StartFlyRay','CardBoom','MoveFly_p1','MoveFly_p2','FlyRay','Ray','Land','LandP2','Skill_4_End','Ability0','Ability1','Spawn','BindPrts'],
    'enemy_1553_lrdead': ['enemy_1553_lrdead','Default','S1','Attack','Trigger','Laser','LaserS1','LaserHalfHp','Suicide','Selector','SelectP1','SelectCore','Immunes','Fx'],
    'enemy_1553_lrdead_2': ['enemy_1553_lrdead_2','Default','S1','S2','S3','Empty','Trigger','LaserDefault','LaserS1','LaserS2','LaserS3','Passive','CtrlGuns','Selector','SelectCore','SelectGun'],
    'enemy_1369_bmbcar1': ['enemy_1369_bmbcar1','Default','Attack','Selector','Explosion','Summon','SpCtrl','MoveBackwards','Passive'],
    'enemy_1370_bmbcar2': ['enemy_1370_bmbcar2','Default','Attack','Passive'],
    'enemy_1109_uabone': ['enemy_1109_uabone','Default','Attack','Combat','Trigger'],
    'enemy_1109_uabone_2': ['enemy_1109_uabone_2','Default','Attack','Combat','Trigger'],
    'enemy_1107_uoffcr_2': ['enemy_1107_uoffcr_2','Default','Attack','Combat','Trigger'],
    'enemy_1111_ucommd': ['enemy_1111_ucommd','Default','Attack','Combat','Trigger'],
    'enemy_1111_ucommd_2': ['enemy_1111_ucommd_2','Default','Attack','Combat','Trigger'],
    'enemy_3002_ftrtal': ['enemy_3002_ftrtal','Default','HalfState','Attack','Trigger','DragonFire','DanceFire','DragonFire[Half]','DanceFire[Half]','HalfHp','NeutralTag','Dead','Log'],
    'enemy_3002_ftrtal_s': ['enemy_3002_ftrtal_s','Default','HalfState','Attack','Trigger','DragonFire','DanceFire','DragonFire[Half]','DanceFire[Half]','HalfHp','NeutralTag','EffectsBuff','Dead'],
    'enemy_1115_embald': ['enemy_1115_embald','Default','Attack','Trigger','Invincible','BringDown','BlockFree'],
    'enemy_1505_frstar': ['enemy_1505_frstar','Default','Attack','Trigger','ArcticBlast','IceShield','Reborn','SleepImmune'],
    'enemy_2003_rockman': ['enemy_2003_rockman','Default','Combat','Attack','Trigger','StunAttack'],
    'enemy_2004_balloon': ['enemy_2004_balloon','Default','Fly','Combat','Trigger','Attack','Effect','TakeOff','Selector'],
    'enemy_2013_csbot': ['enemy_2013_csbot','Default','Combat','Poison'],
    'enemy_1307_mhrhcr': ['enemy_1307_mhrhcr','Default','Combat','Weakness','WeaknessUI'],
    'enemy_1307_mhrhcr_2': ['enemy_1307_mhrhcr_2','Default','Combat','Weakness','WeaknessUI'],
    'enemy_1395_dhxts': ['enemy_1395_dhxts','Default','Combat','Attack','Selector','TL','Passive'],
    'enemy_1395_dhxts_2': ['enemy_1395_dhxts_2','Default','Combat','Attack','Selector','TL','Passive'],
    'enemy_1326_cbagen': ['enemy_1326_cbagen','Default','Combat','ReduceBlockCnt'],
    'enemy_1326_cbagen_2': ['enemy_1326_cbagen_2','Default','Combat','ReduceBlockCnt'],
    'enemy_1435_dsflys': ['enemy_1435_dsflys','Default','Attack','Selector','0','1','KilledToLog'],
    'enemy_1435_dsflys_2': ['enemy_1435_dsflys_2','Default','Attack','Selector','0','1','KilledToLog'],
    'enemy_1331_cbsisy': ['enemy_1331_cbsisy','Default','Combat','AttackTrigger','AttackTriggerForRistar','AntiRistar','RistarSpeedDown','FourDirAttackIdle','FourDirAttackMove','FourDirAttackForRistar','Selecter','CloseAttack','Selector','CloseAttackForRistar'],
    'enemy_1331_cbsisy_2': ['enemy_1331_cbsisy_2','Default','Combat','AttackTrigger','AttackTriggerForRistar','AntiRistar','RistarSpeedDown','FourDirAttackIdle','FourDirAttackMove','FourDirAttackForRistar','Selecter','CloseAttack','Selector','CloseAttackForRistar'],
    'enemy_1436_dsdivi': ['enemy_1436_dsdivi','Default','Attack','Selector','0','KilledToLog'],
    'enemy_1436_dsdivi_2': ['enemy_1436_dsdivi_2','Default','Attack','Selector','0','KilledToLog'],
    'enemy_1183_mlasrt': ['enemy_1183_mlasrt','Default','Trigger','Attack','PowerAttack','EpDamage'],
    'enemy_1183_mlasrt_2': ['enemy_1183_mlasrt_2','Default','Trigger','Attack','PowerAttack','EpDamage'],
    'enemy_1183_mlasrt_3': ['enemy_1183_mlasrt_3','Default','Trigger','Attack','PowerAttack','EpDamage','Passive'],
    'enemy_1305_mhslim': ['enemy_1305_mhslim','Default','Combat','Attack','Selector','EpDamage','LogKilled'],
    'enemy_1305_mhslim_2': ['enemy_1305_mhslim_2','Default','Combat','Attack','Selector','EpDamage','LogKilled'],
    'enemy_1233_dsshtr': ['enemy_1233_dsshtr','Default','Attack','Selector','EpDamage'],
    'enemy_1233_dsshtr_2': ['enemy_1233_dsshtr_2','Default','Attack','Selector','EpDamage'],
    'enemy_1231_dsrunr': ['enemy_1231_dsrunr','Default','Combat','BlockFree','Evade','EpDamage','CommonAbilities'],
    'enemy_1231_dsrunr_2': ['enemy_1231_dsrunr_2','Default','Combat','BlockFree','Evade','EpDamage','CommonAbilities'],
    'enemy_1301_ymcnon': ['enemy_1301_ymcnon','Default','Attack','Trigger'],
    'enemy_1301_ymcnon_2': ['enemy_1301_ymcnon_2','Default','Attack','Trigger'],
    'enemy_1302_ymtro': ['enemy_1302_ymtro','Default','ClosedBus','Combat','Bus','BusMark','Selector','Others'],
    'enemy_1302_ymtro_2': ['enemy_1302_ymtro_2','Default','ClosedBus','Combat','Bus','BusMark','Selector','Others'],
    'enemy_1336_bldbat': ['enemy_1336_bldbat','Default','Attack','Selector','BloodHit'],
    'enemy_1336_bldbat_2': ['enemy_1336_bldbat_2','Default','Attack','Selector','BloodHit'],
    'enemy_1337_bhrknf': ['enemy_1337_bhrknf','Default','Combat','Attack','Selector','CostMeleeAttack','CostRangedAttack'],
    'enemy_1337_bhrknf_2': ['enemy_1337_bhrknf_2','Default','Combat','Attack','Selector','CostMeleeAttack','CostRangedAttack'],
    'enemy_1440_dselec': ['enemy_1440_dselec','Default','Combat','Attack','Selector','0','KilledToLog'],
    'enemy_1440_dselec_2': ['enemy_1440_dselec_2','Default','Combat','Attack','Selector','0','KilledToLog'],
    'enemy_8017_vcblva': ['enemy_8017_vcblva','Default','Combat','block_tile'],
    'enemy_8013_mcnrsh': ['enemy_8013_mcnrsh','Default','rush','crash'],
    'enemy_8015_mcnrhd': ['enemy_8015_mcnrhd','Default','Attack','Selector','multiAttack','special','reborn','rest','rest_end'],
    'enemy_2006_flsnip': ['enemy_2006_flsnip','Default','Attack','Trigger','Invincible','Log','CriticalHit','SummonBallis','BlockFree'],
    'enemy_1227_dair': ['enemy_1227_dair','Default','Attack','Trigger','hide','charge_trigger','periodic_damage','charge'],
    'enemy_1227_dair_2': ['enemy_1227_dair_2','Default','Attack','Trigger','hide','charge_trigger','periodic_damage','charge'],
    'enemy_1223_dmech': ['enemy_1223_dmech','Default','Combat','Trigger','charge_gunctrl','trigger','deathrattle'],
    'enemy_1223_dmech_2': ['enemy_1223_dmech_2','Default','Combat','Trigger','charge_gunctrl','trigger','deathrattle'],
    'enemy_1314_wdnjd': ['enemy_1314_wdnjd', 'CivilianMode', 'EnemyMode', 'Combat', 'Attack', 'civilianModeTalent', 'EnhancedAttack', 'moveSpeed', 'pretending', 'SwitchMode', 'CommonAbilities', 'Talents'],
    'enemy_1313_wdfmr': ['enemy_1313_wdfmr', 'CivilianMode', 'Combat', 'Attack', 'civilianModeTalent', 'civilianTalent', 'Talents'],
    'enemy_1313_wdfmr_2': ['enemy_1313_wdfmr_2', 'CivilianMode', 'Combat', 'Attack', 'civilianModeTalent', 'civilianTalent', 'Talents'],
    'enemy_1316_wdpjd': ['enemy_1316_wdpjd', 'CivilianMode', 'EnemyMode', 'Combat', 'Attack', 'civilianModeTalent', 'pretending', 'SwitchMode', 'CommonAbilities', 'Talents'],
    'enemy_1316_wdpjd_2': ['enemy_1316_wdpjd_2', 'CivilianMode', 'EnemyMode', 'Combat', 'Attack', 'civilianModeTalent', 'pretending', 'SwitchMode', 'CommonAbilities', 'Talents'],
    'enemy_1314_wdnjd_2': ['enemy_1314_wdnjd_2', 'CivilianMode', 'EnemyMode', 'Combat', 'Attack', 'civilianModeTalent', 'EnhancedAttack', 'moveSpeed', 'pretending', 'SwitchMode', 'CommonAbilities', 'Talents'],
    'enemy_1315_wdyjd': ['enemy_1315_wdyjd', 'CivilianMode', 'EnemyMode', 'Combat', 'Attack', 'civilianModeTalent', 'enemyModeTalent', 'moveSpeed', 'pretending', 'SwitchMode', 'CommonAbilities', 'Talents'],
    'enemy_1315_wdyjd_2': ['enemy_1315_wdyjd_2', 'CivilianMode', 'EnemyMode', 'Combat', 'Attack', 'civilianModeTalent', 'enemyModeTalent', 'moveSpeed', 'pretending', 'SwitchMode', 'CommonAbilities', 'Talents'],
    'enemy_1540_wdncr': ['enemy_1540_wdncr', 'Default', 'Attack', 'Selector', 'Skills', 'detectAll', 'Talents', 'invincibleAndBlockFree'],
    'enemy_1541_wdslms': ['enemy_1541_wdslms', 'CivilianMode', 'Default', 'Combat', 'Attack', 'civilianModeTalent', 'Talent', 'invincibleAndBloackFree', 'pretending', 'SwitchMode', 'CommonAbilities', 'Talents'],
    'enemy_1542_wdslm': ['enemy_1542_wdslm', 'CivilianMode', 'Combat', 'Attack', 'Talents', 'civilianModeTalent', 'P1', 'Trigger', 'P1SummonStand', 'P1TriggerSyncAttack', 'P1TryAddReduceDamageEffect', 'P1SummonHLevel', 'Skills', 'syncAttackP1', 'Selector', 'P2', 'P2Passive', 'P2TriggerSyncAttack', 'P2TriggerSyncAttackWithSummon', 'P2HalfHPFlag', 'syncAttackP2', 'syncAttackWithSummon', 'halfHPSummon', 'AddSelectBuff', 'AddBuff', 'standRegisterList', 'pretending', 'Immune', 'invincibleStack', 'reduceDamage', 'splitDamage', 'KillAll', 'disappearInvincible', 'reborn', 'auraDotDamage', 'validator', 'CommonAbilities', 'SwitchMode'],
    'enemy_1542_wdslm_2': ['enemy_1542_wdslm_2', 'CivilianMode', 'Combat', 'Attack', 'Talents', 'civilianModeTalent', 'P1', 'Skills', 'syncAttackP1', 'Selector', 'reduceDamageEffect', 'P2', 'P2Passive', 'syncAttackP2', 'syncAttackWithSummon', 'P3', 'Trigger', 'standRegisterList', 'registerSelf', 'pretending', 'Immune', 'invincibleStack', 'reduceDamage', 'splitDamage', 'KillAll', 'disappearInvincible', 'reborn', 'auraDotDamage', 'validator', 'rebornSwithMode', 'CommonAbilities', 'SwitchMode'],
    'enemy_1542_wdslm_3': ['enemy_1542_wdslm_3', 'Default', 'Combat', 'Skills', 'syncAttackP2', 'Selector', 'syncAttackWithSummon', 'Talents', 'reduceDamageEffect', 'standRegisterList', 'registerSelf', 'Immune', 'reduceDamage', 'splitDamage', 'KillAll', 'trySyncHostP2HalfHpInvincible', 'disappearInvincible'],
    'enemy_1542_wdslm_4': ['enemy_1542_wdslm_4', 'Default', 'Attack', 'Trigger', 'Talents', 'immune', 'invicible', 'unmovable', 'suicideAndSummon'],
    'enemy_1323_wdbshd': ['enemy_1323_wdbshd', 'Default', 'Attack', 'Selector', 'Talents', 'lossHP'],
    'enemy_1534_stmkgt2': ['enemy_1534_stmkgt2', 'Second', 'HeroBomb', 'Combat', 'Attack', 'NeverTrigger', 'TriggerHeroBomb', 'HeroBomb[failure]', 'FlyToMoon', 'MaxHpDes', 'BombAttack', 'DownToTile', 'Reborn', 'kill', 'Zantetsuken'],
    'enemy_1533_stmkgt': ['enemy_1533_stmkgt', 'First', 'Second', 'HeroBomb_1', 'HeroBomb_2', 'Combat', 'Attack', 'NeverTrigger', 'Boost', 'SelectTrigger', 'TriggerHeroBomb', 'TriggerHeroBomb_2', 'HeroBomb[first_state]', 'HeroBomb[second_state]', 'FlyToMoon', 'MarkMaxHpDes', 'BombAttack', 'DownToTile', 'Reborn', 'BornWeak', 'Zantetsuken'],
    'enemy_1515_bsnake': ['enemy_1515_bsnake','Default','Reborn','ScreenAttack','FinalScreenAttack','Attack','Trigger','Ignite','DragonFireExplode','Selector','SummonFlame','TrackAtNextWave','ReleaseWave','Efffect','EffectAura','Protect','Fire','Hint'],
    'enemy_1510_frstar2': ['enemy_1510_frstar2','Default','Reborn','Attack','Trigger','IceShield','IceBurst','IceShield[Reborn]','IceBurst[Reborn]','SummonFrosts','SleepImmune','AttackFreeze'],
    'enemy_1510_frstar2_s': ['enemy_1510_frstar2_s','Default','Fake_Combat','Fake_Attack','Trigger','IceShield','IceBurst','blood','SleepImmune'],
    'enemy_1507_mephi': ['enemy_1507_mephi','Default','Heal','HealAura','Trigger'],
    'enemy_1508_faust': ['enemy_1508_faust','Default','Attack','Trigger','Invincible','CriticalHit','SummonBallis','BlockFree'],
    'enemy_2008_flking': ['enemy_2008_flking','Default','Ignite','Attack','Combat1','Combat2','Combat','Trigger','RefreshShield','AtkDown','PassiveEffect'],
    'enemy_1438_dspred': ['enemy_1438_dspred','Default','1','Attack','Combat','Selector','0','KilledToLog'],
    'enemy_1438_dspred_2': ['enemy_1438_dspred_2','Default','1','Attack','Combat','Selector','0','KilledToLog'],
    'enemy_1514_smephi': ['enemy_1514_smephi','Default','Shield','Rage','Attack','Trigger','Heal','PoisonRelease','ReleaseWave','rage_aura','HealAura','ReleaseWave_Sheild','PoisonRelease_Rage','rage_aura_state_3','poison_trigger_giver','immune','Reborn','Blink','Poison','Selector','smephi_state_2[recover]','smephi_state_3[recover]','LogBorn','LogKill'],
    'enemy_1523_mandra': ['enemy_1523_mandra','P1','P1_NoStoneSkin','P2','P2_NoStoneSkin','Combat','NeverTrigger','StoneSkin','PetrifiedRay','Trigger','ReSummonStoneSkin','Attack','StoneSkin_2_fly','StoneSkin_2','SummonDupilr','Summon','Pull','selector','SummonStoneSkin','SummonStoneSkin_2','SelfStun','Reborn','Passives','TileSpawn'],
    'enemy_1536_ncrmcr': ['enemy_1536_ncrmcr','Default','Reborn','Attack','Combat','Trigger','Selector','Chain_1','Chain_2','Sacrifice_1','Sacrifice_2','Arson','Arson_trigger','AtkUp','Passive_trigger','Combat_scale','Aura','Validator_1','Validator_2','Mark'],
    'enemy_1527_martyr': ['enemy_1527_martyr','M1','M2','Attack','Trigger','BounceAttackP1','BounceAttackP2','Reborn','SmokeBombTriggerP1','SmokeBombTriggerP2','PassiveP2','NoonArrived','ScanAll','HitSelected','Selector','SmokeBomb','SmokeProjectile','SmokeEffect','TileSelector'],
    'enemy_1520_empgrd': ['enemy_1520_empgrd','Default','Reborn','Trigger','Attack','Selector','BlackRingP1','BlackRingP2','DamageBuffer','BlackFogTriggerP1','BlackFogTriggerP2','MarkSelf','Combat','BlackRing','Rest','WakeUp','AOE','TileSelector','FogProjectile','FogEffect','BlackFog'],

    'enemy_1281_sgcar': ['enemy_1281_sgcar','Default','Special','Combat','Passive','DeathRattle'],
    'enemy_1281_sgcar_2': ['enemy_1281_sgcar_2','Default','Special','Combat','Passive','DeathRattle'],
    'enemy_1280_sgmag': ['enemy_1280_sgmag','Default','Attack','Trigger','AddVG','Passive','SelectVg','CooldownTrigger'],
    'enemy_1280_sgmag_2': ['enemy_1280_sgmag_2','Default','Attack','Trigger','AddVG','Passive','SelectVg','CooldownTrigger'],
    'enemy_1282_sgelder': ['enemy_1282_sgelder','Mode','Combat','AuraVG','SelectVg'],
    'enemy_1282_sgelder_2': ['enemy_1282_sgelder_2','Mode','Combat','AuraVG','SelectVg'],
    'enemy_1283_sgkill': ['enemy_1283_sgkill','Mode','Attack','Trigger','Passive','Invisible'],
    'enemy_1283_sgkill_2': ['enemy_1283_sgkill_2','Mode','Attack','Trigger','Passive','Invisible'],
    'enemy_1278_sgbow': ['enemy_1278_sgbow','Default','VG','Attack','Trigger','Passive','VGCheck'],
    'enemy_1278_sgbow_2': ['enemy_1278_sgbow_2','Default','VG','Attack','Trigger','Passive','VGCheck'],

    'enemy_1277_sgman': ['enemy_1277_sgman','Default','Combat','DeathRattle','SelectVg'],
    'enemy_1277_sgman_2': ['enemy_1277_sgman_2','Default','Combat','DeathRattle','SelectVg'],
    'enemy_1279_sgbdg': ['enemy_1279_sgbdg','Default','Combat','DeathRattle','SelectVg'],
    'enemy_1279_sgbdg_2': ['enemy_1279_sgbdg_2','Default','Combat','DeathRattle','SelectVg'],

    'enemy_1356_egun': ['enemy_1356_egun','Default','Attack','Selector','Ability0','over_energy','blacksteel_energy','AddEnergy'],
    'enemy_1356_egun_2': ['enemy_1356_egun_2','Default','Attack','Selector','Ability0','over_energy','blacksteel_energy','AddEnergy'],
    'enemy_1352_eslime': ['enemy_1352_eslime','Default','Combat','Boom'],
    'enemy_1352_eslime_2': ['enemy_1352_eslime_2','Default','Combat','Boom'],
    'enemy_1355_mrfly': ['enemy_1355_mrfly','Default','EmptyCombat','magdef_add'],
    'enemy_1355_mrfly_2': ['enemy_1355_mrfly_2','Default','EmptyCombat','magdef_add'],
    'enemy_1357_erob': ['enemy_1357_erob','Default','Combat','Ability0','over_energy','blacksteel_energy','steal_energy'],
    'enemy_1357_erob_2': ['enemy_1357_erob_2','Default','Combat','Ability0','over_energy','blacksteel_energy','steal_energy'],

    'enemy_1359_ekulsr': ['enemy_1359_ekulsr','Default','Combat','Attack','Selector','Ability0','over_energy','blacksteel_energy','dec_energy'],
    'enemy_1359_ekulsr_2': ['enemy_1359_ekulsr_2','Default','Combat','Attack','Selector','Ability0','over_energy','blacksteel_energy','dec_energy'],

    'enemy_1353_esabr': ['enemy_1353_esabr','Default','Combat','Ability0','over_energy','blacksteel_energy','dec_energy'],
    'enemy_1353_esabr_2': ['enemy_1353_esabr_2','Default','Combat','Ability0','over_energy','blacksteel_energy','dec_energy'],
    'enemy_1354_eghost': ['enemy_1354_eghost','Default','Combat','Ability0','over_energy','blacksteel_energy','dec_energy'],
    'enemy_1354_eghost_2': ['enemy_1354_eghost_2','Default','Combat','Ability0','over_energy','blacksteel_energy','dec_energy'],
    'enemy_1358_esheld': ['enemy_1358_esheld','Default','Combat','Ability0','over_energy','blacksteel_energy','dec_energy'],
    'enemy_1358_esheld_2': ['enemy_1358_esheld_2','Default','Combat','Ability0','over_energy','blacksteel_energy','dec_energy'],

    'enemy_5021_tmagfd': ['enemy_5021_tmagfd','Default','Attack','Trigger','NpcEffect'],
    'enemy_1391_dhbow': ['enemy_1391_dhbow','MagicMode','PhyMode','Attack','Selector','Passive'],
    'enemy_1391_dhbow_2': ['enemy_1391_dhbow_2','MagicMode','PhyMode','Attack','Selector','Passive'],
    'enemy_1179_aruarw': ['enemy_1179_aruarw','Night','Bright','Attack','Trigger','NightBuff','Passive'],
    'enemy_1179_aruarw_2': ['enemy_1179_aruarw_2','Night','Bright','Attack','Trigger','NightBuff','Passive'],
    'enemy_2047_smtree': ['enemy_2047_smtree','Default','Attack','Passive'],
    'enemy_1135_redman': ['enemy_1135_redman','Default','Combat','Attack','Trigger','Invi'],
    'enemy_1135_redman_2': ['enemy_1135_redman_2','Default','Combat','Attack','Trigger','Invi'],
    'enemy_10053_cjman': ['enemy_10053_cjman','Default','Combat','Attack','Selector'],
    'enemy_10053_cjman_2': ['enemy_10053_cjman_2','Default','Combat','Attack','Selector'],
    'enemy_1178_dscorp': ['enemy_1178_dscorp','Mode','NightBuff','Passive','Combat'],
    'enemy_1178_dscorp_2': ['enemy_1178_dscorp_2','Mode','NightBuff','Combat'],
    'enemy_5010_catrdg': ['enemy_5010_catrdg','Default','Crash'],
    'enemy_10069_ftlsj': ['enemy_10069_ftlsj','Default','Combat'],
    'enemy_10069_ftlsj_2': ['enemy_10069_ftlsj_2','Default','Combat'],
    'enemy_1080_sotidp': ['enemy_1080_sotidp','Default','Strength'],
    'enemy_1080_sotidp_2': ['enemy_1080_sotidp_2','Default','Strength'],
    'enemy_1078_sotisc': ['enemy_1078_sotisc','Default','Strength'],
    'enemy_1078_sotisc_2': ['enemy_1078_sotisc_2','Default','Strength'],
    'enemy_1082_soticn': ['enemy_1082_soticn','Default','Strength'],
    'enemy_1082_soticn_2': ['enemy_1082_soticn_2','Default','Strength'],
    'enemy_1083_sotiab': ['enemy_1083_sotiab','Default','Strength','Combat'],
    'enemy_1083_sotiab_2': ['enemy_1083_sotiab_2','Default','Strength','Combat'],

    'enemy_10095_crgst':['enemy_10095_crgst','Default','Combat','unblockable','check'],
    'enemy_10095_crgst_2':['enemy_10095_crgst_2','Default','Combat','unblockable','check'],
    'enemy_1335_bldrat':['enemy_1335_bldrat','Default','Combat','BloodHit'],
    'enemy_1335_bldrat_2':['enemy_1335_bldrat_2','Default','Combat','BloodHit'],
    'enemy_1364_spnaxe':['enemy_1364_spnaxe','Default','Combat','Attack','Selector','Summon'],
    'enemy_1364_spnaxe_2':['enemy_1364_spnaxe_2','Default','Combat','Attack','Selector','Summon'],
    'enemy_10091_hlsttu': ['enemy_10091_hlsttu','Default','Attack','Trigger','CircleShield','Passive','Effect'],
    'enemy_10091_hlsttu_2': ['enemy_10091_hlsttu_2','Default','Attack','Trigger','CircleShield','Passive','Effect'],
    'enemy_10091_hlsttu_3': ['enemy_10091_hlsttu_3','Default','Attack','Trigger','CircleShield','Passive','Effect','AttackTargetNum','LogKilled'],
    'enemy_1262_durplc': ['enemy_1262_durplc','Default','Combat','Resist'],
    'enemy_1262_durplc_2': ['enemy_1262_durplc_2','Default','Combat','Resist'],
    'enemy_2035_sybox': ['enemy_2035_sybox','Default','Combat','LogKilled','Graphic'],
    'enemy_2059_smbox': ['enemy_2059_smbox','Default','Combat','LogKilled','Graphic'],
    'enemy_2009_csaudc': ['enemy_2009_csaudc','Default','Combat'],
    'enemy_10052_cjshld': ['enemy_10052_cjshld','Default','Combat','Ability0'],
    'enemy_10052_cjshld_2': ['enemy_10052_cjshld_2','Default','Combat','Ability0'],
    'enemy_10019_sgmum': ['enemy_10019_sgmum','Default','Combat','hit_ad','hit_ap'],
    'enemy_10019_sgmum_2': ['enemy_10019_sgmum_2','Default','Combat','hit_ad','hit_ap'],
    'enemy_1263_durbus': ['enemy_1263_durbus','Default','Combat','Bus','Selector'],
    'enemy_1263_durbus_2': ['enemy_1263_durbus_2','Default','Combat','Bus','Selector'],
    'enemy_1410_mmelee': ['enemy_1410_mmelee','Default','Combat','PhysicalEvade'],
    'enemy_1410_mmelee_2': ['enemy_1410_mmelee_2','Default','Combat','PhysicalEvade'],
    'enemy_1516_jakill': ['enemy_1516_jakill','Default','R','Combat','Attack','Trigger','Reborn','Enhance','Liberty','LibertyOthersAbility','Selector','IronSandStorm','ArmorPiercing'],
    'enemy_1120_vofwiz': ['enemy_1120_vofwiz', 'Default', 'R', 'L', 'Combat', 'Attack', 'Trigger', 'Confinement', 'Liberty', 'AtkSpeedUp'],
    'enemy_1120_vofwiz_2': ['enemy_1120_vofwiz_2', 'Default', 'R', 'L', 'Combat', 'Attack', 'Trigger', 'Confinement', 'Liberty', 'AtkSpeedUp'],
    'enemy_1121_lifbos': ['enemy_1121_lifbos', 'Default', 'R', 'L', 'Combat', 'Confinement', 'Liberty', 'Selector', 'LibertyOthersAbility'],
    'enemy_1121_lifbos_2': ['enemy_1121_lifbos_2', 'Default', 'R', 'L', 'Combat', 'Confinement', 'Liberty', 'Selector', 'LibertyOthersAbility'],
    'enemy_1117_liiprr': ['enemy_1117_liiprr', 'Default', 'R', 'L', 'Attack', 'Trigger', 'Confinement', 'Liberty'],
    'enemy_1117_liiprr_2': ['enemy_1117_liiprr_2', 'Default', 'R', 'L', 'Attack', 'Trigger', 'Confinement', 'Liberty'],
    'enemy_1434_dsshel': ['enemy_1434_dsshel', 'Default', 'Combat', '0', 'KilledToLog'],
    'enemy_1271_nhkodo': ['enemy_1271_nhkodo', 'Default', 'S1', 'Combat', 'Devour', 'Stronger', 'Selector'],
    'enemy_1271_nhkodo_2': ['enemy_1271_nhkodo_2', 'Default', 'S1', 'Combat', 'Devour', 'Stronger', 'Selector'],
    'enemy_2064_skzwdd': ['enemy_2064_skzwdd', 'Default', 'M1', 'Combat', 'MultiAttack'],
    'enemy_1276_telex': ['enemy_1276_telex', 'Default', 'Attack', 'Invincible', 'InfiniteAttack'],
    'enemy_1273_stmgun': ['enemy_1273_stmgun', 'Default', 'Attack', 'Cannon'],
    'enemy_1273_stmgun_2': ['enemy_1273_stmgun_2', 'Default', 'Attack', 'Cannon'],
    'enemy_1272_nhtank': ['enemy_1272_nhtank', 'Default', 'Combat', 'Attack', 'AttackPolluted', 'PollutedRangedAtk', 'Empty'],
    'enemy_1272_nhtank_2': ['enemy_1272_nhtank_2', 'Default', 'Combat', 'Attack', 'AttackPolluted', 'PollutedRangedAtk', 'Empty'],
    'enemy_1266_nhapos': ['enemy_1266_nhapos', 'Default', 'Combat', 'PollutedArea'],
    'enemy_1268_nhnrs': ['enemy_1268_nhnrs', 'Default', 'Attack', 'Heallarva'],
    'enemy_1268_nhnrs_2': ['enemy_1268_nhnrs_2', 'Default', 'Attack', 'Heallarva'],
    'enemy_2088_skzdwz': ['enemy_2088_skzdwz', 'Default', 'EmptyCombat', 'EffectAura', 'Apoptosis'],
    'enemy_2065_skzjs': ['enemy_2065_skzjs', 'Default', 'Combat', '1'],
    'enemy_1193_krgbsk': ['enemy_1193_krgbsk', 'Default', 'Combat', 'AtkUp', 'StatusResistance'],
    'enemy_1193_krgbsk_2': ['enemy_1193_krgbsk_2', 'Default', 'Combat', 'AtkUp', 'StatusResistance'],
    'enemy_10083_hlbird': ['Attack', 'Combat', 'Default', 'SelfFear', 'enemy_10083_hlbird'],
    'enemy_10083_hlbird_2': ['Attack', 'Combat', 'Default', 'SelfFear', 'enemy_10083_hlbird_2'],
    'enemy_10084_hlegle': ['Attack', 'Combat', 'DamageOrBullet', 'Default', 'Effect', 'SelfFear', 'enemy_10084_hlegle'],
    'enemy_10084_hlegle_2': ['Attack', 'Combat', 'DamageOrBullet', 'Default', 'Effect', 'SelfFear', 'enemy_10084_hlegle_2'],
    'enemy_10085_hllevi': ['Attack', 'Combat', 'Default', 'Effect', 'Roar', 'SelfFear', 'enemy_10085_hllevi'],
    'enemy_10085_hllevi_2': ['Attack', 'Combat', 'Default', 'Effect', 'Roar', 'SelfFear', 'enemy_10085_hllevi_2'],
    'enemy_10086_hltigr': ['enemy_10086_hltigr', 'Default', 'Combat', 'SelfFear'],
    'enemy_10086_hltigr_2': ['enemy_10086_hltigr_2', 'Default', 'Combat', 'SelfFear'],
    'enemy_1531_bbrain': ['Activate', 'Aoe', 'AoeM2', 'AoePrepare', 'AoeRelease', 'Attack', 'AttackD', 'AttackL', 'AttackLR', 'AttackR', 'AttackU', 'AttackUDLR', 'Aura', 'Aura Logger', 'Blink', 'DamageSplit', 'Default', 'HighlandStun', 'M2', 'Passive', 'Reborn', 'S2', 'Skills', 'enemy_1531_bbrain'],
    'enemy_1257_lydrty': ['enemy_1257_lydrty', 'Default', 'Passive', 'PlaceTrap', 'Attack'],
    'enemy_1250_lyengs': ['enemy_1250_lyengs', 'Default', 'Charge', 'Attack'],
    'enemy_1250_lyengs_2': ['enemy_1250_lyengs_2', 'Default', 'Charge', 'Attack'],
    'enemy_1255_lybgpa': ['enemy_1255_lybgpa', 'Default', 'Combat', 'Punch', 'PunchMain', 'FirstPunch', 'InturruptLasso', 'PunchEnd', 'Passive', 'KeepPunch', 'ReleaseFromBlocker', 'PunchReleaseLasso'],
    'enemy_1255_lybgpa_2': ['enemy_1255_lybgpa_2', 'Default', 'Combat', 'Punch', 'PunchMain', 'FirstPunch', 'InturruptLasso', 'PunchEnd', 'Passive', 'KeepPunch', 'ReleaseFromBlocker', 'PunchReleaseLasso'],
    'enemy_1251_lysyta': ['enemy_1251_lysyta', 'Default', 'Driver', 'Combat'],
    'enemy_1251_lysyta_2': ['enemy_1251_lysyta_2', 'Default', 'Driver', 'Combat'],
    'enemy_1252_lysytb': ['enemy_1252_lysytb', 'Default', 'Driver', 'Combat'],
    'enemy_1252_lysytb_2': ['enemy_1252_lysytb_2', 'Default', 'Driver', 'Combat'],
    'enemy_1253_lysytc': ['enemy_1253_lysytc', 'Default', 'Driver', 'DamageReduce', 'Combat'],
    'enemy_1253_lysytc_2': ['enemy_1253_lysytc_2', 'Default', 'Driver', 'DamageReduce', 'Combat'],
    'enemy_1256_lyacpa': ['enemy_1256_lyacpa', 'Default', 'Passive', 'Attack', 'Combat'],
    'enemy_1256_lyacpa_2': ['enemy_1256_lyacpa_2', 'Default', 'Passive', 'Attack', 'Combat'],
    'enemy_4007_murino': ['enemy_4007_murino', 'Default', 'Weakness', 'Direction', 'TriggerBonus', 'Combat'],
    'enemy_4007_murino_2': ['enemy_4007_murino_2', 'Default', 'Weakness', 'Direction', 'TriggerBonus', 'Combat'],
    'enemy_1536_ncrmcr': ['Arson', 'Arson_trigger', 'AtkUp', 'Attack', 'Aura', 'Chain_1', 'Chain_2', 'Combat', 'Combat_scale', 'Default', 'Mark', 'Passive_trigger', 'Reborn', 'Sacrifice_1', 'Sacrifice_2', 'enemy_1536_ncrmcr'],
    'enemy_1294_duchns': ['Aura', 'Bleed', 'Boom', 'Default', 'Mark', 'enemy_1294_duchns'],
    'enemy_1292_duskld': ['enemy_1292_duskld', 'Default', 'Prop', 'Attack', 'Empty', 'Born', 'BornAnim', 'RebornToProp', 'RebornToDefault', 'Revive[Trigger]', 'Invisible', 'Mark', 'aura'],
    'enemy_1292_duskld_2': ['enemy_1292_duskld_2', 'Default', 'Prop', 'Attack', 'Empty', 'Born', 'BornAnim', 'RebornToProp', 'RebornToDefault', 'Revive[Trigger]', 'Invisible', 'Mark', 'aura'],
    'enemy_1293_duswrd': ['enemy_1293_duswrd', 'Default', 'Combat', 'MultiAttack', 'ignite'],
    'enemy_1293_duswrd_2': ['enemy_1293_duswrd_2', 'Default', 'Combat', 'MultiAttack', 'ignite'],
    'enemy_1293_duswrd_3': ['enemy_1293_duswrd_3', 'Default', 'Combat', 'MultiAttack', 'ignite'],
    'enemy_1290_duflm': ['enemy_1290_duflm', 'Default', 'Attack', 'Boom'],
    'enemy_1290_duflm_2': ['enemy_1290_duflm_2', 'Default', 'Attack', 'Boom'],
    'enemy_1289_dubmb': ['enemy_1289_dubmb', 'Default', 'Attack', 'PowerAttack'],
    'enemy_1289_dubmb_2': ['enemy_1289_dubmb_2', 'Default', 'Attack', 'PowerAttack'],
    'enemy_1288_duskls': ['enemy_1288_duskls', 'Default', 'Prop', 'Attack', 'Empty', 'Born', 'BornAnim', 'RebornToProp', 'RebornToDefault', 'Revive[Trigger]', 'Invisible', 'Mark', 'aura'],
    'enemy_1288_duskls_2': ['enemy_1288_duskls_2', 'Default', 'Prop', 'Attack', 'Empty', 'Born', 'BornAnim', 'RebornToProp', 'RebornToDefault', 'Revive[Trigger]', 'Invisible', 'Mark', 'aura'],
    'enemy_1286_dumcy': ['enemy_1286_dumcy', 'Default', 'Combat', '1'],
    'enemy_1286_dumcy_2': ['enemy_1286_dumcy_2', 'Default', 'Combat', '1'],
    'enemy_1287_ducrb': ['enemy_1287_ducrb', 'Mode', 'Combat', 'mire[immune]'],
    'enemy_1287_ducrb_2': ['enemy_1287_ducrb_2', 'Mode', 'Combat', 'mire[immune]'],
    'enemy_1291_dusrch': ['enemy_1291_dusrch', 'Default', 'Combat', 'aura', 'mire[immune]'],
    'enemy_1291_dusrch_2': ['enemy_1291_dusrch_2', 'Default', 'Combat', 'aura', 'mire[immune]'],
    'enemy_2070_skzfbx': ['enemy_2070_skzfbx', 'Fly', 'Walk', 'Combat', 'EmptyCombat', 'RecoverAnim', 'FallDown', 'M0Effect', 'M1Effect', '1', 'LogKilled'],
    'enemy_1171_durokt': ['enemy_1171_durokt', 'Fly', 'Walk', 'Combat', 'EmptyCombat', 'RecoverAnim', 'FallDown', 'M0Effect', 'M1Effect'],
    'enemy_1171_durokt_2': ['enemy_1171_durokt_2', 'Fly', 'Walk', 'Combat', 'EmptyCombat', 'RecoverAnim', 'FallDown', 'M0Effect', 'M1Effect'],
    'enemy_2067_skzcy': ['enemy_2067_skzcy', 'Default', 'Combat', 'JustSelector', '1'],
    'enemy_2069_skzbox': ['enemy_2069_skzbox', 'Default', 'Combat', 'LogKilled'],
    'enemy_2091_skzgds': ['enemy_2091_skzgds', 'Default', 'Combat', 'Attack', 'Ability0'],
    'enemy_1097_cclmbjk': ['enemy_1097_cclmbjk', 'Default', 'Attack', 'Combat', 'CutTree'],
    'enemy_1097_cclmbjk_2': ['enemy_1097_cclmbjk_2', 'Default', 'Attack', 'Combat', 'CutTree'],
    'enemy_1264_durgrd': ['enemy_1264_durgrd', 'Default', 'Combat', 'Rage'],
    'enemy_1264_durgrd_2': ['enemy_1264_durgrd_2', 'Default', 'Combat', 'Rage'],
    'enemy_1328_cbjedi': ['enemy_1328_cbjedi', 'Default', 'Combat', 'unbalanced_bleed'],
    'enemy_1328_cbjedi_2': ['enemy_1328_cbjedi_2', 'Default', 'Combat', 'unbalanced_bleed'],
    'enemy_1329_cbshld': ['enemy_1329_cbshld', 'Default', 'Combat', 'def_reduce'],
    'enemy_1329_cbshld_2': ['enemy_1329_cbshld_2', 'Default', 'Combat', 'def_reduce'],
    'enemy_1192_krgscr': ['enemy_1192_krgscr', 'Default', 'Attack', 'ColdAttack', 'StatusResistance'],
    'enemy_1192_krgscr_2': ['enemy_1192_krgscr_2', 'Default', 'Attack', 'ColdAttack', 'StatusResistance'],
    'enemy_1187_krghd': ['enemy_1187_krghd', 'Default', 'Combat', 'StatusResistance'],
    'enemy_1187_krghd_2': ['enemy_1187_krghd_2', 'Default', 'Combat', 'StatusResistance'],
    'enemy_1189_krgaxe': ['enemy_1189_krgaxe', 'Default', 'Combat', 'Effect'],
    'enemy_1189_krgaxe_2': ['enemy_1189_krgaxe_2', 'Default', 'Combat', 'Effect'],
    'enemy_1188_krgdrn': ['enemy_1188_krgdrn', 'Default', 'Attack', 'Trigger', 'StatusResistance'],
    'enemy_1188_krgdrn_2': ['enemy_1188_krgdrn_2', 'Default', 'Attack', 'Trigger', 'StatusResistance'],
    'enemy_1247_ltgtld': ['enemy_1247_ltgtld', 'Default', 'Attack', 'SummonShadow'],
    'enemy_1248_ltholo': ['enemy_1248_ltholo', 'Default', 'NoCombat', 'Weak'],
    'enemy_1243_ltswar': ['enemy_1243_ltswar', 'Default', 'Combat', 'Trigger', 'FourDirAttack'],
    'enemy_1243_ltswar_2': ['enemy_1243_ltswar_2', 'Default', 'Combat', 'Trigger', 'FourDirAttack'],
    'enemy_1244_ltssch': ['enemy_1244_ltssch', 'Default', 'Attack', 'Trigger'],
    'enemy_1244_ltssch_2': ['enemy_1244_ltssch_2', 'Default', 'Attack', 'Trigger'],
    'enemy_1245_ltseal': ['enemy_1245_ltseal', 'Default', 'Life', 'Attack', 'Effect'],
    'enemy_1241_ltmage': ['enemy_1241_ltmage', 'Default', 'Attack', 'Trigger', 'AOEDamage'],
    'enemy_1241_ltmage_2': ['enemy_1241_ltmage_2', 'Default', 'Attack', 'Trigger', 'AOEDamage'],
    'enemy_1242_ltsmag': ['enemy_1242_ltsmag', 'Default', 'Attack', 'Trigger', 'EmitProjectile'],
    'enemy_1242_ltsmag_2': ['enemy_1242_ltsmag_2', 'Default', 'Attack', 'Trigger', 'EmitProjectile'],

    'enemy_1240_ltgint': ['enemy_1240_ltgint', 'Default', 'Combat', 'Weak'],
    'enemy_1240_ltgint_2': ['enemy_1240_ltgint_2', 'Default', 'Combat', 'Weak'],
    'enemy_1238_ltmob': ['enemy_1238_ltmob', 'Default', 'Combat', 'Attack', 'Trigger', 'ExAtk'],
    'enemy_1238_ltmob_2': ['enemy_1238_ltmob_2', 'Default', 'Combat', 'Attack', 'Trigger', 'ExAtk'],
    'enemy_1239_ltbow': ['enemy_1239_ltbow', 'Default', 'Combat', 'Attack', 'Trigger', 'ExAtk'],
    'enemy_1239_ltbow_2': ['enemy_1239_ltbow_2', 'Default', 'Combat', 'Attack', 'Trigger', 'ExAtk'],

    'enemy_1143_merrpg': ['enemy_1143_merrpg', 'Default', 'Melee', 'Combat', 'MoveSpeedUp'],
    'enemy_1143_merrpg_2': ['enemy_1143_merrpg_2', 'Default', 'Melee', 'Combat', 'MoveSpeedUp'],
    'enemy_1133_harchn': ['enemy_1133_harchn', 'Default', 'Attack', 'Trigger', 'deathrattle', 'SummonToken'],
    'enemy_1133_harchn_2': ['enemy_1133_harchn_2', 'Default', 'Attack', 'Trigger', 'deathrattle', 'SummonToken'],
    'enemy_1420_lrmm': ['enemy_1420_lrmm', 'Default', 'SelfBuff', 'TraceStorm'],
    'enemy_1420_lrmm_2': ['enemy_1420_lrmm_2', 'Default', 'SelfBuff', 'TraceStorm'],
    'enemy_1421_lrchld': ['enemy_1421_lrchld', 'Default', 'Combat', 'Immune', 'SelectChld', 'SelectChildSingle'],
    'enemy_1421_lrchld_2': ['enemy_1421_lrchld_2', 'Default', 'Combat', 'Immune', 'SelectChld', 'SelectChildSingle'],
    'enemy_1509_mousek': ['enemy_1509_mousek', 'Attack', 'Default', 'DriftSand', 'Mark', 'MaxHpAsc', 'MaxHpDes', 'NoShield', 'SandStorm', 'SleepImmune', 'defup', 'effect', 'enrage', 'shield'],
    'enemy_1205_sfpin': ['enemy_1205_sfpin', 'Default', 'Attack', 'Trigger', 'PowerAttack', 'DeadSpawn'],
    'enemy_1205_sfpin_2': ['enemy_1205_sfpin_2', 'Default', 'Attack', 'Trigger', 'PowerAttack', 'DeadSpawn'],
    'enemy_1207_sfji': ['enemy_1207_sfji', 'PowerUp', 'Combat', 'DeadSpawn', 'AtkUp', 'Default'],
    'enemy_1207_sfji_2': ['enemy_1207_sfji_2', 'PowerUp', 'Combat', 'DeadSpawn', 'AtkUp', 'Default', 'LogKilled'],
    'enemy_1209_sfden': ['enemy_1209_sfden', 'Default', 'InvisibleShield', 'Combat', 'DeadSpawn', 'AuraInvisible'],
    'enemy_1209_sfden_2': ['enemy_1209_sfden_2', 'Default', 'InvisibleShield', 'Combat', 'DeadSpawn', 'AuraInvisible'],
    'enemy_1511_mdrock': ['enemy_1511_mdrock', 'Default', 'Tier 1', 'Tier 2', 'Tier 3', 'Tier 4', 'Tier 5', 'Combat', 'Charge', 'Shield', 'RefreshShield', 'Occupy', 'SleepImmune'],
    'enemy_1088_ltsmer': ['enemy_1088_ltsmer', 'Default', 'Normal', 'Shield', 'Combat', 'Attack', 'Trigger', 'Charge', 'periodic_damage', 'boom', 'occupy', 'shield'],
    'enemy_1088_ltsmer_2': ['enemy_1088_ltsmer_2', 'Default', 'Normal', 'Shield', 'Combat', 'Attack', 'Trigger', 'Charge', 'periodic_damage', 'boom', 'occupy', 'shield'],
    'enemy_1089_ltlntc': ['enemy_1089_ltlntc', 'Default', 'Normal', 'Shield', 'Combat', 'Attack', 'Trigger', 'Charge', 'periodic_damage', 'boom', 'occupy', 'shield'],
    'enemy_1089_ltlntc_2': ['enemy_1089_ltlntc_2', 'Default', 'Normal', 'Shield', 'Combat', 'Attack', 'Trigger', 'Charge', 'periodic_damage', 'boom', 'occupy', 'shield'],
    'enemy_1090_mdsnpr': ['enemy_1090_mdsnpr', 'Default', 'Normal', 'Shield', 'Combat', 'Attack', 'Trigger', 'Charge', 'periodic_damage', 'boom', 'occupy', 'shield'],
    'enemy_1090_mdsnpr_2': ['enemy_1090_mdsnpr_2', 'Default', 'Normal', 'Shield', 'Combat', 'Attack', 'Trigger', 'Charge', 'periodic_damage', 'boom', 'occupy', 'shield'],
    'enemy_1091_mdhmmr': ['enemy_1091_mdhmmr', 'Default', 'Normal', 'Shield', 'Combat', 'Attack', 'Trigger', 'Charge', 'periodic_damage', 'boom', 'occupy', 'shield'],
    'enemy_1091_mdhmmr_2': ['enemy_1091_mdhmmr_2', 'Default', 'Normal', 'Shield', 'Combat', 'Attack', 'Trigger', 'Charge', 'periodic_damage', 'boom', 'occupy', 'shield'],
    'enemy_2085_skzjxd': ['enemy_2085_skzjxd', 'Attack', 'StateListener', 'LogKilled', 'Shield', 'Weakness', 'Show', 'ShowTrigger', 'Shield_Back'],
    'enemy_1104_lfkght': ['enemy_1104_lfkght', 'Body', 'Attack', 'Trigger', 'reborn', 'AtkDesWeaken'],
    'enemy_1104_lfkght_2': ['enemy_1104_lfkght_2', 'Body', 'Attack', 'Trigger', 'reborn', 'AtkDesWeaken'],
    'enemy_1104_lfkght_3': ['enemy_1104_lfkght_3', 'Mode', 'Attack', 'Trigger', 'reborn', 'AtkDesWeaken'],
    'enemy_1513_dekght': ['enemy_1513_dekght', 'Combat', 'AOE', 'TriggerRage', 'ChargeAttack', 'EffectBuff'],
    'enemy_1513_dekght_2': ['enemy_1513_dekght_2', 'Attack', 'Trigger', 'TriggerRage', 'TripleAttack', 'EffectBuff'],
    'enemy_1217_rescar': ['enemy_1217_rescar', 'Default', 'Combat', 'Attack', 'ShotBuff', 'BornCar'],
    'enemy_1217_rescar_2': ['enemy_1217_rescar_2', 'Default', 'Combat', 'Attack', 'ShotBuff', 'BornCar'],
    'enemy_1218_bomscr': ['enemy_1218_bomscr', 'Default', 'Combat', 'Boom', 'Effect'],
    'enemy_1218_bomscr_2': ['enemy_1218_bomscr_2', 'Default', 'Combat', 'Boom', 'Effect'],
    'enemy_1219_mtrbty': ['enemy_1219_mtrbty', 'Default', 'HeadShot', 'Combat', 'Attack', 'ShotBuff'],
    'enemy_1219_mtrbty_2': ['enemy_1219_mtrbty_2', 'Default', 'HeadShot', 'Combat', 'Attack', 'ShotBuff'],
    'enemy_1215_ptrarc': ['enemy_1215_ptrarc', 'Default', 'Attack', 'ShotTrap'],
    'enemy_1215_ptrarc_2': ['enemy_1215_ptrarc_2', 'Default', 'Attack', 'ShotTrap'],
    'enemy_1216_cansld': ['enemy_1216_cansld', 'Default', 'HeadShot', 'Combat', 'Attack', 'ShotBuff'],
    'enemy_1216_cansld_2': ['enemy_1216_cansld_2', 'Default', 'HeadShot', 'Combat', 'Attack', 'ShotBuff'],
    'enemy_1213_mtrsnp': ['enemy_1213_mtrsnp', 'Default', 'HeadShot', 'Attack', 'Combat', 'ShotBuff'],
    'enemy_1213_mtrsnp_2': ['enemy_1213_mtrsnp_2', 'Default', 'HeadShot', 'Attack', 'Combat', 'ShotBuff'],
    'enemy_1214_mtrmgc': ['enemy_1214_mtrmgc', 'Default', 'FireShot', 'Attack', 'Combat', 'ShotBuff'],
    'enemy_1214_mtrmgc_2': ['enemy_1214_mtrmgc_2', 'Default', 'FireShot', 'Attack', 'Combat', 'ShotBuff'],

    'enemy_1060_emouse': ['enemy_1060_emouse', 'Default', 'SpeedUp', 'shield', 'speedup', 'Combat'],
    'enemy_1060_emouse_2': ['enemy_1060_emouse_2', 'Default', 'SpeedUp', 'shield', 'speedup', 'Combat'],
    'enemy_1057_gansho': ['enemy_1057_gansho', 'Default', 'Attack'],
    'enemy_1057_gansho_2': ['enemy_1057_gansho_2', 'Default', 'Attack'],
    'enemy_1059_buster': ['enemy_1059_buster', 'Default', 'Attack', 'AtkUp'],
    'enemy_1059_buster_2': ['enemy_1059_buster_2', 'Default', 'Attack', 'AtkUp'],
    'enemy_1267_nhpbr': ['PollutedDie'],
    'enemy_1267_nhpbr_2': ['PollutedDie'],
    'enemy_1425_lrcmra': ['enemy_1425_lrcmra', 'triggerAnim', 'Combat', 'Default', 'Originium', 'OrigAura', 'AtkBoost', 'switchToOrig'],
    'enemy_1425_lrcmra_2': ['enemy_1425_lrcmra_2', 'triggerAnim', 'Combat', 'Default', 'Originium', 'OrigAura', 'AtkBoost', 'switchToOrig'],
    'enemy_1068_snmage': ['enemy_1068_snmage', 'Default', 'Attack', 'ColdAttack'],
    'enemy_1068_snmage_2': ['enemy_1068_snmage_2', 'Default', 'Attack', 'ColdAttack'],

    'enemy_1085_sotiwz': ['enemy_1085_sotiwz', 'Immo', 'Immo[Rage]', 'Ore_immune', 'Effect', 'Trigger', 'Default', 'Rage', 'Combat', 'Attack'],
    'enemy_1085_sotiwz_2': ['enemy_1085_sotiwz_2', 'Immo', 'Immo[Rage]', 'Ore_immune', 'Effect', 'Trigger', 'Default', 'Rage', 'Combat', 'Attack'],
    'enemy_1085_sotiwz_3': ['enemy_1085_sotiwz_3', 'Immo', 'Immo[Rage]', 'Ore_immune', 'Effect', 'Trigger', 'Default', 'Rage', 'Combat', 'Attack'],
    'enemy_1084_sotidm': ['enemy_1084_sotidm', 'Immo', 'Immo[Rage]', 'Ore_immune', 'Effect', 'Trigger', 'Default', 'Rage', 'Combat', 'Attack'],
    'enemy_1084_sotidm_2': ['enemy_1084_sotidm_2', 'Immo', 'Immo[Rage]', 'Ore_immune', 'Effect', 'Trigger', 'Default', 'Rage', 'Combat', 'Attack'],
    'enemy_1084_sotidm_3': ['enemy_1084_sotidm_3', 'Immo', 'Immo[Rage]', 'Ore_immune', 'Effect', 'Trigger', 'Default', 'Rage', 'Combat', 'Attack'],
    'enemy_1112_emppnt': ['Attack', 'ScanRange'],
    'enemy_1112_emppnt_2': ['Attack', 'ScanRange'],
    'enemy_1070_iced': ['Bomb'],
    'enemy_1045_hammer': ['StunCombat'],
    'enemy_1045_hammer_2': ['StunCombat'],
    'enemy_1048_hirman': ['MagicResistance'],
    'enemy_1048_hirman_2': ['MagicResistance'],
    'enemy_1049_eagent': ['ReduceBlockCnt'],
    'enemy_1049_eagent_2': ['ReduceBlockCnt'],
    'enemy_1024_mortar': ['Attack'],
    'enemy_1024_mortar_2': ['Attack'],
    'enemy_1072_dlancer': ['Rush', 'FirstAttack'],
    'enemy_1072_dlancer_2': ['Rush', 'FirstAttack'],
    'enemy_2001_duckmi': ['Run', 'SpeedUp'],
    'enemy_1058_traink': ['enemy_1058_traink', 'Passsive'],
    'enemy_1058_traink_2': ['enemy_1058_traink_2', 'Passsive'],
    'enemy_1092_mdgint': ['KilledToLog'],
    'enemy_1092_mdgint_2': ['KilledToLog'],
    'enemy_1050_lslime': ['enemy_1050_lslime', 'Default', 'Attack', 'RangeDamageAbility', 'RangeDamage', 'SelfBuff', 'Dot'],
    'enemy_1074_dbskar': ['enemy_1074_dbskar', 'Normal', 'Sleep', 'Revive', 'Attack', 'Combat'],
    'enemy_1074_dbskar_2': ['enemy_1074_dbskar_2', 'Normal', 'Sleep', 'Revive', 'Attack', 'Combat'],
    'enemy_1075_dmgswd': ['enemy_1075_dmgswd', 'Normal', 'Sleep', 'Revive', 'Attack', 'Combat'],
    'enemy_1075_dmgswd_2': ['enemy_1075_dmgswd_2', 'Normal', 'Sleep', 'Revive', 'Attack', 'Combat'],
    'enemy_1073_dscout': ['enemy_1073_dscout', 'Normal', 'Awake', 'Warn', 'Undeadable', 'Combat'],
    'enemy_1073_dscout_2': ['enemy_1073_dscout_2', 'Normal', 'Awake', 'Warn', 'Undeadable', 'Undead', 'Combat'],
    'enemy_1076_bsthmr': ['AOE', 'Combat'],
    'enemy_1076_bsthmr_2': ['AOE', 'Combat'],
    'enemy_2034_sythef': ['Combat', 'BuffEffect'],
    'enemy_1105_tyokai_2': ['enemy_1105_tyokai_2', 'KilledToLog', 'loot'],
    'enemy_1105_tyokai': ['enemy_1105_tyokai', 'KilledToLog', 'loot'],
    'enemy_1106_byokai': ['enemy_1106_byokai', 'KilledToLog', 'buff'],
    'enemy_2005_axetro': ['Checker', 'AtkUp', 'Combat', 'Attack'],
    'enemy_1098_cchmpn': ['duel'],
    'enemy_1098_cchmpn_2': ['duel'],
    'enemy_1203_sfhu': ['Attack', 'DeadBoom'],
    'enemy_1203_sfhu_2': ['Attack', 'DeadBoom'],
    'enemy_2063_skzlch': ['enemy_2063_skzlch', 'Default', 'Combat', 'Attack', '1'],
    'enemy_2093_skzams': ['enemy_2093_skzams', 'Default', 'Attack', 'LogKilled'],
    'enemy_2068_skzirn': ['enemy_2068_skzirn', 'Default', 'Rush', 'Boom', 'JustSelector'],
}
templates_raw = (ROOT / '.cache/arkpedia/buff_template_data.json').read_bytes()
template_pin = json.loads((ROOT / 'data/arkpedia-mvp.json').read_bytes())['behaviors']['source']
assert hashlib.sha256(templates_raw).hexdigest() == template_pin['sha256']
TEMPLATES = json.loads(templates_raw)
# CN-only enemies name templates Global does not ship. Their source is the CN
# table pinned at the same commit as the prefabs and the other CN tables; it is
# a fallback only (Global stays authoritative for every key it has), and each
# key taken from it is listed in the output's cnTemplateKeys.
cn_template_source = {'repository': 'Kengxxiao/ArknightsGameData', 'commit': 'a550f5e048bb94e7cdefc6eb97a4091f0c4c7add',
                      'path': 'zh_CN/gamedata/battle/buff_template_data.json', 'bytes': 27996217,
                      'gitBlob': 'a94bbb391fded80e59db38ad7c3ded89e25fd682',
                      'sha256': 'b119917318c464f92d28fc5eb40b2069e3644674d26cace165f17bf9044e00ff'}
cn_templates_raw = (ROOT / '.cache/arkpedia' / f"buff_template_data_cn-{cn_template_source['commit']}.json").read_bytes()
assert len(cn_templates_raw) == cn_template_source['bytes'] and hashlib.sha256(cn_templates_raw).hexdigest() == cn_template_source['sha256']
assert hashlib.sha1(f'blob {len(cn_templates_raw)}\0'.encode() + cn_templates_raw).hexdigest() == cn_template_source['gitBlob']
CN_TEMPLATES = json.loads(cn_templates_raw)
def template_of(k): return TEMPLATES[k] if k in TEMPLATES else CN_TEMPLATES[k]


def exact(v, key=''):
    if isinstance(v, dict): return {k: exact(x, k) for k, x in v.items()}
    if isinstance(v, (list, tuple)): return [exact(x, key) for x in v]
    if key == 'm_PathID': return str(v)
    if isinstance(v, float) and not math.isfinite(v): return 'Infinity' if v > 0 else '-Infinity' if v < 0 else 'NaN'
    return v


def canonical(v):
    return json.dumps(v, sort_keys=True, ensure_ascii=False, separators=(',', ':'))


def local_refs(v):
    if isinstance(v, dict):
        if set(v) == {'m_FileID', 'm_PathID'}:
            if v['m_FileID'] == 0 and str(v['m_PathID']) != '0': yield str(v['m_PathID'])
            return
        for k, x in v.items():
            if k not in ('m_GameObject', 'm_Script'): yield from local_refs(x)
    elif isinstance(v, list):
        for x in v: yield from local_refs(x)


def template_keys(v):
    if isinstance(v, dict):
        for k, x in v.items():
            if k in ('templateKey', '_templateKey') and isinstance(x, str) and (x in TEMPLATES or x in CN_TEMPLATES): yield x
            else: yield from template_keys(x)
    elif isinstance(v, list):
        for x in v: yield from template_keys(x)


def auxiliary_candidates():
    """Retain evidence, never grant support. The separate exact auxiliary
    classifier still rejects gameplay buffs, selectors and unknown actions."""
    records = json.loads((ROOT / 'data/arkpedia-enemy-records.json').read_bytes())
    using = {}
    for entry in records['enemies'].values():
        for record in entry['levels'].values():
            using.setdefault(record['prefabKey'], []).append(record)
    candidates = {}
    for key, levels in using.items():
        if any(r['abilities'] or r['skills'] or r['talents']['groups'] for r in levels):
            continue
        path = f'dyn/battle/prefabs/enemies/{key}.prefab'
        prefab = index['prefabs'].get(path)
        if not prefab:
            continue
        rows = prefab['clockComponents']
        root = next((c for c in rows if '_modes' in c['fields']), None)
        if not root or len(root['fields']['_modes']) != 1 or any('_familyMask' in c['fields'] for c in rows):
            continue
        refs = [ref for c in rows for name in ('_commonAbilities', '_generalAbilities')
                for ref in c['fields'].get(name, []) if ref['m_PathID'] != '0']
        by_path = {c['pathId']: c for c in rows}
        if not refs or any(ref['m_FileID'] != 0 or ref['m_PathID'] not in by_path
                           or by_path[ref['m_PathID']]['script']['m_PathID'] != '3800760148018415462'
                           for ref in refs):
            continue
        candidates[path] = {ref['m_PathID'] for ref in refs}
    return candidates


automatic_auxiliaries = auxiliary_candidates()
wanted = {}
for path, p in index['prefabs'].items():
    for c in p['clockComponents']:
        if (c['objectName'] in OBJECTS or c['objectName'] in SCOPED_OBJECTS.get(p['rootName'], [])
                or c['pathId'] in automatic_auxiliaries.get(path, set())):
            wanted.setdefault(p['bundle'], []).append((path, c))
components = {}
used_templates = {'tile_originum_t_1[dmg]', 'fear_buff', 'enemy_durcar_hit_blocker', 'buff_yin', 'buff_yang'}
for bundle in sorted(wanted):
    row = bundles[bundle]
    raw = (C / 'bundles' / bundle).read_bytes()
    assert len(raw) == row['bytes'] and hashlib.sha256(raw).hexdigest() == row['sha256']
    by = {o.path_id: o for o in UnityPy.load(raw).objects}
    for path, c in wanted[bundle]:
        data = exact(by[int(c['pathId'])].read_typetree())
        text = canonical(data)
        assert hashlib.sha256(text.encode()).hexdigest() == c['originalDataSha256'], (path, c['pathId'])
        rows = components.setdefault(path, [])
        retained = {'pathId': c['pathId'], 'objectName': c['objectName'], 'originalJson': text}
        # Mode-local talents need their verified hierarchy identity as well as
        # their serialized fields. Retain only the families that consume it.
        if path.rsplit('/', 1)[-1] in ('enemy_1536_ncrmcr.prefab', 'enemy_1294_duchns.prefab', 'enemy_1292_duskld.prefab', 'enemy_1292_duskld_2.prefab', 'enemy_1288_duskls.prefab', 'enemy_1288_duskls_2.prefab', 'enemy_2070_skzfbx.prefab', 'enemy_1171_durokt.prefab', 'enemy_1171_durokt_2.prefab'):
            retained['ancestors'] = c['ancestors']
        rows.append(retained)
        # Referenced same-bundle MonoBehaviours, transitively; each keeps its own digest.
        seen, todo = {r['pathId'] for r in rows}, list(local_refs(data))
        while todo:
            ref = todo.pop()
            if ref in seen or by[int(ref)].type.name != 'MonoBehaviour': continue
            seen.add(ref)
            d = exact(by[int(ref)].read_typetree()); t = canonical(d)
            go = by[int(d['m_GameObject']['m_PathID'])].read_typetree()['m_Name']
            rows.append({'pathId': ref, 'objectName': go, 'referenced': True, 'sha256': hashlib.sha256(t.encode()).hexdigest(), 'originalJson': t})
            todo.extend(local_refs(d))
        # Tree cutters use separate unit and tile circles, both stored beside
        # their trigger rather than through a serialized ability reference.
        if path.rsplit('/', 1)[-1] in ('enemy_1097_cclmbjk.prefab', 'enemy_1097_cclmbjk_2.prefab'):
            for r in list(rows):
                component = json.loads(r['originalJson'])
                if '_keepTarget' not in component and '_minTileNum' not in component: continue
                go = by[int(component['m_GameObject']['m_PathID'])].read_typetree()
                for sibling in go['m_Component']:
                    ref = str(sibling['component']['m_PathID']); obj = by[int(ref)]
                    if ref in seen or obj.type.name not in ('MonoBehaviour', 'CircleCollider2D', 'Transform'): continue
                    seen.add(ref); text = canonical(exact(obj.read_typetree()))
                    rows.append({'pathId': ref, 'objectName': go['m_Name'], 'referenced': True,
                                 'sha256': hashlib.sha256(text.encode()).hexdigest(), 'originalJson': text})
        # Range-selector geometry is a sibling Unity component, not a MonoBehaviour reference.
        if path.rsplit('/', 1)[-1] in ('enemy_1509_mousek.prefab', 'enemy_1205_sfpin.prefab', 'enemy_1205_sfpin_2.prefab', 'enemy_1207_sfji.prefab', 'enemy_1207_sfji_2.prefab', 'enemy_1209_sfden.prefab', 'enemy_1209_sfden_2.prefab', 'enemy_1511_mdrock.prefab', 'enemy_1088_ltsmer.prefab', 'enemy_1088_ltsmer_2.prefab', 'enemy_1057_gansho.prefab', 'enemy_1057_gansho_2.prefab', 'enemy_1059_buster.prefab', 'enemy_1059_buster_2.prefab'):
            for r in list(rows):
                component = json.loads(r['originalJson'])
                if '_keepTarget' not in component: continue
                go = by[int(component['m_GameObject']['m_PathID'])].read_typetree()
                for sibling in go['m_Component']:
                    ref = str(sibling['component']['m_PathID']); obj = by[int(ref)]
                    if ref in seen or obj.type.name not in ('MonoBehaviour', 'CircleCollider2D', 'Transform'): continue
                    seen.add(ref); text = canonical(exact(obj.read_typetree()))
                    rows.append({'pathId': ref, 'objectName': go['m_Name'], 'referenced': True,
                                 'sha256': hashlib.sha256(text.encode()).hexdigest(), 'originalJson': text})
        # Retain it once for the reviewed circle selectors, including global alarm and ranged attacks.
        if path.rsplit('/', 1)[-1] in ('enemy_1273_stmgun.prefab', 'enemy_1273_stmgun_2.prefab', 'enemy_1536_ncrmcr.prefab', 'enemy_1294_duchns.prefab', 'enemy_1292_duskld.prefab', 'enemy_1292_duskld_2.prefab', 'enemy_1288_duskls.prefab', 'enemy_1288_duskls_2.prefab', 'enemy_1509_mousek.prefab', 'enemy_1205_sfpin.prefab', 'enemy_1205_sfpin_2.prefab', 'enemy_1209_sfden.prefab', 'enemy_1209_sfden_2.prefab', 'enemy_1511_mdrock.prefab', 'enemy_1104_lfkght.prefab', 'enemy_1104_lfkght_2.prefab', 'enemy_1104_lfkght_3.prefab', 'enemy_1085_sotiwz.prefab', 'enemy_1085_sotiwz_2.prefab', 'enemy_1085_sotiwz_3.prefab', 'enemy_1050_lslime.prefab', 'enemy_1513_dekght_2.prefab', 'enemy_1073_dscout.prefab', 'enemy_1073_dscout_2.prefab', 'enemy_1074_dbskar.prefab', 'enemy_1074_dbskar_2.prefab', 'enemy_1425_lrcmra.prefab', 'enemy_1425_lrcmra_2.prefab'):
            for r in list(rows):
                selector = json.loads(r['originalJson'])
                if selector.get('m_Script', {}).get('m_PathID') not in ('7080728813803358465', '6185056810787956083', '9073738633337710967'): continue
                go = by[int(selector['m_GameObject']['m_PathID'])].read_typetree()
                for component in go['m_Component']:
                    ref = str(component['component']['m_PathID']); obj = by[int(ref)]
                    if ref in seen or obj.type.name not in ('Transform', 'CircleCollider2D'): continue
                    seen.add(ref); geom = canonical(exact(obj.read_typetree()))
                    rows.append({'pathId': ref, 'objectName': go['m_Name'], 'referenced': True,
                                 'sha256': hashlib.sha256(geom.encode()).hexdigest(), 'originalJson': geom})
        # Sentinels have a sibling global-range component and a leader-only
        # ability-finish buff hook which the clock index does not classify.
        if path.rsplit('/', 1)[-1] in ('enemy_1509_mousek.prefab', 'enemy_1205_sfpin.prefab', 'enemy_1205_sfpin_2.prefab', 'enemy_1207_sfji.prefab', 'enemy_1207_sfji_2.prefab', 'enemy_1209_sfden.prefab', 'enemy_1209_sfden_2.prefab', 'enemy_1511_mdrock.prefab', 'enemy_1088_ltsmer.prefab', 'enemy_1088_ltsmer_2.prefab', 'enemy_1104_lfkght.prefab', 'enemy_1104_lfkght_2.prefab', 'enemy_1104_lfkght_3.prefab', 'enemy_1513_dekght.prefab', 'enemy_1513_dekght_2.prefab', 'enemy_1073_dscout.prefab', 'enemy_1073_dscout_2.prefab', 'enemy_1425_lrcmra.prefab', 'enemy_1425_lrcmra_2.prefab', 'enemy_1213_mtrsnp.prefab', 'enemy_1213_mtrsnp_2.prefab', 'enemy_1214_mtrmgc.prefab', 'enemy_1214_mtrmgc_2.prefab', 'enemy_1216_cansld.prefab', 'enemy_1216_cansld_2.prefab', 'enemy_1215_ptrarc.prefab', 'enemy_1215_ptrarc_2.prefab', 'enemy_1219_mtrbty.prefab', 'enemy_1219_mtrbty_2.prefab', 'enemy_1217_rescar.prefab', 'enemy_1217_rescar_2.prefab', 'enemy_1218_bomscr.prefab', 'enemy_1218_bomscr_2.prefab'):
            for r in list(rows):
                if r['objectName'] not in ('enemy_1509_mousek', 'DriftSand', 'SandStorm', 'Mark', 'MaxHpAsc', 'MaxHpDes', 'NoShield', 'shield', 'enrage', 'enemy_1205_sfpin', 'enemy_1205_sfpin_2', 'PowerAttack', 'enemy_1207_sfji', 'enemy_1207_sfji_2', 'enemy_1209_sfden', 'enemy_1209_sfden_2', 'PowerUp', 'Default', 'AtkUp', 'DeadSpawn', 'InvisibleShield', 'AuraInvisible', 'Awake', 'Selector', 'OrigAura', 'triggerAnim', 'Attack', 'Trigger', 'Combat', 'BornCar', 'ChargeAttack', 'TripleAttack', 'AtkDesWeaken', 'reborn', 'Charge', 'RefreshShield', 'Occupy'): continue
                d = json.loads(r['originalJson'])
                go = by[int(d['m_GameObject']['m_PathID'])].read_typetree()
                for component in go['m_Component']:
                    ref = str(component['component']['m_PathID']); obj = by[int(ref)]
                    if ref in seen or obj.type.name != 'MonoBehaviour': continue
                    seen.add(ref); sibling = canonical(exact(obj.read_typetree()))
                    rows.append({'pathId': ref, 'objectName': go['m_Name'], 'referenced': True,
                                 'sha256': hashlib.sha256(sibling.encode()).hexdigest(), 'originalJson': sibling})
        # Explicit per-prefab sibling scopes avoid copying extraction branches
        # when a new family uses attack hooks or companion target selectors.
        sibling_names = {
            'enemy_1128_spmage': {'Attack','Trigger','ChargeAttack','YinYang'},
            'enemy_1128_spmage_2': {'Attack','Trigger','ChargeAttack','YinYang'},

            'enemy_1126_spslme': {'Combat','YinYang','Boom','BoomToSame','BoomToDiff','BoomHint','BoomTrigger','DefaultBoomFromYin','DefaultBoomFromYang','BoomFromYin','BoomFromYang'},
            'enemy_1126_spslme_2': {'Combat','YinYang','Boom','BoomToSame','BoomToDiff','BoomHint','BoomTrigger','DefaultBoomFromYin','DefaultBoomFromYang','BoomFromYin','BoomFromYang'},

            'enemy_1124_spbow': {'Attack','Trigger','YinYang'},
            'enemy_1124_spbow_2': {'Attack','Trigger','YinYang'},
            'enemy_1127_sptrkg': {'Combat','YinYang','BlockableTick','Passsive'},
            'enemy_1127_sptrkg_2': {'Combat','YinYang','BlockableTick','Passsive'},

            'enemy_1129_spklr': {'Combat','YinYang','AtkUp'},
            'enemy_1129_spklr_2': {'Combat','YinYang','AtkUp'},

            'enemy_1122_sphond': {'Combat','YinYang'},
            'enemy_1122_sphond_2': {'Combat','YinYang'},
            'enemy_1123_spsbr': {'Combat','YinYang'},
            'enemy_1123_spsbr_2': {'Combat','YinYang'},
            'enemy_1125_spshld': {'Combat','YinYang','Taunt'},
            'enemy_1125_spshld_2': {'Combat','YinYang','Taunt'},

            'enemy_1284_sgprst': {'Attack','Trigger','Passive','SelectVg'},

            'enemy_1403_gunsho': {'Combat','Attack','Selector','CrossAttack'},
            'enemy_1403_gunsho_2': {'Combat','Attack','Selector','CrossAttack'},
            'enemy_1404_msnip': {'Combat','Attack','Selector','CrossAttack','Invisible'},
            'enemy_1404_msnip_2': {'Combat','Attack','Selector','CrossAttack','Invisible'},
            'enemy_1409_bdguad': {'Combat','Attack','Selector','CrossBomb','DmgResist'},
            'enemy_1409_bdguad_2': {'Combat','Attack','Selector','CrossBomb','DmgResist'},
            'enemy_1299_ymkilr': {'Combat','Trigger','InvisibleCombat','Invisible'},
            'enemy_1299_ymkilr_2': {'Combat','Trigger','InvisibleCombat','Invisible'},
            'enemy_1184_cadkgt': {'Attack','Trigger','ChargeAttack','Passive'},
            'enemy_1184_cadkgt_2': {'Attack','Trigger','ChargeAttack','Passive'},
            'enemy_1184_cadkgt_3': {'Attack','Trigger','ChargeAttack','Passive'},
            'enemy_2125_dylnpp': {'Fly','Normal','Combat','Attack','CircleDamage'},
            'enemy_1309_mhboar': {'Combat','Rush','FirstAttack','Crash'},
            'enemy_1309_mhboar_2': {'Combat','Rush','FirstAttack','Crash'},
            'enemy_1191_krgrg': {'Combat','unbalanced_bleed','Boom'},
            'enemy_1191_krgrg_2': {'Combat','unbalanced_bleed','Boom'},
            'enemy_1523_mandra': {'Combat','NeverTrigger','StoneSkin','PetrifiedRay','Trigger','ReSummonStoneSkin','Attack','StoneSkin_2_fly','StoneSkin_2','SummonDupilr','Summon','Pull','selector','SummonStoneSkin','SummonStoneSkin_2','SelfStun','Reborn','Passives','TileSpawn'},
            'enemy_1512_mcmstr': {'Attack','Trigger','Combat','CutTree','bird_run','combat','Reborn','bomb[reborning]'},
            'enemy_1528_manfri': {'Attack','Trigger','Reborn','Funnel_rage_charge','Funnel_s1','Funnel_s1_charge','Funnel_rage','selector','Pose','Funnel_s2','trigger_abilities','Funnel_s2_charge','Funnel_common','Shield[disable]','Shield','aura'},
            'enemy_1432_lrccon': {'Empty','Trigger','Passive','ApplyMark','Transport'},
            'enemy_1554_lrtsia': {'Attack','ShieldP1','ProjectileShieldP1','Selector','ProjectileShieldP1_core','CaptureSoulS1','HpCounter','SpawnLrcconTriggeredByHpLoss','SpawnLrccon','Doom','DuplicateLrccon','DamageBuffer','SelectLrccon','ShieldP2','ProjectileShieldP2_1','ProjectileShieldP2_1_core','ProjectileShieldP2_2','ProjectileShieldP2_2_core','PassiveP2','CaptureSoulS2','HpCounterP2','DoomP2','DuplicateLrcconP2TriggeredByHpLoss','DuplicateLrcconP2','SelectLrcconP2','DuplicateLrcconP3','PassiveP3','Wingame','Reborn','CaptureSoulReborn','Animation','Passive','RebornP1','RebornP2','Immune'},
            'enemy_1506_patrt': {'Combat','Shield','Taunt','ReleaseWave','Attack','Trigger','ThrowSpear[Rage]','immo_trigger[rage]','Strength','Reborn','Immo[Rage]','Selector','SleepImmune','OreImmune','immo_trigger[reborning]'},
            'enemy_1503_talula': {'Attack','Trigger','Combat','DragonFire','DanceFire','DragonFire[Half]','DanceFire[Half]','HalfHp'},
            'enemy_1107_uoffcr': {'Attack','Combat','Trigger'},
            'enemy_1363_spnshd': {'BmbcarBuff'},
            'enemy_1363_spnshd_2': {'BmbcarBuff'},
            'enemy_1366_dcolle': {'Attack','Collect','Passive'},
            'enemy_1366_dcolle_2': {'Attack','Collect','Passive'},
            'enemy_1365_spnwiz': {'Attack','Reborn','Reborning','Passive','Revive'},
            'enemy_1365_spnwiz_2': {'Attack','Reborn','Reborning','Passive','Revive'},
            'enemy_1368_spilot': {'ChargeOre','DebuffAura','Attack','Charge','Aura','Reborn','Selector'},
            'enemy_1547_blord': {'Attack','Selector','BloodFog','BloodFountain','BldoreMark'},
            'enemy_1547_blord_2': {'Combat','BloodFog2','BloodFountain1','BloodFountain2','BloodFountain3','FountainDamage','FountainAlarm','FountainMark','FountainHint','FountainKillSelector','HpAuraCtrl','HpAura','Resistance','HpRecover','KillBmbcar','Selector'},
            'enemy_10072_mpprhd': {'SpawnEnemy','SpawnTrap','Ability0','GrabBegin','GrabEnd','Click','Angry'},
            'enemy_3010_mcreep': {'Selector','Attack','TileEscapeShadowManager','GetHeal','FearLoseBlood','Passive'},
            'enemy_10120_uaghst': {'Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep'},
            'enemy_10120_uaghst_2': {'Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep'},
            'enemy_10124_uashld': {'Combat','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep','ExtraPower'},
            'enemy_10124_uashld_2': {'Combat','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep','ExtraPower'},
            'enemy_10121_uasnip': {'Combat','Selector','Attack','ExtraPowerListener','Passive'},
            'enemy_10121_uasnip_2': {'Combat','Selector','Attack','ExtraPowerListener','Passive'},
            'enemy_10122_uacann': {'Selector','Attack','ProjectileBoomRange','Passive'},
            'enemy_10122_uacann_2': {'Selector','Attack','ProjectileBoomRange','Passive'},
            'enemy_10123_uareap': {'Combat','Selector','Attack','PowerEffectManager','AssignAddtionCnt','MainMultiRangedAttack','SkyProjectile','Passive','SelectNearestMcreep','BlockMcreep'},
            'enemy_10123_uareap_2': {'Combat','Selector','Attack','PowerEffectManager','AssignAddtionCnt','MainMultiRangedAttack','SkyProjectile','Passive','SelectNearestMcreep','BlockMcreep','AttackParam','KillBonusAura'},
            'enemy_10125_uacomd': {'Combat','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep','AuraOverseeBattle'},
            'enemy_10125_uacomd_2': {'Combat','Selector','Attack','Passive','SelectNearestMcreep','BlockMcreep','AuraOverseeBattle'},
            'enemy_1571_mirbst': {'M1','M2','Combat','Selector','Attack','M0CrazyBonus','RunController','M0Passive','RunToNearestHole','M1Passive','StartRun','M2LimitCrazyBonus','AttackParam','Effect','Passive','ThrowStone','TraceTarget','TileSelector','IncreasedDamage','HpRatioCtrl','RecordCharacterDamage'},
            'enemy_10128_fearpj': {'Die','Combat','Selector','Attack','BornEffect'},
            'enemy_1572_folchr': {'M1','M2','Selector','Attack','MovedShadowTile','FogProjectile','FogEffect','GuoDu','M0Reborn','ExitBanCameraMove','RangeAttack','PowerAttack','M1Passive','ReviveEnd','AttributeUpdate','HpRatioTriggerS2','Effect','SummonFearpj','M2AOE','AttractMcreep','SelectMcreep','Passive'},
            'enemy_10201_muinf': {'Combat','MuradPollut'},
            'enemy_10201_muinf_2': {'Combat','MuradPollut'},
            'enemy_10202_mubow': {'S1','Selector','Attack','Ability0','MuradPollut'},
            'enemy_10202_mubow_2': {'S1','Selector','Attack','Ability0','MuradPollut'},
            'enemy_10211_murad': {'S1','Selector','Attack','Ability0','HideRoundLaser','RoundLaser','LevelUp','CheckAppear'},
            'enemy_10203_mumag': {'Selector','Attack','ChargeRift'},
            'enemy_10204_mudia': {'Combat','SummonSelf','MuradPollut'},
            'enemy_10204_mudia_2': {'Combat','SummonSelf','MuradPollut'},
            'enemy_10206_muveg': {'Combat','MuradPollut','ReverseDamage'},
            'enemy_10207_mubrut': {'S1','Combat','Ability0','MuradPollut'},
            'enemy_10208_mucow': {'Combat','DeadSummon'},
            'enemy_1590_muama': {'Selector','Attack','Blink','SameTargetAtkUp','DamageResistance','HorizontalLineAttack','VerticalLine'},
            'enemy_1591_mutwin': {'Selector','Attack','Blink','SameTargetAtkUp','DamageResistance','HorizontalLineAttack','VerticalLine','FakeDeath','Reborn','PassiveBuff'},
            'enemy_1591_mutwin_2': {'Selector','Attack','Blink','SameTargetAtkUp','DamageResistance','HorizontalLineAttack','VerticalLine','FakeDeath','Reborn','PassiveBuff'},
            'enemy_1593_musnake': {'Combat','Attack','GlobalLineAttack','Injured','TimeOut','StepKill','DamageResistance','InitFireButton'},
            'enemy_1265_durcar': {'HitTurngear','HitAlly','HitEnemy','Suicide','Boom','Immune','IgnoreEvade','Log'},
            'enemy_10164_tjgxb': {'1','2','Combat'},
            'enemy_10164_tjgxb_2': {'1','2','Combat'},
            'enemy_10165_tjggb': {'Attack','Selector'},
            'enemy_10165_tjggb_2': {'Attack','Selector'},
            'enemy_10166_tjgdlb': {'Combat','1'},
            'enemy_10166_tjgdlb_2': {'Combat','1'},
            'enemy_3012_tjgcb': {'1','Combat'},
            'enemy_10167_tjgsfj': {'Attack','Selector','write','1'},
            'enemy_10167_tjgsfj_2': {'Attack','Selector','write','1'},
            'enemy_3013_tjglb': {'1','2','Combat'},
            'enemy_10058_cjfrog': {'Default','Melee','Attack','Combat','Selector','Prey','Ability0'},
            'enemy_10058_cjfrog_2': {'Default','Melee','Attack','Combat','Selector','Prey','Ability0'},
            'enemy_10173_tjgbsf': {'Attack','Selector','write','1'},
            'enemy_10173_tjgbsf_2': {'Attack','Selector','write','1'},
            'enemy_10169_tjgtsz': {'1','Attack','Selector','erase','Passive'},
            'enemy_10169_tjgtsz_2': {'1','Attack','Selector','erase','Passive'},
            'enemy_10168_tjgly': {'Combat','dive','surface','1'},
            'enemy_10168_tjgly_2': {'Combat','dive','surface','1'},
            'enemy_10210_muwiz': {'Selector','Attack','GetShield','LockDamage','MuradPollut','Shiled','StealAtk'},
            'enemy_10209_mubag': {'Combat','Attack','TraceTarget','GroupTraceSelector','MuradSelector','DefaultTraceSelector','AoeDamage','ReachedAura','Selector','AtkUp'},
            'enemy_10209_mubag_2': {'Combat','Attack','TraceTarget','GroupTraceSelector','MuradSelector','DefaultTraceSelector','AoeDamage','ReachedAura','Selector','AtkUp'},
            'enemy_10208_mucow_2': {'Combat','DeadSummon'},
            'enemy_10207_mubrut_2': {'S1','Combat','Ability0','MuradPollut'},
            'enemy_10206_muveg_2': {'Combat','MuradPollut','ReverseDamage'},
            'enemy_10205_mufly': {'S1','S2','Combat','Attack','ReachedAura','TraceTarget','GroupTraceSelector','ParallelGroupselector','Selector0','Selector1','DefaultTraceSelector','DefaultBoom','S1Boom','S2Boom','Charge','Ability0'},
            'enemy_10205_mufly_2': {'S1','S2','Combat','Attack','ReachedAura','TraceTarget','GroupTraceSelector','ParallelGroupselector','Selector0','Selector1','DefaultTraceSelector','DefaultBoom','S1Boom','S2Boom','Charge','Ability0'},
            'enemy_10203_mumag_2': {'Selector','Attack','ChargeRift'},
            'enemy_10126_rkbomb': {'M1','Combat','Selector','Attack','Shield','M1Start','Passive','SelectNearestMcreep','BlockMcreep'},
            'enemy_10126_rkbomb_2': {'M1','Combat','Selector','Attack','Shield','M1Start','Passive','SelectNearestMcreep','BlockMcreep'},
            'enemy_10127_rkmbst': {'M1','Combat','Selector','Attack','M0Shield','M0Passive','M1Start','Passive','SelectNearestMcreep','BlockMcreep'},
            'enemy_10127_rkmbst_2': {'M1','Combat','Selector','Attack','M0Shield','M0Passive','M1Start','Passive','SelectNearestMcreep','BlockMcreep'},
            'enemy_1564_mpprts': {'Dizzy','Attack','Ability0','DizzyEnd','TimeUp'},
            'enemy_1565_mpprme': {'Combat','Attack','Selector','Reborn','RebornAnim','FireBall','StartFlyP1','StartFlyP2','StartFlyRay','CardBoom','MoveFly_p1','MoveFly_p2','FlyRay','Ray','Land','LandP2','Skill_4_End','Ability0','Ability1','Spawn','BindPrts'},
            'enemy_1553_lrdead': {'Attack','Trigger','Laser','LaserS1','LaserHalfHp','Suicide','Selector','SelectP1','SelectCore','Immunes','Fx'},
            'enemy_1553_lrdead_2': {'Empty','Trigger','LaserDefault','LaserS1','LaserS2','LaserS3','Passive','CtrlGuns','Selector','SelectCore','SelectGun'},
            'enemy_1369_bmbcar1': {'Attack','Selector','Explosion','Summon','SpCtrl','MoveBackwards','Passive'},
            'enemy_1370_bmbcar2': {'Attack','Passive'},
            'enemy_1109_uabone': {'Attack','Combat','Trigger'},
            'enemy_1109_uabone_2': {'Attack','Combat','Trigger'},
            'enemy_1107_uoffcr_2': {'Attack','Combat','Trigger'},
            'enemy_1111_ucommd': {'Attack','Combat','Trigger'},
            'enemy_1111_ucommd_2': {'Attack','Combat','Trigger'},
            'enemy_3002_ftrtal': {'Attack','Trigger','DragonFire','DanceFire','DragonFire[Half]','DanceFire[Half]','HalfHp','NeutralTag','Dead','Log'},
            'enemy_3002_ftrtal_s': {'Attack','Trigger','DragonFire','DanceFire','DragonFire[Half]','DanceFire[Half]','HalfHp','NeutralTag','EffectsBuff','Dead'},
            'enemy_1505_frstar': {'Attack','Trigger','ArcticBlast','IceShield','Reborn','SleepImmune'},
            'enemy_2003_rockman': {'Combat','Attack','Trigger','StunAttack'},
            'enemy_2004_balloon': {'Combat','Trigger','Attack','Effect','TakeOff','Selector'},
            'enemy_2013_csbot': {'Combat','Poison'},
            'enemy_1307_mhrhcr': {'Combat','Weakness','WeaknessUI'},
            'enemy_1307_mhrhcr_2': {'Combat','Weakness','WeaknessUI'},
            'enemy_1395_dhxts': {'Combat','Attack','Selector','TL','Passive'},
            'enemy_1395_dhxts_2': {'Combat','Attack','Selector','TL','Passive'},
            'enemy_1326_cbagen': {'Combat','ReduceBlockCnt'},
            'enemy_1326_cbagen_2': {'Combat','ReduceBlockCnt'},
            'enemy_1435_dsflys': {'Attack','Selector','0','1','KilledToLog'},
            'enemy_1435_dsflys_2': {'Attack','Selector','0','1','KilledToLog'},
            'enemy_1331_cbsisy': {'Combat','AttackTrigger','AttackTriggerForRistar','AntiRistar','RistarSpeedDown','FourDirAttackIdle','FourDirAttackMove','FourDirAttackForRistar','Selecter','CloseAttack','Selector','CloseAttackForRistar'},
            'enemy_1331_cbsisy_2': {'Combat','AttackTrigger','AttackTriggerForRistar','AntiRistar','RistarSpeedDown','FourDirAttackIdle','FourDirAttackMove','FourDirAttackForRistar','Selecter','CloseAttack','Selector','CloseAttackForRistar'},
            'enemy_1436_dsdivi': {'Attack','Selector','0','KilledToLog'},
            'enemy_1436_dsdivi_2': {'Attack','Selector','0','KilledToLog'},
            'enemy_1183_mlasrt': {'Trigger','Attack','PowerAttack','EpDamage'},
            'enemy_1183_mlasrt_2': {'Trigger','Attack','PowerAttack','EpDamage'},
            'enemy_1183_mlasrt_3': {'Trigger','Attack','PowerAttack','EpDamage','Passive'},
            'enemy_1305_mhslim': {'Combat','Attack','Selector','EpDamage','LogKilled'},
            'enemy_1305_mhslim_2': {'Combat','Attack','Selector','EpDamage','LogKilled'},
            'enemy_1233_dsshtr': {'Attack','Selector','EpDamage'},
            'enemy_1233_dsshtr_2': {'Attack','Selector','EpDamage'},
            'enemy_1231_dsrunr': {'Combat','BlockFree','Evade','EpDamage','CommonAbilities'},
            'enemy_1231_dsrunr_2': {'Combat','BlockFree','Evade','EpDamage','CommonAbilities'},
            'enemy_1301_ymcnon': {'Attack','Trigger'},
            'enemy_1301_ymcnon_2': {'Attack','Trigger'},
            'enemy_1302_ymtro': {'ClosedBus','Combat','Bus','BusMark','Selector','Others'},
            'enemy_1302_ymtro_2': {'ClosedBus','Combat','Bus','BusMark','Selector','Others'},
            'enemy_1336_bldbat': {'Attack','Selector','BloodHit'},
            'enemy_1336_bldbat_2': {'Attack','Selector','BloodHit'},
            'enemy_1337_bhrknf': {'Combat','Attack','Selector','CostMeleeAttack','CostRangedAttack'},
            'enemy_1337_bhrknf_2': {'Combat','Attack','Selector','CostMeleeAttack','CostRangedAttack'},
            'enemy_1440_dselec': {'Combat','Attack','Selector','0','KilledToLog'},
            'enemy_1440_dselec_2': {'Combat','Attack','Selector','0','KilledToLog'},
            'enemy_1438_dspred': {'Attack','Combat','Selector','0','1','KilledToLog'},
            'enemy_8017_vcblva': {'Combat','block_tile'},
            'enemy_8013_mcnrsh': {'rush','crash'},
            'enemy_8015_mcnrhd': {'Attack','Selector','multiAttack','special','reborn','rest','rest_end'},
            'enemy_2006_flsnip': {'Attack','Trigger','Invincible','Log','CriticalHit','SummonBallis','BlockFree'},
            'enemy_1507_mephi': {'Heal','HealAura','Trigger'},
            'enemy_1227_dair': {'Attack','Trigger','hide','charge_trigger','periodic_damage','charge'},
            'enemy_1227_dair_2': {'Attack','Trigger','hide','charge_trigger','periodic_damage','charge'},
            'enemy_1223_dmech': {'Combat','Trigger','charge_gunctrl','trigger','deathrattle'},
            'enemy_1223_dmech_2': {'Combat','Trigger','charge_gunctrl','trigger','deathrattle'},
            'enemy_1314_wdnjd': {'CivilianMode','EnemyMode','Combat','Attack','civilianModeTalent','EnhancedAttack','moveSpeed','pretending','SwitchMode','CommonAbilities','Talents'},
            'enemy_1313_wdfmr': {'CivilianMode','Combat','Attack','civilianModeTalent','civilianTalent','Talents'},
            'enemy_1313_wdfmr_2': {'CivilianMode','Combat','Attack','civilianModeTalent','civilianTalent','Talents'},
            'enemy_1316_wdpjd': {'CivilianMode','EnemyMode','Combat','Attack','civilianModeTalent','pretending','SwitchMode','CommonAbilities','Talents'},
            'enemy_1316_wdpjd_2': {'CivilianMode','EnemyMode','Combat','Attack','civilianModeTalent','pretending','SwitchMode','CommonAbilities','Talents'},
            'enemy_1314_wdnjd_2': {'CivilianMode','EnemyMode','Combat','Attack','civilianModeTalent','EnhancedAttack','moveSpeed','pretending','SwitchMode','CommonAbilities','Talents'},
            'enemy_1315_wdyjd': {'CivilianMode','EnemyMode','Combat','Attack','civilianModeTalent','enemyModeTalent','moveSpeed','pretending','SwitchMode','CommonAbilities','Talents'},
            'enemy_1315_wdyjd_2': {'CivilianMode','EnemyMode','Combat','Attack','civilianModeTalent','enemyModeTalent','moveSpeed','pretending','SwitchMode','CommonAbilities','Talents'},
            'enemy_1540_wdncr': {'Default','Attack','Selector','Skills','detectAll','Talents','invincibleAndBlockFree'},
            'enemy_1541_wdslms': {'CivilianMode','Default','Combat','Attack','civilianModeTalent','Talent','invincibleAndBloackFree','pretending','SwitchMode','CommonAbilities','Talents'},
            'enemy_1542_wdslm': {'CivilianMode','Combat','Attack','Talents','civilianModeTalent','P1','Trigger','P1SummonStand','P1TriggerSyncAttack','P1TryAddReduceDamageEffect','P1SummonHLevel','Skills','syncAttackP1','Selector','P2','P2Passive','P2TriggerSyncAttack','P2TriggerSyncAttackWithSummon','P2HalfHPFlag','syncAttackP2','syncAttackWithSummon','halfHPSummon','AddSelectBuff','AddBuff','standRegisterList','pretending','Immune','invincibleStack','reduceDamage','splitDamage','KillAll','disappearInvincible','reborn','auraDotDamage','validator','CommonAbilities','SwitchMode'},
            'enemy_1542_wdslm_2': {'CivilianMode','Combat','Attack','Talents','civilianModeTalent','P1','Skills','syncAttackP1','Selector','reduceDamageEffect','P2','P2Passive','syncAttackP2','syncAttackWithSummon','P3','Trigger','standRegisterList','registerSelf','pretending','Immune','invincibleStack','reduceDamage','splitDamage','KillAll','disappearInvincible','reborn','auraDotDamage','validator','rebornSwithMode','CommonAbilities','SwitchMode'},
            'enemy_1542_wdslm_3': {'Default','Combat','Skills','syncAttackP2','Selector','syncAttackWithSummon','Talents','reduceDamageEffect','standRegisterList','registerSelf','Immune','reduceDamage','splitDamage','KillAll','trySyncHostP2HalfHpInvincible','disappearInvincible'},
            'enemy_1542_wdslm_4': {'Default','Attack','Trigger','Talents','immune','invicible','unmovable','suicideAndSummon'},
            'enemy_1323_wdbshd': {'Default','Attack','Selector','Talents','lossHP'},
            'enemy_1534_stmkgt2': {'Second','HeroBomb','Combat','Attack','NeverTrigger','TriggerHeroBomb','HeroBomb[failure]','FlyToMoon','MaxHpDes','BombAttack','DownToTile','Reborn','kill','Zantetsuken'},
            'enemy_1533_stmkgt': {'First','Second','HeroBomb_1','HeroBomb_2','Combat','Attack','NeverTrigger','Boost','SelectTrigger','TriggerHeroBomb','TriggerHeroBomb_2','HeroBomb[first_state]','HeroBomb[second_state]','FlyToMoon','MarkMaxHpDes','BombAttack','DownToTile','Reborn','BornWeak','Zantetsuken'},
            'enemy_1515_bsnake': {'Default','Reborn','ScreenAttack','FinalScreenAttack','Attack','Trigger','Ignite','DragonFireExplode','Selector','SummonFlame','TrackAtNextWave','ReleaseWave','Efffect','EffectAura','Protect','Fire','Hint'},
            'enemy_1510_frstar2': {'Reborn','Attack','Trigger','IceShield','IceBurst','IceShield[Reborn]','IceBurst[Reborn]','SummonFrosts','SleepImmune','AttackFreeze'},
            'enemy_1510_frstar2_s': {'Fake_Combat','Fake_Attack','Trigger','IceShield','IceBurst','blood','SleepImmune'},
            'enemy_1508_faust': {'Attack','Trigger','Invincible','CriticalHit','SummonBallis','BlockFree'},
            'enemy_2008_flking': {'Ignite','Attack','Combat1','Combat2','Combat','Trigger','RefreshShield','AtkDown','PassiveEffect'},
            'enemy_1438_dspred_2': {'Attack','Combat','Selector','0','1','KilledToLog'},
            'enemy_1514_smephi': {'Shield','Attack','Trigger','Heal','PoisonRelease','ReleaseWave','rage_aura','HealAura','ReleaseWave_Sheild','PoisonRelease_Rage','rage_aura_state_3','poison_trigger_giver','immune','Reborn','Blink','Poison','Selector','smephi_state_2[recover]','smephi_state_3[recover]','LogBorn','LogKill'},
            'enemy_1531_bbrain': {'Activate','Aoe','AoeM2','AoePrepare','AoeRelease','Attack','AttackD','AttackL','AttackLR','AttackR','AttackU','AttackUDLR','Aura','Aura Logger','Blink','DamageSplit','HighlandStun','M2','Passive','Reborn','Trigger','Selector','AoeSelector','AoeHighlandSelector'},
            'enemy_1536_ncrmcr': {'Reborn','Attack','Combat','Trigger','Selector','Chain_1','Chain_2','Sacrifice_1','Sacrifice_2','Arson','Arson_trigger','AtkUp','Passive_trigger','Combat_scale','Aura','Validator_1','Validator_2','Mark'},
            'enemy_1527_martyr': {'Attack','Trigger','BounceAttackP1','BounceAttackP2','Reborn','SmokeBombTriggerP1','SmokeBombTriggerP2','PassiveP2','NoonArrived','ScanAll','HitSelected','Selector','SmokeBomb','SmokeProjectile','SmokeEffect','TileSelector'},
            'enemy_1520_empgrd': {'Reborn','Trigger','Attack','Selector','BlackRingP1','BlackRingP2','DamageBuffer','BlackFogTriggerP1','BlackFogTriggerP2','MarkSelf','Combat','BlackRing','Rest','WakeUp','AOE','TileSelector','FogProjectile','FogEffect','BlackFog'},

            'enemy_1281_sgcar': {'Combat','Passive','DeathRattle','Special'},
            'enemy_1281_sgcar_2': {'Combat','Passive','DeathRattle','Special'},
            'enemy_1280_sgmag': {'Attack','Trigger','AddVG','Passive','SelectVg','CooldownTrigger'},
            'enemy_1280_sgmag_2': {'Attack','Trigger','AddVG','Passive','SelectVg','CooldownTrigger'},
            'enemy_1282_sgelder': {'Combat','AuraVG','SelectVg'},
            'enemy_1282_sgelder_2': {'Combat','AuraVG','SelectVg'},
            'enemy_1283_sgkill': {'Attack','Trigger','Passive','Invisible'},
            'enemy_1283_sgkill_2': {'Attack','Trigger','Passive','Invisible'},
            'enemy_1278_sgbow': {'Attack','Trigger','Passive','VGCheck'},
            'enemy_1278_sgbow_2': {'Attack','Trigger','Passive','VGCheck'},

            'enemy_1277_sgman': {'Combat','DeathRattle','SelectVg'},
            'enemy_1277_sgman_2': {'Combat','DeathRattle','SelectVg'},
            'enemy_1279_sgbdg': {'Combat','DeathRattle','SelectVg'},
            'enemy_1279_sgbdg_2': {'Combat','DeathRattle','SelectVg'},

            'enemy_1356_egun': {'Attack','Selector','Ability0','over_energy','blacksteel_energy','AddEnergy'},
            'enemy_1356_egun_2': {'Attack','Selector','Ability0','over_energy','blacksteel_energy','AddEnergy'},
            'enemy_1352_eslime': {'Combat','Boom'},
            'enemy_1352_eslime_2': {'Combat','Boom'},
            'enemy_1355_mrfly': {'EmptyCombat','magdef_add'},
            'enemy_1355_mrfly_2': {'EmptyCombat','magdef_add'},
            'enemy_1357_erob': {'Combat','Ability0','over_energy','blacksteel_energy','steal_energy'},
            'enemy_1357_erob_2': {'Combat','Ability0','over_energy','blacksteel_energy','steal_energy'},

            'enemy_1359_ekulsr': {'Combat','Attack','Selector','Ability0','over_energy','blacksteel_energy','dec_energy'},
            'enemy_1359_ekulsr_2': {'Combat','Attack','Selector','Ability0','over_energy','blacksteel_energy','dec_energy'},

            'enemy_1353_esabr': {'Combat','Ability0','over_energy','blacksteel_energy','dec_energy'},
            'enemy_1353_esabr_2': {'Combat','Ability0','over_energy','blacksteel_energy','dec_energy'},
            'enemy_1354_eghost': {'Combat','Ability0','over_energy','blacksteel_energy','dec_energy'},
            'enemy_1354_eghost_2': {'Combat','Ability0','over_energy','blacksteel_energy','dec_energy'},
            'enemy_1358_esheld': {'Combat','Ability0','over_energy','blacksteel_energy','dec_energy'},
            'enemy_1358_esheld_2': {'Combat','Ability0','over_energy','blacksteel_energy','dec_energy'},

            'enemy_5021_tmagfd': {'Attack','Trigger','NpcEffect'},
            'enemy_1391_dhbow': {'Attack','Selector','Passive'},
            'enemy_1391_dhbow_2': {'Attack','Selector','Passive'},
            'enemy_1179_aruarw': {'Attack','Trigger','NightBuff','Passive'},
            'enemy_1179_aruarw_2': {'Attack','Trigger','NightBuff','Passive'},
            'enemy_2047_smtree': {'Attack','Passive'},
            'enemy_1135_redman': {'Combat','Attack','Trigger','Invi'},
            'enemy_1135_redman_2': {'Combat','Attack','Trigger','Invi'},
            'enemy_10053_cjman': {'Combat','Attack','Selector'},
            'enemy_10053_cjman_2': {'Combat','Attack','Selector'},
            'enemy_1178_dscorp': {'NightBuff','Combat'},
            'enemy_1178_dscorp_2': {'NightBuff','Combat'},
            'enemy_5010_catrdg': {'Crash'},
            'enemy_10069_ftlsj': {'Combat'},
            'enemy_10069_ftlsj_2': {'Combat'},
            'enemy_1080_sotidp': {'Strength'},
            'enemy_1080_sotidp_2': {'Strength'},
            'enemy_1078_sotisc': {'Strength'},
            'enemy_1078_sotisc_2': {'Strength'},
            'enemy_1082_soticn': {'Strength'},
            'enemy_1082_soticn_2': {'Strength'},
            'enemy_1083_sotiab': {'Strength','Combat'},
            'enemy_1083_sotiab_2': {'Strength','Combat'},

            'enemy_10095_crgst': {'unblockable','check'},
            'enemy_10095_crgst_2': {'unblockable','check'},
            'enemy_1335_bldrat': {'Combat','BloodHit'},
            'enemy_1335_bldrat_2': {'Combat','BloodHit'},
            'enemy_1364_spnaxe': {'Attack'},
            'enemy_1364_spnaxe_2': {'Attack'},
            'enemy_10091_hlsttu': {'CircleShield','Attack'},
            'enemy_10091_hlsttu_2': {'CircleShield','Attack'},
            'enemy_10091_hlsttu_3': {'CircleShield','Attack','AttackTargetNum'},
            'enemy_1262_durplc': {'Resist'},
            'enemy_1262_durplc_2': {'Resist'},
            'enemy_2009_csaudc': {'Combat'},
            'enemy_10019_sgmum': {'hit_ad','hit_ap','Combat'},
            'enemy_10019_sgmum_2': {'hit_ad','hit_ap','Combat'},
            'enemy_1263_durbus': {'Bus','Selector','Combat'},
            'enemy_1263_durbus_2': {'Bus','Selector','Combat'},
            'enemy_1410_mmelee': {'PhysicalEvade','Combat'},
            'enemy_1410_mmelee_2': {'PhysicalEvade','Combat'},
            'enemy_1516_jakill': {'Default','R','Combat','Attack','Trigger','Reborn','Enhance','Liberty','LibertyOthersAbility','Selector','IronSandStorm','ArmorPiercing'},
            'enemy_1120_vofwiz': {'Combat','Attack','Trigger','Confinement','Liberty','AtkSpeedUp','R','L'},
            'enemy_1120_vofwiz_2': {'Combat','Attack','Trigger','Confinement','Liberty','AtkSpeedUp','R','L'},
            'enemy_1121_lifbos': {'Combat','Confinement','Liberty','Selector','LibertyOthersAbility','R','L'},
            'enemy_1121_lifbos_2': {'Combat','Confinement','Liberty','Selector','LibertyOthersAbility','R','L'},
            'enemy_1117_liiprr': {'Attack','Trigger','Confinement','Liberty','R','L'},
            'enemy_1117_liiprr_2': {'Attack','Trigger','Confinement','Liberty','R','L'},
            'enemy_1434_dsshel': {'0','KilledToLog','Combat'},
            'enemy_1271_nhkodo': {'Combat','Devour','Stronger','Selector','S1'},
            'enemy_1271_nhkodo_2': {'Combat','Devour','Stronger','Selector','S1'},
            'enemy_2064_skzwdd': {'Combat','MultiAttack'},
            'enemy_1276_telex': {'Attack','Invincible','InfiniteAttack','Trigger'},
            'enemy_1273_stmgun': {'Attack','Cannon','Trigger'},
            'enemy_1273_stmgun_2': {'Attack','Cannon','Trigger'},
            'enemy_1272_nhtank': {'Combat','Attack','AttackPolluted','PollutedRangedAtk','Empty','Trigger'},
            'enemy_1272_nhtank_2': {'Combat','Attack','AttackPolluted','PollutedRangedAtk','Empty','Trigger'},
            'enemy_1266_nhapos': {'PollutedArea', 'Trigger'},
            'enemy_1268_nhnrs': {'Heallarva', 'Trigger'},
            'enemy_1268_nhnrs_2': {'Heallarva', 'Trigger'},
            'enemy_2088_skzdwz': {'EffectAura', 'Apoptosis', 'Selector'},
            'enemy_2065_skzjs': {'Combat', '1'},
            'enemy_1193_krgbsk': {'Combat', 'AtkUp', 'StatusResistance'},
            'enemy_1193_krgbsk_2': {'Combat', 'AtkUp', 'StatusResistance'},
            'enemy_10084_hlegle': {'Selector', 'Attack', 'DamageOrBullet', 'Default'},
            'enemy_10084_hlegle_2': {'Selector', 'Attack', 'DamageOrBullet', 'Default'},
            'enemy_1536_ncrmcr': set(['Arson', 'Arson_trigger', 'AtkUp', 'Attack', 'Aura', 'Chain_1', 'Chain_2', 'Combat', 'Combat_scale', 'Default', 'Mark', 'Passive_trigger', 'Reborn', 'Sacrifice_1', 'Sacrifice_2', 'enemy_1536_ncrmcr']),
            'enemy_1294_duchns': set(['Aura', 'Bleed', 'Boom', 'Default', 'Mark', 'enemy_1294_duchns']),
            'enemy_1292_duskld': {'RebornToDefault', 'RebornToProp', 'Born', 'Default', 'enemy_1292_duskld', 'Prop', 'aura'},
            'enemy_1292_duskld_2': {'RebornToDefault', 'enemy_1292_duskld_2', 'RebornToProp', 'Born', 'Default', 'Prop', 'aura'},
            'enemy_1293_duswrd': {'Default', 'Combat', 'MultiAttack', 'ignite'},
            'enemy_1293_duswrd_2': {'Default', 'Combat', 'MultiAttack', 'ignite'},
            'enemy_1293_duswrd_3': {'Default', 'Combat', 'MultiAttack', 'ignite'},
            'enemy_1290_duflm': {'Default', 'Boom', 'Attack'},
            'enemy_1290_duflm_2': {'Default', 'Boom', 'Attack'},
            'enemy_1289_dubmb': {'Default', 'PowerAttack', 'Attack'},
            'enemy_1289_dubmb_2': {'Default', 'PowerAttack', 'Attack'},
            'enemy_1288_duskls': {'enemy_1288_duskls', 'RebornToProp', 'RebornToDefault', 'Prop', 'Default', 'aura', 'Born'},
            'enemy_1288_duskls_2': {'enemy_1288_duskls_2', 'RebornToProp', 'RebornToDefault', 'Prop', 'Default', 'aura', 'Born'},
            'enemy_1264_durgrd': {'Rage'},
            'enemy_1264_durgrd_2': {'Rage'},
            'enemy_1192_krgscr': {'Attack', 'ColdAttack', 'StatusResistance'},
            'enemy_1192_krgscr_2': {'Attack', 'ColdAttack', 'StatusResistance'},
            'enemy_1187_krghd': {'Combat', 'StatusResistance'},
            'enemy_1187_krghd_2': {'Combat', 'StatusResistance'},
            'enemy_1189_krgaxe': {'Effect', 'Combat'},
            'enemy_1189_krgaxe_2': {'Effect', 'Combat'},
            'enemy_1188_krgdrn': {'Attack', 'StatusResistance'},
            'enemy_1188_krgdrn_2': {'Attack', 'StatusResistance'},
            'enemy_1247_ltgtld': {'Attack', 'SummonShadow'},
            'enemy_1248_ltholo': {'NoCombat', 'Weak'},
            'enemy_1243_ltswar': {'FourDirAttack', 'Combat'},
            'enemy_1243_ltswar_2': {'FourDirAttack', 'Combat'},
            'enemy_1244_ltssch': {'Attack', 'Trigger'},
            'enemy_1244_ltssch_2': {'Attack', 'Trigger'},
            'enemy_1245_ltseal': {'Attack', 'Life'},
            'enemy_1241_ltmage': {'Attack', 'Trigger', 'AOEDamage'},
            'enemy_1241_ltmage_2': {'Attack', 'Trigger', 'AOEDamage'},
            'enemy_1242_ltsmag': {'Attack', 'Trigger', 'EmitProjectile'},
            'enemy_1242_ltsmag_2': {'Attack', 'Trigger', 'EmitProjectile'},

            'enemy_1238_ltmob': {'Combat', 'Attack', 'Trigger', 'ExAtk'},
            'enemy_1238_ltmob_2': {'Combat', 'Attack', 'Trigger', 'ExAtk'},
            'enemy_1239_ltbow': {'Combat', 'Attack', 'Trigger', 'ExAtk'},
            'enemy_1239_ltbow_2': {'Combat', 'Attack', 'Trigger', 'ExAtk'},

            'enemy_1143_merrpg': {'Combat', 'Trigger', 'MoveSpeedUp', 'Melee'},
            'enemy_1143_merrpg_2': {'Combat', 'Trigger', 'MoveSpeedUp', 'Melee'},
            'enemy_2063_skzlch': {'Selector'},
            'enemy_2093_skzams': {'Trigger'},
            'enemy_2068_skzirn': {'Selector'},
        }.get(index['prefabs'][path]['rootName'], set())
        for r in list(rows):
            if r['objectName'] not in sibling_names: continue
            d = json.loads(r['originalJson'])
            go = by[int(d['m_GameObject']['m_PathID'])].read_typetree()
            for component in go['m_Component']:
                ref = str(component['component']['m_PathID']); obj = by[int(ref)]
                if ref in seen or obj.type.name not in (('MonoBehaviour', 'Transform', 'BoxCollider2D') if index['prefabs'][path]['rootName'] == 'enemy_1245_ltseal' else ('MonoBehaviour',)): continue
                seen.add(ref); sibling = canonical(exact(obj.read_typetree()))
                rows.append({'pathId': ref, 'objectName': go['m_Name'], 'referenced': True,
                             'sha256': hashlib.sha256(sibling.encode()).hexdigest(), 'originalJson': sibling})
        # Geometry scopes complement MonoBehaviour sibling scopes. A family's
        # contact contract can retain its original colliders without a new branch.
        geometry_names = {
            'enemy_1553_lrdead': {'enemy_1553_lrdead'},
            'enemy_1564_mpprts': {'enemy_1564_mpprts'},
            'enemy_1128_spmage': {'Trigger'},
            'enemy_1128_spmage_2': {'Trigger'},

            'enemy_1126_spslme': {'BoomHint','BoomTrigger'},
            'enemy_1126_spslme_2': {'BoomHint','BoomTrigger'},

            'enemy_1124_spbow': {'Trigger'},
            'enemy_1124_spbow_2': {'Trigger'},

            'enemy_1284_sgprst': {'Trigger'},

            'enemy_1403_gunsho': {'Selector'},
            'enemy_1403_gunsho_2': {'Selector'},
            'enemy_1404_msnip': {'Selector'},
            'enemy_1404_msnip_2': {'Selector'},
            'enemy_1409_bdguad': {'Selector'},
            'enemy_1409_bdguad_2': {'Selector'},
            'enemy_1309_mhboar': {'Crash'},
            'enemy_1309_mhboar_2': {'Crash'},
            'enemy_8013_mcnrsh': {'crash'},
            'enemy_8015_mcnrhd': {'Selector'},
            'enemy_2006_flsnip': {'Trigger'},
            'enemy_2008_flking': {'Trigger'},
            'enemy_1508_faust': {'Trigger'},
            'enemy_1507_mephi': {'Trigger'},
            'enemy_1227_dair': {'Trigger','charge'},
            'enemy_1227_dair_2': {'Trigger','charge'},
            'enemy_1223_dmech': {'Trigger','trigger'},
            'enemy_1223_dmech_2': {'Trigger','trigger'},
            'enemy_1515_bsnake': {'Trigger'},
            'enemy_1510_frstar2': {'Trigger','IceShield','IceBurst','IceShield[Reborn]','IceBurst[Reborn]'},
            'enemy_1510_frstar2_s': {'Trigger','IceShield','IceBurst'},
            'enemy_1520_empgrd': {'Trigger','Selector','TileSelector'},
            'enemy_1527_martyr': {'Trigger','Selector','TileSelector'},
            'enemy_1536_ncrmcr': {'Trigger','Selector'},
            'enemy_1523_mandra': {'Trigger','selector','Combat','Attack'},
            'enemy_1531_bbrain': {'Trigger','Selector','AoeSelector','AoeHighlandSelector'},
            'enemy_1514_smephi': {'Trigger','Selector'},
            'enemy_1512_mcmstr': {'Trigger'},
            'enemy_1528_manfri': {'Trigger'},
            'enemy_1554_lrtsia': {'Selector','CaptureSoulS1','CaptureSoulS2','CaptureSoulReborn'},
            'enemy_1506_patrt': {'Trigger','Selector'},
            'enemy_1503_talula': {'Trigger'},
            'enemy_1107_uoffcr': {'Trigger'},
            'enemy_1369_bmbcar1': {'Selector'},
            'enemy_1109_uabone': {'Trigger'},
            'enemy_1109_uabone_2': {'Trigger'},
            'enemy_1107_uoffcr_2': {'Trigger'},
            'enemy_1111_ucommd': {'Trigger'},
            'enemy_1111_ucommd_2': {'Trigger'},
            'enemy_3002_ftrtal': {'Trigger'},
            'enemy_3002_ftrtal_s': {'Trigger'},
            'enemy_1505_frstar': {'Trigger'},
            'enemy_2003_rockman': {'Trigger'},
            'enemy_1395_dhxts': {'Selector'},
            'enemy_1395_dhxts_2': {'Selector'},
            'enemy_1435_dsflys': {'Selector'},
            'enemy_1435_dsflys_2': {'Selector'},
            'enemy_1331_cbsisy': {'Selecter','Selector','AntiRistar','RistarSpeedDown'},
            'enemy_1331_cbsisy_2': {'Selecter','Selector','AntiRistar','RistarSpeedDown'},
            'enemy_1436_dsdivi': {'Selector'},
            'enemy_1436_dsdivi_2': {'Selector'},
            'enemy_1183_mlasrt': {'Trigger'},
            'enemy_1183_mlasrt_2': {'Trigger'},
            'enemy_1183_mlasrt_3': {'Trigger'},
            'enemy_1305_mhslim': {'Selector'},
            'enemy_1305_mhslim_2': {'Selector'},
            'enemy_1233_dsshtr': {'Selector'},
            'enemy_1233_dsshtr_2': {'Selector'},
            'enemy_1301_ymcnon': {'Trigger'},
            'enemy_1301_ymcnon_2': {'Trigger'},
            'enemy_1302_ymtro': {'Selector'},
            'enemy_1302_ymtro_2': {'Selector'},
            'enemy_1336_bldbat': {'Selector'},
            'enemy_1336_bldbat_2': {'Selector'},
            'enemy_1337_bhrknf': {'Selector'},
            'enemy_1337_bhrknf_2': {'Selector'},
            'enemy_1440_dselec': {'Selector'},
            'enemy_1440_dselec_2': {'Selector'},
            'enemy_1438_dspred': {'Selector','0','1'},
            'enemy_1438_dspred_2': {'Selector','0','1'},
            'enemy_1184_cadkgt': {'Trigger'},
            'enemy_1184_cadkgt_2': {'Trigger'},
            'enemy_1184_cadkgt_3': {'Trigger'},

            'enemy_1280_sgmag': {'Trigger'},
            'enemy_1280_sgmag_2': {'Trigger'},
            'enemy_1282_sgelder': {'AuraVG'},
            'enemy_1282_sgelder_2': {'AuraVG'},
            'enemy_1283_sgkill': {'Trigger'},
            'enemy_1283_sgkill_2': {'Trigger'},
            'enemy_1278_sgbow': {'Trigger'},
            'enemy_1278_sgbow_2': {'Trigger'},

            'enemy_1356_egun': {'Selector'},
            'enemy_1356_egun_2': {'Selector'},
            'enemy_1355_mrfly': {'magdef_add'},
            'enemy_1355_mrfly_2': {'magdef_add'},
            'enemy_1359_ekulsr': {'Selector'},
            'enemy_1359_ekulsr_2': {'Selector'},
            'enemy_5021_tmagfd': {'Trigger'},
            'enemy_1391_dhbow': {'Selector'},
            'enemy_1391_dhbow_2': {'Selector'},
            'enemy_1179_aruarw': {'Trigger'},
            'enemy_1179_aruarw_2': {'Trigger'},
            'enemy_5010_catrdg': {'Crash'},
            'enemy_10053_cjman': {'Selector'},
            'enemy_10053_cjman_2': {'Selector'},
            'enemy_1263_durbus': {'Selector'},
            'enemy_1263_durbus_2': {'Selector'},
            'enemy_1366_dcolle': {'Collect'},
            'enemy_1366_dcolle_2': {'Collect'},
            'enemy_1368_spilot': {'Aura', 'Charge'},
            'enemy_1547_blord_2': {'HpRecover', 'KillBmbcar'},
            'enemy_2063_skzlch': {'Selector'},
            'enemy_2093_skzams': {'Trigger'},
        }.get(path.rsplit('/', 1)[-1].removesuffix('.prefab'), set())
        for r in list(rows):
            if r['objectName'] not in geometry_names: continue
            d = json.loads(r['originalJson'])
            go = by[int(d['m_GameObject']['m_PathID'])].read_typetree()
            for component in go['m_Component']:
                ref = str(component['component']['m_PathID']); obj = by[int(ref)]
                if ref in seen or obj.type.name not in ('CircleCollider2D', 'BoxCollider2D', 'Transform'): continue
                seen.add(ref); original = canonical(exact(obj.read_typetree()))
                rows.append({'pathId': ref, 'objectName': go['m_Name'], 'referenced': True,
                             'sha256': hashlib.sha256(original.encode()).hexdigest(), 'originalJson': original})
        for r in rows: used_templates.update(template_keys(json.loads(r['originalJson'])))
templates, todo = {}, sorted(used_templates)
while todo:
    k = todo.pop()
    if k in templates: continue
    templates[k] = template_of(k); todo.extend(template_keys(templates[k]))
cn_template_keys = sorted(k for k in templates if k not in TEMPLATES)
# Retain the reviewed projectile controllers from the separately pinned shared
# bundle. Both Bombtail variants share motion/target/hit behavior, not visuals.
projectile_source = next(r for r in json.loads((ROOT / 'data/arkpedia-cn-native-source.json').read_bytes())['bundles']
                         if r['path'] == 'battle/prefabs/[uc]projectiles.ab')
raw = (C / 'bundles' / projectile_source['path']).read_bytes()
assert len(raw) == projectile_source['bytes'] and hashlib.sha256(raw).hexdigest() == projectile_source['sha256']
by = {o.path_id: o for o in UnityPy.load(raw).objects}
projectiles = {}
for o in by.values():
    if o.type.name not in ('MonoBehaviour', 'BoxCollider2D', 'CircleCollider2D', 'Transform'): continue
    d = o.read_typetree()
    name = by[d['m_GameObject']['m_PathID']].read_typetree()['m_Name']
    if name not in ('projectile_enemy_mubow','projectile_enemy_mubow_magic','projectile_enemy_murad','projectile_enemy_murad_hide','projectile_enemy_mufly','projectile_enemy_muwiz','projectile_enemy_muwiz_line','projectile_enemy_muama','projectile_enemy_muama_line_h','projectile_enemy_muama_line_v','projectile_enemy_mutwin','projectile_enemy_mutwin_line_h','projectile_enemy_mutwin_line_v','projectile_enemy_musnake','projectile_enemy_durcar','projectile_enemy_tjggb','projectile_enemy_tjgsfj','projectile_enemy_mumag','projectile_enemy_mumag_charge','projectile_enemy_folchr','projectile_enemy_folchr_power','projectile_folchr_m0_guodu','projectile_folchr_m0_guodu_effect','projectile_enemy_mpprme','projectile_enemy_mpprme_ball','projectile_enemy_mpprme_ray','projectile_enemy_mpprme_ice','projectile_enemy_mpprme_ice_2','projectile_enemy_dmech_charge','projectile_enemy_dair','projectile_frstar2','projectile_faust','projectile_faust_s1','projectile_enemy_flking','projectile_enemy_flsnip','projectile_enemy_flsnip_s1','projectile_enemy_mcnrhd_skill','projectile_enemy_dselec','projectile_enemy_bldbat','projectile_enemy_bhrknf','projectile_enemy_ymcnon','projectile_enemy_dsshtr','projectile_enemy_mhslim','projectile_enemy_mlasrt','projectile_enemy_mlasrt_s','projectile_enemy_dsdivi','projectile_enemy_cbsisy','projectile_enemy_cbsisy_2','projectile_enemy_dsflys','projectile_enemy_rockman','projectile_enemy_spmage','projectile_enemy_spmage_s','projectile_enemy_spslme','projectile_enemy_spslme_1','projectile_enemy_spslme_s','projectile_enemy_spslme_s_1','projectile_enemy_sgprst','projectile_enemy_sgprst_s','projectile_enemy_gunsho','projectile_enemy_msnip','projectile_enemy_bdguad','projectile_enemy_cadkgt','projectile_enemy_cadkgt_s','projectile_enemy_krgrg','projectile_enemy_krgrg_2','projectile_enemy_sgmag','projectile_enemy_sgkill','projectile_enemy_sgbow','projectile_enemy_sgbow_vg','projectile_enemy_egun', 'projectile_enemy_eslime', 'projectile_enemy_ekulsr', 'projectile_enemy_tidmag', 'projectile_enemy_dhbow_magic', 'projectile_enemy_dhbow_phy', 'projectile_enemy_aruarw_night', 'projectile_enemy_aruarw_bright', 'projectile_enemy_redman', 'projectile_enemy_hlsttu', 'projectile_enemy_jakill', 'projectile_enemy_jakill_s1', 'projectile_enemy_vofwiz', 'projectile_enemy_liiprr', 'projectile_enemy_liiprr_2', 'projectile_enemy_telex', 'projectile_enemy_stmgun', 'projectile_enemy_stmgun_s', 'projectile_enemy_nhtank', 'projectile_enemy_nhtank_polluted', 'projectile_enemy_nhnrs', 'projectile_enemy_nhnrs_skill', 'projectile_enemy_hlegle', 'projectile_enemy_bbrain_left', 'projectile_enemy_bbrain_right', 'projectile_enemy_bbrain_up', 'projectile_enemy_bbrain_down', 'projectile_enemy_lydrty', 'projectile_enemy_lydrty_2', 'projectile_enemy_lybgpa', 'projectile_enemy_lyengs', 'projectile_enemy_lyengs_charge', 'projectile_enemy_magic_ball', 'projectile_enemy_lyacpa', 'projectile_enemy_ncrmcr', 'projectile_enemy_ncrmcr_2', 'projectile_enemy_ncrmcr_3', 'projectile_enemy_duflm', 'projectile_enemy_duflm_2', 'projectile_enemy_dubmb', 'projectile_enemy_dubmb_2', 'projectile_enemy_skzgds', 'projectile_enemy_krgscr', 'projectile_enemy_krgscr _s1', 'projectile_enemy_ltgtld', 'projectile_enemy_ltswar', 'projectile_enemy_ltmage', 'projectile_enemy_ltsmag', 'projectile_enemy_ltsmag_forward', 'projectile_enemy_ltsmag_backward', 'projectile_enemy_ltbow', 'projectile_enemy_merrpg', 'projectile_enemy_harchn_attack', 'projectile_enemy_harchn_dead', 'projectile_mousek', 'projectile_mousek_s1', 'projectile_mousek_s2', 'projectile_enemy_sfpin', 'projectile_enemy_sfpin_ex', 'projectile_bombd', 'projectile_bombd_2', 'projectile_iced', 'projectile_mortar', 'projectile_sagent_s1', 'projectile_enemy_sfhu', 'projectile_enemy_sfhu_boom', 'projectile_enemy_byokai', 'projectile_enemy_tyokai', 'projectile_enemy_tyokai_2', 'projectile_enemy_dekght', 'projectile_enemy_dekght_s', 'projectile_enemy_axetro', 'projectile_enemy_emppnt', 'projectile_lslime', 'projectile_enemy_snow_magic_ball', 'projectile_enemy_nhpbr_polluted', 'projectile_gansho', 'projectile_enemy_mtrsnp', 'projectile_enemy_mtrsnp_headshot', 'projectile_enemy_mtrmgc', 'projectile_enemy_mtrmgc_headshot', 'projectile_enemy_cansld', 'projectile_enemy_ptrarc', 'projectile_enemy_mtrbty', 'projectile_enemy_rescar', 'projectile_enemy_ltsmer', 'projectile_enemy_ltsmer_charge', 'projectile_enemy_ltlntc', 'projectile_enemy_ltlntc_2', 'projectile_enemy_mdsnpr', 'projectile_enemy_empgrd', 'projectile_enemy_empgrd_effect', 'projectile_enemy_empgrd_aoe', 'projectile_enemy_martyr', 'projectile_enemy_martyr_bounce', 'projectile_enemy_martyr_scan', 'projectile_enemy_martyr_skill', 'projectile_enemy_martyr_smoke_1', 'projectile_enemy_martyr_smoke_2', 'projectile_enemy_ncrmcr', 'projectile_enemy_ncrmcr_2', 'projectile_enemy_mandra_p2', 'projectile_enemy_mandra_ray', 'projectile_enemy_smephi', 'projectile_enemy_mcmstr', 'projectile_enemy_manfri_funnel', 'projectile_enemy_lrtsia_p1', 'projectile_enemy_lrtsia_p1_shield', 'projectile_enemy_lrtsia_p2', 'projectile_enemy_lrtsia_p2_shield', 'projectile_enemy_lrtsia_p2_2', 'projectile_enemy_lrtsia_p2_2_shield', 'projectile_spear', 'projectile_enemy_talula', 'projectile_enemy_ftrtal', 'projectile_enemy_uoffcr', 'projectile_enemy_ucommd', 'projectile_enemy_uasnip', 'projectile_enemy_uacann', 'projectile_enemy_uacann_range', 'projectile_enemy_uareap', 'projectile_enemy_uareap_skill', 'projectile_enemy_mirbst_s', 'projectile_enemy_fearpj', 'projectile_frstar', 'projectile_frstar_s1', 'projectile_enemy_bsnake', 'projectile_enemy_stmkgt_s', 'projectile_enemy_wdslm_SyncAtk', 'projectile_enemy_wdslm_SyncAtk_2', 'projectile_enemy_wdslm_p2s2', 'projectile_enemy_wdbshd', 'projectile_enemy_blord', 'projectile_enemy_blord_s[fog]', 'projectile_enemy_blord_s[stun]', 'projectile_enemy_skzlch', 'projectile_enemy_skzams'): continue
    if o.type.name == 'Transform' and name not in ('projectile_enemy_ekulsr','projectile_enemy_eslime'): continue
    text = canonical(exact(d))
    projectiles.setdefault(name, []).append({'pathId': str(o.path_id), 'sha256': hashlib.sha256(text.encode()).hexdigest(), 'originalJson': text})
# Shared projectile selectors can reference a range component or asset.
# Keep each selected range once beside its controller instead of copying its
# cells into each enemy's feature definition.
for rows in projectiles.values():
    seen = {r['pathId'] for r in rows}
    cursor = 0
    while cursor < len(rows):
        data = json.loads(rows[cursor]['originalJson']); cursor += 1
        # A passer-by selector lists its sub-selectors in _selectorGroup.
        refs = [data.get(field) for field in ['_rangeToLoad', '_selector', '_targetValidator', '_scanSelector', '_hitSelector']] + list(data.get('_selectorGroup') or [])
        for ref in refs:
            if not ref or ref['m_FileID'] != 0 or ref['m_PathID'] == '0' or ref['m_PathID'] in seen: continue
            value = exact(by[int(ref['m_PathID'])].read_typetree())
            text = canonical(value); seen.add(ref['m_PathID'])
            rows.append({'pathId': ref['m_PathID'], 'sha256': hashlib.sha256(text.encode()).hexdigest(), 'originalJson': text})
            go_ref = value.get('m_GameObject')
            if not go_ref or go_ref['m_FileID'] != 0 or go_ref['m_PathID'] == '0': continue
            go = by[int(go_ref['m_PathID'])].read_typetree()
            for sibling in go['m_Component']:
                obj = by[sibling['component']['m_PathID']]
                if str(obj.path_id) in seen or obj.type.name not in ('MonoBehaviour', 'Transform', 'BoxCollider2D', 'CircleCollider2D'): continue
                seen.add(str(obj.path_id)); text = canonical(exact(obj.read_typetree()))
                rows.append({'pathId': str(obj.path_id), 'sha256': hashlib.sha256(text.encode()).hexdigest(), 'originalJson': text})
def unique_components(rows):
    # A referenced component may also be selected directly later in the scan.
    # Retain its bytes once and prefer the indexed (non-reference) receipt.
    unique = {}
    for row in rows:
        previous = unique.get(row['pathId'])
        if previous:
            assert previous['originalJson'] == row['originalJson']
        if not previous or previous.get('referenced'):
            unique[row['pathId']] = row
    return sorted(unique.values(), key=lambda r: int(r['pathId']))


range_source = {'repository': 'Kengxxiao/ArknightsGameData', 'commit': source['source']['commit'],
                'path': 'zh_CN/gamedata/excel/range_table.json',
                'gitBlob': '8ade26d87026ee7649ff8a2d1636e7c3426959c8',
                'sha256': '4d974598394630a1ad465b954321254397f514c7fb26cba944d320ac18b874d0'}
range_raw = (ROOT / '.cache/arkpedia' / f"range_table_cn-{range_source['commit']}.json").read_bytes()
assert hashlib.sha256(range_raw).hexdigest() == range_source['sha256']
assert hashlib.sha1(f'blob {len(range_raw)}\0'.encode() + range_raw).hexdigest() == range_source['gitBlob']
ranges = json.loads(range_raw)

buff_raw = (C / 'tables/buff_table.json').read_bytes()
assert len(buff_raw) == 176162 and hashlib.sha1(f'blob {len(buff_raw)}\0'.encode() + buff_raw).hexdigest() == 'b588d86b514d61c0025c0d9534f2a4e548aae302'
buff_source = {'repository': 'Kengxxiao/ArknightsGameData', 'commit': source['source']['commit'], 'path': 'zh_CN/gamedata/buff_table.json', 'gitBlob': 'b588d86b514d61c0025c0d9534f2a4e548aae302', 'sha256': hashlib.sha256(buff_raw).hexdigest()}
buff_table = json.loads(buff_raw)
result = {'schemaVersion': 1,
    'scope': 'Original serialized content of the enemy ability components reviewed enemy features read. Each indexed originalJson hashes to the originalDataSha256 the native timing index records for that component; referenced components carry their own sha256 from the same verified bundles.',
    'source': {'nativeTimingIndex': 'data/arkpedia-enemy-clock-source.json',
               'sha256': hashlib.sha256(index_raw).hexdigest(), 'templates': template_pin, 'projectiles': projectile_source,
               'ranges': range_source, 'buffDatabase': buff_source, 'cnTemplates': cn_template_source},
    'cnTemplateKeys': cn_template_keys,
    'objects': OBJECTS,
    'scopedObjects': SCOPED_OBJECTS,
    'automaticAuxiliaryCandidates': {path: sorted(ids) for path, ids in sorted(automatic_auxiliaries.items())},
    'prefabs': {k: unique_components(v) for k, v in sorted(components.items())},
    'templates': dict(sorted(templates.items())),
    'ranges': {key: ranges[key] for key in ['x-5', 'x-4', '0-1', 'x-1']},
    'buffDatabase': {key: buff_table[key] for key in ['buff_yin', 'buff_yang', 'enemy_confinement', 'enemy_confinement_final', 'disarmed_and_cant_use_skill', 'status_resistance[inf]', 'damage_resistance[inf]', 'fear', 'act28side_energy_buff', 'act28side_over_energy_buff']},
    'projectiles': {k: sorted(v, key=lambda r: int(r['pathId'])) for k, v in sorted(projectiles.items())}}
text = json.dumps(result, ensure_ascii=False, indent=1) + '\n'
if '--check' in sys.argv:
    if OUT.read_text() != text: sys.exit('Enemy native ability evidence is stale')
    print('Enemy native ability evidence matches the pinned bundles')
else:
    OUT.write_text(text)
    print('Wrote', sum(len(v) for v in result['prefabs'].values()), 'components from', len(components), 'prefabs')
