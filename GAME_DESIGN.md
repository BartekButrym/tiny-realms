# Tiny Realms — Forgotten Forest

## Design document and MVP implementation plan

**Version:** 1.0\
**Status:** assumptions approved for the start of implementation\
**Target platform:** desktop browser\
**Project language:** TypeScript\
**Working title:** Tiny Realms

---

## 1. Project goal

Build a small, playable fantasy RPG with an isometric 3D view, simple exploration, D&D-style dice
rolls and an AI agent acting as the Game Master (GM).

The project is also an experiment with AI agents in an interactive application. The AI should
enrich the narration and react to what the player does, but it **must not be responsible for the
deterministic game rules** (rolls, damage, inventory, quest completion conditions).

The first MVP should be a short, self-contained adventure that can be finished in one session.

### 1.1. MVP scope — approved

- One small location: **Forgotten Forest**.
- One isometric map.
- One player-controlled character.
- One NPC — the ranger.
- One enemy — the goblin.
- One chest with random loot.
- A simple inventory.
- D20 and D6 rolls.
- One quest: finding the ranger's lost amulet.
- An AI Game Master agent running a short adventure, dialogues and narration.
- Three ways to solve the main problem: persuasion, sneaking/theft or combat.

### 1.2. Out of MVP scope

> The approved expansion beyond the MVP is in [`docs/EXPANSION.md`](./docs/EXPANSION.md), which wins over this list.

Do not implement at first:

- multiplayer and network synchronisation;
- an open world, many maps or procedural level generation;
- an elaborate system of classes, levels, talents and magic;
- an economy, shops and crafting;
- an elaborate dialogue system with dozens of NPCs;
- autonomous simulation of NPC life;
- separate agents for each function;
- ragdoll physics, realistic collisions and a free-rotating camera;
- generating 3D models at runtime.

---

## 2. Visual vision and art direction

### 2.1. Style

The target style is **stylized low-poly 3D fantasy**: colourful, readable models with simplified
shapes, soft directional lighting and a clear contrast between bright clearings and the dark
forest.

The visual references provided point to:

- an isometric / oblique top-down view;
- three-dimensional conifers, rocks, grass and ruins;
- forest paths, clearings, campfires and small environment objects;
- slightly cartoony characters that are readable from afar;
- warm light on the clearing and cooler, darker forest edges;
- a simple, unobtrusive HUD.

Do not copy the exact look of any of the reference games. Use them as an art direction.

### 2.2. Rendering decision: real 3D

Choose **Three.js + React Three Fiber**, not sprite-based 2D.

Rationale:

- the target assets are 3D models;
- models can be rotated and animated without separate sprite sheets;
- trees, rocks, chests and ruins can be placed freely in the scene;
- an orthographic camera gives an isometric look without perspective distortion;
- the gameplay can still be simplified to movement on a logical 2D grid.

### 2.3. Camera and scene

- An orthographic camera, placed obliquely from above.
- The camera follows the player with gentle smoothing.
- The camera does not rotate in the MVP.
- No free zoom; at most one controlled zoom level.
- The world is a 3D scene, but the movement logic is based on an X/Z grid.
- Use directional shadows and a warm point light at the campfire.
- Limit the number of dynamic lights and expensive post-processing effects.

### 2.4. The Forgotten Forest map

One small map, roughly 24 × 24 logical cells. The size may change during prototyping.

Proposed areas:

1. **Forest clearing / camp** — the starting point, the ranger, the campfire and the chest.
2. **Forest path** — leads deeper into the forest; trees and rocks limit the way.
3. **Old ruin** — a small space with the goblin and the amulet.
4. **Hidden passage / side way** — an optional route to approach the goblin unseen.

Do not build a huge map. Readability and a short walk matter.

---

## 3. Gameplay loop and quest

### 3.1. Story premise

The ranger lost a family amulet while on patrol. It was last seen near the old ruins. A goblin
found the amulet and took it to its hideout.

The player has to find the amulet and return it to the ranger.

