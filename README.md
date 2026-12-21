# Tiny Realms — Forgotten Forest

Mała izometryczna gra RPG fantasy w przeglądarce, z rzutami kośćmi i agentem AI w roli Mistrza Gry.
Zakres i zasady: [`GAME_DESIGN.md`](./GAME_DESIGN.md), zasady pracy: [`AGENTS.md`](./AGENTS.md),
architektura: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

**Status:** quest da się przejść w przeglądarce. Silnik (`packages/engine`) jest podpięty do gry:
dialogi z wyborami zależą od stanu gry, a w HUD są HP, monety, ekwipunek (mikstura), dziennik
questa i zdarzeń. Każdy rzut kością pokazuje animowany panel z modyfikatorami, sumą i wynikiem.
Działają skrzynia z łupem, trzy ścieżki zdobycia amuletu (perswazja, kradzież, walka
turowa z własnym panelem i krótkimi animacjami) i porażka z restartem. Rozmowy z leśniczym i goblinem prowadzi AI Game
Master, jeśli jest włączony (poniżej). Bez niego gra korzysta ze statycznych dialogów.
Gra zaczyna się ekranem tytułowym, a kończy podsumowaniem questa. Na mapie są obóz z ogniskiem
i ruiny. Postęp zapisuje się sam w przeglądarce (localStorage), a ekran tytułowy proponuje
„Kontynuuj przygodę”. „Nowa przygoda” kasuje zapis; ręcznie można go usunąć, kasując klucz
`tiny-realms.save` w narzędziach deweloperskich.

## Wymagania

- Node.js **≥ 22.12** (rozwijane na Node 26)
- npm **≥ 10** (workspaces)

## Pierwsze uruchomienie

```bash
npm install
cp .env.example .env   # opcjonalnie; bez pliku .env backend używa wartości domyślnych
```

## Uruchamianie

| Polecenie | Co robi |
|---|---|
| `npm run dev` | uruchamia backend i frontend razem (Ctrl+C zatrzymuje oba) |
| `npm run dev:server` | tylko backend: Fastify na http://127.0.0.1:3001 (tryb watch) |
| `npm run dev:web` | tylko frontend: Vite na http://localhost:5173 |
| `npm run start:server` | backend bez trybu watch |
| `npm run build` | build produkcyjny frontendu do `apps/web/dist` |
| `npm run preview` | podgląd builda produkcyjnego |

Frontend wywołuje wyłącznie ścieżki `/api/*`. Serwer deweloperski Vite przekazuje je do backendu
(proxy). Adres backendu dla proxy można zmienić zmienną `TINY_REALMS_API_URL`.

Po uruchomieniu obu serwerów strona http://localhost:5173 pokazuje scenę Forgotten Forest
(polana, ścieżka, las, miejsce przyszłych ruin) i status **„Backend: online”**. Health check: http://127.0.0.1:3001/api/health.

### AI Game Master

Domyślnie (`GAME_MASTER_PROVIDER=none`) backend nie wywołuje modelu i odpowiada statycznymi
dialogami. Quest da się ukończyć bez AI. Żeby włączyć Claude, ustaw w `.env`:

```bash
GAME_MASTER_PROVIDER=anthropic
GAME_MASTER_MODEL=claude-opus-5-5   # domyślny model
GAME_MASTER_TIMEOUT_MS=12000        # po tym czasie gracz dostaje odpowiedź awaryjną
```

Dane logowania: `ant auth login` (logowanie w przeglądarce do Claude Console) albo
`ANTHROPIC_API_KEY`. Klucz zostaje wyłącznie na backendzie. Wywołania API są płatne.
Gdy AI nie odpowie albo odpowie niepoprawnie, endpoint zwraca odpowiedź awaryjną
(`"source": "fallback"`), a powód zapisuje w logu.

Zamiast Claude można użyć dowolnego API zgodnego z OpenAI (Chat Completions), np. darmowego
Groq. Model musi umieć zwracać JSON według schematu (`json_schema`, tryb `strict`); w Groq są to
`openai/gpt-oss-120b` i `openai/gpt-oss-20b`, modele Llama tego nie potrafią:

```bash
GAME_MASTER_PROVIDER=openai-compatible
GAME_MASTER_BASE_URL=https://api.groq.com/openai/v1
GAME_MASTER_MODEL=openai/gpt-oss-120b
GAME_MASTER_API_KEY=...   # klucz z console.groq.com; zostaje na backendzie
```

W grze GM prowadzi rozmowy z leśniczym i goblinem oraz opisuje skutki perswazji i kradzieży.
Kwestie, które napisał, mają znacznik „AI”. Podczas czekania dialog pokazuje „…”, a `E`
(„Pomiń”) od razu przechodzi do statycznej rozmowy. Opcje od GM to tylko propozycje: gra
pokazuje wyłącznie te, na które pozwala silnik, a cechę i ST testu podaje silnik.

### Dźwięk

Las ma ambient i muzykę w tle, a kroki, kości, walka, skrzynia i quest mają własne efekty.
Przeglądarka włącza dźwięk dopiero po pierwszym klawiszu lub kliknięciu. Przełączniki
„Dźwięki” i „Muzyka” są w lewym górnym rogu, a gra zapamiętuje ich ustawienie. Pliki leżą w
`apps/web/public/assets/audio`, a ich źródła opisuje `docs/ASSET_CREDITS.md`.

