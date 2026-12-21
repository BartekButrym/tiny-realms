# Tiny Realms — katalog assetów

**Stan na:** 2026-12-15
**Źródło danych:** automatyczna analiza plików w `assets/` (nagłówki glTF/GLB, binarne FBX, OBJ, `ffprobe` dla audio) oraz podglądy dołączone do paczek.
**Status:** propozycja do akceptacji. Żaden plik nie został skopiowany, przekonwertowany ani zmieniony.
**Licencje:** projekt jest wyłącznie lokalny, więc licencje nie są kryterium wyboru (decyzja z 2026-12-15). Kolumny licencji poniżej mają charakter informacyjny.

Wymiary podano w jednostkach sceny (W × H × D, oś Y w górę), po uwzględnieniu transformacji węzłów. Dla postaci ze szkieletem wymiar to bounding box w T-pose (szerokość ≈ rozpiętość ramion).

---

## 1. Przegląd paczek

| Paczka (katalog w `assets/`) | Autor | Zawartość | Formaty | Rozmiar | Licencja (info) | Plik licencji (info) |
|---|---|---|---|---|---|---|
| `Ultimate Animated Character Pack - Nov 2019-…` | Quaternius | 52 animowane postacie | glTF (embedded), FBX, OBJ, Blend | 336 MB | CC0 1.0 | ✅ `License.txt` |
| `Ultimate Modular Ruins Pack - Aug 2021-…` | Quaternius | 92 modele ruin + 1 animowana postać | FBX, OBJ, Blend (**brak glTF**) | 102 MB | CC0 1.0 | ✅ `License.txt` |
| `Cute Animated Monsters` | Quaternius | 21 animowanych potworów | glTF (embedded), FBX, OBJ, Blend | 55 MB | CC0 (wg strony) | ⚠️ brak |
| `Ultimate Stylized Nature Pack-glb` | Quaternius (poly.pizza) | 12 zbiorczych GLB (≈ 60 modeli) | GLB | 24 MB | CC0 (wg strony) | ⚠️ brak |
| `Ultimate Stylized Nature Pack-zip` | Quaternius | te same modele | FBX | 25 MB | CC0 | ⚠️ brak — **duplikat**, nieużywany |
| `Fantasy Props MegaKit` | Quaternius | 94 rekwizyty | glTF (+.bin, tekstury PNG), FBX, OBJ | 157 MB | CC0 (wersja darmowa) | ⚠️ brak |
| `Dungeon_Ruins` | Avramania | 17 modeli (free edition) | GLB, FBX | 1.7 MB | nieznana | ⚠️ `ReadMe.txt` wskazuje `License.txt`, którego **nie ma** |
| `LowPolyFantasyVillage_CC0` | Forja3D (generowane AI) | 20 rekwizytów | GLB (PBR, embedded) | 50 MB | CC0 1.0 | ✅ w `README.txt` |
| `low-poly-goblin.glb` | **nieznany** | 1 statyczny model | GLB | 1.4 MB | **nieznana** | ❌ brak |
| `kenney_interface-sounds` | Kenney | 100 dźwięków UI | OGG | 1.2 MB | CC0 1.0 | ✅ `License.txt` |
| `kenney_rpg-audio` | Kenney | 50 dźwięków RPG | OGG | 1.2 MB | CC0 (wg strony) | ⚠️ brak |
| `80-CC0-RPG-SFX` | prawdopodobnie „rubberduck” (OpenGameArt) | 80 efektów RPG | OGG 48 kHz stereo | 2.1 MB | CC0 (wg nazwy) | ⚠️ brak — źródło do potwierdzenia |
| `spritepilot-sound-effects-ambient` | SpritePilot | 12 pętli ambientowych | WAV, OGG, MP3 | 20 MB | CC0 1.0 | ✅ `LICENSE.txt` |
| `Birds and Wind - Ambient.ogg` + 3× `Birds, Wind, Synth…ogg` (w katalogu głównym) | **nieznany** | ambient i muzyka (84 s – 9:46 min) | OGG | — | **nieznana** | ❌ brak |

---

## 2. Obserwacje techniczne (ważne dla pipeline'u)

1. **Skala nie jest wspólna.**
   - Postacie z Character Pack mają ok. 3,2 j. wysokości. Żeby uzyskać ok. 1,7 m, potrzebna jest skala ≈ 0,5.
   - Moduły ruin Quaterniusa mają 2 × 2 j. (ściana 2 × 2 × 0,29).
   - Dungeon_Ruins ma 1 j. = 1 m, ściana 2,02 × 2,4.
   - Drzewa w Nature Pack mają 2–7,5 j.
   - Skalę trzeba ujednolicić w manifeście assetów, a nie przez edycję plików.
