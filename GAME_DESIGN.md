# Tiny Realms --- Forgotten Forest

## Dokument projektowy i plan implementacji MVP

**Wersja:** 1.0\
**Status:** Założenia zatwierdzone do rozpoczęcia implementacji\
**Docelowa platforma:** przeglądarka desktopowa\
**Język projektu:** TypeScript\
**Nazwa robocza:** Tiny Realms

------------------------------------------------------------------------

## 1. Cel projektu

Zbudować małą, grywalną grę RPG w klimacie fantasy, z izometrycznym
widokiem 3D, prostą eksploracją, rzutami kośćmi w stylu D&D i agentem AI
pełniącym rolę Mistrza Gry (Game Master, GM).

Projekt jest jednocześnie eksperymentem z wykorzystaniem agentów AI w
aplikacji interaktywnej. AI ma wzbogacać narrację i reagować na
działania gracza, ale **nie może być odpowiedzialne za deterministyczne
reguły gry** (rzuty, obrażenia, ekwipunek, warunki ukończenia questa).

Pierwsze MVP ma być krótką, zamkniętą przygodą, którą można ukończyć w
jednej sesji.

### 1.1. Zakres MVP --- zatwierdzony

-   Jedna mała lokacja: **Forgotten Forest**.
-   Jedna izometryczna mapa.
-   Jedna postać sterowana przez gracza.
-   Jeden NPC --- leśniczy.
-   Jeden przeciwnik --- goblin.
-   Jedna skrzynia z losowym lootem.
-   Prosty ekwipunek.
-   Rzuty D20 i D6.
-   Jeden quest: odnalezienie zaginionego amuletu leśniczego.
-   Agent AI Game Master prowadzący krótką przygodę, dialogi i narrację.
-   Trzy sposoby rozwiązania głównego problemu: perswazja,
    skradanie/kradzież albo walka.

### 1.2. Poza zakresem MVP

Nie implementować na początku: - multiplayera i synchronizacji
sieciowej; - otwartego świata, wielu map i proceduralnego generowania
poziomów; - rozbudowanego systemu klas, poziomów, talentów i magii; -
ekonomii, sklepów i craftingu; - rozbudowanego systemu dialogowego z
dziesiątkami NPC; - autonomicznej symulacji życia NPC; - osobnych
agentów do każdej funkcji; - fizyki ragdoll, realistycznych kolizji i
swobodnego obracania kamery; - generowania modeli 3D w czasie gry.

------------------------------------------------------------------------

## 2. Wizja wizualna i kierunek artystyczny

### 2.1. Styl

Docelowy styl to **stylized low-poly 3D fantasy** --- kolorowe, czytelne
modele o uproszczonych kształtach, z miękkim, kierunkowym oświetleniem i
wyraźnym kontrastem między jasnymi polanami a ciemnym lasem.

Referencje wizualne dostarczone w rozmowie wskazują na: - izometryczny /
ukośny widok z góry; - trójwymiarowe drzewa iglaste, skały, trawę i
ruiny; - leśne ścieżki, polany, ogniska i małe obiekty otoczenia; -
lekko kreskówkowe postacie, które są czytelne z daleka; - ciepłe światło
na polanie i chłodniejsze, ciemniejsze obrzeża lasu; - prosty, dyskretny
HUD.

Nie kopiować dokładnie wyglądu żadnej z referencyjnych gier. Użyć ich
jako kierunku artystycznego.

### 2.2. Decyzja renderowania: prawdziwe 3D

Wybrać **Three.js + React Three Fiber**, a nie sprite-based 2D.

Uzasadnienie: - docelowe assety są modelami 3D; - modele można obracać i
animować bez tworzenia osobnych sprite sheetów; - drzewa, skały,
skrzynie i ruiny można swobodnie ustawiać w scenie; - kamera
ortograficzna daje wizualny efekt izometryczny bez perspektywicznego
zniekształcenia; - nadal można uprościć gameplay do poruszania się po
logicznej siatce 2D.

### 2.3. Kamera i scena

-   Kamera ortograficzna, ustawiona ukośnie z góry.
-   Kamera podąża za graczem z łagodnym wygładzaniem.
-   Kamera nie obraca się w MVP.
-   Brak swobodnego zoomu; ewentualnie jeden kontrolowany poziom zoomu.
-   Świat jest sceną 3D, ale logika ruchu opiera się o siatkę X/Z.
-   Używać cieni kierunkowych i ciepłego światła punktowego przy
    ognisku.
-   Ograniczyć liczbę dynamicznych świateł i kosztownych efektów
    post-processingu.

### 2.4. Mapa Forgotten Forest

Jedna niewielka mapa, orientacyjnie 24 × 24 pola logiczne. Wymiary mogą
zostać zmienione podczas prototypowania.

Proponowane obszary: 1. **Leśna polana / obóz** --- miejsce startu,
leśniczy, ognisko i skrzynia. 2. **Leśna ścieżka** --- prowadzi w głąb
lasu; drzewa i skały ograniczają przejście. 3. **Stara ruina** --- mała
przestrzeń z goblinem i amuletem. 4. **Ukryte przejście / pobocze** ---
opcjonalna droga umożliwiająca podejście do goblina z ukrycia.

