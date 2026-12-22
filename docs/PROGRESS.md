# Tiny Realms — Progress

The memory between sessions for the stages of [`EXPANSION.md`](./EXPANSION.md). Read it at the start
of a stage and update it at the end. Keep each stage entry under 25 lines.

| Stage | Status |
|---|---|
| 0–6 MVP | done |
| 7 Docs | done |
| 8 Large world | not started |
| 9 Village and lake | not started |
| 10 Swamp, mountains and world map | not started |
| 11 Quest engine and journal | not started |
| 12 Levels | not started |
| 13 Enemies and party-ready combat | not started |
| 14 New quests | not started |
| 15 Companion | not started |
| 16 AI Game Master for the new world | not started |
| 17 Polish | not started |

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
