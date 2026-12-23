# Tiny Realms — Asset Credits

A record of where every file used in the game (`apps/web/public/assets/`) comes from and which pack it belongs to.
The full catalog of available models and sounds is in [`ASSET_CATALOG.md`](./ASSET_CATALOG.md).

**As of:** 2026-12-23. Section 2 has a row for every file in the game, and no others; `tests/integration/assetCredits.test.ts` checks it.

**Licenses:** the project is local-only, so licenses are neither verified nor used to limit the selection (decision of 2026-12-15). The "License (info)" column only records what the pack or its page says, in case the game is ever published.

---

## 1. Source packs

| Pack | Author | Source | License (info) | Notes |
|---|---|---|---|---|
| Ultimate Animated Character Pack (Nov 2019) | Quaternius | https://quaternius.com/packs/ultimatedanimatedcharacter | CC0 1.0 | `License.txt` in the pack |
| Ultimate Modular Ruins Pack (Aug 2021) | Quaternius | https://quaternius.com (Ultimate Modular Ruins) | CC0 1.0 | `License.txt` in the pack |
| Cute Animated Monsters | Quaternius | https://quaternius.com/packs/cutemonsters | CC0 1.0 | the free-roaming enemies |
| Ultimate Stylized Nature Pack | Quaternius | https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr | CC0 1.0 | no license file |
| Fantasy Props MegaKit | Quaternius | https://quaternius.com/packs/fantasypropsmegakit | CC0 1.0 (free version) | 94 models |
| Low Poly Fantasy Village Props | Forja3D (AI-generated models) | https://forja3d.app | CC0 1.0 | license in `README.txt`; attribution appreciated |
| Medieval Village Pack | Quaternius | https://quaternius.com (Medieval Village) | CC0 1.0 (per the website) | 39 FBX models, no license file, no textures |
| KayKit : Dungeon Asset Pack 1.1 (free) | Kay Lousberg | https://www.kaylousberg.com | CC0 1.0 | `License.txt` in the pack |
| `free_mine_assets` | unknown | unknown | unknown | unused: only `.blend` files, and Blender is not installed |
| Dungeon & Ruins (free edition) | Avramania | https://www.avramania.com/ | unknown | `ReadMe.txt` refers to a missing `License.txt`; used: `flame.glb` |
| `low-poly-goblin.glb` | unknown | unknown | unknown | not in the MVP selection (no animations) |
| Interface Sounds 1.0 | Kenney | https://kenney.nl/assets/interface-sounds | CC0 1.0 | `License.txt` in the pack |
| RPG Audio | Kenney | https://kenney.nl/assets/rpg-audio | CC0 1.0 | no license file |
| 80 CC0 RPG SFX | probably "rubberduck", OpenGameArt | to be confirmed | CC0 1.0 (per the pack name) | author not confirmed |
| Casino Audio | Kenney | https://kenney.nl/assets/casino-audio | CC0 1.0 | `License.txt` in the pack; the dice |
| Sound Effects Pack: Ambient loops | SpritePilot | https://spritepilot.com/free-game-assets/sound-effects/ambient | CC0 1.0 | `LICENSE.txt` in the pack |
| `Birds and Wind - Ambient.ogg`, `Birds, Wind and Synth V2.ogg`, `Birds, Wind, Synth (Final).ogg`, `Birds, Wind, Synth (Final B Mix).ogg` | unknown | unknown | unknown | forest ambient; the music is no longer used |

---

## 2. Files in the game

### 2.1. Models

