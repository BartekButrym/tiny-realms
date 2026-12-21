# Tiny Realms — źródła assetów

Rejestr pochodzenia plików użytych w grze (`apps/web/public/assets/`): skąd pochodzi każdy plik i z jakiej paczki.
Pełny katalog dostępnych modeli i dźwięków jest w [`ASSET_CATALOG.md`](./ASSET_CATALOG.md).

**Stan na:** 2026-12-21. W grze są modele natury (Etap 1), bohater (Etap 2) oraz leśniczy, goblin i skrzynia (Etap 3), oznaczone w tabeli 2 jako ✔ *w grze*. Pozostałe pozycje to planowany wybór.

**Licencje:** projekt jest wyłącznie lokalny, więc licencje nie są weryfikowane ani nie ograniczają wyboru (decyzja z 2026-12-15). Kolumna „Licencja (info)” to tylko informacja z paczki lub strony, na wypadek przyszłej publikacji.

---

## 1. Paczki źródłowe

| Paczka | Autor | Źródło | Licencja (info) | Uwagi |
|---|---|---|---|---|
| Ultimate Animated Character Pack (Nov 2019) | Quaternius | https://quaternius.com/packs/ultimatedanimatedcharacter | CC0 1.0 | `License.txt` w paczce |
| Ultimate Modular Ruins Pack (Aug 2021) | Quaternius | https://quaternius.com (Ultimate Modular Ruins) | CC0 1.0 | `License.txt` w paczce |
| Cute Animated Monsters | Quaternius | https://quaternius.com/packs/cutemonsters | CC0 1.0 | obecnie nieużywane (zapas na goblina: GreenDemon) |
| Ultimate Stylized Nature Pack | Quaternius | https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr | CC0 1.0 | brak pliku licencji |
| Fantasy Props MegaKit | Quaternius | https://quaternius.com/packs/fantasypropsmegakit | CC0 1.0 (wersja darmowa) | 94 modele |
| Low Poly Fantasy Village Props | Forja3D (modele generowane AI) | https://forja3d.app | CC0 1.0 | licencja w `README.txt`; przypisanie mile widziane |
| Dungeon & Ruins (free edition) | Avramania | https://www.avramania.com/ | nieustalona | `ReadMe.txt` odwołuje się do `License.txt`, którego brak; używany: `flame.glb` |
| `low-poly-goblin.glb` | nieznany | nieznane | nieznana | poza wyborem MVP (brak animacji) |
| Interface Sounds 1.0 | Kenney | https://kenney.nl/assets/interface-sounds | CC0 1.0 | `License.txt` w paczce |
| RPG Audio | Kenney | https://kenney.nl/assets/rpg-audio | CC0 1.0 | brak pliku licencji |
| 80 CC0 RPG SFX | prawdopodobnie „rubberduck”, OpenGameArt | do potwierdzenia | CC0 1.0 (wg nazwy paczki) | autor niepotwierdzony |
| Sound Effects Pack: Ambient loops | SpritePilot | https://spritepilot.com/free-game-assets/sound-effects/ambient | CC0 1.0 | `LICENSE.txt` w paczce |
| `Birds and Wind - Ambient.ogg`, `Birds, Wind and Synth V2.ogg`, `Birds, Wind, Synth (Final).ogg`, `Birds, Wind, Synth (Final B Mix).ogg` | nieznany | nieznane | nieznana | ambient lasu i muzyka |

---

## 2. Pliki w grze i planowane

### 2.1. Modele

