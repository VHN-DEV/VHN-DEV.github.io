# Simulation tick and skill event order

Research date: 2026-12-06. Continues [the compiled combat review](REA-COMPILED-COMBAT-REVIEW.md). This is a research commit; it does not change simulator execution or content admission.

Follow-up: [Lua timing overrides and entity ordering](REA-LUA-AND-ENTITY-ORDER.md)
recovers the object comparator, insertion and early/late snapshot rules, and
traces Lua's loader/decoding dependency. The queue-tie unknowns below describe
this earlier phase; live Lua timing overrides remain unverified.

## Result and limits

The shipped Windows configuration uses a nominal 30 Hz fixed timestep, serialized as float32 **0.03333330154418945 seconds**. The compiled initialization converts Unity's current `fixedDeltaTime` to Q32.32, yielding **143165440** raw (`0x08888800`) for that shipped setting. This is not exact rational `1/30`, nor the float32 result of computing `1/30` at runtime (raw 143165584).

The compiled reset path copies this initialized constant into the battle delta. A normal default-mode tick invokes the battle update delegate once, while explicit step-mode and hotfix paths can override behavior. Thus the **shipped default clock and compiled dispatch order are recovered**, but a live session's Lua overrides, Unity settings at initialization, and every special game mode remain unobserved. Do not label this universal frame parity.

The new [ledger](../data/arkpedia-native-tick-order-review.json), [39-function Ghidra snapshot](../data/arkpedia-native-tick-order-ghidra.json), and [46-case instruction replay](../data/arkpedia-native-tick-order-replay.json) preserve evidence and its boundaries. REA 7.0.0's decoder/linker was invoked directly as a library; its outputs are not MCP Evidence. Independent bounded Ghidra/LLVM analysis avoids the previously recorded full-library auto-analysis timeout. No unchanged full import was repeated.

## Clock source and reset

Source identities are unchanged from the compiled review: `GameAssembly.dll` SHA-256 `496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26`; metadata SHA-256 `e3d37e4949b83c519c6dc7e2372da7675d17bd5979cebbbb8358b2581b819b11`. Addresses are image VAs at base `0x180000000`.

| Evidence | Observation |
|---|---|
| `Arknights_Data/globalgamemanagers`, TimeManager object 8 | Fixed Timestep `0.03333330154418945`; Maximum Allowed Timestep `0.3333333432674408`; time scale 1 |
| `GlobalConsts..cctor`, `0x185a3e350` | Reads `UnityEngine.Time.get_fixedDeltaTime` (`0x185ecc720`), then converts float32 to FP at `0x185a3e625`–`0x185a3e664` |
| `GlobalConsts.FIXED_DELTA_TIME_FP`, static `+64` | The converted value; half timestep at `+72` is multiplied by FP.Half |
| `BattleController.ResetAll`, `0x183981470` | Resets frame/time counters and copies GlobalConsts static `+64` into controller static `+72`; store at `0x183981695` |
| `RestoreDeltaTimeScale`, `0x183982350` | Copies the same cached constant, rather than reading Unity time again; store at `0x1839823fd` |
| `ReqChangeDeltaTimeFPInStepMode`, `0x1839813e0` | Writes the caller's raw FP delta directly; no local validation/clamp in the fallback |

The TimeManager source SHA-256 is `c9b229cffabba2b000ce69a2c96a263001f4cf42b5043e8b6d6a79a69cabc8a1`. The clock replay starts at the FP portion of `.cctor`, supplying Unity's getter and synthetic initialized class slots; unrelated layer/regex initialization is excluded. Five timestep inputs and 25 override/restore combinations passed. The shipped half-step raw value is **71582720**.

Fifteen such FP ticks sum to `0.4999995231628418` seconds; thirty sum to `0.9999990463256836`. A naive comparison against an exact 0.5-second event can therefore differ from integer-frame scheduling or a tolerance-aware timer. This arithmetic consequence does not establish which animation frame actually delivers `OnAttack`; that bridge still needs its own trace. Keep the integer frame counter, FP play time and animation event times distinct.

