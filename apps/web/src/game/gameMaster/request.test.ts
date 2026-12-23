import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createScriptedRng,
  resolveAbilityCheck,
  type GameState,
} from '@tiny-realms/engine';
import { GM_LIMITS, actionKey, type GameMasterNpcId } from '@tiny-realms/shared';
import { withEnemy } from '../../test/enemies';
import { AMULET_FOUND, withAmuletQuest } from '../../test/quests';
import { conversationFor } from '../dialogue/conversations';
import { gameMasterNpc, gameMasterRequest, recentLines, triggerAfter } from './request';

const start = createInitialGameState();
const accepted = applyAction(
  start,
  { type: 'accept_quest', questId: 'lost_amulet' },
  createScriptedRng([]),
).state;
const withAmulet: GameState = {
  ...withAmuletQuest(accepted, AMULET_FOUND),
  player: { ...accepted.player, inventory: [{ id: 'ranger_amulet', quantity: 1 }] },
  enemies: withEnemy(accepted, 'goblin', { items: [], disposition: 'friendly' }).enemies,
};

const requestFor = (npc: GameMasterNpcId, state: GameState) =>
  gameMasterRequest(npc, state, { type: 'talk' }, [], conversationFor(npc, state).choices);
const contextOf = (npc: GameMasterNpcId, state: GameState) => requestFor(npc, state).context;

describe('gameMasterNpc', () => {
  it('voices characters, not things', () => {
    expect(gameMasterNpc('ranger')).toBe('ranger');
    expect(gameMasterNpc('goblin')).toBe('goblin');
    expect(gameMasterNpc('camp_chest')).toBeNull();
  });
});

describe('the context of a request', () => {
  it('has a few facts of the engine state', () => {
    expect(contextOf('ranger', withAmulet)).toEqual({
      quests: [
        {
          questId: 'lost_amulet',
          status: 'ready_to_turn_in',
          approach: 'persuade_goblin',
          closed: [],
        },
      ],
      flags: [],
      hero: {
        hp: { current: 20, max: 20 },
        coins: 0,
        items: [{ itemId: 'ranger_amulet', quantity: 1 }],
      },
      companion: 'unmet',
      disposition: null,
      availableActions: [{ action: { type: 'turn_in_quest', questId: 'lost_amulet' } }],
    });
    expect(contextOf('goblin', withAmulet).disposition).toBe('friendly');
  });

  it('allows exactly what the static conversation offers, with the check of the engine', () => {
    const keys = (npc: GameMasterNpcId, state: GameState) =>
      contextOf(npc, state).availableActions.map(({ action }) => actionKey(action));
    expect(keys('ranger', start)).toEqual(['accept_quest:lost_amulet']);
    expect(keys('goblin', accepted)).toEqual([
      'attempt_approach:lost_amulet:persuade_goblin',
      'attempt_approach:lost_amulet:steal_amulet',
      'start_combat:goblin',
    ]);
    expect(keys('goblin', withAmulet)).toEqual(['start_combat:goblin']);
    expect(contextOf('goblin', accepted).availableActions[0]?.check).toEqual({
      ability: 'charisma',
      difficultyClass: 12,
    });
  });
});

describe('triggerAfter', () => {
  const steal = {
    type: 'attempt_approach',
    questId: 'lost_amulet',
    approachId: 'steal_amulet',
  } as const;

  it('passes the roll of an approach on to the Game Master', () => {
    const check = resolveAbilityCheck(9, start.player.stats, 'dexterity', 13);
    const events = [{ type: 'ability_check', purpose: 'steal_amulet', check }] as const;
    expect(triggerAfter(steal, events, 'I reach for it.')).toEqual({
      type: 'check_result',
      check: {
        questId: 'lost_amulet',
        approachId: 'steal_amulet',
        ability: 'dexterity',
        natural: 9,
        modifierTotal: 2,
        total: 11,
        difficultyClass: 13,
        outcome: 'failure',
      },
    });
  });

  it('names any other action', () => {
    const action = { type: 'accept_quest', questId: 'lost_amulet' } as const;
    expect(triggerAfter(action, [], 'I will help.')).toEqual({
      type: 'action_result',
      action,
      playerMessage: 'I will help.',
    });
  });
});

describe('recentLines', () => {
  it('keeps only the last lines, each within the limit', () => {
    const transcript = Array.from({ length: 9 }, (_, i) => ({
      speaker: 'ranger' as const,
      text: `${i} ${'x'.repeat(700)}`,
    }));
    const lines = recentLines(transcript);
    expect(lines).toHaveLength(GM_LIMITS.recentLines);
    expect(lines[0]?.text.startsWith('3 ')).toBe(true);
    expect(lines.every((line) => line.text.length <= GM_LIMITS.lineText)).toBe(true);
  });
});
