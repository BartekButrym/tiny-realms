import { BRIDGE_COINS, BRIDGE_TIMBER } from '@tiny-realms/engine';
import type { Texts } from '../en';
import { labels } from './labels';
import { plural } from './plural';

const timber = `${BRIDGE_TIMBER} ${plural(BRIDGE_TIMBER, 'wiązkę', 'wiązki', 'wiązek')} drewna`;

export const quests: Texts['quests'] = {
  lost_amulet: {
    title: 'Zaginiony amulet',
    offer: 'Porozmawiaj ze strażnikiem lasu w obozie.',
    started: 'Znajdź amulet strażnika w starych ruinach.',
    ready: 'Zanieś amulet strażnikowi.',
    completed: 'Ukończone: strażnik odzyskał amulet.',
    objectives: { amulet: 'Znajdź amulet strażnika w starych ruinach.' },
    approaches: {
      persuade_goblin: 'Twoje słowa przekonały goblina: dobrowolnie oddał amulet.',
      steal_amulet: 'Amulet zniknął z kryjówki goblina, zanim ten się zorientował.',
      fight_goblin: 'Goblin padł w walce, a amulet wrócił w dobre ręce.',
    },
    ending: 'Strażnik odzyskał rodzinną pamiątkę, a w Zapomnianym Lesie znów panuje spokój.',
  },
  broken_bridge: {
    title: 'Zawalony most',
    offer: 'Porozmawiaj ze starostą o moście.',
    started: 'Znajdź sposób na naprawę mostu na Szarą Grań.',
    ready: 'Powiedz staroście, że most można otworzyć.',
    completed: 'Ukończone: droga na Szarą Grań stoi otworem.',
    objectives: { mend: 'Znajdź sposób na naprawę mostu na Szarą Grań.' },
    ways: {
      bring_timber: `Przynieś staroście ${timber}. Leżą przy drodze z obozu do Brzozowego Brodu, na zachód od starych ruin i w pobliżu mostu.`,
      pay_masons: `Daj staroście ${labels.coins(BRIDGE_COINS)} dla murarzy.`,
      lift_stones: 'Podnieś zwalone głazy mostu z powrotem na miejsce.',
    },
    waysReady: { bring_timber: 'Zanieś drewno staroście.' },
    approaches: {
      bring_timber: 'Zgubione drewno się znalazło, a murarze zbili z niego nowe rusztowanie.',
      pay_masons: 'Murarze dostali od ciebie zapłatę i zajęli się resztą.',
      lift_stones: 'Zwalone głazy wróciły na miejsce siłą twoich własnych rąk.',
    },
    ending: 'Wozy i podróżni znów przeprawiają się przez rzekę na Szarą Grań.',
  },
  crab_trouble: {
    title: 'Kłopoty z krabami',
    offer: 'Porozmawiaj z rybakiem na pomoście nad Lustrzanym Jeziorem.',
    started: 'Przepędź kraby od skrzynek rybaka.',
    ready: 'Powiedz rybakowi, że krabów już nie ma.',
    completed: 'Ukończone: rybak ma swoją przynętę i święty spokój.',
    objectives: { crabs: 'Przepędź kraby od skrzynek rybaka.' },
    ways: {
      lure_crabs: 'Zwab kraby przynętą z powrotem do jeziora.',
      fight_crabs: 'Pokonaj oba kraby w walce.',
    },
    approaches: {
      lure_crabs: 'Kraby poszły za swoją ulubioną przynętą prosto do jeziora.',
      fight_crabs: 'Kraby przegrały z tobą walkę na brzegu.',
    },
    ending: 'Ryby w Lustrzanym Jeziorze znów biorą.',
  },
  lost_healer: {
    title: 'Zaginiona uzdrowicielka',
    offer: 'Porozmawiaj z karczmarką w Brzozowym Brodzie.',
    started: 'Znajdź Mirę na wysepce na południu Mrocznych Bagien.',
    ready: 'Powiedz karczmarce, że Mira jest bezpieczna.',
    completed: 'Ukończone: Mira wróciła do karczmy.',
    objectives: { free_mira: 'Uwolnij Mirę z wysepki na południu Mrocznych Bagien.' },
    ways: {
      sneak_past: 'Przekradnij się obok grzybów na drodze do wysepki.',
      heave_trunk:
        'Podważ powalone drzewo i strząśnij grzyby. Jego korona leży na brzegu za rozlewiskiem.',
      fight_mushrooms: 'Pokonaj oba trujące grzyby w walce.',
    },
    approaches: {
      sneak_past: 'Udało ci się prześlizgnąć obok grzybów, a dym z ziół Miry je przepędził.',
      heave_trunk: 'Powalone drzewo runęło z hukiem, a grzyby uciekły do rozlewiska.',
      fight_mushrooms: 'Grzyby, które więziły Mirę na wysepce, przegrały z tobą walkę.',
    },
    ending: 'Mira wróciła do karczmy, a Brzozowy Bród znów ma swoją uzdrowicielkę.',
  },
  fen_lights: {
    title: 'Światła nad bagnami',
    offer: 'Porozmawiaj z Mirą w karczmie w Brzozowym Brodzie.',
    offerBeside: 'Porozmawiaj z Mirą, która ci towarzyszy.',
    started: 'Sprawdź, kto nawiedza cmentarz na Mrocznych Bagnach.',
    ready: 'Powiedz Mirze, że ducha już nie ma.',
    completed: 'Ukończone: noce na bagnach są znów ciemne i ciche.',
    objectives: { lay_ghost: 'Przywróć spokój cmentarzowi na Mrocznych Bagnach.' },
    ways: {
      comfort_ghost: 'Porozmawiaj z duchem i go pociesz.',
      bury_medallion:
        'Zakop zgubiony medalion ducha w jego grobie. Zaginął na południe od cmentarza, tam gdzie kończy się długie rozlewisko.',
      fight_ghost: 'Pokonaj ducha w walce.',
    },
    waysReady: { bury_medallion: 'Zakop medalion w grobie przy zburzonym murze cmentarza.' },
    approaches: {
      comfort_ghost: 'Duch wreszcie został wysłuchany i odnalazł spokój.',
      bury_medallion: 'Dzięki tobie medalion wrócił do grobu, do którego należy.',
      fight_ghost: 'Duch został przepędzony z cmentarza siłą.',
    },
    ending: 'Nocą nad Mrocznymi Bagnami nie błąkają się już żadne światła.',
  },
  silent_mine: {
    title: 'Cicha kopalnia',
    offer: 'Porozmawiaj z kowalem w Brzozowym Brodzie.',
    started: 'Dowiedz się, dlaczego kopalnia na Szarej Grani ucichła.',
    ready: 'Powiedz kowalowi, że kopalnia jest wolna.',
    completed: 'Ukończone: na Szarej Grani znów dzwonią młoty.',
    objectives: { free_mine: 'Wypędź potwory z kopalni na Szarej Grani.' },
    ways: {
      collapse_shaft:
        'Przemknij obok cyklopa i zawal stary szyb za jego plecami, żeby wystraszyć potwory.',
      treat_wound: 'Zabierz ze sobą Mirę i pozwól jej opatrzyć ranę cyklopa.',
      fight_cyclops: 'Pokonaj w walce rannego cyklopa i jego dwie czaszki.',
    },
    approaches: {
      collapse_shaft: 'Stary szyb się zawalił, a potwory uciekły w głąb góry, zanim się zamknął.',
      treat_wound: 'Mira opatrzyła ranę cyklopa, a on odszedł w pokoju w głąb góry.',
      fight_cyclops: 'Cyklop i jego czaszki przegrały z tobą walkę na końcu kopalni.',
    },
    ending: 'Na Szarej Grani znów dzwonią młoty, a kuźnia w Brzozowym Brodzie płonie dniem i nocą.',
  },
};
