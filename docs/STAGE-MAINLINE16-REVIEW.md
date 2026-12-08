# Chapter 16: Toxic Pollution, its devices, the Miner Guerrilla and the army's soldiers

Every chapter 16 level names two things: the pollution system `env_v066_mainline16_ctrl` and the global buff `mainline16_enemy_target_free`. Every level also has Miner Guerrillas (`enemy_3010_mcreep`, PRTS 矿工游击队).

Built so far:
- **First batch:** the Miner Guerrilla, and the system where a level gives it nothing to do. Published 16-2 and its six-star variant, and CG-3 and its Challenge (1,224 available; main story 486 of 564).
- **Second batch:** the pollution itself, the Heavily Polluted Facility, the Rock Wall, the Hidden Tunnel and the Army Infiltrator. Publishes 16-3 and its six-star variant (1,226 available; main story 488 of 564).
- **Third batch:** the Army Shieldguards, the Army Crossbowmen and the Army Phantom. Publishes TR-27, 16-4 and its six-star variant, and the event stage CG-S-2, whose only missing piece was the Shieldguard (1,230 available; main story 491 of 564).
- **Fourth batch:** the Army Commanders and their order, the Army Artillery, the Fortbreaker, and the Hidden Tunnel's closed tile. Publishes 16-5 and 16-7 with their six-star variants, and 16-6 (1,235 available; main story 496 of 564). Six-star 16-6 stays blocked: it has the Fortbreaker Mk-II.
- **Fifth batch:** the Abnormal Originium Slug and the Abnormal Manglerbeast, with their α forms. Publishes 16-8, and 16-10, 16-11, 16-14 and 16-15 with their six-star variants (1,244 available; main story 505 of 564). 16-14 and 16-15 opened because every enemy in them is now built. Six-star 16-8 stays blocked: its rule scales the Slug's barrier, which is not built.
- **Sixth batch:** the Fortbreaker Mk-II, two stage-rule forms, and the supplied Roadblock. Publishes six-star 16-6, H16-1 and H16-3 (1,247 available; main story 506 of 564; the H stages count as side stages).
- **Seventh batch:** the system's record-time setting (16-17 only), a facility switched on by a wave action, and the two Imperial enemies of 16-17. Publishes 16-17 with its six-star variant, and 16-18 (1,250 available; main story 509 of 564). 16-13 does not open yet: its placed operator wears a module that is not reviewed.
- **Eighth batch:** the boss of 16-12, the Rampaging Abnormal Manglerbeast. Publishes 16-12 with its six-star variant, and H16-2 (1,253 available; main story 511 of 564).
- **Ninth batch:** the six-star rule that doubles the Abnormal Originium Slug's barrier. Publishes six-star 16-8 (1,254 available; main story 512 of 564). The Slug's and the Manglerbeast's barrier size is now a value a stage may scale, as long as it stays below the whole of max HP. In six-star 16-8 the Slug has 5,400 HP and a 1,080 barrier (a fifth), against 4,500 and 450 in 16-8; a test reads both off a spawned Slug, and the stage runs to the end (35 counted, 1 life). Not checked in game.
- **Tenth batch:** the 'Core of Stupor'. Opens no stage: 16-9, 16-13, 16-16 and H16-4 each wait for something else as well.
- **Eleventh batch:** the 30-column maps of 16-16 and H16-4 fit the board, the second arena moved above the first. Opens no stage.
- **Twelfth batch:** the module Mantra wears in 16-13, and the six-star rule that adds 10,000 max HP to each Heavily Polluted Facility. Publishes 16-13 and its six-star variant (1,256 available; main story 514 of 564).
- **Thirteenth batch:** the boss Yurodstvo, hidden tunnels a wave action switches on, and the camera settings of the two-arena levels. Publishes 16-16 with its six-star variant, and H16-4 (1,259 available; main story 516 of 564). Only 16-9 is left in the chapter.

## Toxic Pollution (PRTS 高危污染)

`shared/arkpedia/stage-mainline16.js` reviews both prefabs; runtime `server/sim/content/arkpedia-stage-mainline16.js`.
- **The system** keeps a state for each tile, polluted or clear, and draws it. Its own rules (which tile counts, the deploy ban) are compiled game code.
- **The buff** checks every enemy-side unit each 0.3 s. On a polluted tile and not blocked, it is hidden: it cannot be targeted. Blocked, or off such a tile, it is shown again. This is the simulator's existing hidden state (隐匿).
- **It covers the devices too.** The buff takes every enemy-side unit of the default category, which a Heavily Polluted Facility is. So a facility cannot be targeted until something clears its tile.
- **A tile is polluted** while a living Heavily Polluted Facility covers it, unless a Miner Guerrilla cleared it in the last 3 s or an ally unit stands on it.
- **Nothing can be deployed** on a polluted tile (the stage text and PRTS).

A level is accepted only when everything in it that touches the pollution is built (`mainline16Supported`):
- only the three devices below, none of them hidden, except a facility that a wave action switches on by its alias;
- no supplied card but the Roadblock;
- only these enemies: both Patrol Captains, the Ursus Mangler, the Ursus Assault Crossbowman, the Ursus Armored Caster, the Imperial Artillery Core Targeteer and Elite Imperial Striker of 16-17, the Miner Guerrilla, the Army Infiltrator and Phantom, both Shieldguards, both Crossbowmen, both Commanders, both Artillery pieces, the Fortbreaker and its Mk-II, both Abnormal creatures with their α forms, the Ursus Mangler Packmother, and the Rampaging Abnormal Manglerbeast;
- only ordinary tiles, the stairs of 16-12 and H16-2 (`tile_pollution_roadf`) among them: ground nothing is deployed on.

Every other chapter 16 level is refused ("Unsupported chapter 16 pollution sources").

## The three devices

`shared/arkpedia/stage-mainline16-devices.js` reviews each from its pinned prefab, templates and record.

**Heavily Polluted Facility** `trap_271_fowstn` (PRTS 严重污染设施; enemy side; 30,000 HP, 300 DEF, 50 RES)
- Pollutes the 21 tiles around it (5×5 without the corners) for as long as it stands.
- Operators can attack it once its tile is clear. Immune to Stun, Cold, Freeze, Silence, Levitate and Sleep.
- Its tile stays walkable: the Miner Guerrillas' routes run through it.

**Rock Wall** `trap_272_nomstn` (PRTS 阻道岩壁; enemy side; 8,000 HP, 300 DEF, 20 RES)
- Cannot be targeted. Only a Miner Guerrilla's attack reaches it.
- It holds its tile. All 52 in the chapter stand on raised tiles, so a destroyed one frees a ranged tile.

**Both**
- A Miner Guerrilla inside a circle of radius 0.8 cannot move while the device stands.
- Damage from a Miner Guerrilla is ×5: 500 ATK against 300 DEF gives 1,000 a hit.

