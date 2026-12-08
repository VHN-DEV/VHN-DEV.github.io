# Recovered chatMask and decoded Lua timing review

Research date: 2026-12-06. Continues [the Lua loader and entity-order review](REA-LUA-AND-ENTITY-ORDER.md). This commit records research and opt-in tools; simulator combat and admission flags are unchanged.

## Recovered input and decoding

The missing input is resolved for the inspected shipped corpus. `PlayerData.get_chatMask` (`0x18216ffe0`) has a compiled **static string-literal fallback**. When its hotfix delegate is null, it returns the literal referenced at `0x187bf4a28`; it does not need an account model or a running game to take that path. The earlier assumption that a live PlayerData value was necessary was incomplete.

The v29 encoded string usage resolves to literal index **20982**, containing 32 ASCII bytes. Its SHA-256 is `b8bc4ffd8917488c577c8e81decac0a852ae44f0ce2be1194a0c90d361087a10`. The recovery tool writes the value only to ignored local cache `.cache/rea-arknights/chatmask/chatmask-fallback.bin`. The committed receipt records its length, hash, source coordinates and conditional authority. No account state or account tokens were read.

The inspected Lua assets use the signed container path. `CrypticConverter_WithSign.ReadContentBytes` (`0x1834f6300`) skips **128 bytes** when option bit 2 is set; its compiled `EnableCodeOpts` returns 3. After that prefix, apply the previously reconstructed AES-128-CBC/PKCS7 path: the next 16 bytes XOR the token's second half form the IV, and the remaining bytes are ciphertext under the token's first half.

This decoded **292/292 payloads into readable UTF-8 Lua source**, with valid padding and source hashes retained. Signature authenticity was not verified. An initial unsigned-container attempt produced readable suffixes but a damaged prefix; it is not used as a source artifact. The signed-container output is the reviewed corpus. Neither recovered nor decoded scripts were executed by these research tools.

The binary and metadata identities remain:

| Artifact | SHA-256 |
|---|---|
| `GameAssembly.dll` | `496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26` |
| v29 `global-metadata.dat` | `e3d37e4949b83c519c6dc7e2372da7675d17bd5979cebbbb8358b2581b819b11` |

REA's shipped decoder/linker supplies metadata/native identity; this direct library workflow is labelled separately from MCP Evidence. Focused Ghidra decompilation, LLVM range receipts and eight original-instruction replay cases support the getter/prefix branch findings. Static labels and inferred Ghidra signatures remain analyst hints. See the [new evidence ledger](../data/arkpedia-decoded-lua-timing-review.json), [native snapshot](../data/arkpedia-chatmask-ghidra-review.json) and [replay receipt](../data/arkpedia-chatmask-native-replay.json).

## Entry, version and hotfix activation chain

The decoded `entry.lua` first requires `GlobalConfig`, then compares native `VersionCompat.CUR_FUNC_VER` with the Lua version. Both inspected defaults are **V074**. Native `VersionCompat..cctor` (`0x185a87560`) initializes its static string through usage slot `0x187ac0360`; `SetFuncVersion` can change it later. A mismatch returns early with minimal lifecycle callbacks and does not reach normal hotfix initialization.

The compiled Lua environment setup injects these literal definitions through `DoString`, unless its relevant hotfix path replaces the setup:

```lua
TEST = false
UNITY_EDITOR = false
HOTFIX_ENABLE = true
DEVINFO_ENABLE = false
```

On the compatible entry path, `EntryTable.Init` calls `HotfixProcesser.Do(require("Hotfixes/DefinedFix"))` before feature/battle initialization. The defined list contains twelve modules, each declaring one inspected patch:

