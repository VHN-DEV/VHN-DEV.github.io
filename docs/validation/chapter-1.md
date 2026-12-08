# Chapter 1 game comparison

The comparisons use the English game at 1× speed in LDPlayer. The simulator
replays the observed placements and skill inputs through its normal battle
entry point. Consecutive DP ticks anchor capture time to battle time while
the game is moving. Estimates at visible spawns are within about 0.15 seconds
unless otherwise stated.

| Stage | Live and simulator result | Verified checkpoint |
| --- | --- | --- |
| 1-1 | 33 defeats, zero leaks, 10 life | First Slug α appeared around 39.6 s and the first Rioter around 46.6 s. The reviewed clock schedules them at 39.50 s and 46.60 s. |
| 1-2 | 41 defeats, zero leaks, 10 life | First Soldier appeared around 74.2 s. The reviewed clock schedules it at 74.27 s, compared with 73.00 s on the previous clock. |

## 1-1 skill checks

The stage used Fang, Rangers, Shu, and Wiš’adel. The six-star operators used
Elite 2 level 70 and Mastery 3 with the original branches selected in-game.

- Shu's Bountiful Harvest raised the visible ATK from 509 to 1,120 and block
  count from three to four. The simulator applied the corresponding 1,119.8
  ATK, four block, and the 25-second duration. The in-game panel displayed
  zero SP during the active skill.
- Wiš’adel's Explosive Dawn raised the visible ATK from 786 to 2,201, added
  two Shadows to the existing one, and loaded six rounds. The simulator
  produced the same counters and 2,200.8 ATK. The first round was spent
  around 71.9 s in the game and at 72.0 s with the reviewed movement and
  action clocks. With the previous timing, that shot was delayed until the
  next suitable target at about 121.4 s. Shadow placement and subsequent
  target acquisition can vary with the random seed.

## 1-2 fixed squad

The game supplies all eight operators at level 10. The in-battle story
dialogue was skipped on this already-cleared stage. Plume's Swift Strike α
raised her displayed ATK from 253 to 268. The simulator applied 268.18 ATK,
the rank-one attack-speed bonus, and the 25-second duration. The two route
groups were covered by the supplied operators on both sides.

## 1-3 two-lane replay

The timed repeat cleared 36 enemies with zero leaks and 10 life in LDPlayer
and in the simulator. Fang held the north lane and Shu held the south.
Rangers and Wis'adel covered the approach from the middle platform. The
first slug in the final group became visible around 112.6 s. The final
soldier and second slug appeared around 113.6–113.7 s. The source action
clock schedules those three births at 112.53, 113.57 and 113.60 s. The
previous clock scheduled them at 111, 112 and 112 s. The repeat's third
star was confirmed after the result animation settled.

Wis'adel's S3 again loaded six rounds and summoned two additional Shadows.
The late ammo sequence still differs. Several simulator seeds with the
observed initial Shadow tile reproduce the clear, but the tested seeds
expend only four or five rounds before battle end. The capture shows the
game using all six. This result verifies the stage's spawn checkpoints and
clear, with the later shot timing left open.

## 1-4 three-lane replay

Both runs cleared 39 enemies with zero leaks and 10 life. La Pluma used
Elite 2 level 65, potential 6 and Reap at Mastery 3. Build values matched
in both runs (706 ATK, 464 DEF, 2,177 HP and 20 DP). Reap was ready with
40 SP, raised her displayed ATK to 1,200 and locked recovery at 0/40
during the skill. The simulator applied 1,200.2 ATK and a 25-second
duration. The focused engine tests also passed for the strict per-target
below-half-HP bonus, kill-based ASPD stacks and the Reaper self-heal.

## 1-5 anti-air repeat

The first live run cleared all 57 enemies. Its simulator replay leaked
the early northern Hound and five Monster Mk II drones. Each leaked drone
had 18 HP after two 391-damage arrows from Rangers.

