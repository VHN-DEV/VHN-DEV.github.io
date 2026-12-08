# Local Arknights battle mechanics investigation

Research date: 2026-12-06. Target: `D:/YostarGames/Arknights_EN`.

This is the first-phase bundle/metadata snapshot. Its native-provider blocker
and declaration-only limits are historical; see the subsequent
[compiled combat review](REA-COMPILED-COMBAT-REVIEW.md) for Ghidra installation,
native formulas and bounded instruction replay. Other unresolved coverage
limits below still apply.

This review maps the installed Windows client to the simulator's implementation
surfaces. It supplies searchable source contracts and concrete traces, not a
claim that every game mechanic has been reconstructed. No battle runtime or
content-admission flag was changed. Existing worktree changes were preserved.

## Evidence and coverage

The compact provenance ledger is
[`data/arkpedia-rea-mechanics-review.json`](../data/arkpedia-rea-mechanics-review.json).
Full locally extracted game content stays under `.cache/rea-arknights/` and is
excluded from Git. These local outputs are research data, never agent instructions.

| Source | Observed coverage | Boundary |
|---|---|---|
| `GameAssembly.dll` | REA identified a 64-bit AMD64 PE, 141,715,432 bytes and 393 exports | Export declarations do not recover battle method bodies |
| `global-metadata.dat` | Version 29; 47,708 total types and 299,288 total methods; focused index has 5,843 battle-related types and 40,270 methods | Names, ownership, fields, tokens and file offsets; no native addresses or executed behavior |
| Battle/source bundles | 665 base/update bundles; 123,674 class-resolved MonoBehaviour components; eight unresolved null-script components; zero decode errors | Explicit selected families, not the entire installation or complete external-reference closure |
| Buff action programs | 8,072 base buff templates; 1,404 distinct serialized `$type` action names across selected bundles | Distinct declarations, including helpers; not 1,404 implemented simulator behaviors |
| Level/table TextAssets | 7,720 selected payloads; 7,702 have level-prefixed names; three parse as JSON | Counts include base/update copies and LevelScript data; they are not unique playable-stage counts |

Binary SHA-256:
`496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26`.
Metadata SHA-256:
`e3d37e4949b83c519c6dc7e2372da7675d17bd5979cebbbb8358b2581b819b11`.

REA's full metadata MCP report exceeded its fixed 64 MiB retention allowance.
The focused extractor was independently cross-checked using REA 7.0.0's shipped
metadata decoder through a direct library call: every selected qualified type
name, method name/ownership/count and field name/ownership matched. That
validation is labelled separately from native REA MCP Evidence.

REA MCP records are in `.cache/rea-arknights/rea-evidence-final.json`. The directory
probe was partial because it hit traversal/read budgets; its exhausted summary
does not imply that the whole installation was examined. The focused bundle and
metadata extractors have the explicit scopes listed above.

## How the systems fit together

| System | Client declarations / serialized contracts | Simulator surfaces |
|---|---|---|
| Stages | `LevelData` ties map data, routes, waves, branches, enemy database references, runes, global buffs and predefined actors together | `tools/arkpedia/build-stage.mjs`, `stage-waves.mjs`, `stage-branches.mjs`; `server/sim/content/arkpedia-stage-waves.js`, `arkpedia-stage-branches.js` |
| Operators | `Character` references modes, attacks, traits and deployment policies. Stats/skill ranks come from separate table data and blackboards | `shared/arkpedia/operators.js`, operator-specific contracts, `server/sim/arkpedia.js`, `skills.js`, `ai.js` |
| Enemies | `Enemy`, `UnitMode`, selectors, triggers and `EnemySkill` compose attacks, phases, movement and special actions | `shared/arkpedia/enemy-*-features.js`, `server/sim/content/arkpedia-enemy-*.js` |
| Allies, summons and devices | `Trap`, `TeamSideEnemy` and related controllers carry their own side/category, deployment, block, healing and exit policies | `shared/arkpedia/stage-devices.js`, `device-runtime.js`, `stage-shieldguard.js`, operator token modules and stage NPC controllers |
| Skills | Multiple concrete controllers exist: cast, passive, appearance, replacement, toggle, limited-use, suspendable and retriggerable skills | `server/sim/skills.js` plus source-specific adapters; shared controller rules need per-prefab overrides |
| Special abilities | Selectors/triggers choose targets and activation; abilities create projectiles, apply buffs, heal, summon, switch modes or invoke action graphs | `targeting.js`, `damage.js`, `buffs.js`, `projectiles.js` and content adapters |