### 3.2. Quest flow

1. The player starts at the camp in the Forgotten Forest.
2. The player talks to the ranger.
3. The ranger explains that the amulet is lost and asks for help.
4. The player follows the path towards the ruins.
5. The player discovers the goblin and its hideout.
6. The player chooses how to solve the problem:
   - **Persuasion:** talk to the goblin and make a Charisma check (D20).
   - **Sneaking / theft:** a Dexterity check (D20) to take the amulet without a fight.
   - **Combat:** a turn-based duel, D20 attacks and D6 damage.
7. The player gets the amulet.
8. The player returns to the ranger.
9. The quest is completed and the player gets a reward.

### 3.3. Completion conditions

The quest is completed when:

- the player has the `ranger_amulet` item;
- the player talks to the ranger;
- the ranger takes the amulet back.

The goblin does not have to die. It can stay alive after a successful persuasion or theft.

### 3.4. Chest and loot

One chest near the camp. When opened, it gives one random item from a small, controlled table:

- 2–5 coins;
- a healing potion;
- a small amount of materials / herbs.

The roll must come from the game code, not from the LLM. The chest can be opened only once.

---

## 4. Game mechanics

### 4.1. Player stats

Four stats are enough for the MVP:

| Stat | Used for |
|---|---|
| Strength | melee attacks |
| Dexterity | sneaking, theft and dodging |
| Charisma | persuasion |
| Constitution | max HP |

Starting values should be simple and balanced by hand. Do not implement the full D&D system.

Sample character:

- HP: 20/20
- Strength: +2
- Dexterity: +2
- Charisma: +1
- Constitution: +2

### 4.2. Dice rolls

- D20: ability checks and attacks.
- D6: combat damage.
- The roll result is generated by the game engine.
- The UI shows a dice animation, then the result, the modifier and the difficulty class.
- A prototype can start with a 3D animation or an animated UI widget; the mathematical result
  always comes from the game logic.

Basic check: `total = d20 + modifier`

Success if `total >= difficultyClass`.

Critical rules of the simplified system:

- a natural 20 is a critical success;
- a natural 1 is a critical failure;
- otherwise the result is compared with the DC.

Do not present this as full compliance with the official D&D rules. It is our own simplified
system inspired by tabletop RPGs.

### 4.3. Combat

Minimal turn-based combat:

1. The player chooses "Attack".
2. The engine rolls D20 + Strength.
3. If the result reaches the goblin's AC, the attack hits.
4. The engine rolls D6 + any damage modifier.
5. The goblin's HP goes down.
6. If the goblin survives, it makes a simple attack.
7. The fight lasts until a victory, an escape or the player's defeat.

Do not require advanced pathfinding or combat animations. Readable states and short animations are
enough.

### 4.4. Movement and interactions

- Movement with WASD or the arrow keys.
- Movement on a logical grid, with smooth interpolation of the model.
- Interactive objects have an interaction range.
- The `E` key interacts with the nearest object.
- Clicking an object can be an additional way to interact.
- Collisions and movement blocks are defined by the map data, not by rigid-body physics.

---

## 5. AI agent — Game Master

### 5.1. The agent's role

The Game Master is the narrator and the host of the adventure. It should make the game react to
what the player does and make the dialogues feel more natural than a set of static lines.

The agent:

- runs the dialogue with the ranger and the goblin;
- describes places and discoveries;
- presents the consequences of the player's actions;
- proposes ability checks when there is a good reason;
- reacts to check results with narration;
- helps keep the quest's story consistent.

### 5.2. Limits of responsibility

**The game engine is the only source of truth about the game state.**

The agent must not:

- decide a roll result on its own;
- change HP, stats, the inventory or the number of coins;
- give the amulet without going through the game rules;
- mark the quest as completed;
- create objects that do not exist on the map;
- bypass the validation of action conditions.

The agent may:

- propose a check type and its difficulty from an allowed set;
- generate dialogue and narrative descriptions;
- choose one of the NPC's allowed intentions;
- interpret a roll result passed to it by the game.

