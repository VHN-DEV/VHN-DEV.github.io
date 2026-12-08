# Chapter 17 (main story): review

Chapter 17 turns on the Leak Source (PRTS 泄漏源, `enemy_10211_murad`): an unseen enemy that fires rays. A ray that hits an operator poisons it; a ray that hits another enemy makes that enemy do its "affected by a Leak Source" effect. Most of the chapter's enemies have such an effect, and some make or seek Leak Sources.

- **First batch:** the chapter's system, and the two Experimental Samples that only react to a Leak Source. Publishes 17-2 and its six-star variant (1,261 available; main story 518 of 564).
- **Second batch:** the Leak Source itself, the Leak Marker that makes one every 55 s, and the Xenofungus that charges a Marker. Publishes 17-3 and its six-star variant (1,263 available; main story 520 of 564).
- **Third batch:** the Stonebreaker Grass, which splits once when a Leak Source affects it. Publishes 17-4 and its six-star variant (1,265 available; main story 522 of 564).
- **Fourth batch:** Experimental Sample A-000, which flies to Leak Sources, grows twice and bursts when killed; a Leak Marker's starting SP; Leak Sources sent by a wave. Publishes 17-5, 17-6 and their six-star variants (1,269 available; main story 526 of 564). TR-28 opened with them and was then skipped by the owner's decision (2026-11-30).
- **Fifth batch:** the Three-Lives Flower, which strikes back at whoever hurts it. Publishes 17-7 and its six-star variant (1,271 available; main story 528 of 564).
- **Sixth batch:** 'Xixiga', whose next attack hits three times after a Leak Source affects it, and the supplied Roadblock. Publishes 17-8, 17-11 and their six-star variants (1,275 available; main story 532 of 564).
- **Seventh batch:** 'Lihuo', which leaves a Leak Source when it is killed. Publishes 17-9 and its six-star variant (1,277 available; main story 534 of 564).
- **Eighth batch:** 'Rusalka', which flies to the nearest Leak Source, gains ATK on it and removes it; two hidden-group rule forms. Publishes 17-10, 17-12, 17-17 and their six-star variants (1,283 available; main story 540 of 564).
- **Ninth batch:** the Crimson Stonebreaker Grass, and a hidden Leak Marker that never appears. Publishes 17-13, its six-star variant, and H17-1 to H17-3 (1,288 available; main story 542 of 564).
- **Tenth batch:** the Ursus War Sorcerer. Publishes 17-15 and its six-star variant (1,290 available; main story 544 of 564).
- **Eleventh batch:** Closure's module, which 17-14's preset Closure wears. Opens no stage: 17-14 stays blocked by her third skill (below).

## The system `env_v073_mainline17_ctrl`