2. **Zbiorcze GLB natury mają przesunięte węzły.** Każdy wariant leży w innym miejscu na osi X (np. `PineTree_2` ma środek w x ≈ 188). Przy użyciu pojedynczego węzła trzeba wyzerować jego pozycję X/Z.
3. **Character Pack: materiał `Skin` jest prawie czarny** (`baseColorFactor` ≈ 0,01). Podgląd paczki to potwierdza, wszystkie twarze i dłonie są czarne. Kolor materiału `Skin` trzeba nadpisać w kodzie (po nazwie materiału). Goblin ma zielony `Skin` i nie wymaga zmiany. Knight_Male nie ma materiału `Face`, bo hełm zasłania twarz.
4. **Character Pack nie ma tekstur**, tylko kolory materiałów. Pliki `.gltf` mają bufory osadzone jako base64 (ok. 1,6–2,3 MB). Po konwersji do GLB będą o ok. 25% mniejsze.
5. **Postacie nie trzymają broni.** Kości dłoni to `Fist.L` i `Fist.R`. Miecz (np. `Sword_Bronze` z MegaKit) można dopiąć do `Fist.R` w kodzie.
6. **Fantasy Props MegaKit używa wspólnych tekstur trim-sheet** w rozdzielczości 2048², a `T_Page_Noise` ma 4096². Każdy model ładuje 3–6 map PNG (BaseColor/Normal/ORM). Do MVP tekstury trzeba zmniejszyć do 512–1024 px.
7. **LowPolyFantasyVillage:** około 2000 trójkątów, ale ok. 1,2 MB na model (osadzone tekstury PBR). Styl jest „malowany”, trochę bardziej realistyczny niż u Quaterniusa. Modele zostały wygenerowane przez AI.
8. **Dungeon_Ruins:** płaskie cieniowanie z jedną paletą 256², a więc inny styl niż Quaternius. Modele wygenerowano skryptami i częściowo przez AI. Pakiet zawiera jedyny gotowy, animowany płomień (`burn_loop`).
9. **Ultimate Modular Ruins nie ma glTF.** Modele statyczne w OBJ używają tylko kolorów `Kd`, a tekstury mają jedynie drzewa i liście (`Bark_Texture.jpg`, `Leaf_Texture.png` 512²). Konwersja OBJ → GLB jest prosta.
10. **Na komputerze nie ma Blendera.** Dostępne są Node 26, Python 3.12 i ffmpeg.

---

## 3. Postacie

### 3.1. Ultimate Animated Character Pack (Quaternius, CC0) — glTF

**Wspólny zestaw animacji** (17 klipów, jeden szkielet `CharacterArmature`):
`Death`, `Defeat`, `Idle`, `Jump`, `PickUp`, `Punch`, `RecieveHit`, `Roll`, `Run`, `Run_Carry`, `Shoot_OneHanded`, `SitDown`, `StandUp`, `SwordSlash`, `Victory`, `Walk`, `Walk_Carry`.

Wyjątki: `BaseCharacter` nie ma `Victory`. `Casual_Bald` nie ma `Run`. `Suit_Male` nie ma `Punch`.

| Model | Trójkąty | Wysokość (j.) | Materiały / uwagi |
|---|---|---|---|
| **Knight_Male** | 2 992 | 3,59 | Armor, Armor_Dark, Detail, Red; pełny hełm, bez `Face` |
| Knight_Golden_Male / _Female | 2 964 / 6 224 | 3,19 / 3,2 | złota zbroja, rogi |
| **Elf** | 2 594 | 4,10 | Clothes (zielone), Hat (ciemnozielony), Belt, Gold, Face |
| **Goblin_Male** | 2 462 | 3,15 | Skin (zielony), Pants, Teeth, Face |
| Goblin_Female | 6 972 | 3,2 | |
| Viking_Male / _Female / VikingHelmet | 6 264 / 7 320 / 6 498 | 3,64 / 3,2 / 3,55 | |
| Soldier_Male / _Female | 2 994 / 7 066 | 3,28 / 3,2 | zielony mundur i hełm (raczej nowoczesny) |
| BlueSoldier_Male / _Female | 2 994 / 7 066 | 3,28 / 3,2 | |
| Wizard, Witch | 6 482 / 7 066 | 4,1 / 4,29 | spiczaste kapelusze |
| Ninja_Male / _Female / _Male_Hair / _Sand / _Sand_Female | 2 720–8 024 | ≈ 3,2 | |
| Pirate_Male / _Female | 2 724 / 9 460 | 3,79 / 3,92 | |
| Zombie_Male / _Female | 4 046 / 9 750 | 3,11 / 3,2 | |
| Pozostałe: BaseCharacter, Casual(_Bald, _Male, _Female, 2_*, 3_*), Chef_*, Cow, Cowboy_*, Doctor_*, Kimono_*, OldClassy_*, Pug, Suit_*, Worker_* | 2 104–9 236 | 2,8–3,8 | współczesne lub komiczne, nie pasują do fantasy |

