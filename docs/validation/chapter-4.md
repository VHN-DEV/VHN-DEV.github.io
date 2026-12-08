# Episode 4 live comparison

## 4-1 Consolation

The live and corrected simulator runs defeated all 64 enemies and
retained five life. The previous simulation leaked the opening soldier
at about 20 seconds, before the sampled Mountain deployment. At that
checkpoint the live soldier was still on the approach, and the original
movement settings and action queue placed it near the same tile.

The native defeat checkpoints were 2, 3, 6, 9, 22 and 37 at approximately
27, 32, 42, 54, 79 and 126 seconds. The source-clock replay reached
2, 3, 6, 9, 21 and 37 at those same times. The previous wave schedule
reached 2, 4, 6, 8, 21 and 37.

## 4-2 A Walk in the Rain

Both runs cleared with 35 defeats and five life. Hibiscus displayed
441 ATK normally and 645 during Healing Up α. The replay calculated
440.64 and 644.64 and used the active value for her healing. The live
stage still showed 34 defeats at roughly 213 seconds. The published
replay had cleared by then, while a replay of the original action clock
showed 33. The late timing remains open.

## 4-3 Artificial Cold

The live opening Sarkaz Greatswordsman was near column four on the
upper route at the 23.4-second deployment checkpoint. The original
clock replay puts it at column 3.94. The previous replay already had
it past Mountain's intended position and leaked it at about 27 seconds.

Both live practice and the corrected replay with the same initial
Revenant's Shadow tile defeated all 53 enemies and retained three life.
The sampled replay with the previous clock lost one life. The Shadow
tile can vary between seeds, and the opening enemy comparison happens
before Wiš’adel is deployed.

Fang's Active Originium panel showed 488 ATK and a loss of 120 HP per
tick. The replay applied the same ATK bonus and 120 damage each second
while she stood on the tile.

## 4-8 Acute Stress Disorder

The live Practice run cleared with two upper-lane leaks and one life
remaining. Its upper blocker deployed late after the Fang placement
missed. The original action clock preserves the same early leaks in
the replay. The previous clock lost its third life before Shu deployed.

The live first Sarkaz Caster held the initial Revenant's Shadow on
row 2, column 4 in a continuous chain. In a replay with the same
initial Shadow tile, the corrected caster held it in place and dealt
87.5 Arts damage per second after its 50 RES. The initial native and
replay chain frames have not been measured precisely. The original
clock with the previous caster effect lost one further life. With the
corrected channel and original clock, all nine sampled replays cleared
with 28 defeats, two leaks, and one life remaining.

The chains are a once-per-enemy channel with a 3-tile targeting range.
Every second they deal 35% of the caster's ATK as Arts damage, for
up to 20 seconds. A caster resumes ordinary attacks after the channel.
[PRTS skill reference](https://prts.wiki/w/%E8%90%A8%E5%8D%A1%E5%85%B9%E6%9C%AF%E5%B8%88)