**Hidden Tunnel** `trap_270_spawnp` (PRTS 隐蔽矿道; ally side; nothing can attack it)
- Every 15 s it gathers one Miner Guerrilla at the start of its own route (its action of the level branch `mcreep_route`). Not with 3 already waiting, and not with 5 of its own alive.
- It starts gathering: a new Miner Guerrilla waits where it appears.
- **Skill** (15 SP at 1 SP/s from 0; the player uses it from the device panel): every Miner Guerrilla it holds sets out, and new ones set out at once. Used again it gathers again, and charges from 0. One that has set out never waits again.

## Army Infiltrator

`enemy_10120_uaghst` (PRTS 集团军潜行兵). 5,000 HP, 400 ATK, 200 DEF, speed 1.0, attack interval 2 s. Review: `shared/arkpedia/enemy-army-features.js`; runtime: `server/sim/content/arkpedia-enemy-army.js`.
- **Cannot be blocked.**
- **Attacks only neutral ground units** within 1 tile (here: Miner Guerrillas), for Physical damage of its ATK. It never attacks an operator.
- **Engages one Miner Guerrilla:** every 0.3 s, if it holds none, the nearest free one whose body its 0.9 circle touches is held (centres up to 1.0 apart). Both stand still and fight. The hold ends when their centres are more than 1.1 apart, or either is gone.

**Army Phantom** `enemy_10120_uaghst_2` (PRTS 集团军幽灵兵): the same soldier with 7,000 HP, 400 ATK and 250 DEF. No published stage has it yet.

## Army Shieldguard

`enemy_10124_uashld` (PRTS 集团军盾卫). 15,000 HP, 800 ATK, 1,500 DEF, 60 RES, speed 0.7, attack interval 3.8 s. The Army Veteran Shieldguard `enemy_10124_uashld_2` (集团军中坚盾卫) has 25,000 HP, 950 ATK and 1,800 DEF.
- **More likely to be attacked:** taunt level 1.
- **Engages three Miner Guerrillas:** as the Infiltrator does, one more every 0.3 s.
- **Two attacks, both Physical at its ATK:** blocked, it strikes the operator blocking it. Not blocked, it strikes one Miner Guerrilla within 1 tile.
- **Under the commander's order:** Physical and Arts damage it takes is reduced by 40%.

## Army Mobile Crossbowman

`enemy_10121_uasnip` (PRTS 集团军机动弩手). 7,000 HP, 380 ATK, 200 DEF, speed 0.75, attack interval 5 s, range 2.5. The Army Elite Crossbowman `enemy_10121_uasnip_2` (集团军精锐弩手) has 8,500 HP and 500 ATK.
- **Bolt:** Physical damage of 2.5x its ATK (950) on one ground unit in range, an operator or a Miner Guerrilla.
- **Interference:** every 0.1 s it looks for a player-side unit or a Miner Guerrilla inside a circle of 1.5 around itself. With one there it cannot shoot.
- **Blocked:** it strikes its blocker for its plain ATK (380).
- **Under the commander's order:** the interference circle is 0.5.

## Army Frontline Commander and the commander's order

`enemy_10125_uacomd` (PRTS 集团军前线指挥员). 15,000 HP, 1,000 ATK, 500 DEF, 40 RES, speed 0.7, attack interval 2 s. The Army Senior Commander `enemy_10125_uacomd_2` (集团军核心指挥官) has 20,000 HP and 1,500 ATK.
- **The order:** while a Commander is alive on the field, every ground army soldier holds the commander's order (the game's buff `enemy_uacomd_extra_power`). The Commanders themselves do not. With two Commanders, the order ends when both are gone.
- **Attacks:** blocked, it strikes its blocker; not blocked, one Miner Guerrilla within 1 tile. It never attacks an operator it is not blocked by (PRTS agrees).
- **Engages one Miner Guerrilla.**

What the order changes:
- Shieldguards take 40% less Physical and Arts damage.
- Crossbowmen are interfered with only inside 0.5.
- Artillery takes Miner Guerrillas first.
- The Fortbreaker fires 6 missiles.
- Nothing for the Infiltrator and the Phantom.

## Army Light Artillery

`enemy_10122_uacann` (PRTS 集团军轻型火炮). 8,000 HP, 350 ATK, 350 DEF, speed 0.8, attack interval 5 s, range 10. The Army Heavy Artillery `enemy_10122_uacann_2` (集团军重型火炮) has 10,000 HP, 500 ATK and burns for 150.
- **Shell:** Physical damage of its ATK on one ground unit in range, and on every other ground unit within 1 tile of it (PRTS). It uses the same attack when blocked.
- **Burning area:** where the shell hits its target it leaves a circle of 1.5 for 3 s. A ground unit takes 100 Arts damage for every full second it has spent inside. Areas stack, and they stay when the gun is destroyed.
- **Under the order:** with a Miner Guerrilla in range it shoots only Miner Guerrillas.

## Fortbreaker

`enemy_10123_uareap` (PRTS 破城者). 25,000 HP, 800 ATK, 1,300 DEF, 20 RES, speed 0.5, attack interval 3.5 s, range 1.7. Immune to Silence.
- **Takes three block:** only an operator with three free block can block it.
- **Attacks:** a Physical bolt at its ATK on one ground unit in range; blocked, it strikes its blocker.
- **Engages three Miner Guerrillas.**
- **Bombard** (every 10 s, first after 5 s; only with a ground unit in range): 3 missiles 0.2 s apart, at different units first. Each deals 70% ATK Physical to every ground unit within 1.1 of where it lands. 6 missiles under the order.
- **Fortbreaker Mk-II** `enemy_10123_uareap_2` (PRTS 破城者·Ⅱ型): 35,000 HP, 1,000 ATK, 1,600 DEF, and otherwise the same. Its record has two more talents (three attack targets; a bonus for kills). Its game file has nothing that would carry either and is built like the base one, and PRTS describes it exactly as the base one, so both are left out.

## Abnormal Originium Slug and Abnormal Manglerbeast

Review: `shared/arkpedia/enemy-abnormal-features.js`; runtime: `server/sim/content/arkpedia-enemy-abnormal.js`.

**Abnormal Originium Slug** `enemy_10126_rkbomb` (PRTS 异质源石虫). 4,500 HP, 300 ATK, 100 DEF, 20 RES, speed 0.5, attack interval 2 s. The α `enemy_10126_rkbomb_2` has 6,000 HP and 400 ATK.

**Abnormal Manglerbeast** `enemy_10127_rkmbst` (PRTS 异质裂兽). 20,000 HP, 1,000 ATK, 100 DEF, 20 RES, speed 0.5, attack interval 3 s. The α `enemy_10127_rkmbst_2` has 27,500 HP and 1,250 ATK.

