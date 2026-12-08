# The ink event's printing (TA stages): stamps, characters, the Ridge, the Writing Knife and its cards, nine enemies

The first part of the ink event (PRTS 辞岁行, stages TA, client id `act49side`): the printing system `env_037_act49side_print_manager`, the character tiles `tile_character` / `tile_characterf` (PRTS 字格) with the characters Wealth (`Fortune`, PRTS 财), Soldier (`Camp`, PRTS 兵), Stamp (`Trigger`, PRTS 印), Food (`Food`, PRTS 食) and Highland (`Highland`, PRTS 山) with its Ridge `trap_285_tjggt` (PRTS 山脊), and the enemies 操戈 `enemy_10164_tjgxb`, 挽弓 `enemy_10165_tjggb`, 拔山 `enemy_10166_tjgdlb`, 挟潮 `enemy_10167_tjgsfj` and the friendly 饷事 `enemy_3012_tjgcb` and 炊事 `enemy_3013_tjglb`.

- **Review:** `shared/arkpedia/stage-ink.js` (`inkNativeReviewed`, `compileInkRule`, `inkSupported`), `shared/arkpedia/stage-ink-ridge.js` (`ridgeChecks`, `ridgeDefinition`, compiled into the device runtime), `shared/arkpedia/stage-ink-cards.js` (`knifeChecks`, `cardChecks`; the stage compiler writes the Knife and the cards into the stage's tokens) and `shared/arkpedia/enemy-ink-features.js` (one native check for each enemy). Runtime: `server/sim/content/arkpedia-stage-ink.js` (`b.stageInk`) and `server/sim/content/arkpedia-enemy-ink.js`.
- **Sources:** the pinned client system, prefabs, templates and records; the attack clip's events (`tools/arkpedia/ink-animations.mjs`); PRTS's pages for the event, the tile, the units, and the levels' own pages (TA-2, TA-3, TA-5, TA-6, TA-EX-1, TA-TR-1), whose "special terrain" section states the print's rules. The system's rules are compiled code, so they are read from PRTS and marked `[PRTS]` in the code.
- **Opens:** TA-1, TA-2, TA-3, TA-6, TA-9, TA-EX-1 to TA-EX-3 with their Challenges, TA-EX-4, TA-EX-5, TA-MO-1, TA-S-1 and TA-S-3 with their Challenges, and TA-S-2 (1,357 available). What is left of the event waits for its bosses (霜劫 and its master, 执白者's 断, Sui) or for a Challenge rule of its own. Every other TA level waits for a character, card or enemy that is not built yet.

## What it does

- **Character tile:** low ground, melee units only, everything walks over it. The level writes a character on it, or none.
- **The stamps:** the system gains 1 SP a second from the level's starting SP (TA-1: 35 of 40, so 5 s, then every 40 s). Full, the stamps drop on every character tile: a unit of the players' side standing on one takes 1,000 True damage, a neutral or enemy unit 3,000.
- **Print:** 0.3 s later each tile's character takes effect, bottom row first, then leftmost column (row 0 is the bottom row, as in the game's own numbering).
  - **Wealth:** one 饷事 appears on the tile. It is friendly (a neutral unit), attacks nothing, walks to the objective and gives 7 DP there. It costs no Life Point and is not counted.
  - **Soldier:** two of the level's 操戈 for each tile. All Soldier tiles of the field summon in one line, tile by tile, 0.3 s between each soldier. They walk to the objective as enemies, are not counted among the level's enemies, and each costs a Life Point if it gets through.
  - **Stamp (the Trigger character):** being printed does nothing. It has its own clock, one for the whole field (5 of 10 SP at the start, 1 SP a second). Full, it waits; once a unit that is no device stands on a Stamp tile, the print's SP is filled: the stamps drop at once, and both clocks start again.
  - **Food:** one 炊事 appears on the tile. It is friendly (a neutral unit), attacks nothing and walks to the objective. The first operator within 1.0 of it gains 20 SP (any kind of skill; a full skill gains nothing) and the 炊事 is gone. It costs no Life Point and is not counted.
  - **Highland:** a Ridge is put on the tile: a device of the players' side with 4,000 HP, 200 DEF and block 5 that closes the way, so enemies must break it. Enemies' ranged attacks do not pick it, it cannot be healed, and stun, freeze, levitate and sleep do nothing to it. A ranged operator can be deployed on top: it is on high ground there and blocks nothing; when the Ridge goes, that operator dies. While the Ridge stands, its tile is no character tile: the stamps do not fall on it, nothing is printed there, and it joins no patch. When the Ridge is gone the tile is a Highland tile again and the next print puts a new Ridge.
  - **Friend (the Anchor character, PRTS 友):** the operator on a ground tile who is nearest to the tile is deployed anew on it: moved there with its HP, buffs and skill, as a new deployment. An operator on high ground or on a Ridge is never taken. The character stays on the tile, so the moved operator now stops that patch's print.
- **What stops a print:** an operator (or summon) of the players' side, or a 拔山, standing on a character tile stops that tile and every character tile joined to it (up, down, left, right) from being printed. The damage still falls.
- **操戈:** another ground enemy (normal or elite, never a 操戈) within 0.8 with fewer than 3 layers gets one layer, and the 操戈 dies. A layer is 30% of the giver's ATK, 100% of its DEF and 100% of its RES; each further layer repeats the first one's numbers.
- **挽弓:** three shots an attack, at the clip's three events (0.733, 0.767 and 0.8 s of 1.167 s). At equal taunt it picks a unit standing on a character tile first.
- **拔山:** takes 40% of the stamp's damage, and stops prints as above.
- **挟潮:** checks once a second. Standing on an empty character tile it stops and casts (1.167 s); at the clip's event (0.667 s) the tile, if still empty, becomes a Soldier tile. It writes once in its life.
- **炊事:** see Food.
- **Writing Knife** (`trap_286_tjgsd`, PRTS 书刀; 20 DP, one in the hand): it is put on a character tile, also one with a Ridge. After 1 s it leaves, and in this order: a Ridge on its tile is broken (the operator on that Ridge dies with it); then the tile's character, if it has one, is taken: the tile is empty and the character is in the hand as its card. While a character is held the Knife cannot be used. With nothing to take it just comes back. It can be used again 5 s after it left.
- **Character cards** (`trap_289_zicai` Wealth, `trap_290_zishi` Food, `trap_291_zibin` Soldier, `trap_292_zishan` Mountain, `trap_294_ziyou` Friend, `trap_295_ziyin` Stamp; 0 DP): a card is put on an empty character tile and writes its character there at once. After 0.5 s it leaves and the Knife is back in the hand.
- **Special character tiles** (`tile_characterf`): the Knife and the cards go on them; an operator does not. They are stamped and printed like the others.
- **In the client:** the card strip shows the Knife, and a character's card while it is held; the note under the counters reads "holding Wealth". The Knife is a white mark on its tile for its second, a card a black one. "Mountain" is the game's English name for the Highland character.
- **扶潮** (`enemy_10173_tjgbsf`): 挟潮's twin. It writes the Friend character, and not on a special character tile.
- **云中墨贼** (`enemy_10169_tjgtsz`): a flying enemy. It checks once a second; over a tile with a character (any but 鱼 and 占) it casts for 5 s. At 3.5 s the tile, if it still has such a character, is emptied. When the cast ends after a taking, its Movement Speed is x0.4 for good and it takes nothing more. A cast that found the character gone leaves it its speed and its chance.
- **浪里玄条** (`enemy_10168_tjgly`): as a beast it walks and fights like any blocked-attack enemy. Each time it steps onto an empty character tile, unless it is in a dive cooldown, the tile becomes 占 and it dives (0.267 s); then the tile is 鱼 and it is in its character form on the tile's centre: nothing hurts, blocks or moves it. Every 4 s it goes one tile on towards its next checkpoint: a tile next to it, an empty character tile or plain ground, the shortest way first, then a character tile before plain ground, then left, right, down, up. The tile it leaves is empty again. Onto plain ground it surfaces (0.567 s) and cannot dive for 1 s. **Printed out:** a 鱼 tile that is printed (so no operator on its patch) throws the fish out: it surfaces, is stunned 10 s, and cannot dive for 40 s. **The Knife** on a 鱼 tile kills the fish and empties the tile; the Knife comes back with nothing in the hand. Neither 鱼 nor 占 can be taken, written over or stolen.
- **Not built yet:** the bosses of the event. A level with any of them stays closed (`inkSupported`).

## Inferences, for the owner to check in the game

- What a character summons appears on that tile and walks to the nearest objective.
- The characters take effect 0.3 s after the stamps, if nothing stops them at that later moment.
- A 饷事 does not stop a print, and it sets a Stamp tile off like any other unit.
- The Stamp tile's clock stops at full and waits for a unit.
- 挟潮 neither moves nor attacks while it writes.
- Each of 挽弓's shots lands as it is released (the projectile flies 10 tiles a second over at most its 1.9 range).
- A 操戈 that a Soldier tile summons gives its layer like any other.
- The print puts the Ridge at its level 1 (4,000 HP; the table's other level is 30 with 7,000).
- A Ridge is put down even when an enemy stands on the Highland tile (a device can be deployed under an enemy; the Ridge's own template only removes what is deployed on its tile). An operator on the tile stops the print (PRTS).
- A 炊事 or 饷事 that meets a Ridge on its way waits behind it, as anything that walks does. In TA-EX-1 the three Ridges close all three lanes, so they wait there until a Ridge is broken. PRTS's pages do not say.
- Of several operators within a 炊事's reach in the same moment, the nearest gets the SP.
- Friend: the move is the game's 【移动】 (PRTS's word is 再部署, deployed again); "nearest" is by straight distance from tile to tile, the earlier deployed first; the character is not used up.
- 云中墨贼 neither moves nor attacks while it casts, and it takes a character also from under a Ridge (the Ridge stays).
- 浪里玄条's choice of its next tile is compiled code: the rule above is PRTS's wording. Read here as: only a tile that brings it nearer to its next checkpoint (or is that checkpoint), a tile with a character counting 1,000 steps on the way (PRTS, the tile's page); with no such tile it waits in its tile. A tile a roadblock or a Ridge closes is not swum into.
- 浪里玄条 dives into a special character tile like any other, and the stamps' damage does nothing to it in its character form (it cannot be hurt).
- The Knife and the cards are not bodies on the field here. In the game they are invincible devices that block nothing and take no deployment slot; the difference would show only where something targets or counts devices.
- The Knife and the cards are refused on a tile where a unit of the players' side stands (also a Ridge with an operator on it). The prefabs' overlap options let an operator be deployed where the Knife is, and the Knife where a Ridge is; nothing lets it go where an operator already stands.
- A character whose card the level does not list is not taken.
- PRTS's page of the Knife describes a case that is not built: a Knife waiting on a Mountain tile when the print puts a Ridge there is forced out, and tiles processed after it may count as stopped. Here the Knife's second runs on, and it then breaks that Ridge and takes the character.

## Corrected on 2026-12-01

The first commit (`c0a5b199`) had two readings wrong; the levels' pages on PRTS settle both:

- A 饷事 (a neutral unit) on a character tile takes 3,000 from the stamps, not 1,000. That is all its HP.
- Soldier tiles do not summon side by side: the whole field is one line, 0.3 s between each soldier.

Commit `2742143e` processed the tiles top row first for one push: it took a stage's row 0 for the top of the field. Row 0 is the bottom row (the game's own numbering), so the tiles go in rising row order. It changes only the order in which Soldier tiles on different rows summon.

## Checks

- `test/arkpedia-stage-ink.test.js`: the reviewed sources and the rune; which levels open; stamp times and damage; the Wealth carrier, its delay, exit and exact DP; Soldier summons and their one line; the Stamp tile's clock; what stops a print, patch by patch; 操戈's layers and limits; 挽弓's three shots and preference; 挟潮's write; the Ridge's source review; Highland (the Ridge, the operator on top, its tile out of the print, the Ridge's end); an operator or an enemy on a Highland tile; Food (the 炊事, the exact SP, waiting at a Ridge, leaving the field); the tiles' order across rows; the Knife's and the cards' source review; taking and placing a character with the exact times, DP and the Knife's 5 s; the Knife on an empty tile, on a Ridge, on an occupied tile; special tiles; 扶潮's write and its refusal of special tiles; the Friend character's move; 云中墨贼's cast, taking and slow; 浪里玄条's dive, swim order and times, surfacing, being printed out with its stun and 40 s, and the Knife's cut.