Nie budować ogromnej mapy. Ważna jest czytelność i krótki czas
przejścia.

------------------------------------------------------------------------

## 3. Pętla rozgrywki i quest

### 3.1. Założenie fabularne

Leśniczy zgubił rodzinny amulet podczas patrolu. Ostatni raz widziano go
w pobliżu starych ruin. Goblin znalazł amulet i zabrał go do swojej
kryjówki.

Gracz ma odnaleźć amulet i zwrócić go leśniczemu.

### 3.2. Przebieg questa

1.  Gracz rozpoczyna przy obozie w Forgotten Forest.
2.  Rozmawia z leśniczym.
3.  Leśniczy wyjaśnia, że zgubił amulet i prosi o pomoc.
4.  Gracz rusza ścieżką w stronę ruin.
5.  Odkrywa goblina i jego kryjówkę.
6.  Gracz wybiera sposób rozwiązania problemu:
    -   **Perswazja:** rozmowa z goblinem i test Charisma (D20).
    -   **Skradanie / kradzież:** test Dexterity (D20), aby zabrać
        amulet bez walki.
    -   **Walka:** turowy pojedynek, atak D20 i obrażenia D6.
7.  Gracz zdobywa amulet.
8.  Wraca do leśniczego.
9.  Quest zostaje ukończony, a gracz otrzymuje nagrodę.

### 3.3. Warunki ukończenia

Quest jest ukończony, jeśli: - gracz posiada przedmiot
`ranger_amulet`; - rozmawia z leśniczym; - leśniczy odbiera amulet.

Śmierć goblina nie jest wymagana. Goblin może pozostać przy życiu po
udanej perswazji lub kradzieży.

### 3.4. Skrzynia i loot

Jedna skrzynia w pobliżu obozu. Po otwarciu przyznaje jeden losowy
przedmiot z małej, kontrolowanej tabeli: - 2--5 monet; - mikstura
lecząca; - mała ilość surowców / ziół.

Wynik losowania ma pochodzić z kodu gry, nie od LLM. Skrzynia może być
otwarta tylko raz.

------------------------------------------------------------------------

## 4. Mechaniki gry

### 4.1. Statystyki gracza

Na potrzeby MVP wystarczą cztery statystyki:

  Statystyka     Zastosowanie
  -------------- -----------------------------
  Strength       atak wręcz
  Dexterity      skradanie, kradzież i uniki
  Charisma       perswazja
  Constitution   maksymalne HP

Wartości początkowe powinny być proste i zbalansowane ręcznie. Nie
implementować pełnego systemu D&D.

Przykładowa postać: - HP: 20/20 - Strength: +2 - Dexterity: +2 -
Charisma: +1 - Constitution: +2

### 4.2. Rzuty kośćmi

-   D20: testy umiejętności i trafienia.
-   D6: obrażenia w walce.
-   Wynik rzutu jest generowany po stronie silnika gry.
-   UI pokazuje animację kości, a następnie wynik, modyfikator i próg
    trudności.
-   Dla prototypu można zacząć od animacji wizualnej 3D lub animowanego
    widgetu UI; wynik matematyczny zawsze pochodzi z logiki gry.

Podstawowy test: `total = d20 + modifier`

Sukces, jeśli `total >= difficultyClass`.

Zasady krytyczne dla uproszczonego systemu: - naturalne 20 oznacza
sukces krytyczny; - naturalne 1 oznacza porażkę krytyczną; - w
pozostałych przypadkach wynik porównuje się z DC.

Nie należy przedstawiać tego jako pełnej zgodności z oficjalnymi
zasadami D&D. To własny, uproszczony system inspirowany tabletop RPG.

### 4.3. Walka

Minimalna walka turowa: 1. Gracz wybiera „Atak". 2. Silnik wykonuje
D20 + Strength. 3. Jeśli wynik osiąga AC goblina, atak trafia. 4. Silnik
wykonuje D6 + ewentualny modyfikator obrażeń. 5. HP goblina zostaje
zmniejszone. 6. Jeśli goblin przeżyje, wykonuje prosty atak. 7. Walka
trwa do zwycięstwa, ucieczki albo porażki gracza.

Nie wymagać zaawansowanego pathfindingu ani animacji bojowych. Wystarczą
czytelne stany i krótkie animacje.

### 4.4. Ruch i interakcje

-   Ruch klawiaturą WASD lub strzałkami.
-   Ruch po siatce logicznej, z płynną interpolacją modelu.
-   Obiekty interaktywne mają zasięg interakcji.
-   Klawisz `E` uruchamia interakcję z najbliższym obiektem.
-   Kliknięcie obiektu może być dodatkową metodą interakcji.
-   Kolizje i blokady ruchu są określone przez dane mapy, nie przez
    fizykę rigid-body.

------------------------------------------------------------------------

## 5. Agent AI --- Game Master

### 5.1. Rola agenta

Game Master jest narratorem i prowadzącym przygodę. Ma sprawiać, że gra
reaguje na działania gracza, a dialogi są bardziej naturalne niż zestaw
statycznych kwestii.

