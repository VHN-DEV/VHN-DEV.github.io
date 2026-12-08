# Lua timing overrides and cross-entity ordering

Research date: 2026-12-06. Continues [the tick and skill ordering review](REA-TICK-AND-SKILL-ORDER.md). The commit contains research artifacts and opt-in tools; it does not alter simulator combat or content admission.

Follow-up: [recovered chatMask and decoded Lua timing](REA-DECODED-LUA-TIMING.md)
resolves the missing decoding input through the getter's static fallback and
decodes all 292 selected scripts. The opaque/runtime-input statements below
describe this earlier phase; live activation still needs separate evidence.

## Findings and remaining boundary

The compiled object queue uses **descending signed priority, then ascending unsigned instance UID**. Equal priority is not an operator/enemy category split or a target-distance tie. Each fixed/late pass independently snapshots currently valid, born objects. The [6,981-case original-instruction replay](../data/arkpedia-native-entity-order-replay.json) checks comparison, insertion, UID allocation and snapshot mutations with declared synthetic dependencies.

Lua's loader and cryptographic dependency are traced, but **active Lua timing overrides are still unverified**. All 292 Lua-named assets found in the previous explicit bundle index are opaque payloads. The selected decoding path takes a 32-character token from `PlayerData.chatMask`; its value was not recovered in this static investigation. No game process was running when checked, and none was launched. Opaque payloads and an exposed setter do not establish either the presence or absence of a timing override.

The [source ledger](../data/arkpedia-native-lua-entity-order-review.json) and [33-function Ghidra snapshot](../data/arkpedia-native-lua-entity-order-ghidra.json) retain evidence. REA 7.0.0's shipped metadata/native/generic linkers and MethodSpec namer were invoked as libraries, separately from REA MCP Evidence. Focused Ghidra and LLVM supply independent static analysis. The timed-out full-library import was not repeated.

## Source identity and generic linkage

The binary/metadata pair is unchanged: `GameAssembly.dll` SHA-256 `496be6f7bfe29f4b42c2a62269199e6fed697183086be773885fbe26474d8a26`; v29 metadata SHA-256 `e3d37e4949b83c519c6dc7e2372da7675d17bd5979cebbbb8358b2581b819b11`. Addresses are link-image VAs at base `0x180000000`.

REA linked 199,377 generic-method table rows with zero reported generic-link issues. The retained subset has 80 PriorityQueue rows. Shared executable bodies alone cannot identify the concrete type argument. Decoding selected native MethodRef usages with REA's MethodSpec namer establishes these call sites:

| Usage slot | Recovered concrete name |
|---|---|
| `0x187bc3b70` | `PriorityQueue<BObject>.Add` |
| `0x187bc4290` | `PriorityQueue<BObject>.get_Item` |
| `0x187bc44f0` | `PriorityQueue<BObject>.get_count` |
| `0x187b49338` | `Singleton<PlayerData>.get_instance` |
| `0x187b31050` | `SingletonScriptableObject<LuaOptions>.get_instance` |
| `0x187b2f890` | `SingletonScriptableObject<DBOptions>.get_instance` |

This strengthens the earlier queue attribution: `ObjectManager.Register` calls shared Add at `0x1847b40e0`, passing the BObject-specific MethodInfo. Do not mistake canonical `PriorityQueue<object>` code sharing for a runtime queue of arbitrary unrelated objects.

## Comparator, priorities and UID lifetime

`BObject.CompareTo(BObject)`, `0x183997cf0`:

```text
if the supplied other object compares null under Unity's object check: return -1
if this.priority == other.priority:
    return UInt32.Compare(this.instanceUid, other.instanceUid)
return -Int32.Compare(this.priority, other.priority)
```

The replay covers 3,425 priority/UID pairs, including signed priority extrema and UIDs around `0x80000000` and `0xffffffff`. The unsigned distinction matters: UID `0x80000000` follows UID 1, rather than becoming a negative signed ID.

`Entity.CompareTo(Entity)`, `0x183a19750`, separately compares unsigned instance UIDs only; 3,425 pairs check that path. This overload does not establish all targeting/selector tie rules. The object-manager queue uses the BObject priority comparator through its comparable dispatch.

Base `BObject.get_priority` (`0x1805b8190`) returns zero. Buff overrides read a backing priority at object `+524` (or hotfix); enemy-skill priority reads its data object's priority (or hotfix). Therefore a universal registration-age ordering across every BObject is incorrect. Among equal-priority objects, UID is the tie-break.

`BObject.OnAllocate` (`0x183998210`) increments the BObject static uint counter, assigns it to `instanceUid` at `+24`, resets the inited/borned/disappeared flags, then performs PRD/reset/registration work. Five replay vectors verify counter boundaries and wrap: `0xffffffff -> 0`. The UID is reassigned on this allocation callback, not a permanent identity of a pooled object or an unbounded timestamp. The replay stubs PRD/reset/registration internals; it does not certify every pool caller or all counter-reset paths.

## Insertion and pass snapshots

The shared `PriorityQueue.Add` (`0x1847b40e0`) walks indexed list entries, compares the incoming object with an existing one, and inserts before the first entry where that comparison is <= 0; otherwise it appends. The indexed getter (`0x1844db610`) accesses list order. It is not a heap-array traversal that happens to resemble sorted priority order.

