import { beforeEach, describe, expect, it } from 'vitest';
import { createGameMasterClient } from '../../apps/web/src/api/gameMaster';
import { screenShown, useGameStore } from '../../apps/web/src/store/gameStore';
import {
  aiTurn,
  choiceLabels,
  choose,
  d20,
  d6,
  dialogueText,
  game,
  startAdventure,
  talkTo,
} from './harness';

/**
 * GDD 14, integration tests: whole stretches of the adventure through the game store, the
 * web client, the Fastify route and `GameMasterService`, with only the model scripted.
 */

const ranger = {
  greets: aiTurn({
    speaker: 'ranger',
    emotion: 'afraid',
    narration: 'Wędrowcze! Goblin z ruin porwał mój rodzinny amulet.',
    options: [{ label: 'Pomogę ci go odzyskać.', action: 'accept_quest' }],
  }),
  thanks: aiTurn({
    speaker: 'ranger',
    emotion: 'friendly',
    narration: 'Dziękuję. Idź ścieżką do ruin i uważaj na siebie.',
    options: [{ label: 'Ruszam.', action: 'end_dialogue' }],
  }),
  awaitsAmulet: aiTurn({
    speaker: 'ranger',
    narration: 'Czy to… mój amulet?',
    options: [{ label: 'Oto twój amulet.', action: 'return_amulet' }],
  }),
  rewards: aiTurn({
    speaker: 'ranger',
    emotion: 'friendly',
    narration: 'Nie wiem, jak ci dziękować. Weź te monety.',
    options: [{ label: 'Bywaj.', action: 'end_dialogue' }],
  }),
};