Agent: - prowadzi dialog z leśniczym i goblinem; - opisuje miejsca i
odkrycia; - przedstawia konsekwencje działań gracza; - proponuje testy
umiejętności w uzasadnionych sytuacjach; - reaguje narracyjnie na wynik
testu; - pomaga utrzymać spójność fabularną questa.

### 5.2. Granice odpowiedzialności

**Silnik gry jest jedynym źródłem prawdy o stanie gry.**

Agent nie może: - samodzielnie ustalać wyniku rzutu; - zmieniać HP,
statystyk, ekwipunku ani liczby monet; - przyznawać amuletu bez
przejścia przez reguły gry; - oznaczać questa jako ukończonego; -
tworzyć nieistniejących obiektów na mapie; - omijać walidacji warunków
akcji.

Agent może: - zaproponować typ testu i jego trudność z dozwolonego
zestawu; - wygenerować dialog i opis narracyjny; - wskazać jedną z
dozwolonych intencji NPC; - zinterpretować przekazany przez grę wynik
rzutu.

### 5.3. Przykładowy przebieg integracji

1.  Gracz wybiera rozmowę z NPC.
2.  Frontend wysyła do backendu identyfikator NPC, wypowiedź gracza i
    aktualny, ograniczony kontekst.
3.  Backend pobiera stan gry z autorytatywnego Game Engine / sesji.
4.  Backend wywołuje model językowy z instrukcjami Game Mastera.
5.  Model zwraca odpowiedź w ustrukturyzowanym formacie.
6.  Backend waliduje odpowiedź (np. Zod).
7.  Frontend wyświetla dialog i ewentualną propozycję testu.
8.  Jeśli gracz zaakceptuje test, silnik wykonuje rzut.
9.  Wynik trafia do kolejnego wywołania GM, który opisuje konsekwencję.
10. Silnik aktualizuje stan gry według własnych reguł.

### 5.4. Proponowany kontrakt odpowiedzi GM

Przykładowy typ TypeScript:

``` ts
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

To format poglądowy. Przed implementacją należy dopasować go do
rzeczywistego flow i walidować na backendzie.

### 5.5. Ograniczenie swobody AI

-   GM działa w ramach konkretnego questa i znanych postaci.
-   Backend przesyła tylko niezbędny kontekst.
-   Akcje są wybierane z allowlisty.
-   Odpowiedzi są walidowane schematem.
-   Nieznana akcja lub niepoprawny JSON oznacza bezpieczny fallback do
    statycznej odpowiedzi.
-   Należy ograniczyć długość odpowiedzi i liczbę wywołań modelu.
-   Klucz API nigdy nie trafia do przeglądarki.
-   MVP nie wymaga osobnego frameworka agentowego ani systemu wielu
    agentów. Wystarczy jeden serwerowy moduł GM z wywołaniem LLM i
    kontrolowanymi narzędziami.

### 5.6. Koszt i niezawodność

-   Wywołania AI tylko przy dialogach i zdarzeniach fabularnych, nie w
    każdej klatce gry.
-   Nie wysyłać całej historii rozmowy bez ograniczeń; używać krótkiego
    podsumowania i bieżącego kontekstu.
-   Dodać timeout, obsługę błędów i prosty fallback.
-   Dodać limit długości wejścia/wyjścia.
-   Przechowywać klucz API w zmiennej środowiskowej backendu.
-   Jeśli AI jest niedostępne, gracz nadal może ukończyć quest za pomocą
    przygotowanych odpowiedzi awaryjnych.

------------------------------------------------------------------------

## 6. Stack technologiczny

### 6.1. Frontend

  Obszar                Wybór
  --------------------- --------------------------------
  Język                 TypeScript
  UI                    React
  Bundler/dev server    Vite
  3D                    Three.js
  Integracja React/3D   React Three Fiber
  Helpery R3F           @react-three/drei
  Stan UI i gry         Zustand
  Walidacja danych      Zod
  Audio                 Howler.js
  Testy                 Vitest + React Testing Library

### 6.2. Backend

  Obszar      Wybór
  ----------- -----------------------------------------------------------------
  Runtime     Node.js
  Język       TypeScript
  HTTP API    Fastify
  Walidacja   Zod
  AI          API wybranego dostawcy LLM, za interfejsem `GameMasterProvider`
  Testy       Vitest

Backend jest potrzebny głównie do bezpiecznej komunikacji z LLM. Nie
trzeba na początku budować kont, bazy danych ani systemu multiplayer.

### 6.3. Biblioteki i dokumentacja

-   React: https://react.dev/
-   Vite: https://vite.dev/
-   Three.js: https://threejs.org/
-   React Three Fiber: https://r3f.docs.pmnd.rs/
-   Drei: https://drei.docs.pmnd.rs/
-   Zustand: https://zustand.docs.pmnd.rs/
-   Howler.js: https://howlerjs.com/
-   Fastify: https://fastify.dev/
-   Zod: https://zod.dev/
-   Vitest: https://vitest.dev/

### 6.4. Dlaczego nie Godot?

Godot jest dobrym silnikiem gier, ale w tym projekcie priorytetem jest
wykorzystanie istniejącego doświadczenia JavaScript/TypeScript/Node.js i
integracja z AI. React Three Fiber pozwala budować grę w znanym
ekosystemie webowym.

------------------------------------------------------------------------

## 7. Assety --- konkretna lista do pobrania

Poniższe paczki są propozycją startową, a nie obowiązkiem wykorzystania
wszystkich modeli. Przed włączeniem assetu do repozytorium należy
sprawdzić zawartość pobranego archiwum, formaty, licencję i to, czy
model wizualnie pasuje do reszty sceny.

**Preferować GLB/glTF**, ponieważ dobrze współpracuje z Three.js. Jeśli
paczka zawiera tylko FBX/OBJ/Blend, przekonwertować wybrane modele do
GLB w Blenderze.

### 7.1. Środowisko --- drzewa, skały, roślinność

#### Quaternius --- Ultimate Stylized Nature Pack

-   Link:
    https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr
-   Ponad 60 assetów natury.
-   Drzewa, skały, krzewy, kwiaty, trawa i inne elementy otoczenia.
-   Formaty FBX i GLB.
-   Licencja wskazana na stronie: CC0 / Public Domain.
-   **Rekomendacja: główna paczka roślinności dla Forgotten Forest.**

Ta paczka jest szczególnie interesująca ze względu na stylizowany
wygląd, który odpowiada referencjom.

#### Quaternius --- Texture Fantasy Nature Pack

-   Link: https://quaternius.com/packs/texturedfantasynature.html
-   Fantasy-themed drzewa, kwiaty, krzewy i grzyby.
-   Tekstury oparte na gradientach.
-   Formaty FBX, OBJ i Blend.
-   Licencja: CC0.
-   **Rekomendacja: opcjonalne uzupełnienie, jeśli modele pasują
    stylistycznie do głównej paczki.**

Nie mieszać bez potrzeby wielu zestawów drzew o mocno różnej geometrii i
kolorystyce.

### 7.2. Bohater i goblin

#### Quaternius --- Ultimate Animated Character Pack

-   Link: https://quaternius.com/packs/ultimatedanimatedcharacter
-   Ponad 50 animowanych postaci.
-   Zawiera wiele animacji.
-   Formaty FBX, OBJ i Blend.
-   Licencja: CC0.
-   **Rekomendacja: przejrzeć modele i wybrać bohatera pasującego do
    stylu gry.**

Uwaga: strona wymienia FBX/OBJ/Blend, a nie GLB. W razie wyboru modelu
należy przekonwertować go w Blenderze do GLB i sprawdzić, czy animacje
szkieletowe eksportują się poprawnie.

#### Quaternius --- Cute Animated Monsters Pack

-   Link: https://quaternius.com/packs/cutemonsters
-   21 animowanych potworów.
-   Tekstury i animacje.
-   Wymienione formaty obejmują glTF.
-   Licencja: CC0.
-   **Rekomendacja: pierwsza paczka do sprawdzenia pod kątem goblina lub
    innego małego przeciwnika.**

Nie zakładać, że paczka zawiera konkretnie goblina --- trzeba sprawdzić
podglądy i pobrane modele. Jeśli nie ma odpowiedniego goblina, na MVP
użyć najbardziej pasującego małego potwora albo prostego placeholdera.
Nie kupować ani nie tworzyć dodatkowego modelu tylko po to, by odtworzyć
dokładnie goblina z koncepcji.

#### Quaternius --- Ultimate Monsters

-   Link: https://quaternius.com/packs/ultimatemonsters.html
-   50 animowanych potworów.
-   Formaty obejmują glTF.
-   Licencja: CC0.
-   **Rekomendacja: alternatywna biblioteka przeciwników; warto
    sprawdzić, czy któryś model nadaje się do roli goblina.**

### 7.3. Skrzynie, przedmioty, broń i elementy obozu

#### Quaternius --- Fantasy Props MegaKit

-   Link: https://quaternius.com/packs/fantasypropsmegakit
-   Ponad 200 średniowiecznych rekwizytów.
-   Skrzynie, broń, narzędzia, mikstury, meble, stoiska i inne obiekty.
-   Formaty obejmują glTF.
-   CC0 dla bezpłatnej zawartości wskazanej przez autora; strona
    rozróżnia część bezpłatną i pełny zestaw.
-   **Rekomendacja: źródło skrzyni, broni, mikstur i drobnych
    przedmiotów.**

Pobierając, upewnić się, że wybrane modele znajdują się w bezpłatnej
wersji paczki.

#### Quaternius --- Medieval Village Pack

-   Link: https://poly.pizza/bundle/Medieval-Village-Pack-NsHhjhlrfY
-   Średniowieczne budynki i rekwizyty.
-   M.in. domy, ogrodzenia, ścieżki, beczki, ławki, ognisko, skrzynie i
    studnia.
-   Formaty FBX i GLB.
-   Licencja: CC0.
-   **Rekomendacja: wykorzystać pojedyncze elementy, np. ławkę, ognisko,
    płot lub kamienne fragmenty ruin.**

Nie trzeba budować wioski --- paczka jest źródłem pojedynczych
rekwizytów.

#### Kenney --- Fantasy Town Kit

-   Link: https://kenney.nl/assets/fantasy-town-kit
-   160 elementów modularnych.
-   Budynki, ściany, ogrodzenia i elementy średniowiecznego miasteczka.
-   Modele low-poly.
-   Licencja: CC0.
-   **Rekomendacja: opcjonalne elementy ruin lub małej zabudowy.**

Modele Kenney mogą mieć nieco inny charakter niż wybrane modele
Quaternius. Przed użyciem należy sprawdzić, czy dobrze wyglądają razem.

### 7.4. Proponowany minimalny zestaw assetów do MVP

Na początku pobrać tylko:

1.  Quaternius Ultimate Stylized Nature Pack --- drzewa, krzewy, skały i
    trawa.
2.  Quaternius Cute Animated Monsters Pack --- poszukać przeciwnika.
3.  Quaternius Ultimate Animated Character Pack --- wybrać bohatera.
4.  Quaternius Fantasy Props MegaKit --- skrzynia, mikstura, broń i
    rekwizyty.
5.  Quaternius Medieval Village Pack --- opcjonalnie ognisko, ławka i
    elementy ruin.

Nie pobierać wszystkich możliwych paczek i nie importować całej
zawartości do sceny. Najpierw przygotować mały katalog wybranych modeli.

### 7.5. Pipeline assetów

1.  Pobrać archiwum paczki.
2.  Sprawdzić pliki i licencję.
3.  Wybrać tylko potrzebne modele.
4.  Jeśli model nie jest w GLB/glTF, otworzyć go w Blenderze.
5.  Sprawdzić materiały, tekstury, skalę i orientację osi.
6.  Wyeksportować do GLB.
7.  Jeśli model ma animacje, sprawdzić ich eksport i nazwy klipów.
8.  Dodać plik do `public/assets/models/`.
9.  Zapisać źródło i licencję w `ASSET_CREDITS.md`.

Ważne: - ujednolicić skalę modeli; - ustalić wspólny kierunek przodu
postaci; - sprawdzić, czy tekstury są dołączone lub poprawnie
wskazane; - unikać niepotrzebnie dużych tekstur; - nie zakładać, że
każdy model z paczki ma animacje.

------------------------------------------------------------------------

## 8. Dźwięki i audio

### 8.1. Paczki rekomendowane

#### Kenney --- RPG Audio

-   Link: https://kenney.nl/assets/rpg-audio
-   50 plików audio.
-   Kategoria: RPG, kroki, broń i efekty akcji.
-   Licencja: CC0.
-   **Rekomendacja: podstawowy zestaw dźwięków akcji do MVP.**

#### Kenney --- Interface Sounds

-   Link: https://kenney.nl/assets/interface-sounds
-   100 efektów interfejsu.
-   Kliknięcia, przyciski, przełączniki i potwierdzenia.
-   Licencja: CC0.
-   **Rekomendacja: HUD, ekwipunek, przyciski i interakcje.**

#### Kenney --- UI Audio

-   Link: https://kenney.nl/assets/ui-audio
-   50 efektów interfejsu.
-   Licencja: CC0.
-   **Rekomendacja: alternatywa lub uzupełnienie Interface Sounds. Nie
    trzeba pobierać obu na samym początku.**

### 8.2. Konkretne efekty z Freesound

#### Sword slash --- colorsCrimsonTears

-   Link: https://freesound.org/people/colorsCrimsonTears/sounds/580307/
-   Krótki efekt cięcia mieczem.
-   WAV, ok. 0,44 s.
-   Licencja: CC0.
-   **Zastosowanie: atak gracza.**

#### Forest birds --- Magnesus

-   Link: https://freesound.org/people/Magnesus/sounds/723913/
-   Zapętlony ambient śpiewu ptaków nagrany w polskim lesie.
-   WAV, ok. 27 s.
-   Licencja: CC0.
-   **Zastosowanie: tło Forgotten Forest.**

#### Forest Ambient LOOP --- Imjeax

-   Link: https://freesound.org/people/Imjeax/sounds/427400/
-   Ambient lasu przygotowany do zapętlania.
-   Licencja i informacje o źródłach są na stronie nagrania.
-   **Uwaga: sprawdzić licencje wszystkich użytych nagrań składowych i
    warunki autora przed dystrybucją. Jeśli nie ma pewności, użyć
    nagrania CC0 zamiast tego pliku.**

### 8.3. Dodatkowe źródło --- D&D Soundboard

-   Link: https://sfxmint.com/soundboard/dnd
-   Zestaw krótkich efektów fantasy: rzuty kośćmi, miecze, magia,
    potwory, skrzynia, monety i ambienty.
-   Strona deklaruje CC0 i możliwość pobierania.
-   **Rekomendacja: szczególnie przydatne do znalezienia dźwięku rzutu
    kością i otwierania skrzyni.**
-   Przed użyciem sprawdzić warunki licencji na stronie i zachować kopię
    informacji o licencji.

### 8.4. Minimalna lista dźwięków MVP

  Zdarzenie                  Proponowane źródło
  -------------------------- ---------------------------------------------------
  Kliknięcie UI              Kenney Interface Sounds
  Otwarcie ekwipunku         Kenney Interface Sounds
  Rzut D20                   SFXMint D&D Soundboard
  Rzut D6                    ten sam efekt rzutu lub wariant
  Atak mieczem               Freesound Sword Slash
  Trafienie / uderzenie      Kenney RPG Audio
  Kroki                      Kenney RPG Audio
  Otwieranie skrzyni         SFXMint D&D Soundboard
  Ognisko                    SFXMint D&D Soundboard lub inny zweryfikowany CC0
  Ambient lasu               Freesound Forest birds
  Dźwięk ukończenia questa   Kenney Interface Sounds lub własny efekt

Audio odtwarzać przez Howler.js. Dźwięki ambientowe zapętlać, a efekty
jednorazowe odtwarzać z kontrolą głośności. Dodać możliwość wyciszenia
dźwięków i muzyki.

------------------------------------------------------------------------

## 9. Struktura repozytorium

Proponowana struktura monorepo:

``` text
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

