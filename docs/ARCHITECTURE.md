# Tiny Realms — architektura

Zaakceptowane decyzje architektoniczne. Zmiany wymagają akceptacji (patrz `AGENTS.md`).

## Podział na pakiety (npm workspaces)

| Pakiet | Rola | Zależy od |
|---|---|---|
| `apps/web` | render 3D (R3F), UI/HUD, input, audio (Howler), klient API | `shared`, `engine` (od Etapu 2) |
| `apps/server` | Fastify: health check, w Etapie 6 endpoint AI Game Mastera | `shared` |
| `packages/engine` | reguły gry jako czysty reducer `applyAction(state, action, rng) → { state, events }` | — |
| `packages/shared` | kontrakt sieciowy web ↔ server: typy, schematy Zod, stałe | `zod` |

Pakiety `shared` i `engine` eksportują bezpośrednio źródła `.ts`. Vite i tsx kompilują je w locie,
więc nie ma osobnego kroku budowania pakietów.

## Decyzje

1. **Stan autorytatywny w przeglądarce.** Silnik działa po stronie klienta i jest jedynym źródłem
   prawdy o stanie gry. Zustand jest tylko adapterem: przechowuje stan zwrócony przez silnik
   i stan UI. Komponenty React nie zmieniają stanu gry bezpośrednio.
2. **Backend bezstanowy.** Bez sesji i bazy danych. Frontend wysyła ograniczony kontekst
   wygenerowany przez silnik, a backend waliduje go (Zod), wywołuje LLM i waliduje odpowiedź.
3. **AI Game Master tylko proponuje.** Opcje i testy z odpowiedzi GM są filtrowane przez
   allowlistę. Rzuty i zmiany stanu wykonuje wyłącznie silnik.
4. **RNG wstrzykiwany do silnika.** Testy reguł są deterministyczne.
5. **Silnik bez zależności środowiskowych.** `packages/engine/tsconfig.json` nie zawiera bibliotek
   DOM ani typów Node, więc import API przeglądarki lub Node kończy się błędem typecheck.
6. **Komunikacja przez `/api/*`.** W trybie deweloperskim Vite przekazuje te żądania do backendu
   (proxy), dzięki czemu nie trzeba konfigurować CORS. Klucz API LLM pozostaje wyłącznie
   w zmiennych środowiskowych backendu.
7. **Surowe assety poza repozytorium.** Katalog `assets/` (ok. 0,8 GB) jest ignorowany przez git.
   Do gry trafiają tylko wybrane i zoptymalizowane pliki w `apps/web/public/assets/`
   (patrz `ASSET_CATALOG.md`).

## Etap 2: ruch postaci

8. **Ruch ciągły na płaszczyźnie X/Z z kolizjami z danych mapy.** GDD przewiduje „logiczną siatkę
   2D”. Pozycja gracza jest w jednostkach siatki (1 j. = 1 pole), ale ruch jest ciągły, a nie
   skokowy o pole. Drzewa i skały stoją w nieregularnych miejscach, a nie w środkach pól, więc
   blokady to okręgi (`CircleObstacle`) wyliczane z układu lasu, a nie zajęte pola. Nie ma
   fizyki rigid-body. Postać przy kolizji ślizga się wzdłuż przeszkody. Ruch jest liczony
   w krokach ≤ 0,1 j., więc postać nie przeniknie przez przeszkodę nawet przy długiej klatce.
   Pozostaje w obrębie granic mapy 24 × 24.
   - Silnik: `packages/engine/src/movement/` (`stepMovement`, `isPositionFree`, `PLAYER_MOVEMENT`).
   - Dane mapy: `apps/web/src/game/forestMap.ts`. Ten sam deterministyczny układ lasu służy
     do renderowania i do kolizji, więc „co widać, to blokuje”. Promienie kolizji drzew i skał
     są w `apps/web/src/scene/forest/colliders.ts`. Pnie modeli mają ok. 0,1 j., dlatego
     promień drzewa obejmuje też najniższe gałęzie. Promienie skał zmierzono z wierzchołków GLB.
   - Gdy w Etapie 3 pojawią się obiekty interaktywne (skrzynia, ognisko, NPC), dochodzą do
     `obstacles` jako kolejne okręgi.
9. **Przepływ klatki.** Na początku każdej klatki `PlayerController` (`useFrame` z priorytetem −1)
   czyta klawiaturę, zamienia kierunek ekranowy na kierunek w świecie i wywołuje
   `useGameStore.movePlayer`, a ten wywołuje silnik. Potem w tej samej klatce `Player` (model
   i animacje) oraz `IsometricCamera` czytają stan przez `getState()`, bez subskrypcji i bez
   renderów Reacta w każdej klatce. Komponenty nigdy nie zapisują pozycji.
10. **Animacja i kamera są wyłącznie wizualne.** Obrót modelu, przejścia Idle ↔ Walk (0,2 s)
    i podążanie kamery są wygładzane wykładniczo, niezależnie od FPS (`game/motion/smoothing.ts`),
    i nie wpływają na stan gry. Tempo klipu Walk = `speed / walkClipSpeed`, gdzie `walkClipSpeed`
    (0,85 j./s) zmierzono z ruchu stóp w klipie. Dzięki temu po zmianie prędkości stopy nadal
    nie ślizgają się po ziemi.
11. **Canvas renderuje każdą klatkę** (`frameloop="always"` zamiast `"demand"` z Etapu 1), bo
    postać jest animowana, a kamera się porusza.

## Narzędzia

- TypeScript **6.0** (strict, `noUncheckedIndexedAccess`). Wersja 7.x nie jest jeszcze obsługiwana
  przez `typescript-eslint`.
- Vitest 5 w trybie projektów: konfiguracja główna `vitest.config.ts`, a w każdym pakiecie własna
  (web: jsdom, pozostałe: node).
- ESLint (flat config, `typescript-eslint`, `react-hooks`) i Prettier.