### 3.2. Ultimate Modular Ruins Pack — postać `Character_Animated` (FBX)

- Siatka `Rogue` (blond poszukiwacz przygód ze sztyletem, widoczny na `Preview.jpg` paczki), szkielet `CharacterArmature`.
- Animacje: `Idle`, `Walk`, `Run`, `Roll`, `PickUp`, `Punch`, `Dagger_Attack`, `Dagger_Attack2`, `Attacking_Idle`, `RecieveHit`, `RecieveHit_Attacking`, `Death`.
- Jest tylko w FBX (4,2 MB, brak `.blend`). Wymaga konwersji przez Blendera lub FBX2glTF.

### 3.3. Cute Animated Monsters (Quaternius) — glTF

21 modeli, każdy ok. 1,4–3,2 j. i 450–1 820 trójkątów, z jedną teksturą osadzoną w pliku.

- **Potwory chodzące:** Alien, Alien_Tall, Cactus, Chicken, Crab, Cyclops, Deer, Demon, Ghost, GreenDemon, Mushroom, Panda, Penguin, Pig, Skull, Tree, Yeti. Animacje: `Bite_Front`, `Bite_InPlace`, `Dance`, `Death`, `HitRecieve`, `Idle`, `Jump`, `No`, `Walk`, `Yes`. Tree nie ma `Death`.
- **Potwory latające:** Bat, Bee, Cthulhu, YellowDragon. Animacje: `Bite_Front`, `Death`, `Flying`, `HitRecieve`.

Brak goblina. Najbliżej pasują GreenDemon i Cyclops.

### 3.4. `low-poly-goblin.glb`

Statyczny model: 1 siatka, 19 942 trójkąty, wymiary 1,32 × 1,91 × 1,28, 3 tekstury osadzone, **bez szkieletu i animacji**. Pochodzenie nieznane.

---

## 4. Natura — Ultimate Stylized Nature Pack (zbiorcze GLB)

| Plik | Węzły (wymiar W × H × D) | Trójkąty | Rozmiar |
|---|---|---|---|
| `Pine Trees.glb` | PineTree_1 (3,0×4,5×3,0), PineTree_2 (3,3×6,9×3,0), PineTree_3 (1,8×2,4×1,8), PineTree_4 (4,8×4,5×3,3), PineTree_5 (3,3×4,3×3,3) | 10 366 | 2,6 MB |
| `Trees.glb` | NormalTree_1 (4,1×6,9×2,7), NormalTree_2 (4,6×6,6×2,8), NormalTree_3 (5,0×5,3×2,9), NormalTree_4 (5,7×5,1×2,4), NormalTree_5 (3,1×3,0×2,6) | 32 220 | 3,3 MB |
| `Birch Trees.glb` | BirchTree_1 … BirchTree_5 (2,7–3,6 × 4,2–7,6) | 27 158 | 4,0 MB |
| `Maple Trees.glb` | MapleTree_1 … MapleTree_5 (2,8–9,0 × 3,6–7,3) | 21 086 | 3,2 MB |
| `Dead Trees.glb` | DeadTree_1 … DeadTree_5 (1,4–4,9 × 2,6–6,2) | 19 952 | 2,4 MB |
| `Dead Trees-F5I0Q7TwO5.glb` | DeadTree_6 … DeadTree_10 (2,1–8,2 × 3,3–7,1) — **druga część, nie duplikat** | 15 464 | 2,6 MB |
| `Palm Trees.glb` | PalmTree_1 … PalmTree_5 | 1 920 | 1,1 MB |
| `Rocks.glb` | Rock_1 (0,7×1,1×0,9), Rock_2 (1,1×1,1×1,1), Rock_3 (0,8×1,3×0,9), Rock_4 (0,9×2,2×0,8), Rock_5 (1,3×1,7×1,3) | 2 230 | 3,0 MB |
| `Bushes.glb` | Plant_1 (1,6×0,9×1,6), Bush (1,9×1,5×1,8), Bush_Flowers (1,9×1,5×1,8) | 1 298 | 0,5 MB |
| `Flower Bushes.glb` | Petals_1, Plant_2, Plant_Flowers | 580 | 0,3 MB |
| `Flowers.glb` | Flower_1, Flower_2, Flower_1_Clump … Flower_5_Clump (0,2–0,5 j.) | 1 360 | 0,4 MB |
| `Grass.glb` | Grass_Small (0,5×0,4×0,3), Grass_Large_Extruded (0,7×0,5×0,5) | 574 | 0,7 MB |

