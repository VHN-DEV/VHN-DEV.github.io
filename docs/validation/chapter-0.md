# Chapter 0 game comparison

This is a coverage ledger, not a certificate of frame parity. Tests use EN
Arknights in LDPlayer Practice and the user's exported builds. Trust is absent
from the export, so native roster/battle panels supply the missing stat checks.

| Stage | Game comparison | Status |
| --- | --- | --- |
| 0-1 | Arrival queue and Fang release independently checked | See 0-1-timing.md and fang-attack-release.md |
| 0-2 | Two Fang-only clears, 14 defeated, no leaks, 15 life | Movement and multiwave queue corrected; remaining timing sensitivity documented below |
| 0-3 | Two clears; three first-drone hits and damage checked | Rangers release corrected and independently verified |
| 0-4 | One clear, 24 defeated, no leaks, 15 life; wave-gated drone arrival checked | Within capture uncertainty at checked checkpoint |
| 0-5 | Matched late deployment: 23 kills, one leak, 14 life; first drone arrival checked | Approximately62.8s versus62.7667s |
| 0-6 | 31 kills, no leaks, 15 life; first drone arrival checked | Approximately51.8s versus51.8667s |
| 0-7 | 20 kills, no leaks, 15 life | Steward cast release and the first Shielded Soldier's route hold and hit checked |
| 0-8 | 40 kills, no leaks, 15 life | First Soldier appeared at about 35.4 s, compared with 35.43 s on the reviewed clock |
| 0-9 | 64 kills, no leaks, 15 life | First Shielded Soldier and Soldier both within capture uncertainty of the reviewed clock |
| 0-10 | 35 kills, no leaks, 10 life | First Junkman within capture uncertainty of the reviewed clock. The previous simulator leaked one Slug |
| 0-11 | 37 kills, no leaks, 10 life | Third-wave handoff within capture uncertainty of the reviewed clock. The previous simulator leaked one enemy |

## Matching the operator builds

Native roster panels on 2026-12-05 showed these unskilled stats. Fang is E1 55,
potential 6, skill rank 7 and explicitly verified 200% trust. Steward, Hibiscus
and Beagle are E1 55, potential 6 and skill rank 7. Their observed bonuses match
the simulator at capped stat trust (100); their actual displayed trust percentage
was not read. Rangers is E0 30, potential 6, without a skill. His ATK matches
trust inputs 82-84; the private test profile uses 83. This reproduces stats and
does not assert an exact account trust percentage.

| Operator | HP | ATK | DEF | RES | Deployment cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fang | 1325 | 325 | 330 | 0 | 8 in battle |
| Steward | 1100 | 543 | 90 | 15 | 16 |
| Hibiscus | 1220 | 408 | 110 | 0 | 15 |
| Beagle | 2035 | 295 | 578 | 0 | 16 |
| Rangers | 780 | 294 | 66 | 0 | 5 |

Private builds and numerical traces stay in the ignored validation cache.

## 0-2 movement and wave clocks

The pinned original level (`446385a4b828329cb45456b2277425d446719346`)
explicitly sets `options.moveMultiplier = 0.5`. The old published path component
hardcoded 0.65. The original MOVE checkpoints also differ from the stage
viewer's intermediate display-path vertices. The runtime now uses the source
multiplier and sends original checkpoints to its flow-field pathfinder for
reviewed movement programs, rather than treating every display vertex as an
original mandatory checkpoint. This changes only opted-in stage sources.

