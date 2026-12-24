# Tiny Realms

**Small world. Epic adventure.** A small isometric fantasy RPG that runs in the browser, with D&D-style dice rolls
and an optional AI agent acting as the Game Master.

<h3 align="center"><a href="https://bartekbutrym.github.io/tiny-realms/">▶ Play now in your browser</a></h3>

<p align="center">
  <a href="https://icedrive.net/s/23x3D549TxWWbZGujhiyFY5PFf8T">
    <img src="./docs/media/trailer-preview.webp" alt="Watch the Tiny Realms trailer" width="960">
  </a>
  <br>
  <a href="https://icedrive.net/s/23x3D549TxWWbZGujhiyFY5PFf8T"><strong>Watch the trailer in full quality</strong></a> (1080p, 60 fps, 84 seconds, with sound)
</p>

- **Explore one world of five lands** without loading screens, from a quiet village to a swamp where the dead do not rest.
- **Solve six quests your way**: talk, steal, fight, or find something cleverer. Fighting is never the only way.
- **Let the dice decide**: every risky deed is a d20 roll with your abilities, and you see all the math.
- **Fight in turns** against crabs, bats, skulls, a ghost and the cyclops of the silent mine.
- **Grow through five levels** and choose which abilities to raise.
- **Travel with Mira**, a healer who fights at your side and opens ways that a lone hero does not have.

It takes no AI, no account and nothing to install to play from start to end. You need a keyboard, so play it on a computer.
The game is in English and in Polish.

## Screenshots

| | |
|---|---|
| ![The camp in the Forgotten Forest](./docs/media/camp.jpg) | ![The village of Birchford](./docs/media/birchford.jpg) |
| The camp in the Forgotten Forest, where it all begins | Birchford: an inn, a smithy and people with troubles |
| ![The pier on Mirror Lake](./docs/media/mirror-lake.jpg) | ![The graveyard of Gloomfen](./docs/media/gloomfen.jpg) |
| Mirror Lake, its fisherman and his crabs | The foggy graveyard of Gloomfen, with Mira |
| ![A conversation with the goblin](./docs/media/dialogue.jpg) | ![A fight with two crabs](./docs/media/combat.jpg) |
| Persuade, steal or attack: the choice is yours | Turn-based fights, with Mira at your side |
| ![The character panel](./docs/media/character.jpg) | ![The fight with the cyclops](./docs/media/silent-mine.jpg) |
| A new level brings a point to spend | The finale in the Silent Mine |

