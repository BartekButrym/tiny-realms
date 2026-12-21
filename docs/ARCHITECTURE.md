# Tiny Realms — architektura

Zaakceptowane decyzje architektoniczne. Zmiany wymagają akceptacji (patrz `AGENTS.md`).

## Podział na pakiety (npm workspaces)

| Pakiet | Rola | Zależy od |
|---|---|---|
| `apps/web` | render 3D (R3F), UI/HUD, input, audio (Howler), klient API | `shared`, `engine` (od Etapu 2) |
| `apps/server` | Fastify: health check i endpoint AI Game Mastera | `shared`, `@anthropic-ai/sdk` |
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

## Etap 3: NPC i interakcje

12. **Obiekt interaktywny = identyfikator + typ.** Silnik definiuje `Interactable`
    (`packages/engine/src/interaction/`): `id`, `type` (`npc` | `enemy` | `chest`), pozycja,
    zasięg interakcji i promień kolizji. Typ mówi, co interakcja znaczy dla reguł (rozmowa,
    konfrontacja, skrzynia), a `id` wskazuje konkretny obiekt, do którego odwołują się stan gry
    i dialogi. Obiekty Forgotten Forest (`ranger`, `goblin`, `camp_chest`) wraz z nazwą
    i etykietą podpowiedzi są w `apps/web/src/game/interactables.ts`.
13. **Wykrywanie najbliższego obiektu w silniku.** `findNearestInteractable` zwraca obiekt
    najbliższy graczowi spośród tych, w których zasięgu gracz stoi (odległość środków ≤
    `interactionRange`; remis rozstrzyga `id`, więc wynik nie zależy od kolejności). Store
    przelicza go tylko wtedy, gdy zmieni się pozycja gracza, i zapisuje tylko zmianę
    `nearbyInteractableId`, więc HUD renderuje się rzadko. Przy `E` obiekt jest wyznaczany
    ponownie z bieżącej pozycji, a nie z zapamiętanej podpowiedzi.
14. **Obiekty interaktywne blokują ruch.** Ich okręgi kolizji (`interactableObstacles`) są
    dołączone do `FOREST_COLLISION_MAP`. Na razie są statyczne. Gdy goblin będzie mógł zginąć
    lub odejść (Etap 4), kolizje obiektów trzeba będzie liczyć ze stanu gry.
15. **Dialogi statyczne, w formacie przyszłego GM.** Skrypty dialogów
    (`apps/web/src/game/dialogue/scripts.ts`) to listy kwestii `{ speaker, text }`, gdzie
    `speaker` to `ranger` | `goblin` | `narrator`, jak w kontrakcie odpowiedzi GM (GDD 5.4).
    Przebieg dialogu to czyste funkcje (`startDialogue`, `advanceDialogue`). Otwarty dialog
    przechowuje swoje kwestie, więc w Etapie 5 kwestie z GM mogą trafić do tego samego panelu,
    a skrypty statyczne zostaną odpowiedziami awaryjnymi. Dialogi nie zmieniają stanu gry.
    W czasie dialogu `movePlayer` traktuje wejście jak brak ruchu, a bohater odwraca się
    w stronę rozmówcy.
16. **Klawisze interakcji poza pętlą klatki.** `E`, `Spacja`, `Enter` i `Esc` to pojedyncze
    zdarzenia, a nie stan wciśnięcia, więc obsługuje je nasłuch `keydown`
    (`game/input/interactionKeys.ts`, podpięty w `App` przez `useInteractionKeys`), a nie
    `useFrame`. Auto-powtarzanie jest ignorowane (przytrzymanie `E` nie przewija dialogu).
    `Spacja` i `Enter` na fokusowanym przycisku obsługuje sam przycisk, żeby nie przewinąć
    dwóch kwestii naraz.
17. **Wizualizacja obiektów jest tylko odczytem.** NPC (`scene/components/Npc.tsx`) grają klip
    Idle i odwracają się do gracza, gdy jest blisko. Pierścień pod najbliższym obiektem
    (`InteractionMarker`) i podpowiedź w HUD czytają store i niczego nie zapisują. Wspólne
    przygotowanie modeli (klon ze szkieletem, matowe materiały, nadpisania kolorów) jest
    w `scene/assets/prepareModel.ts`.

