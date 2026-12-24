import { BRIDGE_COINS, BRIDGE_TIMBER, REST_COST } from '@tiny-realms/engine';
import type { Texts } from '../en';
import { script } from '../script';
import { labels } from './labels';
import { plural } from './plural';

const bridgeCoins = labels.coins(BRIDGE_COINS);
const bedPrice = labels.coins(REST_COST.inn);
const bundles = `${BRIDGE_TIMBER} ${plural(BRIDGE_TIMBER, 'wiązka', 'wiązki', 'wiązek')} drewna`;

export const conversations: Texts['conversations'] = {
  replies: {
    maybeLater: 'Może później.',
    notYet: 'Jeszcze nie teraz.',
    onMyWay: 'Już ruszam.',
    farewell: 'Do zobaczenia.',
    walkAway: 'Odejdź.',
    backAway: 'Wycofaj się.',
    stepBack: 'Cofnij się.',
    seeYouAtInn: 'Do zobaczenia w karczmie.',
    letUsGo: 'Chodźmy.',
  },

  amulet: {
    offer: script(
      'Witaj w lesie. Mało kto zapuszcza się tak głęboko.',
      'Na ostatnim patrolu zgubiłem rodzinny amulet. Ostatni raz miałem go przy starych ruinach, na końcu ścieżki.',
      'Jeśli tam pójdziesz, uważaj na siebie. Od kilku dni kręci się tam goblin.',
    ),
    accept: 'Pomogę ci znaleźć amulet.',
    active:
      'Dziękuję ci. Amulet musi być gdzieś przy starych ruinach, na końcu ścieżki. Uważaj na goblina.',
    ready: 'Czy to… mój amulet? Nie do wiary, że się znalazł!',
    turnIn: 'Oto twój amulet.',
    completed:
      'Jeszcze raz dziękuję. Weź te monety, należą ci się. Las wydaje się dziś jaśniejszy.',
    bridgeNews: 'Podobno stary most jest naprawiony. Znów mogę patrolować drugi brzeg.',
  },
  goblin: {
    down: 'Goblin leży bez ruchu między kamieniami ruin.',
    persuade: 'Spróbuj przekonać goblina, żeby oddał amulet.',
    steal: 'Spróbuj niepostrzeżenie zabrać amulet.',
    attack: 'Zaatakuj goblina.',
    robbed: {
      friendly: 'Bierz błyskotkę i daj mi spokój! To moje ruiny!',
      hostile: 'Grrr! Złodziejstwo! Precz z moich ruin!',
      neutral: 'Hm? Coś zginęło… Nie, nic. Idź sobie!',
    },
    hostile: 'Grrr! Raz już były sztuczki! Precz, bo ugryzę!',
    greeting: script(
      'Stój! To moje ruiny. Moje kamienie, moje skarby!',
      'Nic tu nie ma. Nic błyszczącego. Ani trochę!',
    ),
  },
  chest: {
    opened: 'Stara skrzynia stoi otwarta. W środku nic już nie ma.',
    closed: 'Drewniana skrzynia okuta żelazem. Zawiasy porósł mech, ale wieko wygląda na całe.',
    open: 'Otwórz skrzynię.',
    leave: 'Zostaw ją.',
  },
  inn: {
    rested: 'Dobrze się spało? Łóżko czeka, kiedy tylko będzie ci potrzebne.',
    welcome:
      'Wejdź, nie stój na wietrze! No, przynajmniej na ganek. Dopiero co wyszorowałam podłogi.',
    bed: `Ciepłe łóżko to ${bedPrice}, gdyby było ci potrzebne. A wygląda na to, że jest.`,
    tooDear: `Ciepłe łóżko to ${bedPrice}. Wróć, kiedy je uzbierasz; ganek jest za darmo.`,
    take: `Weź łóżko na noc (${bedPrice}).`,
  },
  camp: {
    rested: 'Ogień grzeje, a zmęczenie minęło. Jeśli padniesz w walce, obudzisz się tutaj.',
    getUp: 'Wstań.',
    tired: 'Ognisko trzaska. Odpoczynek tutaj uleczy twoje rany i nic nie kosztuje.',
    rest: 'Odpocznij przy ogniu.',
    notNow: 'Nie teraz.',
  },

  bridge: {
    done: {
      bring_timber: 'Dobre, proste drewno. Moi murarze właśnie zbijają z niego rusztowanie.',
      pay_masons: 'Policzone co do monety, ani jednej nie brakuje. Murarze już wyruszyli.',
      lift_stones:
        'Murarze wrócili bladzi jak mąka. Mówią, że ktoś wciągnął zwalone głazy z powrotem na filary. Gołymi rękami!',
    },
    welcomeAfter: 'Witaj w Brzozowym Brodzie. To dzień pełen cudów.',
    doneBySomebody: 'Ktoś majstrował przy starym moście.',
    wasItYou: 'To twoja sprawka? W takim razie dokończmy to razem.',
    itWasMe: 'Moja. Dokończmy to.',
    offer: script(
      'Witaj w Brzozowym Brodzie. Rzadko widujemy tu ostatnio nowe twarze.',
      'Stary kamienny most za ruinami runął do rzeki i od tamtej pory nikt nie przeszedł na Szarą Grań.',
      `Moi murarze mogliby go naprawić, gdyby mieli drewno: wystarczą ${bundles}. Woźnica pogubił je po drodze. Albo przynieś ${bridgeCoins}, to kupią własne.`,
      'Możesz też podnieść zwalone głazy. Moja babcia zawsze mówiła, że to się da zrobić.',
    ),
    accept: 'Pomogę wam naprawić most.',
    active: `Murarze czekają. ${bundles}, ${bridgeCoins} albo bardzo silne plecy: wystarczy jedno z tego.`,
    activeNoStones: `Głazy ani drgnęły? To żaden wstyd. ${bundles} albo ${bridgeCoins} też załatwią sprawę.`,
    whereTimber:
      'Szukaj drewna przy ścieżkach: na drodze z obozu, koło starych ruin i w pobliżu mostu.',
    giveTimber: `Proszę, oto ${bundles}.`,
    giveCoins: `Proszę, oto ${bridgeCoins} dla murarzy.`,
    backSoon: 'Jeszcze wrócę.',
    ready: 'Murarze mają wszystko, czego im trzeba.',
    sayTheWord: 'Jedno twoje słowo i droga na Szarą Grań znów stanie otworem.',
    open: 'Otwórzcie most.',
    completed: script(
      'Most stoi! Przeszedłem się po nim dziś rano, tam i z powrotem. Dwa razy.',
      'Moja babcia szła tamtędy do ślubu. Na pewno by cię polubiła.',
    ),
    waitsForElder:
      'Murarze mają wszystko, czego im trzeba. Czekają już tylko na słowo starosty z Brzozowego Brodu.',
    stonesSank:
      'Cała twoja siła poszła w te głazy, a one tylko zapadły się głębiej w muł. Do naprawy mostu trzeba będzie drewna albo murarzy.',
    broken: script(
      'Środek starego mostu leży w rzece. Nie ma przejścia.',
      'Kilku głazów da się dosięgnąć z brzegu. Wyglądają na bardzo ciężkie.',
    ),
    lift: 'Podnieś głazy z powrotem na miejsce.',
  },

  crabs: {
    done: {
      lure_crabs:
        'Wszystko stąd widziałem! Podreptały za przynętą jak dwa szczeniaki, prosto w głębinę.',
      fight_crabs: 'Aż tutaj słyszałem ten łomot. Te dwa już nie ukradną mi przynęty.',
    },
    bridgeNews:
      'Słyszałem, że naprawili most. Całe to stukanie w górze rzeki. Ryby też je słyszały.',
    goneAlready: 'Ćśś. Słuchaj. Żadnego kłapania! Kraby zniknęły od moich skrzynek.',
    doneBySomebody: 'Ktoś je przepędził.',
    wasItYou: 'To twoja sprawka? W takim razie jestem ci coś winien.',
    itWasMe: 'Zgadza się, moja.',
    offer: script(
      'Ćśś. Spłoszysz ryby. O ile zostały jeszcze jakieś do spłoszenia.',
      'To przez kraby. Dwa wielkie, tam, przy moich skrzynkach na brzegu. Zżerają mi przynętę, a bez przynęty nie ma ryb.',
      'Zręczna ręka mogłaby zwabić je do jeziora odrobiną tej przynęty. Albo po prostu porządnie im przyłóż.',
    ),
    accept: 'Pozbędę się krabów.',
    active:
      'Wciąż tam są. Słyszę, jak chrupią. Weź trochę przynęty ze skrzynek albo weź się za broń.',
    activeNoBait:
      'Czyli twoje palce smakowały im bardziej niż przynęta? No to trzeba im przyłożyć.',
    where: 'Moje skrzynki stoją na brzegu, tuż na prawo od pomostu.',
    onIt: 'Już się robi.',
    ready: 'Krabów już nie ma!',
    turnIn: 'Twoja przynęta jest bezpieczna.',
    completed: 'Ćśś. Trzy brania od rana. Trzy! Zapomniałem już, jakie to uczucie.',
    leave:
      'Rzucasz przynętę coraz dalej i dalej. Kraby drepczą za nią do jeziora i znikają z oczu.',
    wipeHands: 'Wytrzyj ręce.',
    plunder:
      'Dwa kraby, każdy wielki jak tarcza, plądrują skrzynki z przynętą. Jeszcze cię nie widzą.',
    wary: 'Kraby kłapią na ciebie szczypcami. Na przynętę już się nie nabiorą.',
    lure: 'Zwab je przynętą do jeziora.',
    attack: 'Zaatakuj kraby.',
  },

  healer: {
    bridgeNews: 'Wiesz już? Most znowu stoi! Murarze opili to połową mojej piwniczki.',
    freeAlready:
      'Mira, nasza uzdrowicielka? Na Mrocznych Bagnach? Cała i zdrowa? Powtórz to jeszcze raz!',
    itWasMe: 'Mira jest wolna. Już tu idzie.',
    offer:
      'Mira, nasza uzdrowicielka, poszła po zioła na Mroczne Bagna i dotąd nie wróciła. Nigdy nie było jej tak długo.',
    accept: 'Poszukam Miry.',
    active:
      'Jakiś ślad po Mirze? Najlepsze zioła rosną na wysepce na południu Mrocznych Bagien. Zawsze tam chodzi.',
    ready: 'Błoto masz aż po uszy. Czy to znaczy… że Mira się znalazła?',
    turnIn: 'Mira jest bezpieczna. Już tu idzie.',
    completed: 'Mira wróciła i cały dom pachnie ziołami. Już nigdy nie będę na to narzekać.',
    freed: {
      sneak_past:
        'Bezszelestnie prześlizgujesz się między kapeluszami. Mira podaje ci nad pniem dymiący pęk ziół. Jeden wdech i grzyby człapią prosto w rozlewisko.',
      heave_trunk:
        'Wyrywasz koronę z błota i puszczasz. Cała wysepka podskakuje. Grzyby, które słuchają stopami, w popłochu nurkują w rozlewisku.',
      fight_mushrooms: 'Nic już nie stoi na drodze do wysepki.',
    },
    wayIsClear: 'Droga do Miry jest wolna.',
    thanks: script(
      'Ha! Ale zwiewały! Dziękuję ci! Jestem Mira.',
      'Idź przodem i powiedz karczmarce. Spakuję zioła i ruszam za tobą.',
    ),
    mushrooms:
      'Dwa trujące grzyby kołyszą się na jedynej drodze do wysepki. Zza powalonego drzewa ktoś macha.',
    careful: 'Ostrożnie! Mam zioła, których dymu nie znoszą. Przejdź obok nich do mnie, po cichu!',
    watched: 'Teraz cię pilnują! Drugi raz nie przejdziesz obok nich niepostrzeżenie.',
    shakeThem:
      'Albo je strząśnij! Czują każdy krok. Czubek tego drzewa leży na brzegu za rozlewiskiem.',
    sneak: 'Przekradnij się obok grzybów.',
    attack: 'Zaatakuj grzyby.',
    treeStuck: 'Drzewo zapadło się głębiej w błoto. Drugi raz go nie ruszysz.',
    tree: script(
      'Z błota wystaje korona martwego drzewa. Jego pień leży w poprzek wysepki.',
      'Stoją tam dwa grzyby, a za pniem ktoś jeszcze. Gdyby drzewo porządnie runęło, zatrzęsłaby się ziemia.',
    ),
    heave: 'Podważ drzewo i pozwól mu runąć.',
    trapped: 'Uważaj na grzyby! Nie mogę obok nich przejść.',
    holdOn: 'Wytrzymaj jeszcze.',
    free: script(
      'Dziękuję ci! Jestem Mira. Dwa dni z tymi grzybami i ani słowa z nich nie wyciągnęłam.',
      'Idź przodem i powiedz karczmarce, że nic mi nie jest. Spakuję zioła i ruszam za tobą.',
    ),
  },

  lights: {
    done: {
      comfort_ghost: 'Wystarczyła rozmowa? Tyle lat i nikt nigdy po prostu go nie wysłuchał.',
      bury_medallion: 'Więc chciał tylko tego: medalionu i swojego imienia. Masz dobre serce.',
      fight_ghost: 'Doszło do walki? No cóż. Teraz jest tam cicho. Zasadzę coś na tym grobie.',
    },
    doneBeside: {
      comfort_ghost: 'Ktoś musiał go wysłuchać. Tyle lat i nikt tego nie zrobił.',
      bury_medallion: 'Więc chciał tylko tego: medalionu i swojego imienia. Masz dobre serce.',
      fight_ghost: 'Szkoda, że nie było innego wyjścia. Zasadzę coś na tym grobie.',
    },
    greeting: 'Jesteś! Zjadłam trzy miski zupy i wyspałam się w suchym łóżku.',
    greetingBeside:
      'Wiesz, wędrówka z tobą jest lepsza niż siedzenie na tamtej wysepce. Chciałam cię o coś zapytać.',
    goneAlready: 'Chodziło o światła nad starym cmentarzem. Ale już ich nie ma!',
    itWasMe: 'To był duch. Zaznał już spokoju.',
    offer:
      'Jedno nie daje mi spokoju. Co noc widziałam z wysepki światło błąkające się nad starym cmentarzem.',
    ask: 'I słyszałam czyjś płacz. Ktokolwiek to jest, potrzebuje pomocy. Sprawdzisz to?',
    askBeside: 'I słyszałam czyjś płacz. Ktokolwiek to jest, potrzebuje pomocy. Sprawdzimy to?',
    accept: 'Sprawdzę, co to za światła.',
    where: 'Cmentarz leży na zachodzie Mrocznych Bagien. Idź ścieżką, a potem za światłem.',
    aboutMedallion:
      'Medalion? Takie rzeczy chowano razem z właścicielami. Komuś na pewno go brakuje.',
    advice:
      'Zmarli, którzy nie zaznali spokoju, zwykle coś zgubili. Zapytaj, zanim dobędziesz miecza.',
    ready: 'Zeszłej nocy nie było światła! Siedziałam przy oknie do rana. To twoja zasługa?',
    readyBeside: 'Czujesz? Bagna ucichły. Ani światła, ani płaczu.',
    itWorked: 'Cokolwiek to było, podziałało.',
    turnIn: 'Duch zaznał spokoju.',
    completed: 'Noce znów są ciemne, tak jak powinny. Nigdy lepiej nie spałam.',
    ifHurt: 'Gdyby coś ci się tam stało, wiesz, gdzie mnie szukać.',
    ifHurtBeside: 'Gdyby coś ci się stało, powiedz. Idę tuż za tobą.',
    letUsGoOn: 'Chodźmy dalej.',
    comforted: {
      ghost: 'Ty… ty nie uciekasz. Słuchasz. Zapomniałem już, jakie to uczucie.',
      narrator:
        'Światło robi się ciepłe. Duch płynie ku swojemu grobowi, powoli, jakby wracał do domu.',
    },
    buried: {
      narrator: 'Wciskasz medalion w miękką ziemię. Przez chwilę da się odczytać imię na krzyżu.',
      ghost: 'Moje. Moje imię… Elmoren. Pamiętam. Dziękuję ci. Teraz mogę zasnąć.',
    },
    quiet: 'Na cmentarzu jest cicho.',
    restWell: 'Spoczywaj w pokoju.',
    ghostTooEarly: script(
      'Blada postać unosi się nad grobami i płacze. Patrzy przez ciebie na wylot.',
      'Na cokolwiek czeka, jeszcze nie możesz pomóc.',
    ),
    leaveIt: 'Zostaw ducha w spokoju.',
    youCarryIt: 'Masz go! Mój medalion! Złóż go w moim grobie, pod krzyżem przy zburzonym murze…',
    myMedallion:
      'Mój medalion… Zgubiłem go na południe stąd, tam gdzie kończy się długie rozlewisko. Bez niego nie odnajdę swojego imienia.',
    onlyWords: 'Słowa… tylko słowa. Przewiewają mnie jak wiatr.',
    ghostTurns: 'Blada postać unosi się nad grobami i płacze. Powoli odwraca się ku tobie.',
    ghostSpeaks: 'Zimno… tak zimno. Jest tu kto? Nikt mi nigdy nie odpowiada.',
    comfort: 'Zostań przy duchu i go pociesz.',
    miraAdvice:
      'On jest tylko samotny. Porozmawiaj z nim. Potrzymam latarnię, a w razie czego i ciebie za rękę.',
    attack: 'Zaatakuj ducha.',
    bury: 'Zakop medalion.',
    cross: 'Kamienny krzyż przy zburzonym murze. Imię na nim dawno się zatarło.',
    hollow: 'W kamieniu wykuto okrągłe wgłębienie, jakby czegoś tu brakowało.',
    hollowFits: 'W kamieniu wykuto okrągłe wgłębienie. Jest dokładnie wielkości medalionu.',
  },

  mira: {
    askToJoin: 'Chodź ze mną, Miro.',
    askToWait: 'Zaczekaj na mnie w karczmie.',
    leaves: script(
      'Przyznaję, że moim stopom przyda się odpoczynek. Znajdziesz mnie w karczmie, przy zupie.',
      'Przyjdź po mnie, gdy będę potrzebna. I nie daj się do tego czasu zadźgać!',
    ),
    seeYouThere: 'Do zobaczenia.',
    joins: script(
      'Z tobą? Dość już się nasiedziałam! Zioła, bandaże, mój lepszy kapelusz… gotowe.',
      'Prowadź. Będę tuż za tobą.',
    ),
  },

  mine: {
    done: {
      collapse_shaft:
        'Zatrzęsła się cała grań! Moje kowadło podskoczyło na stopę. To twoja sprawka?',
      treat_wound:
        'Był ranny? Tyle tygodni strachu przed olbrzymem z bolącą nogą… i nikt nie pomyślał, żeby zapytać.',
      fight_cyclops:
        'Ale wgniecenia w twoim pancerzu! Cokolwiek tam siedziało, biło mocno. Ale ty bijesz mocniej!',
    },
    locked: script(
      'Uważaj na iskry. I na kowadło. Głównie na kowadło.',
      'Całe moje żelazo pochodziło z kopalni na Szarej Grani. Aż pewnej nocy młoty tam na górze ucichły.',
    ),
    noCart: 'Most już naprawiony, a z grani wciąż nie zjechał żaden wóz. Nie podoba mi się to.',
    horseshoes: 'Zostały mi już tylko stare podkowy. Dobrze, że nikomu się tu nie spieszy.',
    freeAlready: script(
      'Most naprawiony, a zeszłej nocy słyszałem młot na grani!',
      'Ktoś musiał oczyścić kopalnię. Wiesz coś o tym?',
    ),
    itWasMe: 'To moja sprawka. Kopalnia jest wolna.',
    offer: script(
      'Most naprawiony, a z Szarej Grani wciąż nie zjechał żaden wóz.',
      'Górnicy, którzy wrócili, opowiadają o olbrzymie z jednym okiem na samym końcu kopalni. Żaden się tam nie zbliży.',
      'Nie ma kopalni, nie ma żelaza. Pójdziesz tam? Tylko najpierw odpocznij i wróć w jednym kawałku. To nie jest robota dla żółtodzioba.',
    ),
    accept: 'Sprawdzę, co siedzi w kopalni.',
    active: 'Przez most, w górę kanionu i wzdłuż torów do samego końca. Tam widzieli olbrzyma.',
    aboutShaft:
      'Jest tam z tyłu stary szyb, a stemple ma spróchniałe jak mój pierwszy wóz. Jeden porządny kopniak i się zawali.',
    shaftFailed: 'Czyli stary szyb nie chciał się zawalić? W takim razie zostaje miecz.',
    ready: 'Jesteś z powrotem! I to w jednym kawałku!',
    tellMe: 'Powiedz, że już po wszystkim. Powiedz, że mogę znów rozpalić wielkie palenisko.',
    turnIn: 'Już po wszystkim. Kopalnia jest wolna.',
    giveMeAMoment: 'Daj mi chwilę.',
    completed: script(
      'Słyszysz? Młoty! Na grani, od świtu do zmierzchu. Najpiękniejsza muzyka na świecie.',
      'Dziś rano przez twój most przejechał pierwszy wóz żelaza. Brzozowy Bród ma u ciebie dług.',
    ),
    collapsed:
      'Stempel puszcza i góra jęczy. Cyklop wyje, chwyta swoje czaszki i ucieka w głąb szybu, zanim strop zawala się tuż za nim.',
    treated: script(
      'Mira podchodzi do olbrzyma, bardzo powoli, i cały czas do niego mówi. Jednym szarpnięciem wyciąga mu kilof z nogi.',
      'Cyklop ryczy. Potem patrzy na czysty bandaż i na nią. Gwiżdże na swoje czaszki i schodzi szybem tam, skąd przyszedł.',
    ),
    treatedMira: 'No. I przez tydzień nie moczyć! …Myślisz, że mnie usłyszał?',
    nothingMoves: 'Na końcu kopalni nic się już nie rusza.',
    dustSettles: 'Kurz opada. Po raz pierwszy od tygodni kopalnia jest tylko kopalnią.',
    catchBreath: 'Złap oddech.',
    cyclops:
      'Cyklop, wysoki jak stemple kopalni. Powłóczy jedną nogą, z której sterczy złamany kilof.',
    shaftGuarded: 'Przywarł plecami do ściany. Drugi raz nie przemkniesz obok niego do szybu.',
    shaftBehind:
      'Krążą wokół niego dwie czaszki. Za nimi zieje stary szyb, podparty spróchniałymi stemplami.',
    miraWait: 'Czekaj! On nie jest zły, on cierpi. Spójrz na tę nogę. Pozwól mi do niego podejść.',
    treat: 'Pozwól Mirze opatrzyć jego ranę.',
    attack: 'Zaatakuj cyklopa.',
    propWedged: 'Pęknięty stempel zaklinował się na dobre. Szyb już się nie zawali.',
    shaft: script(
      'Tym szybem wyszły potwory. Stemple są spróchniałe, a jeden pękł na wylot.',
      'Jeden kopniak we właściwe miejsce i wszystko runie. Ale cyklop stoi ledwie kilka kroków dalej.',
    ),
    kick: 'Wykop pęknięty stempel, szybko i po cichu.',
  },
};
