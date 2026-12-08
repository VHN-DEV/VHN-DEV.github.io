#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Archive bounded native findings, with checked source identities and provenance.

Consumes local research outputs; does not run a game or change simulator flags.
The whole-library retry receipt is deliberately independent of focused Ghidra.
"""
import argparse
import hashlib
import json
import tomllib
from pathlib import Path


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=True, indent=2)+'\n', encoding='utf-8')


def build(cache, data, installation):
    linked=read(cache/'linked-battle-methods.json')
    index=read(cache/'native-disassembly-index.json')
    ghidra=read(cache/'focused-ghidra-typed.json')
    assert linked['sources']['binary']==index['source']
    for source in linked['sources'].values():
        raw=Path(source['path']).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==source['sha256'], source['path']
    assert ghidra['results'] and all(r['completed'] and r['pseudocode'] for r in ghidra['results'])
    indexed={r['start']:r for r in index['records']}
    for result in ghidra['results']:
        assert result['address'] in indexed
    fixed=read(data/'arkpedia-native-fixed-point-review.json')
    mitigation=read(data/'arkpedia-native-mitigation-review.json')
    for replay in [fixed, mitigation]:
        assert replay['passed'] and replay['source']==index['source']
    doctor=read(installation/'doctor-ghidra.json')
    assert doctor['healthy']
    config=tomllib.loads((Path.home()/'.codex/config.toml').read_text(encoding='utf-8'))['mcp_servers']['rea']
    assert config['tool_timeout_sec']==2100
    assert config['env']['GHIDRA_HEADLESS_MAXMEM']=='8G'
    assert config['env']['REA_GHIDRA_STARTUP_TIMEOUT_MS']=='1800000'
    jdk=read(installation/'jdk25-source.json')['binary']['package']
    retry_path=cache/'native-fp-multiply-success.json'
    retry=read(retry_path) if retry_path.exists() else None
    if retry is None:
        retry_summary={'state':'not-finalized', 'note':'Do not treat this as successful whole-library analysis.'}
    elif 'error' in retry:
        error=retry['error']
        retry_summary={'state':'failed', 'code':error.get('code'), 'message':error.get('message')}
    else:
        retry_summary={'state':'completed', 'receipt':'Local cache native-fp-multiply-success.json; inspect its Evidence for scope.'}
    cleanup_path=cache/'ghidra-large-cleanup.json'
    if cleanup_path.exists():
        retry_summary['cleanupReceipt']=read(cleanup_path)
    state_path=cache/'ghidra-large-state.json'
    if state_path.exists():
        retry_summary['cleanupPendingAfterTimeout']=read(state_path)['result']['cleanup_pending']
    export_path=cache/'ghidra-large-export.json'
    if export_path.exists():
        exported=read(export_path)['result']
        retry_summary['exportedEvidenceRecords']=exported['records']
    archived=dict(schemaVersion=1, sources=linked['sources'], **ghidra)
    write(data/'arkpedia-native-ghidra-review.json', archived)
    fields=[f for f in linked['fields'] if f['type'] in {
        'Torappu.Battle.Attributes', 'Torappu.Battle.BattleFormula+AttackInfo',
        'Torappu.Battle.Entity+SpController', 'Torappu.PrecisePeriodicTimer',
        'Torappu.PeriodicTimer', 'Torappu.Battle.BattleController'}]
    # Retain relevant instance layouts and named timing/hotfix static slots only.
    fields=[f for f in fields if not f.get('isStatic') or any(x in f['name'].lower() for x in ['delta', 'sp', 'tick'])]
    records=[{k:v for k,v in r.items() if k!='output'} for r in index['records']]
    report=dict(schemaVersion=1, researchDate='2026-12-06',
        scope='Static compiled fallback mechanics and explicitly bounded original-instruction replay',
        sources=linked['sources'], binary=linked['binary'], linkageCounts=linked['counts'],
        provenance=dict(linkage=linked['producer'], disassembly=index['producer'],
                        ghidra=ghidra['producer'], metadataReport='REA MCP full report refused at 64 MiB; direct decoder/linker used separately'),
        installation=dict(reaVersion='7.0.0', ghidraVersion='12.2',
            ghidraArchive=dict(url='https://github.com/NationalSecurityAgency/ghidra/releases/download/Ghidra_12.2_build/Ghidra_12.2_PUBLIC_20261016.zip',
                               sha256='2c2cd776db3c1f6a097ba418922378ac3649cadd5e844a6f5f088ae628a7be67'),
            jdkArchive=dict(url=jdk['link'],sha256=jdk['checksum']),
            providerDoctorHealthy=doctor['healthy'],
            providerChecks=[dict(name=c['name'],ok=c['ok']) for c in doctor['scope_checks']],
            codexConfiguration=dict(heap='8G',reaStartupTimeoutMs=1800000,codexToolTimeoutSec=2100,
                                    validation='Python tomllib and codex mcp get rea --json accepted repaired configuration'),
            wholeLibraryRetry=retry_summary),
        functions=records, fields=fields,
        fieldOffsetCaveat='Registered value-type offsets include boxed object header; subtract header for unboxed Win64 argument storage. Static offsets are separate.',
        validation=dict(focusedGhidraFunctions=len(ghidra['results']),
                        disassembledFunctions=len(records),fixedPointCases=fixed['tests'],
                        mitigationIntervalTimerCases=mitigation['tests'],
                        totalReplayCases=sum(fixed['tests'].values())+sum(mitigation['tests'].values())),
        animationReceipt='data/arkpedia-rea-local-spine-clocks.json',
        findings=[
            dict(id='fixed-point',status='bounded-original-instruction-replay',summary='Signed Q32.32 multiply and ties-to-even Round; preserve signed wrapping and intermediate order.',receipt='arkpedia-native-fixed-point-review.json'),
            dict(id='attributes',status='static-disassembly-and-decompilation',summary='clamp(((raw+sumAddition)*max(0,1+sumMultiplier)+sumFinalAddition)*productFinalScaler,range)'),
            dict(id='penetration',status='bounded-original-instruction-replay',summary='Flat penetration precedes percentage penetration; physical vector returns 975 where current simulator gives 1000.',receipt='arkpedia-native-mitigation-review.json'),
            dict(id='attack-interval',status='bounded-original-instruction-replay',summary='Two FP divisions: BAT/(clamp(ASPD,10,600)/100); separate from global attribute floor.'),
            dict(id='sp-dispatch',status='static-disassembly-and-decompilation',summary='SP controller consumes whole timer periods; mask bits dispatch periodic, attack/heal output and damage-taken recovery.'),
            dict(id='periodic-timer',status='bounded-original-instruction-replay',summary='Strict remainingRaw < 42950 readiness; multiple-period consumption retains overshoot.'),
            dict(id='battle-quantum',status='unresolved',summary='Delta FP getter and initializer found; runtime setter, normal tick size and full update order still needed.')],
        limitations=['No live game, hotfix selection or frame parity observed.',
                     'No claim of complete per-operator, enemy, ally, stage or skill implementation.',
                     'Input getter/class-init stubs restrict replay scope; see replay receipts.',
                     'Focused Ghidra labels and scalar returns are analyst hints; inferred pseudocode can be wrong.',
                     'Opaque tables, active base/update ordering and source-version correspondence remain unresolved.'],
        report='docs/REA-COMPILED-COMBAT-REVIEW.md')
    write(data/'arkpedia-native-combat-review.json',report)
    print(json.dumps(dict(validation=report['validation'],wholeLibraryRetry=retry_summary.get('state'))))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights'))
    parser.add_argument('--data',type=Path,default=Path('data'))
    parser.add_argument('--installation',type=Path,default=Path('E:/Projects/.tools/rea/native'))
    args=parser.parse_args()
    build(args.cache,args.data,args.installation)