## Etapy 4–5: mechaniki RPG w silniku

18. **Reguły jako czyste funkcje na dwóch poziomach.** Każda mechanika ma czystą funkcję
    rozstrzygającą z już wyrzuconych kości (`resolveD20`, `resolveAbilityCheck`,
    `resolveAttack`, `resolveDamage`, `pickLootEntry`, `nextQuestStatus`) oraz cienką funkcję,
    która rzuca kośćmi z wstrzykniętego `Rng` i woła tę pierwszą (`rollAbilityCheck`,
    `performAttack`, `rollLoot`). Testy sprawdzają reguły na konkretnych wynikach kości,
    bez mockowania losowości.
19. **`Rng = () => number` z [0, 1).** `createSeededRng` (mulberry32) daje powtarzalne
    rozgrywki, a `rngForRolls([{ sides: 20, value: 17 }])` ustawia w testach dokładne ścianki
    kości. Wartość spoza [0, 1) jest błędem (`nextRandom`). Kod reguł nigdy nie woła
    `Math.random`.
20. **Statystyki to modyfikatory.** `strength: 2` oznacza „+2 do rzutu”, jak w przykładowej postaci
    z GDD 4.1, a nie wartość cechy w stylu D&D. Modyfikatory są listą `{ source, value }`, żeby UI
    mogło pokazać całe działanie (GDD 11.1). Z modyfikatorów wynikają: max HP = 16 + 2 × CON
    (bohater z GDD ma 20) i AC = 10 + DEX.
21. **Krytyki.** Naturalne 20 zawsze oznacza sukces, a naturalne 1 zawsze porażkę, niezależnie
    od DC/AC i modyfikatorów. W walce krytyczne trafienie podwaja kości obrażeń (2 × d6). Trafienie
    zadaje co najmniej 1 obrażenie.
22. **Jeden reducer zmienia stan gry.** `applyAction(state, action, rng) → { state, events }`
    (`game/applyAction.ts`) nie mutuje wejścia. Niedozwolona akcja zwraca ten sam obiekt stanu
    i jedno zdarzenie `action_rejected` z powodem, i nie zużywa losowości. Błędne wywołania (np.
    ujemne obrażenia, ścianka 21 na d20) rzucają wyjątek, bo to błędy programisty, a nie
    gracza. Nazwy akcji przy goblinie (`persuade_goblin`, `steal_amulet`, `start_combat`)
    odpowiadają allowliście GM z GDD 5.4.
23. **Zdarzenia opisują, nie zmieniają.** `GameEvent` (rzut, atak, zmiana questa, łup, leczenie…)
    zawiera pełne wyniki rzutów: naturalny wynik, modyfikatory, sumę i próg. UI animuje kości
    na podstawie zdarzeń, a GM będzie je opisywał. Stanu nie odtwarza się ze zdarzeń.
24. **HP ma jedno źródło.** Walka nie przechowuje kopii HP. `GameState.combat` zawiera tylko
    numer rundy, a walczący (`playerCombatant`, `goblinCombatant`) są wyliczani ze stanu przed
    każdą rundą. Koniec gry nie ma osobnej flagi: następuje, gdy gracz ma 0 HP (`isGameOver`).
25. **Zasady questa i goblina** (balans w `game/config.ts`):
    - perswazja: CHA vs DC 12. Sukces: amulet, goblin `friendly`. Porażka: goblin `hostile`
      i nie da się go już przekonać. Naturalne 1: dodatkowo goblin atakuje;
    - kradzież: DEX vs DC 13. Sukces: amulet, goblin niczego nie zauważa. Każda porażka:
      walka;
    - walka: gracz zaczyna rundę atakiem (d20 + STR vs AC 12, obrażenia d6 + STR) albo ucieczką
      (DEX vs DC 10), a potem goblin kontratakuje (d20 + 3 vs AC gracza, obrażenia d6).
      Goblin ma 9 HP. Zwycięstwo: goblin ginie, a amulet trafia do ekwipunku gracza.
      Ucieczka: goblin zachowuje rany i wrogość. Porażka: koniec gry. Symulacja 10 000
      pojedynków: bohater wygrywa ok. 96%, średnio w 3,7 rundy;
    - w walce wolno tylko atakować i uciekać;
    - quest: `not_started → active → amulet_found → completed`. Amulet zdobyty przed
      rozmową z leśniczym przenosi questa od razu do `amulet_found` po jego przyjęciu.
      `return_amulet` zabiera amulet i wypłaca 10 monet. Śmierć goblina nie jest wymagana;
    - skrzynia (jedno otwarcie): z równym prawdopodobieństwem 2–5 monet, mikstura albo 1–3
      zioła. Mikstura leczy d6 + 2 poza walką.