The recorded repeat deliberately left Rangers as the only anti-air operator.
The north drone took three hits, about 0.9 seconds apart, with the third hit
landing past the edge of the last tile in Rangers' range. Attack selection
now lets Rangers acquire a regular enemy when its 0.1-tile body overlaps a
range square. Tile-based skill triggers retain their existing point rules.
The original stage clock puts the first drone near 70.5 s, consistent with
the game and roughly 2.5 s later than the previous schedule.

The corrected replay of the recorded repeat hit the first northern drone at
84.93, 85.83 and 86.73 battle seconds. It matched the game's 56 defeats,
one early Hound leak and 9 life. The visible hit timing retains a residual
of several tenths of a second. The first run's later placement was too close
to the Hound's block boundary to use as a frame-accurate checkpoint.

[PRTS documentation of enemy collision size and attack targeting](https://prts.wiki/w/单位碰撞面积)

## 1-6 roadblock routing

A roadblock at row 3, column 3 redirected both entrances to the eastern
approach. Fang, La Pluma, Rangers and Wis'adel held that approach without
manual skill activation. The game and corrected simulator defeated all 79
enemies with 8 life remaining. The previous simulator sent the first slug
into the roadblock, lost the device, and leaked eight enemies for a defeat.
With original route controls, the collision-aware flow field routed enemies
around the roadblock and it received no damage. The comparison verifies
routing and the clear without establishing a frame-by-frame spawn timeline.

## 1-7 Stun Generator

Both the game and the simulator cleared 41 enemies with 10 life. In the
game, EMP Blast spent 10 DP and the generator withdrew after the pulse.
The in-game skill panel described a seven-second stun. The simulator's
device tests verify the 0.75-second release, 1,000 Arts damage at level 10
before RES, stun application and the one-use withdrawal. Exact targets at
the live activation were not established.

## 1-8 Crownslayer

The practice run earned three stars, and the matching simulator replay
defeated 46 enemies with zero leaks and 8 life. Fang, La Pluma, Rangers,
Wis'adel and Shu covered both lanes. The game showed Crownslayer crossing
from the lower entrance to the upper lane and taking damage from Wis'adel.
This verifies the clear and the observed route segment. The run did not
measure an EMP stun or Crownslayer's phase timings.

## 1-9 eastern choke point

Fang faced north on row 2, column 7. La Pluma and Wis'adel faced west
on row 3, columns 7 and 8, respectively. Both runs cleared all 35 enemies
with zero leaks and 8 life without manual skills. The game also displayed
La Pluma's +50 self-heal during combat.

## 1-10 two exits

The live practice run cleared with two stars. With Shu covering the north
exit at about 67 seconds and the 1-9 formation still at the south exit,
the simulator finished with 48 defeats, one Hound leak and 7 life. The
same northern Hound was seen leaking before Shu's deployment in-game.

## 1-11 fixed-squad opening

The game and the simulator both lose with the first tested formation. The
game supplies 12 level-20 operators. It deploys Adnachiel on the central
platform for the opening encounter with W, and he leaves while the opening
radio dialogue is still playing. In the current simulator, W's second
attack kills him at 14.57 seconds. Applying the original movement
multiplier by itself still results in a lethal second hit. The opening
sequence and a matched successful clear need further validation.

## 1-12 portal interception and Shu's talent

The live practice run defeated all 30 enemies with 5 life, using Fang and
Shu on the west route and La Pluma and Wis'adel on the east route. The
previous simulator let the first eastern Hound Pro reach the goal at
23.13 seconds, before La Pluma's live deployment near 25.6 seconds.
With the source movement multiplier and portal checkpoints, La Pluma
intercepts that Hound and the replay clears 30 enemies with 5 life.
This movement review keeps the stage's existing scripted wave schedule.

Shu displayed 3,372 maximum HP after her deployment completed the four
classes on the field. The checked build has 3,011 base HP, and the engine
applied the 12% talent bonus for 3,372.32 HP before display rounding.
