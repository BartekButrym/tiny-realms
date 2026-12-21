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
  accept_quest: 'I will help you find the amulet.',
  return_amulet: 'Here is your amulet.',
  persuade_goblin: 'Try to persuade the goblin to give the amulet back.',
  steal_amulet: 'Try to take the amulet unseen.',
  start_combat: 'Attack the goblin.',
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
          'Greetings, traveller. On my patrol I lost my family amulet. The last time I had it was by the old ruins, at the end of the path. Be careful, a goblin prowls there.',
        options: [actionOption('accept_quest'), end('Maybe later.')],
        proposedCheck: null,
      };
    case 'active':
      return {
        speaker: 'ranger',
        emotion: 'neutral',
        narration:
          'The amulet must be somewhere by the old ruins. Follow the path deeper into the forest and keep your eyes open.',
        options: [end('I am on my way.')],
        proposedCheck: null,
      };
    case 'amulet_found':
      return {
        speaker: 'ranger',
        emotion: 'friendly',
        narration: 'Is that… my amulet? I cannot believe you found it!',
        options: [actionOption('return_amulet'), end('Not just yet.')],
        proposedCheck: null,
      };
    case 'completed':
      return {
        speaker: 'ranger',
        emotion: 'friendly',
        narration: 'Thank you once again. The forest is a little brighter today thanks to you.',
        options: [end('Farewell.')],
        proposedCheck: null,
      };
  }
}

const CHECK_NARRATION: Readonly<
  Record<CheckResult['action'], Readonly<Record<'success' | 'failure', DraftTurn['narration']>>>
> = {
  persuade_goblin: {
    success:
      'The goblin hesitates, then reluctantly presses the amulet into your hand. "Take it. Just do not tell anyone!"',
    failure: 'The goblin bristles and bares its teeth. "Liar! Get out of my ruins!"',
  },
  steal_amulet: {
    success: 'Your fingers close around the chain. The goblin noticed nothing.',
    failure:
      'A twig snaps under your foot. The goblin spins around with a shriek and lunges at you!',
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
        ? 'The goblin screams with rage and lunges at you, claws out!'
        : CHECK_NARRATION[check.action][success ? 'success' : 'failure'],
    options: [end(startedFight ? 'To arms!' : 'Continue.')],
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
      narration: 'The goblin lies still among the stones of the ruins.',
      options: [end('Walk away.')],
      proposedCheck: null,
    };
  }
  if (!goblin.hasAmulet) {
    return {
      speaker: 'goblin',
      emotion: goblin.disposition === 'hostile' ? 'hostile' : 'afraid',
      narration: 'I have nothing left! Nothing shiny! Leave me alone!',
      options: [end('Walk away.')],
      proposedCheck: null,
    };
  }
  if (goblin.disposition === 'hostile') {
    return {
      speaker: 'goblin',
      emotion: 'hostile',
      narration: 'Grrr! You tried to trick me once already! Away, or I bite!',
      options: [...goblinOptions, end('Back away.')],
      proposedCheck: null,
    };
  }
  return {
    speaker: 'goblin',
    emotion: 'neutral',
    narration:
      'Stop! These are my ruins. My stones, my treasures! Nothing here, nothing shiny. Not at all!',
    options: [...goblinOptions, end('Walk away.')],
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
