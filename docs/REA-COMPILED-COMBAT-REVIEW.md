# Compiled combat mechanics review

Research date: 2026-12-06. This continues [the bundle/metadata investigation](REA-MECHANICS-INVESTIGATION.md). It records implementation inputs, rather than enabling unverified operators or changing the battle runtime.

Follow-up: [simulation tick and skill event order](REA-TICK-AND-SKILL-ORDER.md)
recovers the shipped default tick, its compiled reset/override paths and a
partial update/callback order. The unresolved tick statements below describe
this earlier investigation phase.

## Sources and proof boundaries

Installed Windows client: `D:/YostarGames/Arknights_EN`.

| Artifact | SHA-256 |
|---|---|
| `GameAssembly.dll` (141,715,432 bytes) | `496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26` |
| `global-metadata.dat` (version 29, 43,133,088 bytes) | `e3d37e4949b83c519c6dc7e2372da7675d17bd5979cebbbb8358b2581b819b11` |

Addresses below are link-image virtual addresses at image base `0x180000000`, not live ASLR addresses. REA 7.0.0's shipped decoder/linker supplied static method/field linkage through direct library calls. Its full metadata MCP report exceeded the 64 MiB allowance; these library outputs are explicitly **not REA MCP Evidence**.

LLVM disassembly covers 27 selected routines. PE unwind records, including chained fragments sharing the primary record, bound the selected code. Leaf functions use the next linked method address, which can include padding or unlinked code. The [compact native ledger](../data/arkpedia-native-combat-review.json) preserves prototypes, range hashes and field coordinates.

An independent Ghidra 12.2 headless pass decompiled 26/26 selected functions, without global auto-analysis. The [bounded pseudocode snapshot](../data/arkpedia-native-ghidra-review.json) preserves its warnings. Names and scalar return hints were analyst-applied from metadata. Inferred parameters, structures, hotfix tails and compiler fragments can be misleading; pseudocode is not recovered C# source. Machine instructions and bounded replay support the stronger claims below.

Unicorn replay executed original arithmetic, mitigation, interval and timer instructions with synthetic metadata/class initialization, null hotfix delegates and declared input stubs. It did not launch or attach to the game. Many combat methods first check XLua hotfix delegates; their active runtime selection is unknown. None of this certifies live frame parity or complete skill/event ordering.

## Fixed-point arithmetic

`Torappu.FP` is signed Q32.32: raw `4294967296` represents one. Implement with signed 64-bit semantics, not JavaScript floating-point products.

* `FP.op_Multiply`, `0x185a3b800`: `signed64((aRaw * bRaw) >> 32)`, with an arithmetic shift and low-64-bit wrapping. This matters for negative fractional products.
* `FP.Round`, `0x185a3c840`: nearest integer, exact halves choose even; the result is still FP. Examples: `-1.5 -> -2`, `2.5 -> 2`, `3.5 -> 4`. JavaScript `Math.round` differs.
* `Attributes.GetValueRoundToInt`, `0x183957d40`, calls `GetValue`, then `MathUtil.RoundToInt` (`0x185a42a50`), which uses FP rounding and shifts down 32 bits.
* `FP.op_Division`, `0x185a3d680`: on ordinary finite nonzero inputs, divide magnitudes at Q32.32 precision, round a half raw unit upward, then apply the sign. Overflow and zero/sentinel paths require separate implementation review; this is not IEEE floating-point division. Do not generalize the ordinary-path model to all 64-bit inputs.
* Integer conversion (`0x185a3da10`) sign-extends and shifts 32 bits. Float conversion (`0x185a3da20`) uses a float32 multiply by `2^32`, then truncation to signed 64 bits. Decimal literals can therefore carry float32 quantization into FP.

The [arithmetic replay](../data/arkpedia-native-fixed-point-review.json) passed 2,129 multiplication and 2,294 rounding vectors, including boundaries and seeded random values. This is bounded testing, not an exhaustive proof of every FP operation.

