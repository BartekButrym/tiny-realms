# Tiny Realms — Expansion

The source of truth for stages 7–17. [`GAME_DESIGN.md`](../GAME_DESIGN.md) describes the finished
MVP; where the two differ, this document wins. Anything this document does not mention stays as in
the MVP.

Read section 2 first: it names the sections each stage needs. Progress and notes between sessions
are in [`PROGRESS.md`](./PROGRESS.md).

---

## 1. Goal

Grow the finished one-map adventure into one continuous world with five regions, six quests, five
levels, party combat and one companion. The rules stay in the engine, and the whole game can be
finished without AI at every stage.

## 2. Stages

| Stage | Scope | Sections to read |
|---|---|---|
| 7 | Docs: this specification | all |
| 8 | Large world: bounds, ground, river, paths, sprint; the forest stays in place | 3, 4, 5, 6, 15 |
| 9 | Birchford and Mirror Lake | 3, 4, 5 |
| 10 | Gloomfen, Greyridge with the mine, the world map | 3, 4, 5, 7 |
| 11 | Quest engine and journal; `lost_amulet` moved onto the engine | 7, 8, 15 |
| 12 | Levels, XP | 8.1, 9, 15 |
| 13 | Rest and defeat, enemies and party-ready combat, free-roaming enemies | 9, 10, 11, 12, 15 |
| 14 | New quests 2–6 without the companion parts; the ending screen moves to `silent_mine` | 4, 8, 10, 15 |
| 15 | Companion: Mira in the party, companion-only approaches | 8, 11, 12, 13, 15 |
| 16 | AI Game Master for the new world | 8, 13, 14 |
| 17 | Polish and balance, including coins | 8, 9, 10, 11, 12 |

Things that are easy to put in the wrong stage:

- **Bridge.** Greyridge is built in stage 10, but the quest that opens the bridge comes in stage 14.
  Until then the bridge is closed for players, and a switch available only in development mode opens
  it for testing.
- **Mira.** In stage 14 `lost_healer` ends with Mira waiting at the inn, from where she gives
  `fen_lights`. She joins the party in stage 15, which also adds DC 10 in `fen_lights` and the
  "treat its wound" approach in `silent_mine`.
- **Ending screen.** It stays after `lost_amulet` until stage 14 moves it to `silent_mine`.

## 3. World and regions

One continuous world without loading screens.

| World | Value |
|---|---|
| Bounds, x | −54 to 54 |
| Bounds, z | −54 to 54 |
| Size | 108 × 108 units |
| Camp | around (3, 3) |
| Ruins | around (−7, −7) |

The camera looks from +X/+Z, so −X/−Z is up on screen. The current Forgotten Forest keeps its
coordinates.

| Region id | Centre (x, z) | Radius | Look |
|---|---|---|---|
| `forgotten_forest` | (0, 0) | 14 | the existing pine forest |
| `birchford` | (32, 26) | 13 | a village, birches, warm light |
| `mirror_lake` | (34, −28) | 12 | a lake, maples, a fishing pier |
| `gloomfen` | (−32, 30) | 15 | a swamp, dead trees, cold fog, a graveyard |
| `greyridge` | (−34, −40) | 13 | rocky mountains with an open-top mine |

The mine has no ceiling, because the camera looks from above.

## 4. River, lake and bridge

| Element | Value |
|---|---|
| River width | about 4 units |
| River, west part | (−54, −14), (−38, −18), (−20, −22), (0, −28), (22, −28), then to the water's edge at about (26, −28) |
| River, east part | from the water's edge at about (38, −35), (40, −38), (48, −54) at the map edge |
| Lake water | centre (34, −28), radius 8 |
| Bridge | about (−14, −24) |

- The region radius (12) is larger than the water (8), which leaves a shore for the maples, the
  fisherman and the pier.
- The river must overlap the water at both ends, and neither the river, the lake nor the pier may
  offer a way across. The river cuts Greyridge off, and the bridge is the only crossing.
- The bridge is broken until `broken_bridge` is completed. Cover both states with a walkthrough test.

## 5. Paths

| Path | Through |
|---|---|
| Camp – mine | camp, ruins, bridge, mine |
| Camp – Birchford | camp, `birchford` |
| Camp – Gloomfen | camp, `gloomfen` |
| Camp – Mirror Lake | camp, `mirror_lake` |
| Birchford – Mirror Lake | `birchford`, `mirror_lake` |

The ruin walls stand on the −X and −Z sides of the ruins. The path to the bridge has to use the
broken arch or go around them.

## 6. Movement