describe('GDD 14: talk → proposed check → roll → narration', () => {
  it('lets the Game Master propose a check the engine rolls, then narrate its result', async () => {
    const backend = startAdventure([
      ranger.greets,
      ranger.thanks,
      aiTurn({
        speaker: 'goblin',
        emotion: 'hostile',
        narration: 'Moje! Wszystko w tych ruinach jest moje!',
        options: [
          { label: 'Oddaj amulet, a nikt nie ucierpi.', action: 'persuade_goblin' },
          { label: 'Odchodzę.', action: 'end_dialogue' },
        ],
        proposedCheck: { action: 'persuade_goblin', reason: 'Goblin boi się kłopotów.' },
      }),
      aiTurn({
        speaker: 'goblin',
        emotion: 'afraid',
        narration: 'Dobrze, dobrze! Bierz błyskotkę i idź sobie!',
        options: [{ label: 'Dziękuję.', action: 'end_dialogue' }],
      }),
    ]);

    await talkTo('ranger');
    expect(dialogueText()).toContain('Goblin z ruin porwał mój rodzinny amulet.');
    await choose('Pomogę ci');
    expect(game().rules.quest.status).toBe('active');

    await talkTo('goblin');
    // The proposal is the model's; the ability and the DC are the engine's.
    expect(dialogueText()).toContain('Moje! Wszystko w tych ruinach jest moje!');
    expect(dialogueText()).toContain(
      'Mistrz Gry proponuje test: Charyzma, ST 12. Goblin boi się kłopotów.',
    );
    expect(choiceLabels()).toContain('Oddaj amulet, a nikt nie ucierpi. (Charyzma, ST 12)');
    // Only the engine changes state: a proposal alone does nothing.
    expect(game().rules.goblin.hasAmulet).toBe(true);

    await choose('Oddaj amulet', [d20(15)]);
    // The engine rolled; the Game Master got the exact numbers to narrate.
    const sent = backend.requests.at(-1);
    expect(sent?.npcId).toBe('goblin');
    expect(sent?.trigger).toMatchObject({
      type: 'check_result',
      check: { action: 'persuade_goblin', ability: 'charisma', natural: 15, difficultyClass: 12 },
    });
    if (sent?.trigger.type !== 'check_result') throw new Error('expected a check result');
    const { check } = sent.trigger;
    expect(check.total).toBe(check.natural + check.modifierTotal);
    expect(check.outcome).toBe('success');

    expect(dialogueText()).toContain('Dobrze, dobrze! Bierz błyskotkę i idź sobie!');
    expect(game().rules.goblin.disposition).toBe('friendly');
    expect(game().rules.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    expect(game().rules.quest.status).toBe('amulet_found');
    expect(backend.modelCalls()).toBe(4);
  });
});

describe('GDD 14: goblin → fight → amulet → back to the ranger', () => {
  it('plays the fighting path to the end of the quest', async () => {
    const backend = startAdventure([
      ranger.greets,
      ranger.thanks,
      aiTurn({
        speaker: 'goblin',
        emotion: 'hostile',
        narration: 'Grrr! Precz od moich skarbów!',
        options: [{ label: 'Dobądź miecza!', action: 'start_combat' }],
      }),
      ranger.awaitsAmulet,
      ranger.rewards,
    ]);

    await talkTo('ranger');
    await choose('Pomogę ci');
    await talkTo('goblin');
    await choose('Dobądź miecza');
    // The fight belongs to the engine and the combat panel, not to the Game Master.
    expect(game().dialogue).toBeNull();
    expect(choiceLabels()).toEqual(['Atak', 'Ucieczka']);

    // Two hits of 6 + 2 against 9 HP; the goblin misses once in between.
    await choose('Atak', [d20(18), d6(6), d20(2)]);
    await choose('Atak', [d20(18), d6(6)]);
    expect(game().combatResult).toBe('victory');
    expect(game().rules.goblin.alive).toBe(false);
    expect(game().rules.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    await choose('Dalej');

    await talkTo('ranger');
    const asked = backend.requests.at(-1);
    expect(asked?.context.quest.status).toBe('amulet_found');
    expect(asked?.context.availableActions.map((a) => a.action)).toContain('return_amulet');
    await choose('Oto twój amulet');
    expect(game().rules.quest.status).toBe('completed');
    expect(game().rules.player.inventory).toEqual([]);
    expect(game().rules.player.coins).toBeGreaterThan(0);
    expect(dialogueText()).toContain('Nie wiem, jak ci dziękować.');

    game().closeDialogue();
    expect(screenShown(game())).toBe('ending');
    // The start_combat option opened no Game Master turn: five turns in all.
    expect(backend.modelCalls()).toBe(5);
  });
});

describe('GDD 14: model failure → fallback → the adventure goes on', () => {
  beforeEach(() => {
    useGameStore.setState({ dialogue: null });
  });

  it('falls back to the static conversations when the model fails or lies', async () => {
    const backend = startAdventure([
      new Error('529 overloaded'),
      // Invents a reward: a field the model may not use, so the whole answer is rejected.
      { garbage: { ...ranger.thanks, coins: 1000 } },
      // After this the model has nothing more to say: every call throws.
    ]);

    await talkTo('ranger');
    expect(dialogueText()).toContain('Witaj, wędrowcze');
    expect(choiceLabels()).toContain('Pomogę ci odnaleźć amulet.');
    await choose('Pomogę ci');
    expect(game().rules.quest.status).toBe('active');
    expect(game().rules.player.coins).toBe(0);
    expect(game().dialogue?.lines.some((line) => line.ai)).toBe(false);

    await talkTo('goblin');
    await choose('Spróbuj niepostrzeżenie', [d20(18)]);
    expect(game().rules.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);

    await talkTo('ranger');
    await choose('Oto twój amulet');
    expect(game().rules.quest.status).toBe('completed');
    // The server asked the model each time and answered with the fallback.
    expect(backend.modelCalls()).toBe(backend.requests.length);
    expect(backend.requests.length).toBeGreaterThanOrEqual(5);
  });

  it('plays on when the backend cannot be reached at all', async () => {
    startAdventure(null);
    useGameStore.setState({
      gameMaster: createGameMasterClient(() => Promise.reject(new TypeError('Failed to fetch'))),
    });

    await talkTo('ranger');
    await choose('Pomogę ci');
    await talkTo('goblin');
    await choose('Spróbuj przekonać', [d20(20)]);
    await talkTo('ranger');
    await choose('Oto twój amulet');
    expect(game().rules.quest.status).toBe('completed');
  });
});
