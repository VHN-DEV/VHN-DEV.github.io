# Arkpedia Stage Simulator

![Version](https://img.shields.io/badge/version-0.1.3-blue)

A data-driven Arknights stage simulator. The project is standalone: it keeps the GPL-3.0-or-later licence and the original combat-engine attribution, but no longer exposes the Stronghold Protocol lobby, menus or co-op client.

## Run

```bash
npm ci
npm run start:arkpedia
```

Open `http://127.0.0.1:3182/arkpedia/` (or set `PORT` to use another port). Choose an episode and stage, then **Enter battle**. The squad board under the briefing shows your twelve operator slots and the support slot: press an empty slot (or **Edit squad**) to open the operator picker, **+** on a portrait to add that operator, **×** on a slot to remove one, and a slot itself to change its promotion, level, skill, potential and trust. The picker filters by name, class and rarity. The support unit joins fully trained and does not use one of the twelve slots. Your squad is kept in this browser and offered again on every stage. Training stages that supply their operators show the stage squad. Search across the full catalogue for events, variants and other modes.

On the battlefield, select an operator, tap a highlighted tile and choose a facing arrow. **Play** starts the clock, **1× / 2×** changes speed, and **Paths** shows the incoming routes. The result offers a retry and the next available story stage. **Next stage** carries your squad, builds, and support into the next briefing when its rules allow them. Browse missions and edit your squad in either orientation. Battle requires a landscape window. Rotating to portrait pauses combat and cancels unconfirmed placements. Return to landscape and press **Play** to continue.

In the operator picker, **Outfit** chooses one of the operator's outfits for the portrait, icon and battle chibi. The choice is kept per operator in this browser and is visual only: outfits keep the default model's animation roles and deploy length, so combat is unchanged. **Details** opens the operator page: the portrait with its base, elite and outfit art, archetype, handbook profile and physical exam, trait, and the animated chibi in battle (front or back) or in the dorm, where a click plays the next clip. Below are stats by Elite, level, potential and full trust with the attack range, every skill at levels 1–7 and masteries, and the talents, potentials and trust bonus. Changes there are a preview only and leave the squad build as it is, except **Use … in battle** under an outfit, which selects it. CN-only operators show their Chinese handbook text with English labels. `node tools/arkpedia/build-skins.mjs` regenerates `data/arkpedia-skins.json` from local clones of the asset repositories; `node tools/arkpedia/build-profiles.mjs` regenerates `data/arkpedia-profiles.json` from the pinned game-data tables and the Ark-Models clone.

Run the story-player browser check against a running local server with `ARKPEDIA_REVIEW_CHROME=/path/to/chrome node tools/arkpedia/review-story-player.mjs`. Set `ARKPEDIA_REVIEW_ORIGIN` for a custom host or port. The check deploys operators, clears 0-1, opens 0-2 and restarts it using only the player controls.

To run a recorded operator browser review, start a separate loopback preview with `PORT=3183 npm run start:arkpedia -- --operator-review`. Pass `ARKPEDIA_REVIEW_ORIGIN=http://127.0.0.1:3183` and `ARKPEDIA_REVIEW_CHROME` to the operator's review script. This mode opens the roster editor, reads the fixture snapshot, waits for the animation models, and keeps the operator inspector open after skill activation for the recorded checks. The story-player check above exercises the normal controls.

### Offline assets

The loopback server serves art from local clones when they exist, and otherwise from GitHub:

```bash
mkdir local-assets && cd local-assets
git clone --no-checkout https://github.com/arkpedia/arkpedia-sd-assets.git     # chibi models, stage art, effects
git clone --no-checkout https://github.com/arkpedia/arkpedia-image-assets.git  # icons
git clone --no-checkout https://github.com/arkpedia/arkpedia-skin-assets.git   # portraits
git clone --no-checkout --depth 1 https://github.com/isHarryh/Ark-Models.git   # dorm chibis
```

Only the Git object stores are read, at the pinned revisions, so `--no-checkout` is enough. The folders look empty in a file manager: the data is in each hidden `.git`. `local-assets/` is ignored by Git: the artwork stays out of this repository. A pin missing from a clone of the image or skin repository redirects to GitHub; run `git fetch` in that clone to update it.

Operators whose original battle effects are recovered into `local-assets/native-effects/` play them at each attack, in battle and in the operator page's chibi:

```sh
python -m venv .cache/pyenv && .cache/pyenv/Scripts/python -m pip install UnityPy==1.25.4 lz4 Pillow   # bin/python outside Windows
node tools/arkpedia/extract-operator-effects.mjs --roster                  # every roster operator with an own effect bundle
node tools/arkpedia/extract-operator-effects.mjs texas:char_102_texas     # or key:id, the bundle battle/prefabs/effects/<key>.ab
```

The tool downloads the operator's effect bundle and the shared effect bundles from the publisher's pinned manifest, checks each against its size and MD5, and exports them with the native-effect tools. An operator whose effects use source features those tools do not read yet is reported and skipped. Placement is approximate: the start effect at the operator, the hit effect at the target (one tile ahead in the viewer, two for ranged operators) and projectiles flying between them, turned towards the target.

## Data

- Stage/source data comes from [`arkpedia/arkpedia-data`](https://github.com/arkpedia/arkpedia-data).
- Simulator-only generated records live in [`arkpedia/arkpedia-stage-simulator-data`](https://github.com/arkpedia/arkpedia-stage-simulator-data).
- Combat code is GPL-3.0-or-later; see [LICENSE](LICENSE), [NOTICE.md](NOTICE.md) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Scope

See [ARKPEDIA.md](ARKPEDIA.md), [docs/REMAINING.md](docs/REMAINING.md) and [CHANGELOG.md](CHANGELOG.md) for the implemented stages, enemies, devices and controllers.

The [content plan](docs/CONTENT-PLAN.md) and [addition guide](docs/ADDING-CONTENT.md)
describe the path to complete coverage. `npm run content -- plan stage <slug>`
reports dependencies; `npm run content:library` compiles every supported source
stage automatically. The older `content add stage` command creates regression
fixtures for the legacy catalogue. `npm run content:inventory -- --write`
regenerates the detailed inventory and remaining-work report from pinned sources.

During battle, **Damage** opens a per-operator breakdown of physical, Arts,
elemental and true damage, total damage, and DPS over the last five seconds of
battle time. It counts enemy HP actually removed, excludes overkill, shield
absorption and elemental gauge buildup, and attributes summons to their operator.
Totals survive retreat and redeployment; pause freezes DPS and restart clears all
totals. The results screen also offers **View damage**.

## Tests

```bash
npm test
```

The [TR-15 replay](docs/TR-15-REPLAY.md) gives a fixed-squad clear with timed placements and retreats that you can repeat in the simulator and compare with Arknights.

All checks run on GitHub-hosted runners only.

### Stage library

`npm run content:library` discovers combat stages from the pinned source checkout
and compiles every stage whose reusable mechanics are supported. No manual stage
registration or per-stage browser approval is required for library admission.
Unsupported stages remain listed with their missing capabilities.

The browser loads `data/arkpedia-library.json`, then only the selected stage's
shared components from `data/arkpedia-stage-library/objects/`. Normal/challenge
stages share geometry, original wave programs and enemy definitions; changed stats remain separate.
Objects are immutable and cached, and the manifest is published atomically after
all referenced objects exist. Deploy these generated files together with the
application. A deployed browser does not need the source checkout or a compiler
service. The existing per-stage files remain useful regression fixtures and a
compatibility format for older deployments.

Run `npm run content:library:check` to verify every published component and execute
a short runtime smoke test of every available stage. The generated
`data/arkpedia-library-report.json` groups missing capabilities by affected stages
to guide implementation; counts overlap when a stage needs several capabilities.

See [the loader plan](docs/STAGE-LOADER-PLAN.md) for architecture and remaining
shared-mechanic work. [Native buff programs](docs/NATIVE-BUFF-PROGRAMS.md) explain
source compilation, reusable program components and the template audit. Library availability describes current capability checks;
it does not certify complete game fidelity.

The [wave scheduler review](docs/STAGE-WAVES-REVIEW.md) documents original
fragment clocks, wave-clear waits, spawn flags and conditional route resolution.
Scheduled predefined activation and random/branch actions remain explicit gaps.