Ultimate Modular Ruins zawiera też własną roślinność (OBJ/FBX): `Tree_1–3`, `DeadTree_1–3`, `Bush_1x1`, `Bush_2x1`, `Bush_2x2`, `Bush_Large`, `Bush_Round`, `Grass`.

---

## 5. Ruiny

### 5.1. Ultimate Modular Ruins Pack (Quaternius, CC0) — FBX/OBJ/Blend

Siatka modułowa 2 × 2 j. Przy skrętach o 90° kolejną ścianę obraca się o 180° (patrz `How-To-Use.txt`).

| Grupa | Modele |
|---|---|
| Ściany | Wall (2,0×2,0×0,29), Wall_Half (1,0×2,0), Wall_Broken, Wall_Overgrown, Wall_Hole, Wall_Double_Broken (2,0×1,0×0,57), Wall_Double_Hole, Wall_ArchGothic, Wall_ArchRound, Wall_ArchRound_Broken (4,0×4,0), Wall_ArchRound_Overgrown, Wall_ArchRound_Overgrown_Broken |
| Łuki i krzywe | Arch_Gothic, Arch_Gothic_RoundColumn, Arch_Round (3,1×3,5), Arch_Round_RoundColumn, Curve_1, Curve_1_Overgrown, Curve_2, Curve_2_Overgrown |
| Kolumny i podpory | Column_Round (0,66×4,0), Column_Round_Short (0,49×1,83), Column_Square, Column_BridgeSupport, Support_Center, Support_Left, Support_Right, Support_Tall |
| Podłogi i schody | Floor_Standard, Floor_Standard_Half, Floor_Squares, Floor_SquareLarge, Floor_Diamond, Floor_Hole_Corner, Floor_Hole_Straight, Floor_Tree, Stairs, Stairs_2, Trapdoor, BridgeSection |
| Drzwi i okna | Doors_GothicArch(_Covered), Doors_RoundArch(_Covered), Window_Bars, Window_Bars_Overgrown, Window_Bars_Double_Overgrown, Window_Open, Window_Open_Double |
| Gruz i detale | Brick (0,53×0,32), Bricks (1,8×0,55×1,6), Pot1–3 i wersje `_Broken`, Skull, Candles_1, Candles_2, Torch (0,28×1,17), Flag_Wall, Flag_Wall2, Flag_GothicArch, Flag_RoundArch, Rail_Corner, Rail_Divider, Rail_Straight |
| Posągi | Statue_Fox (1,35×3,75), Statue_Stag (2,3×4,6) |
| Rekwizyty | Barrel, Crate, Cart, Chest, Chest_Gold, Bookcase_Empty, Bookcase_Full, BearTrap_Open, BearTrap_Closed |
| Roślinność | Tree_1–3, DeadTree_1–3, Bush_* (5), Grass |
| Postać | Character_Animated (patrz 3.2) |

### 5.2. Dungeon_Ruins (Avramania) — GLB

`mdvl_dungeon_` + arch_01, bars_01, chest_01, corner_01, door_cell_01, **flame_01** (animacja `burn_loop`, 104 trójkąty), floor_01, junction_01, pillar_01, rubble_01, skull_01, stair_01, vault_01, vault_end_01, wall_01, wall_torch_01, web_01. Wymiary i liczby trójkątów są w `Dungeon_Ruins/Contents.csv`.

---

## 6. Rekwizyty

### 6.1. Fantasy Props MegaKit (Quaternius) — glTF + .bin + wspólne tekstury

94 modele: Anvil, Anvil_Log, Axe_Bronze, Bag, Banner_1(_Cloth), Banner_2(_Cloth), Barrel, Barrel_Apples, Barrel_Holder, Bed_Twin1/2, Bench, BookGroup_*, BookStand, Book_*, Bookcase_2, Bottle_1, Bucket_Metal, Bucket_Wooden_1, Cabinet, Cage_Small, CandleStick(_Stand, _Triple), Candle_1/2, Carrot, Cauldron, Chain_Coil, Chair_1, Chalice, Chandelier, **Chest_Wood**, Coin, Coin_Pile, Coin_Pile_2, Crate_Metal, Crate_Wooden, Dummy, FarmCrate_*, Key_Gold, Key_Metal, Lantern_Wall, Mug, Nightstand_Shelf, Peg_Rack, Pickaxe_Bronze, Pot_1(_Lid), Potion_1, Potion_2, Potion_4, Pouch_Large, Rope_1–3, Scroll_1/2, Shelf_*, Shield_Wooden, SmallBottle(s_1), Stall_Cart_Empty, Stall_Empty, Stool, Sword_Bronze, Table_*, Torch_Metal, Vase_2, Vase_4, Vase_Rubble_Medium, WeaponStand, Whetstone, Workbench(_Drawers).