## Attribute composition

`Attributes._CalculateAttributeValue`, `0x183959030`, combines modifier outputs from `GetValue(attributeType, out addition, out multiplier, out finalAddition, out finalScaler)` as follows:

```text
addition = sum(addition_i)
multiplier = 1 + sum(multiplier_i)
finalAddition = sum(finalAddition_i)
finalScaler = product(finalScaler_i), starting at 1
value = clamp(((raw + addition) * max(0, multiplier) + finalAddition)
              * finalScaler, rangeMin, rangeMax)
```

Every multiplication is FP and keeps its evaluation order. The data range can be overridden. Caching and dirty masks are also present. Relevant registered object offsets are modifiers `+24`, raw data `+64`, data range `+72`, cached data `+80`, override range `+88`, dirty mask `+96`.

This ordering is supported by disassembly and decompilation; the full modifier-container/ObscuredFP/cache pipeline was not replayed. Skill blackboards and prefab action programs must be mapped to these channels individually.

## Damage mitigation and penetration

`BattleFormula.CalculateDamageInternal`, `0x1839a2f30`, takes `AttackInfo`, penetration ratio, flat penetration and a target. Let `A` be the result of `AttackInfo.GetFinalAtk`, `P` the penetration ratio and `F` flat penetration; the following uses FP operators throughout.

```text
floor = A * MIN_ATK_FACTOR
physical (branch 1):
    effectiveDEF = max(0, DEF - F) * (1 - P)
    damage = max(floor, A - effectiveDEF)
Arts (branch 2):
    effectiveRES = max(0, RES - F) * (1 - P)
    damage = max(floor, (A * max(0, 100 - effectiveRES)) * PERCENT_FACTOR)
branches 3 and 4: return A
elemental HP damage (branch 5):
    use target epDamageResistance in the analogous percent formula;
    supplied penetration arguments are not applied in this branch
```

The initializer (`0x1839a4bd0`) constructs `MIN_ATK_FACTOR` from float32 `0.05f`, raw **214748368**, and the percent conversion is float32 `0.01f`, raw **42949672**. Using exact decimal 0.05 and 0.01 with double arithmetic changes low bits. This method is not the full hit-resolution pipeline: shields, invulnerability, final damage scaling, HP integer rounding, elemental gauge accumulation and post-hit events need their callers reviewed.

**Concrete simulator discrepancy:** `server/sim/damage.js` currently applies percentage penetration before flat penetration. The native fallback applies flat penetration first. With ATK 1000, DEF 200, flat penetration 150 and ratio 0.5, the native routine returns **975**, versus the existing simulator calculation **1000**. The [mitigation replay](../data/arkpedia-native-mitigation-review.json) preserves this vector and passed 540 branch/input combinations. It stubs `GetFinalAtk` and target-stat getters explicitly; it does not certify those upstream computations.

`AttackInfo.GetFinalAtk`, `0x183996ab0`, separately appears to compute `max(0, atk * scale + (GT(scale, 0) ? atkAddition : 0))`. The unboxed value fields are `atk +16`, `scale +24`, `atkAddition +32`. `MathUtil.GT` uses a tolerance (`a > b + epsilon`), so the gate is not simply a JavaScript `scale > 0`. This upstream path remains decompilation/disassembly evidence, pending its own controlled boundary replay.

## Attack interval

`BattleFormula.CalculateAttackInterval`, `0x1839a2de0`:

```text
FPdiv(baseAttackTime, FPdiv(clamp(attackSpeed, 10, 600), 100))
```

There are two distinct rounded fixed-point divisions. Replacing them with one double expression `baseAttackTime * 100 / attackSpeed` loses the original low bits. Twenty-one bounded input cases passed native replay. The simulator's global attribute minimum ASPD of 20 is a separate layer from this routine's defensive minimum of 10; this finding alone does not justify replacing the attribute minimum with 10.