A bounded scan of executable sections found a direct `Time.set_fixedDeltaTime` transfer in the XLua wrapper `_s_set_fixedDeltaTime` at `0x1814d88e1`; LLVM independently confirms its instruction boundary. This establishes an exposed setter, not whether Lua calls it. E8/E9 byte scanning cannot exclude indirect calls, Lua initialization or Unity engine writes. The cached GlobalConsts initializer's execution time relative to such writes remains a live-session question.

## FixedUpdate and battle phases

`BattleController.FixedUpdate` (`0x183977000`) checks playing state and its pause/manager condition, lazily creates `m_tick`, then dispatches `IGameMode.Tick(action)` (interface slot 24). This is a game-mode hook, not an unconditional direct call to `OnTick`.

`DefaultGameMode.Tick` (`0x18096d2f0`) invokes that action once if its local stop flag is clear. Replay covered both flag states. Other game modes override Tick and are not certified by this result. Manual frame ticking (`0x18397b590`) also reaches the battle update explicitly.

Within the compiled `BattleController.OnTick` (`0x18397e260`) normal path, the observed order is:

1. Increment `s_fixedFrameCnt`, obtain delta, reset per-frame build count, advance FP play time and its float companion.
2. Update battle tweens and deployment cost; update the no-enemy timer and decks.
3. `ObjectManager.OnFixedUpdate`.
4. Optional UI update; `Map.OnFixedUpdate`.
5. LevelScript action executors, then LevelScript events, then the checker callback.
6. Drain queued player operations, or tick replay input when replaying.
7. Process delayed buff recycling; conditional physics work and physic-object callbacks.
8. Dialog update; conditional coroutine simulation; global buffs in list order.
9. Global environment-system update.
10. `ObjectManager.OnLateFixedUpdate`.

This is **control-flow order on the observed normal branch**, not a full dynamic event log. Optional systems, reentrant callbacks, game modes and hotfixes can change what executes. Importantly, queued player commands run after the ordinary object-update pass and before the late pass. Do not globally place manual skill input before all entity updates based on UI click time alone.

`ObjectManager` contains a priority queue of `BObject` at `+16` and a cached list at `+24`. Its first pass builds a list of currently valid objects before invoking their virtual ticks; it is not a separate global phase for every operator followed by every enemy. This review does not establish the queue comparator/tie policy, late-pass membership rules, or when all newly created objects first become eligible. Preserve this uncertainty when implementing cross-entity ordering.

## Entity, SP, state and skill update order

On the normal character inheritance path:

```text
Character.OnTick (0x1807ef180)
  Unit.OnTick (0x180853160)
    Entity.OnTick (0x183a22890)
      buff-container Tick
      alive check
      HP and EP recovery
      SpController.OnTick
      subsequent controller/ability work (first-cast-frame guard present)
    unit-specific work
  character-specific work
  BasicSkill.Tick, if owner is alive and skill exists
    virtual skill OnTick
    Behaviour[0].OnTick ... Behaviour[n-1].OnTick
```

This establishes local happens-before relationships, including ordinary SP recovery before that character's skill update. It does **not** mean all units recover SP before any unit acts. State/ability event dispatch can occur inside these calls. Entity ability processing explicitly consults `Ability.IsOnFirstCastFrame`; newly cast abilities must not be assumed to advance exactly like older abilities in the same frame.

`BasicSkill.Tick` (`0x1806f1eb0`) skips its dispatch when the Unity owner check says null. Its virtual `OnTick` is metadata slot 74 (class vtable byte offset `0x5d8`); behavior OnTick is slot 14 (`0x218`). Eight bounded owner/array-size replay cases confirm this sequence. Callback internals are recording stubs in that replay.

The base skill `OnTick` (`0x1806f0e20`) checks owner alive, then calls virtual `UpdateSpRecovery` (slot 75), handles relevant silence/end conditions and overload detection. `CastSkill.OnTick` (`0x180706120`) calls the base first, then evaluates its automatic-cast conditions and can call virtual `UseSkill`. `ContinuousSkill.OnTick` (`0x180707ac0`) calls that CastSkill update first, then performs its active-skill timer/SP-depletion work. `NextAttackOrCombatSkill.OnTick` (`0x18070f080`) calls the base, then its virtual `DoTick`. These are static compiled dispatch facts; individual eligibility predicates and derived operator overrides still require review.