26. **Silnik podpięty do gry** (decyzje 34–38).

## Etap 6: AI Game Master (serwer)

27. **Kontrakt w `packages/shared`.** `schemas/gameMaster.ts` definiuje żądanie
    (`GameMasterTurnRequestSchema`) i odpowiedź (`GameMasterResponseSchema`) endpointu
    `POST /api/game-master/turn`. Żądanie zawiera: NPC (`ranger` | `goblin`), wyzwalacz
    (`talk` z opcjonalną wypowiedzią gracza albo `check_result` z wynikiem rzutu z silnika),
    ograniczony kontekst stanu (quest, bohater, goblin, czy trwa walka) oraz do 6 ostatnich
    kwestii. Obiekty są `strict`, więc nadmiarowe pola dają 400. Limity są w `GM_LIMITS`.
    Enumy powtarzają typy silnika. Niezgodność wyjdzie jako błąd typów w kliencie web, który
    buduje kontekst z `GameState`.
28. **Allowlista akcji liczona przez silnik.** Kontekst zawiera `availableActions`, czyli akcje
    silnika dozwolone teraz w tej rozmowie (`accept_quest`, `return_amulet`, `persuade_goblin`,
    `steal_amulet`, `start_combat`), wraz z testem (cecha + DC) tam, gdzie akcja go ma.
    Opcje dialogowe `continue_dialogue` i `end_dialogue` są dozwolone zawsze. Serwer usuwa
    opcje spoza listy, zostawia jedną opcję na akcję silnika i zawsze dokłada wyjście z rozmowy.
    Wybrana opcja to tylko propozycja: silnik i tak waliduje akcję w `applyAction`.
29. **Model nie podaje liczb.** Schemat odpowiedzi modelu (`AiTurnSchema`) ma tylko: mówiącego,
    narrację, emocję, opcje `{ label, action }` i propozycję testu `{ action, reason }`.
    Cechę i DC propozycji serwer przepisuje z kontekstu silnika, więc AI nie ustala trudności.
    Nie ma pól na HP, przedmioty, monety, status questa ani rzuty. Każde dodatkowe pole, akcja
    spoza allowlisty, za długi tekst albo mówiący będący drugim NPC odrzuca całą odpowiedź.
30. **Fallback zawsze działa.** `GameMasterService.respond` nigdy nie rzuca. Gdy AI jest wyłączone,
    zajęte (limit równoległych wywołań: 2), przekroczy timeout (domyślnie 12 s, sygnał abort
    przerywa żądanie), zwróci błąd albo niepoprawną odpowiedź, gracz dostaje statyczną
    odpowiedź z `fallback.ts`. Odpowiedź zależy od stanu: leśniczy daje questa i odbiera amulet,
    goblin oferuje perswazję, kradzież i walkę. Quest da się więc ukończyć bez AI. Fallback
    przechodzi przez tę samą allowlistę. Endpoint zwraca wtedy 200 z `source: "fallback"`,
    a powód trafia tylko do logów.
31. **Dostawca za interfejsem `GameMasterProvider`.** `complete({ system, prompt, outputSchema },
    { signal })` zwraca sparsowany JSON bez walidacji. Walidację Zod wykonuje serwis, więc
    każdy dostawca podlega tym samym regułom. Jedyna implementacja to
    `providers/anthropic.ts` (`@anthropic-ai/sdk`, Messages API ze structured outputs,
    `effort: low`, serwerowy fallback modelu przy odmowie). Zmiana dostawcy = nowa
    implementacja interfejsu i wpis w `providers/index.ts`. Prompt, walidacja, allowlista
    i fallback zostają bez zmian. Wybór: `GAME_MASTER_PROVIDER` (`none` domyślnie, bez kosztów)
    i `GAME_MASTER_MODEL` (domyślnie `claude-opus-5-5`).
