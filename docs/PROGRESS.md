# Tiny Realms — Progress

The memory between sessions for the stages of [`EXPANSION.md`](./EXPANSION.md). Read it at the start
of a stage and update it at the end. Keep each stage entry under 25 lines.

| Stage | Status |
|---|---|
| 0–6 MVP | done |
| 7 Docs | done |
| 8 Large world | done |
| 9 Village and lake | done |
| 10 Swamp, mountains and world map | done |
| 11 Quest engine and journal | done |
| 12 Levels | done |
| 13 Enemies and party-ready combat | done |
| 14 New quests | done |
| 15 Companion | done |
| 16 AI Game Master for the new world | done |
| 17 Polish | done |
| After 17: the Polish language | done |
| After 17: the trailer and screenshots | done |
| After 17: the public version | done |

Each entry has: status, what was built, decisions, known issues, notes for the next stage.

---

## Stage 7 — docs

**Status:** done, 2026-12-22.

**Built:** `EXPANSION.md`, this file, the "Stage workflow" section in `AGENTS.md`, pointers in
`GAME_DESIGN.md` and `README.md`. No game code changed.

**Decisions:** the changes to the original specification are listed in EXPANSION section 17.

**Known issues:** the numbers of every enemy except the goblin are missing (stage 13), and no check
is marked for Mira's +2 bonus yet (stage 15).

**Notes for stage 8:**

- `generateForestLayout` draws everything from one random stream. Clearing trees for the new paths
  can move all the others, so filter the finished placements instead of changing the loop.
- The map size is assumed in several places: `PLAYABLE_HALF_SIZE`, `CAMERA_BOUNDS`, the ground plane
  and the area covered by the shadow camera.

**Notes for later stages:**

- Stage 9: the Medieval Village Pack (houses, inn, blacksmith) is FBX only and needs a conversion.
  According to `ASSET_CATALOG.md` Blender is not installed.
- Stage 10: a search of `assets/` by file name found no gravestone model. `ASSET_CATALOG.md` does
  not cover the packs added later (KayKit Dungeon, Medieval Village, `free_mine_assets`,
  `kenney_casino-audio`).

## Stage 8 — large world

**Status:** done, 2026-12-22.

**Built:** the 108 × 108 world with regions, paths, river, lake and vegetation (`game/world/`),
capsule and box obstacles with a grid in the engine, drawing by chunks, sprint on Shift.
Architecture decisions 62–67.

**Measured** (RTX 4090, 1920 × 1080 at pixel ratio 1.5, 120 Hz display, before → after): draw calls
154–191 → 100–203; triangles 2.05 M → 2.58 M at most; median frame 8.3 ms and p99 8.5 ms in both,
limited by the display. World generation: about 40 ms vegetation and 190 ms ground.

**Decisions:** the woods between regions are sparser than the old forest, so the hero can leave the
paths. The mine path runs through the broken arch of the ruins. The bridge has no model and no
development switch yet; tests cover the open state.

**Known issues:** measured only on one, very fast graphics card. The title and the HUD still name
only the Forgotten Forest, and its ambient sound plays everywhere.

**Notes for the next stages:**

- Stage 9: `OPEN_CENTRES` in `vegetation.ts` keeps trees and rocks off radius 8 in Birchford.
  Buildings can block as `kind: 'box'` obstacles; grass still has to be kept off them.
- Stage 10: `createWorldCollisionMap('open')` opens the bridge; the development switch is still to do.

## Stage 9 — village and lake

**Status:** done, 2026-12-22.

**Built:** Birchford (6 buildings, square, well, stall, fences), Mirror Lake (pier, fisherman's corner,
reeds, rocks), the bridge in two states, four villagers with static lines, fading buildings, loading by
place, `scripts/fbx-to-glb.mjs`, a minimap and a jump (added at the end). Architecture decisions 68–75.

**Placeholders:** the pier with its fishing rod (`Pier.tsx`) and the reeds (`Reeds.tsx`) are built from
boxes, cylinders and cones, as no pack has them.