Wybrane wymiary:
- `Chest_Wood`: 1,28×0,72×0,76, z osobnymi węzłami `Chest_Wood_Base` i `Chest_Wood_Lid`, więc wieko można animować.
- `Sword_Bronze`: 0,27×1,13.
- `Barrel`: 0,7×0,9.
- `Crate_Wooden`: 0,84×0,93.
- `Bench`: 2,78×0,53.
- `Potion_1`: 0,11×0,14.
- `Coin_Pile`: 0,2×0,07.
- `Torch_Metal`: 0,22×0,65.

### 6.2. LowPolyFantasyVillage (CC0, generowane AI) — GLB

01 szyld karczmy, 02 pień z siekierą (0,68×0,8), 03 stół z taboretami, 04 kamienny mostek (6×3,7), 05 trzy mikstury, 06 donica z kwiatami, 07 płot (2,5×1,46), 08 skrzynia (0,76×0,8), **09 ognisko z kamieniami i polanami (1,0×0,65×1,0)**, **10 ławka (1,6×0,78)**, 11 dynie, 12 wózek, 13 latarnia na słupie (2,0 wys.), **14 drogowskaz (1,41×2,5)**, 15 bela siana, 16 kowadło na pniu, 17 skrzynki, 18 beczka, 19 studnia, 20 stragan.

---

## 7. Audio

| Paczka | Pliki (czas trwania w s) |
|---|---|
| **kenney_interface-sounds** (100) | back_001–004, bong_001, click_001–005 (0,01–0,10), close_001–004, confirmation_001–004 (0,29–0,54), drop_001–004, error_001–008, glass_001–006, glitch_001–004, maximize_001–009, minimize_001–009, open_001–004, pluck_001–002, question_001–004, scratch_001–005, scroll_001–005 (1,0), select_001–008, switch_001–007, tick_001/002/004, toggle_001–004 |
| **kenney_rpg-audio** (50) | beltHandle1–2, book*, chop, cloth1–4, clothBelt(2), creak1–3 (0,34–0,83), doorClose_1–4, doorOpen_1–2, drawKnife1–3 (0,40–0,48), dropLeather, **footstep00–09** (0,22–0,32), handleCoins (0,85), handleCoins2, handleSmallLeather(2), knifeSlice (0,60), knifeSlice2, metalClick, metalLatch (0,26), metalPot1–3 |
| **80-CC0-RPG-SFX** (80) | blade_01–03 (0,29–0,40), book_01–04, chain_01–03, creature_die_01 (1,06), creature_hurt_01–02, creature_misc_01–08, creature_monster_01–04, creature_roar_01–03, creature_slime_01–04, item_coins_01–04, item_gem_01–04, item_misc_01–06, item_stone_01–04, item_wood_01–03, lock_01–03, metal_01–03, misc_01–03, spell_01–02, spell_fire_01–07, stones_01–04, wood_01–05 |
| **spritepilot ambient** (12 pętli, każda 13,2 s, bezszwowe) | **forest**, **campfire**, **wind**, cave, dungeon, night, rain, rain-roof, river, ocean, desert-wind, city-night |
| Pliki luzem w `assets/` (ambient i muzyka) | Birds and Wind - Ambient (83,8 s), Birds, Wind and Synth V2 (252,7 s), Birds, Wind, Synth (Final) i (Final B Mix) (586 s) |

**Brakuje:** dedykowanego dźwięku rzutu kością. Nie pobrano też plików z Freesound (Sword slash, Forest birds) ani z SFXMint wymienionych w GDD.

---

## 8. Wybór dla MVP

### 8.1. Bohater — `Knight_Male` (Character Pack) ✅ rekomendacja

- Ten sam szkielet i zestaw animacji co goblin i NPC, więc spójne proporcje i jeden kod animacji.
- Animacje pokrywają cały MVP: `Idle`, `Walk`, `Run`, `SwordSlash` (atak STR), `RecieveHit`, `Death`, `Defeat`, `Victory`, `PickUp` (amulet i loot), `Roll`.
- Pełny hełm zasłania twarz, więc problem czarnej skóry dotyczy tylko dłoni (nadpisanie materiału `Skin`).
- glTF jest gotowy, nie potrzeba Blendera.
- Miecz `Sword_Bronze` (MegaKit) dopinamy do kości `Fist.R`.

