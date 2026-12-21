import type {
  CheckResult,
  GameMasterEngineAction,
  GameMasterResponse,
  GameMasterTurnRequest,
} from '@tiny-realms/shared';
import { finalizeTurn, type DraftOption, type DraftTurn } from './sanitize';

/**
 * Static answers for when the AI is off, fails, times out or replies with something invalid
 * (GDD 5.5–5.6). They read the state snapshot, so every step of the quest stays reachable:
 * the ranger offers the quest and takes the amulet back, and the goblin offers all three ways
 * of getting it. Options still pass the same allowlist as AI options.
 */

const ACTION_LABELS: Readonly<Record<GameMasterEngineAction, string>> = {
  accept_quest: 'Pomogę ci odnaleźć amulet.',
  return_amulet: 'Oto twój amulet.',
  persuade_goblin: 'Spróbuj przekonać goblina, by oddał amulet.',
  steal_amulet: 'Spróbuj niepostrzeżenie zabrać amulet.',
  start_combat: 'Zaatakuj goblina.',
};

function actionOption(action: GameMasterEngineAction): DraftOption {
  return { label: ACTION_LABELS[action], action };
}

function end(label: string): DraftOption {
  return { label, action: 'end_dialogue' };
}

function rangerTurn(request: GameMasterTurnRequest): DraftTurn {
  const { status } = request.context.quest;
  switch (status) {
    case 'not_started':
      return {
        speaker: 'ranger',
        emotion: 'neutral',
        narration:
          'Witaj, wędrowcze. Podczas patrolu zgubiłem rodzinny amulet. Ostatni raz miałem go przy starych ruinach, na końcu ścieżki. Uważaj, kręci się tam goblin.',
        options: [actionOption('accept_quest'), end('Może później.')],
        proposedCheck: null,
      };
    case 'active':
      return {
        speaker: 'ranger',
        emotion: 'neutral',
        narration:
          'Amulet musi być gdzieś przy starych ruinach. Idź ścieżką w głąb lasu i miej oczy dookoła głowy.',
        options: [end('Ruszam w drogę.')],
        proposedCheck: null,
      };
    case 'amulet_found':
      return {
        speaker: 'ranger',
        emotion: 'friendly',
        narration: 'Czy to… mój amulet? Nie wierzę, że go odnalazłeś!',
        options: [actionOption('return_amulet'), end('Jeszcze chwilę.')],
        proposedCheck: null,
      };
    case 'completed':
      return {
        speaker: 'ranger',
        emotion: 'friendly',
        narration: 'Jeszcze raz dziękuję. Ten las jest dziś odrobinę jaśniejszy dzięki tobie.',
        options: [end('Bywaj.')],
        proposedCheck: null,
      };
  }
}

const CHECK_NARRATION: Readonly<
  Record<CheckResult['action'], Readonly<Record<'success' | 'failure', DraftTurn['narration']>>>
> = {
  persuade_goblin: {
    success:
      'Goblin waha się, po czym z ociąganiem wciska ci amulet w dłoń. — Weź. Tylko nie mów nikomu!',
    failure: 'Goblin jeży się i szczerzy zęby. — Kłamiesz! Wynocha z moich ruin!',
  },
  steal_amulet: {
    success: 'Twoje palce zamykają się na łańcuszku. Goblin niczego nie zauważył.',
    failure:
      'Gałązka trzaska pod twoją stopą. Goblin odwraca się z wrzaskiem i rzuca się na ciebie!',
  },
};

function checkResultTurn(request: GameMasterTurnRequest, check: CheckResult): DraftTurn {
  const success = check.outcome === 'success' || check.outcome === 'critical_success';
  const startedFight = request.context.inCombat;
  return {
    speaker: check.action === 'steal_amulet' && success ? 'narrator' : 'goblin',
    emotion: success ? (check.action === 'persuade_goblin' ? 'friendly' : 'neutral') : 'hostile',
    narration:
      startedFight && check.action === 'persuade_goblin'
        ? 'Goblin wrzeszczy ze złości i rzuca się na ciebie z pazurami!'
        : CHECK_NARRATION[check.action][success ? 'success' : 'failure'],
    options: [end(startedFight ? 'Do walki!' : 'Dalej.')],
    proposedCheck: null,
  };
}

function goblinTurn(request: GameMasterTurnRequest): DraftTurn {
  const { goblin } = request.context;
  const goblinOptions = (['persuade_goblin', 'steal_amulet', 'start_combat'] as const).map(
    actionOption,
  );
  if (!goblin.alive) {
    return {
      speaker: 'narrator',
      emotion: 'neutral',
      narration: 'Goblin leży bez ruchu wśród kamieni ruin.',
      options: [end('Odejdź.')],
      proposedCheck: null,
    };
  }
  if (!goblin.hasAmulet) {
    return {
      speaker: 'goblin',
      emotion: goblin.disposition === 'hostile' ? 'hostile' : 'afraid',
      narration: 'Nic już nie mam! Nic błyszczącego! Zostaw mnie w spokoju!',
      options: [end('Odejdź.')],
      proposedCheck: null,
    };
  }
  if (goblin.disposition === 'hostile') {
    return {
      speaker: 'goblin',
      emotion: 'hostile',
      narration: 'Grrr! Już raz mnie oszukać chciałeś! Precz, bo pogryzę!',
      options: [...goblinOptions, end('Wycofaj się.')],
      proposedCheck: null,
    };
  }
  return {
    speaker: 'goblin',
    emotion: 'neutral',
    narration:
      'Stój! To moje ruiny. Moje kamienie, moje skarby! Nic tu nie ma, nic błyszczącego. Wcale!',
    options: [...goblinOptions, end('Odejdź.')],
    proposedCheck: null,
  };
}

/** The static answer for a request. Pure: the same request always gives the same answer. */
export function fallbackTurn(request: GameMasterTurnRequest): GameMasterResponse {
  let draft: DraftTurn;
  if (request.trigger.type === 'check_result') {
    draft = checkResultTurn(request, request.trigger.check);
  } else if (request.npcId === 'ranger') {
    draft = rangerTurn(request);
  } else {
    draft = goblinTurn(request);
  }
  return finalizeTurn(draft, request, 'fallback');
}