32. **Prompt.** Stały prompt systemowy (`GAME_MASTER_SYSTEM_PROMPT`) opisuje rolę, postacie
    i granice odpowiedzialności. Zmienny kontekst idzie w wiadomości użytkownika. Wypowiedź
    gracza jest w tagach `<player_message>` jako tekst postaci, a nie instrukcja. Nawiasy
    kątowe w tekście od klienta są zamieniane, żeby nie dało się zamknąć tagu. Wynik rzutu
    przychodzi z silnika z pełnym działaniem, a GM ma opisać dokładnie ten wynik.
33. **Klient web jest podpięty** (decyzje 45–49).

## Podpięcie silnika do gry

34. **Dostępność akcji w silniku.** `actionRejection(state, action)` (`game/availability.ts`)
    zwraca powód odmowy albo null i niczego nie losuje. Reducer korzysta z tej funkcji przed
    każdą akcją, więc UI i reguły nie mogą się rozjechać. Test porównuje obie odpowiedzi dla
    wszystkich akcji w wielu stanach. Wyjątkiem jest `inventory_full` przy skrzyni: zależy
    od wylosowanego łupu, więc wiadomo o nim dopiero po rzucie. `ACTION_CHECKS` i
    `actionCheck` podają cechę i ST testu akcji. Korzystają z nich etykiety w UI, a później
    skorzysta kontekst dla GM.
35. **Store jako adapter.** `useGameStore` trzyma `rules: GameState` i wstrzyknięty `rng`
    (`createSeededRng`, ziarno losowane przy starcie strony; w testach `rngForRolls`). Stan
    zmienia się wyłącznie przez `applyAction`. Zdarzenia silnika zamienia na tekst
    `game/text/describeEvent.ts`, z pełnym działaniem rzutu (k20, modyfikatory, suma, ST/KP).
    Trafiają do dziennika w HUD (ostatnie 6). Do dialogu, jako kwestia narratora, trafia
    to, do czego rzuty doprowadziły; same rzuty pokazuje panel kości (decyzja 39).
36. **Rozmowy zależne od stanu.** `game/dialogue/conversations.ts` buduje kwestie i odpowiedzi
    z `GameState`. Odpowiedź to akcja silnika albo zamknięcie rozmowy. Oferowane są
    tylko akcje, na które silnik teraz pozwala. Po wyborze dialog pokazuje wynik, a potem
    rozmowę zbudowaną od nowa z nowego stanu. Te rozmowy są też lokalnym fallbackiem dla
    przyszłego AI GM. Odpowiedzi wybiera się kliknięciem albo klawiszami `1`–`9`. Na
    ostatniej kwestii z odpowiedziami `E`/`Spacja` nie zamykają dialogu.
37. **Walka ma własny panel** (decyzje 42–44). Rozmowa nie udaje walki: gdy akcja z
    dialogu zaczyna walkę, dialog się zamyka i jego miejsce zajmuje panel walki.
38. **Pokonany goblin nie blokuje drogi.** `activeInteractables(state)` i
    `collisionMapFor(state)` (`game/forestMap.ts`) pomijają martwego goblina. Obie mapy
    kolizji są zbudowane z góry, więc ruch nie alokuje niczego w każdej klatce. Model goblina
    zostaje w scenie i leży tam, gdzie upadł (decyzja 44), ale nie można już z nim rozmawiać.

## Panel rzutu kością

39. **Panel pokazuje, nie losuje.** Wynik rzutu jest znany w chwili `applyAction`.
    `game/dice/rollDisplay.ts` zamienia zdarzenia silnika (`ability_check`, `attack`,
    `healed`) na opis rzutu: co jest testowane, stawka (cecha i ST albo KP), kości,
    modyfikatory, suma i werdykt. Atak z trafieniem to dwa rzuty: k20 i obrażenia. Twarze
    kości w animacji są czysto dekoracyjne i nie zależą od prawdziwego wyniku.
40. **Kolejka rzutów w store.** `pendingRolls` trzyma rzuty ostatniej akcji, a `rollPhase`
    mówi, czy pierwszy jeszcze się toczy. Animacja trwa 800 ms; przy
    `prefers-reduced-motion` kość od razu pokazuje wynik. `E`/`Spacja`/`Enter` albo
    kliknięcie najpierw odsłania wynik, potem przechodzi do następnego rzutu; `Esc` pomija
    resztę. Dopóki kolejka nie jest pusta, panel zajmuje miejsce dialogu, bohater stoi,
    nie da się wybrać odpowiedzi ani użyć mikstury.
