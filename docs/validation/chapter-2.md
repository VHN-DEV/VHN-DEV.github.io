# Chapter 2 game comparison

## 2-1 Mountain and the first waves

Mountain soloed the stage from row 3, column 8 facing west. He used Elite 2
level 60, potential 2, the Original branch and Sweeping Stance at Mastery 3.
Both the game and the simulator defeated all 50 enemies with 8 life.

| DP shown | Game defeats | Previous simulator | Reviewed simulator |
| --- | ---: | ---: | ---: |
| 51 | 8 | 10–11 | 8 |
| 97 | 19 | 20 | 19 |

Mountain was the only deployment and cost the initial 10 DP. With one DP
per second and no DP skills, each checkpoint covers a one-second interval.
The stage uses the original movement multiplier and action clock to reproduce
both intervals.

The live panel showed 2,578 HP and the following stance changes. The
in-game orange range contracted to Mountain's own tile. A new 5-SP gauge
charged while the stance was active, allowing the stance to be toggled off.

| Attribute | Game before | Game active | Simulator before | Simulator active |
| --- | ---: | ---: | ---: | ---: |
| ATK | 594 | 1,069 | 594 | 1,069.2 |
| DEF | 420 | 336 | 420.2 | 336.16 |
| Block | 1 | 2 | 1 | 2 |

The focused Mountain tests cover the 7% maximum-HP regeneration per second,
attacking multiple enemies on the same tile, and the five-SP toggle. The
live run verifies the stat changes and the full solo clear.

## 2-2 Mountain and Steward

The live run cleared with two stars. The HUD showed six processed enemies
at 45 DP just before Steward deployed, then sixteen processed with one leak
at 76 DP. The previous clock produced seven early defeats and a full-life
clear for all seven tested seeds. The reviewed clock produced six early
defeats and reproduced the later checkpoint in six of seven seeds
(fifteen defeats and one leak). Those six seeds finished at four life,
with a Rioter Leader leaking at 84.33 seconds. The live leak's identity
and precise time remain unmeasured.

## 2-3 roadblock routing

Roadblocks at row 4, column 5 and row 2, column 5 redirected both entrances
to the west. Mountain held row 3, column 4 in Sweeping Stance, supported by
Wiš’adel facing north from row 2, column 3. The live game and corrected
simulator handled 21 enemies by the 86-DP checkpoint and defeated all 52
with 5 life. Both roadblocks were still standing at the last live battle
checkpoint. The previous movement sent enemies through the blocked route
and lost all five life after 18 defeats.

## 2-4 solo Mountain

The game cleared with two stars. At 82 DP it had five defeats and full
life. The previous simulator had seven defeats at that checkpoint, and
the candidate original clock had five throughout the 82-DP interval.
All eight tested seeds cleared with full life under both schedules,
so the later live leak remains unresolved.

## 2-5 stationary casters

Both runs cleared all 40 enemies with 3 life. Fang, La Pluma and Shu fell
during combat in both runs. Mountain and Wiš’adel held the remaining
waves. Explosive Dawn showed 2,201 ATK, spawned two additional Shadows on
the same tiles as the replay, and spent its first round. The simulator
applied 2,200.8 ATK and decremented the six-round gauge on shot release.
The sampled early and mid-stage defeat counts still differed, so the
result supports the clear and skill check, with precise timing left open.

## 2-6 rooftop defense

With Mountain and Wis’adel covering the upper exit and Fang, La Pluma
and Shu covering the lower one, both runs defeated all 54 enemies and
retained 5 life. At approximately 33.4, 49 and 68.3 seconds, the live
HUD showed 1, 5 and 7 defeats. The reviewed action and movement timing
matches those values. The earlier version was one defeat ahead at
each checkpoint.

## 2-7 two-sided anti-air

Both runs cleared all 58 enemies with 5 life. The 2- and 9-defeat
deployment checkpoints matched. When Steward deployed, the game showed
16 defeats and the replay had 18. The three live Shadow tiles after
Explosive Dawn matched the replay. This checks Shadow deployment,
anti-air coverage and the clear, with the mid-stage defeat count still
open.

## 2-8 western leak

The live run and the baseline replay both cleared at two stars. The
live HUD showed one leak by 11 enemies processed and still showed two
life at 33 enemies processed. The baseline replay ended with 53 defeats,
one leak and two life. Applying the candidate source clock removed the
replay's leak, so the baseline clock was retained. Rangers fell in both
runs, with the precise defeat time still open.

## 2-9 Exusiai automatic skill timing

With Exusiai facing west on the anti-air rune, Overloading Mode began
its second cycle around battle second 72. The visible enemies were on
the eastern side, outside her range. Her first activation was visible
around 12 seconds after deployment. The previous simulator version
waited for an eligible target. The reviewed source permits target-free
activation, and the simulator now starts Overloading Mode as soon as
SP is full. The focused regression exercises two automatic cycles on
an empty battlefield.

The live and corrected runs both cleared at two stars. The corrected
replay defeated 51 enemies with one leak and two life. The prior replay
of the sampled inputs ran out of life. Rangers dealt 700 displayed
damage to the light drone from the eastern Anti-Air Rune. Before the
terrain fix, the replay dealt 391, and it now deals 699.7 before UI
rounding. The level supplies both the 1.7 aerial attack multiplier and
the -20 attack speed modifier. The corrected replay starts Exusiai’s
second cycle at 71.13 seconds. The exact timing of the remaining leak
still differs across the two runs.

References: the level's retained `tile_gazebo` blackboard and the
[2-9 terrain parameters](https://arknights.wiki.gg/wiki/2-9).

## 2-10 Skullshatterer and Medical Runes

Both the live practice run and the corrected replay defeated all 36
enemies with three life remaining. Skullshatterer used a ranged
explosive attack and showed the red enrage effect after taking damage.
The live boss was on the map at the 22-defeat checkpoint. The baseline
replay spawned the boss at battle second 114. The precise live spawn
time remains unmeasured.

La Pluma’s Reap raised displayed ATK from 706 to 1,200 (1,200.2 in
the replay), and her attacks showed the same 50 HP self-heal as the
replay. Her displayed HP after Shu deployed was 2,438, compared to
2,438.24 in the replay. The below-half damage bonus was not isolated.

The stage’s Medical Runes supply 3% max HP per second. The shared
terrain implementation adds that recovery to other regeneration,
including Mountain’s S2. The regression checks the combined rate
and removal when an operator leaves the tile. The exact rune-only
healing rate was checked from the level data rather than measured
frame by frame in the live run.
[2-10 terrain parameters](https://arknights.wiki.gg/wiki/2-10).
