import type { Texts } from '../en';
import { script } from '../script';

export const companion: Texts['companion'] = {
  healedWell: script(
    'Ha! W domu nie zrobiłabym tego lepiej!',
    'No proszę. Nawet blizny nie będzie!',
    'Idealnie! Powinnam zapisać, co właśnie zrobiłam.',
  ),
  healed: script(
    'No już. Tylko nie daj się znowu trafić w to samo miejsce.',
    'Nie ruszaj się… gotowe. Lepiej?',
    'Trochę krwawnika, czysty bandaż. Jak nowe.',
  ),
  notHealed: script(
    'Hm. To nie był krwawnik. Wybacz!',
    'Nie chce przestać krwawić. Za chwilę spróbuję jeszcze raz.',
    'Ojej. Ten bandaż pamięta lepsze czasy.',
  ),
  healedLast: script(
    'No, udało się. Ale to były moje ostatnie zioła. Musimy odpocząć.',
    'Gotowe, a w torbie pusto. Odpocznijmy przed następną walką.',
  ),
  notHealedLast: script(
    'To były moje ostatnie zioła i nic z tego. Musimy odpocząć.',
    'Nic. A torba jest już pusta. Proszę, odpocznijmy.',
  ),
  regions: {
    forgotten_forest:
      'Czujesz? Czosnek niedźwiedzi. Babcia mawiała, że ten las zapomina tylko o gburach.',
    birchford: 'Dziś wszyscy machają! Zwykle machają tylko wtedy, gdy coś ich boli.',
    mirror_lake: 'W bezwietrzny dzień widać w nim góry do góry nogami. Uważaj na kraby.',
    gloomfen: 'I znów tutaj. Tym razem trzymam się ścieżki, a od wysepek z daleka.',
    greyridge: 'Tu na górze rosną tylko uparci ludzie. Posłuchaj: ani jednego młota.',
  },
  greyridgeAtWork: 'Słyszysz te młoty? Będę miała mnóstwo sinych kciuków do leczenia.',
  badlyHurt: script(
    'Krwawisz bardziej, niż bym chciała. Pokaż mi to.',
    'Zatrzymaj się na chwilę! Ta rana sama się nie zamknie.',
    'Strasznie bledniesz. Jedno słowo i wyciągam bandaże.',
  ),
  badlyHurtNoHerbs: script(
    'Ledwo trzymasz się na nogach, a moja torba jest pusta. Musimy odpocząć.',
    'Nie mam już nic na tę ranę. Proszę, znajdźmy miejsce na odpoczynek.',
  ),
  quests: {
    lost_amulet: {
      active: 'Amulet w starych ruinach? Gobliny kochają wszystko, co błyszczy.',
      ready_to_turn_in: 'Więc to jest ten amulet. Strażnik oszaleje z radości!',
      completed: 'Co za uśmiech! Właśnie dlatego robię to, co robię.',
    },
    broken_bridge: {
      active: 'Most! Po drugiej stronie mam pacjentów, których nie widziałam od tygodni.',
      ready_to_turn_in: 'To powinno wytrzymać. Powiedzmy staroście, dość się już naczekał.',
      completed: 'Nareszcie za rzekę. Ty przodem!',
    },
    crab_trouble: {
      active: 'Kraby! Szczypią, ale zimny okład działa cuda.',
      ready_to_turn_in: 'I wszystkie palce na miejscu. Powiedzmy rybakowi.',
      completed: 'Obiecał mi kiedyś pstrąga. Chyba dziś mu o tym przypomnę.',
    },
    fen_lights: {
      ready_to_turn_in: 'Tak tu teraz cicho. Porozmawiajmy chwilę, tylko ty i ja.',
    },
    silent_mine: {
      active: 'Olbrzym z jednym okiem? Takiego jeszcze nie leczyłam.',
      ready_to_turn_in: 'Już po wszystkim. Powiedzmy kowalowi.',
      completed: 'Znów młoty! Nie sądziłam, że zatęsknię za tym hałasem.',
      by: {
        treat_wound: 'Tyle wściekłości, a to była tylko drzazga. No dobrze, spora drzazga.',
        collapse_shaft: 'Wciąż dzwoni mi w uszach. Następnym razem poproszę o ostrzeżenie!',
        fight_cyclops: 'Cierpiał, jeszcze zanim przyszliśmy. Szkoda, że nie dało się mu pomóc.',
      },
    },
  },
};