Every level of the chapter names it. Its stored configuration says one thing: how a Leak Source is put on a tile (one tile, harmless, not counted as defeated), which the Sample that leaves one behind when it dies uses.
- **Review** (`shared/arkpedia/stage-mainline17.js`, `mainline17NativeReviewed`): two parts, the enemy named, one tile, harmless, uncounted, no delay, no buff. The tile must be one that can be built on (ground or high) and walked across; nothing else is asked of it. The level's rule may carry only the system's name.
- **The gate** (`mainline17Supported`): a level passes only with the enemies built so far, no device but Leak Markers (standing from the start, or hidden and named by no wave action: 17-13's second Marker never appears and the stage build leaves it out), no supplied card but the Roadblock (17-8), no branch and ordinary tiles. The level may not rewrite the Leak Source's data. A wave may send one (17-5, 17-6, TR-28): it cannot move, so it stays where its route starts, and is like any other from then on.
- **Extraction:** `tools/arkpedia/extract-stage-environments.py` now keeps the system in `data/arkpedia-environment-native-source.json`.

## The two Experimental Samples (17-2)

Review `shared/arkpedia/enemy-leak-features.js`, runtime `server/sim/content/arkpedia-enemy-leak.js`. Each has an ability the game calls `MuradPollut`; `affectedByLeakSource(b, unit)` is the one entry that runs it, and a Leak Source's ray calls it.
- **Experimental Sample F-009** `enemy_10201_muinf` and its stronger form (kind `leakHeal`): heals 20% of its max HP each time.
- **Experimental Sample R-044** `enemy_10202_mubow` and its stronger form (kind `leakArtsShot`): its next shot deals Arts damage; with that shot it is itself again and its attack interval starts over.
- **In 17-2** neither effect can happen: the level has no Leak Source and nothing that makes one. Both are ordinary enemies there.
- **Tests** (`test/arkpedia-stage-17-2.test.js`): the system's review and its refusals; the gate; both reviews at both forms and their refusals; the heal (20% each time, capped at full); one Arts shot then Physical again with a full interval; 17-2 and its six-star variant to the end with PRTS's total (28) and no effect ever run.
- **Simplification:** the game restarts R-044's attack when it changes mode; the simulator only changes the next shot's damage type.
- **Not checked:** nothing in game or in the browser.

## The Leak Marker `trap_329_rift` (PRTS 泄漏标记)

Review `shared/arkpedia/stage-mainline17-devices.js`, runtime `server/sim/content/arkpedia-stage-mainline17.js` (`StageMainline17`).
- **What it is:** an enemy-side device that cannot be hurt or selected. Its tile is fly-only: no walking unit crosses it and nothing is deployed on it.
- **Its skill:** 55 SP at 1 SP a second, from 0. When ready it asks the system for a Leak Source.
- **Spending the SP:** the skill's own trigger is a flag the Marker takes only when a Leak Source was placed. So with no tile to pick it stays full and asks again every tick. This is read from the data, not inferred.
- **The tile** (`candidateTiles`): picked with the battle's seeded draw among the tiles that can be built on and walked across and that hold no placed unit and no Leak Source. In 17-3 that is its 14 road tiles.
- **Instances:** level 1, skill level 1. A level may set its starting SP (`talent@sp`); anything else is refused when the stage is built. A negative starting SP leaves it at 0: in 17-5 the left Marker is given -15 and the right one 15, and PRTS records only the right one's 15 as having an effect. First Leak Sources there: 40 s and 55 s.

## The Leak Source `enemy_10211_murad` (PRTS 泄漏源)

Kind `leakSource`; review `leakSourceChecks` (eight named clauses) in `shared/arkpedia/enemy-leak-features.js`.
- **Body:** cannot be selected, hurt, blocked or moved; not counted; the battle does not wait for it.
- **Unseen (from the start):** every 6 s eight rays, 45 degrees apart from the left. A ray flies at speed 6 for at most 1.3 s with a 0.6 circle and stops at the first ground unit of either side. It passes summons, devices, flying units and other Leak Sources.
- **A ray on an operator:** Leak Pollution for 5 s, True damage by Manhattan distance: 200% of ATK every 1.5 s at distance 1 or less, 150% every 0.375 s at 2, 100% every 0.75 s at 3, 50% every 1.125 s at 4, 100% every 1.5 s at 5 or more. One at a time on an operator; a new one replaces it.
- **A ray on an enemy:** that enemy's "affected by a Leak Source" effect, once.
- **At 50 SP (1 SP a second):** it shows itself for good, ATK +50%, and is removed 20 s later. Shown, its rays come every 4 s (1.1 s of flight) and deal 800% of ATK as True damage at once.
- **The counter:** an operator on its tile or one of the four around it holds it. The earliest deployed one only: stunned, 800% of ATK as True damage each second, and no rays meanwhile. After 4 s every operator with a class gains 8 SP and the Leak Source is removed. If the operator leaves first, an unseen Leak Source is unseen again.
- **ATK:** 15; a stage's enemy multiplier reaches it (six-star 17-3: 16.5).
- **Following PRTS against the in-game text:** a ray's hit does not hasten the reveal (no stored data gives it SP either).
- **Simplifications and inferences:**
  - Entering a mode, its rays wait their first cooldown again (6 s unseen, 4 s shown).
  - In the last second of the counter the Leak Source is removed before that second's damage: three hits, not four.
  - A ray's circle meets an operator's own 0.25 and an enemy's own 0.1, as the prefabs have them. So an enemy standing exactly beside a Leak Source is met by one ray, an operator a knight's move away by a diagonal ray.
  - An enemy standing on a Leak Source is inside all eight rays as they start: it is affected eight times by one round (F-009 heals to full). This follows from eight separate projectiles; nothing in the data shares a hit between them.
  - While unseen it plays its skeleton's empty `Hide` clip, so with the game's art nothing is drawn; shown, it plays `Idle`. It never has an HP bar. Where the art is missing (the local preview) it is a placeholder disc all the time.
- **Not built:** (the firewall hole the counter opens is built: see the boss system below) and a card buff on the countering operator that carries no value of its own.
- **Not kept by the native view:** the counter's range `x-5` and its profession filter; both are in the prefab dump and in PRTS.

## The Xenofungus `enemy_10203_mumag` (PRTS 异种菌) and its stronger form

Kind `chargeRift`; review `xenofungusNative`.
- **Its skill:** first after 5 s, then every 10 s, only with a Leak Marker in its attack range that is not full. It links to the Marker for 15 s: 1 SP a second to it, and DEF +200% for itself meanwhile. It stands still while linked.
- **Inferences:**
  - The 10 s start when the link ends. The levels walk a Xenofungus in loops around a Marker and make the first one wait beside it, which only matters if it moves on between two links.
  - The link ends early when the Marker is gone, or full with no tile to put a Leak Source on.
  - The SP comes at each whole second of the link (15 in all).

## 17-3 and its six-star variant

- **The level:** one Leak Marker; the first Xenofungus stands beside it for 60 s. Its first Leak Source comes at 35 s (5 s, a 15 s link, 10 s, then full 5 s into the second link) instead of 55 s.
- **Tests** (`test/arkpedia-stage-17-3.test.js`, 14): the Marker's review and refusals; the system's tile rule and the gate; the Leak Source clause by clause and the Xenofungus; pollution at each distance; the Marker's 55 s, its candidate tiles, staying full with no tile, other seeds; unseen rays (first unit only, the knight's move, damage counts); enemies affected once and shielded by an operator; the reveal and the 20 s; an enemy on the Leak Source's own tile (eight times); the counter (earliest deployed, three hits, 8 SP to all, leaving early, and no Stun left on an operator who retreats or falls); the Xenofungus's link; both variants to the end with PRTS's 24 enemies.
- **Looked at in the browser:** the Marker and its panel, the Xenofungus beside it, the Marker's SP going back to 0 when its first Leak Source was placed, no console error. Not seen there: rays, pollution, the counter, the shown mode.
- **Not checked:** nothing in game. Open owner checks: whether a Xenofungus's 10 s run from the end of its link, and whether the counter's last second deals damage.

