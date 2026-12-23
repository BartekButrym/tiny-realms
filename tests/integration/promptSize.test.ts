import { afterEach, describe, expect, it } from 'vitest';
import { createInitialGameState, questState, type GameState } from '@tiny-realms/engine';
import type { DialogueLine, GameMasterNpcId } from '@tiny-realms/shared';
import { buildTurnPrompt, systemPrompt } from '../../apps/server/src/game-master/prompt';
import { buildRemarkPrompt, remarkSystemPrompt } from '../../apps/server/src/game-master/remark';
import { conversationFor } from '../../apps/web/src/game/dialogue/conversations';
import { remarkRequest } from '../../apps/web/src/game/gameMaster/remark';
import { useLanguage } from '../../apps/web/src/i18n/language';
import { gameMasterRequest } from '../../apps/web/src/game/gameMaster/request';
import { withMiraFollowing } from '../../apps/web/src/test/companion';

/**
 * Prompts stay small (GDD 5.6). The limits are what the ranger's prompt took in stage 15, when it knew
 * one quest and two characters: 3730 characters at the start of a talk, 4458 with six lines of it.
 */
const OPENING = 3730;
const IN_A_TALK = 4458;
/** What the rules and the names for writing in Polish may add. */
const POLISH = 1200;

const known = (state: GameState, ids: readonly string[]): GameState => ({
  ...state,
  quests: {
    ...state.quests,
    ...Object.fromEntries(ids.map((id) => [id, { ...questState(state, id), known: true }])),
  },
});
const solved = (state: GameState, quests: Readonly<Record<string, string>>): GameState => ({
  ...state,
  quests: {
    ...state.quests,
    ...Object.fromEntries(
      Object.entries(quests).map(([id, approach]) => [
        id,
        { ...questState(state, id), known: true, status: 'completed' as const, approach },
      ]),
    ),
  },
});

const SIX_LINES: readonly DialogueLine[] = Array.from({ length: 6 }, (_, i) =>
  i % 2 === 0
    ? { speaker: 'narrator', text: 'x'.repeat(180) }
    : { speaker: 'player', text: 'x'.repeat(40) },
);

type Measured = Exclude<GameMasterNpcId, 'ghost'>;

function size(npc: Measured, state: GameState, lines: readonly DialogueLine[] = []) {
  const trigger =
    lines.length === 0
      ? ({ type: 'talk' } as const)
      : ({ type: 'talk', playerMessage: 'How can I help you?' } as const);
  const request = gameMasterRequest(
    npc,
    state,
    trigger,
    lines,
    conversationFor(npc, state).choices,
  );
  return systemPrompt(npc, request.language).length + buildTurnPrompt(request).length;
}

const start = known(createInitialGameState(), ['broken_bridge']);
const withMira = known(withMiraFollowing(), ['fen_lights']);
/** Near the end: most is solved, and there is the most to tell. */
const late = known(
  solved(withMiraFollowing(), {
    lost_amulet: 'steal_amulet',
    broken_bridge: 'bring_timber',
    lost_healer: 'heave_trunk',
  }),
  ['fen_lights', 'silent_mine'],
);
const lateOpen: GameState = {
  ...late,
  quests: {
    ...late.quests,
    silent_mine: { ...questState(late, 'silent_mine'), status: 'active' },
  },
};

describe('the size of a prompt, in characters', () => {
  afterEach(() => useLanguage.setState({ language: 'en' }));

  it.each([
    ['ranger', start],
    ['elder', start],
    ['mira', withMira],
  ] as const)('is no larger for %s than it was for the ranger', (npc, state) => {
    const sizes = {
      opening: size(npc, state),
      talk: size(npc, state, SIX_LINES),
      late: size(npc, lateOpen, SIX_LINES),
    };
    if (process.env.PROMPT_SIZES) process.stdout.write(`${npc} ${JSON.stringify(sizes)}\n`);
    expect(sizes.opening).toBeLessThanOrEqual(OPENING);
    expect(sizes.talk).toBeLessThanOrEqual(IN_A_TALK);
    expect(sizes.late).toBeLessThanOrEqual(IN_A_TALK);
  });

  it('is smaller for a remark of Mira', () => {
    const request = remarkRequest({ type: 'region', regionId: 'gloomfen' }, lateOpen);
    const total = remarkSystemPrompt('en').length + buildRemarkPrompt(request).length;
    if (process.env.PROMPT_SIZES) process.stdout.write(`remark ${total}\n`);
    expect(total).toBeLessThan(size('mira', lateOpen));
  });

  it.each([
    ['ranger', start],
    ['elder', start],
    ['mira', lateOpen],
  ] as const)('grows by little for %s in Polish', (npc, state) => {
    const english = size(npc, state);
    useLanguage.setState({ language: 'pl' });
    const polish = size(npc, state);
    if (process.env.PROMPT_SIZES) process.stdout.write(`${npc} en ${english} pl ${polish}\n`);
    expect(polish).toBeGreaterThan(english);
    expect(polish - english).toBeLessThanOrEqual(POLISH);
  });
});