| Target file | Source file | Pack | License (info) |
|---|---|---|---|
| `models/characters/hero-knight.glb` | `glTF/Knight_Male.gltf` (converted with `npx @gltf-transform/cli copy`, all 17 clips) | Ultimate Animated Character Pack | CC0 — ✔ _in the game_ |
| `models/characters/goblin.glb` | `glTF/Goblin_Male.gltf` (converted with `npx @gltf-transform/cli copy`, all 17 clips) | Ultimate Animated Character Pack | CC0 — ✔ _in the game_ |
| `models/characters/ranger-elf.glb` | `glTF/Elf.gltf` (converted with `npx @gltf-transform/cli copy`, all 17 clips) | Ultimate Animated Character Pack | CC0 — ✔ _in the game_ |
| `models/characters/elder-wizard.glb` | `glTF/Wizard.gltf` (converted with `npx @gltf-transform/cli copy`, all 17 clips) | Ultimate Animated Character Pack | CC0 — ✔ _in the game_ |
| `models/characters/innkeeper-chef.glb` | `glTF/Chef_Female.gltf` (converted with `npx @gltf-transform/cli copy`, all 17 clips) | Ultimate Animated Character Pack | CC0 — ✔ _in the game_ |
| `models/characters/blacksmith-viking.glb` | `glTF/Viking_Male.gltf` (converted with `npx @gltf-transform/cli copy`, all 17 clips) | Ultimate Animated Character Pack | CC0 — ✔ _in the game_ |
| `models/characters/fisherman-pirate.glb` | `glTF/Pirate_Male.gltf` (converted with `npx @gltf-transform/cli copy`, all 17 clips) | Ultimate Animated Character Pack | CC0 — ✔ _in the game_ |
| `models/characters/mira-witch.glb` | `glTF/Witch.gltf` (converted with `npx @gltf-transform/cli copy`, all 17 clips) | Ultimate Animated Character Pack | CC0 — ✔ _in the game_ |
| `models/monsters/{crab, mushroom, ghost, skull, bat, cyclops}.glb` | `glTF/{Crab, Mushroom, Ghost, Skull, Bat, Cyclops}.gltf` (converted with `npx @gltf-transform/cli copy`, all clips) | Cute Animated Monsters | CC0 — ✔ _in the game_ |
| `models/ruins/wall.glb` | `OBJ/Wall.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/wall-half.glb` | `OBJ/Wall_Half.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/wall-broken.glb` | `OBJ/Wall_Broken.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/wall-overgrown.glb` | `OBJ/Wall_Overgrown.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/wall-archround-overgrown-broken.glb` | `OBJ/Wall_ArchRound_Overgrown_Broken.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/column-round.glb` | `OBJ/Column_Round.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/column-round-short.glb` | `OBJ/Column_Round_Short.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/floor-standard.glb` | `OBJ/Floor_Standard.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/bricks.glb` | `OBJ/Bricks.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/pot1-broken.glb` | `OBJ/Pot1_Broken.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/statue-fox.glb` | `OBJ/Statue_Fox.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/skull.glb` | `OBJ/Skull.obj` (converted with `npx obj2gltf`, vertex colors only) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/ruins/{column-square, candles}.glb` | `OBJ/{Column_Square, Candles_1}.obj` (OBJ → GLB, see 2.4) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/mine/mine-cart.glb` | `OBJ/Cart.obj` (OBJ → GLB, see 2.4) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/mine/{timber-support, rubble-large, torch, crates, barrels}.glb` | `Assets/gltf/{wall_open_scaffold, rubble_large, torch_lit, crates_stacked, barrel_small_stack}.gltf` (`npx @gltf-transform/cli resize` to 256 px, `webp`, `weld`, `prune`) | KayKit Dungeon Asset Pack | CC0 — ✔ _in the game_ |
| `models/ruins/bridge-section.glb` | `FBX/BridgeSection.fbx` (FBX → GLB, see 2.3) | Ultimate Modular Ruins Pack | CC0 — ✔ _in the game_ |
| `models/village/inn.glb` | `Fantasy Inn/Inn.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/blacksmith.glb` | `Blacksmith/Blacksmith.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/house-1.glb` | `Fantasy House-BH2XHWUNmF/House_1.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/house-2.glb` | `Fantasy House-dcPho4SUA3/House_2.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/stable.glb` | `Fantasy Stable/Stable.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/well.glb` | `Well/Well.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/market-stand.glb` | `Market Stand/MarketStand_1.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/fence.glb` | `Fence/Fence.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/cart.glb` | `Cart/Cart.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/hay.glb` | `Hay/Hay.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/crate.glb` | `Crate/Crate.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/barrel.glb` | `Barrel/Barrel.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/bags.glb` | `Bags/Bags.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/bench.glb` | `Bench/Bench_1.fbx` (FBX → GLB, see 2.3) | Medieval Village Pack | CC0 — ✔ _in the game_ |
| `models/village/{lantern, anvil}.glb` | `GLB/{13_medieval_lantern_on_a_wooden_pole, 16_blacksmith_anvil_on_a_tree_stump}.glb` (`npx @gltf-transform/cli resize` to 512 px, `prune`, `webp`) | Low Poly Fantasy Village Props | CC0 — ✔ _in the game_ |
| `models/nature/pine-trees.glb` | `Pine Trees.glb` (bark as WebP, see 2.5) | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/trees.glb` | `Trees.glb` (bark as WebP, see 2.5) | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/birch-trees.glb` | `Birch Trees.glb` (bark as WebP, see 2.5) | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/maple-trees.glb` | `Maple Trees.glb` (bark as WebP, see 2.5) | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/dead-trees-a.glb` | `Dead Trees.glb` (bark as WebP, see 2.5) | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/dead-trees-b.glb` | `Dead Trees-F5I0Q7TwO5.glb` (bark as WebP, see 2.5) | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/rocks.glb` | `Rocks.glb` (texture at 1024 px as WebP, see 2.5) | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/bushes.glb` | `Bushes.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/grass.glb` | `Grass.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/nature/flowers.glb` | `Flowers.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ _in the game_ |
| `models/items/chest-wood.glb` | `Exports/glTF/Chest_Wood.gltf` (`npx @gltf-transform/cli resize --width 512 --height 512`, then `prune` and `webp --quality 90`; the `Chest_Open`, `Chest_Opened` and `Chest_Closed` clips open the lid) | Fantasy Props MegaKit | CC0 — ✔ _in the game_ |
| `models/camp/{campfire, bench, stump-axe, signpost}.glb` | `GLB/{09_campfire_with_stones_and_logs, 10_wooden_bench, 02_tree_stump_with_an_axe_stuck_in_it, 14_wooden_signpost_with_three_arrows}.glb` (`npx @gltf-transform/cli resize` to 512 px, `prune`, `webp`) | Low Poly Fantasy Village Props | CC0 — ✔ _in the game_ |
| `models/fx/flame.glb` | `glTF/mdvl_dungeon_flame_01.glb` (unchanged, `burn_loop` clip) | Dungeon & Ruins (Avramania) | unknown — ✔ _in the game_ |

### 2.2. Audio

| Target file | Source file | Pack | License (info) |
|---|---|---|---|
| `audio/ambient/forest.ogg` | `Birds and Wind - Ambient.ogg` | loose file in `assets/` | unknown — ✔ _in the game_ |
| `audio/ambient/{river, night, wind, cave, campfire}.ogg` | `ogg/ambient/{river, night, wind, cave, campfire}.ogg` (unchanged) | Sound Effects Pack: Ambient loops | CC0 — ✔ _in the game_ |
| `audio/music/forest-theme.ogg` | composed for the game by script, with samples of harp, flute, horn and strings | VSCO 2 Community Edition | CC0 — ✔ _in the game_ |
| `audio/ui/{open, close}.ogg` | `open_002`, `close_002` | Kenney Interface Sounds | CC0 — not played yet |
| `audio/ui/{dialogue, error, quest-update}.ogg` | `question_001`, `error_004`, `confirmation_002` | Kenney Interface Sounds | CC0 — ✔ _in the game_ |
| `audio/ui/quest-complete.ogg` | `confirmation_004` (Kenney Interface) + `item_gem_04` (80 CC0 RPG SFX), mixed with ffmpeg (`amix`) | mixed | CC0 — ✔ _in the game_ |
| `audio/ui/level-up.ogg` | `spell_01` + `item_gem_04` four times, each higher than the last, mixed with ffmpeg (`asetrate`, `adelay`, `amix`) | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/ui/inventory.ogg` | `handleSmallLeather.ogg` | Kenney RPG Audio | CC0 — ✔ _in the game_ |
| `audio/combat/swing-01..03.ogg` | `blade_01–03.ogg` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/combat/hit-01..02.ogg` | `knifeSlice.ogg`, `knifeSlice2.ogg` | Kenney RPG Audio | CC0 — ✔ _in the game_ |
| `audio/combat/draw.ogg` | `drawKnife1.ogg` | Kenney RPG Audio | CC0 — ✔ _in the game_ |
| `audio/combat/miss.ogg` | `cloth1.ogg` | Kenney RPG Audio | CC0 — ✔ _in the game_ |
| `audio/combat/goblin-{hurt, die, attack}.ogg` | `creature_hurt_01`, `creature_die_01`, `creature_monster_01` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/combat/crab-{attack, hurt, die}.ogg` | `creature_misc_02`, `creature_misc_01`, `creature_misc_07` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/combat/mushroom-{attack, hurt, die}.ogg` | `creature_slime_03`, `creature_slime_01`, `creature_slime_02` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/combat/bat-{attack, hurt, die}.ogg` | `creature_misc_08`, `creature_misc_05`, `creature_misc_06` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/combat/skull-{attack, hurt, die}.ogg` | `creature_monster_02`, `creature_misc_04`, `creature_monster_03` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/combat/ghost-{attack, hurt, die}.ogg` | `creature_monster_04`, `creature_misc_03`, `spell_02` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/combat/cyclops-{attack, hurt, die}.ogg` | `creature_roar_01`, `creature_hurt_02`, `creature_roar_03` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/dice/roll-01..03.ogg` | `Audio/dice-shake-1–3.ogg` (cut to 0.85 s with a fade, ffmpeg) | Kenney Casino Audio | CC0 — ✔ _in the game_ |
| `audio/dice/land-01..04.ogg` | `Audio/die-throw-1–4.ogg` (no. 2 is 5 dB quieter, ffmpeg) | Kenney Casino Audio | CC0 — ✔ _in the game_ |
| `audio/dice/{success, fail}.ogg` | `confirmation_001`, `error_003` | Kenney Interface Sounds | CC0 — ✔ _in the game_ |
| `audio/world/footstep-00..09.ogg` | `footstep00–09.ogg` | Kenney RPG Audio | CC0 — ✔ _in the game_ |
| `audio/world/chest-open.ogg` | `metalLatch` + `creak1`, joined with ffmpeg (`concat`) | Kenney RPG Audio | CC0 — ✔ _in the game_ |
| `audio/world/coins.ogg` | `item_coins_01.ogg` | 80 CC0 RPG SFX | CC0 — ✔ _in the game_ |
| `audio/world/pickup-{potion, herbs, amulet}.ogg` | `item_misc_01`, `cloth2` (Kenney RPG), `item_gem_01` | mixed | CC0 — ✔ _in the game_ |