**Alternatywa:** `Character_Animated` („Rogue”) z Ruins Pack. Jest ładniejszy i pasuje do ruin, ale wymaga konwersji FBX → GLB, ma inne proporcje niż goblin i NPC oraz walczy sztyletem zamiast mieczem.

### 8.2. Goblin — `Goblin_Male` (Character Pack) ✅

- Zielona skóra, kły, spodnie, bez nadpisywania materiałów.
- Pasuje do wszystkich trzech ścieżek: walka (`SwordSlash`, `Punch`, `RecieveHit`, `Death`), perswazja (`Defeat` jako poddanie się, `Victory`), kradzież (`Idle`, `SitDown` jako drzemka goblina).
- **Odrzucony:** `low-poly-goblin.glb`. Nie ma szkieletu ani animacji, ma ok. 20 tys. trójkątów (ok. 8× więcej niż reszta postaci) i nie pasuje stylem do pozostałych postaci. Odrzucony z powodów technicznych.
- **Zapasowy:** `GreenDemon` (Cute Monsters), gdyby `Goblin_Male` nie pasował wizualnie.

### 8.3. NPC leśniczy (łowca) — `Elf` (Character Pack) ✅

- Zielone ubranie, kapelusz, pas i złote detale. Najbliżej „leśnika” lub łowcy w paczce.
- Wymaga nadpisania koloru `Skin`.
- Animacje NPC: `Idle`, `SitDown`/`StandUp` (siedzi przy ognisku), `Victory` (odbiór amuletu).
- **Alternatywy:** `Viking_Male` (wojownik), `Knight_Golden_Male` (rycerz, jeśli bohater nie będzie rycerzem).

### 8.4. Ruiny — Ultimate Modular Ruins Pack (konwersja OBJ → GLB)

Ten sam autor i styl co natura i postacie. Preview paczki pokazuje dokładnie zarośnięte ruiny z GDD.

| Rola | Modele |
|---|---|
| Obrys ruin | `Wall`, `Wall_Half`, `Wall_Broken`, `Wall_Overgrown`, `Wall_Double_Broken` |
| Wejście | `Wall_ArchRound_Broken` lub `Arch_Round` |
| Kolumny | `Column_Round`, `Column_Round_Short` |
| Posadzka | `Floor_Standard`, `Floor_Squares` |
| Gruz | `Bricks`, `Brick`, `Pot1_Broken` |
| Detal / kryjówka goblina | `Statue_Fox` (motyw leśny), `Skull`, `Torch`, `Bush_1x1` (zarośnięcie) |

**Łącznie 17 plików do konwersji.** Uzupełnienia gotowe w glTF:
- `Vase_Rubble_Medium`, `Bag`, `Crate_Wooden` (MegaKit), czyli schowek goblina;
- `DeadTree_*` (Nature) na skraju ruin.

**Zapas bez konwersji:** `mdvl_dungeon_rubble_01`, `mdvl_dungeon_pillar_01` (inny styl, tylko awaryjnie).

### 8.5. Ognisko i obóz

| Rola | Model | Źródło |
|---|---|---|
| Ognisko | `09_campfire_with_stones_and_logs` | Village (GLB) |
| Płomień (animowany) | `mdvl_dungeon_flame_01` (`burn_loop`) nad ogniskiem i migające `PointLight` w kodzie. Jeśli płomień stylistycznie nie pasuje, zostaje sam materiał emisyjny i światło. | Dungeon_Ruins |
| Siedzisko | `10_wooden_bench` lub `Stool` | Village / MegaKit |
| Pień z siekierą | `02_tree_stump_with_an_axe_stuck_in_it` | Village |
| Zapasy | `Barrel`, `Crate_Wooden`, `Bucket_Wooden_1`, `Bag`, `Rope_1` | MegaKit |
| Drogowskaz do ruin | `14_wooden_signpost_with_three_arrows` | Village |
| **Skrzynia z lootem** | `Chest_Wood` (osobne wieko, więc animacja otwarcia) | MegaKit |
| Wizualizacje lootu | `Coin_Pile`, `Potion_1`, zioła: `Flower_1` / `Flower_1_Clump` | MegaKit / Nature |
| **Amulet** | brak modelu. Jawny placeholder (prymityw: torus i kula) | — |

### 8.6. Natura (zbiorcze GLB, wybór węzłów)