**Measured** (stage 8 set-up, same route and method before → after): draw calls at most 172 → 188;
triangles 2.58 M → 2.50 M; median frame 8.3 ms in both. p99: 9.4 ms in both from village to lake, 9.7 →
11.3 ms from camp to village, where loading costs a few frames of 13–35 ms (stage 8 noted 8.5 ms).

**Decisions:** the innkeeper is `Chef_Female` in browns. The pier can be walked on. Trees do not fade.

**Known issues:** title, HUD and ambient sound as in stage 8.

**Notes for the next stages:**

- Stage 10: the world map can reuse `MapPicture` (`Minimap.tsx`). A new place needs its placements, an entry in `PLACE_AREAS` and a `Place` in `Places.tsx`.
- Stage 14: `BRIDGE_PLACEMENTS` (`Places.tsx`) and `collisionMapFor` always use `broken`; both have to
  follow the quest. Water shows through the joints of the intact bridge.

## Stage 10 — Gloomfen, Greyridge and the world map

**Status:** done, 2026-12-22.

**Built:** Gloomfen (pools, graveyard, Mira's island), Greyridge (canyon, mine, arena), a mood per
region, discovery in the save, the banner, the world map on `M`, the bridge switch (`?bridge=open`, or
`__tinyRealms.setBridge('open' | 'broken')` in the console). Architecture decisions 76–83.

**Placeholders:** the rails (`MineRails.tsx`) and gravestones (`Gravestones.tsx`) are primitives. Rails
exist only in `free_mine_assets`, `.blend` files that need Blender; KayKit Dungeon replaces it.

**Measured** (1291 × 811 at pixel ratio 1.5, about the pixels of stage 8, same card): at most 198 draw
calls and 2.53 M triangles, both near the camp; median frame 8.3 ms, p99 8.5 ms. One hitch of 42 ms.

**Decisions:** `SAVE_VERSION` stays 1. The minimap hides undiscovered regions too, but shows the river,
the bridge and the paths. The near walls of the canyon are low, as the camera looks over them.

**Known issues:** a save from beyond the river, loaded with the bridge broken, leaves the hero there
(development only). WebGL `glGetProgramiv` warnings when a place loads are older than this stage.

**Notes for the next stages:**

- Stage 11: quest targets go on `MapPicture`. Stage 13: `ARENA` is free within 2.8 units of its middle.
- Stage 14: the quest calls `setBridge('open')`; the bridge has to go into the save. Mira is trapped at
  `MIRA_SPOT` (`gloomfen.ts`), within talking distance.

## Stage 11 — quest engine and journal

**Status:** done, 2026-12-22.

**Built:** quests as data with generic actions (`packages/engine/src/quest`), `lost_amulet` moved onto
them, save version 2 with a migration, the journal on `J`, the tracked quest in the HUD and on the world
map, the "Quest completed" notice, `FINAL_QUEST`. Architecture decisions 84–92.

**Decisions:** the ending screen names the approach that won the amulet; killing the goblin after a
theft no longer turns it into a fight. The texts of refused quest actions are general now; the game
never offers such actions. The other texts, the DCs and the rewards are as before.

**Known issues:** the notice and the `reach_place` objective are covered only by tests, as no quest uses
them yet. A version 1 save, the journal and the map pin were
tried in a browser by script; how they look has not been judged by eye.

**Notes for the next stages:**

- Stage 12: XP goes into `rewards`; the migration from version 2 grants it for a completed quest.
- Stage 13: `start_combat`, `ApproachRequirement`, `ApproachEffect` and the `defeated` fact in
  `applyAction.ts` still mean the goblin.
- Stage 14: a new quest needs a definition, an entry in `QUESTS` and its texts. The store has to dispatch
  `reach_place` when the hero arrives somewhere. A failed check does not close its approach by itself
  (section 8.2): the goblin does it by turning hostile. Move `FINAL_QUEST` to `silent_mine`.

## Stage 12 — levels

**Status:** done, 2026-12-22.

**Built:** XP, levels and ability points in the engine (`packages/engine/src/progression`, numbers in
`game/config.ts`), XP in the quest rewards, `spend_ability_point`, save version 3 with a migration, the
level and the XP bar in the HUD, the character panel on `C`, a level-up sound. Architecture decisions
93–98.

**Decisions:** rest and defeat moved to stage 13 (EXPANSION sections 2 and 17). A living goblin without
the amulet can now be attacked from the static conversation too: without that no ability roll would be
left after the amulet quest.

**Known issues:** after winning the amulet by a fight there is still no roll left to feel the new
ability, until stage 13. Losing that late fight with the goblin deletes the save, as every defeat does
until then. The panel was tried in a browser by script; its look and the sound have not been judged by a person.

**Notes for the next stages:**

- Stage 13: build rest and defeat before the free-roaming enemies. XP for an enemy goes through
  `giveXp` in `applyAction.ts`; in a fight the level then shows after the dice by itself (`shownRules`).
  `GOBLIN_PROFILE` was balanced against a level 1 hero.

## Stage 13 — enemies, party-ready combat, rest and defeat

**Status:** done, 2026-12-22.

**Built:** enemies and encounters as data (`packages/engine/src/enemy`), fights of 1–3 enemies with both
sides as lists, rest and waking up, save version 4 with a migration, the new combat panel, 6 monster models
with voices, 13 free-roaming enemies in 5 groups (`game/world/enemies.ts`), the campfire as an object, a bed at
the inn. Architecture decisions 99–106; numbers, places and win rates in EXPANSION section 10.

**Decisions:** the cyclops has +3 to attack instead of the planned +4: with +4 the finale was won in 74% of
the fights, below the target. The goblin stays above it (96%), as its numbers must not change.

**Known issues:** only 7 of the 13 enemies can be reached until the bridge opens; try the others with
`?bridge=open`. In a group of the same kind nothing over their heads says which is "Bat 2"; the hero turns to
the one attacked. The monster voices were chosen by file name and have not been judged by ear.

**Notes for the next stages:**

- Stage 14: the ghost and the cyclops have numbers, models and voices, but no encounter; quest enemies need an
  entry in `ENCOUNTERS` with `xp: 0` and a place. `balance.test.ts` already covers both fights.
- Stage 15: `party` holds only the hero; add Mira's id, her `partyCombatant`, her HP in `setHitPoints`, her
  options in `combatChoices` and her card in `combatantCards`. The enemies already pick a random target.

## Stage 14 — new quests

**Status:** done, 2026-12-22.

**Built:** quests 2–6: `broken_bridge`, `crab_trouble`, `lost_healer`, `fen_lights`, `silent_mine`, with the
ending screen after the last one; approaches with a price, closed approaches, fights that count as a whole
encounter, pickups, save version 5 with a migration, the ways in the journal, the bridge that follows its
quest, enemies of a quest with a spot of their own who can leave. Architecture decisions 107–118.

**Placeholders:** the timber and the medallion (`Pickups.tsx`) and the dark shaft with its boulders
(`MineShaft.tsx`) are built from simple shapes, as no pack has them.

**Decisions:** a failed lure, sneak or collapse closes the approach and starts the fight; a failed show of
strength or talk with the ghost only closes it. The monsters of the mine's side chamber leave after the
finale, without XP. The finale needs only quest 2, so the ending says how many quests are done.

**Known issues:** fights won by a fighter alone at a low level: two crabs 67% (level 1), two mushrooms 58%
(level 1), the ghost 74% (level 2), the finale 35% (level 2), 45% (3), 68% (4) and 77% (5); a talker wins the
finale in 33% even at level 5. Mira (stage 15) and stage 17 should help. The flight down the shaft and its
fall, the ghost's way into its grave and the medallion have not been judged by eye by the author.

**Notes for the next stages:**

- Stage 15: `mira` (at the inn) and `mira_trapped` are two objects. Add `treat its wound` to `SILENT_MINE`, and DC 10 to
  `comfort_ghost`; the conversations are in `silentMine.ts` and `fenLights.ts`.

## Stage 15 — Mira, the companion

**Status:** done, 2026-12-23.

**Built:** Mira joins at the inn, follows, talks on `T`, heals on `H` with a visible roll, has a turn in the fight
(Attack, Guard, Heal), adds +2 to three checks, makes the ghost listen at DC 10, treats the wound of the cyclops,
comments on places, quests and wounds, and can be sent to the inn. Save versions 6 and 7 with migrations.
Architecture decisions 119–127.

**Decisions:** the +2 is marked for `lift_stones`, `lure_crabs` and `collapse_shaft`. The cyclops is no longer hostile
from the start; attacking it or failing at the shaft makes it so, and then Mira cannot treat it any more.

**Known issues:** with Mira nearly every fight is won, 95–100% (EXPANSION section 10), above the target of
75–95%. Sent away in a dead end, she can vanish before she is out of sight. How her
animations, her place in narrow fights and the pace of her comments feel has not been judged by a person.

**Notes for the next stages:**

- Stage 16: her static lines are in `dialogue/mira.ts`, `dialogue/fenLights.ts` and `companion/comments.ts`. The contract
  of the Game Master knows neither her nor `assistBonus`; `gameMasterContext` sends `actionCheck` as it is, which
  is enough while the Game Master only voices the ranger and the goblin.
- Stage 17: tune the fights with her, for example by enemy HP or her attempts; both balance tests pin the rates.

## Stage 16 — AI Game Master for the new world

**Status:** done, 2026-12-23.

**Built:** a general contract with quests and approaches by id, voices for all eight characters with profiles on
the server, facts instead of a snapshot, Mira's comments and words on healing by the AI (a second, smaller
endpoint), a check of what a reply claims. No change of the save. Architecture decisions 128–136.