The [movement formula](https://prts.wiki/w/基本公式) independently describes the
normal 0.5 multiplier. The [scheduler analysis](https://github.com/SusieGlitter/arknights-timeline/blob/main/HAND-COMPUTE.md)
describes clear-gated waves and per-entry frame costs. All three 0-2 waves have
zero opening/closing delays, no timeout and small unconditional action queues.
The compiler now supports those multiple waves while retaining its other guards.
The runtime's existing gate waits for live enemies and releases the following
wave on the next battle step after lethal combat.

Fang stood at row 2, column 1, facing right. First run deployment was at displayed
19 DP; the independent repeat deployed while paused at 30 DP. Both live runs
cleared with 14 defeats, zero leaks and 15 life. The corrected headless setup also
clears with these counts; the earlier 0.65 setup finished around 123 seconds,
whereas the source movement setup finishes around 132.3 seconds.

In the repeat, the next wave's first soldier appeared around video 55.5-55.6 s;
the nearby tick to 50 DP is around video 55.3-55.4 s. One S1 had supplied 6 DP,
so 50 DP corresponds to battle second 42 (10 initial - 8 cost + 6 skill).
Observed arrival is approximately 42.2 s; the centered deterministic simulator
predicts 42.5667 s. This remaining approximately 0.4 s is **not** absorbed into
an arbitrary wave offset. Original routes include +/-0.2 spawn random ranges
that the deduplicated geometry currently drops; their clearance and blocking
sensitivity remains an explicit limitation requiring further investigation.

The repeat's final Fang panel showed 1119/1325 HP. The headless t=20.5 deployment
gives 1125.5; moving the deployment to t=21 gives 1119, exactly one minimum
slug hit lower, with unchanged later spawn times and final kill count. The
recorded paused DP checkpoint only fixes deployment to a one-second bracket,
and the live deploy animation adds acquisition uncertainty. This sensitivity
check is not evidence to change ATK, DEF or the authored attack hit marker.
No final-HP parity is claimed from a fitted deployment time.

Temporary recordings and macros are removed after numerical extraction; the
chapter-wide cleanup is still pending while the remaining stages are tested.

## 0-3 drones and Rangers arrow release

Two Practice runs used Fang at row1 column8 UP and Rangers at row1 column7 UP.
Both cleared 23 enemies with zero leaks and15 life, as did the headless setup.
The first deployed at28 displayed DP; the independent repeat at26 DP.

Rangers's default front/back Attack clips carry a0.5-second hit marker (15/30).
The old ranged attack launched arrows at acquisition. A selected Rangers adapter
now applies this authored delay through the existing windup pipeline, before
ordinary projectile travel. His112 ASPD scales the marker to0.4464s, quantized
to14 logic frames. Cadence and damage are unchanged. The source receipt is in
`data/arkpedia-rangers-attack-clock.json`; the source skeleton hashes are checked
against the pinned model metadata by the attack tests.

In the independent game repeat, the first drone's three HP drops were at video
approximately81.8,82.5,83.4s. The nearby tick to89 DP was around81.9s and marks
battle second80:10 initial -13 total deployment costs +12 from two Fang skills.
The observed battle hit times are approximately79.9,80.6,81.5s, compared with
corrected simulation79.8333,80.7,81.5667s. Capture/alignment uncertainty is0.15s.
The two full hits showed391 damage, with18 HP remaining for the lethal third
hit, matching the simulator's294 ATK, anti-air talent and drone DEF calculation.
This verifies that checkpoint within its stated uncertainty, not every ranged
operator, every attack phase or final Fang HP.

Checks: Rangers release receipt, ASPD-scaled arrow creation followed by flight,
unchanged cadence, cancellation on retreat and selected-runtime ownership passed.
The broader Fang and demand-loaded runtime checks passed as well (15 tests).


## 0-4 wave-clear gate

Fang stood at row2 column8 LEFT and Rangers at row1 column8 UP, deployed
while paused at23 DP (battle second13-14). Both game and production simulation
cleared24 enemies without leaks and retained15 life. The first drone silhouette
appeared at video147.9s, about0.6s after the76 DP tick at147.3s. With two
Fang skills and13 deployment cost, that tick marks battle second67. Thus the
observed arrival is approximately67.6s versus simulation67.5333s, within a
0.15s capture/alignment uncertainty. Final Fang HP was not captured.

## 0-5 opening leak and larger queues

The recorded comparison deployed Fang row4 column8 LEFT and Rangers row5
column8 DOWN at17 displayed DP (battle14-15s). The first dog had already
leaked. Both game and the t14.5 headless plan finished23 kills, one leak and14
life. This is a matched late-deployment comparison, not a no-leak validation.
The first drone appeared at video126.5s,0.8s after the64 DP tick at125.7s
(battle62s with two Fang skills). Its approximately62.8s arrival agrees with
62.7667s within0.15s capture/alignment uncertainty. No final numeric HP read.

Stages0-5 onward opt into classic midpoint-pivot queue sorting from the
scheduler analysis. Equal-time entries can exchange positions. Earlier small
queue reviews retain stable ties: current captures cannot resolve that one-frame
difference. This distinction remains explicit rather than silently changing
already checked clocks. Completed blocking stories require a named review and
still consume an action frame; this assumes Practice skips already-viewed story.

## 0-6 two lanes

Fang row2 column8 LEFT and Rangers row3 column6 RIGHT deployed at13 DP;
Beagle row4 column8 LEFT at18 DP; Hibiscus row3 column5 RIGHT at27 DP;
Steward row3 column4 RIGHT at25 DP after a Fang skill. Both game and simulation
cleared31 enemies, no leaks,15 life. The first drone silhouette is at video294.5s,
0.2s before the12 DP tick (battle52s), approximately51.8s versus51.8667s.
Capture uncertainty0.15s. Practice presented no blocking story, consistent with
the explicitly reviewed completed-story assumption. No numeric final HP claim.

## 0-7 Steward projectile release

Fang row3 column2 LEFT at16 DP; Steward row2 column3 UP at20 DP; Hibiscus
row4 column3 DOWN at22 DP. Game and simulator clear20 kills, no leaks,15 life.
Steward previously launched immediately despite the pinned front/back Attack
hit marker0.5s. A selected adapter now delays the ordinary projectile pipeline
by15/30s scaled by ASPD, preserving S1, flight and cadence. Source hashes are in
`data/arkpedia-steward-attack-clock.json`. Four focused tests pass.

In the native cast clip beginning at video246.7s, idle changes to cast at
approximately+0.167s and the projectile appears at+0.700s:16 captured frames,
consistent with15 authored frames within one-frame observation uncertainty.
The first Shielded Soldier received a normal hit around 84.1 s. The simulator
previously hit it at 82.47 s with Steward's empowered attack.

A new Practice run showed the Soldier leave its initial checkpoint at the
49-DP tick, corresponding to 66.0 s with two Fang S1 activations and 39 DP
spent. The previous compiled scheduler ended the hold at 64.0 s. The authored
fragment has a 2-second opening delay. The compiled spawn offsets already
include that delay, and the route's 64-second fragment-relative hold starts
counting after it. Using the correct route clock origin moves the departure to
66.0 s and Steward's first hit to 84.07 s, an ordinary attack. Its impact was
visible around 84.2 s in the repeat. Both runs cleared all 20 enemies with
15 life.

## Saved stopping point — 2026-12-05

Stopped at the user’s request. 0-8 is paused at16 initial DP, after spending13
on Fang row3 column6 LEFT and Rangers row2 column6 UP (3 DP remaining,
0/40 enemies,15 life). Steward/Hibiscus have not been deployed. This stage
is not game-validated. 0-9 through0-11 have headless plans only.

Preserved code, pinned source receipts, matched private builds, numerical
observations and control notes. Latest tests:50 clock/wave/Fang/Rangers/runtime
checks passed before Steward addition; then4 Steward checks and all5 runtime
checks passed. Source refresh/setup outside these targeted checks still requires
the absent sibling data source. No blanket Chapter0 fidelity claim.

At this stopping point the open investigations were 0-2 spawn-offset and
wave-clear sensitivity, 0-7 Steward's first Shielded Soldier hit, and the live
comparisons for 0-8 through 0-11. The follow-up resolved the checked 0-7 hit
and completed the live comparisons.

Cleanup verified at stopping point: FFmpeg capture stopped; all temporary
validation videos and extracted images removed after numerical extraction;
LDPlayer operation-record list empty and my_script(1).record absent; active
F7 keyboard test entry removed and editor visibly empty. LDPlayer ldrecord
folder contains no recording files. The game remains paused in0-8.

## Engine integration

The initial merge published reviewed clocks for 0-1 through 0-7. The follow-up
publishes reviewed clocks for the existing 0-8 through 0-11 stages. Runtime
validation rejects duplicate, unordered and
out-of-fragment spawn frames instead of running malformed compiled clocks.

Integration validation: all1,488 available stage graphs passed the10-second
constructor/runtime smoke check. Focused clock, wave, path, stage-library,
operator-release and demand-loading checks passed. This is a runtime regression
check, not proof of whole-stage timing parity. Personal build exports and
emulator configuration remain local.

## 0-8 through 0-11 checkpoints

The Practice runs used Fang, Rangers, Steward and Hibiscus from the matched
operator profile, with Beagle added for 0-11. Placements were made while paused.
DP ticks anchor estimates to battle time at 1× speed. Native observations
measure the first visible frame. Foreground scenery can obscure a spawn.

| Stage | Checkpoint | Practice | Previous clock | Reviewed clock |
| --- | --- | ---: | ---: | ---: |
| 0-8 | First Soldier | ~35.4 s | 35.00 s | 35.43 s |
| 0-9 | First Shielded Soldier | ~43.2 s | 42.00 s | 43.10 s |
| 0-9 | First Soldier | ~64.3 s | 63.00 s | 64.33 s |
| 0-10 | First Junkman | ~49.8 s | 49.00 s | 49.83 s |
| 0-11 | First Soldier, behind foreground scenery | ~36.6 s | 32.33 s | 36.30 s |
| 0-11 | Third-wave Junkman after the final second-wave kill | ~5.3 s | 5.00 s | 5.17 s |

Capture uncertainty is approximately 0.15 s for unobscured entries. In 0-11
the final second-wave kill occurred around 90.0 s in Practice and at 89.43 s
in the reviewed simulation with estimated deployment times. The resulting
third-wave Junkman appeared around 95.1 s in Practice, compared with 94.60 s
on the reviewed clock and 85.73 s on the previous clock.
