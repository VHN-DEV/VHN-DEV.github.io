#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Build a provenance ledger from local research, without granting runtime admission."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def receipt(path):
    raw=path.read_bytes()
    return dict(path=str(path),bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest())


def build(cache):
    index=read(cache/'prefabs/index.json')
    declarations=read(cache/'battle-declarations.json')
    tables=read(cache/'table-index.json')
    verification=read(cache/'declaration-verification.json')
    assert verification['passed']
    samples={name:read(cache/(name+'.json')) for name in
             ['fang','charge-cost','patriot','friendly-talulah','shieldguard',
              'charge-cost-template','periodic-damage-template']}
    def component(sample,klass):
        rows=[o for o in samples[sample]['components'] if o['className']==klass]
        assert len(rows)==1,(sample,klass,len(rows))
        return rows[0]
    def evidence(sample,obj,keys):
        source=samples[sample]
        return dict(layer=source['layer'],bundle=source['bundle'],bundleSha256=source['sha256'],
                    asset=source['asset']['path'],file=obj['file'],pathId=obj['pathId'],
                    className=obj['className'],ownerName=obj['ownerName'],
                    observed={k:obj['data'][k] for k in keys})
    findings=[]
    fang=component('fang','Torappu.Battle.Abilities.MeleeAttack')
    assert fang['data']['_waitForAttackEvent']==1
    findings.append(dict(id='attack-release',scope='Fang base prefab',
                         evidence=evidence('fang',fang,['_waitForAttackEvent','_animKey','_atkScale','_atkScaleKey','_damageType']),
                         implication='Model cast, animation release and payload resolution separately; this flag supplies no release timestamp.'))
    character=component('fang','Torappu.Battle.Character')
    findings.append(dict(id='deployment-refund',scope='Fang base prefab',
                         evidence=evidence('fang',character,['_withdrawCostRecoverRatio','_maxWithdrawCostRatioOfRawCost','_occupiedRemainingCharacterCnt','_clearProjectileWhenDead']),
                         implication='Keep per-prefab refund, deployment-slot and projectile-lifetime policies; rounding and effective cost need native/runtime evidence.'))
    skill=component('charge-cost','Torappu.Battle.CastSkill')
    findings.append(dict(id='skill-lifecycle',scope='Shared charge-cost skill base prefab',
                         evidence=evidence('charge-cost',skill,['_allowSpRecoveryWhenAffecting','_allowNoTarget','_canCastWithNoSp','_canCastDuringBorn','_canUseInAbnormalState']),
                         implication='Skill activation, SP recovery, deployment state and target requirements are separate policies.'))
    ability=component('charge-cost','Torappu.Battle.Abilities.ActiveBuffAbility')
    assert any(b['templateKey']=='charge_cost' for b in ability['data']['_buffs'])
    for sample,template_key in [('charge-cost-template','charge_cost'),('periodic-damage-template','periodic_damage')]:
        rows=samples[sample]['matches']
        assert len(rows)==1
        row=rows[0]
        actions=[dict(eventKey=item['key'],actions=json.loads(item['value']['SerializedState']))
                 for item in row['template']['eventToActions']['_items']]
        findings.append(dict(id=template_key,scope='Base serialized buff template',
                             evidence=dict(bundle=row['bundle'],bundleSha256=row['sha256'],file=row['file'],
                                           pathId=row['pathId'],templateKey=template_key,eventActions=actions),
                             implication='Use the exact action type, blackboard keys and flags; numeric event keys require a verified enum map.'))
    trap=component('shieldguard','Torappu.Battle.Trap')
    assert trap['data']['_sideType']==1 and trap['data']['_withdrawable']==0
    findings.append(dict(id='stage-ally',scope='Shieldguard base prefab',
                         evidence=evidence('shieldguard',trap,['_sideType','_category','_occupiedRemainingCharacterCnt','_withdrawable','_blockRadiusSquare']),
                         implication='Stage allies need explicit faction, capacity, withdrawal, block geometry, healing and ability policies; do not infer them from operator or enemy IDs.'))
    for name in ['patriot','friendly-talulah']:
        root=component(name,'Torappu.Battle.Enemy')
        modes=[dict(pathId=o['pathId'],name=o['ownerName']) for o in samples[name]['components'] if o['className']=='Torappu.Battle.UnitMode']
        skills=[dict(pathId=o['pathId'],name=o['ownerName']) for o in samples[name]['components'] if o['className']=='Torappu.Battle.EnemySkill']
        findings.append(dict(id=name,scope='Base prefab hierarchy',
                             evidence=evidence(name,root,['_sideTypeIndex','_modes','_blockVolume','_canNotExit']),
                             modes=modes,skills=skills,
                             implication='Retain mode and skill controllers; stage configuration and live dispatch determine which actually execute.'))
    selected_types=['Torappu.LevelData','Torappu.LevelData+WaveData',
                    'Torappu.LevelData+WaveData+FragmentData',
                    'Torappu.LevelData+WaveData+FragmentData+ActionData',
                    'Torappu.LevelData+BranchData','Torappu.LevelData+BranchData+PhaseData',
                    'Torappu.Battle.Attributes','Torappu.Battle.Buff','Torappu.Battle.BasicSkill',
                    'Torappu.Battle.Route','Torappu.Battle.TeamSideEnemy']
    entry_points=[dict(name=t['name'],metadataOffset=t['offset'],token=t['token'],
                       fields=[f['name'] for f in t['fields']],
                       methods=[dict(name=m['name'],token=m['token'],metadataOffset=m['offset']) for m in t['methods']])
                  for t in declarations['types'] if t['name'] in selected_types]
    holder=next(b for b in index['bundles'] if b['layer']=='base' and b['relativePath']=='config/buff_template_holder.ab')
    holder_data=read(cache/'prefabs'/holder['report'])
    template_count=sum(len(o['data'].get('_templates',[])) for o in holder_data['objects'])
    inv_path=ROOT/'data/arkpedia-content-inventory.json'
    inventory=read(inv_path)
    return dict(schemaVersion=1,scope='Local EN Windows shipped declarations and serialized battle contracts; research only',
                runtimeAdmission=False,methodBodiesRecovered=False,runtimeParityVerified=False,
                sources=dict(binary=receipt(Path(index['gameRoot'])/'GameAssembly.dll'),metadata=declarations['source'],
                             prefabIndex=receipt(cache/'prefabs/index.json'),tableIndex=receipt(cache/'table-index.json'),
                             reaEvidence=receipt(cache/'rea-evidence-final.json'),recordedSimulatorInventory=receipt(inv_path)),
                counts=dict(**index['counts'],**declarations['counts'],baseBuffTemplates=template_count,
                            serializedActionTypes=len(index['actionTypes']),tablePayloads=tables['counts']),
                validation=verification,findings=findings,compiledCodeEntryPoints=entry_points,
                recordedSimulatorSummary=inventory['summary'],
                priorities=[dict(kind=x['kind'],id=x['id'],affectedStages=len(x['stages'])) for x in inventory['blockers'][:12]],
                blockers=[dict(id='native-code',detail='REA reports no configured native decompiler; formulas, rounding, scheduler ordering and compiled dispatch are not recovered.'),
                          dict(id='opaque-tables',detail='Non-JSON payload format is unidentified; three JSON level-named payloads are LevelScript graphs, not decoded map/wave records.'),
                          dict(id='coverage-refresh',detail='Read-only content inventory command failed because sibling arkpedia-data/source/data/stage-devices.json is absent. Recorded counts are not refreshed.'),
                          dict(id='source-version',detail='Base/update and simulator CN/Global sources have distinct identities; active runtime correspondence is unverified.')],
                limitations=['Bundle counts include base/update copies, not unique entities or active content.',
                             'Eight components have null script references and remain unresolved.',
                             'External reference closure and animation/art payloads are incomplete.',
                             'REA directory inventory hit its traversal/probe budgets; focused extractors define their own explicit scope.',
                             'The 64 MiB REA MCP metadata report refusal is preserved. Direct REA decoder validation is separately labelled, not presented as MCP Evidence.'])


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=ROOT/'.cache/rea-arknights')
    parser.add_argument('--out',type=Path,default=ROOT/'data/arkpedia-rea-mechanics-review.json')
    args=parser.parse_args()
    report=build(args.cache)
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps(report,ensure_ascii=True,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(output=str(args.out),counts=report['counts'],findings=len(report['findings']))))
