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
import type { ConversationId } from '../interactables';
import { withMiraFollowing, withMiraRescued } from '../../test/companion';
import { withEnemy } from '../../test/enemies';
import { AMULET_FOUND, withAmuletQuest } from '../../test/quests';

const start = createInitialGameState();
const apply = (state: GameState, action: GameAction) =>
  applyAction(state, action, createScriptedRng([])).state;
const accepted = apply(start, { type: 'accept_quest', questId: 'lost_amulet' });
const withAmulet: GameState = {
  ...withAmuletQuest(accepted, AMULET_FOUND),
  player: { ...accepted.player, inventory: [{ id: 'ranger_amulet', quantity: 1 }] },
  enemies: withEnemy(accepted, 'goblin', { items: [], disposition: 'friendly' }).enemies,
};
const hostile = withEnemy(accepted, 'goblin', { disposition: 'hostile' });

function actions(choices: readonly DialogueChoice[]): string[] {
  return choices.map(({ effect }) => {
    if (effect.type !== 'action') return effect.type;
    return effect.action.type === 'attempt_approach'
      ? effect.action.approachId
      : effect.action.type;
  });
}

const talk = (id: ConversationId, state: GameState) => actions(conversationFor(id, state).choices);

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

  describe('a rest', () => {
    const hero = (hp: number, coins: number): GameState => ({
      ...start,
      player: { ...start.player, coins, hp: { ...start.player.hp, current: hp } },
    });

    it('is free by the campfire, for whoever is hurt or slept elsewhere', () => {
      expect(talk('campfire', hero(20, 0))).toEqual(['close']);
      expect(talk('campfire', hero(19, 0))).toEqual(['rest', 'close']);
      expect(talk('campfire', { ...hero(20, 0), restPlace: 'inn' })).toEqual(['rest', 'close']);
      expect(talk('campfire', apply(hero(5, 0), { type: 'rest', place: 'camp' }))).toEqual([
        'close',
      ]);
    });

    it('costs 5 coins at the inn', () => {
      const quest = 'accept_quest';
      expect(talk('innkeeper', hero(12, 5))).toEqual([quest, 'rest', 'close']);
      expect(conversationFor('innkeeper', hero(12, 5)).choices[1]?.label).toContain('5 coins');
      expect(talk('innkeeper', hero(12, 4))).toEqual([quest, 'close']);
      // Unhurt, but it is the place to wake up at.
      expect(talk('innkeeper', hero(20, 9))).toEqual([quest, 'rest', 'close']);
      expect(talk('innkeeper', { ...hero(20, 9), restPlace: 'inn' })).toEqual([quest, 'close']);
    });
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

describe('Mira', () => {
  it('can be asked to come along whatever her quest is at', () => {
    const rescued = withMiraRescued();
    expect(talk('mira', rescued)).toEqual(['accept_quest', 'recruit_companion', 'close']);
    const accepted = apply(rescued, { type: 'accept_quest', questId: 'fen_lights' });
    expect(talk('mira', accepted)).toEqual(['recruit_companion', 'close']);
  });

  it('is sent to the inn while she follows, not asked again, and still gives her quest', () => {
    expect(talk('mira', withMiraFollowing())).toEqual([
      'accept_quest',
      'dismiss_companion',
      'close',
    ]);
  });

  it('does not talk of the inn while she is with the hero', () => {
    const lines = conversationFor('mira', withMiraFollowing()).lines.map(({ text }) => text);
    expect(lines.join(' ')).not.toMatch(/There you are|slept in a dry bed/);
  });
});

describe('a rest with Mira', () => {
  it('is offered to an unhurt hero when she has used up healing or is hurt', () => {
    const rested = withMiraFollowing();
    expect(talk('campfire', rested)).toEqual(['close']);
    const tired = withMiraFollowing(undefined, { healingAttempts: 2 });
    expect(talk('campfire', tired)).toEqual(['rest', 'close']);
    const hurt = withMiraFollowing(undefined, { hp: { current: 3, max: 16 } });
    expect(talk('campfire', hurt)).toEqual(['rest', 'close']);
  });
});
