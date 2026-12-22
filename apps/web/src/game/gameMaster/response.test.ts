import { describe, expect, it } from 'vitest';
import { applyAction, createInitialGameState, createScriptedRng } from '@tiny-realms/engine';
import type { GameMasterResponse } from '@tiny-realms/shared';
import { withEnemy } from '../../test/enemies';
import { gameMasterTurn } from './response';

const start = createInitialGameState();
const accepted = applyAction(
  start,
  { type: 'accept_quest', questId: 'lost_amulet' },
  createScriptedRng([]),
).state;

function answer(patch: Partial<GameMasterResponse>): GameMasterResponse {
  return {
    source: 'ai',
    speaker: 'goblin',
    narration: 'Hehe. Shiny? Nothing shiny here.',
    emotion: 'afraid',
    options: [{ id: 'bye', label: 'I am going.', action: 'end_dialogue' }],
    proposedCheck: null,
    ...patch,
  };
}

describe('gameMasterTurn', () => {
  it('shows the narration as a line by the Game Master', () => {
    expect(gameMasterTurn(answer({}), accepted).lines).toEqual([
      { speaker: 'goblin', text: 'Hehe. Shiny? Nothing shiny here.', ai: true },
    ]);
  });

  it('turns options into replies: engine actions, more talk, the way out', () => {
    const { choices } = gameMasterTurn(
      answer({
        options: [
          { id: 'ask', label: 'Where are the ruins?', action: 'continue_dialogue' },
          { id: 'talk', label: 'Give me the amulet, please.', action: 'persuade_goblin' },
          { id: 'bye', label: 'I am going.', action: 'end_dialogue' },
        ],
      }),
      accepted,
    );
    expect(choices).toEqual([
      { label: 'Where are the ruins?', effect: { type: 'talk', message: 'Where are the ruins?' } },
      {
        // The ability and DC come from the engine, not from the model.
        label: 'Give me the amulet, please. (Charisma, DC 12)',
        effect: {
          type: 'action',
          action: {
            type: 'attempt_approach',
            questId: 'lost_amulet',
            approachId: 'persuade_goblin',
          },
        },
      },
      { label: 'I am going.', effect: { type: 'close' } },
    ]);
  });

  it('drops options the engine would refuse and keeps a way out', () => {
    const { choices } = gameMasterTurn(
      answer({
        speaker: 'ranger',
        options: [{ id: 'give', label: 'Oto amulet.', action: 'return_amulet' }],
      }),
      start,
    );
    expect(choices).toEqual([{ label: 'Walk away.', effect: { type: 'close' } }]);
  });

  it('shows a proposed check with the numbers of the engine', () => {
    const { lines } = gameMasterTurn(
      answer({
        proposedCheck: {
          action: 'persuade_goblin',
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
      ai: true,
    });
  });

  it('leaves out a proposed check the engine would refuse', () => {
    const hostile = withEnemy(accepted, 'goblin', { disposition: 'hostile' });
    const { lines } = gameMasterTurn(
      answer({
        proposedCheck: {
          action: 'persuade_goblin',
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
