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

## Narzędzia

- TypeScript **6.0** (strict, `noUncheckedIndexedAccess`). Wersja 7.x nie jest jeszcze obsługiwana
  przez `typescript-eslint`.
- Vitest 5 w trybie projektów: konfiguracja główna `vitest.config.ts`, a w każdym pakiecie własna
  (web: jsdom, pozostałe: node).
- ESLint (flat config, `typescript-eslint`, `react-hooks`) i Prettier.
