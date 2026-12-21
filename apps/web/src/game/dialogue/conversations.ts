import {
  actionCheck,
  isActionAllowed,
  isGameOver,
  type GameAction,
  type GameState,
} from '@tiny-realms/engine';
import type { InteractableId } from '../interactables';
import { ABILITY_NAMES } from '../text/labels';
import type { DialogueChoice, DialogueLine, DialogueScript } from './dialogue';

/**
 * Static conversations that follow the game state (Stage 3 scripts, extended with replies).
 * They never change the state themselves: a reply names an engine action, and the store asks
 * the engine to apply it. Replies the rules would refuse right now are not offered.
 *
 * They are also the offline fallback for the AI Game Master: whatever the AI does later, the
 * quest can be finished with these.
 */
export type Conversation = {
  readonly lines: DialogueScript;
  readonly choices: readonly DialogueChoice[];
};

const close = (label: string): DialogueChoice => ({ label, effect: { type: 'close' } });

/** "Spróbuj przekonać goblina (Charyzma, ST 12)": checks show their ability and DC up front. */
function actionLabel(label: string, action: GameAction): string {
  const check = actionCheck(action);
  return check ? `${label} (${ABILITY_NAMES[check.ability]}, ST ${check.difficultyClass})` : label;
}

function offer(state: GameState, label: string, action: GameAction): DialogueChoice[] {
  if (!isActionAllowed(state, action)) return [];
  return [{ label: actionLabel(label, action), effect: { type: 'action', action } }];
}

const ranger = (text: string): DialogueLine => ({ speaker: 'ranger', text });
const goblin = (text: string): DialogueLine => ({ speaker: 'goblin', text });
const narrator = (text: string): DialogueLine => ({ speaker: 'narrator', text });

function rangerConversation(state: GameState): Conversation {
  switch (state.quest.status) {
    case 'not_started':
      return {
        lines: [
          ranger('Witaj, wędrowcze. Niewielu zapuszcza się tak głęboko w ten las.'),
          ranger(
            'Podczas ostatniego patrolu zgubiłem rodzinny amulet. Ostatni raz miałem go przy starych ruinach, na końcu ścieżki.',
          ),
          ranger('Jeśli pójdziesz w tamtą stronę, uważaj. Od kilku dni kręci się tam goblin.'),
        ],
        choices: [
          ...offer(state, 'Pomogę ci odnaleźć amulet.', { type: 'accept_quest' }),
          close('Może później.'),
        ],
      };
    case 'active':
      return {
        lines: [
          ranger(
            'Dziękuję, wędrowcze. Amulet musi być gdzieś przy starych ruinach, na końcu ścieżki. Uważaj na goblina.',
          ),
        ],
        choices: [close('Ruszam w drogę.')],
      };
    case 'amulet_found':
      return {
        lines: [ranger('Czy to… mój amulet? Nie wierzę, że go odnalazłeś!')],
        choices: [
          ...offer(state, 'Oto twój amulet.', { type: 'return_amulet' }),
          close('Jeszcze chwilę.'),
        ],
      };
    case 'completed':
      return {
        lines: [
          ranger('Jeszcze raz dziękuję. Weź te monety, zasłużyłeś. Ten las jest dziś jaśniejszy.'),
        ],
        choices: [close('Bywaj.')],
      };
  }
}

function goblinConversation(state: GameState): Conversation {
  const { goblin: g } = state;
  if (!g.alive) {
    return {
      lines: [narrator('Goblin leży bez ruchu wśród kamieni ruin.')],
      choices: [close('Odejdź.')],
    };
  }
  const confront = [
    ...offer(state, 'Spróbuj przekonać goblina, by oddał amulet.', { type: 'persuade_goblin' }),
    ...offer(state, 'Spróbuj niepostrzeżenie zabrać amulet.', { type: 'steal_amulet' }),
    ...offer(state, 'Zaatakuj goblina.', { type: 'start_combat' }),
  ];
  if (!g.hasAmulet) {
    const line =
      g.disposition === 'friendly'
        ? 'Weź to błyszczące i zostaw mnie w spokoju! To moje ruiny!'
        : g.disposition === 'hostile'
          ? 'Grrr! Złodziej! Wynoś się z moich ruin!'
          : 'Hm? Coś mi zginęło… Nie, nic. Idź sobie!';
    return { lines: [goblin(line)], choices: [close('Odejdź.')] };
  }
  if (g.disposition === 'hostile') {
    return {
      lines: [goblin('Grrr! Już raz chciałeś mnie oszukać! Precz, bo pogryzę!')],
      choices: [...confront, close('Wycofaj się.')],
    };
  }
  return {
    lines: [
      goblin('Stój! To moje ruiny. Moje kamienie, moje skarby!'),
      goblin('Nic tu nie ma. Nic błyszczącego. Wcale!'),
    ],
    choices: [...confront, close('Odejdź.')],
  };
}

function chestConversation(state: GameState): Conversation {
  if (state.chest.opened) {
    return {
      lines: [narrator('Stara skrzynia stoi otwarta. W środku nie ma już nic więcej.')],
      choices: [close('Odejdź.')],
    };
  }
  return {
    lines: [
      narrator('Drewniana skrzynia okuta żelazem. Zawiasy porósł mech, ale wieko wygląda na całe.'),
    ],
    choices: [...offer(state, 'Otwórz skrzynię.', { type: 'open_chest' }), close('Zostaw ją.')],
  };
}

/** A fight takes over any conversation: only attacking and fleeing are possible. */
function combatConversation(state: GameState): Conversation {
  return {
    lines: [goblin('Grrraaa! Moje! Wszystko moje!')],
    choices: [
      ...offer(state, 'Atakuj.', { type: 'attack' }),
      ...offer(state, 'Uciekaj.', { type: 'flee' }),
    ],
  };
}

function defeatConversation(): Conversation {
  return {
    lines: [narrator('Świat ciemnieje. Goblin zostaje ze swoimi skarbami, a amulet przepada.')],
    choices: [{ label: 'Zacznij od nowa.', effect: { type: 'restart' } }],
  };
}

/** The conversation with an object in the current state. */
export function conversationFor(objectId: InteractableId, state: GameState): Conversation {
  if (isGameOver(state)) return defeatConversation();
  if (state.combat !== null) return combatConversation(state);
  switch (objectId) {
    case 'ranger':
      return rangerConversation(state);
    case 'goblin':
      return goblinConversation(state);
    case 'camp_chest':
      return chestConversation(state);
  }
}

/** While fighting or after a defeat the dialogue cannot simply be closed. */
export function isConversationLocked(state: GameState): boolean {
  return isGameOver(state) || state.combat !== null;
}
