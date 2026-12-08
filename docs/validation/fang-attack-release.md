# Fang normal-attack release validation

Fang previously applied normal-attack damage at target acquisition. Her pinned
default front and back animation metadata both place the hit at 0.433 seconds:
**frame 13 at 30 logic frames per second**. The front `Attack` / `Attack_Down`
and back `Attack` / `Attack_Up` markers agree.

`data/arkpedia-fang-attack-clock.json` records the existing source commit and
skeleton checksums from `arkpedia-mvp.json`. The Fang-only runtime adapter adds
that release delay to her normal attack profile. The regular delayed-attack
path retains the target, cancels an unfired attack on retreat or interruption,
and emits the visual windup. ASPD scales the marker using the existing operator
clock convention; its value is sampled when the swing begins. The animation
marker is not added to the interval between swing starts.

Fang's instant S1 DP grant remains independent of the attack. It does not cancel
a winding normal attack. No other operator, enemy damage, source wave schedule,
or damage amount was changed by this adapter.

## Independent game run

An EN 0-1 Practice run on 2026-12-05 used the previously verified Fang: E1 level
55, potential 6, 200% trust, S1 rank 7, alone, immediately left of the red entry
facing right. Deployment was prepared while paused at 15 DP, spending 8 DP.
The simulation used a deployment time of 5 seconds, within that displayed
checkpoint's [5,6) interval. The soldier arrives much later with Fang idle, so
that deployment-frame uncertainty does not set the soldier swing phase.

The game finished with **11 defeats, zero leaks and 20 life**, matching the
corrected simulator. No operator inspection panel was open during combat;
speed remained 1x. The temporary recording was captured at 30 fps.

The first clear swing motion occurs around video 68.333–68.367 seconds and the
first visible soldier HP drop/hit flash at approximately 68.800 seconds. This
places the visible release **13–14 captured frames** after swing onset,
consistent with the authored 13-frame marker within one capture frame. The
former immediate-release behavior does not match that observed windup.

| Hit on soldier | Recording time (s) | Relative to first recorded hit (s) | Simulator relative to its first hit (s) |
| --- | --- | --- | --- |
| 1 | 68.800 | 0 | 0 |
| 2 | 69.900 | 1.100 | 1.0667 |
| 3 | 70.933 | 2.133 | 2.1333 |
| 4 | 72.000 | 3.200 | 3.2000 |
| 5 | 73.067 | 4.267 | 4.2667 |
| 6, lethal | 74.100 | 5.300 | 5.3333 |

The relative hit sequence agrees within approximately one captured frame.
The corrected simulator's absolute hit times are 65.0667, 66.1333, 67.2000,
68.2667, 69.3333 and 70.4000 battle seconds. Nearby DP ticks place the live
sequence roughly 0.08–0.14 seconds later; that small residual may include
target-acquisition and clock-alignment differences. It is not added to the
authored release marker. This validation confirms
the release delay and cadence, not whole-engine frame parity or the soldier's
separate incoming-damage timing.

Health-bar changes and hit flashes identified the damage events; numeric enemy
HP was not read from the game. The recording, extracted images, raw pixel dumps
and temporary emulator macro were deleted after saving numerical observations.

## Automated validation

The regression tests check the pinned front/back markers, 13-frame release,
unchanged attack cadence, ASPD and mid-swing ASPD behavior, retreat cancellation,
S1 interaction, and selected-runtime ownership. Eager and demand-loaded runtime
tests exercise every admitted operator/skill with the new registration. All
34 targeted tests passed, and the generated runtime-index freshness check passed.

```sh
node --test test/arkpedia-fang-attack.test.js test/arkpedia-attack.test.js test/arkpedia-attack-epoch.test.js test/arkpedia-stage-action-clock.test.js test/arkpedia-operator-runtime.test.js test/arkpedia-operator-runtime-loading.test.js test/arkpedia-vanguards.test.js
node tools/arkpedia/operator-runtime-index.mjs --check
```
