# Tiny Realms — Progress

The memory between sessions for the stages of [`EXPANSION.md`](./EXPANSION.md). Read it at the start
of a stage and update it at the end. Keep each stage entry under 25 lines.

| Stage | Status |
|---|---|
| 0–6 MVP | done |
| 7 Docs | done |
| 8 Large world | done |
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
