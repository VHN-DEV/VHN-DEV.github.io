# Chapter 8 live validation

## R8-1 Yesterday, the Chaff Cracked

Normal Practice ran at 1× with no deployments and no roadblocks removed.
It started at 10 DP, five lives and a 56-enemy counter. The game still had
five lives at 21 DP, three at 40 DP and two at 55 DP. The last two leaks
caused defeat within the next five and a half battle seconds.

The previous bundle had four lives at the 40 DP sample and lost its
last life at 65.77 seconds. The original action queue, checkpoints and
movement multiplier reproduce all four life checkpoints. The replay
has Patrol Captain exits at 22.73, 23.57, 39.97, 47.27 and 50.00 seconds.
The live samples bound the exits as a group. Civilian escort, roadblock
destruction and attacks on protected units still need live controls.

## R8-2 Innocent Flesh and Blood

In no-deployment Practice the first Patrol Captain stopped and raised
its ranged weapon shortly after 18 seconds. There were three lives at
29 seconds, two at about 40 seconds, and one at about 63.5 seconds.
Defeat followed before 65 seconds.

The simulator now treats the Ursus Civilian as a neutral target for the
Patrol Captain's marked shot. Civilians and Talulah wait at intact
Static Roadblocks and resume their routes when the obstacle is destroyed.
The replay with the original wave queue and movement settings fires its
first shot hits at 18.43 seconds. It loses the last life at 62.00 seconds,
compared with 50.37 seconds in the previous published replay. The final
Captain still arrives roughly two seconds early.

In a separate live control, Mountain faced down from row 3, column 5
at about 29.1 seconds. The barricade still stood at 43 seconds and
was down by 47 seconds. The civilian crossed the freed tile. Fang
blocked the upper lane before the civilian left through the lower
exit, and the life count held at one. The simulator broke the barricade
at 43.77 seconds and the civilian exited safely at 63.77 seconds.