### 2.3. FBX → GLB

`@gltf-transform/cli` cannot read FBX and Blender is not installed, so `scripts/fbx-to-glb.mjs` does
the first step with the FBX loader of Three.js. The materials are then merged, so that a building is
one draw call instead of up to ten. The colours end up in a tiny palette texture inside the file.

```
node scripts/fbx-to-glb.mjs <tmp> "assets/Medieval Village Pack/Fantasy Inn/Inn.fbx"
npx @gltf-transform/cli palette <tmp>/Inn.glb   <tmp>/Inn.p.glb --min 1
npx @gltf-transform/cli join    <tmp>/Inn.p.glb <tmp>/Inn.j.glb
npx @gltf-transform/cli weld    <tmp>/Inn.j.glb <tmp>/Inn.w.glb
npx @gltf-transform/cli prune   <tmp>/Inn.w.glb apps/web/public/assets/models/village/inn.glb
```

### 2.4. OBJ → GLB

The OBJ files of the Ruins Pack have only material colours. `obj2gltf` converts them; the rest merges
the materials as in 2.3.

```
npx obj2gltf -i <tmp>/Cart.obj -o <tmp>/cart.glb -b
npx @gltf-transform/cli palette <tmp>/cart.glb   <tmp>/cart.p.glb --min 1
npx @gltf-transform/cli join    <tmp>/cart.p.glb <tmp>/cart.j.glb
npx @gltf-transform/cli weld    <tmp>/cart.j.glb <tmp>/cart.w.glb
npx @gltf-transform/cli prune   <tmp>/cart.w.glb apps/web/public/assets/models/mine/mine-cart.glb
```