Consequence: periodic SP can become sufficient before the same character's auto-skill evaluation in a tick. Whether a specific skill actually casts then depends on its availability, state, target and derived behavior. Do not add a universal one-frame delay after SP readiness.

## Cast acceptance, start and finish are distinct

`BasicSkill.Cast` (`0x1806ed950`) has this tested fallback contract:

| Condition | Ordered callbacks | Result |
|---|---|---|
| Unavailable | `IsAvailable` only | false |
| Available, DoCast fails | `IsAvailable`, `DoCast`, behavior `OnCastFailed` in array order | false |
| Available, DoCast succeeds | `IsAvailable`, `DoCast`, virtual `OnCastSucceed` | true |

Four recording-callback replay cases cover these branches. `IsAvailable`, `DoCast`, `OnCastSucceed` are metadata slots 19, 49 and 62. `BasicSkill` has no compiled body for abstract `DoCast`; resolve its concrete skill type rather than inventing a base implementation.

The base `OnCastSucceed` (`0x1806efa10`) updates recovery/modifier state as needed, increments the local and owner/shared trigger counts, handles used-up recovery invalidation, calls each behavior's `OnCastSucceed`, then notifies `Character.OnSkillCastSucceed`, followed by an optional battle event. This sequence is static analysis, not a replay of those callback internals.

For `CastSkill.DoCast` (`0x180705550`), successful ability acceptance is followed by SP reduction before returning success to the outer `Cast` callback. `NextAttackOrCombatSkill.DoCast` (`0x18070ebc0`) reduces SP first and only proceeds to its modification path when reduction succeeds. These distinct paths rule out one universal SP-spend/ability-start ordering for every skill type.

`OnBeforeSkillStart` (`0x1806ef400`) stores a pending start delegate, checks begin-animation state, invokes before-animation behavior hooks when applicable, and can schedule a battle coroutine or chant. Otherwise it can invoke the start delegate immediately. `DoStartSkill` (`0x1806ede20`) invokes a pending delegate and then clears the slot; two replay cases cover absent/present delegates. The replay does not model reentrancy or certify coroutine/animation completion timing.

`OnSkillStart` (`0x1806f0950`) clears wait/overload flags, notifies the owner, then behavior start callbacks, before its optional event/audio/logging work. `OnCastFinish` (`0x1806ef930`) calls virtual `OnSkillEnd` immediately when no longer affecting; otherwise it sets `m_waitForSkillEnd` (`+152`). The base `OnSkillEnd` (`0x1806f03f0`) clears state flags, performs eligible owner-finish/event work and effect cleanup, then behavior end callbacks. Cast accepted, start animation, effect begins, cast finishes and skill ends are separate milestones.

## Reproduce and continue

All work is read-only against the game. Original files, bulk linkage and Ghidra projects remain outside Git. The new bounded snapshot retains inferred-parameter warnings and analyst-applied names/return hints; folded method names must not be treated as unique recovered source identities.

```powershell
node tools/arkpedia/link-local-il2cpp.mjs --rea-package '<installed rea-agents directory>' --extra-type Torappu.GlobalConsts --cache .cache/rea-arknights/tick-order/linkage
python tools/arkpedia/capture-local-native-ranges.py --cache .cache/rea-arknights/tick-order --linkage .cache/rea-arknights/tick-order/linkage/linked-battle-methods.json --methods tools/arkpedia/tick-order-methods.json
python tools/arkpedia/prepare-focused-ghidra.py --cache .cache/rea-arknights/tick-order
# Run the existing ArkpediaCombat.java focused headless pass with this cache's plan/output.
# Use JDK 25 and the scratch-project command documented in REA-COMPILED-COMBAT-REVIEW.md.
# The following use the isolated research Python environment (UnityPy and Unicorn):
python tools/arkpedia/inspect-local-tick-inputs.py
python tools/arkpedia/verify-native-tick-order.py
python tools/arkpedia/build-tick-order-review.py
```

Next unresolved targets: live initialization/hotfix timestep selection; priority-queue comparison and creation/removal ordering; concrete auto-skill predicates; first-cast-frame behavior; state-machine entry/exit; begin-animation/chant coroutine completion; synchronous versus deferred event-pool delivery. This commit establishes the default clock and a useful partial order, not a universal total order for every skill/event.
