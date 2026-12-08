# Self-Driving Carts (Ideal City): launchpoint, One-way Traffic, cart

The device family of "Ideal City: Endless Carnival" (IC): the launchpoint `trap_080_garage` (PRTS 自走车出发点), the One-way Traffic `trap_081_turngear` (PRTS 自走车单行道; a card, and in two levels a placed device named "Self-Driving Cart One-Way Road") and the cart `enemy_1265_durcar` (PRTS 自走车).

- **Review:** `shared/arkpedia/stage-carts.js` (`cartChecks`: seven clauses against the pinned prefabs, templates and records). Runtime: `server/sim/content/arkpedia-stage-carts.js`.
- **Sources:** the pinned client prefabs and templates, the pinned tables, and PRTS's three pages.

## What they do

- **Launchpoint:** charges 10 SP at 1 SP a second. Its button spends 3 DP and sends one cart the way the launchpoint faces. Everything still walks over its tile.
- **Cart:** drives straight on at 1.3 tiles a second (Movement Speed 2). Nothing can select, hurt or block it.
  - **Ends:** on high ground, at the edge of the board, or 60 s after it set out.
  - **Turns:** on a One-way Traffic, to that device's facing, with 50% more speed for half a second; on a ground unit of the players' side (operators and summons, not devices), to that unit's facing. Each one turns a given cart once.
  - **Hits:** a selectable ground enemy within 0.4 is stunned for 1 s and takes 100% of the cart's ATK (500) as Physical damage that ignores dodge, at most once every 2 s for each enemy.
  - **Surf Coaches** (`enemy_1262_durplc`, `_2`) are neither stunned nor hurt: the cart is destroyed on them.
- **One-way Traffic:** 5 DP, on a ground tile, placed with a facing, takes no deployment slot, can be withdrawn (nothing is given back). Enemies walk over it.
- **Not built:** the launchpoint's second skill (a switch that keeps launching) and the cart's equipment (knockback, DEF and RES down, Cold, ASPD up, heal, SP, the explosion). No level uses either: every level places the first skill and the database's cart, whose equipment is all off. A level that changed either would be refused.

## Inferences, for the owner to check in the game

- A cart turns on the centre of the tile of what turns it. PRTS words it "turns after moving 0.5 tile"; IC-6's four devices form a circuit only if the turn is on the centre.
- A cart already going the way of what it meets does not turn, and that unit is used up for it all the same.
- Only high ground and the edge of the board end a drive: a cart crosses a hole (IC-P-1) and another launchpoint (IC-P-1's middle row).
- The cart is not a unit of the battle here: it is kept by the device's service and drawn as a blue marker (it has no model in the client here). An effect that would look for "units on the field" does not find it.

## Stages

Twenty-seven stages open: IC-3 to IC-8, IC-EX-1 to IC-EX-7 with the Challenge variants of EX-1 to EX-6, IC-MO-1, IC-P-1, IC-P-2, IC-S-1, IC-S-2, IC-S-3 and the Challenge variants of S-2 and S-3. 1,338 stages available.

- **IC-P-1 and IC-P-2** allow no operator at all: carts are all there is. They play and end.
- **IC-TR-1 stays closed.** It is a scripted training level (its waves place a card and it allows one deployment), left closed like TR-28 and CV-TR-1 by the owner's decisions; the stage build refuses a training level with these devices.
- **Still blocked by something else:** IC-9, IC-EX-8, IC-S-4 and their variants (the boss `enemy_1532_minima`); IC-EX-7 and IC-S-1 Challenge (a rune on an enemy talent's duration).

## In the browser

Clicked through in the preview: on IC-3, the One-way Traffic card asks for a facing, is placed, and the launchpoint's button sends a cart for 3 DP once it has 10 SP; on IC-6 the cart is seen driving up and turning right at the first One-way Traffic.

## Tests

`test/arkpedia-stage-carts.test.js` (10).