**Both**
- **Barrier:** it appears with a barrier of 10% of its max HP (Slug: 450) or 5% (Manglerbeast: 1,000). Only a Miner Guerrilla's Physical damage is taken from it. A Miner Guerrilla deals 400 a hit, so the Slug's breaks on the second hit and the Manglerbeast's on the third. It does not come back.
- **While the barrier holds:** taunt +1, and Physical and Arts damage from anything but a Miner Guerrilla is halved.
- **Attacks:** blocked, it strikes its blocker; not blocked, one Miner Guerrilla within 1 tile.
- **Engages** one Miner Guerrilla (Slug) or three (Manglerbeast).

**Slug only, while the barrier holds:** every hit from a unit is answered with 200 Arts damage to that unit, a Miner Guerrilla included. A placed device is not answered. An attacker that cannot be targeted or is invulnerable is not answered, and its hit is then not reduced.

**Manglerbeast only, while the barrier holds:** attack speed +100, and immune to Fear and Sleep.

## Rampaging Abnormal Manglerbeast (boss of 16-12)

`enemy_1571_mirbst` (PRTS 狂躁异质裂兽). 150,000 HP, 1,000 ATK, 300 DEF, 40 RES, speed 0.5, attack interval 3.5 s, 2 life points; immune to Sleep and Fear. Review: `shared/arkpedia/enemy-mirbst-features.js`; runtime: `server/sim/content/arkpedia-enemy-mirbst.js`. 16-12 and H16-2 have no pollution.

**Whole life**
- A unit it has damaged takes double damage from it for 20 s. The mark is not renewed while it lasts.

**Form 1** (it rages from the start)
- **Rage:** attack speed +200, move speed x2, Physical and Arts damage taken halved.
- **Attack:** two hits of its ATK. Blocked, on its blocker. Not blocked, on one ground unit within 1 tile: a player unit, a Miner Guerrilla, or another enemy (double against enemies), but never another of its own kind.
- **Hunt:** when a unit hurts it and it is hunting nothing, it goes for that unit, stops once the unit is in reach, and stays on it until the unit leaves the field. Then it walks its route again.
- **HP lock:** damage cannot take it below 20% of its max HP. The first time the lock holds damage back it becomes invulnerable until form 2.
- **Flight:** at 50% HP, or 120 s after it appeared, the rage ends. It does not attack, cannot be blocked, and walks to the nearest of the stage's tiles for this (16-12: the entry on the left and the two stairs at the top). There it disappears; 10 s later it appears where the stage's route says (16-12: the entry).

**Form 2** (from that moment, with the HP it left with)
- **Rage:** ATK +100% and Physical and Arts damage taken reduced by 60%, for 60 s.
- **Attack:** one hit of its ATK on up to 3 ground player units or Miner Guerrillas within 1 tile, blocked or not.
- **Rockfall** (first 10 s after it appears, then every 20 s; only with an operator on the field): the operator that has dealt it the most damage takes 150% ATK Physical and is stunned for 10 s. Blocking does not matter.

## Miner Guerrilla

