# Tiny Realms — Architecture

Accepted architectural decisions. Changes need approval (see `AGENTS.md`).

## Packages (npm workspaces)

| Package | Role | Depends on |
|---|---|---|
| `apps/web` | 3D rendering (R3F), UI/HUD, input, audio (Howler), API client | `shared`, `engine` (from Stage 2) |
| `apps/server` | Fastify: health check and the AI Game Master endpoint | `shared`, `@anthropic-ai/sdk` |
| `packages/engine` | game rules as a pure reducer `applyAction(state, action, rng) → { state, events }` | — |
| `packages/shared` | the web ↔ server network contract: types, Zod schemas, constants | `zod` |

The `shared` and `engine` packages export their `.ts` sources directly. Vite and tsx compile them
on the fly, so there is no separate package build step.

## Decisions

1. **Authoritative state in the browser.** The engine runs on the client and is the only source of
   truth about the game state. Zustand is only an adapter: it holds the state returned by the
   engine and the UI state. React components never change the game state directly.
2. **Stateless backend.** No sessions and no database. The frontend sends a limited context built
   by the engine; the backend validates it (Zod), calls the LLM and validates the answer.
3. **The AI Game Master only proposes.** Options and checks from the GM's answer are filtered
   through an allowlist. Only the engine rolls dice and changes the state.
4. **RNG injected into the engine.** Rule tests are deterministic.
5. **An engine without environment dependencies.** `packages/engine/tsconfig.json` includes neither
   the DOM libraries nor the Node types, so importing a browser or Node API fails the type check.
6. **Communication through `/api/*`.** In development Vite proxies these requests to the backend,
   so there is no CORS to configure. The LLM API key stays only in the backend's environment
   variables.
7. **Raw assets outside the repository.** The `assets/` folder (about 0.8 GB) is ignored by git.
   Only the selected and optimised files in `apps/web/public/assets/` go into the game
   (see `ASSET_CATALOG.md`).

## Stage 2: character movement

8. **Continuous movement on the X/Z plane with collisions from map data.** The GDD calls for a
   "logical 2D grid". The player position is in grid units (1 unit = 1 cell), but movement is
   continuous rather than cell by cell. Trees and rocks stand at irregular places, not in cell
   centres, so obstacles are circles (`CircleObstacle`) derived from the forest layout, not
   occupied cells. There is no rigid-body physics. On a collision the character slides along the
   obstacle. Movement is computed in steps of ≤ 0.1 units, so the character cannot pass through an
   obstacle even on a long frame. It stays within the 24 × 24 map bounds.
   - Engine: `packages/engine/src/movement/` (`stepMovement`, `isPositionFree`, `PLAYER_MOVEMENT`).
   - Since stage 8 of the expansion the world is 108 × 108 with more obstacle shapes (decisions
     62–64); the principles here still hold.
   - Map data: `apps/web/src/game/forestMap.ts`. The same deterministic forest layout is used for
     rendering and for collisions, so "what you see is what blocks". Tree and rock collision radii
     are in `apps/web/src/scene/forest/colliders.ts`. The model trunks are about 0.1 units thick,
     so a tree's radius also covers its lowest branches. Rock radii were measured from the GLB
     vertices.
   - When interactive objects (chest, campfire, NPCs) arrive in Stage 3, they join `obstacles` as
     more circles.
9. **Frame flow.** At the start of every frame `PlayerController` (`useFrame` with priority −1)
   reads the keyboard, turns the screen direction into a world direction and calls
   `useGameStore.movePlayer`, which calls the engine. Later in the same frame `Player` (model and
   animations) and `IsometricCamera` read the state through `getState()`, without subscriptions
   and without a React render every frame. Components never write the position.
10. **Animation and camera are visual only.** The model's rotation, the Idle ↔ Walk transitions
    (0.2 s) and the camera follow are smoothed exponentially, independent of FPS
    (`game/motion/smoothing.ts`), and do not affect the game state. The Walk clip speed is
    `speed / walkClipSpeed`, where `walkClipSpeed` (0.85 units/s) was measured from the foot
    movement in the clip. So the feet do not slide on the ground after a speed change.
