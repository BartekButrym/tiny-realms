import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createScriptedRng,
  isActionAllowed,
  type GameAction,
  type GameState,
} from '@tiny-realms/engine';
import { conversationFor, isConversationLocked } from './conversations';
import type { DialogueChoice } from './dialogue';
import type { InteractableId } from '../interactables';

const start = createInitialGameState();
const apply = (state: GameState, action: GameAction) =>
  applyAction(state, action, createScriptedRng([])).state;
const accepted = apply(start, { type: 'accept_quest' });
const fighting = apply(accepted, { type: 'start_combat' });
const withAmulet: GameState = {
  ...accepted,
  quest: { ...accepted.quest, status: 'amulet_found' },
  player: { ...accepted.player, inventory: [{ id: 'ranger_amulet', quantity: 1 }] },
  goblin: { ...accepted.goblin, hasAmulet: false, disposition: 'friendly' },
};
const hostile: GameState = { ...accepted, goblin: { ...accepted.goblin, disposition: 'hostile' } };
const defeated: GameState = {
  ...fighting,
  player: { ...fighting.player, hp: { current: 0, max: 20 } },
};

function actions(choices: readonly DialogueChoice[]): string[] {
  return choices.map((choice) =>
    choice.effect.type === 'action' ? choice.effect.action.type : choice.effect.type,
  );
}

const talk = (id: InteractableId, state: GameState) => actions(conversationFor(id, state).choices);

describe('conversationFor', () => {
  it('lets the ranger give the quest, then take the amulet back', () => {
    expect(talk('ranger', start)).toEqual(['accept_quest', 'close']);
    expect(talk('ranger', accepted)).toEqual(['close']);
    expect(talk('ranger', withAmulet)).toEqual(['return_amulet', 'close']);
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

  it('lets a goblin without the amulet be', () => {
    expect(talk('goblin', withAmulet)).toEqual(['close']);
  });

  it('opens the chest once', () => {
    expect(talk('camp_chest', start)).toEqual(['open_chest', 'close']);
    expect(talk('camp_chest', { ...start, chest: { opened: true } })).toEqual(['close']);
  });

  it('turns every conversation into the fight while it lasts', () => {
    for (const id of ['ranger', 'goblin', 'camp_chest'] as const) {
      expect(talk(id, fighting)).toEqual(['attack', 'flee']);
    }
    expect(isConversationLocked(fighting)).toBe(true);
  });

  it('offers only a restart after a defeat', () => {
    expect(talk('goblin', defeated)).toEqual(['restart']);
    expect(isConversationLocked(defeated)).toBe(true);
  });

  it('shows the ability and DC of checks', () => {
    const labels = conversationFor('goblin', accepted).choices.map((choice) => choice.label);
    expect(labels[0]).toMatch(/\(Charyzma, ST 12\)$/);
    expect(labels[1]).toMatch(/\(Zręczność, ST 13\)$/);
  });

  it('only ever offers actions the engine allows', () => {
    const states = [start, accepted, fighting, withAmulet, hostile, defeated];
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