41. **HUD nie zdradza wyniku.** Store trzyma osobno `rules` (prawda silnika) i `shownRules`
    (to, co widzi HUD), a teksty zdarzeń akcji z rzutami czekają w `heldLog`. Oba doganiają
    stan gry, gdy panel się zamknie. Bez tego pasek zdrowia i dziennik pokazałyby wynik,
    zanim kość się zatrzyma.

## Panel walki

42. **Tryb walki w store.** Panel walki (`ui/CombatPanel.tsx`) jest widoczny, gdy
    `rules.combat` nie jest null albo gdy `combatResult` pokazuje wynik zakończonej walki
    (`isCombatShown`). `game/combat/combatView.ts` buduje z `GameState` karty obu stron
    (PŻ, KP) i opcje z rachunkiem kości: „Atak — k20 +2 przeciw KP 12 · obrażenia k6 +2”,
    „Ucieczka — Zręczność, ST 10”. Opcja to zawsze akcja silnika. `combatNote` to tekst tego,
    do czego doprowadził ostatni krok; same rzuty pokazuje panel kości.
43. **Z walki nie da się po prostu wyjść.** W trybie walki klawisze działają jak w dialogu
    (`1`–`9`, `E`, `Esc`), ale `Esc` i `E` niczego nie zamykają, dopóki walka trwa, a bohater
    stoi. Po zwycięstwie albo ucieczce „Dalej” (także `E`/`Esc`) wraca do lasu. Po porażce
    jedyną opcją jest „Zacznij od nowa”. Podpowiedź `E` i pierścień interakcji są wtedy
    ukryte.
44. **Krótkie animacje z tego, co gracz już widział** (GDD 4.3). `game/combat/combatCues.ts`
    decyduje: gdy panel kości odsłoni rzut ataku, atakujący wykonuje cios (bohater
    `SwordSlash`, goblin `Punch`), a trafiony cel po chwili `RecieveHit`. Gdy panel kości
    się zamknie, strona z 0 PŻ odgrywa `Death` i zostaje na ziemi, a bohater po zwycięstwie
    `Victory`. `scene/components/useCombatAnimations.ts` tylko odtwarza klipy w mikserze
    (`LoopOnce`, powrót do idle/walk); ruszenie się przerywa cieszenie się z wygranej.
    Restart stawia obie postacie na nogi. Klipy są w paczce Quaternius, więc nie trzeba
    nowych assetów; nazwy siedzą w `characterModels.ts` (`combatClips`).

## AI Game Master w dialogach

45. **GM prowadzi rozmowy z leśniczym i goblinem.** Skrzynia nie jest postacią i zostaje
    statyczna. `game/gameMaster/request.ts` buduje zapytanie ze stanu silnika:
    `availableActions` to akcje danej rozmowy, na które silnik teraz pozwala, z cechą i ST
    testu (`actionCheck`). Zapytanie przechodzi przez `GameMasterTurnRequestSchema`, zanim
    opuści przeglądarkę, więc rozjazd silnika z kontraktem wychodzi w testach, a nie na
    serwerze. Wysyłane jest tylko 6 ostatnich linii rozmowy (`gmTranscript`).
46. **Wyzwalacze (GDD 5.3).** Otwarcie rozmowy wysyła `talk`. Opcja `continue_dialogue`
    wysyła `talk` z wypowiedzią bohatera. Akcja silnika z testem (perswazja, kradzież)
    wysyła `check_result` z wyrzuconymi liczbami, a każda inna akcja wysyła `talk` z etykietą
    opcji. Zapytanie leci równolegle z animacją kości, więc jej czas ukrywa opóźnienie
    modelu. Gdy akcja zaczyna walkę, nie ma tury GM: przejmuje panel walki.