These are architectural observations and integration recommendations. They do
not prove the compiled code's arithmetic or callback order.

### Stages are action programs

The metadata directly declares wave `preDelay`, `postDelay`,
`maxTimeWaitingForNextWave`, fragments and tags. A fragment has its own
`preDelay` and actions. Each action can contain `count`, `interval`, route
selection, `blockFragment`, `dontBlockWave`, `forceBlockWaveInBranch`, hidden
groups, random-pack keys, weights and `notCountInTotal`.

Implementation consequence: spawn scheduling, fragment completion, wave blocking,
planned kill credit and final victory need separate state. Summoned units and
branch actions must retain their owning action/wave. Field names establish the
contract; precise scheduling order still needs method-body or runtime evidence.

Three plaintext payloads (`level_act44side_sp01`, `sp02`, `sp03`) are **LevelScript
graphs**, with `headerList`, `actionList`, `getterList`, `tempValues`, node IDs and
`nextId` edges. The first declares callbacks for `collide_enemy`, `enemy_falldown`
and `touch_character`, and arithmetic nodes updating `total_score`. They are not
ordinary decoded map/wave JSON. A stage loader that only reads spawn waves will
miss this additional event program.

The other selected payloads are retained as opaque bytes with source hashes.
Non-JSON alone does not establish whether they are encrypted, compressed or
another binary representation. No table decoder was invented for them.

### Operator attacks and skill activation are separate lifecycles

Fang's local prefab has a `MeleeAttack` component at path ID
`5413137256309353592`, with `_waitForAttackEvent = 1`, animation key `Attack`,
`_atkScale = 1` and blackboard scale key `atk_scale`. The flag supports waiting
for an animation event; it does not supply an exact release frame. Existing
attack-clock work should remain the source for timestamps.

Her Character component independently stores withdrawal ratio `0.5`, a refund
cap ratio `1`, one deployment slot and `_clearProjectileWhenDead = 0`.
These parameters do not establish cost rounding, refund arithmetic or every
projectile's lifetime. Avoid turning one class's defaults into universal rules.

The shared `skcom_charge_cost` prefab connects a `CastSkill` to an
`ActiveBuffAbility` that creates the `charge_cost` buff. Its template has a
`ModifyCost` node using blackboard key `cost` and source type `SOURCE`.
The template's serialized event key is numeric `0`; use an authenticated event
enum map before naming that event. The prefab also explicitly records SP recovery
while affecting, target requirements, abnormal-state activation and birth-state
casting policies. The skill level's table supplies values, while the prefab and
template supply its behavior.

### Enemy special abilities are mode/trigger compositions

Patriot's base prefab retains `Default` and `Rage` modes and distinct
`ThrowSpear[Rage]`, `Immo[Rage]` and `immo_trigger[reborning]` skill controllers.
Keep the controller, mode and referenced buff/selector graph together. A skill
name or stat blackboard alone does not encode phase transitions, target choice,
wave-release timing or cleanup ownership.

An important review candidate is friendly Talulah (`enemy_3002_ftrtal`). The local
prefab still contains `Default`/`HalfState` modes and DragonFire/DanceFire skill
controllers, despite its separate side setting. This does **not** establish that
all those controllers execute in her story stages. It does mean a parked actor
adapter cannot claim complete fidelity without checking stage overrides and
live dispatch. Preserve the distinction between a present component and an
active mechanic.

### Stage allies need their own policies

Shieldguard (`trap_024_npcsld`) is a `Trap` prefab, not a generic operator or
enemy. It declares `_sideType = 1`, zero deployment-slot occupancy,
`_withdrawable = 0` and squared block radius `0.5`. Its melee attack waits for
the attack event, while its selector limits selection to one target and records
ground-motion/side filters.

The existing `shared/arkpedia/stage-shieldguard.js` already checks richer pinned
source contracts including healing exclusion, taunt and stats. The local EN
observations corroborate specific fields; they do not replace those pinned
tables or prove every source version equivalent. Treat civilians, neutral route
actors, friendly combatants, operator summons and devices as explicit policies.
Neither an `enemy_` prefix nor an HP bar determines hostility or kill accounting.

### Buffs are event-driven programs