Attack interval is not attack release time. Animation events, attack locks, target validity, projectile flight and skill overrides must still be connected to the action scheduler. Spine's animation FPS does not establish the simulation tick.

A fresh local-art extraction parsed 12 skeletons for Fang, Rangers, Yato and Steward with zero parser errors. Their battle `Attack` clips contain `OnAttack` at respectively **0.4333333373069763**, **0.5**, **0.2666666805744171** and **0.5** seconds. Fang's `Attack_Down`/`Attack_Up` clips carry the same observed event time. These are serialized float32 times, not exact rational fractions such as 13/30. The [local animation receipt](../data/arkpedia-rea-local-spine-clocks.json) retains all clip events, unrounded durations, skeleton and bundle hashes, file-local object IDs and source layers. Multiple objects can share names; object IDs distinguish them. Build/base skeletons are retained as observations rather than mistaken for battle attack clips. No runtime animation binding, speed scaling, action frame conversion or hit time follows from these asset observations alone.

## SP recovery, skill behavior and timers

`BasicSkill.UpdateSpRecovery`, `0x1806f2100`, updates recovery registration/modifiers. It is not itself the periodic SP increment.

`Entity.SpController.OnTick`, `0x183a30d80`, checks recovery mask bit 1, a valid timer, the owner's recovery-stop flag and fullness. It calls `PrecisePeriodicTimer.UpdateMultiple(deltaFP)`, consumes the expired count through `NextMultiple(count)`, and recovers that many FP units through `_RecoverMp` (`0x183a313e0`). Recovery is blocked when stopped unless forced. The downstream SP property's cap still needs separate review.

`UpdateSpRecoveryPerSec`, `0x183a31220`, derives a period from `FPdiv(fromFloat(1), rate)`. Depending on its boolean argument it resets normally or keeps elapsed time. Disabled recovery invalidates the timer. A simulator implementation must preserve this distinction when buffs change recovery speed.

Attack/heal output (`0x183a30b50`) uses mask bit 2 and the increment entry indexed by recovery enum 1. Damage taken (`0x183a30c50`) uses mask bit 4 and entry 2. These recover through the same helper. This identifies the local dispatch path, not all eligibility rules at its callers: multi-target hits, misses, shields, healing and blocked events require their own traces.

`BasicSkill.ReduceSp` (`0x1806f1a00`) and `BasicSkill.OnTick` (`0x1806f0e20`) are preserved in the pseudocode snapshot for continued review. Their capture does not certify every activation, duration, charge, toggle, automatic/manual trigger or interruption behavior. Serialized skill actions and operator-specific controllers remain necessary, particularly for unusual skills.

The timer has FP period at object offset `+16` and remaining time at `+24`:

```text
UpdateMultiple(delta):
    remaining -= delta
    if remaining < epsilon:
        return max(0, floor(FPdiv(-remaining, period))) + 1
    return 0
NextMultiple(n):
    remaining += period * n
```

`UpdateMultiple` is `0x181c5e920`; consumption is `0x181c5e7a0`; readiness is `0x181c5eb90`. This preserves overshoot and can consume multiple periods after a long delta. Readiness is strictly **less than** epsilon: exactly epsilon is not ready. `MathUtil.FP_LARGE_EPS` is initialized from `FP.EN4`, whose actual initializer (`0x185a3cf60`) divides FP.One by 100000. Its raw value is **42950**, approximately `0.000010000076` seconds. The field name alone would be insufficient to establish this value. Ninety-six timer boundary/overshoot cases passed original-instruction replay.

`BattleController.get_deltaPlayTimeFP`, `0x1839912e0`, reads a static FP field at `+0x48` or dispatches a hotfix; the class initializer starts it at zero. `FixedUpdate` and `OnTick` were captured. **The normal fixed-step quantum and complete module/event order are still unresolved.** Establish the writes to this field and its game-mode initialization before claiming exact frame parity.