**Measured** (system and turn prompt together, in characters; before: 3730 for the ranger at the start of a talk and
4458 with six lines of it, nothing for the others). Start / six lines / six lines late in the game: ranger 3040 /
3796 / 3749, elder 2837 / 3593 / 3787, Mira 3107 / 3863 / 4197. A remark: 2821. Reply schema: 1292 → 1264.

**Decisions:** the static texts of the server are gone, as the browser never showed them. A reply with an action that is
not allowed is now rejected instead of losing that option. The limit of 2 minutes is for Mira's own comments,
not for healing. There is no switch in the game: `GAME_MASTER_PROVIDER` decides.

**Known issues:** tested only with scripted models; no real model has been asked, so the voices, the pace of Mira's
words and how often a slow model misses the 4 seconds have not been judged. The check of claims works by words: it
misses hints, and an innocent "pale as a ghost" costs the AI turn.

**Notes for the next stages:**

- Stage 17: a new character needs an id in `GM_NPC_IDS`, a profile, its quests in `NPC_QUESTS` and a static
  conversation. Prices in `world.ts` and `profiles.ts` are texts; `contract.test.ts` compares them with the engine.

## Stage 17 — polish

**Status:** done, 2026-12-23.

**Built:** ambience per region with crossfades, real dice sounds, title text, controls on `?`, hints that appear once,
names over the enemies of a group, the recommended level in the journal, Mira's fade, a bed under the mended bridge,
smaller textures, development tools out of the production build, a playthrough test of the whole game, a test that
every asset has a row in the credits. No change of the save. Architecture decisions 137–144.