## The Stonebreaker Grass `enemy_10204_mudia` (PRTS 破石草) and 17-4

Kind `leakSplit`; review `splitterNative`; clocks in `data/arkpedia-leak-animations.json` (`tools/arkpedia/leak-animations.mjs`, from the art bundle `refs/arts/enm_art_26.ab`).
- **What it does:** the first time a Leak Source affects it, it stops whatever it was doing and casts for 2 s. At 1.17 s one copy of itself appears within half a tile of it, on its own route. The copy and then the original are marked: neither splits again.
- **Counting:** the copy is counted like a wave's enemy, so the stage's total grows by one for each split. 17-4 starts at PRTS's 31.
- **Inferences:**
  - A cast cut short before its event (a Stun) leaves it unmarked, so the next Leak Source can split it. A stunned one does not start.
  - The half tile is taken around where it stands; PRTS says around its tile's centre.
- **The stronger form `enemy_10204_mudia_2` (Crimson Stonebreaker Grass, ninth batch):** reviewed under the same rule. Its prefab uses the same template, whose summon names the base enemy, so by the data its copy is a plain Stonebreaker Grass. PRTS's text says the copy is a Crimson one. The data is followed. **Open owner check:** which one appears in game (17-13 has 66 of them).
- **Not kept by the native view:** the two components that attach the split to the cast's event and mark the cast as running; both are in the prefab dump.
- **17-4:** three plants of a hidden group never come (no rule switches the group on); PRTS counts 7, as here.
- **Tests** (`test/arkpedia-stage-17-4.test.js`, 5): the review and its refusals; the split (time, place, count, marks, once only); a cast cut short, and a death before the event; a real ray; both variants to the end.
- **Not checked:** nothing in game or in the browser.

## Experimental Sample A-000 `enemy_10205_mufly` (PRTS 实验样本A-000) and its stronger form

Kind `leakSeeker`; review `seekerNative`; clocks in `data/arkpedia-leak-animations.json`. Its skill key `skill:Charge` is shared with the R-series engineers and Commander Ulšulah: `enemy-features.js` dispatches to this review.
- **What it is:** a flyer that never attacks, in three forms.
- **Seeking (first and second form):** every second it looks for the nearest Leak Source it has not marked and flies straight to it, leaving its route. With none, it keeps to its route.
- **Growing:** a Leak Source within 0.25 of it is marked. The first time in each form, it stops and casts for 1 s; at 0.67 s it is in the next form. So it grows twice at most; in its third form it only follows its route.
- **A growth cut short is lost for good** (PRTS): it still seeks and marks, but stays as it is. A Stun does not cut the cast (the data makes it immune while casting); Freeze, Sleep or being moved do.
- **Bursting:** killed and not silenced, it deals 100% / 200% / 300% of its ATK (by form) as Physical damage 1 s later to the players' ground units within 1.25 of where it fell. Leaving through the exit is not being killed.
- **Simplifications and inferences:**
  - Its way to a Leak Source is put in front of its own route as one more leg; a wait it left keeps what remained of it.
  - "Within 0.25" is measured to the Leak Source's own 0.1 circle, and the burst's 1.25 to an operator's own 0.25.
  - Which effects besides Stun cut the cast is my reading; the data only says Stun does not.
- **Not kept by the native view:** the selectors that pick the nearest unmarked Leak Source; they are in the prefab dump.

## 17-5, 17-6 and TR-28 (skipped)