### 5.3. Sample integration flow

1. The player chooses to talk to an NPC.
2. The frontend sends the backend the NPC id, the player's words and the current, limited context.
3. The backend gets the game state from the authoritative Game Engine / session.
4. The backend calls the language model with the Game Master instructions.
5. The model returns an answer in a structured format.
6. The backend validates the answer (e.g. with Zod).
7. The frontend shows the dialogue and any proposed check.
8. If the player accepts the check, the engine rolls.
9. The result goes to the next GM call, which describes the consequence.
10. The engine updates the game state by its own rules.

### 5.4. Proposed GM response contract

Sample TypeScript type:

```ts
type GameMasterResponse = {
  narration: string;
  speaker?: "ranger" | "goblin" | "narrator";
  options?: Array<{
    id: string;
    label: string;
    action:
      | "persuade_goblin"
      | "steal_amulet"
      | "start_combat"
      | "continue_dialogue";
  }>;
  proposedCheck?: {
    ability: "charisma" | "dexterity" | "strength";
    difficultyClass: number;
    reason: string;
  };
  emotion?: "neutral" | "friendly" | "hostile" | "afraid";
};
```

This format is illustrative. Before implementation it has to be fitted to the real flow and
validated on the backend.

### 5.5. Limiting the AI's freedom

- The GM works within a specific quest and known characters.
- The backend sends only the necessary context.
- Actions are chosen from an allowlist.
- Answers are validated against a schema.
- An unknown action or invalid JSON means a safe fallback to a static answer.
- Limit the answer length and the number of model calls.
- The API key never reaches the browser.
- The MVP needs no separate agent framework or multi-agent system. One server-side GM module with an
  LLM call and controlled tools is enough.

### 5.6. Cost and reliability

- AI calls only for dialogues and story events, not every game frame.
- Do not send the whole conversation history without limits; use a short summary and the current
  context.
- Add a timeout, error handling and a simple fallback.
- Add input/output length limits.
- Keep the API key in a backend environment variable.
- If the AI is unavailable, the player can still finish the quest with prepared fallback answers.

---

## 6. Technology stack

### 6.1. Frontend

| Area | Choice |
|---|---|
| Language | TypeScript |
| UI | React |
| Bundler/dev server | Vite |
| 3D | Three.js |
| React/3D integration | React Three Fiber |
| R3F helpers | @react-three/drei |
| UI and game state | Zustand |
| Data validation | Zod |
| Audio | Howler.js |
| Tests | Vitest + React Testing Library |

### 6.2. Backend

| Area | Choice |
|---|---|
| Runtime | Node.js |
| Language | TypeScript |
| HTTP API | Fastify |
| Validation | Zod |
| AI | The API of the chosen LLM vendor, behind a `GameMasterProvider` interface |
| Tests | Vitest |

The backend is needed mainly for safe communication with the LLM. There is no need to build
accounts, a database or a multiplayer system at first.

### 6.3. Libraries and documentation

- React: https://react.dev/
- Vite: https://vite.dev/
- Three.js: https://threejs.org/
- React Three Fiber: https://r3f.docs.pmnd.rs/
- Drei: https://drei.docs.pmnd.rs/
- Zustand: https://zustand.docs.pmnd.rs/
- Howler.js: https://howlerjs.com/
- Fastify: https://fastify.dev/
- Zod: https://zod.dev/
- Vitest: https://vitest.dev/

### 6.4. Why not Godot?

Godot is a good game engine, but this project puts the existing JavaScript/TypeScript/Node.js
experience and the AI integration first. React Three Fiber lets us build the game in a familiar web
ecosystem.

---

## 7. Assets — a concrete download list

The packs below are a starting proposal, not an obligation to use every model. Before adding an
asset to the repository, check the downloaded archive's contents, formats, license and whether the
model fits the rest of the scene visually.

**Prefer GLB/glTF**, because it works well with Three.js. If a pack has only FBX/OBJ/Blend, convert
the chosen models to GLB in Blender.