| Movement | Value |
|---|---|
| Walking speed (unchanged) | 2.2 units/s |
| Sprint factor, while Shift is held | 1.6 |
| Sprint speed | 3.52 units/s |
| Jump, with Space while moving | only an animation: it crosses no obstacle and has no effect on the rules |

## 7. World map and journal

| Screen | Key | Shows |
|---|---|---|
| Minimap (stage 9) | always visible | the discovered regions, the hero with its heading, the name of the region |
| World map (stage 10) | `M` | discovered regions, the hero, quest targets (from stage 11) |
| Journal (stage 11) | `J` | active and completed quests, the current step of each |

The minimap sits at the top of the right HUD column. Both maps share one drawing
and hide the regions the hero has not discovered yet; the river, the bridge and the paths always show.
Discovered regions are saved.

There is no fast travel.

## 8. Quests

### 8.1. Overview

| # | Quest id | Given by | Needs | XP | Coins |
|---|---|---|---|---|---|
| 1 | `lost_amulet` | ranger | — | 100 | 10 |
| 2 | `broken_bridge` | village elder | — | 100 | 0 |
| 3 | `crab_trouble` | fisherman | — | 75 | 10 |
| 4 | `lost_healer` | innkeeper | — | 150 | 0 |
| 5 | `fen_lights` | Mira | quest 4 | 125 | 15 |
| 6 | `silent_mine` | blacksmith | quest 2 | 250 | 30 |
| | **Total** | | | **800** | **65** |

The coins were checked in stage 17 and stay: nothing that costs coins is needed to finish the game.

### 8.2. Rules for all quests

- Quests are hand-written data in the engine.
- Every approach of a quest gives the same reward.
- Quest enemies give no XP of their own.
- A failed check closes only that approach or starts the fight. Every quest has at least one
  approach without a check, so no quest can become impossible.

### 8.3. Approaches

| Quest | Approach | Check or cost |
|---|---|---|
| `lost_amulet` | persuade the goblin | Charisma DC 12 |
| | steal the amulet | Dexterity DC 13 |
| | fight the goblin | — |
| `broken_bridge` | collect timber | 3 bundles |
| | pay | 15 coins |
| | repair by force | Strength DC 15; Mira +2 |
| `crab_trouble` | fight | 2 crabs |
| | lure them away with bait | Dexterity DC 12; Mira +2 |
| `lost_healer` | fight | 2 poisonous mushrooms |
| | sneak past | Dexterity DC 13 |
| | heave up a fallen trunk | Strength DC 13 |
| `fen_lights` | talk to the ghost | Charisma DC 13; DC 10 while Mira is in the party |
| | find and bury its medallion | — |
| | fight the ghost | — |
| `silent_mine` | fight | 1 cyclops and 2 skulls |
| | bring down the old shaft | Dexterity DC 15; Mira +2 |
| | treat its wound | no check; only with Mira in the party, and not once the cyclops was attacked or startled |

### 8.4. Story and results

- **`lost_amulet`**: the approaches and rules are those of the MVP; only the XP is new.
- **`broken_bridge`**: the bridge opens.
- **`crab_trouble`**: crabs bother the fisherman at Mirror Lake.
- **`lost_healer`**: Mira the healer is trapped in Gloomfen. Completing the quest unlocks her.
- **`fen_lights`**: a restless ghost in Gloomfen.
- **`silent_mine`**: a wounded cyclops holds the mine. This is the finale and shows the ending
  screen. The player can keep playing afterwards.

## 9. Levels

| Level | XP needed | Ability points so far | Max HP at Constitution +2 |
|---|---|---|---|
| 1 | 0 | 0 | 20 |
| 2 | 100 | 1 | 22 |
| 3 | 250 | 2 | 24 |
| 4 | 450 | 3 | 26 |
| 5 | 700 | 4 | 28 |

| Rule | Value |
|---|---|
| Gained with each new level | 1 ability point and +2 max HP |
| Max HP | 16 + 2 × CON + 2 × (level − 1) |
| Ability cap | +5 |
| XP for a free-roaming enemy | 15 |
| XP for a quest enemy | 0 |
| Free-roaming enemies reachable before the finale | at least 10 |

- Gained max HP is also added to current HP, including the HP gained by raising Constitution.
- Points are spent in the character panel (`C`), outside combat, and cannot be taken back.
- The quests before the finale give 550 XP. Ten free-roaming enemies add the 150 XP needed to
  reach level 5 before it.

## 10. Enemies