| Plik docelowy | Plik źródłowy | Paczka | Licencja (info) |
|---|---|---|---|
| `models/characters/hero-knight.glb` | `glTF/Knight_Male.gltf` (konwersja `npx @gltf-transform/cli copy`, wszystkie 17 klipów) | Ultimate Animated Character Pack | CC0 — ✔ *w grze* |
| `models/characters/goblin.glb` | `glTF/Goblin_Male.gltf` (konwersja `npx @gltf-transform/cli copy`, wszystkie 17 klipów) | Ultimate Animated Character Pack | CC0 — ✔ *w grze* |
| `models/characters/ranger-elf.glb` | `glTF/Elf.gltf` (konwersja `npx @gltf-transform/cli copy`, wszystkie 17 klipów) | Ultimate Animated Character Pack | CC0 — ✔ *w grze* |
| `models/ruins/*.glb` (17 plików) | `OBJ/{Wall, Wall_Half, Wall_Broken, Wall_Overgrown, Wall_Double_Broken, Wall_ArchRound_Broken, Column_Round, Column_Round_Short, Floor_Standard, Floor_Squares, Bricks, Brick, Pot1_Broken, Statue_Fox, Skull, Torch, Bush_1x1}.obj` | Ultimate Modular Ruins Pack | CC0 |
| `models/nature/pine-trees.glb` | `Pine Trees.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ *w grze* |
| `models/nature/trees.glb` | `Trees.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ *w grze* |
| `models/nature/dead-trees-a.glb` | `Dead Trees.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ *w grze* |
| `models/nature/dead-trees-b.glb` | `Dead Trees-F5I0Q7TwO5.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ *w grze* |
| `models/nature/rocks.glb` | `Rocks.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ *w grze* |
| `models/nature/bushes.glb` | `Bushes.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ *w grze* |
| `models/nature/grass.glb` | `Grass.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ *w grze* |
| `models/nature/flowers.glb` | `Flowers.glb` | Ultimate Stylized Nature Pack | CC0 — ✔ *w grze* |
| `models/items/chest-wood.glb` | `Exports/glTF/Chest_Wood.gltf` (`npx @gltf-transform/cli resize --width 512 --height 512`, potem `prune`; z klipami `Chest_Open`/`Chest_Close`) | Fantasy Props MegaKit | CC0 — ✔ *w grze* |
| `models/items/sword-bronze.glb` | `Exports/glTF/Sword_Bronze.gltf` | Fantasy Props MegaKit | CC0 |
| `models/items/coin-pile.glb` | `Exports/glTF/Coin_Pile.gltf` | Fantasy Props MegaKit | CC0 |
| `models/items/potion-red.glb` | `Exports/glTF/Potion_1.gltf` | Fantasy Props MegaKit | CC0 |
| `models/camp/{barrel, crate, bucket, bag, rope}.glb` | `Exports/glTF/{Barrel, Crate_Wooden, Bucket_Wooden_1, Bag, Rope_1}.gltf` | Fantasy Props MegaKit | CC0 |
| `models/camp/campfire.glb` | `GLB/09_campfire_with_stones_and_logs.glb` | Low Poly Fantasy Village Props | CC0 |
| `models/camp/bench.glb` | `GLB/10_wooden_bench.glb` | Low Poly Fantasy Village Props | CC0 |
| `models/camp/stump-axe.glb` | `GLB/02_tree_stump_with_an_axe_stuck_in_it.glb` | Low Poly Fantasy Village Props | CC0 |
| `models/camp/signpost.glb` | `GLB/14_wooden_signpost_with_three_arrows.glb` | Low Poly Fantasy Village Props | CC0 |
| `models/fx/flame.glb` | `glTF/mdvl_dungeon_flame_01.glb` | Dungeon & Ruins (Avramania) | nieokreślona |

### 2.2. Audio

| Plik docelowy | Plik źródłowy | Paczka | Licencja (info) |
|---|---|---|---|
| `audio/ambient/forest.ogg` | `Birds and Wind - Ambient.ogg` (zapas: SpritePilot `forest.ogg`) | luźny plik w `assets/` | nieznana |
| `audio/ambient/campfire.ogg` | `ogg/ambient/campfire.ogg` | SpritePilot Ambient loops | CC0 |
| `audio/ambient/wind.ogg` | `ogg/ambient/wind.ogg` | SpritePilot Ambient loops | CC0 |
| `audio/music/forest-theme.ogg` | `Birds, Wind and Synth V2.ogg` | luźny plik w `assets/` | nieznana |
| `audio/ui/{click, hover, open, close, dialogue, error, quest-update}.ogg` | `click_001`, `select_001`, `open_002`, `close_002`, `question_001`, `error_004`, `confirmation_002` | Kenney Interface Sounds | CC0 |
| `audio/ui/quest-complete.ogg` | `confirmation_004` (Kenney Interface) + `item_gem_04` (80 CC0 RPG SFX) | mieszane | CC0 / |
| `audio/ui/inventory.ogg` | `handleSmallLeather.ogg` | Kenney RPG Audio | CC0 |
| `audio/combat/swing-01..03.ogg` | `blade_01–03.ogg` | 80 CC0 RPG SFX | CC0 |
| `audio/combat/hit-01..02.ogg` | `knifeSlice.ogg`, `knifeSlice2.ogg` | Kenney RPG Audio | CC0 |
| `audio/combat/draw.ogg` | `drawKnife1.ogg` | Kenney RPG Audio | CC0 |
| `audio/combat/goblin-{hurt, die, attack}.ogg` | `creature_hurt_01`, `creature_die_01`, `creature_monster_01` | 80 CC0 RPG SFX | CC0 |
| `audio/dice/{roll, land}.ogg` | `item_wood_02`, `item_stone_02` | 80 CC0 RPG SFX | CC0 |
| `audio/dice/{success, fail}.ogg` | `confirmation_001`, `error_003` | Kenney Interface Sounds | CC0 |
| `audio/world/footstep-00..09.ogg` | `footstep00–09.ogg` | Kenney RPG Audio | CC0 |
| `audio/world/chest-open.ogg` | `metalLatch` + `creak1` | Kenney RPG Audio | CC0 |
| `audio/world/coins.ogg` | `item_coins_01.ogg` | 80 CC0 RPG SFX | CC0 |
| `audio/world/pickup-{potion, herbs, amulet}.ogg` | `item_misc_01`, `cloth2` (Kenney RPG), `item_gem_01` | mieszane | CC0 |

---

## 3. Przypisania (opcjonalny ekran „Credits”)

- 3D models by **Quaternius** — https://quaternius.com (CC0)
- Props by **Forja3D** — https://forja3d.app (CC0)
- Sounds by **Kenney** — https://kenney.nl (CC0)
- Ambient loops by **SpritePilot** — https://spritepilot.com (CC0)
- RPG SFX — 80 CC0 RPG SFX (OpenGameArt)