- Drzewa: `PineTree_1–5` (główny las), `NormalTree_1–5` (polana).
- Martwe drzewa: `DeadTree_1–10` (okolice ruin).
- `Rock_1–5`; krzewy: `Bush`, `Bush_Flowers`, `Plant_1`.
- `Grass_Small`, `Grass_Large_Extruded`; kwiaty: `Flower_*_Clump`.
- Pomijamy: `Palm Trees`, `Maple Trees`, `Birch Trees` (opcjonalnie później) oraz cały katalog `-zip` (duplikat w FBX).

### 8.7. Dźwięki

Wszystkie wybory poniżej wymagają odsłuchu (nie da się ich zweryfikować automatycznie). Nazwy docelowe zgodne z sekcją 10.

| Zdarzenie | Plik źródłowy | Docelowo |
|---|---|---|
| Klik / hover UI | kenney_interface `click_001`, `select_001` | `ui/click.ogg`, `ui/hover.ogg` |
| Otwarcie / zamknięcie panelu | `open_002`, `close_002` | `ui/open.ogg`, `ui/close.ogg` |
| Opcja dialogowa / nowy dialog | `question_001` | `ui/dialogue.ogg` |
| Akcja niedozwolona | `error_004` | `ui/error.ogg` |
| Postęp questa | `confirmation_002` | `ui/quest-update.ogg` |
| Ukończenie questa | `confirmation_004` i `item_gem_04` | `ui/quest-complete.ogg` |
| Ekwipunek | kenney_rpg `handleSmallLeather` | `ui/inventory.ogg` |
| Zamach mieczem | 80-CC0 `blade_01–03` (losowo) | `combat/swing-01..03.ogg` |
| Trafienie | kenney_rpg `knifeSlice`, `knifeSlice2` | `combat/hit-01..02.ogg` |
| Pudło | `blade_*` bez trafienia i `cloth1` | `combat/miss.ogg` |
| Goblin ranny / ginie / atakuje | 80-CC0 `creature_hurt_01–02`, `creature_die_01`, `creature_monster_01` | `combat/goblin-*.ogg` |
| Dobycie broni (start walki) | kenney_rpg `drawKnife1` | `combat/draw.ogg` |
| **Rzut kością** | **brak dedykowanego**. Tymczasowo sekwencja `item_wood_02` + `item_stone_02`/`04` (stuk po stole) | `dice/roll.ogg`, `dice/land.ogg` |
| Sukces / porażka testu | `confirmation_001` / `error_003` | `dice/success.ogg`, `dice/fail.ogg` |
| Kroki | kenney_rpg `footstep00–09` (losowo) | `world/footstep-00..09.ogg` |
| Otwarcie skrzyni | kenney_rpg `metalLatch` + `creak1` | `world/chest-open.ogg` |
| Monety | 80-CC0 `item_coins_01` | `world/coins.ogg` |
| Mikstura / zioła / amulet | `item_misc_01` / `cloth2` / `item_gem_01` | `world/pickup-*.ogg` |
| Ambient lasu (pętla) | `Birds and Wind - Ambient.ogg` (83,8 s, mniej powtarzalny). Zapas: spritepilot `forest` (13,2 s) | `ambient/forest.ogg` |
| Ognisko (pętla, pozycyjnie) | spritepilot `campfire` | `ambient/campfire.ogg` |
| Wiatr przy ruinach (pętla) | spritepilot `wind` | `ambient/wind.ogg` |
| Muzyka tła (opcjonalna, wyciszalna) | `Birds, Wind and Synth V2.ogg` (252,7 s) | `music/forest-theme.ogg` |

Wersje `Birds, Wind, Synth (Final)` i `(Final B Mix)` (po 9:46 min) są alternatywą dla muzyki, ale ważą więcej. Wybór po odsłuchu.

---

## 9. Proponowane konwersje (nie wykonane)

Wszystkie narzędzia uruchamiane przez `npx`, bez dodawania zależności do projektu. Wyniki trafiają do nowych plików w `apps/web/public/assets/`. Oryginały w `assets/` pozostają bez zmian.

| Co | Narzędzie | Operacja |
|---|---|---|
| Character Pack `.gltf` (3 postacie) | `@gltf-transform/cli` | `copy` → `.glb` (base64 → binarny), `prune` |
| MegaKit `.gltf` + `.bin` + PNG 2048² | `@gltf-transform/cli` | `copy` → `.glb`, `resize --width 1024` (lub 512), `dedup`, `prune` |
| Ruins OBJ (17 modeli, tylko kolory `Kd`) | `obj2gltf` | OBJ → GLB |
| Ruins `Character_Animated.fbx` (tylko jeśli wybrana alternatywa) | Blender (eksport glTF) lub FBX2glTF | FBX → GLB, weryfikacja klipów |
| Zbiorcze GLB natury | bez konwersji na start | Kopiujemy wybrane pliki, węzły wybieramy w kodzie. Ewentualny podział na pojedyncze GLB później, przy optymalizacji. |
| Village GLB (ok. 1,2 MB każdy) | `@gltf-transform/cli` | `resize --width 512` |
| Audio | ffmpeg (opcjonalnie) | Tylko kopia i zmiana nazwy. OGG pozostaje formatem głównym. |

