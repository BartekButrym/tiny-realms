import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createScriptedRng,
  isActionAllowed,
  type GameAction,
  type GameState,
} from '@tiny-realms/engine';
import { conversationFor } from './conversations';
import type { DialogueChoice } from './dialogue';
import type { InteractableId } from '../interactables';
import { AMULET_FOUND, withAmuletQuest } from '../../test/quests';

const start = createInitialGameState();
const apply = (state: GameState, action: GameAction) =>
  applyAction(state, action, createScriptedRng([])).state;
const accepted = apply(start, { type: 'accept_quest', questId: 'lost_amulet' });
const withAmulet: GameState = {
  ...withAmuletQuest(accepted, AMULET_FOUND),
  player: { ...accepted.player, inventory: [{ id: 'ranger_amulet', quantity: 1 }] },
  goblin: { ...accepted.goblin, hasAmulet: false, disposition: 'friendly' },
};
const hostile: GameState = { ...accepted, goblin: { ...accepted.goblin, disposition: 'hostile' } };

function actions(choices: readonly DialogueChoice[]): string[] {
  return choices.map(({ effect }) => {
    if (effect.type !== 'action') return effect.type;
    return effect.action.type === 'attempt_approach'
      ? effect.action.approachId
      : effect.action.type;
  });
}

const talk = (id: InteractableId, state: GameState) => actions(conversationFor(id, state).choices);

describe('conversationFor', () => {
  it('lets the ranger give the quest, then take the amulet back', () => {
    expect(talk('ranger', start)).toEqual(['accept_quest', 'close']);
    expect(talk('ranger', accepted)).toEqual(['close']);
    expect(talk('ranger', withAmulet)).toEqual(['turn_in_quest', 'close']);
  });

  it('offers all three ways to get the amulet from the goblin', () => {
    expect(talk('goblin', accepted)).toEqual([
      'persuade_goblin',
      'steal_amulet',
      'start_combat',
      'close',
    ]);
  });

  it('does not offer persuasion to a hostile goblin', () => {
    expect(talk('goblin', hostile)).toEqual(['steal_amulet', 'start_combat', 'close']);
  });

  it('offers only a fight with a goblin that no longer has the amulet', () => {
    expect(talk('goblin', withAmulet)).toEqual(['start_combat', 'close']);
  });

  it('opens the chest once', () => {
    expect(talk('camp_chest', start)).toEqual(['open_chest', 'close']);
    expect(talk('camp_chest', { ...start, chest: { opened: true } })).toEqual(['close']);
  });

  it('shows the ability and DC of checks', () => {
    const labels = conversationFor('goblin', accepted).choices.map((choice) => choice.label);
    expect(labels[0]).toMatch(/\(Charisma, DC 12\)$/);
    expect(labels[1]).toMatch(/\(Dexterity, DC 13\)$/);
  });

  it('only ever offers actions the engine allows', () => {
    const states = [start, accepted, withAmulet, hostile];
    for (const state of states) {
      for (const id of ['ranger', 'goblin', 'camp_chest'] as const) {
        for (const choice of conversationFor(id, state).choices) {
          if (choice.effect.type === 'action') {
            expect(isActionAllowed(state, choice.effect.action), choice.label).toBe(true);
          }
        }
      }
    }
  });
});