## Stages, operators, enemies and allies

The first-phase review retains 665 decoded source bundles, prefab/component identities, 8,072 buff templates and 1,404 serialized action types. Those declarations plus this shared arithmetic form a research map, not completed per-entity implementations. Base/update selection, external references and source-version correspondence remain explicit unknowns.

For example, the friendly Talulah prefab has an Enemy-class component on side 2, Default/HalfState state controllers and DragonFire/DanceFire controllers. Presence in a prefab does not establish activation conditions or every stage's active variant. Do not admit all friendly NPCs through one generic enemy adapter.

Most local level/table TextAssets remain opaque. The three JSON level-named samples are LevelScript graphs, not decoded standard map/wave records. A fresh simulator coverage audit also lacks sibling `arkpedia-data/source/data/stage-devices.json`; recorded first-phase coverage counts are historical. No new content-admission claims are made.

## Installation and reproducibility

Ghidra 12.2 and Temurin JDK 25 were installed from official releases with verified archive SHA-256 values; REA's Ghidra doctor passed. Codex-only configuration parses as TOML and is accepted by `codex mcp get rea --json`. It sets `GHIDRA_HEADLESS_MAXMEM=8G`, REA startup/analysis allowance `1800000` ms and Codex `tool_timeout_sec=2100`. These are local installation paths, not repo dependencies. The ledger records checksums and the whole-library retry outcome separately from focused analysis.

The full-library REA retry reached its 30-minute provider deadline without completing default auto-analysis. No `OutOfMemoryError` was confirmed. REA reported `cleanup_pending: false`, exported an empty Evidence bundle (zero records), and the session was closed. This retry supplied no native pseudocode evidence. The 26 successful decompilations above came from the independent bounded Ghidra pass, which avoids this all-library admission barrier. Do not repeat the unchanged full import expecting cached analysis to survive: the Windows REA session used ephemeral projects.

Research tools are opt-in; they are not part of normal simulator builds. Run from the simulator root, with the locally installed client and REA 7.0.0 package:

```powershell
node tools/arkpedia/link-local-il2cpp.mjs --rea-package '<absolute rea-agents package directory>'
python tools/arkpedia/capture-local-native-ranges.py
python tools/arkpedia/prepare-focused-ghidra.py
# Set JAVA_HOME to JDK 25 and GHIDRA_HEADLESS_MAXMEM before invoking Ghidra.
# Use a new scratch project directory without a dot-prefixed path segment.
& '<ghidra>/support/analyzeHeadless.bat' '<scratch-directory>' combat -import 'D:/YostarGames/Arknights_EN/GameAssembly.dll' -noanalysis -deleteProject -scriptPath "$PWD/tools/arkpedia/ghidra" -postScript ArkpediaCombat.java "$PWD/.cache/rea-arknights/focused-plan.tsv" "$PWD/.cache/rea-arknights/focused-ghidra-typed.json"
# In an isolated Python environment with requirements-native-research.txt:
python tools/arkpedia/verify-native-fixed-point.py
python tools/arkpedia/verify-native-mitigation.py
# Optional selected local art clocks; also needs local-extract dependencies:
python tools/arkpedia/inspect-local-spine-clocks.py
python tools/arkpedia/build-native-combat-review.py
```

Bundle extraction additionally uses the existing local-extract requirements (UnityPy/aklz4). Native disassembly requires LLVM `llvm-objdump`. Retain the installed package path used by Codex. Original game binaries, full extracted assets, projects and bulk linkage stay outside Git; bounded research snapshots and replay results are committed.

Next implementation priorities: add an FP compatibility layer and regression vectors; review penetration order against every affected skill; preserve SP timer overshoot/reset behavior; recover the simulation delta setter and action-release dispatch; map operator/enemy/ally controllers and stage branches individually. These changes should be made against explicit source-version receipts and validated separately from this research commit.