### 2.5. Smaller textures

The bark of the trees, the rocks and the chest are WebP; the first download fell from 30.0 to 13.7 MB. The
leaves, the grass, the bushes and the flowers stay PNG, because WebP at quality 90 changes them the most
(SSIM 0.87–0.93; how that looks was not judged).

```
npx @gltf-transform/cli webp   Trees.glb trees.glb --quality 90 --pattern "*Bark*"
npx @gltf-transform/cli resize Rocks.glb r-rocks.glb --width 1024 --height 1024
npx @gltf-transform/cli webp   r-rocks.glb rocks.glb --quality 90
```

---

## 3. Attributions (optional "Credits" screen)

- 3D models by **Quaternius** — https://quaternius.com (CC0)
- Dungeon models by **Kay Lousberg** — https://www.kaylousberg.com (CC0)
- Props by **Forja3D** — https://forja3d.app (CC0)
- Sounds by **Kenney** — https://kenney.nl (CC0)
- Ambient loops by **SpritePilot** — https://spritepilot.com (CC0)
- RPG SFX — 80 CC0 RPG SFX (OpenGameArt)
- Orchestra samples in the music — [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0)

## 3. The trailer

Used only for `docs/media/trailer.mp4`; the game does not contain these files.

| What | Source | License |
|---|---|---|
| Orchestra and percussion in the music, which was composed for the trailer | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | CC0 |
| Titles | Cinzel and Cormorant Garamond, from [Google Fonts](https://github.com/google/fonts) | OFL 1.1 |
| Sound effects | the game's own files, listed above | as above |