### Sterowanie

| Klawisz | Ruch na ekranie |
|---|---|
| `W` / `↑` | w górę ekranu (w stronę ruin) |
| `S` / `↓` | w dół ekranu |
| `A` / `←` | w lewo |
| `D` / `→` | w prawo |

Kierunki działają względem ekranu, nie osi świata. Dwa klawisze naraz dają ruch po skosie
z tą samą prędkością. Szybkość ruchu ustawia się w `packages/engine/src/movement/config.ts`
(`PLAYER_MOVEMENT.speed`).

### Interakcje

| Klawisz | Działanie |
|---|---|
| `E` | rozmowa lub interakcja z najbliższym obiektem w zasięgu; w otwartym dialogu: następna kwestia |
| `Spacja` / `Enter` | następna kwestia dialogu |
| `1`–`9` | wybór odpowiedzi (albo kliknięcie) |
| `Esc` | zamknięcie dialogu (także przycisk `×`) |

Panel rzutu kością: `E` / `Spacja` / `Enter` (albo kliknięcie) najpierw pokazuje wynik od razu,
potem przechodzi do następnego rzutu; `Esc` pomija pozostałe rzuty (zostają w dzienniku).

Walka ma własny panel: obie strony z PŻ i KP oraz akcje `1` Atak i `2` Ucieczka, z rachunkiem
kości przy każdej. Z walki nie da się wyjść klawiszem `Esc`, tylko udaną ucieczką. Po zwycięstwie
albo ucieczce `E` (lub „Dalej”) wraca do lasu, a po porażce zostaje „Zacznij od nowa”.

Gdy obiekt jest w zasięgu, na dole ekranu pojawia się podpowiedź, np. `E Rozmawiaj · Leśniczy`,
a pod obiektem świeci pierścień. W czasie dialogu postać stoi w miejscu. Obiekty interaktywne
(`ranger`, `goblin`, `camp_chest`) są zdefiniowane w `apps/web/src/game/interactables.ts`,
a ich rozmowy w `apps/web/src/game/dialogue/conversations.ts`. Rzuty pokazuje panel kości
(`apps/web/src/ui/DiceRollPanel.tsx`), a ich pełne działanie trafia też do dziennika zdarzeń
w prawym górnym rogu. Miksturę można wypić
przyciskiem „Użyj” w ekwipunku, poza walką.

## Jakość kodu

| Polecenie | Co robi |
|---|---|
| `npm test` | wszystkie testy (Vitest, projekty: web, server, shared, engine, integration) |
| `npx vitest run --project integration` | same testy integracyjne z GDD 14 (`tests/integration`) |
| `npm run test:watch` | testy w trybie watch |
| `npm run typecheck` | `tsc` (strict) we wszystkich pakietach |
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier |
| `npm run check` | typecheck + lint + format:check + testy |

## Struktura repozytorium

```text
tiny-realms/
├── apps/
│   ├── web/                # React + Vite + React Three Fiber (render, UI, input, audio)
│   │   ├── public/assets/  # wybrane, zoptymalizowane modele, tekstury i dźwięki
│   │   └── src/
│   │       ├── app/        # App, główny Canvas
│   │       ├── api/        # klient HTTP do backendu (walidacja Zod)
│   │       ├── game/       # dane mapy, obiekty interaktywne, dialogi, wejście, wygładzanie — bez Reacta
│   │       ├── scene/      # komponenty R3F: las, postacie, NPC, skrzynia, kamera, światło
│   │       ├── store/      # Zustand: adaptery stanu aplikacji i stanu gry
│   │       ├── ui/         # komponenty HUD
│   │       └── test/       # konfiguracja testów (jsdom, jest-dom)
│   └── server/             # Fastify: health check i AI Game Master
│       └── src/
│           ├── config/     # zmienne środowiskowe (walidacja Zod)
│           ├── game-master/ # GameMasterService: prompt, walidacja, allowlista, fallback
│           ├── providers/  # dostawcy modelu za interfejsem GameMasterProvider (Anthropic)
│           └── routes/
├── packages/
│   ├── engine/             # reguły gry — czysty TypeScript, bez React/Three/I/O:
│   │                       #   ruch, interakcje, kości, testy, HP, walka, ekwipunek, łup, quest
│   └── shared/             # kontrakt sieciowy: typy i schematy Zod
├── tests/integration/      # testy integracyjne GDD 14: store → klient → Fastify → GM (model na niby)
├── docs/                   # architektura, katalog i źródła assetów
├── scripts/dev.mjs         # wspólne uruchamianie backendu i frontendu
└── assets/                 # surowe pobrane paczki (poza gitem i buildem)
```

## Stos technologiczny

TypeScript 6 (strict) · React 19 · Vite 8 · Three.js · React Three Fiber 9 · Drei 10 · Zustand 5 ·
Zod 4 · Howler.js · Node.js + Fastify 5 · Anthropic SDK (Claude API) · Vitest 5 · ESLint · Prettier