| Enemy | Used in | HP | AC | Attack | Damage |
|---|---|---|---|---|---|
| Goblin | `lost_amulet` | 9 | 12 | d20 + 3 | d6 |
| Crab | `crab_trouble`, free-roaming | 7 | 13 | d20 + 2 | d6 |
| Poisonous mushroom | `lost_healer`, free-roaming | 9 | 11 | d20 + 3 | d6 |
| Bat | free-roaming | 4 | 13 | d20 + 3 | d6 − 1 |
| Skull | `silent_mine`, free-roaming | 5 | 12 | d20 + 3 | d6 |
| Ghost | `fen_lights` | 20 | 13 | d20 + 4 | d6 + 1 |
| Cyclops | `silent_mine` | 12 | 11 | d20 + 3 | d6 + 1 |

Win rates in 10,000 simulated fights per group (`combat/balance.test.ts`), at full HP, against the weakest
enemy first. The fighter has all points in Strength and Dexterity, the talker all in Charisma. The target
for the fighter is 75–95%; the goblin keeps its old numbers and stays above it.

| Group | Where | Hero's level | Fighter | Talker |
|---|---|---|---|---|
| goblin | the ruins | 1 | 96% | – |
| 2 crabs | the woods by Mirror Lake; the crates by the pier (`crab_trouble`) | 2 | 82% | 72% |
| 2 poisonous mushrooms | Gloomfen, among the pools; before Mira's island (`lost_healer`) | 3 | 87% | 70% |
| 3 bats | Gloomfen, behind the graveyard | 3 | 87% | 70% |
| skull and 2 bats | the woods before the canyon of Greyridge | 4 | 90% | 65% |
| 2 skulls and a bat | the side chamber of the mine | 4 | 89% | 60% |
| ghost | the graveyard of Gloomfen (`fen_lights`) | 3 | 82% | 63% |
| cyclops and 2 skulls | the end of the mine (`silent_mine`) | 4 | 77% | 36% |
| the same | | 5 | 85% | 40% |

The same fights with Mira at the hero's side, who heals a hero at half HP or less and otherwise attacks
(`combat/balanceWithMira.test.ts`), alone → with her:

| Group | Hero's level | Fighter | Talker |
|---|---|---|---|
| 2 crabs | 2 | 82% → 99% | 72% → 99% |
| 2 poisonous mushrooms | 3 | 87% → 100% | 70% → 100% |
| 3 bats | 3 | 87% → 100% | 70% → 99% |
| ghost | 3 | 82% → 100% | 63% → 99% |
| skull and 2 bats | 4 | 90% → 100% | 65% → 99% |
| 2 skulls and a bat | 4 | 89% → 100% | 60% → 99% |
| cyclops and 2 skulls | 4 | 77% → 99% | 36% → 95% |
| cyclops and 2 skulls | 5 | 85% → 100% | 40% → 97% |

That is above 75–95%, which is the target only for a hero alone: her extra turn decides, and weaker healing
changes almost nothing. The finale is balanced for level 4, which the quests alone bring (section 9).

- The 13 free-roaming enemies never respawn and give 195 XP in all.
- They attack a hero who comes closer than about 2.5 units. After an escape or a wake-up nobody does for
  5 seconds.
- XP comes when the fight ends, for everybody beaten in it, also after an escape. A lost fight gives none.

## 11. Party combat

| Rule | Value |
|---|---|
| Party size | up to 2 (hero and companion) |
| Enemies in one fight | up to 3 |
| Order in a round | hero, companion, enemies |
| Flee (unchanged) | hero's Dexterity check, DC 10 |

- The player picks a target for each attack.
- Each enemy attacks a random standing party member, using the injected RNG.
- The fight is lost when the hero drops to 0 HP, even if the companion still stands.
- After a successful escape the enemies keep their wounds, as in the MVP.

## 12. Rest and defeat

| Rule | Value |
|---|---|
| Rest at the campfire | free |
| Rest at the inn | 5 coins |
| Rest restores | full HP and Mira's 3 healing attempts |
| HP after a defeat | half of max HP, rounded up |
| Coins lost after a defeat | 20%, rounded down |

- After a defeat the hero wakes at the last resting place. Before the first rest that is the camp.
- Quests and items stay. The enemies of the lost fight are back at full HP.
- This replaces the MVP defeat (game over, "Start over", the save deleted): a defeat now keeps the
  save.

## 13. Companion: Mira

A herbalist, model `Witch` from the Ultimate Animated Character Pack. Unlocked by `lost_healer`.

| Stat | Value |
|---|---|
| Strength | 0 |
| Dexterity | +1 |
| Charisma | +2 |
| Constitution | +1 |
| Max HP | 14 + 2 per hero level above 1 (22 at level 5) |
| AC | 11 |