### 7.1. Environment — trees, rocks, vegetation

#### Quaternius — Ultimate Stylized Nature Pack

- Link: https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr
- Over 60 nature assets.
- Trees, rocks, bushes, flowers, grass and other environment pieces.
- FBX and GLB formats.
- License stated on the page: CC0 / Public Domain.
- **Recommendation: the main vegetation pack for the Forgotten Forest.**

This pack is especially interesting because its stylised look matches the references.

#### Quaternius — Texture Fantasy Nature Pack

- Link: https://quaternius.com/packs/texturedfantasynature.html
- Fantasy-themed trees, flowers, bushes and mushrooms.
- Gradient-based textures.
- FBX, OBJ and Blend formats.
- License: CC0.
- **Recommendation: an optional addition, if the models fit the main pack's style.**

Do not mix several tree sets with very different geometry and colours without a reason.

### 7.2. Hero and goblin

#### Quaternius — Ultimate Animated Character Pack

- Link: https://quaternius.com/packs/ultimatedanimatedcharacter
- Over 50 animated characters.
- Includes many animations.
- FBX, OBJ and Blend formats.
- License: CC0.
- **Recommendation: review the models and pick a hero that fits the game's style.**

Note: the page lists FBX/OBJ/Blend, not GLB. If a model is chosen, convert it to GLB in Blender and
check that the skeletal animations export correctly.

#### Quaternius — Cute Animated Monsters Pack

- Link: https://quaternius.com/packs/cutemonsters
- 21 animated monsters.
- Textures and animations.
- The listed formats include glTF.
- License: CC0.
- **Recommendation: the first pack to check for a goblin or another small enemy.**

Do not assume the pack contains a goblin as such — check the previews and the downloaded models. If
there is no suitable goblin, use the best-fitting small monster or a simple placeholder for the
MVP. Do not buy or create an extra model only to reproduce the concept's goblin exactly.

#### Quaternius — Ultimate Monsters

- Link: https://quaternius.com/packs/ultimatemonsters.html
- 50 animated monsters.
- Formats include glTF.
- License: CC0.
- **Recommendation: an alternative enemy library; worth checking whether any model can play the
  goblin.**

### 7.3. Chests, items, weapons and camp pieces

#### Quaternius — Fantasy Props MegaKit

- Link: https://quaternius.com/packs/fantasypropsmegakit
- Over 200 medieval props.
- Chests, weapons, tools, potions, furniture, stalls and other objects.
- Formats include glTF.
- CC0 for the free content named by the author; the page separates the free part from the full set.
- **Recommendation: the source of the chest, weapons, potions and small items.**

When downloading, make sure the chosen models are in the free version of the pack.

#### Quaternius — Medieval Village Pack

- Link: https://poly.pizza/bundle/Medieval-Village-Pack-NsHhjhlrfY
- Medieval buildings and props.
- Among others houses, fences, paths, barrels, benches, a campfire, chests and a well.
- FBX and GLB formats.
- License: CC0.
- **Recommendation: use single pieces, e.g. a bench, a campfire, a fence or stone ruin fragments.**

There is no need to build a village — the pack is a source of single props.

#### Kenney — Fantasy Town Kit

- Link: https://kenney.nl/assets/fantasy-town-kit
- 160 modular pieces.
- Buildings, walls, fences and pieces of a medieval town.
- Low-poly models.
- License: CC0.
- **Recommendation: optional ruin pieces or small buildings.**

Kenney models may have a slightly different character from the chosen Quaternius models. Before
using them, check that they look good together.

### 7.4. Proposed minimal asset set for the MVP

At first download only:

1. Quaternius Ultimate Stylized Nature Pack — trees, bushes, rocks and grass.
2. Quaternius Cute Animated Monsters Pack — look for an enemy.
3. Quaternius Ultimate Animated Character Pack — pick a hero.
4. Quaternius Fantasy Props MegaKit — a chest, a potion, weapons and props.
5. Quaternius Medieval Village Pack — optionally a campfire, a bench and ruin pieces.