**Balance:** a skull has 5 HP instead of 6, so a fighter alone wins the finale in 77% at level 4 (was 68%), the level
the quests alone bring; the journal recommends 4. 75–95% is the target only without Mira. Coins and XP stay.

**Measured** (production build, RTX 4090, 1920 × 1080 at pixel ratio 1.5, 120 Hz display): median frame 8.3 ms and p99
8.5–8.6 ms in every region and in the fight with the cyclops and Mira. Draw calls / triangles at most: forest 214 / 2.54 M,
Birchford 190 / 2.48 M, Mirror Lake 192 / 2.52 M, Gloomfen 185 / 2.40 M, Greyridge 211 / 2.49 M, that fight 147 / 1.27 M.
First download 30.0 → 13.7 MB, before sound. The largest models: birches 1.87 MB, trees 1.61, maples 1.26.

**Known issues:** one hitch of 33–50 ms on the way into Birchford; the longer ones and the `glGetProgramiv` warnings are
seen only in a development build. Measured on one fast graphics card. The timber, the medallion and the mine shaft are
still simple shapes. No real AI model has been asked. The music is one theme everywhere: no files were added for the
village, the fights and the finale. `audio/ui/open.ogg` and `close.ogg` are not played.

## After stage 17 — the Polish language

**Status:** done, 2026-12-23. Design: `superpowers/specs/2026-12-23-polish-language-design.md`.