More documentation: [`GAME_DESIGN.md`](./GAME_DESIGN.md) (MVP scope and rules),
[`docs/EXPANSION.md`](./docs/EXPANSION.md) (the expansion),
[`docs/PROGRESS.md`](./docs/PROGRESS.md) (its progress),
[`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) (architecture decisions),
[`AGENTS.md`](./AGENTS.md) (rules for coding agents).

---

## Quick start

```bash
git clone https://github.com/BartekButrym/tiny-realms.git
cd tiny-realms
npm install
npm run dev
```

Open http://localhost:5173. That is all you need to play with static dialogues. To let an AI
model voice the characters, also create the `.env` file described in step 4.

---

## Running the game step by step

### Step 1. Install the requirements

You need:

| Tool | Version | Download |
|---|---|---|
| Node.js | **22.12 or newer** | https://nodejs.org (the LTS version is fine) |
| npm | **10 or newer** | comes with Node.js |
| Git | any recent version | https://git-scm.com |
| A desktop browser | a current Chrome, Edge or Firefox | — |

Check the versions in a terminal:

```bash
node --version   # should print v22.12.0 or higher
npm --version    # should print 10.0.0 or higher
git --version
```

### Step 2. Download the code

```bash
git clone https://github.com/BartekButrym/tiny-realms.git
cd tiny-realms
```

All the following commands are run in this `tiny-realms` folder (the repository root).

### Step 3. Install the dependencies

```bash
npm install
```

This installs the packages of all parts of the project (web app, server, game engine) in one go.
The 3D models and sounds the game uses are already in the repository, so nothing else needs to be
downloaded.

### Step 4. Create the `.env` file (optional)

The `.env` file holds the backend settings, including the AI Game Master and its API key. **Without
it the game still runs**: the characters then speak prepared, static dialogues and the quest can be
finished. If that is what you want, skip to step 5.

**Where:** the file must be called `.env` and must sit in the **repository root**, next to
`package.json` and `.env.example` — not in `apps/server`.

Create it as a copy of the template:

```bash
# macOS / Linux / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bat
:: Windows Command Prompt
copy .env.example .env
```

Then open `.env` in a text editor and choose one of the three options in the
"AI Game Master" section:

#### Option A — no AI (default)

Leave the file as it is (`GAME_MASTER_PROVIDER=none`). No API key, no cost.

#### Option B — Groq (free API key)

1. Sign in at https://console.groq.com and create an API key at https://console.groq.com/keys.
2. In `.env`, delete the line `GAME_MASTER_PROVIDER=none` and uncomment the four option B lines
   (remove the `# ` at their start), so they read:

   ```bash
   GAME_MASTER_PROVIDER=openai-compatible
   GAME_MASTER_BASE_URL=https://api.groq.com/openai/v1
   GAME_MASTER_MODEL=openai/gpt-oss-120b
   GAME_MASTER_API_KEY=your-groq-key
   ```

3. Replace `your-groq-key` with your key. Save the file.

Use `openai/gpt-oss-120b` or `openai/gpt-oss-20b`. The model must support strict JSON schema
output, and the Llama models on Groq do not: with them every conversation falls back to the static
dialogues. The free plan limits requests per minute; if you click through conversations very fast,
some answers can fall back to static dialogues for a moment.

Other services with an OpenAI-compatible Chat Completions API (for example OpenRouter, Google
Gemini or a local Ollama) are configured the same way: set their base URL, a model that supports
strict JSON schema output, and their key. Only Groq has been tested.

#### Option C — Claude (Anthropic API, paid)

Uncomment the option C lines instead:

```bash
GAME_MASTER_PROVIDER=anthropic
GAME_MASTER_MODEL=claude-opus-5-5
```

Sign in with `ant auth login` (the Anthropic CLI, browser sign-in to the Claude Console), or create
an API key in the Claude Console and put it in `ANTHROPIC_API_KEY=` in `.env`. API calls are billed
to your Claude Console organization.

**Keep your key private.** `.env` is listed in `.gitignore`, so git never commits it, and the key
stays on the backend: the browser never receives it. Never put a key in `.env.example`.

### Step 5. Start the game

```bash
npm run dev
```

This starts both parts of the app:

- the backend (Fastify) on http://127.0.0.1:3001;
- the frontend (Vite) on http://localhost:5173.

Wait until the terminal shows the Vite address, then open **http://localhost:5173** in the browser.

You should see the title screen and, in the top-left corner, **"Backend: online"**. Press `E` (or
click "Start the adventure") to begin.

To check which Game Master the backend uses, look for the `Game Master configured` line in the
terminal: it shows `"gameMaster":"static fallback only"` for option A, or the provider and the model
for options B and C.

### Step 6. Stop the game

Press `Ctrl+C` in the terminal where `npm run dev` runs. It stops both servers.

The backend reads `.env` only when it starts, so **restart `npm run dev` after every change to
`.env`**.

### Troubleshooting

| Problem | What to do |
|---|---|
| `npm install` fails or the app does not start | Check `node --version`: it must be 22.12 or newer. |
| The page says "Backend: offline" | The backend is not running or did not start. Read the terminal output of `npm run dev`; an invalid `.env` value is reported there with the variable name. |
| `Invalid environment configuration` in the terminal | A value in `.env` is wrong or missing, e.g. option B without `GAME_MASTER_BASE_URL` or `GAME_MASTER_MODEL`. Fix the variable named in the message and restart. |
| A port is already in use | Another program uses port 5173 or 3001. Close it, or change `PORT` in `.env` (backend) and start the frontend with `TINY_REALMS_API_URL=http://127.0.0.1:<port>` so it finds the backend. |
| The characters always say the same static lines | Check the `Game Master configured` line and the `Game Master fallback` warnings in the terminal. The warning gives the reason, e.g. `HTTP 401` (wrong key), `HTTP 429` (rate limit, wait a minute) or `invalid_response` (the model does not support strict JSON schema output). |
| Changes to `.env` have no effect | Restart `npm run dev`. |
| No sound | Browsers start sound only after the first key press or click. Check the "Sounds" and "Music" switches in the top-left corner. |

---

## How to play

### Controls

| Key | Action |
|---|---|
| `W` `A` `S` `D` or the arrow keys | walk; two keys at once go diagonally |
| `Shift` (held) | run |
| `Space` while moving | jump, just for fun: it does not clear obstacles |
| `E` | talk to, take, use or attack what is near; next line, next roll |
| `Space` / `Enter` in a conversation | next line |
| `1`–`9` | choose a reply, the enemy to attack, the quest to follow or the ability to raise |
| `F` | flee from a fight |
| `M` | world map |
| `J` | quest journal |
| `C` | character panel and ability points |
| `H` | ask Mira to heal you, once she is with you; in a fight on her turn |
| `G` | in a fight, on Mira's turn: guard the hero (AC +2 until the end of the round) |
| `T` | talk to Mira on the way |
| `?` | all controls |
| `Esc` | close a panel or a conversation |

Short hints appear once each, when they are first of use. To see them again, remove the
`tiny-realms.hints` key from localStorage in the browser's developer tools.

### Language

Pick **English** or **Polski** on the title screen or in the corner of the game, beside the sound. The game starts in the
language of the browser (Polish, or English for all others) and remembers your choice. The switch works at once and
does not touch the save; only an open conversation and earlier entries of the event log stay in the old language. The AI Game Master
writes in the chosen language too.

### The world

| Region | What to find there |
|---|---|
| Forgotten Forest | the camp with its fire, the ranger and old ruins; the adventure starts here |
| Birchford | a village with an inn, a smithy and an elder |
| Mirror Lake | a lake with a fishing pier |
| Gloomfen | a foggy swamp with dark pools, a graveyard and an island |
| Greyridge | rocky mountains and a silent mine, across the river |

### Quests

| Quest | Given by | Level for a fight |
|---|---|---|
| The Lost Amulet | the ranger in the forest | 1 |
| The Broken Bridge | the elder of Birchford | – |
| Crab Trouble | the fisherman on the pier | 2 |
| The Lost Healer | the innkeeper of Birchford | 3 |
| Lights over the Fen | somebody you meet on the way | 3 |
| The Silent Mine | the blacksmith of Birchford | 4 |

Every quest can be done in several ways, and never only by fighting; the journal lists them. The level is
advice, nothing is locked. The last quest ends the story, but you can keep exploring afterwards.

Directions follow the screen, not the world axes. Two keys at once move diagonally at the same
speed.

When an object is in range, a hint such as `E Talk · Tarmen the Ranger` appears at the bottom of the screen
and a ring lights up under the object. The hero stands still during a dialogue.

### Dice, combat and the HUD

- Every roll opens a dice panel with the stake, the modifiers, the total and the verdict.
  `E` / `Space` / `Enter` (or a click) shows the result at once, then moves to the next roll; `Esc`
  skips the remaining rolls (they stay in the event log).
- Crabs, mushrooms, bats and skulls roam off the paths, in groups of two or three. They attack when you come
  too close; `E` attacks them first. Beaten ones stay beaten and give 15 XP each.
- In a fight with several enemies each carries its name over its head, as on its card.
- The fight has its own panel: the order of the turns, both sides with HP and AC, and the actions with
  their dice. `1`–`3` or a click on a card attacks that enemy, `F` flees. You cannot leave a fight with
  `Esc`. With Mira there, her turn comes after yours: Attack, Guard or Heal. At 0 HP she is out until the
  fight ends; it is lost only when you fall. When several enemies attack, their rolls follow one another; `E` hurries them.
- After a defeat you wake up where you last rested, with half of your health and a fifth of your coins
  gone; the enemies of that fight are whole again. Rest at the campfire for free, or at the inn of Birchford
  for 5 coins: it restores all health and sets the place to wake up at.
- The minimap in the top-right corner shows the world as the camera sees it, the hero as an arrow, and
  the name of the region the hero is in. `M` opens a large map; the hero stands still meanwhile.
- Regions appear on both maps once you have been there. A banner shows the name on entering, and the
  save remembers them.
- `J` opens the quest journal: active, available (once the hero has heard of them) and completed quests,
  with their objectives, the level their fight is meant for, where to go next and how they were done. A click or `1`–`9` picks the tracked
  quest: the HUD shows its next step and `M` marks its target.
- Completed quests and roaming enemies give experience (XP). Every new level brings an ability point and 2 health. `C` opens the
  character panel: what each ability is good for and what a point would change. A click or `1`–`4` spends
  the point for good; not during a fight.
- The HUD below it shows health, the level with the XP so far, waiting ability points, coins, the inventory, the tracked quest and the latest
  events. A healing potion can be drunk with its "Use" button, outside combat.
- With the AI Game Master on, it voices every character, and now and then Mira's words on the way.
  Its lines carry the words "Game Master". While it thinks, the dialogue says so and shows "…", and `E` ("Skip") switches to the static conversation at once. Its options are only
  proposals: the game shows only those the engine allows, and the engine sets the ability and the
  DC of every check.

### Saving

Progress is saved automatically in the browser (localStorage). After a reload the title screen
offers "Continue the adventure". "New adventure" deletes the save; you can also delete it by hand
by removing the `tiny-realms.save` key in the browser's developer tools. Saves from older versions of the
game still load.

---

## Configuration reference (`.env`)

| Variable | Default | Meaning |
|---|---|---|
| `HOST` | `127.0.0.1` | backend address |
| `PORT` | `3001` | backend port |
| `LOG_LEVEL` | `info` | backend log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`) |
| `GAME_MASTER_PROVIDER` | `none` | `none` (static dialogues), `openai-compatible` (Groq and similar) or `anthropic` (Claude) |
| `GAME_MASTER_BASE_URL` | — | `openai-compatible` only, required: the API root, e.g. `https://api.groq.com/openai/v1` |
| `GAME_MASTER_MODEL` | `claude-opus-5-5` | the model; required for `openai-compatible` |
| `GAME_MASTER_API_KEY` | — | `openai-compatible` only: the service's API key |
| `ANTHROPIC_API_KEY` | — | `anthropic` only, unless you signed in with `ant auth login` |
| `GAME_MASTER_TIMEOUT_MS` | `12000` | after this many milliseconds the player gets the static dialogue (1000–60000) |

In a development build (`npm run dev`) the address `?bridge=open`, or `__tinyRealms.setBridge('open')` in the
browser console, opens the way to Greyridge for testing. A production build has neither.

The frontend calls only `/api/*` paths; the Vite dev server forwards them to the backend. To point it
at another backend address, set `TINY_REALMS_API_URL` in the environment of `npm run dev` /
`npm run dev:web` (default `http://127.0.0.1:3001`).

---

## npm scripts

| Command | What it does |
|---|---|
| `npm run dev` | starts the backend and the frontend together (`Ctrl+C` stops both) |
| `npm run dev:server` | backend only: Fastify on http://127.0.0.1:3001 (watch mode) |
| `npm run dev:web` | frontend only: Vite on http://localhost:5173 |
| `npm run start:server` | backend without watch mode |
| `npm run build` | production build of the frontend into `apps/web/dist` |
| `npm run build:pages` | the public version for GitHub Pages: in the folder `/tiny-realms/` and without a server |
| `npm run preview` | preview of the production build |
| `npm test` | all tests (Vitest projects: web, server, shared, engine, integration) |
| `npx vitest run --project integration` | only the integration tests, with a playthrough of the whole game (`tests/integration`) |
| `npm run test:watch` | tests in watch mode |
| `npm run typecheck` | `tsc` (strict) in all packages |
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier |
| `npm run check` | typecheck + lint + format:check + tests |

Health check of a running backend: http://127.0.0.1:3001/api/health.

---

## Repository structure

```text
tiny-realms/
├── apps/
│   ├── web/                # React + Vite + React Three Fiber (rendering, UI, input, audio)
│   │   ├── public/assets/  # selected, optimised models and sounds
│   │   └── src/
│   │       ├── app/        # App, the main canvas
│   │       ├── api/        # HTTP client for the backend (Zod validation)
│   │       ├── audio/      # sound cues and Howler playback
│   │       ├── dev/        # tools of the development build only
│   │       ├── game/       # world map, objects, dialogues, quest texts, hints, input, saves — no React
│   │       ├── i18n/       # every text of the game in English (`en/`) and Polish (`pl/`)
│   │       ├── scene/      # R3F components: the five regions, characters, enemies, camera, light
│   │       ├── store/      # Zustand: adapters of the app state and the game state, saving
│   │       ├── ui/         # HUD, panels and screens
│   │       └── test/       # test setup (jsdom, jest-dom)
│   └── server/             # Fastify: health check and the AI Game Master
│       └── src/
│           ├── config/     # environment variables (Zod validation)
│           ├── game-master/ # GameMasterService: prompt, validation, allowlist, fallback
│           ├── providers/  # model providers behind GameMasterProvider (Anthropic, OpenAI-compatible)
│           └── routes/
├── packages/
│   ├── engine/             # game rules — pure TypeScript, no React/Three/I/O:
│   │                       #   movement, dice, checks, combat, enemies, companion, inventory, quests, levels
│   └── shared/             # the network contract: types and Zod schemas
├── tests/integration/      # store → client → Fastify → GM (scripted model), the whole game, the build
├── docs/                   # expansion, progress, architecture, asset catalog and credits
├── scripts/                # dev.mjs runs both servers; fbx-to-glb.mjs converts models
└── assets/                 # raw downloaded packs (outside git and the build)
```

## Technology stack

TypeScript 6 (strict) · React 19 · Vite 8 · Three.js · React Three Fiber 9 · Drei 10 · Zustand 5 ·
Zod 4 · Howler.js · Node.js + Fastify 5 · Anthropic SDK (Claude API) · OpenAI-compatible
Chat Completions (built-in `fetch`) · Vitest 5 · ESLint · Prettier
