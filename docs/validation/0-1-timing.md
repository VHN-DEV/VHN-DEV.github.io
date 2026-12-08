# 0-1 execution clock validation

The soldier arrived later in the game because the old program represented
nominal configuration delays, rather than the client's serialized action queue.
It omitted the execution frames used by presentation actions and automatically
generated route previews, and the two-frame handoff between fragments.

The implementation follows the small-queue, zero-opening-delay case documented
in [the client scheduler analysis](https://github.com/SusieGlitter/arknights-timeline/blob/main/HAND-COMPUTE.md).
That analysis reports one yielded 30-Hz frame per queue entry and a two-frame
fragment handoff, and distinguishes entity creation/shadow from later sprite
appearance. This is third-party reverse-engineering evidence, checked here
against the user's actual EN game; it is not an official engine specification.

The level input is pinned by the existing 0-1 source receipt (Git blob
`02bade7de3df7e4667124b4a65f3b634767ac71f`). Its wave fields were compared with the
existing pinned EN level and matched. The fixture preserves the original wave
actions, including presentation and automatic-preview flags discarded by the
old compiler. No measured one-second offset is added to the stage.

## Predictions and scope

| Enemy | Flattened spawn, seconds | Client action clock, frame / seconds |
| --- | --- | --- |
| First slug | 5 | 155 / 5.1667 |
| Second slug | 16 | 489 / 16.3000 |
| Third slug | 18 | 550 / 18.3333 |
| Last slug | 52.7 | 1604 / 53.4667 |
| Soldier | 63.7 | 1939 / 64.6333 |

The soldier's difference is **28 logic frames (0.9333 seconds)**, accumulated
from the preceding action queues, not a different soldier movement speed or
operator statistic. Information and spawn entries at the same nominal time
execute on separate frames. The compiler retains these costs even though the
headless battle does not draw their UI.

The frame accounting is: 2 frames after the opening story fragment, then
5 + 5 + 6 + 7 extra frames while draining the next four fragments, and 3
execution frames before the soldier in the final fragment. Their sum is 28.

The reviewed source is opted in through
`data/arkpedia-stage-action-clock-review.json`. Other published stages retain
their existing timing pending review. The initial 0-1 compiler refused multiwave clocks. The subsequent 0-2 review
adds small unconditional multiwave queues (see chapter-0.md). It still refuses
nonzero opening delays, branches, predefined controls, conditional/random
actions, unknown enemy birth delays and queues requiring Mono's large-queue
tie sorting. This avoids implying verification of those mechanisms.

Refresh this stage reproducibly with:

```sh
node tools/arkpedia/refresh-stage-action-clock.mjs 0-1
node --test test/arkpedia-stage-action-clock.test.js test/arkpedia-stage-waves.test.js
```

The refresh writes immutable clock and parent graph objects, then updates only
the selected manifest entry. Full source library builds apply the same review
in `prepareStageWaves`, so they preserve the corrected clock.

## Game comparison

A recorded EN 0-1 Practice run on 2026-12-05 used Fang E1 level 55, potential 6,
200% trust, S1 rank 7, alone, in the ground tile left of the red entrance facing
right. The previous repeat showed the soldier appearing at approximately
64.6–64.8 battle seconds, inferred from nearby DP ticks, consistent with the
64.6333-second source-derived prediction. DP ticks, not total recording elapsed
time across pauses, provide the clock reference. Capture uncertainty is about
0.1 seconds; this is not a frame-parity certificate.

That repeat also exposed Fang's separate missing 0.433-second attack hit marker,
subsequently fixed and verified in [Fang attack release validation](fang-attack-release.md).
Spawn scheduling and attack release timing must be checked separately; changing
arrival timing does not by itself certify all damage frames or victory UI timing.
Temporary media and emulator macros are removed after extracting measurements,
as requested by the user. Private operator profiles stay in the ignored cache.

### Independent verification after deriving the correction

A fresh recorded Practice run deployed the same Fang at displayed 20 DP
(approximately 10 seconds), spending 8 DP. One earlier slug escaped. The run
finished with 10 defeated enemies, one escape and 19 life, matching the corrected
headless reproduction with the same deployment checkpoint.

| Observation | Recording clock evidence | Estimated battle time | Corrected simulator |
| --- | --- | --- | --- |
| First slug shadow / creation | Video approximately 22.23 s; DP tick to 15 at 22.033 s | Approximately 5.20 s | 5.1667 s |
| Soldier shadow / creation | Video approximately 98.30 s; DP tick to 79 at 98.633 s | Approximately 64.67 s | 64.6333 s |

For the soldier checkpoint, two S1 activations had granted 12 DP: displayed DP
equals `floor(battle time) + 10 - 8 + 12`, so 79 DP marks approximately 65 seconds.
The first-slug checkpoint is before deployment and uses the original 10 DP.
The local DP transitions avoid assuming that recording timestamps remain a
uniform game clock across pauses or capture-rate changes. Both measured arrivals
agree within 0.1 seconds, with no fitted arrival offset and no change to movement
speed, attack power or defense.

Validation: 32 action-clock/wave tests, 11 component-library tests and 3 path
tests passed. The selective refresh was run twice and produced the same bundle
hash. The broader predefined-exclusions test could not start because this
workspace lacks the sibling source checkout's `source/data/stage-devices.json`;
it did not report a gameplay assertion failure. A full source-library rebuild
was therefore not used as evidence. The selective publisher verifies the pinned
original level and immutable component hashes independently.