---

## 10. Proponowana struktura `apps/web/public/assets/`

```
apps/web/public/assets/
├── models/
│   ├── characters/
│   │   ├── hero-knight.glb          # Knight_Male
│   │   ├── goblin.glb               # Goblin_Male
│   │   └── ranger-elf.glb           # Elf
│   ├── nature/                      # zbiorcze GLB, węzły wybierane w manifeście
│   │   ├── pine-trees.glb
│   │   ├── trees.glb
│   │   ├── dead-trees-a.glb
│   │   ├── dead-trees-b.glb
│   │   ├── rocks.glb
│   │   ├── bushes.glb
│   │   ├── grass.glb
│   │   └── flowers.glb
│   ├── ruins/                       # Ultimate Modular Ruins (OBJ → GLB)
│   │   ├── wall.glb, wall-half.glb, wall-broken.glb, wall-overgrown.glb,
│   │   ├── wall-double-broken.glb, wall-arch-round-broken.glb,
│   │   ├── column-round.glb, column-round-short.glb,
│   │   ├── floor-standard.glb, floor-squares.glb,
│   │   ├── bricks.glb, brick.glb, pot-broken.glb,
│   │   └── statue-fox.glb, skull.glb, torch.glb, bush-1x1.glb
│   ├── camp/
│   │   ├── campfire.glb, bench.glb, stump-axe.glb, signpost.glb
│   │   └── barrel.glb, crate.glb, bucket.glb, bag.glb, rope.glb
│   ├── items/
│   │   ├── chest-wood.glb           # interaktywna skrzynia (osobne wieko)
│   │   ├── sword-bronze.glb         # broń bohatera, dopinana do Fist.R
│   │   ├── coin-pile.glb
│   │   └── potion-red.glb
│   └── fx/
│       └── flame.glb                # Dungeon_Ruins flame_01 (burn_loop)
├── audio/
│   ├── ambient/   forest.ogg, campfire.ogg, wind.ogg
│   ├── ui/        click, hover, open, close, dialogue, error, quest-update, quest-complete, inventory
│   ├── combat/    swing-01..03, hit-01..02, miss, draw, goblin-hurt, goblin-die, goblin-attack
│   ├── dice/      roll, land, success, fail
│   ├── music/     forest-theme.ogg
│   └── world/     footstep-00..09, chest-open, coins, pickup-potion, pickup-herbs, pickup-amulet
└── textures/      # na razie pusty; tekstury pozostają osadzone w GLB
```

Zasady:
- Nazwy plików w kebab-case, bez spacji.
- Każdy plik w `public/assets/` ma wpis w `docs/ASSET_CREDITS.md`.
- Skala, rotacja, nazwa węzła i nadpisania materiałów należą do manifestu w kodzie (`apps/web/src/assets/manifest.ts`), nie do pliku modelu.
- Surowe paczki zostają w `assets/` (docelowo `assets-src/`), poza buildem.

Szacowany rozmiar wybranych assetów po optymalizacji: **ok. 25–30 MB**. Największą część zajmują zbiorcze GLB natury (ok. 15 MB). Można je później podzielić na pojedyncze węzły.

---

## 11. Luki i ryzyka

1. **Model amuletu nie istnieje.** Proponuję jawny placeholder z prymitywów Three.js.
2. **Brak dźwięku kości.** Tymczasowe złożenie z `item_wood`/`item_stone`. Opcjonalnie można pobrać paczkę Kenney „Casino Audio” (CC0, zawiera dźwięki kości), ale wymaga to Twojej zgody.
3. **Brak namiotu i elementów typowo obozowych** poza ogniskiem, ławką i pniem. Wystarczy na MVP.
4. **Licencje:** pominięte, bo projekt jest lokalny. Przed ewentualną publikacją trzeba wrócić do kolumn „info” w sekcji 1.
5. **Spójność stylu:** Village (malowane PBR, generowane AI) i Dungeon_Ruins (flat palette) różnią się od Quaterniusa. Ograniczamy je do 4–5 modeli obozu i sprawdzamy wizualnie w Etapie 1.
6. **Czarna skóra w Character Pack** wymaga nadpisania materiału w runtime (Knight tylko dłonie, Elf twarz i dłonie).
7. **Kierunek „przodu” postaci i dokładna skala** do zweryfikowania w podglądzie Three.js w Etapie 1.