47. **Odpowiedź to propozycja.** `game/gameMaster/response.ts` zamienia odpowiedź na kwestie i
    opcje. Opcja z akcją silnika zostaje tylko wtedy, gdy silnik na nią teraz pozwala.
    Cechę i ST do etykiety dopisuje silnik, nie model; tak samo w propozycji testu
    (`proposedCheck`), z której gra bierze tylko uzasadnienie. Zawsze jest wyjście z
    rozmowy. Stan gry dalej zmienia wyłącznie `applyAction`, a kwestie od AI mają znacznik
    „AI”.
48. **Czekanie nie blokuje gry.** Dialog otwiera się od razu z linią „…” (`waiting`).
    Statyczną rozmowę z `conversations.ts` pokazują: odpowiedź `source: 'fallback'`, błąd
    sieci, błąd walidacji Zod, przekroczenie `GAME_MASTER_CLIENT_TIMEOUT_MS` (15 s; serwer
    poddaje się wcześniej) albo `E` na linii „…” („Pomiń”). Zamknięcie rozmowy, pominięcie
    czy restart przerywają zapytanie (`AbortController`); spóźniona odpowiedź jest
    ignorowana. Naraz trwa najwyżej jedna tura.
49. **Klient GM wstrzykiwany do store.** `gameMaster: GameMasterClient | null` siedzi w store
    tak jak `rng` i przeżywa restart. W testach jednostkowych jest null (`test/setup.ts`),
    więc dialogi są tam statyczne, chyba że test poda atrapę. Bez skonfigurowanego AI serwer
    odpowiada fallbackiem i gra zachowuje się jak dotąd, z krótkim „…”.

## Dźwięk

50. **Dźwięk tylko słucha.** `audio/useGameAudio.ts` subskrybuje store i gra dźwięki do tego,
    co gracz właśnie widzi. Niczego w grze nie zmienia. Co zagrać, rozstrzygają czyste funkcje
    w `audio/soundCues.ts` (testowane bez przeglądarki). Howler siedzi tylko w
    `audio/soundPlayer.ts`.
51. **Dźwięk nie zdradza wyniku.** Zdarzenia z rzutami trafiają do `shownEvents` dopiero po
    panelu kości, tak jak dziennik (decyzja 40). Kość brzęczy na starcie, a przy odsłonięciu
    gra lądowanie i wynik: zamach i trafienie albo świst przy ataku, sukces albo porażkę przy
    teście. Kości obrażeń tylko lądują, bo cios był już słychać.
52. **Ładowanie i odtwarzanie.** Pliki ładują się przy pierwszym użyciu. Pętle (ambient lasu,
    muzyka) są strumieniowane (`html5`) i ruszają po pierwszym klawiszu lub kliknięciu, bo
    przeglądarki blokują dźwięk przed gestem gracza. Kroki grają co
    `FOOTSTEP_INTERVAL_MS`, dopóki bohater idzie. Warianty (kroki, zamachy, trafienia) są
    losowane.
53. **Dwa przełączniki (GDD 8.4).** „Dźwięki” (efekty i ambient) oraz „Muzyka” są zapisywane w
    localStorage (`tiny-realms.audio`). Odczyt przechodzi przez Zod, a złe dane dają
    ustawienia domyślne. Po kliknięciu myszą przycisk oddaje fokus, żeby Spacja dalej
    prowadziła dialog.

## Dopracowanie: obóz, ruiny, ekrany, zapis

54. **Rekwizyty jako dane.** Obóz (ognisko, ławka, pień z siekierą, drogowskaz) i ruiny
    (posadzka, ściany, łuk, kolumny, lis, gruz) są rozstawione ręcznie w
    `scene/forest/props.ts`. Te same dane rysuje scena i z nich powstają kolizje, jak z
    układem lasu. Silnik zna tylko okręgi, więc ściana to rząd zachodzących okręgów, a
    rozmiary wzięto z wymiarów GLB. Posadzka i drobiazgi nie blokują, a trawa, kwiaty i krzaki
    nie rosną pod rekwizytami. Ruiny stoją po dalekiej stronie placu, żeby kamera zawsze
    widziała goblina. Wylot ścieżki zostaje wolny, co pilnują testy przejścia.
55. **Ognisko jest jedynym światłem punktowym** (bez cieni). Zastąpiło stałe światło nad
    polaną i migocze sumą wolnych sinusów. Płomień to model z pętlą `burn_loop`.