| Module | Declared target method |
|---|---|
| TestStubHotfixer | `HotfixTestStub.GenerateDevInfo` |
| SandboxV3CatchedAnimalManagerHotfixer | `SandboxV3CatchedAnimalManager._HandleUnionFence` |
| VSandBoxFurnitureEntityHotfixer | `VSandBoxFurnitureEntity.OnInit` |
| ReturnConstructMaterialProcessorHolderHotfixer | `ReturnConstructMaterialProcessorHolder._DoProcess` |
| SandboxV3BasementDetailStateHotfixer | `SandboxV3BasementDetailState._HandleEnterBase` |
| SandboxV3BuildSaveManagerHotfixer | `SandboxV3BuildSaveManager._DoSync` |
| ConvexHullHotfixer | `ConvexHull._DoCalculateHull` |
| Act24sideQuestStateHotfixer | `Act24sideQuestState.EventOnBtnStart` |
| RebuildCharacterOnTileInRangeHotfixer | `RebuildCharacterOnTileInRange.Execute` |
| RebuildCharacterOnRandomTileHotfixer | `RebuildCharacterOnRandomTile.Execute` |
| UICharacterTabGroupAddtionHotfixer | `UICharacterTabGroupAddtion.EnableTab` |
| SandboxV3BattleSaveManagerHotfixer | `SandboxV3BattleSaveManager._ClearAvgActionIfRoomActiveAfterFirstDay` |

These are **declared patches on an expected initialization path**, not proof that every patch installed successfully in a live session. The processor uses `pairs`, constructs each module and wraps Init in `xpcall`; it logs initialization failures and continues. Do not assume numeric list order is a language-level installation-order guarantee. Disposal removes recorded patches with `xlua.hotfix(..., nil)`.

## Timing implications in the decoded corpus

Across the 292 decoded sources, the scoped lexical check finds no direct references to `fixedDeltaTime`, `deltaPlayTimeFP`, `deltaPlayTime`, `ReqChangeDeltaTimeFPInStepMode`, `RestoreDeltaTimeScale`, `set_timeScale`, `set_fixedDeltaTime` or the exact identifier `timeScale`. None of the twelve listed patch targets is the controller's tick/delta methods or a game-mode Tick method. This narrows the earlier override concern; it does not exclude indirect effects, native mode behavior, other resource versions or a live replacement module.

The Lua update callback is a separate clock surface: `LuaEntry.Update(unscaledDeltaTime, deltaTime)` calls `TimerModel.Update`. The timer model updates its current timer list, then appends newborn timers afterward. Timer/Tween code can use scaled or unscaled presentation time. Those callbacks do not establish a replacement for the battle's FP fixed step or its native SP timer. `BattleMgr.OnInit` separately binds the Lua battle action/ability factory callback; the battle module registers test action/ability classes rather than a global battle tick override.

There is one concrete stage-event implication: `SandboxV3BattleSaveManagerHotfixer` modifies actions when a room is active after the first day. For DIALOG, STORY, DISPLAY_ENEMY_INFO and ACTIVATE_PREDEFINED actions that were valid, it sets `isValid = (preDelay > 0)`. This is conditional SandboxV3 content preprocessing, not a change to the shared tick quantum. Rebuild-character patches likewise alter deployment/action behavior without naming the global delta APIs. Keep these scoped effects separate from global timing.

## Live verification boundary

The key recovery and script decoding do not require a running game. A live timing claim does. The repository includes `observe-local-combat-state.py`, a bounded Windows `ReadProcessMemory` helper using reviewed REA-derived slots. It opens an already-running selected PID with only `QUERY_INFORMATION | VM_READ`, verifies the loaded GameAssembly file identity, reads frame/time and selected hotfix-pointer state, and closes its handle. It does not inject, write process memory, pause threads, invoke target code or read the key/account data.

It samples the battle frame counter, FP play time and delta, controller tick/delta override slots, the default-mode Tick hook, the chatMask getter hook and current function-version string. Unresolved metadata/class slots remain missing observations. A frame counter advancing with a stable delta and null selected hooks supports the compiled fallback at those sample times; it cannot establish the complete Lua module set, actual mode identity or absence of indirect changes.

The machine-readable ledger records whether a live capture exists and whether its frame counter advanced. Without that receipt, activation and current timing remain unobserved; static defaults are not substituted for live evidence. The native client at `D:/YostarGames/Arknights_EN` is the matching target. LDPlayer's Android build has different artifacts and offsets.

### Observed advancing battle, 2026-12-06