3,000 HP, 500 ATK, 150 DEF, speed 0.7, attack interval 3 s. Review: `shared/arkpedia/enemy-miner-guerrilla-features.js`; runtime: `server/sim/content/arkpedia-enemy-miner-guerrilla.js`.
- **A neutral unit.** It opposes the enemy side. Enemies that select your units select it too. Operators never select it and cannot block it. Taunt −1.
- **Not a target to defeat.** It is not counted, holds neither a wave nor the battle, and leaves at its exit without costing life.
- **Attack:** one ground enemy within 1 tile, Physical damage of its ATK. It stands for the 1.53 s swing; the hit lands 0.57 s in. It can strike a unit that cannot normally be targeted (the wiki: this lets it attack a Rock Wall).
- **Healed by Medics:** once a second, each deployed Medic whose attack range covers its tile heals it for half that Medic's ATK, if it is not at full HP. Medics count separately.
- **Fear:** while feared it takes 200 true damage each second and does not attack.
- **Clearing pollution:** every 0.3 s, unless feared, it clears its tile and the eight around it for 3 s.
- **Against the devices:** it strikes a Heavily Polluted Facility or a Rock Wall that its attack circle touches (1.0 plus the device's 0.25 body), at ×5 damage.

The skeleton of this enemy is a JSON file, not the binary kind the clip extractor read. `tools/arkpedia/enemy-animation.mjs` now reads both.

## Where the sources are silent or disagree

| Point | Reading | Why |
|---|---|---|
| Fear damage at exactly full HP | It takes the damage | PRTS says 200 a second while feared. The template carries a check on a full-HP ratio whose sense is not clear. [inference] |
| Does a Miner Guerrilla stop walking to attack? | Yes, for the swing | As the reviewed neutral fighter of chapter 8 does. [inference] |
| Does it attack while feared? | No | A feared unit does not act. [inference] |
| Six-star 16-2's Miner Guerrilla | 60% HP (1,800) | The level's rule. |
| ×5 before or after DEF | After: 1,000 a hit | The template scales the damage a unit takes, as the simulator's other "damage taken" scales do. 8,000 and 30,000 HP are then exactly 8 and 30 hits. Before DEF it would be 2,200. [inference] |
| How close a Miner Guerrilla must be to be stopped | 0.9: the 0.8 circle touching its 0.1 body | The simulator reads every such circle as touching the target's collider. A Miner Guerrilla walking the next row (1.0 away) is not stopped; it still strikes while it passes. [inference] |
| How far a Miner Guerrilla reaches a device | 1.25: its 1.0 circle touching the device's 0.25 body | Same rule. TR-27's routes pass every Rock Wall at exactly 1.0, and its script says the miners clear them. [inference] |
| How far an Army Infiltrator's circles reach a Miner Guerrilla | 1.0 to engage, 1.1 to let go: 0.9 and 1.0 touching its 0.1 body | Same rule. [inference] |
| How far a Miner Guerrilla reaches an enemy | 1.1: its 1.0 circle touching a 0.1 body | Same rule; the first batch used 1.0. This also applies in 16-2 and CG-3. An engaged Miner Guerrilla must be able to strike the soldier holding it. [inference] |
| Two facilities covering the same tile | The tile stays polluted until both are gone | The system's bookkeeping is compiled code. 16-3's two facilities share three tiles. [inference] |
| An operator on a polluted tile | That one tile is clear while the operator stands there | PRTS: pollution "can be dispelled for a while by Miner Guerrillas or by units the player deploys on it". How far and how long is not stated. [inference] |
| How far a soldier's strike reaches a Miner Guerrilla | 1.25 between centres | The simulator's enemy attack circle adds an operator's 0.25 body for every target; a Miner Guerrilla's body is 0.1, which would give 1.1. [simplification] |
| A blocked Shieldguard with a Miner Guerrilla in reach | It strikes only its blocker | Its Combat attack is the one a blocked enemy uses. It keeps holding the Miner Guerrillas. [inference] |
| What interferes with a Crossbowman | Any player-side unit, the Hidden Tunnel and other placed devices included; of neutral units, only Miner Guerrillas | The check names the player side with no category, and neutral units holding the Miner Guerrilla's mark. [inference] |
| How close a unit must be to interfere | An operator within 1.75 between centres, a Miner Guerrilla within 1.6 (0.75 and 0.6 under the order) | The circle touching the unit's body, as elsewhere. [inference] |
| A blocked Crossbowman | It strikes its blocker at 1x ATK, interfered or not | Its Combat attack has no interference check. [inference] |
| The Shieldguard's ordered protection with other damage reduction | The strongest reduction of that kind applies, not both | It is built as the simulator's Sanctuary status. [simplification] |
| Who a shell, a burning area and a missile hit | Ground player units and Miner Guerrillas | Their target options name the opposing sides and ground units; the attacks that fire them take Miner Guerrillas. The Hidden Tunnel and other placed devices are not hit. [inference] |
| The shell's 1-tile blast | As PRTS states | The prefab's own circle is a point; the talent carries `projectile_range` 1.0, which PRTS reads as the blast. |
| When a burning area burns | Once for each full second a unit has been inside; a unit that leaves starts again | The area gives a buff that fires every 1 s and is removed on leaving. A unit inside all 3 s burns three times. [inference] |
| Where a missile lands | Where its target stood when it left | The missile does not follow. [simplification] |
| The Fortbreaker while it fires | It keeps walking and attacking | Its skill animation is not modelled. [simplification] |
| Missiles with fewer units than missiles | They go round the units in range in turn | PRTS: "at different targets first". [inference] |
| A Commander hidden by pollution | It still commands | The aura covers the whole field. [inference] |
| What a Miner Guerrilla's hit takes from a barrier | Its amount less this unit's DEF (at least 5%), worked out before the hit | The simulator's shields take every source's damage; this one takes only a Miner Guerrilla's. Other changes to that hit (a debuff on the creature) are not counted. [simplification] |
| The hit that breaks a barrier | What the barrier cannot take goes through, in full | The barrier's reduction is for other sources. [inference] |
| The change when a barrier breaks | At once; the creature keeps walking and attacking | The game plays a change animation (the skill M1Start), during which it cannot be stunned. Not modelled. [simplification] |
| The Slug's answer to damage over time | Every damage with a unit as its source is answered | The template answers each damage it takes. [inference] |
| The Slug's answer to a Miner Guerrilla | Answered like any unit: 200 Arts a hit | PRTS lists no exception, and the template's side mask names allies and enemies without naming neutral units. Two hits break a barrier, so each barrier costs a Miner Guerrilla 400 of its 3,000 HP. [inference] |
| The Mk-II's two extra talents | Not in effect | No object of either name in its prefab, the same components as the base Fortbreaker, and PRTS lists neither effect. If they were live it would hit three units with each bolt and gain attack speed and HP for kills. [inference] |
| A name listed twice in the game's six-star attribute rule (16-6) | Raised once | Being on the list is what counts. Only that rule is let through; a repeated name in any other rule is still refused. [inference] |
| The supplied Roadblock (H16-3) | Cannot be placed on a polluted tile, and clears nothing | The ban is on deploying; PRTS says pollution is dispelled by "units the player deploys", which may include it. [inference] |
| The system's `is_record_time` (16-17 only) | It keeps the endurance stage's clock; no other effect on the battle | What the system does with it is compiled game code. 16-17 is the only level with it and the only one with a time limit (its own `maxPlayTime`, 420 s, with the remaining time shown). PRTS lists no other rule for the stage. [inference] |
| A facility before its wave action | Not on the field, pollutes nothing, and its tile cannot be deployed on | A hidden device does not exist until it is switched on. In 16-13 all twelve are switched on at the start. [inference] |
| The scale of Mantra's module trait (16-13) | The trait's one number, `damage_scale` 1.1, on every damage she outputs to a unit in an element burst | The template's scaling step names no key; the trait has only that one. Element injury is not damage, and the burst's own hit has no source, so neither is scaled. [inference] |
| Mantra placed inside the pollution (16-13) | She appears on her tile although it is polluted; the tile reads clear while she stands there | The level places her by a wave action, which is not a deployment. The second half is the existing reading for an operator on a polluted tile. [inference] |
| Yurodstvo clearing the field when it moves on | Every enemy but a boss, every Miner Guerrilla and every operator is knocked out; operators come back in a fifth of their redeployment time; devices leave too | PRTS: it "knocks out every unit on the field except enemy bosses; operators knocked out this way have 80% less redeployment time". It is not in the boss's own templates. Devices are the simulator's addition: the game moves the camera away from them. [PRTS; devices: inference] |
| The Domain | It stays for the rest of the battle | No step that ends it was found in the retained data. [inference] |
| A repeated switch-on action (16-16 sends ten to each hidden tunnel, 5 s apart) | The first switches the tunnel on; the rest change nothing | What a second activation does is compiled game code. [inference] |
| H16-4's tunnel actions marked harmless | Accepted: a tunnel's Miner Guerrillas are harmless and uncounted whatever the action says | The tunnel's own summon sets it. [from data] |
| A Miner Guerrilla drawn to Yurodstvo | It walks to the centre of the boss's tile | The game picks a point within 0.3 of the centre. [simplification] |
| 16-17 at its time limit | The battle ends; enemies still on the field cost no life | PRTS: "the battle ends after 7 minutes even if not every enemy is defeated". The result panel reads "Simulation stopped", the simulator's wording for every time-limited stage. |
| 16-18's counter | 13, where the game shows 15 | Two Targeteers only fly over and count as defeated from the start; the simulator leaves such units out of the count. |
| The boss's hunt | Built to PRTS's description: it walks to a tile next to the unit that hurt it and holds there while the unit is in reach | The game's own hunt is compiled code (its sandbox "trace target"). A hunted unit with no walkable tile beside it ends the hunt. [inference] |
| The boss's second hit on a fresh target | Double | The mark is given after damage is dealt, so the second hit of the first swing already finds it. [inference] |
| Which unit an unblocked form 1 attack takes | The nearest of all it can hit, a player unit before an enemy at equal distance | Its selector takes both sides; the order is not stated. [inference] |
| How long it stands for a swing | One second (or its attack interval, if shorter) | Its animation lengths are not extracted. [simplification] |
| The two hits of a swing | Both land at once | Each waits for its own animation event in the game. [simplification] |
| Which tile it flees to | The nearest of the stage's tiles in a straight line | The game takes the nearest reachable one. [simplification] |
| Rockfall with no damage recorded | The operator deployed first | PRTS: it prefers operators that damaged it. [inference] |
| The rock's flight | The simulator's slow shell | The projectile's own speed is not read. [simplification] |
| Who the hide buff covers | Every enemy-side unit, the facility included | Its target options: enemy side, default category, ground and air. |
| The Hidden Tunnel's switch back | Any time while sending out; it then charges from 0 | The skill has no duration and switches the mode; PRTS says the modes switch "by triggering the skill". When it may be triggered again is not stated. [inference] |
| The Hidden Tunnel as a target | Nothing attacks it | An obstacle-category ally trap with taunt −1; its 3,000 HP are not used. [simplification] |
| The Hidden Tunnel's tile | Closed to walking units | The prefab rewrites it to fly-only. Built in the fourth batch. |
| 16-3's four `raid` Infiltrators | Not in the stage | No base rule switches that hidden group on; PRTS counts 22 enemies without them. |

## Checked

`test/arkpedia-stage-16-2.test.js`:
- **Reviews:** the Miner Guerrilla and the system pass; a heal scale of 0 and another tile status are refused. A level with a Heavily Polluted Facility or a chapter 16 soldier is not idle. 16-3, 16-9 and TR-27 stay blocked.
- **16-2:** eight Miner Guerrillas appear as neutral units (uncounted, taunt −1, cannot be blocked, 3,000 HP, 500 ATK). Some leave at their exit and no life is lost for it. 34 counted enemies, as PRTS lists; no errors.
- **Attack:** 500 Physical on an enemy half a tile away, 3 s apart.
- **Medic:** three heals of half her ATK in 3 s; none once she is withdrawn.
- **Fear:** 600 HP lost in 3 s, and the loss stops with the fear.
- **Six-star 16-2** (1 life point, 1,800 HP) **and CG-3 with its Challenge** run to the end without errors, with their Miner Guerrillas.

`test/arkpedia-stage-16-3.test.js`:
- **Reviews:** the three devices and the Army Infiltrator pass. Another stop circle, a facility that rewrites its tile, a facility that does not lift its pollution, a tunnel skill that does not switch, another interval and another damage scale are refused. A level with a hidden facility, a card, an unbuilt soldier or another device is refused; 16-4, 16-13, 16-18 and TR-27 stay blocked.
- **16-3 opens** with one tunnel, two facilities and two walls; 39 tiles are polluted (two 21-tile areas sharing three). A deploy on a polluted tile is refused ("Toxic Pollution covers this tile."); the tile next to the area is free.
- **Hiding:** an enemy on a polluted tile cannot be targeted, and neither can the facility; one outside can. A Miner Guerrilla's clearing shows both within 0.3 s, and they are hidden again 3 s later. A blocked enemy is shown. A tile with an operator on it reads clear while its neighbour stays polluted.
- **Hidden Tunnel:** the first Miner Guerrilla appears at 15 s on 3,1 and waits; three wait by 45 s and no fourth comes. The skill is refused before 15 SP. Used, all three set out; the tunnel never has more than five alive. Used again it gathers and charges from 0.
- **Devices and miners:** a Miner Guerrilla beside a facility is stopped and hits it for 1,000 every 3 s. A destroyed facility frees the miner and lifts its pollution except on the tiles the other facility covers; a deploy there is accepted. From the facility's tile it strikes the wall one tile away for 1,000.
- **Army Infiltrator:** with two Miner Guerrillas in reach it holds one; both stand. It hits for 250 (400 ATK against 150 DEF) and never hits the operator beside it. Its death frees the miner.
- **Whole runs:** 16-3 with no input ends with 22 counted enemies and no errors. Six-star 16-3 has 1 life point and Infiltrators at 6,000 HP, 440 ATK and 220 DEF; with the miners sent out it runs to the end without errors.
- **In the browser:** 16-3 opens with the polluted tiles tinted purple and the five devices as markers. The tunnel's panel shows its SP and counts. A real click on "Send out" switched it to "Sending out" with the button reading "Gather"; the miner walked off and the tiles around it lost their tint. No console errors.

`test/arkpedia-stage-16-4.test.js`:
- **Reviews:** the Army Phantom, both Shieldguards and both Crossbowmen pass. A Shieldguard without its taunt, with full protection or with another engage count, and a Crossbowman whose ordered circle is wider or which is a melee enemy, are refused. 16-5, 16-6, 16-7, 16-8 and 16-10 stay blocked.
- **Shieldguard:** with four Miner Guerrillas in reach it holds three; all stand. It hits them for 650 (800 ATK against 150 DEF) and not the operator one tile away. Blocked, it hits only its blocker, and still holds the Miner Guerrilla beside it.
- **Its ordered protection:** 4,000 Physical, Arts and true damage take 2,500, 1,600 and 4,000 HP; under the order 1,500, 960 and 4,000; without it again 2,500 and 1,600.
- **Crossbowman:** it shoots an operator 2 tiles away for 2.5x ATK every 5 s. With a Miner Guerrilla 1.2 tiles away it does not shoot for 11 s. Under the order it shoots again. With an operator 1 tile away, not blocking it, it does not shoot. Blocked, it hits its blocker for its plain ATK.
- **TR-27 with no tunnel input:** Frostleaf, Meteorite and Folinic are placed on tiles the standing facility does not pollute. The second group of operators is handed over at about 104 s and can be deployed; a polluted tile refuses them like any other. The run ends with 13 counted and no errors.
- **Whole runs:** TR-27 (13 counted enemies, with its placed operators), 16-4 (17), six-star 16-4 (1 life point; Crossbowmen at 8,400 HP and 418 ATK) and CG-S-2 run to the end without errors.

`test/arkpedia-stage-16-7.test.js`:
- **Reviews:** both Commanders, both Artillery pieces and the Fortbreaker pass. A ranged Commander, a gun with no burn damage or with a skill, a Fortbreaker with no cooldown or another skill number are refused; the Mk-II is unsupported. 16-8, 16-10, 16-11 and 16-13 stay blocked.
- **Commander:** before it appears a Shieldguard and a Crossbowman hold no order; with it they do, and the Commanders do not. The Shieldguard then loses 1,500 HP to 4,000 Physical. The Commander holds one of two Miner Guerrillas and hits it for 850; the operator beside it is untouched. With two Commanders the order survives the first death and ends with the second.
- **Artillery:** two operators one tile apart are both hit by the shell (350 ATK). The area (radius 1.5, 3 s) burns each for 100 Arts at 1, 2 and 3 s after the gun is destroyed, then is gone.
- **Entering and leaving, and the order:** an ordered gun shoots the Miner Guerrilla, not the operator. Moved out after the first burn, the Miner Guerrilla burns once; another put in at 1.5 s burns once, at 2.5 s.
- **Fortbreaker:** it has 3 block weight and is not blocked by a 1-block operator. Its first volley leaves at 5.0, 5.2 and 5.4 s: 3 missiles at 560 Physical before DEF, split over the two operators. Bolts of 800 in between. The next volley, under the order, is 6 missiles, 3 on each.
- **Missile blast and holding fire:** with nothing in range it does not fire for 8 s, then fires at once when two Miner Guerrillas appear; each of the 3 missiles hits both (6 hits of 410). A 3-block operator blocks it and is struck for 800 before DEF. A 1-block operator standing on its path does not block it; it walks through.
- **Tunnel tile:** the tunnel's tile in 16-3 is closed. No route in a published stage needed that tile, so no walk around it was tested.
- **Whole runs:** 16-5 (26 counted, two tunnels), 16-6 (21), 16-7 (26, with and without the tunnel's skill) and six-star 16-5 and 16-7 (1 life point) run to the end without errors. In those runs, with the pollution standing, a gun left burning areas in 16-5, the Fortbreaker fired in 16-6, and soldiers held the order in 16-7.

`test/arkpedia-stage-16-11.test.js`:
- **Reviews:** both creatures and their α forms pass. A barrier of 100%, no answer damage, no attack speed, a skill with a cooldown are refused. Six-star 16-8, 16-12, 16-13 and 16-16 stay blocked.
- **Slug:** barrier 450, taunt 1. 1,000 Physical, Arts and true damage with no source take 450, 400 and 1,000 HP. An operator's 1,000 takes 450 and costs the operator 200 Arts. A Miner Guerrilla's first hit takes nothing (barrier 50 left) and costs it 200; the second takes 350 and breaks the barrier. After that: taunt 0, 900 from 1,000, no answer, 400 from a Miner Guerrilla.
- **An untargetable attacker:** not answered, and its 1,000 takes 900.
- **Manglerbeast:** barrier 1,000, taunt 1, attack speed 200; it holds three of four Miner Guerrillas. Fear does not take. 1,100 Physical takes 500. Three Miner Guerrilla hits take 0, 0 and 200 and break it; the Miner Guerrilla is not hurt. After that: taunt 0, attack speed 100, 1,000 from 1,100, and Fear takes.
- **In play:** an unblocked Slug hits the Miner Guerrilla it holds for 150, and that Miner Guerrilla breaks its barrier.
- **Whole runs:** 16-8 (35 counted), 16-10 (27), 16-11 (28), 16-14 (28), 16-15 (27) and the six-star 16-10 (27), 16-11 (32), 16-14 (31) and 16-15 (28) run to the end without errors. In 16-11, with its tunnel on a road tile, the stage's own Miner Guerrillas break barriers.

`test/arkpedia-stage-h16.test.js`:
- **Mk-II:** it passes the Fortbreaker's review with its two extra talents; with an object for either talent it would be refused. Its parameters equal the base one's.
- **H16-1's rule:** every enemy but the Miner Guerrilla is raised by 30% (Mk-II 45,500 HP, 1,300 ATK, 2,080 DEF; Miner Guerrilla unchanged).
- **Six-star 16-6's rule:** the Patrol Captain, named twice, is raised once.
- **Roadblock in H16-3:** every polluted road tile refuses it ("Toxic Pollution covers this tile."); one placed on a clear tile leaves the pollution as it was. The first run of this test placed one on a polluted tile: the ban only covered operators. Fixed for supplied devices.
- **Whole runs:** six-star 16-6 (21 counted), H16-1 (43; the Mk-II fires) and H16-3 (64) run to the end without errors.

`test/arkpedia-stage-16-17.test.js`:
- **Record-time setting:** accepted as 0 or 1 on the system's rule; another value, another key, a repeat, or the same on the hide rule is refused.
- **Hidden facility:** a level is accepted with one only when a wave action names its alias; a hidden tunnel is refused.
- **Switching on:** with one of 16-3's facilities made to wait, 21 tiles are polluted, its own are not, and its tile refuses a deploy; after the wave action's call, 39 are, as in the stage.
- **16-17:** 79 counted enemies and 103 Miner Guerrillas, type by type as PRTS lists them; 3 life points; it ends at 420 s by the time limit, without errors. Shieldguards and Crossbowmen walk at 0.5. Seven Rock Walls, no facility, no tunnel, nothing polluted. Six-star: 1 life point, the same end.
- **16-18:** nobody is on the field before 130 s, and with its real 10 life points none is lost by then; then Mon3tr and Radian stand on their tiles; the player's own squad cannot be used; the fixed squad's Blaze can be deployed from 136 s. 28 Miner Guerrillas, no errors.

`test/arkpedia-stage-16-12.test.js`:
- **Reviews:** both levels pass with exact claims. A lock of 100%, a Rockfall with no cooldown, a malformed tile list, a missing return branch, an extra parameter and another enemy's prefab are refused. 16-12 gives it its tiles (4,0), (7,4), (7,8); H16-2 gives (5,1), (5,10) and raises it to 234,000 HP and 1,950 ATK.
- **Form 1:** attack speed 300, move speed 1.0. 4,000 Physical, Arts and true damage take 1,850, 1,200 and 4,000. Damage with no source starts no hunt. On an operator one tile away, not blocking: its ATK, then double on the second hit and on the next swing, 3.5 s / 3 apart. On a Patrol Captain: 1,850 then 3,700. It never hits another Manglerbeast.
- **Hunt:** hurt by an operator six tiles away it goes for it, ignores a second unit that hurts it, stands within reach, and drops the hunt when the operator is withdrawn.
- **Lock, flight, return:** a 1,000,000 hit leaves it at 30,000 HP and invulnerable; the next hit takes nothing. It then loses its rage, cannot be blocked, and its route is the entry, disappear, wait, appear, and the way out. Hidden, it costs no life, is not counted as defeated, and the battle waits. 10 s later it appears at the entry in form 2 with 30,000 HP, 2,000 ATK and no invulnerability; 4,000 Physical takes 1,480.
- **Rockfall:** 10 s after it appears, on the operator that dealt it more, for 150% of its doubled ATK, with a Stun.
- **Form 2 attack:** three operators around it are hit in the same swing while one blocks it. At 59.5 s its ATK is still 2,000; after 60 s it is 1,000 and 4,000 Physical takes 3,700.
- **Timer:** left alone it flees 120 s after it appears.
- **Whole runs:** 16-12 (4 counted and 3 Miner Guerrillas, as PRTS lists), six-star 16-12 (1 life point) and H16-2 run to the end without errors. With no squad its attacks fall on the stage's Patrol Captains and Miner Guerrillas. Driven below half HP in 16-12 it goes through all three states and throws.

- **In the browser:** 16-4 opens with 0/17, 3 life points, the polluted tiles tinted and its two facilities and tunnel as markers, and plays to the end with no squad ("Defence breached"). The first run froze the view when an Army Infiltrator, drawn as a marker, attacked a Miner Guerrilla: a marker had no attack call. That is fixed (it also affected 16-3), and `test/arkpedia-renderer-actors.test.js` checks every stand-in actor against the renderer's calls. After the fix the same moment passed and the run went on.
- **In the browser, TR-27:** it opens with its three placed operators, the tunnel, the three waiting Miner Guerrillas, both walls and the facility. A real click on the tunnel's "Send out" sent the miners off; an Infiltrator fought one while the view kept moving, and the miners reached the facility and its pollution shrank. Watched to 4 of 13 enemies; no new console error.

- **In the browser, 16-6:** it opens with 0/21 and 3 life points and plays with the Fortbreaker on the field: a facility fell to the stage's own Miner Guerrillas, a soldier killed one of them, and the view kept moving to 1 of 21 with no console error in a fresh tab. Which hits were missiles could not be told on screen.

- **In the browser, 16-11:** it opens with 0/28 and no pollution. A real click on "Send out" at 15 SP sent the Miner Guerrillas out; they met two Slugs and fought them past the time a barrier breaks (about 40 s), with the Slugs' HP bars going down, the view moving and no console error in a fresh tab. The barrier itself is not shown: a marker has no barrier bar, and clicking an enemy opens no panel.

- **In the browser, H16-3:** it opens with 0/64, both tunnels, the facilities and walls, the pollution tint and the Roadblock card (x6, 5 DP). A real click to place a Roadblock on a polluted tile was refused with "Toxic Pollution covers this tile." on screen. No console error. The battle itself was not played.

- **In the browser, 16-18:** it opens with 0/13, 10 life points, an empty hand, the facility's pollution and four walls. Played from the start with no input: the stage's Miner Guerrillas brought the facility down, soldiers and miners fought, and no life was lost. After 130 s Mon3tr and Radian stood on their tiles with their art, the hand showed the fixed squad's cards, and the unit limit read 6. No console error. (The preview paused itself once when the pane lost focus.)

- **In the browser, 16-12:** it opens with 0/4 and 3 life points. Played with no squad: the boss, drawn as a marker, came on, the stage's Patrol Captains fell to it (the counter rose to 3/4), and it went after a Miner Guerrilla towards the exit, with the view moving and no console error. Its flight, form 2 and Rockfall were not watched on screen.

## Not checked

- In game.
- **The readings in the table above.**
- **CG-3 against a wiki page.** It became available because its only missing piece was the Miner Guerrilla; its own numbers were not compared.
- **Enemies attacking the Miner Guerrillas** beyond the Army Infiltrator. The Patrol Captains' and crossbowmen's shots at neutral units were built for chapter 8 and were not re-tested here.
- **TR-27's and 16-4's enemy counts against the wiki.** 13 and 17 are the levels' own counts.
- **CG-S-2 against a wiki page.** It became available because its only missing piece was the Shieldguard.
- **16-5's, 16-6's and 16-7's enemy counts against the wiki.** 26, 21 and 26 are the levels' own counts.
- **16-8's, 16-10's, 16-11's, 16-14's and 16-15's enemy counts against the wiki.**
- **16-17 and six-star 16-17 in the browser** (a 7-minute stage), **a battle fought with 16-18's squad**, and 16-18's dialogue steps, which the simulator passes over.
- **16-18's fixed squad:** that each of its ten operators is built as PRTS lists them (trust 200%, skills, order of arrival) was not compared one by one.
- **H16-1's and H16-3's enemy counts against the wiki; H16-1 and six-star 16-6 in the browser; H16-3 played in the browser.**
- **Units an operator's skill places** on a polluted tile: the ban is checked for operators and supplied devices only.
- **The boss in the browser beyond a first look** (see above), and its timings against a recording of the game.
- **H16-2 beyond a run to the end.**
- **16-14 and 16-15 beyond a run to the end.** They opened because their enemies were all built; nothing in them was looked at by hand.
- **In the browser, the fourth batch:** a shell landing, a burning area, a missile volley identified as such, a Commander, and 16-5 and 16-7.
- **The burning area is not drawn.** The shell's blast shows; the 3 s area does not.
- **A run won with a squad.** The whole-stage runs have no operators or are driven by the test.
- **In the browser, this batch:** a Shieldguard or a Crossbowman on screen (the watched runs ended before either appeared), and CG-S-2.
- **No art:** the devices and the Miner Guerrillas draw as markers, pollution as a purple tint, and a hidden enemy is not drawn differently by this work.
- **In the browser:** a deploy refused by pollution, an operator attacking a cleared facility, and a facility being destroyed were tested headless only.

## The 'Core of Stupor' (PRTS “惘核”)

`shared/arkpedia/enemy-stupor-features.js` reviews `enemy_10128_fearpj` at both levels; runtime `server/sim/content/arkpedia-enemy-stupor.js` (kind `stuporCore`). No published stage has it yet, so nothing opens with it.
- **Its attack:** a flying unit that shoots one ground unit within 1.0. Where the shot lands, every ground unit of the player's side and every Miner Guerrilla within 1.0 takes Arts damage at its ATK (700; 1,000 at level 1).
- **Fear:** each Miner Guerrilla hit is feared and disarmed with no time limit. Every 0.5 s the game checks its HP, and both end when it is full. A feared Miner Guerrilla loses 200 HP a second by its own talent, so only healing ends it.
- **Its death:** when the attack ends it dies, unless it is levitated, frozen, stunned or asleep at that moment. This costs no life.
- **Dormant talents:** the record lists M0Shield, CrazyBonus and BlockMcreep, but the prefab has no object of any of them. The shared keys give this record no barrier and no engagement, and the review refuses a prefab that carries one.
- **Tests** (`test/arkpedia-enemy-stupor.test.js`, on 16-10's map): the review and its refusals; the blast on an operator and a Miner Guerrilla, with one further away untouched; the fear's damage and its end within 0.5 s of full HP; a Core stunned as its attack ends lives and attacks again.
- **Guesses:** the death comes on the simulation step after the shot leaves, where the game waits for the end of the attack animation. A second hit on a Miner Guerrilla that is already feared changes nothing.
- **Not checked:** nothing in game or in the browser. How a feared Miner Guerrilla moves is the simulator's general Fear; in one run on 16-11 it stood still until it died. No test has a real Medic heal one to full.

## Two arenas on one map (16-16, H16-4)

Both levels are 30 columns wide, more than the simulator's board (19 rows by 21 columns). Each is two separate arenas side by side, and the game moves the camera from the first to the second when the boss changes form.
- **What the simulator does:** `shared/arkpedia/stage-relocation.js` moves the second arena above the first when the level is read. 16-16 becomes 19 rows by 13 columns (8 rows, 3 empty rows, 8 rows); H16-4 the same size (9, 1, 9). The empty columns between the arenas are dropped.
- **It is a pure translation:** every tile, route point and device goes through one function, so nothing inside an arena changes. The level's checksum is still taken from the original bytes.
- **Guards:** the rule is keyed by the level's pinned git blob; a level of another size, or with anything in the columns between the arenas, is refused. No route has places in both arenas.
- **Tests** (`test/arkpedia-stage-relocation.test.js`): each tile, route point and device of both levels lands on the same tile; the stored geometry moves the same way.
- **Seen differently from the game:** both arenas are on screen at once, one above the other, and there is no camera move.
- **The boss's own coordinates:** the area it pollutes for good goes through the same function at run time (`StageMainline16.levelBlob`), and the viewer's device rows are moved too (`relocateDevices`).
- **The camera settings:** both levels name the two plugins that move the camera. The pair is accepted for a relocated level only.

## Mantra's module (16-13)

16-13 places Mantra (Elite 2 level 90, Potential 6, skill 3 at rank 10) on a high tile inside the pollution, 15 s into the second fragment (about 42 s). She wears `uniequip_002_mantra` at stage 3. Players' operators have no modules in the simulator; only a stage's own placed operator can wear one, and only a module reviewed in `shared/arkpedia/predefined-modules.js`.
- **Source:** Global does not have Mantra yet, so the module's rows are the CN `battle_equip_table.json` and `uniequip_table.json` at the pinned CN commit (checked by git blob), with the prefabs and the buff template from the pinned CN client. `tools/arkpedia/predefined-module-source.mjs` keeps them in `data/arkpedia-predefined-module-source.json` (`cnTableSource`, `tables: 'cn'`). A CN row is refused when the Global tables have the module. Names and descriptions stay Chinese, like her operator record.
- **What it does:** +145 max HP and +87 ATK. Talent 1's numbers become ATK x1.7 Elemental damage on a palsy trigger and an 18% chance to keep the layer (x1.6 and 15% below Potential 5; without the module x1.45 and 13%). The trait scales every damage she outputs to a unit in an element burst by 1.1, whatever the element or the damage type.
- **Review:** stages 1 and 2, another module, another owner, a build below Elite 2 level 60, a changed number, a third part, a talent prefab, a filter on the element or the damage type, a named scale key, another event and a row from the Global tables are refused.
- **Runtime:** the compiled definition is part of her record (`predefined-module-record.js`, now one of two trait effects: Logos's injury or Mantra's scale). `arkpedia-mantra.js` accepts exactly this module on top of her checked source build and adds a `hit` hook for the trait. A placed operator may appear on a polluted tile.
- **Tests** (`test/arkpedia-stage-16-13.test.js`): the review and its refusals; the definition at both Potential steps; her arrival with the module's HP, ATK and talent numbers; x1.7 on a palsy trigger; x1.1 on Physical, Arts, True and Elemental damage during a Burn burst and not before or after it, not on injury, not on the burst's own hit, not for a player's Mantra; a headless run to the end.
- **Not checked:** nothing in game. Whether the game shows her tile as polluted while she stands on it.
- **Six-star 16-13:** its rule `char_attribute_add` gives `trap_271_fowstn` +10,000 max HP (30,000 to 40,000). The facility has no other HP modifier, so there is no order to decide. Only this device, this attribute, a positive whole number and the six-star mask are accepted; the earlier Turret ATK rule is unchanged. A character multiplier still does not reach the facility.
- **Two facilities never appear:** `trap_271_fowstn#11` and `#13` are switched on by actions in the hidden group `raid21`, which no rule of either variant enables, so both variants have ten facilities. [from data; not compared with the game]

## Yurodstvo (16-16, six-star 16-16, H16-4)

`enemy_1572_folchr`, PRTS 圣愚, levels 0 and 1. Review `shared/arkpedia/enemy-folchr-features.js` (`yurodstvoChecks` names every clause), runtime `server/sim/content/arkpedia-enemy-folchr.js`, kind `yurodstvo`.
- **Whole life:** cannot be blocked. Pollutes the 21 tiles around it. Every 0.5 s each Miner Guerrilla within 3 that is not waiting in a tunnel walks to it.
- **Form 1:** one shot every 4 s at a ground unit anywhere on the field, anything before a Miner Guerrilla. Each shot gives 1 SP; at 3 SP the next is Weight of the Spirit (ATK x2): a target already in a Domain is knocked out, any other gets a Domain on its tile and the four around it (attack speed -70 for everyone on it, ground or air). Cocoon of Ignorance first after 10 s, then every 20 s, when a ground unit is within 1.7: ATK x0.5 Arts to all of them, Miner Guerrillas feared until healed to full (checked every 0.2 s; the Core's holder, now `holdMinerFear`).
- **The move:** knocked out, it comes back after 0.766 s at full HP, then spends 1 s invincible. The wave is released at once; 0.99 s in it takes the route of the level branch `folchr_m2_route` (it appears in the second arena and waits 10 s), its second arena is polluted for good, and the field is cleared.
- **Form 2:** attack interval 8 s; five hits 0.25 s apart at ATK x0.7 Arts, a unit not yet hit first. Cores from the level branch `folchr_fearpj_route`, one phase a cast, looped: first after 15 s, then every 30 s (H16-4: 20 s and 50 s, which the stage sets). Chaos of Nothingness for each 20% of HP lost: ATK x1.5 Arts within 1.7.
- **Not in the retained evidence:** the two attack triggers' selectors (the preference for anything but a Miner Guerrilla), the +1 SP buff, the rebirth count and mode, and the buffs of ReviveEnd and SummonFearpj. They were read from the prefab dump when the boss was researched; the review does not re-check them.
- **Shared key:** `skill:PowerAttack` belongs to other enemies too; `enemy-wine-features.js` dispatches to this review.
- **Stage pieces:** a Hidden Tunnel a wave action switches on (16-16's two in the second arena, H16-4's one); the branch bindings (`yurodstvoBranchBindings`: a route branch and a looped sequence branch); `advanceSpawns(key, { loop })`; pollution from something other than a facility (`StageMainline16.setSource`).
- **Tests** (`test/arkpedia-stage-16-16.test.js`): the review at both levels and its refusals; three shots then the weighted one, the Domain's five tiles and -70, the knock-out in a Domain; the Cocoon's times, a Miner Guerrilla sent to the boss; the whole move on the real 16-16 (rebirth time, the field cleared, a fifth of the redeployment time, 104 polluted tiles all in the second arena, the boss on its tile for 10 s, both tunnels switched on once); five hits in 1 s, two bursts for 45% lost, Cores at 15, 45 and 75 s; all three stages to the end with PRTS's totals (50, 50, 59).
- **Seen differently from the game:** both arenas are on screen at once and there is no camera move; after the move the first arena stays on screen, empty. The Domain is not drawn. The boss is shown as a marker.
- **Not checked:** nothing in game. The stages were run without a real squad; the boss was knocked out by the test, not fought.

## Left in chapter 16

Nothing is planned: the chapter is complete but for the skipped scene below.

- 16-9: a watch-only story scene (training level, no cost, no cards, five dialogues; its Cores have 0 ATK), like 14-22, 15-2 and 15-19. Skipped by the owner's decision (2026-11-30); it would need the Emperor's Blade `enemy_3011_dyegrd` and a stage-local Miner Guerrilla.