- **17-5:** PRTS's 18 enemies (20 with the six-star group); one Leak Source sent by the first wave, two Markers.
- **17-6:** PRTS's 30; one Leak Source sent by the first wave, one Marker.
- **TR-28:** skipped by the owner's decision (2026-11-30), like the watch-only scenes: a scripted lesson whose waves place its own operators. The gate refuses any chapter 17 level with such a wave action. It had run correctly (PRTS's 9 enemies and 15 Life Points).
- **Tests** (`test/arkpedia-stage-17-5.test.js`, 8): two Samples on one route; TR-28 blocked; the review of both forms and its refusals; a Marker's starting SP and a wave's Leak Source; seeking, both growths and the return to its route; the burst by form, silenced, and on leaving; a growth cut short; all four levels to the end.
- **Not checked:** nothing in game or in the browser.

## The Three-Lives Flower `enemy_10206_muveg` (PRTS 三生花), its stronger form, and 17-7

Kind `leakThorns`; review `thornNative`. Its talent name `MuradPollut` is the key F-009 also uses: the one entry `talent:MuradPollut` reviews each by its own record.
- **Its attack:** the blow deals nothing; 0.7 s later the target takes its ATK as Physical damage. A target that has left the field by then takes nothing.
- **Hurt by a unit of the players' side:** that unit takes 350 Physical damage with no source (450 from the stronger form).
- **For 5 s after a Leak Source affects it** (affected again, the 5 s start over): instead, up to five of the players' units within 1.0 of the one that hurt it take 550 each (650).
- **Simplifications and inferences:**
  - It answers every hit that deals damage, not only attacks; the data's trigger is "takes damage".
  - Damage with no source, and damage from another enemy, gets no answer (there is no one to answer).
  - The five are the nearest to the one that hurt it; the data only gives the limit.
- **17-7:** PRTS's 28 enemies; its hidden groups never come.
- **Tests** (`test/arkpedia-stage-17-7.test.js`, 5): the review of both forms and its refusals, with F-009 still reviewed under the shared name; the late hit; the answer to one unit; the area answer, its 1.0 radius and its 5 s; both variants to the end.
- **Not checked:** nothing in game or in the browser.

## 'Xixiga' `enemy_10207_mubrut` (PRTS “希希加”), its stronger form, 17-8 and 17-11

Kind `leakTripleHit`; review `tripleHitterNative`; clocks in `data/arkpedia-leak-animations.json`. It has no talent or skill of its own in the data, so the feature is keyed by its handbook line, like R-044's.
- **What it does:** after a Leak Source affects it, its next attack hits three times: the second 0.43 s and the third 0.83 s after the first. When that attack ends (1.37 s after the first hit) it is itself again and its 6 s interval starts over in full.
- **Simplifications and inferences:**
  - The two later hits land on what the first was aimed at. They are lost if that target has left, or if it cannot act then.
  - A second Leak Source before the attack changes nothing more.
- **The Roadblock (17-8 supplies five):** a Leak Source is never put on a tile holding a placed device, no ray stops at one, and it cannot hold a Leak Source.
- **17-8:** PRTS's 40 enemies; its Marker starts at 20 SP (PRTS). The six-star variant bans Defenders.
- **17-11:** PRTS's 50 enemies (and one more for each split); two Markers. It opened with this batch because all its enemies are now built.
- **Tests** (`test/arkpedia-stage-17-8.test.js`, 5): the review of both forms and its refusals; the three hits, their times and the interval after; the later hits lost; the card gate, the Marker's 20 SP and a device's tile; all four levels to the end.
- **Not checked:** nothing in game or in the browser.

## 'Lihuo' `enemy_10208_mucow` (PRTS “里霍”), its stronger form, and 17-9

Kind `leakOnDeath`; review `leakMakerNative`. "More likely to be attacked" is its taunt level of 1, which the engine already uses.
- **What it does:** killed, it has the chapter's system put one Leak Source on its tile or one of the eight around it, by the system's own rule (a tile that can be built on and walked across, holding no placed unit and no Leak Source). With no such tile nothing appears. Leaving through the exit is not being killed.
- **`StageMainline17.summonLeakSources(tiles, count)`** is the system's summon limited to given tiles; 17-9 has no Leak Marker, and the runtime is there because the level names the system.
- **17-9:** PRTS's 22 enemies (23 with the six-star group), and one Leak Source sent by the first wave. Its top entrance leads over Active Originium, which the simulator already had: the slow 'Lihuo' (75,000 HP) takes its damage all the way and some fall without anyone deployed, each leaving a Leak Source. That is the engine's existing Originium rule, not something of this batch.
- **Tests** (`test/arkpedia-stage-17-9.test.js`, 4): the review of both forms and its refusals; the Leak Source among the four free tiles around (4,5) over eight seeds, none on leaving; occupied tiles passed over and none when none is free; both variants to the end.
- **Not checked:** nothing in game or in the browser. Worth the owner's eye: whether a 'Lihuo' really dies to the Active Originium on its own in 17-9.