11. **The canvas renders every frame** (`frameloop="always"` instead of Stage 1's `"demand"`),
    because the character is animated and the camera moves.

## Stage 3: NPCs and interactions

12. **An interactive object = an id + a type.** The engine defines `Interactable`
    (`packages/engine/src/interaction/`): `id`, `type` (`npc` | `enemy` | `chest`), position,
    interaction range and collision radius. The type says what an interaction means for the rules
    (talk, confrontation, chest), and the `id` names the specific object that the game state and the
    dialogues refer to. The Forgotten Forest objects (`ranger`, `goblin`, `camp_chest`), with their
    names and prompt labels, are in `apps/web/src/game/interactables.ts`.
13. **The engine finds the nearest object.** `findNearestInteractable` returns the object nearest
    to the player among those whose range the player stands in (centre distance ≤
    `interactionRange`; ties are broken by `id`, so the result does not depend on order). The store
    recomputes it only when the player position changes and writes only a change of
    `nearbyInteractableId`, so the HUD rarely re-renders. On `E` the object is found again from the
    current position, not from the remembered prompt.
14. **Interactive objects block movement.** Their collision circles (`interactableObstacles`) are
    part of the world's collision map. The goblin's follows the game state (decision 38).
15. **Static dialogues in the future GM format.** Dialogue scripts
    (`apps/web/src/i18n/*/conversations.ts`) are lists of `{ speaker, text }` lines, where
    `speaker` is `ranger` | `goblin` | `narrator`, as in the GM response contract (GDD 5.4). The
    dialogue flow is made of pure functions (`startDialogue`, `advanceDialogue`). An open dialogue
    keeps its own lines, so in Stage 5 GM lines can go to the same panel and the static scripts
    become fallback answers. Dialogues do not change the game state. During a dialogue
    `movePlayer` treats input as no movement, and the hero turns to face the other speaker.
16. **Interaction keys outside the frame loop.** `E`, `Space`, `Enter` and `Esc` are single events,
    not a held state, so a `keydown` listener handles them (`game/input/interactionKeys.ts`, wired
    in `App` through `useInteractionKeys`), not `useFrame`. Auto-repeat is ignored (holding `E` does
    not skip through the dialogue). `Space` and `Enter` on a focused button are left to the button,
    so two lines are not skipped at once.
17. **Object visuals only read.** NPCs (`scene/components/Npc.tsx`) play the Idle clip and turn to
    the player when the player is close. The ring under the nearest object (`InteractionMarker`) and
    the HUD prompt read the store and write nothing. Shared model preparation (a skeleton-aware
    clone, matte materials, colour overrides) is in `scene/assets/prepareModel.ts`.

## Stages 4–5: RPG mechanics in the engine

18. **Rules as pure functions on two levels.** Every mechanic has a pure function that resolves
    already rolled dice (`resolveD20`, `resolveAbilityCheck`, `resolveAttack`, `resolveDamage`,
    `pickLootEntry`, `nextQuestStatus`) and a thin function that rolls dice with the injected `Rng`
    and calls the first one (`rollAbilityCheck`, `performAttack`, `rollLoot`). Tests check the rules
    on specific dice results, without mocking randomness.
19. **`Rng = () => number` in [0, 1).** `createSeededRng` (mulberry32) gives repeatable playthroughs,
    and `rngForRolls([{ sides: 20, value: 17 }])` sets exact die faces in tests. A value outside
    [0, 1) is an error (`nextRandom`). Rule code never calls `Math.random`.
20. **Stats are modifiers.** `strength: 2` means "+2 to the roll", as in the sample character of
    GDD 4.1, not a D&D-style ability score. Modifiers are a list of `{ source, value }`, so the UI
    can show the whole sum (GDD 11.1). From the modifiers: max HP = 16 + 2 × CON (the GDD hero has
    20) and AC = 10 + DEX. Since stage 12 levels add to max HP (decision 93).
21. **Criticals.** A natural 20 always succeeds and a natural 1 always fails, whatever the DC/AC
    and the modifiers. In combat a critical hit doubles the damage dice (2 × d6). A hit deals at
    least 1 damage.
22. **One reducer changes the game state.** `applyAction(state, action, rng) → { state, events }`
    (`game/applyAction.ts`) does not mutate its input. A disallowed action returns the same state
    object and one `action_rejected` event with a reason, and uses no randomness. Wrong calls (e.g.
    negative damage, a face of 21 on a d20) throw, because they are programmer errors, not player
    errors. Quests are named by id in the actions; the ids of the goblin approaches
    (`persuade_goblin`, `steal_amulet`) match the GM allowlist of GDD 5.4 (decision 88).
23. **Events describe, they do not change.** A `GameEvent` (roll, attack, quest change, loot,
    healing…) carries the full roll results: the natural roll, modifiers, total and target. The UI
    animates dice from events, and the GM narrates them. The state is never rebuilt from events.
24. **HP has one source.** Combat keeps no copy of HP. `GameState.combat` holds the round, the turn and
    the ids of both sides; the combatants (`playerCombatant`, `enemyCombatant`) are computed from the state
    before every turn. A defeat has no flag of its own: the hero has fallen at 0 HP (`isHeroFallen`,
    decision 102).
25. **Quest and goblin rules** (balance in `game/config.ts`):
    - persuasion: CHA vs DC 12. Success: the amulet, the goblin becomes `friendly`. Failure: the
      goblin becomes `hostile` and can no longer be persuaded. A natural 1: the goblin also attacks;
    - theft: DEX vs DC 13. Success: the amulet, the goblin notices nothing. Any failure: combat;
    - combat: the player starts the round with an attack (d20 + STR vs AC 12, damage d6 + STR) or an
      escape (DEX vs DC 10), then the goblin strikes back (d20 + 3 vs the player's AC, damage d6).
      The goblin has 9 HP. Victory: the goblin dies and the amulet goes to the player's inventory.
      Escape: the goblin keeps its wounds and its hostility. Defeat: decision 102. A simulation of
      10,000 fights: the hero wins about 96%, in 3.7 rounds on average;
    - in combat the only actions are attack and flee; other enemies: decisions 99–101;
    - quest (`quest/definitions/lostAmulet.ts`, decisions 84–87): an amulet taken before talking to
      the ranger makes the quest `ready_to_turn_in` as soon as it is accepted. Turning it in takes the
      amulet and pays 10 coins. The goblin does not have to die;
    - chest (opens once): with equal probability 2–5 coins, a potion or 1–3 herbs. A potion heals
      d6 + 2 outside combat.
26. **The engine is wired into the game** (decisions 34–38).

## Stage 6: AI Game Master (server)

27. **The contract lives in `packages/shared`.** `schemas/gameMaster.ts` defines the request
    (`GameMasterTurnRequestSchema`) and the response (`GameMasterResponseSchema`) of
    `POST /api/game-master/turn`. The request carries the NPC id, a trigger (`talk`, `action_result` or
    `check_result` with a roll from the engine), a few facts (decision 130) and up to 6 recent lines.
    The objects are `strict`, so extra fields give a 400. The limits are in `GM_LIMITS`. The ids repeat
    the engine's; `tests/integration/contract.test.ts` compares them. Since stage 16 it covers every
    character (decision 128).
28. **The engine computes the action allowlist.** The context carries `availableActions`, the
    engine actions allowed right now in this conversation, with the check (ability + DC) where the
    action has one. The `continue_dialogue` and `end_dialogue` dialogue options are always allowed.
    The server refuses a reply with any other action, keeps one option per engine action and always
    adds a way out of the conversation. A chosen option is only a proposal: the engine still validates
    the action in `applyAction`.
29. **The model gives no numbers.** The model's response schema (`AiTurnSchema`) has only: the
    speaker, the narration, an emotion, `{ label, action }` options and a check proposal
    `{ action, reason }`. The server copies the ability and DC of a proposal from the engine
    context, so the AI does not set difficulty. There are no fields for HP, items, coins, quest
    status or rolls. Any extra field, an action outside the allowlist, text that is too long or a
    speaker that is another character rejects the whole answer.
30. **Without an AI turn the browser speaks.** `GameMasterService` never throws. When the AI is off,
    busy (limit of 2 parallel calls), past its timeout (12 s by default; an abort signal stops the
    request), returns an error or an invalid answer, the endpoint returns 200 with just
    `{ source: "fallback" }`, and the reason only goes to the logs, with the error's name and message.
    The browser then shows its static conversation. The server had static texts of its own until
    stage 16, but nobody ever saw them.
31. **The vendor sits behind `GameMasterProvider`.** `complete({ system, prompt, outputSchema },
    { signal })` returns parsed JSON without validation. The service runs the Zod validation, so
    every provider gets the same rules. There are two implementations: `providers/anthropic.ts`
    (`@anthropic-ai/sdk`, the Messages API with structured outputs, `effort: low`, a server-side
    model fallback on refusals) and `providers/openaiCompatible.ts` (decision 60). Changing the
    vendor means a new implementation of the interface and an entry in `providers/index.ts`; the
    prompt, validation, allowlist and fallback stay unchanged. Configuration:
    `GAME_MASTER_PROVIDER` (`none` by default, no cost) and `GAME_MASTER_MODEL` (`claude-opus-5-5`
    by default for `anthropic`).
32. **Prompt.** The system prompt (`systemPrompt(npcId)`) has the role, the limits of responsibility and
    the profile of one character, and is the same for all its turns. The changing facts go in the user message.
    The player's words are inside `<player_message>` tags as the character's speech, not an
    instruction. Angle brackets in client text are replaced, so the tag cannot be closed. A roll
    result comes from the engine with the whole sum, and the GM must narrate exactly that result.
33. **The web client is wired in** (decisions 45–49).

## Wiring the engine into the game

34. **Action availability in the engine.** `actionRejection(state, action)`
    (`game/availability.ts`) returns a rejection reason or null and rolls nothing. The reducer uses
    it before every action, so the UI and the rules cannot drift apart. A test compares both
    answers for all actions in many states. The exception is `inventory_full` at the chest: it
    depends on the rolled loot, so it is known only after the roll. `actionCheck` gives the
    ability and DC of an action's check, read from the quest definition. The UI labels use them, and so does
    the GM context.
35. **The store as an adapter.** `useGameStore` holds `rules: GameState` and an injected `rng`
    (`createSeededRng`, seeded at page load; `rngForRolls` in tests). The state changes only through
    `applyAction`. `game/text/describeEvent.ts` turns engine events into text with the whole roll
    sum (d20, modifiers, total, DC/AC). They go to the HUD log (the latest 6). What the rolls led to
    goes into the dialogue as a narrator line; the rolls themselves are shown by the dice panel
    (decision 39).
36. **State-driven conversations.** `game/dialogue/conversations.ts` builds lines and replies from
    `GameState`. A reply is an engine action or closing the conversation. Only actions the engine
    allows right now are offered. After a choice the dialogue shows the outcome, then a conversation
    rebuilt from the new state. These conversations are also the local fallback for the AI GM.
    Replies are picked by clicking or with keys `1`–`9`. On the last line with replies, `E`/`Space`
    does not close the dialogue.
37. **Combat has its own panel** (decisions 42–44). A conversation does not pretend to be a fight:
    when a dialogue action starts a fight, the dialogue closes and the combat panel takes its place.
38. **A defeated goblin does not block the way.** `activeInteractables(state)` and
    `collisionMapFor(state)` (`game/world/worldMap.ts`) leave out a dead goblin. Both collision maps are
    built up front, so movement allocates nothing per frame. The goblin model stays in the scene and
    lies where it fell (decision 44), but it can no longer be talked to.

## Dice panel

39. **The panel shows, it does not roll.** The roll result is known at the moment of `applyAction`.
    `game/dice/rollDisplay.ts` turns engine events (`ability_check`, `attack`, `healed`) into a roll
    description: what is tested, the stake (ability and DC, or AC), the dice, the modifiers, the
    total and the verdict. A hit is two rolls: the d20 and the damage. The die faces during the
    animation are decorative and do not depend on the real result.
40. **A roll queue in the store.** `pendingRolls` holds the rolls of the last action, and
    `rollPhase` says whether the first one is still tumbling. The animation lasts 800 ms; with
    `prefers-reduced-motion` the die shows the result at once. `E`/`Space`/`Enter` or a click first
    reveals the result, then moves on to the next roll; `Esc` skips the rest. While the queue is not
    empty, the panel takes the place of the dialogue, the hero stands still, and replies and the
    potion cannot be used.
41. **The HUD does not give the result away.** The store keeps `rules` (the engine's truth) apart
    from `shownRules` (what the HUD shows), and the event texts of actions with rolls wait in
    `heldLog`. Both catch up with the game state when the panel closes. Otherwise the health bar and
    the log would show the result before the die stops.

## Combat panel

42. **Combat mode in the store.** The combat panel (`ui/CombatPanel.tsx`) is shown when
    `rules.combat` is not null or when `combatResult` shows the result of a finished fight
    (`isCombatShown`). `game/combat/combatView.ts` builds both sides' cards (HP, AC) from
    `GameState`, and options with their dice: "Attack the goblin — d20 +2 · damage d6 +2",
    "Flee — Dexterity, DC 10". An option is always an engine action. `combatNote` is the text of what
    the last step led to; the rolls themselves are shown by the dice panel.
43. **You cannot just walk out of a fight.** In combat mode the keys work as in a dialogue (`1`–`9`,
    `E`, `Esc`), but `Esc` and `E` close nothing while the fight is on, and the hero stands still.
    After a victory or an escape, "Continue" (also `E`/`Esc`) returns to the forest, after a defeat
    "Wake up". The `E` prompt and the interaction ring are hidden then.
44. **Short animations from what the player has already seen** (GDD 4.3).
    `game/combat/combatCues.ts` decides: when the dice panel reveals an attack roll, the attacker
    strikes (the hero `SwordSlash`, the goblin `Punch`), and a hit target plays `RecieveHit` a
    moment later. When the dice panel closes, the side at 0 HP plays `Death` and stays on the
    ground, and the hero plays `Victory` after a win. `scene/components/useCombatAnimations.ts` only
    plays clips in the mixer (`LoopOnce`, back to idle/walk); moving interrupts the celebration.
    A restart or a wake-up puts them back on their feet. The clips are in the Quaternius pack, so no
    new assets are needed; the names are in `characterModels.ts` (`combatClips`).

## AI Game Master in the dialogues

45. **The GM runs the conversations with the characters.** Things, crabs, mushrooms and the cyclops
    have a static narrator. `game/gameMaster/request.ts` builds the request from the engine state:
    `availableActions` are the actions the static conversation offers right now, with the
    ability and DC of their check (`actionCheck`). The request goes through
    `GameMasterTurnRequestSchema` before it leaves the browser, so a drift between the engine and
    the contract shows up in tests, not on the server. Only the 6 latest lines of the conversation
    are sent (`gmTranscript`).
46. **Triggers (GDD 5.3).** Opening a conversation sends `talk`. A `continue_dialogue` option sends
    `talk` with the hero's words. An engine action with a check sends `check_result` with the rolled
    numbers, and any other action sends `action_result` with the action and the option label.
    The request runs in parallel with the dice animation, so the animation hides the model's latency.
    When an action starts a fight, there is no GM turn: the combat panel takes over.
47. **The answer is a proposal.** `game/gameMaster/response.ts` turns the answer into lines and
    options. An option with an engine action stays only if the engine allows it right now. The
    engine, not the model, adds the ability and DC to the label; the same goes for a check proposal
    (`proposedCheck`), from which the game takes only the reason. There is always a way out of the
    conversation. Only `applyAction` changes the game state. Lines of the AI carry the words
    "Game Master" (`byGameMaster`).
48. **Waiting does not block the game.** The dialogue opens at once with a "…" line (`waiting`).
    The static conversation from `conversations.ts` is shown on: a `source: 'fallback'` answer, a
    network error, a Zod validation error, `GAME_MASTER_CLIENT_TIMEOUT_MS` passing (15 s; the
    server gives up earlier) or `E` on the "…" line ("Skip"). Closing the conversation, skipping or
    restarting aborts the request (`AbortController`); a late answer is ignored. At most one turn
    runs at a time.
49. **The GM client is injected into the store.** `gameMaster: GameMasterClient | null` lives in the
    store like `rng` and survives a restart. In unit tests it is null (`test/setup.ts`), so dialogues
    there are static unless a test provides a fake. Without a configured AI the server answers with
    the fallback and the game behaves as before, with a short "…".

## Sound

50. **Sound only listens.** `audio/useGameAudio.ts` subscribes to the store and plays sounds for
    what the player is seeing right now. It changes nothing in the game. Pure functions in
    `audio/soundCues.ts` (tested without a browser) decide what to play. Howler lives only in
    `audio/soundPlayer.ts`.
51. **Sound does not give the result away.** Events with rolls reach `shownEvents` only after the
    dice panel, like the log (decision 40). The die rattles at the start, and on the reveal it plays
    the landing and the result: a swing and a hit or a whoosh for an attack, success or failure for
    a check. Damage dice only land, because the blow has already been heard.
52. **Loading and playback.** Files load on first use. The two long loops (forest ambient, music) are streamed
    (`html5`), the short ones of the other places are kept in memory (decision 138). They start after the first key press or click, because browsers block sound before a
    user gesture. Footsteps play every `FOOTSTEP_INTERVAL_MS` while the hero walks. Variants
    (footsteps, swings, hits) are picked at random.
53. **Two switches (GDD 8.4).** "Sounds" (effects and ambient) and "Music" are saved in
    localStorage (`tiny-realms.audio`). Reading goes through Zod, and bad data gives the defaults.
    After a mouse click the button gives up focus, so Space keeps driving the dialogue.

## Polish: camp, ruins, screens, saves

54. **Props as data.** The camp (campfire, bench, stump with an axe, signpost) and the ruins
    (floor, walls, arch, columns, fox statue, rubble) are placed by hand in `scene/forest/props.ts`.
    The scene draws the same data and the collisions come from it, as with the forest layout. The
    engine knows only circles, so a wall is a row of overlapping circles, sized from the GLB
    dimensions. The floor and small items do not block, and grass, flowers and bushes do not grow
    under props. The ruins stand on the far side of the square, so the camera always sees the
    goblin. The path exit stays free, which walkthrough tests check.
55. **The campfire is the only point light** (no shadows). It replaced the fixed light over the
    clearing and flickers as a sum of slow sine waves. The flame is a model with a `burn_loop` loop.
56. **The chest lid reads `shownRules`.** It opens once, when the player sees the loot; in every
    other case (restart, a loaded save) it is shown open or closed at once.
57. **Screens (GDD 12, stage 6).** `screenShown` in the store works out the screen: the title before
    the start, and the summary after the final quest (`FINAL_QUEST`) is completed, once the conversation that
    completed it is closed. On a screen the hero stands still and the keys work as in a dialogue (E, digits,
    Esc). The summary is computed from the engine state (`game/screens/screens.ts`): how the
    quest was done is the approach it recorded. "Keep exploring" hides the summary for good,
    and "New adventure" goes straight back to the forest, without the title screen.
58. **Saves in localStorage (`tiny-realms.save`).** Only the changing parts of the rules state, the
    hero's position and whether the summary was closed are saved. Starting stats, max HP and loot tables
    always come from the engine (levels: decision 95). Reading goes through Zod and the engine limits (HP, item
    quantities, quests, save version). Older versions are migrated first (decision 89). A bad save is skipped and the game starts fresh. A dialogue or a roll
    in progress is not saved. The `useGamePersistence` hook only listens to the store: it saves
    after every rules change, at the start and when the summary closes, and when the tab is hidden
    (the current position). A defeat is saved too, so a reload does not undo it (decision 102).
    The title screen offers "Continue" only after a fresh page load.

## Integration tests (GDD 14)

59. **The whole path, with only the model faked.** `tests/integration` is a separate Vitest
    project (Node environment, no new dependencies). The real game store talks through the real web
    client to the Fastify app (`buildApp`) and `GameMasterService`. The client's `fetch` goes
    through `app.inject`, so no network is needed, and only the model provider is scripted. The
    three GDD 14 scenarios: a check proposed by the GM → the engine's roll → narration of the
    result; a fight with the goblin → the amulet → back to the ranger; a failing
    or dishonest model answer and an unreachable backend → fallback → a completed quest. The tests
    import web and server code by relative paths; a separate `tsconfig.json` type-checks them.

## A second model provider

60. **`openai-compatible`: one API, many vendors.** Groq, Google Gemini, OpenRouter and a local
    Ollama have APIs compatible with OpenAI Chat Completions, so one provider
    (`providers/openaiCompatible.ts`) serves them all on the built-in `fetch`, without an SDK. The
    vendor is chosen in `.env` (`GAME_MASTER_BASE_URL`, `GAME_MASTER_MODEL`,
    `GAME_MASTER_API_KEY`). It asks for strict structured outputs (`json_schema`, `strict`), so the
    model must support them (on Groq: `openai/gpt-oss-*`). Length and item-count limits are removed
    from the schema sent to the model, because vendors handle them differently. The full Zod schema
    still checks every answer, so an answer that is too long ends in the fallback. The key only goes
    into the `Authorization` header; HTTP errors are reported by status code alone, without the
    body, in which the vendor might echo the key. The prompt, validation, allowlist and fallbacks
    are shared by all providers.

## Language

61. **English and Polish.** The code, the engine, the prompt instructions and the docs are in English. What the
    player reads is in one of two languages (`LanguageSchema` in `packages/shared`), picked by the player. The hero
    has no stated gender in either: English says "you" or "traveller", Polish uses the present tense and
    "udało ci się". Dice notation is d20, d6, DC, AC, HP, XP, in Polish k20, k6, ST, KP, PW, PD.
145. **Our own text files, no library** (`apps/web/src/i18n/en` and `pl`). `Texts` is the type of the English ones, so
    a missing Polish text is a type error. Texts that need a case or a plural are functions of the language file
    (`enemies.attack`, `plural`), so the logic never puts a sentence together from words. `texts()` is for plain
    functions, `useTexts()` for components, which render again when the language changes.
146. **The language belongs to the player, not to an adventure**: localStorage (`tiny-realms.language`), beside the
    save. Without a choice the browser decides. A save holds ids only, so it loads in either language. A switch works at
    once, but an open conversation and earlier entries of the event log stay as they were written.
147. **The prompt stays in English, the reply does not.** Both requests carry `language` (`en` when it is missing). For
    Polish, `game-master/language.ts` adds a section on the hero's gender, the gender of the character and the
    names of places, and the turn gets the Polish names of the quests and items its facts mention, never of others.
    `contract.test.ts` compares the names with those of the game.
148. **The check of claims knows both languages** (`claims.ts`): amounts and words that give a quest away have Polish
    patterns with endings. A word counts as known when the facts have it in either language. A gendered word
    for the hero does not reject a reply: losing the whole turn would be worse.
149. **Tests watch the Polish texts**: `polish.test.ts` looks for gendered forms and for texts left in English, and
    `fullPlaythrough.test.ts` plays the whole game in Polish too and reads everything the store shows.

## Large world (expansion, stage 8)

62. **Capsules, boxes and a grid in the engine.** Obstacles are circles, capsules (river reaches) or
    turned rectangles (`movement/obstacles.ts`). A box's `rotation` has the sign of Three.js'
    `rotation.y`. `createCollisionMap` adds a uniform grid of 4-unit cells (`movement/grid.ts`); a
    step checks only the obstacles of its own cell. The order of the pushes affects the result, so
    each cell keeps the list order, and a push into another cell continues from the same index: the
    result is exactly that of a full scan, which a test compares on 20,000 steps. A map without a
    grid still works, by scanning everything.
63. **World data in `apps/web/src/game/world/`.** `regions`, `paths` and `water` are plain typed data
    and distance functions. The ground colours, the vegetation, the water surface and the collisions
    all read them. `waterObstacles('broken' | 'open')` leaves a square-ended gap in the river at the
    bridge; the broken bridge is one more box in that gap. Which one holds: decision 110.
64. **The old forest is filtered, not regenerated.** `generateForestLayout` runs unchanged and
    `world/vegetation.ts` only removes what stands on the new paths. Everything outside comes from a
    second generator with its own seed and a look per region (`LOOKS`). No tree or rock is added
    inside the old 24 × 24 map, so a hero from an old save always stands on free ground (tested).
65. **Vegetation by chunks.** The world is cut into 6 × 6 unit chunks (`world/chunks.ts`). There is one
    `InstancedMesh` per part of a model variant for the whole world; when the visible chunks change,
    `InstancedModel` packs their instances into its buffers. The number of draw calls therefore does
    not grow with the world. The margins cover tall trees below the screen and shadows falling into
    it, so nothing pops at the edge (tested against every tree). Textures are uploaded at load time.
66. **Ground, water, shadows.** The ground is 6 × 6 tiles with the vertex spacing of the old plane
    (0.4), so tiles out of view are culled. Its speckle depends only on the position: no seams. Water
    is one opaque mesh with a standard material extended by a small shader, so it takes light, shadows
    and fog like the ground. The shadow camera follows the middle of the view and moves in whole
    texels of the shadow map, otherwise the shadow edges shimmer. `cameraFocus` gives that middle.
67. **Sprint.** `stepMovement` takes a `sprint` flag and reports `sprinting`. The Run clip's own speed
    (2.05 units/s) was measured from the foot movement like the Walk clip's. Switching between walk
    and run keeps the point of the stride.

## Birchford, Mirror Lake and the bridge (expansion, stage 9)

68. **Placements are data.** `world/birchford.ts`, `mirrorLake.ts` and `bridge.ts` list a model, a
    position and a rotation. `world/placeModels.ts` holds what each model needs apart from its looks:
    the blocking boxes, the spot in front of its door and its storeys, all measured from the GLB
    files. Collisions, doors, fading and the gaps in the vegetation come from these; the renderer
    adds only the file and the scale (`scene/assets/placeModels.ts`). A change of scale there needs
    new measurements here.
69. **Vegetation makes room.** `builtDistance` and `wallDistance` (`world/places.ts`) filter the finished
    vegetation, like the paths do (64). An old save can hold a position where a building stands now:
    `nearestFreePosition` in the engine moves the hero to the closest free ground on "Continue". The
    save format did not change.
70. **The pier is a hole in the lake.** The lake collision is a round middle, a ring of capsules and a
    few boxes, which leave a strip free under the planks. The hero always walks at height 0, so the
    pier and the bridge lie as low as the water allows.
71. **Fading.** `isHiddenBy` (`world/occlusion.ts`) tests rays from the hero to the camera against the
    storeys of a building, without Three.js. Compared in the browser with the real triangles at 4074
    reachable spots, it never missed a building that hides the hero. The materials are always in the
    transparent pass: switching them would compile a shader in the middle of a walk.
72. **Places load on approach.** `Places.tsx` mounts a place once the hero is within 22 units of its
    edge, behind its own `Suspense`, and keeps it. `ShowWhenReady` hides it until its textures and
    shaders are on the graphics card. The full-screen loading bar is only for the start of the game.
    Characters outside the view are hidden, as the shadow camera would still draw them.
73. **Villagers had only static lines** until stage 16, outside the Game Master contract (decision 128).
74. **Minimap.** An SVG drawn once from the world data (`world/minimap.ts`, `ui/Minimap.tsx`), without a
    second 3D render. One matrix gives it the projection of the camera, so directions on the map and on
    the screen agree. The hero's arrow is a separate element moved by a CSS transform straight from
    the store; React renders only when the hero enters another region.
75. **Jump.** Space sets `jumping` in the web store, and only for a moving hero. `Player` plays the airborne
    part of the pack's `Jump` clip and calls `land()` when it is over; footsteps pause meanwhile. The
    engine, the collisions and the save know nothing about it.

## Gloomfen, Greyridge and the world map (expansion, stage 10)

76. **Discovery.** `discoverAt` (`world/discovery.ts`) returns the same list when nothing is new, so
    entering a known region changes no state. The save has an optional `discoveredRegions` with a
    default. `SAVE_VERSION` stays 1, an exception to the workflow rule on purpose: old saves are valid
    in the new format, so there is nothing to migrate. A region is left only 3 units outside its
    edge, otherwise the banner would flicker on the border.
77. **One drawing for both maps.** `ui/MapPicture.tsx` draws the world data as SVG. A region that is
    not discovered is left out with its name and landmarks; paths, river and bridge always show. An
    open map counts as busy in the store: the hero stands still and nothing else can be opened.
78. **Bridge state.** `bridgeShown` selects the collision map, the model and the drawing. Since stage 14 it
    follows the quest (decision 110); a development build can override it with `bridgeSwitch`.
79. **Mood.** `world/mood.ts` gives fog, sky and sun per region and `moodShares` for a point; the
    shares always add up to 1. `SceneLighting` blends them every frame at the middle of the view. The
    mine is a mood of its own inside Greyridge.
80. **Lights are always mounted.** The number of point lights is part of every shader, so adding one
    recompiles them all. The lights of the graveyard and the arena therefore stand outside their
    `Place` and exist from the start. They cast no shadows.
81. **Pools are capsules**, like the river, and share its water shader (`waterMaterial.ts`) with other
    colours. The path to the island is a gap between them.
82. **Greyridge is described by its free ground.** Capsules along the canyon and the mine, plus two round
    rooms, give `ridgeSpaceDistance`. The walls (overlapping circles along the edge), the rocks, the
    floor and the light follow from it. `allowedHeight` limits every rock and tree by how much ground
    it would hide from the camera. Tests flood the free ground to prove that the walls have no gap.
83. **Paths inside regions are separate.** `mainPathDistance` is what the vegetation generator reads,
    and must not change, or every tree in the world moves. New paths go to `innerPathDistance`, which
    only filters the result.

## Quest engine and journal (expansion, stage 11)

84. **Quests are data.** `quest/definitions` holds one typed `QuestDefinition` per quest: giver,
    prerequisites, ordered objectives, approaches with their check, requirements and effects, rewards and
    world flags. Effects and requirements are closed unions that `applyAction` and `availability` carry out;
    since stage 13 they name an enemy or an encounter by id. `applyAction`, `actionRejection` and
    `createInitialGameState` take the catalog as an optional last argument, only so that tests can bring
    small quests of their own (`quest/testQuests.ts`). An unknown quest or approach throws.
85. **Quest state.** `GameState.quests[id]` has the status (`locked → available → active →
    ready_to_turn_in → completed`), `known`, the progress per objective and the approach that worked;
    `GameState.flags` are the world flags. After every action the reducer passes its events and the
    inventory to `settleQuests`, which moves the objectives and opens quests. Its events come after those
    of the action. A step that also changes the status reports only the status, so the log has one line.
86. **What counts when.** Items, flags and defeated enemies count at any time, also before the quest is
    accepted: enemies never respawn, so ignoring an early win could make a quest impossible. Items count
    back down when they are gone. Talks and places count only as the current objective of an active quest.
    `have_item` objectives are handed over on turning in.
87. **Approaches.** `attempt_approach` rolls the check. `approach` is the first one that worked, also from
    before the quest was accepted, and it never changes: killing the goblin after a theft is still a theft.
    A fight is started by `start_combat`; the victory records the `combat` approach.
88. **The Game Master contract knew only the lost amulet** until stage 16, with a mapping to the engine's
    actions in `gameMaster/request.ts` (decision 128).
89. **Save version 2.** `save/migrations.ts` turns a save into the next version, step by step, and has
    frozen schemas of the old versions that must not follow the engine. A quest missing from a save starts
    fresh, so adding a quest needs no new version; an unknown quest, objective, approach or flag refuses
    the save. `restoreGameState` then brings the quests up to date with the inventory. The fixtures in
    `save/fixtures/savesV1.json` were written by the game before this stage; do not regenerate them.
90. **Quest texts and places are in the web app** (`game/quests/questTexts.ts`, words in `i18n/*/quests.ts`), as the engine knows
    neither. A test compares them with the definitions. `questView.ts` builds what the HUD, the journal
    and the map show, always from `shownRules`, so nothing gives a roll away.
91. **The tracked quest is a choice of the player**, not a rule: it lives in the store and in the save. It
    moves to another accepted quest only when the tracked one is not under way.
92. **Hearing of a quest.** Opening a conversation dispatches `talk_to`, before the lines are built. That
    makes the giver's open quests `known`, and the journal shows only those. `knownFromStart` is for the
    lost amulet, which the title screen tells about.

## Levels (expansion, stage 12)

93. **XP is the source, the rest follows.** `progression/progression.ts` has pure functions: the level
    from the XP table, max HP = 16 + 2 × CON + 2 × (level − 1), several levels at once. `PlayerState`
    keeps `xp`, `level`, `unspentPoints` and the raised `stats`; only `gainXp` and `raiseAbility` change
    them. All numbers are in `game/config.ts`. `raiseMaxHitPoints` adds gained max HP to current HP, but
    never brings back a fallen hero.
94. **Rewards and events.** `rewards.xp` sits next to the coins. `xp_gained` comes with every gain, and one
    `level_up` covers all the levels of that gain. `spend_ability_point` is refused with
    `no_ability_points`, `ability_at_cap` or, like everything else in a fight, `in_combat`.
95. **Save version 3 keeps only the XP and the points spent per ability.** `restoreProgress` works out the
    level, the points left, the abilities and max HP, and refuses what no hero could have, so a save cannot
    contradict itself, and new starting stats would reach old saves. The migration from version 2 gives a
    completed `lost_amulet` 100 XP and the 2 HP of level 2. Its fixtures (`savesV2.json`) were written by the
    game before this stage; do not regenerate them.
96. **The preview is the rule.** The character panel gets "AC 12 → 13" by applying `raiseAbility` and
    comparing (`game/character/characterView.ts`), so it cannot drift from the engine. It is always written
    out, not shown on hover, because a point cannot be taken back.
97. **Keyboard.** `C` opens the panel and moves the focus into it; `1`–`4` or Tab and Enter spend a point. The
    plus buttons use `aria-disabled` instead of `disabled`, so the focus is not lost with the last point.
98. **The HUD and the panel read `shownRules`**, so a level is never seen before the dice that brought it.
    The hint about waiting points is a button and a live region; there is no separate level-up banner.

## Enemies and party combat (expansion, stage 13)

99. **Enemies are data in the engine, looks are data in the web app.** `ENEMY_PROFILES` (`game/config.ts`)
    has the numbers and the behaviour per kind, `ENCOUNTERS` (`enemy/definitions.ts`) who fights together.
    `GameState.enemies[id]` holds HP, disposition and items; dead means 0 HP. Models, voices, names and
    routes are web records keyed by the engine's `EnemyKind`, so a new kind does not compile without them.
100. **Both sides are lists.** `resolveCombatTurn` resolves the turn of one party member and, after the last
    one, the turns of all standing enemies. Stage 15 adds an id to `party` and a case to `partyCombatant`. An
    enemy uses the RNG for its target only when it has a choice, so a duel uses the same dice as before:
    `combat/duels.test.ts` replays 24 fights recorded from the old code.
101. **What is won is given at the end.** XP, items and the quest approach come with `combat_ended`, for everybody
    beaten by then. A lost fight gives nothing and restores its enemies, so no XP can be had twice.
102. **A defeat is a state, the wake-up an action.** The lost fight stays in `combat` until `wake_up`, so the
    player sees the fall. Everything but `wake_up` is refused meanwhile. Loading such a save wakes the hero at
    once. The rules know only `camp` and `inn`; where they are is in `world/restSpots.ts`.
103. **Free-roaming enemies follow a clock.** Their position is a pure function of the route and `worldClock`,
    the seconds spent walking about (`passTime`). So nothing about them is saved, and they stand while a panel is
    open. The store checks who noticed the hero and dispatches `start_combat` with `ambush`. In a fight they
    move to `stances` around the hero, only for the eye. They do not block the way.
104. **Panel and dice.** Enemies keep their number key when another one falls; `F` flees (`chooseInCombat`). With
    several enemies attacking, their rolls follow one another by themselves (`movesOn`); the last one waits. In
    a fight the camera moves a little, so the panel does not cover the enemies.
105. **Save version 4** has the enemies by id, the whole fight and `restPlace`. An unknown enemy or an
    impossible fight refuses the save; an enemy the save does not know starts unhurt.
106. **Monster materials.** The pack is unlit; `prepareModel` makes it lit like everything else, with a little
    light of its own, as dark monsters got lost in the fog.

## New quests (expansion, stage 14)

107. **Approaches with a price.** A `cost` approach (coins, items or both) has no roll: whoever can pay gets it
    done. A price can also belong to a check; it is gone whatever the roll. A `combat` approach means the
    whole encounter, in one fight or in several, and has effects like the others.
108. **Failed ways are closed by the data.** The effect `close_approach` puts the approach into
    `QuestState.closed`, and it is refused from then on. A test demands that every quest has an approach
    without a check. The new quests have one `flag` objective, "the problem is solved", as an objective for the
    timber would shut out the other ways; the journal lists the ways instead (`questTexts.ts`, `ways`).
109. **Pickups.** `QuestDefinition.pickups` says what lies in the world for a quest, `PICKUP_OBJECTS`
    (`game/interactables.ts`) where. `pick_up` works before the quest is accepted too; `GameState.taken` holds
    what was taken. Once the quest is solved the rest is gone from the ground, and on completion from the
    bag. They do not block the way, so taking one needs no new collision map.
110. **The world follows the rules.** `activeInteractables(state)` says what is there now, and `bridgeOf(state)`
    reads the flag `bridge_open` that the quest sets on completion. Nothing about it is stored twice. The
    collision maps are kept by what blocks in them.
111. **Save version 5** has the closed approaches, the pickups taken and `dismissedEnding`: the quest whose
    ending screen was closed, not only that one was. So whoever closed the ending of the amulet still sees
    the one of the later finale.
112. **Static conversations of the new quests have a file each** (`game/dialogue/brokenBridge.ts`); the shared
    parts are in `conversation.ts`. The Game Master is not told about items its contract does not know.
113. **Quest enemies have a spot and can leave.** `QUEST_GROUPS` (`world/enemies.ts`) says where they stand. They
    never notice the hero; an object of type `enemy` opens a conversation with the ways. An encounter with
    `leavesWith` is gone once that world flag is set: `standingEnemies` leaves its enemies out, so they cannot
    be fought and give nothing. It follows from the saved flags, so the save format did not change.
114. **A failed check is seen before the attack.** When a check starts a fight, the enemies step up to the hero
    only after the dice panel is done (`finishRolls`), as lured ones walk off only by `shownRules`.
115. **The mushrooms close the way to the island.** Their object fills the neck, so nobody walks past them. In a
    fight `fightCollisionMap` leaves it out, as they would stand in their own way. A save with the hero on the
    island is put in front of them (`heroPositionFrom`), as the island has no other exit.
116. **Mira is two objects.** `mira_trapped` is on the island until the quest is turned in, `mira` at the inn from
    then on, so she never vanishes in view. All ways of `lost_healer` get rid of the mushrooms (`mira_free`).
117. **The ghost is there from the start, but waits for its quest.** While `fen_lights` is locked, its conversation
    offers nothing, not even the fight that the engine would allow, so nobody uses up the quest unheard. The
    medallion can be taken at any time, as every pickup. `QuestGroup.sinksInto` says how those who leave vanish.
118. **The finale is `silent_mine`** (`FINAL_QUEST`). The cyclops blocks the way, its skulls do not. `leavesWith` works for
    roaming enemies too: `mine_skulls` leave with `mine_open`, which only the finished quest sets, so `groupNear`
    skips whoever has left. Enemies in a fight keep apart by their size (`roomOf`), as a cyclops is twice as wide.

## Mira, the companion (expansion, stage 15)

119. **Rules and movement are apart.** `GameState.companion` holds her status (`unmet`, `available`, `following`,
    `waiting`), HP and healing attempts; `packages/engine/src/companion` has the rules. Where she walks is
    `companion` in the store, a `Follower` of `movement/follow.ts`: no rule asks for it, and it is not saved.
120. **She follows the hero's trail, not a path of her own.** `stepFollower` walks along the points where the hero
    has been, so there is no path finding and no way through an obstacle. She does not block the hero. When
    she is stuck or more than 12 units away, she is put back onto the trail.
121. **Healing is one action, `companion_heal`,** in and out of a fight. The engine rolls; `shownRules` keeps the
    result and the attempts left behind the dice, as with every roll.
122. **A fight has one turn per party member.** `Combat.turn` says whose; her commands are the hero's `attack`,
    `companion_guard` and `companion_heal`. Guard lasts until the end of the round. At 0 HP she is
    skipped, and `revivedCompanion` helps her up when the fight ends.
123. **`actionCheck(state, action)` is the only source of a DC.** The quest data mark a check with
    `companionAssists` or `difficultyClassWithCompanion`; the reply, the Game Master and the roll ask the same
    function. The bonus is a modifier with the source `companion`, so the dice panel shows it by itself.
124. **`treat_wound` is an approach with an empty price** and the requirements `companion_follows` and
    `enemy_not_hostile`. For that the cyclops starts out neutral; every fight makes it hostile for good. The journal
    lists this way once the hero has met Mira, and strikes it out when it is too late.
125. **Comments are a pure function of the moment** (`game/companion/commentary.ts`). `passTime` asks it, which
    stands still in a dialogue, a roll or a fight, so its clock counts walking about only. Within the 30 seconds a comment
    waits, and is dropped once it is no longer true. The answer to a healing is not limited, but restarts the
    pause.
126. **Sent away, she walks out of sight.** `stepLeaving` goes back along the way she came; `mira` at the inn
    is drawn only after she is gone. With the inn in view she is there at once, so she is never there twice.
127. **Save versions 6 and 7.** Version 6 has the companion: `lost_healer` completed gives `available`. Version 7
    has the regions she has commented on, and makes the cyclops neutral unless the save shows a fight
    or a failed collapse. An escape without a scratch leaves no trace in an old save, so it counts as peace.

## The AI Game Master of the new world (expansion, stage 16)

128. **Actions go through as they are.** `EngineActionSchema` has the shape of the engine's `GameAction`: quests
    and approaches by id, checked to belong together. The model sees one word for each (`actionKey`, e.g.
    `attempt_approach:fen_lights:comfort_ghost`) and copies it; `pickAction` looks it up in the request, so
    the model never makes an action up.
129. **The static conversation is the allowlist.** `availableActions` are read off the replies of
    `conversationFor`, so the AI leads to nothing that is not possible without it. The same conversation is
    kept as the fallback of the turn, also right after Mira joins or leaves (`conversationAfter`). If a request
    does not fit the contract, there is none, and the static conversation is shown.
130. **Facts, not history.** `gameMaster/facts.ts` sends the quests the hero has heard of and the character has
    something to say about (`NPC_QUESTS`), each with its status, the approach that worked and those that failed,
    plus the flags those quests set, the hero's HP, coins and items, and where Mira is.
131. **The server knows who and what.** `profiles.ts` has the voice, knowledge and limits of each character,
    `world.ts` the words for quests, approaches, flags and places. The browser only sends ids. A profile is in
    every prompt, so nothing that depends on the story may be in it.
132. **A reply may only claim what its prompt says** (`claims.ts`): an amount of coins, XP or HP that is in neither
    the profile nor the prompt, or a word that gives away a quest that was not sent, rejects the reply. This
    finds names and numbers, not hints; the state is safe either way.
133. **One schema for all turns.** Vendors compile a schema before its first use, so the actions of a turn are
    not an `enum` in it but checked by the server. Prices and checks in a reply's label are added by the browser.
134. **Remarks are a request of their own** (`POST /api/game-master/remark`): one line of Mira, up to 160
    characters, about a healing roll, a region, a quest or a wound. The browser waits at most 4 s without
    stopping the game, and then uses the static line. The server gives up after 3.5 s and only asks while no
    other call is in flight, so a remark never takes the place of a conversation.
135. **One AI comment in two minutes** of walking about (`AI_COMMENT_PAUSE_SECONDS`), counted from the request,
    so that failures do not cost more calls. Healing is asked for by the player and not limited; its words are
    requested while the dice roll and held back until they have been seen. In a fight she keeps her static words.
136. **Prompt sizes are tested** (`tests/integration/promptSize.test.ts`) against those of stage 15.

## Polish (expansion, stage 17)

137. **Development tools live in `apps/web/src/dev`**: `__tinyRealms`, `setBridge` and `?bridge=`. `GameCanvas`
    imports them behind `import.meta.env.DEV`, so the production build leaves them out.
    `tests/integration/productionBuild.test.ts` builds the game and looks for them.
138. **Every place has its ambience** (`audio/ambience.ts`, pure). The levels follow the shares of the light
    (`moodShares`); the river and the campfire are added by distance. `useGameAudio` moves the volumes towards them
    in 2 seconds. A loop loads when it is first heard.
139. **One list of controls** (`controls` in `i18n/*/ui.ts`) for the title screen and the `?` screen.
140. **Hints belong to the player, not to an adventure** (`game/hints/hints.ts`). They are rules over the shown
    state; those already seen are in localStorage (`tiny-realms.hints`), beside the save and not in it.
141. **The recommended level is a text** in `i18n/*/quests.ts`, never a rule: nothing is locked by it.
142. **The whole game is played by a test** (`tests/integration/fullPlaythrough.test.ts`): title to ending with
    seeded dice, all six quests, Mira, level 5 before the finale, a reload on the way and no model call.
143. **Mira fades when she goes in view.** Her materials are always in the transparent pass, like those of a building,
    so that no shader is compiled when it starts.
144. **An enemy saved with more HP than it can have comes back whole.** Otherwise lowering the HP of an enemy in
    `config.ts` would refuse every save made before. The hero and Mira are still checked strictly.

## The public version on GitHub Pages

150. **One switch, the build mode `pages`** (`npm run build:pages`, `apps/web/src/site.ts`). It sets the folder
    `/tiny-realms/` and `HAS_SERVER = false`: no status line, no health check and no Game Master, so the static
    words are used at once. Every model and sound gets its address from `ASSETS`, never from the root of the site.
    `productionBuild.test.ts` builds this version too and looks for both.
151. **Published by GitHub Actions** (`.github/workflows/pages.yml`) after every push to `main`, and only when
    `npm run check` passes. The AI stays local, because a key in a static page could be read by anybody.

## Names of the characters

152. **Enemies have names of their own** (`game/combat/enemyNames.ts`), by id and the same in every language;
    `i18n/pl/enemies.ts` declines them by their ending. The kind stays in titles of fights and in quests. The ghost has
    none: it says its name, Elmoren, only after its medallion is buried, and the AI is told it only then.
153. **Villagers are called by role and name** (`speakers` and `places.objects`), as quests speak of their role. The
    server repeats the names in `profiles.ts`, `prompt.ts` and `language.ts`; the contract test compares the Polish ones.

## Tools

- TypeScript **6.0** (strict, `noUncheckedIndexedAccess`). Version 7.x is not supported by
  `typescript-eslint` yet.
- Vitest 5 in projects mode: the main config `vitest.config.ts`, and each package has its own
  (web: jsdom, the rest: node).
- ESLint (flat config, `typescript-eslint`, `react-hooks`) and Prettier.