Her HP and attack are fixed values in the data. They do not come from the hero's formulas.

| Combat command | Effect |
|---|---|
| Attack | d20 + 2, damage d6 |
| Guard | hero AC +2 until the end of the round |
| Heal | a healing check, see below |

| Healing | Value |
|---|---|
| Check | d20 + 3 against DC 11 |
| Success | heals d6 + 3 |
| Natural 20 | heals 2d6 + 3 |
| Failure | heals nothing |
| Attempts between rests | 3, each roll uses one |
| Available | in and out of combat, whenever the hero is below max HP |

| Other rules | Value |
|---|---|
| HP after a fight in which she fell | a quarter of her max HP, rounded up |
| Bonus to checks marked for her in the data | +2 |

- At 0 HP she is unconscious until the end of the fight.
- The +2 bonus does not apply to `fen_lights`: its DC already drops to 10. It is marked for lifting the
  stones (`broken_bridge`), luring the crabs (`crab_trouble`) and the old shaft (`silent_mine`).
- She unlocks companion-only approaches.
- She comments on places (the first time she is there with the hero), quests and the hero's health (below
  half HP): at most every 30 seconds of walking about, and never in a dialogue, a roll or a fight.
- She can be sent to wait at the inn, and asked along again. Her wounds and used attempts stay.

## 14. AI Game Master

The limits are the same as in the MVP (GDD 5.2 and 5.5): the AI proposes, the engine decides, and
every conversation has a static fallback. New characters speak static dialogues from the stage that
adds them; stage 16 adds the AI on top.

| Rule | Value |
|---|---|
| Voiced characters | ranger, goblin, elder, innkeeper, blacksmith, fisherman, ghost, Mira |
| Always static | objects, crabs, mushrooms, the cyclops, everything said in a fight |
| Actions offered | only those of the static conversation at that moment |
| Told to the AI | quests the hero has heard of and the character has a part in, how they were solved, world flags, the hero's HP, coins and items, where Mira is |
| Rejected as a whole | extra fields, unknown actions, another speaker, texts over the limit, made-up amounts, names from a quest the hero has not heard of |
| AI comments of Mira | at most one every 2 minutes of walking about |
| Wait for a comment or her words on healing | 4 seconds, then the static line; the game goes on |

## 15. Saves

| Rule | Value |
|---|---|
| `SAVE_VERSION` before the expansion | 1 |
| XP for a version 1 save with `lost_amulet` completed | 100 |

- Every change of the save format bumps `SAVE_VERSION` and adds a tested migration from the
  previous version. Migrations run one after another, so the oldest saves still load.
- The migration that introduces XP grants the 100 XP above, with the levels it gives.

## 16. Out of scope

For the whole expansion: multiplayer, a database, accounts, shops, crafting, procedural quests, and
new libraries without the project owner's approval.

## 17. Changes to the original specification

Agreed on 2026-12-22, before this document was written:

| Topic | Decision | Section |
|---|---|---|
| Companion parts of quests 5 and 6 | built in stage 15, not 14 | 2 |
| Ghost check with Mira | DC 10 only, without the +2 bonus | 8, 13 |
| Lake size | water radius 8 inside the region radius 12; the river is extended to it | 4 |
| Bridge before stage 14 | a development-only switch | 2 |
| Level 5 before the finale | at least 10 free-roaming enemies reachable | 9 |
| Ending screen | moves from `lost_amulet` to `silent_mine` in stage 14 | 2 |
| Rest and defeat | moved from stage 12 to 13, before the free-roaming enemies; the first resting place is the camp | 2, 12 |
| Old saves | 100 XP for a completed `lost_amulet` | 15 |
| Mira's HP and attack | fixed values, not the hero's formulas | 13 |
| World map and journal | keys and contents defined | 7 |
| Minimap | added after stage 9; hides undiscovered regions since stage 10 | 7 |
| Failed checks | never block a quest | 8.2 |
| Enemies after a fight | full HP after a defeat, wounds kept after an escape | 11, 12 |
| Rounding | HP up, lost coins down | 12, 13 |
| Missing enemy numbers | set in stage 13 | 10 |
| Checks marked for Mira's +2 | `lift_stones`, `lure_crabs`, `collapse_shaft`; chosen in stage 15 | 8.3, 13 |
| The cyclops | not hostile until it is attacked or startled, so that Mira can treat it | 8.3 |
| Fights with Mira | above the target of 75–95%; tuning left to stage 17 | 10 |