## 'Rusalka' `enemy_10209_mubag` (PRTS “鲁塞尔卡”), its stronger form, 17-10, 17-12 and 17-17

Kind `leakDrinker`; review `leakDrinkerNative`.
- **What it is:** a flyer that never attacks. Every second it deals its ATK as Arts damage to every unit of the players' side within 1.6 of it.
- **Seeking:** every second it looks for the nearest Leak Source and flies to it; with none it keeps to its route. Unlike A-000 it does not mark them: it returns to Leak Sources for as long as there are any.
- **Its skill (every 15 s, the first at once), only on a Leak Source (within 0.25):** it stays 11 s. Each second of the first 10.5 s it gains ATK +7% for good (40 times at most) if that Leak Source is still there; if it is gone the skill ends there. At 10.5 s the Leak Source is removed.
- **Simplifications and inferences:**
  - The 15 s run from the start of the skill (the engine's rule for timed casts; nothing in the levels says otherwise here, unlike the Xenofungus).
  - On a Leak Source with its skill not ready it stays where it is.
  - A Stun or a Silence ends the skill and a silenced one does not start it (the data marks the skill as an ordinary one, unlike A-000's growth); its ATK stays. Its aura is a buff of its own and goes on through both.
- **Not kept by the native view:** the component that attaches the 10.5 s gain to the skill, and the selectors.
- **Undefended runs are long:** several 'Rusalka' shuttle between the Leak Sources two Markers keep making. Six-star 17-17 with nobody deployed took between 900 s and 3,540 s over two seeds. This follows from the rules above; it is not a stall.
- **Two rule forms** (`shared/arkpedia/stage-rules.js`):
  - 17-10 puts a name tag (`rune_alias`) on the hidden-group rule of its normal difficulty; it is dropped there as on six-star rules.
  - Six-star 17-17 switches a group off (`level_hidden_group_disable`): an active one keeps the group out whatever switches it on. Only that six-star form is taken; the challenge modes and other levels that name the rule stay refused.
- **Totals:** PRTS's 29 for 17-10, 38 for 17-12, 60 for 17-17. PRTS gives no six-star counts: the 30 for six-star 17-10 (one more 'Rusalka') and 58 for six-star 17-17 (another group) are the simulator's own reading of the level's groups, where a normal-difficulty rule does not apply in six-star.
- **Tests** (`test/arkpedia-stage-17-10.test.js`, 7): Silence and Stun on the skill; the review of both forms and its refusals; the aura; the skill's times, stacks, removal and cooldown; the skill cut short and the limit of 40; the hidden groups by difficulty; all six levels to the end.
- **Not checked:** nothing in game or in the browser. Open owner checks: whether its 15 s run from the start of its skill, and the six-star counts above.

## 17-13 and the hard levels H17-1 to H17-3

- **17-13:** PRTS's 72 enemies, 66 of them Crimson Stonebreaker Grass; one more plain one, and one more in the total, for each split.
- **H17-1, H17-2, H17-3:** they opened with this batch because every enemy in them is now built. PRTS's 102, 59 and 50 enemies and each enemy's count match. H17-3's five Markers start at 5 / 15 / 25 / 15 / 5 SP, as PRTS says; H17-2's Marker is given -15, which changes nothing.
- **Tests** (`test/arkpedia-stage-17-13.test.js`, 3): the stronger form's review and its plain copy in a battle; the hidden Marker in the gate and in 17-13; all five levels to the end.
- **Not checked:** nothing in game or in the browser.

## The Ursus War Sorcerer `enemy_10210_muwiz` (PRTS 乌萨斯战争术师) and 17-15

Kind `warSorcerer`; review `warSorcererNative`; clocks in `data/arkpedia-leak-animations.json`. Its stronger record `enemy_10210_muwiz_2` is another, scripted enemy (17-16) and is not reviewed.
- **Its attack:** a shot (speed 8); where it lands, its target and everyone of the players' side within 1.0 of the target take its ATK as Arts damage.
- **The War Shield (on from the start):** every Physical or Arts hit that would land for less than 1200 is cancelled. A hit of 1200 or more lands and switches the shield off. While it is on: DEF +20%, RES -20. True damage is not affected either way.
- **A Leak Source** renews a shield that is off: it stops and casts (1.73 s), and the shield is on again at 0.53 s.
- **Its lock (first after 15 s, then every 15 s):** on a ground unit of the players' side in its attack range (2.8), blocked or not, for 7 s. Each second it deals 40% of its ATK as Arts damage; when that dealt damage it takes up to 50 ATK from the target and adds it to its own. The target always keeps 1 ATK; it takes 2050 in all at most, and at that limit it no longer locks.
- **Simplifications and inferences:**
  - The amount compared with 1200 is the damage after DEF and RES, as it would land.
  - The renewed shield is on at the cast's event (the data's "run on event"); PRTS words it as "when the skill ends".
  - It never casts the renewal by itself: PRTS gives that skill no cooldown of its own, though its record has numbers.
  - The lock's 15 s run from its end, like the Xenofungus's link (the same kind of cast).
  - What it stole stays its own until it falls, then goes back; a target that leaves the field has its ATK back.
- **Not kept by the native view:** the component that attaches the theft to the lock; its template is.
- **17-15:** PRTS's 38 enemies with each enemy's count, and one more for each split.
- **Tests** (`test/arkpedia-stage-17-15.test.js`, 6): the review and its refusals; the shield's threshold, breaking hit and stats; the renewal; the splash and the lock with its thefts and their return; the 1 ATK left and the limit; both variants to the end.
- **Not checked:** nothing in game or in the browser.

## 17-14: Closure's module, and why the level stays blocked

17-14 places Closure (Elite 2 level 90, third skill at rank 10) wearing her module TAC-X `uniequip_002_closur` at stage 3, and bans the player's own Closure.
- **The module is reviewed** (`closureModuleReviewed` in `shared/arkpedia/predefined-modules.js`; CN tables, like Mantra's; source in `data/arkpedia-predefined-module-source.json`):
  - Attributes: +180 max HP, +30 ATK, +25 DEF.
  - Trait: damage one of her reinforcements takes from a unit it is blocking is scaled by 0.85, whatever its type. Her reinforcements are the command center and the units it marks.
  - Second talent: the deploy-cost floor is -5 (-6 from Potential 3) instead of -3 (-4), and Rhodes Island operators gain ATK +8% instead of +4%.
- **Her runtime takes it** for a stage's preset only (`arkpedia-closur-point.js`, `arkpedia-closur-roster.js`); a player's Closure has no module.
- **Why 17-14 is still blocked:** her third skill slows what it hits, and the simulator allows that skill only in stages where every enemy has no ability of its own (`shared/arkpedia/closur-enemy-compatibility.js`, an earlier safeguard: enemy ability clocks under her slow are not reviewed). Every chapter 17 enemy has abilities. The stage build now refuses such a level by name instead of offering a stage that could not be started.
- **To open it:** review how her slow acts on each chapter 17 ability's clock, and widen that safeguard. That is a change to a published operator's rule, so it is left for the owner to decide.
- **Tests** (`test/arkpedia-closure-module.test.js`, 4): the review and its refusals; the definition and record; in a battle the floor, the ATK and the scaled damage; 17-14's blocker.

## The boss system `env_v073_mainline17_boss_ctrl`, the firewall, and AMa-10 `enemy_1590_muama` (PRTS AMa-10)

Built first, on its own; H17-4 opens with the two copies (next section).

- **Sources:** the system's component in `data/arkpedia-environment-native-source.json` (`extract-stage-environments.py`), the boss's prefab, templates and three projectiles in `data/arkpedia-enemy-native-abilities.json`, its clip lengths in `data/arkpedia-leak-animations.json`, its record, and PRTS (AMa-10).
- **Review:** `shared/arkpedia/stage-mainline17-boss.js` (`mainline17BossNativeReviewed`: for AMa-10 and the twins a wall on the 8 tiles around them, a hole of 5 s that takes 3 strikes) and `shared/arkpedia/enemy-firewall-features.js` (`ama10Checks`: record, body, same-target ATK, wall, line attacks, blink, clocks). `talent:DamageResistance` carries kind `firewallBoss` (wrappers 3). `skill:Blink` is also 'Awaken''s key: `enemy-features.js` sends each record to its own review, claim and ability.
- **The rule** is read only in H17-4's form (`key` and the boss UI plug-in, nothing else); 17-18's form, with arenas and a camera, is refused. A boss rule without the chapter's system is refused.
- **The wall** (`StageMainline17`): its own tile and the 8 around it take no operator (an operator already there stays; breaking sides never frees its own tile); Physical or Arts damage with a source standing beyond a side that still stands is cut to 10% (`damageFinal`); True damage and damage no one deals are not.
- **The hole:** only a Leak Source the players removed by holding it opens one, on the nearest side that still stands, for 5 s. Three strikes break that side: its 3 tiles take operators again and damage through it is whole. Left alone it closes and the strikes are lost.
- **In the client** the boss can be selected where it stands and its button strikes the hole (the game has the player tap the hole itself; PRTS notes the level's auto-deploy needs a person for this). Its panel shows the wall's standing tiles. `stageMainline17.autoBreak` breaks a hole as it opens; nothing sets it. **Checked in the browser on H17-4:** Fang held the first Leak Source, the hole opened on the left side, three clicks broke it and its three tiles took operators again. The boss has no art of its own in the client: it is drawn as a device's disc.
- **AMa-10:** cannot move. Arts attack; each attack on the target of the one before adds 100 ATK, 4 times at most. Rows at 40 s then every 40 s, columns at 20 s then every 40 s: with a ground unit in its three rows (columns), three shots toward that unit's side, speed 10, the first ground unit each passes: ATK as Physical damage, Stun for 8 s (10 s) and 120 True damage each second. Blink at 30 s then every 60 s: 2 s, then to its next checkpoint, then 1.5 s, protected for all 3.5 s (PRTS 闪现保护: invincible, unblockable, not to be moved); 0.1 s after it lands its wall is whole again around it. With no checkpoint left it stays.
- **Inferences and simplifications, for the owner to check in the game:**
  - The first attack on a target is a plain one (the class is code; PRTS says "each attack").
  - From an exact diagonal a strike crosses two sides: it is cut while either stands.
  - A second countered Leak Source replaces an open hole and its strikes.
  - **A boss whose last checkpoint is its route's end leaves from there when that blink is over, and costs its Life Points.** Confirmed by the owner (2026-12-01). H17-4 and 17-18 both put the last checkpoint of every boss on the end tile (AMa-10 leaves at 323.5 s in H17-4 if never killed).
  - The blink buff's 5 s immunity to being made unblockable (flag 3) is not modelled.
  - The Stun is the engine's status and the True damage always runs its full time, even on a unit that refuses or shortens the Stun.
- **Tests** (`test/arkpedia-firewall-boss.test.js`, 9).

## The AMa-10 copies `enemy_1591_mutwin` / `enemy_1591_mutwin_2` (PRTS AMa-10异构体) and H17-4

- **Review:** the same clauses as AMa-10 under the copies' keys (Physical attack, their own projectiles and buff keys) plus `twin`: mode 1 `FakeDeath` without attack or skill, its mark on the other copy by name, the heal template, the mark template, the one common ability (the bind), and for the first copy the camera buff. `talent:Reborn` is the shared rebirth key: for a copy it defers to this review and gives no rebirth of its own. Claims: wrappers 3, active 1.
- **Fake death:** knocked out (any number of times) it stands 0.1 s later with 2% HP: invincible, unblockable, no attack, no skill, HP bar hidden; its wall and its same-target ATK stay. If the other copy stood (not itself knocked out) at that moment, it heals 4% of its max HP each second and rises at 100% (25 s). If the other copy is knocked out or leaves meanwhile it is killed at once; with no copy standing when it lay down it is killed at its first second. So both must be knocked out within 25 s of each other.
- **Inferences:** its skills' clocks run on while it lies; statuses from the players are cleared when it falls (as in every rebirth here).
- **Not built:** `enemy_mutwin_move_camera` (the first copy gone: the view moves and the level's branch `boss` comes). H17-4 has neither; 17-18 has both and stays blocked.
- **H17-4** (`hard_17-04`, 44 enemies, 3 Life Points, all three bosses): AMa-10 100000 HP, the copies 60000, all 700 ATK, then the level's 130%; rows and columns every 35 s from 35 s, blink every 40 s from 40 s. The level writes the Blink skill without a blackboard: `applyStageEnemyBlackboard` now takes that for a skill that has none in the database. Published (1,291 available).
- **Checks against PRTS:** 44 enemies; with every boss knocked out as early as the rules allow the battle ends at 399 s, PRTS's shortest time of 6:39.
- **Tests** (`test/arkpedia-stage-h17-4.test.js`, 6).

## 17-18's own rules (opens nothing yet)

17-18 (level `main_17-17`) adds four things to the chapter's rules. They are built; the stage stays closed until its last boss is.

- **Four enemies under a second id** (`shared/arkpedia/enemy-renamed.js`): `enemy_10201_muinf_2_a`, `enemy_10203_mumag_2_a`, `enemy_10204_mudia_2_a`, `enemy_10207_mubrut_2_a`. Each is the level's own definition of a chapter 17 enemy: the same prefab, another name and text (they name the "Fever's source"), the level's stats, and off the defeated count. The definition may restate the prefab's talents and skills or leave them out; any change is refused, and so is any other id. Only `enemy_10204_mudia_2_a` has other stats (6,000 HP and 1,300 DEF against 5,000 and 1,700).
  - **Inference:** a definition that leaves the skills out (`enemy_10204_mudia_2_a`) still has the prefab's split. Its text says it splits.
- **Two areas** (the leak rule's `boundary_*_0` and `boundary_*_1`: rows 0 to 7 and 9 to 16). Leak Sources are put on the first until the view moves, then on the second.
  - **Confirmed by the owner (2026-12-01):** when the view moves, every operator and summon of the players' side is withdrawn. Built with it, from the name of the game's node `Mainline17MoveCameraWithWithdraw`: no DP back, the ordinary redeployment time, and only the area in view can be deployed on (still inferences). Enemies stay where they are: one still walking on the first area then has nothing in its way (each costs 1 of the 3 Life Points).
  - **Inference:** the limit holds for every Leak Source the system places, a 'Lihuo''s too.
- **The view's move** (the boss rule's form with `camera_plugin_name`, `ui_plugin_name` and `story`; `enemy_mutwin_move_camera`): when `enemy_1591_mutwin` is gone for good, killed or through the exit, the level's branch `boss` starts. The other Isomer opens nothing. The board here shows both areas, so nothing moves on screen; the story is not played. The node's 2.5 s (the view's travel) delays nothing here: the branch starts at once. The Isomers' `DamageResistance.boss_room` is accepted only as `(0,10,0)` and read by nothing.
- **A boss that leaves through the exit takes its wall with it.** Before this the tiles around the exit stayed closed to deployment after H17-4's bosses left.
- **Tests:** `test/arkpedia-stage-17-18-rules.test.js`.

## The last boss `enemy_1593_musnake` (PRTS “终始”) and 17-18

- **Review:** `shared/arkpedia/enemy-last-boss-features.js` (`lastBossChecks`: nine clauses against the prefab, its templates and its record). Runtime: `server/sim/content/arkpedia-enemy-last-boss.js` (kind `lastBoss`). Its wall and holes: `arkpedia-stage-mainline17.js`.
- **Body:** a giant, hit anywhere on a rectangle 7 wide and 4 high centred on it (the prefab's collider; PRTS the same). It cannot move and does not attack. In 17-18 it stands on (14, 5): none of the tiles under it can be deployed on.
- **Firewall:** the same rectangle. Physical or Arts damage from a source is cut to 10% while the side its line to the boss comes in through stands.
  - 0.5 s after it comes in, holes open on the left, right and bottom sides for 5 s, three strikes each. The data says "all walls"; PRTS lists these three, and nothing can stand above it.
  - Later, a Leak Source held by the players opens one hole on the nearest side that still stands, as for AMa-10.
- **The hole above it:**
  - Every 0.1 s: once it has lost more than 20% of its max HP since the mark, a hole opens above it for 10 s (10 strikes), and it is invincible and starts no skill meanwhile. Broken: it takes 5% of its max HP as True damage and does nothing for 7 s (a cast under way is cut short). Not broken: it heals 20% of its max HP.
  - A fatal hit does not kill it: it stays at 1 HP, invincible, and 0.5 s later a hole opens above it that stays (15 strikes). Broken, it is killed and the current wave is skipped.
- **Flood** (first after 15 s, then every 25 s; the cast is 6 s and the shots leave at 2.47 s): one shot down every column but the board's two outermost, from the top row; the first ground unit of the players' side it meets is stunned for 10 s and takes 300 True damage a second for 10 s. No damage on the hit. Silence does not stop it, and it cannot be stunned while it casts.
  - PRTS gives 40 s and 40 s for this skill; the record says 15 and 25 and the level changes neither, so the record stands.
- **Countdown:** 999 s after it comes in it leaves and 50 Life Points are lost (the level has 3). Shown on its panel.
- **In the browser:** select it by any tile of its body; its panel has one button, which strikes the hole above it first, then the oldest hole on a side. Clicked through in the preview: the three entrance holes, the 10-strike hole and the last 15-strike hole.
- **17-18:** three waves (AMa-10; the two Isomers; the second area's enemies) and the branch. 23 enemies count (PRTS 23); with the first three bosses killed at once the waves start at 0, 95 and 154 s and are through at 209 s (PRTS's shortest time, 3:29). Left alone, AMa-10 leaves at 456.5 s and the first Isomer at 660 s, which loses the level. 1,292 stages available; main story 545 of 564.
- **Inferences and simplifications, for the owner to check in the game:**
  - The mark is the HP it had when a check passed (at first, the HP it came in with). After a heal the next hole needs more than 20% below that mark.
  - A flood shot runs the whole column, through both areas. With the withdrawal above nothing of the players' side is left on the first area, so this changes nothing in 17-18.
  - Its flood's clock runs on while a hole is open above it and while it is injured; the check for the next hole runs while it is injured too.
  - Killed in the last wave, nothing left on the field holds the battle: it ends there (the game plays the level's story). Killed in an earlier wave, that wave is skipped and the next one comes.
  - It is drawn as a plain disc, with its body's tiles marked when selected: it has no art in the client here.
- **Tests:** `test/arkpedia-stage-17-18.test.js` (11).

## Left in chapter 17

17-14 (see above) and 17-16, both waiting on the owner. PRTS lists stages beyond 17-18 that the stage data here does not have yet.