Do not download every possible pack and do not import whole packs into the scene. First prepare a
small catalog of the chosen models.

### 7.5. Asset pipeline

1. Download the pack archive.
2. Check the files and the license.
3. Choose only the models you need.
4. If a model is not GLB/glTF, open it in Blender.
5. Check the materials, textures, scale and axis orientation.
6. Export to GLB.
7. If the model has animations, check their export and clip names.
8. Add the file to `public/assets/models/`.
9. Record the source and the license in `ASSET_CREDITS.md`.

Important:

- unify the model scale;
- agree on a common "forward" direction for characters;
- check that textures are included or correctly referenced;
- avoid needlessly large textures;
- do not assume that every model in a pack has animations.

---

## 8. Sound and audio

### 8.1. Recommended packs

#### Kenney — RPG Audio

- Link: https://kenney.nl/assets/rpg-audio
- 50 audio files.
- Category: RPG, footsteps, weapons and action effects.
- License: CC0.
- **Recommendation: the basic set of action sounds for the MVP.**

#### Kenney — Interface Sounds

- Link: https://kenney.nl/assets/interface-sounds
- 100 interface effects.
- Clicks, buttons, switches and confirmations.
- License: CC0.
- **Recommendation: HUD, inventory, buttons and interactions.**

#### Kenney — UI Audio

- Link: https://kenney.nl/assets/ui-audio
- 50 interface effects.
- License: CC0.
- **Recommendation: an alternative or addition to Interface Sounds. No need to download both at the
  very start.**

### 8.2. Specific effects from Freesound

#### Sword slash — colorsCrimsonTears

- Link: https://freesound.org/people/colorsCrimsonTears/sounds/580307/
- A short sword slash effect.
- WAV, about 0.44 s.
- License: CC0.
- **Use: the player's attack.**

#### Forest birds — Magnesus

- Link: https://freesound.org/people/Magnesus/sounds/723913/
- A looped ambient of birdsong recorded in a Polish forest.
- WAV, about 27 s.
- License: CC0.
- **Use: the Forgotten Forest background.**

#### Forest Ambient LOOP — Imjeax

- Link: https://freesound.org/people/Imjeax/sounds/427400/
- A forest ambient prepared for looping.
- The license and source information are on the recording's page.
- **Note: check the licenses of all the component recordings and the author's terms before
  distribution. If in doubt, use a CC0 recording instead of this file.**

### 8.3. An additional source — D&D Soundboard

- Link: https://sfxmint.com/soundboard/dnd
- A set of short fantasy effects: dice rolls, swords, magic, monsters, a chest, coins and ambients.
- The page states CC0 and allows downloading.
- **Recommendation: especially useful for finding a dice-roll sound and a chest opening.**
- Before use, check the license terms on the page and keep a copy of the license information.

### 8.4. Minimal MVP sound list

| Event | Proposed source |
|---|---|
| UI click | Kenney Interface Sounds |
| Opening the inventory | Kenney Interface Sounds |
| D20 roll | SFXMint D&D Soundboard |
| D6 roll | the same roll effect or a variant |
| Sword attack | Freesound Sword Slash |
| Hit / strike | Kenney RPG Audio |
| Footsteps | Kenney RPG Audio |
| Opening the chest | SFXMint D&D Soundboard |
| Campfire | SFXMint D&D Soundboard or another verified CC0 file |
| Forest ambient | Freesound Forest birds |
| Quest completion sound | Kenney Interface Sounds or a custom effect |

Play audio through Howler.js. Loop the ambient sounds, and play one-shot effects with volume
control. Add a way to mute sounds and music.

---

## 9. Repository structure

Proposed monorepo structure:

```text
tiny-realms/
├── apps/
│   ├── web/
│   │   ├── public/
│   │   │   └── assets/
│   │   │       ├── models/
│   │   │       ├── textures/
│   │   │       └── audio/
│   │   └── src/
│   │       ├── app/
│   │       ├── components/
│   │       ├── game/
│   │       │   ├── scene/
│   │       │   ├── camera/
│   │       │   ├── entities/
│   │       │   ├── systems/
│   │       │   ├── mechanics/
│   │       │   ├── map/
│   │       │   └── ui/
│   │       ├── store/
│   │       ├── audio/
│   │       └── main.tsx
│   └── server/
│       └── src/
│           ├── routes/
│           ├── game-master/
│           ├── providers/
│           ├── schemas/
│           └── index.ts
├── packages/
│   └── shared/
│       └── src/
│           ├── types/
│           ├── schemas/
│           └── constants/
├── docs/
│   ├── GAME_DESIGN.md
│   └── ASSET_CREDITS.md
├── .env.example
├── package.json
└── README.md
```

This is a proposal, not a strict requirement. If a monorepo makes the start harder, begin with one
Vite project and a separate backend folder.

### 9.1. Division of responsibility

**Frontend**

- rendering the scene;
- movement and interactions;
- HUD, dialogues, inventory;
- dice animations;
- local storage of the current session state;
- audio playback.

**Game Engine (TypeScript, independent of React)**

- roll rules;
- stats and HP;
- combat;
- inventory;
- quest state;
- interactions and validation of allowed actions.

The Game Engine should be as pure a logic layer as possible, testable without rendering the scene.

**Backend**

- LLM calls;
- validation of GM answers;
- hiding the API key;
- timeouts and fallbacks;
- control of the context sent to the model.

---

## 10. Data model — a proposal

```ts
type ItemId =
  | "ranger_amulet"
  | "health_potion"
  | "herbs"
  | "coins";

type QuestStatus =
  | "not_started"
  | "active"
  | "amulet_found"
  | "completed";

type GameState = {
  player: {
    hp: number;
    maxHp: number;
    stats: {
      strength: number;
      dexterity: number;
      charisma: number;
      constitution: number;
    };
    inventory: Array<{
      id: ItemId;
      quantity: number;
    }>;
    coins: number;
  };
  goblin: {
    hp: number;
    maxHp: number;
    alive: boolean;
    hasAmulet: boolean;
    disposition: "hostile" | "neutral" | "friendly";
  };
  quest: {
    id: "lost_amulet";
    status: QuestStatus;
  };
  chest: {
    opened: boolean;
  };
};
```

This is a starting model. The coding agent should refine it and separate the domain types from the
UI state.

---

## 11. UI / UX

Minimal interface:

- the main game view takes most of the screen;
- the player's HP bar;
- a small inventory / shortcut panel;
- a coin counter;
- a dialogue panel with the character's name;
- a dice panel with the result and a description of the check;
- a small quest log;
- a visible interaction hint, e.g. `E — Talk`.

The interface should be readable but must not cover the world. Match it visually to fantasy: warm,
muted colours, subtle frames, simple icons.

### 11.1. Dice roll UX

When a check starts:

1. show the check type and the stake;
2. play the roll sound;
3. show the dice animation;
4. show the die result;
5. show the modifier and the final total;
6. show success or failure;
7. pass the result to the GM so it can write a narrative comment.

The result must be visible and understandable. Do not hide the math behind an AI description.

---

## 12. Implementation plan

The order matters more than the time estimate. Do not move to the next stage while the basic flow
of the previous one does not work.

### Stage 0 — project setup

- Create the repository and a Vite + React + TypeScript app.
- Add a Fastify backend.
- Add Zustand, R3F, Drei, Zod and Howler.
- Set up linting, formatting and tests.
- Create the asset folder and the `ASSET_CREDITS.md` file.

**Done when:** the app starts locally, the backend answers a health check and the tests run.

### Stage 1 — 3D scene and camera

- Create the terrain and a simple grid.
- Add an orthographic camera.
- Add a directional light and an ambient light.
- Import a few trees, rocks and path pieces.
- Build the first clearing and a piece of forest.

**Done when:** there is a readable Forgotten Forest scene in the target art direction.

