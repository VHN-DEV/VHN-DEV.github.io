# Waste Heat Vent `trap_124_eradio` (PRTS 废热喷口)

The device of "Come Catastrophes or Wakes of Vultures" (CV), also placed in CG-4 and the annihilation map Columbia Cityway 66.

- **Review:** `shared/arkpedia/stage-heat-vent.js` (`heatVentChecks`: five clauses against the prefab, its templates and its records). Runtime: `server/sim/content/arkpedia-stage-heat-vents.js`.
- **Sources:** the pinned client prefab and skill, the pinned tables, and PRTS's device page.

## What it does

- **Body:** an enemy-side device that operators can attack. It takes no damage from anything and cannot be blocked, healed or withdrawn. Taunt -1, so an operator picks it last. Its tile is high ground nothing walks across and nothing is deployed on.
- **Charging:** 50 SP. It gains 1 SP a second and 2 SP for every damage it is dealt, cancelled or not. It gains none while it blows.
- **Blowing:** at 50 SP it blows for 10 s. Each second, every ground unit on its line takes 200 Arts damage (reduced by RES). The line is its own tile and the five ahead of it. Units of both sides are hit; devices are not.
  - An enemy is also slowed by 70% for 1 s (never stacked) and gains 1 Energy, if it has an Energy meter and is not overloaded.
- **Starting state:** the level picks one of four. They start at 25, 0, 50 and 0 SP; the fourth gains 1 SP for a hit where the others gain 2.
- **Hidden vents:** one a wave action names appears when that action runs. One no action reaches (CV-EX-3's second vent outside Challenge) never appears.

## Inferences, for the owner to check in the game

- The first blast comes as the blow starts, and ten come in the 10 s. The cast's own clock is the unit's 1.0 s attack time; PRTS says "each second".
- The slow is also put on operators on the line, where it changes nothing.
- A flying enemy over the line is not hit (the selector takes ground units only).

## Stages

Nineteen stages open: CV-2, CV-3, CV-4, CV-5, CV-7, CV-EX-1, CV-EX-2, CV-EX-3, CV-EX-4, CV-EX-5, CV-EX-7, the Challenge variants of CV-EX-1, 3, 4, 5 and 7, CG-4 and its Challenge variant, and Columbia Cityway 66. 1,311 stages available.

- **CV-TR-1 stays closed.** It is a scripted lesson: its waves place its own operators and it allows one deployment. Left closed by the owner's decision (2026-12-01), as for TR-28; the stage build refuses a training level with a vent.
- **Still blocked by something else:** CV-8, CV-EX-8 (the boss `enemy_1546_cliff`), CV-EX-2 Challenge (a rune on skill cooldowns), and the vent's stages in other modes.

## In the browser

Clicked through in the preview on CV-4 and CV-7: selecting a vent shows its SP and marks its line; Fang deployed beside one attacks it by itself and charges it, and it then blows.

## Tests

`test/arkpedia-heat-vent.test.js` (8).
