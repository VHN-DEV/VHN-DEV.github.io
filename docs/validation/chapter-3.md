# Episode 3 live gameplay validation

## 3-1 Bush camouflage

Both the live practice run and the corrected replay defeated all 83
enemies and retained all three life. Rangers occupied the lower bush
(row 2, column 6, with rows counted from the bottom). He remained at
full HP through the crossbowmen's approach and survived to fight the
last drones. In the baseline replay, ranged shots depleted all 780 HP
by about battle second 47 in the replay of the live inputs. All
three late leaks were lower-lane
drones.

The simulator now applies the existing camouflage flag on bush tiles.
Ranged attacks obey the existing target selection, and splash damage
keeps its normal behavior. The replay of the sampled deployment and
skill times clears with full life. The Lurkers were also visibly
untargetable until blocked in the live run.

The test checks ranged selection, splash damage and removal on leaving
cover. [Bush terrain](https://arknights.wiki.gg/wiki/Bush).

## 3-2 Two exits

The live practice and the replay both defeated all 67 enemies and
retained three life. The first sampled checkpoint matched at two
defeats. The live game had nine and sixteen defeats at the next two
deployment checkpoints, compared with ten and eighteen in the replay.
Wiš’adel held the right bush and Lurkers surfaced after being blocked.
The clear matches, with the mid-stage count difference still open.

## 3-3 Technical Scouts and Shu S2

The live run finished with all 50 enemies defeated and all three life.
The replay of the sampled inputs finished with 49 defeats and two
life. One light drone leaked in the replay, with the drone timing and
target selection left open.

Beside the upper Technical Scout, the live Invisible Crossbowman hit
Wis’adel while she stood on a bush. Her panel later showed 1,756 out of
1,786 HP. The updated replay records a 15-damage hit from the
Crossbowman. The previous Scout implementation bypassed camouflage
only for the Scout’s own targeting, while the Scout can expose an
Operator to nearby ranged enemies. The regression checks entering and
leaving the 3.3-tile detection radius and restoration when the Scout dies.
[Technical Scout detection](https://arknights.wiki.gg/wiki/Technical_Scout).

Bountiful Harvest increased Shu’s displayed ATK from 509 to 1,120 and
her block count from three to four. One cast showed simultaneous
1,120-point heals on Fang and Shu. The replay produced the same change
and two 1,119.8-point heal calculations in the same simulation tick.

## 3-4 through 3-6

Both runs on 3-4 defeated 75 enemies and retained three life. Fang fell
during the Centurion wave in both. In 3-5 both runs retained five life,
with La Pluma surviving in the replay and falling in live practice.

Both 3-6 runs defeated all 39 enemies and retained three life. The
live Detector panel displayed a 20-second duration. Activating each
Detector exposed nearby invisible enemies and left enemies outside its
range invisible. The matching replay retained the two independent
activation inputs and the 20-second duration. Enemy positions at the
lower activation still differed.

## 3-7 Roadblocks and the original action clock

Mountain faced right directly above the exit, with one Roadblock
cutting off the southern approach. Shu, Wiš’adel and Exusiai held the
northern approach. Live practice retained all three life and defeated
all 61 enemies. The flattened wave schedule produced 59 defeats and
two leaks with the sampled inputs. The original action queue and
movement settings produced all 61 defeats and retained three life.

The live defeat counts were 5, 7, 11, 21 and 41 at approximately 42,
55, 76, 109 and 179 seconds. The original-clock replay showed 5, 7,
10, 20 and 42 at those checkpoints. The flattened replay showed 5, 8,
10, 20 and 47. Both runs accepted the same south Roadblock and sent
traffic through Mountain.

## 3-8 Defense Rune and Beagle S1

Beagle displayed 636 DEF before deployment, 856 on the lower Defense
Rune, and 1,245 with DEF Up α active on the rune. The stage's level
data provides 200 flat DEF. The replay now applies that bonus before
Beagle's talent and skill percentages and calculates 1,244.8 active DEF.
The same terrain hook handles the published 500 DEF rune in AF-5.