### Stage 2 — character and movement

- Import the player model.
- Add idle and walk, if available.
- Add WASD movement on the grid.
- Add smooth movement and turning of the character towards the direction of travel.
- Block cells taken by obstacles.
- Add a camera that follows the player.

**Done when:** the player can walk from the camp to the ruins and does not pass through obstacles.

### Stage 3 — interactions and the quest without AI

- Add the ranger and the goblin.
- Add the chest.
- Add interaction with the E key.
- Add basic dialogue windows.
- Add a quest state machine.
- Implement the three ways of getting the amulet.
- Add the inventory and loot.

**Done when:** the quest can be finished without the LLM integration, using simple static dialogues.

### Stage 4 — dice and combat

- Implement D20 and D6.
- Add unit tests for the rules.
- Add a roll visualisation.
- Add turn-based combat.
- Add the goblin's and the player's HP.
- Add victory and defeat conditions.

**Done when:** combat and ability checks work deterministically for a given RNG result.

### Stage 5 — AI Game Master

- Define the `GameMasterProvider` interface.
- Add a dialogue endpoint in Fastify.
- Add the GM system prompt.
- Add a Zod schema for the answer.
- Add a limited game context.
- Add narration for the conversations with the ranger and the goblin.
- Handle check results.
- Add a timeout, a fallback and an answer length limit.

**Done when:** the GM runs the quest, reacts to roll results and cannot change the game state on its
own.

### Stage 6 — audio and polish

- Add the forest ambient.
- Add footsteps, attack, hit, chest and UI sounds.
- Add interaction animations.
- Polish the lighting and colours.
- Add a start screen and a quest-complete screen.
- Add session saving in localStorage, if time allows.

**Done when:** the whole adventure can be played from start to finish without manual help from a
developer.

---

## 13. MVP acceptance criteria

The MVP is done when:

- [ ] The game runs in a desktop browser.
- [ ] The scene has a fixed orthographic camera and an isometric look.
- [ ] The Forgotten Forest map has the camp, the path and the ruins.
- [ ] The player moves around the map and does not pass through obstacles.
- [ ] The player can talk to the ranger.
- [ ] The player can interact with the goblin.
- [ ] The player can open the chest only once.
- [ ] The chest gives a random item.
- [ ] The inventory shows the items collected.
- [ ] D20 works for ability checks.
- [ ] D6 works for damage.
- [ ] The fight with the goblin can end in victory or defeat.
- [ ] The player can get the amulet through persuasion, sneaking/theft or combat.
- [ ] The player can return the amulet to the ranger.
- [ ] The quest changes its state to completed.
- [ ] The Game Master runs the dialogue and reacts to check results.
- [ ] An AI API error does not block finishing the quest.
- [ ] The agent cannot directly change HP, the inventory or the quest state.
- [ ] Basic sounds and the ambient work.
- [ ] Assets have documented sources and licenses.

---

## 14. Testing

Priority unit tests:

- the D20 result and the modifier;
- a natural 1 and a natural 20;
- an ability check against a DC;
- D6 damage;
- an enemy's death;
- adding and removing items;
- opening the chest only once;
- quest state transitions;
- completing the quest after handing over the amulet;
- rejecting invalid GM answers.

Integration tests:

- talking to an NPC → a proposed check → a roll → narration;
- the goblin → combat → getting the amulet → back to the ranger;
- an LLM error → fallback → play continues.

---

## 15. Rules for the coding agent

The coding agent should work iteratively instead of trying to generate the whole game in one step.

1. First read this document and propose an order of work.
2. Before implementing a larger module, describe the plan and the files that will change.
3. Implement small, runnable vertical slices of functionality.
4. After every change run TypeScript, lint and the relevant tests.
5. Do not add libraries without a reason.
6. Do not introduce multiplayer, a database or extra agents without a clear need.
7. Do not replace working game mechanics with LLM-generated text.
8. Do not create placeholders that pretend to be finished functionality.
9. If a model or asset is not available, use an explicit placeholder and describe what is missing.
10. Keep `README.md` and `ASSET_CREDITS.md` up to date.