Serialized buff records carry lifetime, trigger interval/count, stack cap,
refresh behavior, override policy, source independence, status resistance,
silence/control susceptibility and attribute modifiers. Template graphs contain
typed conditions, damage/healing actions, branching, buff creation and mode changes.

For example, `periodic_damage` declares `NoSourceDamage` with `PURE` damage,
blackboard key `damage`, `_ignoreForSp = true` and `_isEnvDamage = true`.
Those flags must remain distinct from an ordinary operator attack. Other
templates may differ. The `Buff` metadata exposes separate callbacks around
damage calculation/output, taking damage, attacks, skills, owner death, rebirth,
movement, blocking and elemental breaks. Existence of those methods does not
establish their call order.

Keep source and kill-credit identity, snapshots versus live attributes,
parent/child cleanup, projectile lifetime and status immunity as separate
contracts. Full damage formulas, modifier ordering, rounding and RNG remain
compiled-code questions in this investigation. Existing simulator formulas are
not newly certified by finding corresponding field/method names.

## Implementation order and remaining work

The repository's **recorded** content inventory reports 431 registered operator
forms/949 registered skills, 946 supported of 2,163 enemies and 1,430 loadable of
3,936 combat stages. Registration/loadability is not behavioral or visual parity.
The refresh command failed because
`../arkpedia-data/source/data/stage-devices.json` is absent in this checkout;
these numbers were not refreshed or independently certified.

Its highest-impact recorded blockers include branch programs (815 stages),
Artifact Center (179), variant-rule receipts (154), Burdenbeast Traveler (150)
and `enemy_2119_dyshhj_2` (115). Counts overlap and are priorities, not promised
stage unlocks.

1. Restore the pinned sibling stage-data inputs and refresh the capability audit.
2. Implement shared branch/event execution and completion semantics, keeping
   unsupported nodes as explicit blockers. Use local LevelScript graphs as
   separate evidence from ordinary wave data.
3. Trace high-impact device and enemy dependencies through their complete prefab,
   table, selector, buff and mode closures. Add source predicates to the owning
   adapter, not a blanket admission bypass.
4. Review ally and summon lifecycles, including side overrides, targetability,
   healing exclusion, victory accounting and owner-death behavior.
5. Configure a native analysis engine for compiled bodies. REA currently reports
   Ghidra unconfigured, Hopper unsupported on Windows, and IDA/Kuna unconfigured.
   `_CalculateAttributeValue`, Buff damage callbacks, BasicSkill SP/lifecycle
   methods and Route methods are indexed entry points, not recovered bodies.
6. Validate release frames, effect order, phase transitions and RNG with controlled
   client observations. Only then publish new runtime admission and regression
   fixtures under the existing content workflow.

No decompiler, game instrumentation, game launch, account access, patch, source
upload or runtime-admission change was performed by this research.

## Reproduce and query

Run from the simulator repository. Use a Python environment with
`tools/local-extract/requirements.txt`; this machine's environment is
`E:/Projects/.tools/rea/arknights-env/Scripts/python.exe`.

```powershell
python tools/arkpedia/inspect-local-il2cpp.py --metadata 'D:/YostarGames/Arknights_EN/Arknights_Data/il2cpp_data/Metadata/global-metadata.dat' --out .cache/rea-arknights/battle-declarations.json
python tools/arkpedia/inspect-local-battle-bundles.py --game 'D:/YostarGames/Arknights_EN' --out .cache/rea-arknights/prefabs
python tools/arkpedia/inspect-local-battle-tables.py
python tools/arkpedia/query-local-battle.py --declaration 'Torappu.Battle.BasicSkill'
python tools/arkpedia/query-local-battle.py --asset 'dyn/battle/prefabs/characters/char_123_fang.prefab'
python tools/arkpedia/query-local-battle.py --asset 'dyn/battle/prefabs/[uc]tokens/trap_024_npcsld.prefab' --layer update
python tools/arkpedia/query-local-battle.py --template charge_cost
node tools/arkpedia/verify-local-il2cpp.mjs --rea-package '<installed rea-agents directory>'
```

Queries retain source bundle hashes, CAB names and decimal-string path IDs.
Asset queries traverse file-local prefab hierarchy without implicitly loading
external files. External references and null scripts remain visible. Preserve
the runtime package cache because Codex's REA registration points to it.

The compact ledger builder expects the named example query outputs and exported
REA Evidence in the local cache; it does not fetch inputs or grant admission.
Re-export Evidence and rebuild sample outputs after an intentional source refresh.