The user ran the reviewed helper in Administrator PowerShell against the already-running native client, PID 48336. The agent's initial non-elevated read was denied by Windows (error 5). Successful captures used access mask `0x410` with no target mutation or token-value read. The loaded binary hash matches the reviewed GameAssembly above. This is Windows read-only observation using REA-derived slots, not an injected REA/Frida trace.

The first six samples, 21:12:02–21:12:04 UTC, remained at frame 5. They establish readable state but do not verify progression or explain why it was stationary. The follow-up used a five-second startup delay so the user could restore game focus and let the battle advance.

The ten follow-up samples ran from **21:13:34.779382 to 21:13:43.787559 UTC** (22:13 local Zurich time). Frames advanced **157 → 427**, exactly 30 frames between each approximately one-second sample. All ten frame-before/frame-after checks matched. The elapsed wall interval was 9.008177 seconds; this finite observation supports nominal 30 Hz progression, not a guarantee of wall-clock scheduling precision.

The stored Q32.32 delta remained **143165440**, or **0.03333330154418945 seconds**. Play time advanced from raw **22476974080 → 61131642880**. At every sample, `playTimeRaw == frameCounter * 143165440`; all nine adjacent differences also equal `frameAdvance * 143165440`. Preserve the raw quantum for exact simulation: substituting an ideal floating-point `1/30` loses this compiled fixed-point value.

All eight selected hook pointers were null at every follow-up sample: BattleController's `get_deltaPlayTimeFP`, `get_deltaPlayTime`, `RestoreDeltaTimeScale`, `ReqChangeDeltaTimeFPInStepMode`, `FixedUpdate`, and `OnTick`, plus `DefaultGameMode.Tick` and `PlayerData.get_chatMask`. The live native function-version string remained **V074**. Together with the reviewed native branches, this supports the compiled timing/getter fallback paths at the sampled instants. It does **not** mean all Lua hotfixes are inactive, establish the active game-mode identity, prove installation of the twelve declared patches, or exclude changes between reads.

The ledger preserves both captures and derived arithmetic under `runtimeObservation`, `priorRuntimeObservations` and `runtimeValidation`. Frame bracketing reduces an obvious torn-read risk but is not an atomic state snapshot. Sampling does not expose intra-tick callbacks, skill events or cross-entity ties; those retain the earlier static evidence and unresolved execution-trace limits.

## Reproduce

Use the existing research environment and previous explicit Lua inventory:

```powershell
node tools/arkpedia/link-local-il2cpp.mjs --rea-package '<installed rea-agents directory>' --cache .cache/rea-arknights/chatmask/linkage --extra-type Torappu.PlayerData --extra-type Torappu.DB.CrypticConverter_WithSign --extra-type Torappu.DB.CrypticConverter_A --extra-type Torappu.VersionCompat --extra-type Torappu.Lua.LuaManager
python tools/arkpedia/capture-local-native-ranges.py --cache .cache/rea-arknights/chatmask --linkage .cache/rea-arknights/chatmask/linkage/linked-battle-methods.json --methods tools/arkpedia/chatmask-methods.json
python tools/arkpedia/prepare-focused-ghidra.py --cache .cache/rea-arknights/chatmask
# Run ArkpediaCombat.java with this cache's plan/output as in prior reviews.
node tools/arkpedia/recover-local-chatmask.mjs
node tools/arkpedia/decode-local-lua.mjs
node tools/arkpedia/inspect-decoded-lua-timing.mjs
python tools/arkpedia/verify-native-chatmask.py
# With the matching native client already running in a stage:
python tools/arkpedia/observe-local-combat-state.py --pid <Arknights PID>
# To allow time to restore focus and preserve a progressing follow-up:
python tools/arkpedia/observe-local-combat-state.py --pid <Arknights PID> --delay 5 --samples 10 --interval 1 --out .cache/rea-arknights/chatmask/live-combat-state-running.json
python tools/arkpedia/build-decoded-lua-review.py
```

The observer requires Windows process-read access; it does not elevate itself or work around an access denial. Raw token, original ciphertext, full decoded source and temporary projects stay in ignored local cache. Committed evidence contains source hashes, scoped excerpts, patch targets and bounded validation results.