### The agent's first task

Once this document is in the repository as `GAME_DESIGN.md`, start with **Stage 0 and Stage 1**. Do
not implement the whole quest or the LLM integration yet.

The first demonstrator should be a small part of the Forgotten Forest with an orthographic camera, a
few trees, rocks, a path and a character placeholder. First confirm that the chosen assets look good
together and give the expected visual style.

---

## 16. Design decision log

| Area | Decision |
|---|---|
| Name | Tiny Realms |
| First adventure | Forgotten Forest |
| Genre | Small isometric fantasy RPG |
| Graphics | Stylized low-poly 3D |
| Rendering | Three.js + React Three Fiber |
| Camera | Orthographic, fixed, oblique |
| Movement | A logical 2D grid in a 3D world |
| Frontend | React + TypeScript + Vite |
| State | Zustand |
| Backend | Node.js + Fastify |
| Validation | Zod |
| Audio | Howler.js |
| AI | One Game Master agent on the backend |
| Game rules | Deterministic TypeScript, not an LLM |
| Dice system | D20 and D6 |
| Quest | Recovering the ranger's amulet |
| Quest solutions | Persuasion, theft/sneaking, combat |
| Multiplayer | Out of the MVP |
| Database | Out of the MVP |
| Desktop/Electron | Out of the MVP; the browser first |

---

## 17. Possible extensions after the MVP

> The approved expansion (stages 7–17) is in [`docs/EXPANSION.md`](./docs/EXPANSION.md).

Only after the first adventure is finished, consider:

- more locations and quests;
- more NPCs and enemies;
- long-term memory for the Game Master;
- richer ability checks;
- generating quests from a controlled set of templates;
- new items and equipment;
- saving several adventures;
- procedural map variants;
- a desktop mode through Electron or Tauri;
- extra visual effects and animations.

The most important development rule: first finish one short, playable adventure. Only then grow the
world and the AI's autonomy.

---

## 18. Sources and license notes

Asset sources named in this document:

- [Quaternius — Ultimate Stylized Nature Pack](https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr)
- [Quaternius — Ultimate Animated Character Pack](https://quaternius.com/packs/ultimatedanimatedcharacter)
- [Quaternius — Cute Animated Monsters Pack](https://quaternius.com/packs/cutemonsters)
- [Quaternius — Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html)
- [Quaternius — Fantasy Props MegaKit](https://quaternius.com/packs/fantasypropsmegakit)
- [Quaternius — Medieval Village Pack](https://poly.pizza/bundle/Medieval-Village-Pack-NsHhjhlrfY)
- [Quaternius — Texture Fantasy Nature Pack](https://quaternius.com/packs/texturedfantasynature.html)
- [Kenney — Fantasy Town Kit](https://kenney.nl/assets/fantasy-town-kit)
- [Kenney — RPG Audio](https://kenney.nl/assets/rpg-audio)
- [Kenney — Interface Sounds](https://kenney.nl/assets/interface-sounds)
- [Kenney — UI Audio](https://kenney.nl/assets/ui-audio)
- [Freesound — Sword Slash](https://freesound.org/people/colorsCrimsonTears/sounds/580307/)
- [Freesound — Forest Birds](https://freesound.org/people/Magnesus/sounds/723913/)
- [Freesound — Forest Ambient LOOP](https://freesound.org/people/Imjeax/sounds/427400/)
- [SFXMint — D&D Soundboard](https://sfxmint.com/soundboard/dnd)

**Licenses:** the license information in this document reflects the descriptions on the source pages
checked while the specification was prepared. Before publishing the game, check the license of each
downloaded file again and keep a copy of the page/license. CC0 is preferred, but do not assume that
every file on a site or in a pack has the same terms. For Freesound, always check the license on the
page of the specific recording. For every file used, record the author, the source, the license and
any required attribution in `ASSET_CREDITS.md`.
