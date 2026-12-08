# TR-15 fixed-squad replay

Arkpedia clears **Strategic Redeployment** in **63.80 seconds** with seven player actions, seven enemies defeated, zero escapes and one life remaining. Plume's retreat pays for Beagle to hold the Junkman. Once the upper lane is clear, Beagle's refund helps pay for Amiya to cover Fang on the lower lane.

## Reproduce the prediction

Run `node --test test/arkpedia-tr15-clear.test.js` from the simulator checkout. The replay loads TR-15 and its six supplied E0 level 30 operators from the same generated catalogues used by the stage picker. It uses the normal battle clock, deployment and retreat controls, initial 5 DP and seed 1. A run without deployments loses its only life.

For a manual comparison, open `/arkpedia/?stage=tr-15` or the TR-15 training mission in Arknights. Start the clock at the beginning of combat after the tutorial dialogue. Use battle time. Rows count up from the bottom and columns count right from the left, **both starting at 1 and including the outer map tiles**. These match the simulator's tile labels. All operators use the stage-supplied S1. Leave manual skills untouched.

| Battle time | Player action | Map landmark |
| ---: | --- | --- |
| 3.10 s | Deploy Plume at row 5, column 6, facing left | Upper lane, before the road turns back toward the exit |
| 13.10 s | Deploy Jessica at row 5, column 8, facing left | Raised tile to the right of Plume |
| 19.00 s | Retreat Plume | After the first Soldier falls |
| 20.10 s | Deploy Beagle at row 5, column 7, facing left | Ground tile between Plume's former tile and Jessica |
| 29.10 s | Deploy Fang at row 2, column 8, facing left | Immediately left of the lower blue exit |
| 37.00 s | Retreat Beagle | All three upper-lane enemies have fallen |
| 39.10 s | Deploy Amiya at row 3, column 8, facing down | Raised tile directly above Fang |

In the recorded simulator run, the upper lane is clear at 35.97 s. The lower-lane kills register at 44.57, 52.57, 58.03 and 63.77 s. The results screen condition resolves one tick later at tick 1914 (30 ticks/s). These are comparison points for a game capture. A complete real-client replay of this tactic is still needed to measure timing differences.

## Inputs

Verified on simulator master `8583930e`, stage library bundle `24e45069316a6beb3e92d10975764c3e4eec9a7c9158bcc36ef6d0c6faabe026`, CN level `obt/training/level_training_15.json` at `Kengxxiao/ArknightsGameData@a550f5e0`. The reference game data names `moveMultiplier: 0.5`, while this battle uses the preview path's `moveScale: 0.65` for walking. The effect on this tactic's real-game timings is unmeasured. This is an independently constructed Arkpedia tactic.