All 120 insertion permutations of a five-object set produced the same expected ordering under original queue/comparator instructions. An exact-equal-key case inserts the new entry before the old one: this is not stable FIFO for duplicate comparator keys. Normal distinct UIDs distinguish most ties; duplicates, repeated registration or wrap must not silently acquire a FIFO guarantee. The analysis does not prove which of these occur in ordinary gameplay.

`ObjectManager.OnFixedUpdate` (`0x180676690`) and `OnLateFixedUpdate` (`0x180676860`) each:

1. Read queue count and clear the cached list.
2. Walk queue indices and retain objects satisfying `validAndBorned`.
3. Capture cached-list count and invoke virtual `OnTick` (`0x2e8`) or `OnLateTick` (`0x2f8`) in that list's order.

There is no new validity check between building that snapshot and invoking each cached callback. A derived callback may still check its own state internally. The late pass rebuilds membership; it does not reuse the early pass's snapshot.

Bounded manager replay uses supplied queue/list storage, validity predicates and callback side effects:

| Mutation during A's callback | Early callbacks | Late callbacks |
|---|---|---|
| None | A, B | A, B |
| Invalidate B during early A | A, B | A |
| Unregister B during early A | A, B | A |
| Register same-priority new C during early A | A, B | A, B, C |
| Register C during late A | A, B | A, B |

The fixture's C uses a later UID and equal priority; it therefore belongs after A/B in its supplied queue. The comparison/insertion test is separate from these membership tests. These cases establish snapshot semantics, not the internal behavior of every entity callback.

For the simulator: use an allocation UID and explicit priority; keep separate early/late snapshots; preserve the current pass's pending callbacks when registration/validity changes. Do not batch all SP recovery, all operators or all enemies into global phases. A queue entry's current priority changing after insertion is a separate reinsert/resort question; these update methods do not establish automatic re-sorting on each tick.

## Lua loader and decoding dependency

The indexed Lua corpus is one **base** anonymous bundle, `anon/373e0d18af9ae80d63cf672bf4399f6b.bin`, containing 292 Lua-named TextAssets, including entry, battle manager/module, timers and hotfix helpers. All 292 lack readable Lua text/standard Lua or LuaJIT headers under the extractor's declared classification. The ledger preserves bundle/payload hashes and names; original payloads stay in ignored cache. This is not complete runtime Lua coverage or an update-precedence claim.

`LuaManager._DoInitIfNot` (`0x182ba8110`) reads LuaOptions and DBOptions. When DBOptions mode equals 1, it constructs the configured converter; otherwise it clears `m_decrypter`. `LuaOptions..ctor` (`0x182ba8d80`) initializes converter type to 2, but serialized/live options may replace defaults. `ConverterFactory.Create` (`0x1834f3980`) maps type 2 to `CrypticConverter_A`.

`_CustomLoader` (`0x182ba7410`) resolves the resource path, loads a TextAsset and either returns its bytes directly or passes a memory stream through `IConverter.DeserializeBytes` (interface slot 8). It has hotfix hooks and loader configuration; a static source name does not prove a script was selected or executed.

`CrypticConverter_A..ctor` (`0x1834f4ab0`) obtains `Singleton<PlayerData>.instance.chatMask` and checks for length 32. The callsite MethodSpec independently identifies PlayerData, so this is not a guessed identity from one shared getter address.

`DecodeInternal` (`0x1834f4020`) configures RijndaelManaged through metadata-checked virtual slots: CBC mode (enum 1), PKCS7 padding (enum 2), key from UTF-8 token characters 0–15, and IV derived by XORing the first 16 content bytes with UTF-8 token characters 16–31. It decrypts the content after that 16-byte prefix. This is static reconstruction of the decoder; no successful payload decryption or live script execution is claimed. No token value is stored in the repository.

`LuaScriptLoaderUtil.LoadRawScript` and `_TryReadRawBytes` are also retained to distinguish raw/development-file loading from packaged resource loading. Their existence does not establish that the installed session takes that path.

The remaining Lua boundary is concrete: obtain the actual loader options and decoding input from an authorized running session or a supplied decoded Lua corpus, then inspect the decoded entry/hotfix chain and prove which callbacks are installed. That can resolve whether `fixedDeltaTime`, battle delta or game-mode Tick is overridden. A scan of encrypted bytes cannot answer it. A separate resources.assets exploration encountered stripped/custom type-tree boundaries and supplied no effective Lua/DB option values; no configuration conclusion is drawn from it.

## Reproduce

Use the isolated research Python environment with Unicorn and existing local-extract dependencies. Run the enhanced REA linker with `--generic-instances`, the extra types/usage slots listed in the machine-readable ledger, and cache `.cache/rea-arknights/lua-entity-order/linkage`. Then:

```powershell
python tools/arkpedia/capture-local-native-ranges.py --cache .cache/rea-arknights/lua-entity-order --linkage .cache/rea-arknights/lua-entity-order/linkage/linked-battle-methods.json --methods tools/arkpedia/lua-entity-order-methods.json
python tools/arkpedia/prepare-focused-ghidra.py --cache .cache/rea-arknights/lua-entity-order
# Run ArkpediaCombat.java with this cache's plan/output, as in the previous review.
python tools/arkpedia/inspect-local-lua-timing.py
python tools/arkpedia/verify-native-entity-order.py
python tools/arkpedia/build-lua-entity-order-review.py
```

Ghidra names and scalar return hints are analyst-applied. Its inferred parameters and generic call signatures can be wrong; snapshots retain warnings. Source hashes and range receipts are checked before archiving. No live hotfix, physics/targeting tie, full frame parity or universal game-mode behavior is certified.