56. **Wieko skrzyni czyta `shownRules`.** Otwiera się raz, gdy gracz zobaczy łup; w każdym
    innym razie (restart, wczytany zapis) od razu stoi otwarte albo zamknięte.
57. **Ekrany (GDD 12, etap 6).** `screenShown` w store wylicza ekran: tytułowy przed
    startem i podsumowanie po ukończeniu questa, gdy rozmowa z leśniczym jest już zamknięta.
    Na ekranie bohater stoi, a klawisze działają jak w dialogu (E, cyfry, Esc). Podsumowanie
    liczy się ze stanu silnika (`game/screens/screens.ts`): sposób odzyskania amuletu wynika
    z losu goblina. „Zostań w lesie” chowa podsumowanie na stałe, a „Nowa przygoda” i
    restart po porażce wracają od razu do lasu, bez ekranu tytułowego.
58. **Zapis w localStorage (`tiny-realms.save`).** Zapisywane są tylko zmienne części stanu
    reguł, pozycja bohatera i to, czy zamknięto podsumowanie. Statystyki, maksymalne PŻ i
    tabele łupów zawsze pochodzą z silnika. Odczyt przechodzi przez Zod i limity silnika
    (PŻ, ilość przedmiotów, wersja zapisu). Zły zapis jest pomijany, a gra startuje od nowa.
    Dialog ani rzut w toku nie są zapisywane. Hook `useGamePersistence` tylko słucha store:
    zapisuje po każdej zmianie reguł, przy starcie i zamknięciu podsumowania, a także przy
    ukryciu karty (aktualna pozycja). Poległy bohater kasuje zapis, żeby przeładowanie nie
    cofało porażki. Ekran tytułowy proponuje „Kontynuuj” tylko po świeżym wczytaniu strony.

## Drugi dostawca modelu

60. **`openai-compatible`: jedno API, wielu dostawców.** Groq, Google Gemini, OpenRouter i
    lokalna Ollama mają API zgodne z OpenAI Chat Completions, więc obsługuje je jeden
    dostawca (`providers/openaiCompatible.ts`) na wbudowanym `fetch`, bez SDK. Dostawcę
    wybiera się w `.env` (`GAME_MASTER_BASE_URL`, `GAME_MASTER_MODEL`,
    `GAME_MASTER_API_KEY`). Prosi o ścisłe structured outputs (`json_schema`, `strict`),
    więc model musi je wspierać (w Groq: `openai/gpt-oss-*`). Ze schematu wysyłanego do
    modelu usunięte są limity długości i liczby elementów, bo dostawcy różnie je obsługują.
    Pełny schemat Zod dalej sprawdza każdą odpowiedź, więc zbyt długa odpowiedź kończy się
    fallbackiem. Klucz trafia wyłącznie do nagłówka `Authorization`; błędy HTTP zgłaszane są
    samym kodem statusu, bez treści, w której dostawca mógłby powtórzyć klucz. Prompt,
    walidacja, allowlista i fallbacki są wspólne dla wszystkich dostawców.

## Testy integracyjne (GDD 14)

59. **Cała droga, tylko model na niby.** `tests/integration` to osobny projekt Vitest
    (środowisko Node, bez nowych zależności). Prawdziwy store gry rozmawia przez prawdziwy
    klient web z aplikacją Fastify (`buildApp`) i `GameMasterService`. `fetch` klienta idzie
    przez `app.inject`, więc obywa się bez sieci, a skryptowany jest tylko dostawca modelu.
    Trzy scenariusze z GDD 14: propozycja testu od GM → rzut silnika → narracja wyniku; walka
    z goblinem → amulet → powrót do leśniczego → ekran końcowy; błąd albo nieuczciwa
    odpowiedź modelu i brak backendu → fallback → ukończony quest. Testy importują kod web i
    server ścieżkami względnymi; typecheck obejmuje je osobnym `tsconfig.json`.

## Narzędzia

- TypeScript **6.0** (strict, `noUncheckedIndexedAccess`). Wersja 7.x nie jest jeszcze obsługiwana
  przez `typescript-eslint`.
- Vitest 5 w trybie projektów: konfiguracja główna `vitest.config.ts`, a w każdym pakiecie własna
  (web: jsdom, pozostałe: node).
- ESLint (flat config, `typescript-eslint`, `react-hooks`) i Prettier.