**Built:** a switch between English and Polish on the title screen and in the corner, all texts of the game in both
languages (`apps/web/src/i18n`), the AI Game Master writing in the chosen one, and its checks in Polish. No change of the
engine or the save. Architecture decisions 61 (rewritten) and 145–149.

**Decisions:** the hero has no gender in Polish either (the user's choice). Names of places are translated, Mira is not.

**Measured:** the rules and names for Polish add about 1000 characters to a prompt.

**Known issues:** no real model has been asked, so its Polish, and how well it keeps to a hero without a gender, have
not been judged. The check of claims still works by words and misses hints.

**Notes:** a new text goes into `en/` and `pl/`; the type check asks for the second. A new quest or item also needs its
Polish name in `game-master/language.ts`, and a word that gives a quest away needs its Polish pattern in `world.ts`.

## After stage 17 — the trailer and screenshots

**Status:** done, 2026-12-23. Design: `superpowers/specs/2026-12-23-trailer-design.md`.

**Built:** `docs/media/` with a trailer of 84 seconds (720p, under 10 MB), an animated preview and 8 screenshots, and a
new top of the README. No game code changed.

**How:** the development hooks (`window.__tinyRealms`) let a script step the game frame by frame, set up each scene and
move the camera. The trailer adds light beside the camera, colour, glow, sparks and captions; the screenshots show the
game as it is played. The 1080p master and the scripts are in
`assets/trailer/`, which git ignores; the README links to a copy of the master on Icedrive.

**Known issues:** the scripts expect the paths of the session that made them, so a new cut needs them adjusted.

## After stage 17 — the public version

**Status:** done, 2026-12-23. The game is played at <https://bartekbutrym.github.io/tiny-realms/>.

**Built:** the build mode `pages` without a server, a workflow that checks and publishes the game after every push to
`main`, and a link in the README. Architecture decisions 150 and 151.

**Known issues:** it needs a keyboard, so it cannot be played on a phone. The first visit loads up to 35 MB. The AI Game
Master works only in a local copy.

**Music:** the theme of unknown origin was replaced by one composed for the game from CC0 samples (168 s, ending in
silence, so that the gap of a streamed loop is not heard). Its scripts are in `assets/music/`, which git ignores.

## After stage 17 — names for everybody

**Status:** done, 2026-12-24. The names were approved by the user.

**Built:** a made-up name for five villagers and 21 enemies instead of "Crab 1" and "Crab 2", in both languages, over
the heads of all enemies in a fight, and known to the AI Game Master. Architecture decisions 152 and 153. No change of
the engine or the save.

**Notes:** a new enemy needs a name in `enemyNames.ts`; a test asks for it.

## Later

Ideas outside the expansion: music of its own for the village, the fights and the finale; more to spend coins on;
models for the timber, the medallion and the shaft; a setting for the graphics on slower computers.