To propozycja, nie sztywne wymaganie. Jeśli monorepo utrudni start,
można zacząć od jednego projektu Vite i osobnego katalogu backendu.

### 9.1. Podział odpowiedzialności

**Frontend** - renderowanie sceny; - obsługa ruchu i interakcji; - HUD,
dialogi, ekwipunek; - animacje kości; - lokalne przechowywanie bieżącego
stanu sesji; - odtwarzanie audio.

**Game Engine (TypeScript, niezależny od React)** - reguły rzutów; -
statystyki i HP; - walka; - ekwipunek; - quest state; - interakcje i
walidacja dozwolonych akcji.

Game Engine powinien być możliwie czystą warstwą logiki, którą da się
testować bez renderowania sceny.

**Backend** - wywołania LLM; - walidacja odpowiedzi GM; - ukrywanie
klucza API; - timeouty i fallbacki; - kontrola kontekstu wysyłanego do
modelu.

------------------------------------------------------------------------

## 10. Model danych --- propozycja

``` ts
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

To model startowy. Agent programistyczny powinien go dopracować i
rozdzielić typy domenowe od stanu UI.

------------------------------------------------------------------------

## 11. UI / UX

Minimalny interfejs: - główny widok gry zajmuje większość ekranu; -
pasek HP gracza; - mały panel ekwipunku / skrótów; - licznik monet; -
panel dialogowy z nazwą postaci; - panel rzutu kością z wynikiem i
opisem testu; - mały dziennik questa; - widoczna wskazówka interakcji,
np. `E — Rozmawiaj`.

Interfejs powinien być czytelny, ale nie zasłaniać świata. Wizualnie
dopasować go do fantasy: ciepłe, przygaszone kolory, subtelne ramki,
proste ikony.

### 11.1. UX rzutu kością

Po rozpoczęciu testu: 1. pokazać typ testu i stawkę; 2. odtworzyć dźwięk
rzutu; 3. pokazać animację kości; 4. wyświetlić wynik kości; 5. pokazać
modyfikator i końcową sumę; 6. pokazać sukces lub porażkę; 7. przekazać
wynik do GM, aby wygenerował narracyjny komentarz.

Wynik musi być widoczny i zrozumiały. Nie ukrywać matematyki za samym
opisem AI.

------------------------------------------------------------------------

## 12. Plan implementacji

Kolejność jest ważniejsza niż szacowany czas. Nie należy przechodzić do
kolejnego etapu, jeśli podstawowy przepływ z poprzedniego nie działa.

### Etap 0 --- przygotowanie projektu

-   Utworzyć repozytorium i aplikację Vite + React + TypeScript.
-   Dodać backend Fastify.
-   Dodać Zustand, R3F, Drei, Zod i Howler.
-   Ustawić linting, formatowanie i testy.
-   Utworzyć katalog assetów i plik `ASSET_CREDITS.md`.

**Gotowe, gdy:** aplikacja uruchamia się lokalnie, backend odpowiada na
health check, testy działają.

### Etap 1 --- scena 3D i kamera

-   Utworzyć teren i prostą siatkę.
-   Dodać kamerę ortograficzną.
-   Dodać światło kierunkowe i ambient.
-   Zaimportować kilka drzew, skał i fragmentów ścieżki.
-   Zbudować pierwszą polanę i fragment lasu.

**Gotowe, gdy:** istnieje czytelna scena Forgotten Forest z docelowym
kierunkiem artystycznym.

### Etap 2 --- postać i poruszanie

-   Zaimportować model gracza.
-   Dodać idle i walk, jeśli dostępne.
-   Dodać ruch WASD po siatce.
-   Dodać płynne przemieszczanie i obracanie postaci w kierunku ruchu.
-   Dodać blokowanie pól zajętych przez przeszkody.
-   Dodać kamerę podążającą za graczem.

**Gotowe, gdy:** gracz może przejść od obozu do ruin i nie przenika
przez przeszkody.

### Etap 3 --- interakcje i quest bez AI

-   Dodać leśniczego i goblina.
-   Dodać skrzynię.
-   Dodać interakcję klawiszem E.
-   Dodać podstawowe okna dialogowe.
-   Dodać quest state machine.
-   Zaimplementować trzy ścieżki zdobycia amuletu.
-   Dodać ekwipunek i loot.

**Gotowe, gdy:** quest można ukończyć bez integracji LLM, korzystając z
prostych, statycznych dialogów.

### Etap 4 --- kości i walka

-   Zaimplementować D20 i D6.
-   Dodać testy jednostkowe reguł.
-   Dodać wizualizację rzutu.
-   Dodać walkę turową.
-   Dodać HP goblina i gracza.
-   Dodać warunki zwycięstwa i porażki.

**Gotowe, gdy:** walka i testy umiejętności działają deterministycznie
względem przekazanego wyniku RNG.

### Etap 5 --- AI Game Master

-   Zdefiniować interfejs `GameMasterProvider`.
-   Dodać endpoint dialogowy w Fastify.
-   Dodać prompt systemowy GM.
-   Dodać schemat Zod odpowiedzi.
-   Dodać ograniczony kontekst gry.
-   Dodać narrację dla rozmowy z leśniczym i goblinem.
-   Dodać obsługę wyniku testu.
-   Dodać timeout, fallback i limit długości odpowiedzi.

**Gotowe, gdy:** GM prowadzi questa, reaguje na wynik rzutu i nie może
samodzielnie zmieniać stanu gry.

### Etap 6 --- audio i dopracowanie

-   Dodać ambient lasu.
-   Dodać kroki, atak, trafienie, skrzynię i UI.
-   Dodać animacje interakcji.
-   Dopracować oświetlenie i kolory.
-   Dodać ekran startowy i ekran ukończenia questa.
-   Dodać zapis sesji w localStorage, jeśli czas pozwoli.

**Gotowe, gdy:** można przejść całą przygodę od startu do końca bez
ręcznej ingerencji developera.

------------------------------------------------------------------------

## 13. Kryteria akceptacji MVP

MVP uznajemy za gotowe, jeśli:

-   [ ] Gra uruchamia się w przeglądarce desktopowej.
-   [ ] Scena ma stałą kamerę ortograficzną i izometryczny wygląd.
-   [ ] Mapa Forgotten Forest zawiera obóz, ścieżkę i ruiny.
-   [ ] Gracz porusza się po mapie i nie przechodzi przez przeszkody.
-   [ ] Gracz może porozmawiać z leśniczym.
-   [ ] Gracz może wejść w interakcję z goblinem.
-   [ ] Gracz może otworzyć skrzynię tylko raz.
-   [ ] Skrzynia przyznaje losowy przedmiot.
-   [ ] Ekwipunek pokazuje zdobyte przedmioty.
-   [ ] D20 działa dla testów umiejętności.
-   [ ] D6 działa dla obrażeń.
-   [ ] Walka z goblinem może zakończyć się zwycięstwem lub porażką.
-   [ ] Gracz może zdobyć amulet przez perswazję, skradanie/kradzież
    albo walkę.
-   [ ] Gracz może zwrócić amulet leśniczemu.
-   [ ] Quest zmienia stan na ukończony.
-   [ ] Game Master prowadzi dialog i reaguje na wyniki testów.
-   [ ] Błąd API AI nie blokuje ukończenia questa.
-   [ ] Agent nie może bezpośrednio zmieniać HP, ekwipunku ani stanu
    questa.
-   [ ] Podstawowe dźwięki i ambient działają.
-   [ ] Assety mają udokumentowane źródła i licencje.

------------------------------------------------------------------------

## 14. Testowanie

Priorytetowe testy jednostkowe: - wynik D20 i modyfikator; - naturalne 1
i naturalne 20; - test umiejętności względem DC; - obrażenia D6; -
śmierć przeciwnika; - dodawanie i usuwanie przedmiotów; - otwieranie
skrzyni tylko raz; - przejścia stanów questa; - ukończenie questa po
oddaniu amuletu; - odrzucanie niepoprawnych odpowiedzi GM.

Testy integracyjne: - rozmowa z NPC → propozycja testu → rzut →
narracja; - goblin → walka → zdobycie amuletu → powrót do leśniczego; -
błąd LLM → fallback → dalsza rozgrywka.

------------------------------------------------------------------------

## 15. Zasady pracy agenta programistycznego

Agent kodujący powinien pracować iteracyjnie, a nie próbować wygenerować
całą grę w jednym kroku.

1.  Najpierw przeczytać ten dokument i zaproponować kolejność prac.
2.  Przed implementacją większego modułu opisać plan i pliki, które będą
    zmienione.
3.  Implementować małe, uruchamialne pionowe wycinki funkcjonalności.
4.  Po każdej zmianie uruchomić TypeScript, lint i odpowiednie testy.
5.  Nie dodawać bibliotek bez uzasadnienia.
6.  Nie wprowadzać multiplayera, bazy danych ani dodatkowych agentów bez
    wyraźnej potrzeby.
7.  Nie zastępować działających mechanik gry tekstem wygenerowanym przez
    LLM.
8.  Nie tworzyć placeholderów udających gotową funkcjonalność.
9.  Jeśli model lub asset nie jest dostępny, zastosować jawny
    placeholder i opisać brak.
10. Aktualizować `README.md` i `ASSET_CREDITS.md`.

### Pierwsze zadanie dla agenta

Po umieszczeniu tego dokumentu w repozytorium jako `GAME_DESIGN.md`,
rozpocząć od **Etapu 0 i Etapu 1**. Nie implementować jeszcze całego
questa ani integracji LLM.

Pierwszym demonstratorem powinien być mały fragment Forgotten Forest z
kamerą ortograficzną, kilkoma drzewami, skałami, ścieżką i placeholderem
postaci. Najpierw należy potwierdzić, że wybrane assety dobrze wyglądają
razem i dają oczekiwany styl wizualny.

------------------------------------------------------------------------

## 16. Rejestr decyzji projektowych

  Obszar               Decyzja
  -------------------- ---------------------------------------------
  Nazwa                Tiny Realms
  Pierwsza przygoda    Forgotten Forest
  Gatunek              Małe izometryczne RPG fantasy
  Grafika              Stylized low-poly 3D
  Renderowanie         Three.js + React Three Fiber
  Kamera               Ortograficzna, stała, ukośna
  Ruch                 Logiczna siatka 2D w świecie 3D
  Frontend             React + TypeScript + Vite
  Stan                 Zustand
  Backend              Node.js + Fastify
  Walidacja            Zod
  Audio                Howler.js
  AI                   Jeden agent Game Master po stronie backendu
  Reguły gry           Deterministyczny TypeScript, nie LLM
  System kości         D20 i D6
  Quest                Odzyskanie amuletu leśniczego
  Rozwiązania questa   Perswazja, kradzież/skradanie, walka
  Multiplayer          Poza MVP
  Baza danych          Poza MVP
  Desktop/Electron     Poza MVP; najpierw przeglądarka

------------------------------------------------------------------------

## 17. Możliwe rozszerzenia po MVP

Dopiero po ukończeniu pierwszej przygody rozważyć: - kolejne lokacje i
questy; - więcej NPC i przeciwników; - pamięć długoterminową Game
Mastera; - bardziej rozbudowane testy umiejętności; - generowanie
questów z kontrolowanego zestawu szablonów; - nowe przedmioty i
ekwipunek; - zapis wielu przygód; - proceduralne warianty map; - tryb
desktop przez Electron lub Tauri; - dodatkowe efekty wizualne i
animacje.

Najważniejsza zasada rozwoju: najpierw doprowadzić do końca jedną
krótką, grywalną przygodę. Dopiero potem zwiększać skalę świata i
autonomię AI.

------------------------------------------------------------------------

## 18. Źródła i uwagi licencyjne

Źródła assetów wymienione w dokumencie: - [Quaternius --- Ultimate
Stylized Nature
Pack](https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr) -
[Quaternius --- Ultimate Animated Character
Pack](https://quaternius.com/packs/ultimatedanimatedcharacter) -
[Quaternius --- Cute Animated Monsters
Pack](https://quaternius.com/packs/cutemonsters) - [Quaternius ---
Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html) -
[Quaternius --- Fantasy Props
MegaKit](https://quaternius.com/packs/fantasypropsmegakit) - [Quaternius
--- Medieval Village
Pack](https://poly.pizza/bundle/Medieval-Village-Pack-NsHhjhlrfY) -
[Quaternius --- Texture Fantasy Nature
Pack](https://quaternius.com/packs/texturedfantasynature.html) - [Kenney
--- Fantasy Town Kit](https://kenney.nl/assets/fantasy-town-kit) -
[Kenney --- RPG Audio](https://kenney.nl/assets/rpg-audio) - [Kenney ---
Interface Sounds](https://kenney.nl/assets/interface-sounds) - [Kenney
--- UI Audio](https://kenney.nl/assets/ui-audio) - [Freesound --- Sword
Slash](https://freesound.org/people/colorsCrimsonTears/sounds/580307/) -
[Freesound --- Forest
Birds](https://freesound.org/people/Magnesus/sounds/723913/) -
[Freesound --- Forest Ambient
LOOP](https://freesound.org/people/Imjeax/sounds/427400/) - [SFXMint ---
D&D Soundboard](https://sfxmint.com/soundboard/dnd)

**Licencje:** informacje o licencjach w tym dokumencie odzwierciedlają
opisy stron źródłowych sprawdzone podczas przygotowywania specyfikacji.
Przed publikacją gry należy ponownie sprawdzić licencję konkretnego
pobranego pliku i zachować kopię strony/licencji. CC0 jest preferowane,
ale nie należy zakładać, że wszystkie pliki w danej witrynie lub paczce
mają identyczne warunki. W przypadku Freesound zawsze sprawdzić licencję
na stronie konkretnego nagrania. Dla każdego użytego pliku zapisać
autora, źródło, licencję i ewentualne wymagane przypisanie w
`ASSET_CREDITS.md`.
