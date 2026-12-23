import { describe, expect, it } from 'vitest';
import { applyAction, createInitialGameState, createScriptedRng } from '@tiny-realms/engine';
import type { GameMasterAiResponse } from '@tiny-realms/shared';
import { withEnemy } from '../../test/enemies';
import { gameMasterTurn } from './response';

const start = createInitialGameState();
const accepted = applyAction(
  start,
  { type: 'accept_quest', questId: 'lost_amulet' },
  createScriptedRng([]),
).state;

const PERSUADE = {
  type: 'attempt_approach',
  questId: 'lost_amulet',
  approachId: 'persuade_goblin',
} as const;
const TURN_IN = { type: 'turn_in_quest', questId: 'lost_amulet' } as const;

function answer(patch: Partial<GameMasterAiResponse>): GameMasterAiResponse {
  return {
    source: 'ai',
    speaker: 'goblin',
    narration: 'Hehe. Shiny? Nothing shiny here.',
    emotion: 'afraid',
    options: [{ id: 'bye', label: 'I am going.', action: { type: 'end_dialogue' } }],
    proposedCheck: null,
    ...patch,
  };
}

describe('gameMasterTurn', () => {
  it('shows the narration as a line by the Game Master', () => {
    expect(gameMasterTurn(answer({}), accepted).lines).toEqual([
      { speaker: 'goblin', text: 'Hehe. Shiny? Nothing shiny here.', byGameMaster: true },
    ]);
  });

  it('turns options into replies: engine actions, more talk, the way out', () => {
    const { choices } = gameMasterTurn(
      answer({
        options: [
          { id: 'ask', label: 'Where are the ruins?', action: { type: 'continue_dialogue' } },
          { id: 'talk', label: 'Give me the amulet, please.', action: PERSUADE },
          { id: 'bye', label: 'I am going.', action: { type: 'end_dialogue' } },
        ],
      }),
      accepted,
    );
    expect(choices).toEqual([
      { label: 'Where are the ruins?', effect: { type: 'talk', message: 'Where are the ruins?' } },
      {
        // The ability and DC come from the engine, not from the model.
        label: 'Give me the amulet, please. (Charisma, DC 12)',
        effect: { type: 'action', action: PERSUADE },
      },
      { label: 'I am going.', effect: { type: 'close' } },
    ]);
  });

  it('drops options the engine would refuse and keeps a way out', () => {
    const { choices } = gameMasterTurn(
      answer({
        speaker: 'ranger',
        options: [{ id: 'give', label: 'Oto amulet.', action: TURN_IN }],
      }),
      start,
    );
    expect(choices).toEqual([{ label: 'Walk away.', effect: { type: 'close' } }]);
  });

  it('adds the price of the engine to a reply', () => {
    const rich = { ...start, player: { ...start.player, coins: 20, hp: { current: 5, max: 20 } } };
    const pay = { type: 'attempt_approach', questId: 'broken_bridge', approachId: 'pay_masons' };
    const { choices } = gameMasterTurn(
      answer({
        options: [
          { id: 'pay', label: 'Take this.', action: pay as typeof PERSUADE },
          { id: 'bed', label: 'I need a bed.', action: { type: 'rest', place: 'inn' } },
        ],
      }),
      rich,
    );
    expect(choices.map(({ label }) => label)).toEqual([
      'Take this. (15 coins)',
      'I need a bed. (5 coins)',
      'Walk away.',
    ]);
  });

  it('shows a proposed check with the numbers of the engine', () => {
    const { lines } = gameMasterTurn(
      answer({
        proposedCheck: {
          questId: 'lost_amulet',
          approachId: 'persuade_goblin',
          ability: 'strength',
          difficultyClass: 2,
          reason: 'The goblin looks scared.',
        },
      }),
      accepted,
    );
    expect(lines[1]).toEqual({
      speaker: 'narrator',
      text: 'The Game Master suggests a check: Charisma, DC 12. The goblin looks scared.',
      byGameMaster: true,
    });
  });

  it('leaves out a proposed check the engine would refuse', () => {
    const hostile = withEnemy(accepted, 'goblin', { disposition: 'hostile' });
    const { lines } = gameMasterTurn(
      answer({
        proposedCheck: {
          questId: 'lost_amulet',
          approachId: 'persuade_goblin',
          ability: 'charisma',
          difficultyClass: 12,
          reason: 'Try to calm it down.',
        },
      }),
      hostile,
    );
    expect(lines).toHaveLength(1);
  });
});
