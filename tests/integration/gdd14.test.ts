import { beforeEach, describe, expect, it } from 'vitest';
import { questStatus } from '@tiny-realms/engine';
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

const PERSUADE = 'attempt_approach:lost_amulet:persuade_goblin';

const ranger = {
  greets: aiTurn({
    speaker: 'ranger',
    emotion: 'afraid',
    narration: 'Traveller! A goblin from the ruins took my family amulet.',
    options: [{ label: 'I will help you get it back.', action: 'accept_quest:lost_amulet' }],
  }),
  thanks: aiTurn({
    speaker: 'ranger',
    emotion: 'friendly',
    narration: 'Thank you. Follow the path to the ruins and take care.',
    options: [{ label: 'Ruszam.', action: 'end_dialogue' }],
  }),
  awaitsAmulet: aiTurn({
    speaker: 'ranger',
    narration: 'Is that… my amulet?',
    options: [{ label: 'Here is your amulet.', action: 'turn_in_quest:lost_amulet' }],
  }),
  rewards: aiTurn({
    speaker: 'ranger',
    emotion: 'friendly',
    narration: 'I do not know how to thank you. Take these coins.',
    options: [{ label: 'Farewell.', action: 'end_dialogue' }],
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
        narration: 'Mine! Everything in these ruins is mine!',
        options: [
          { label: 'Hand over the amulet and nobody gets hurt.', action: PERSUADE },
          { label: 'I am leaving.', action: 'end_dialogue' },
        ],
        proposedCheck: { action: PERSUADE, reason: 'The goblin is afraid of trouble.' },
      }),
      aiTurn({
        speaker: 'goblin',
        emotion: 'afraid',
        narration: 'Fine, fine! Take the trinket and go away!',
        options: [{ label: 'Thank you.', action: 'end_dialogue' }],
      }),
    ]);

    await talkTo('ranger');
    expect(dialogueText()).toContain('A goblin from the ruins took my family amulet.');
    await choose('I will help you');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('active');

    await talkTo('goblin');
    // The proposal is the model's; the ability and the DC are the engine's.
    expect(dialogueText()).toContain('Mine! Everything in these ruins is mine!');
    expect(dialogueText()).toContain(
      'The Game Master suggests a check: Charisma, DC 12. The goblin is afraid of trouble.',
    );
    expect(choiceLabels()).toContain(
      'Hand over the amulet and nobody gets hurt. (Charisma, DC 12)',
    );
    // Only the engine changes state: a proposal alone does nothing.
    expect(game().rules.enemies.goblin?.items).toEqual(['ranger_amulet']);

    await choose('Hand over the amulet', [d20(15)]);
    // The engine rolled; the Game Master got the exact numbers to narrate.
    const sent = backend.requests.at(-1);
    expect(sent?.npcId).toBe('goblin');
    expect(sent?.trigger).toMatchObject({
      type: 'check_result',
      check: {
        approachId: 'persuade_goblin',
        ability: 'charisma',
        natural: 15,
        difficultyClass: 12,
      },
    });
    if (sent?.trigger.type !== 'check_result') throw new Error('expected a check result');
    const { check } = sent.trigger;
    expect(check.total).toBe(check.natural + check.modifierTotal);
    expect(check.outcome).toBe('success');

    expect(dialogueText()).toContain('Fine, fine! Take the trinket and go away!');
    expect(game().rules.enemies.goblin?.disposition).toBe('friendly');
    expect(game().rules.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    expect(questStatus(game().rules, 'lost_amulet')).toBe('ready_to_turn_in');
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
        narration: 'Grrr! Away from my treasures!',
        options: [{ label: 'Draw your sword!', action: 'start_combat:goblin' }],
      }),
      ranger.awaitsAmulet,
      ranger.rewards,
    ]);

    await talkTo('ranger');
    await choose('I will help you');
    await talkTo('goblin');
    await choose('Draw your sword');
    // The fight belongs to the engine and the combat panel, not to the Game Master.
    expect(game().dialogue).toBeNull();
    expect(choiceLabels()).toEqual(['Attack the goblin', 'Flee']);

    // Two hits of 6 + 2 against 9 HP; the goblin misses once in between.
    await choose('Attack', [d20(18), d6(6), d20(2)]);
    await choose('Attack', [d20(18), d6(6)]);
    expect(game().combatResult).toBe('victory');
    expect(game().rules.enemies.goblin?.hp.current).toBe(0);
    expect(game().rules.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    await choose('Continue');

    await talkTo('ranger');
    const asked = backend.requests.at(-1);
    expect(asked?.context.quests[0]?.status).toBe('ready_to_turn_in');
    expect(asked?.context.availableActions.map((a) => a.action.type)).toContain('turn_in_quest');
    await choose('Here is your amulet');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('completed');
    expect(game().rules.player.inventory).toEqual([]);
    expect(game().rules.player.coins).toBeGreaterThan(0);
    expect(dialogueText()).toContain('I do not know how to thank you.');

    game().closeDialogue();
    // The ending screen waits for the finale (silentMine.test.ts).
    expect(screenShown(game())).toBeNull();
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
    expect(dialogueText()).toContain('Greetings, traveller');
    expect(choiceLabels()).toContain('I will help you find the amulet.');
    await choose('I will help you');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('active');
    expect(game().rules.player.coins).toBe(0);
    expect(game().dialogue?.lines.some((line) => line.byGameMaster)).toBe(false);

    await talkTo('goblin');
    await choose('Try to take the amulet unseen', [d20(18)]);
    expect(game().rules.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);

    await talkTo('ranger');
    await choose('Here is your amulet');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('completed');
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
    await choose('I will help you');
    await talkTo('goblin');
    await choose('Try to persuade', [d20(20)]);
    await talkTo('ranger');
    await choose('Here is your amulet');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('completed');
  });
});
