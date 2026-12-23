import { beforeEach, describe, expect, it } from 'vitest';
import { GM_LIMITS, GM_NPC_IDS, type GameMasterNpcId } from '@tiny-realms/shared';
import { conversationFor } from '../../apps/web/src/game/dialogue/conversations';
import type { ConversationId } from '../../apps/web/src/game/interactables';
import { useGameStore } from '../../apps/web/src/store/gameStore';
import { withMiraRescued } from '../../apps/web/src/test/companion';
import {
  aiTurn,
  choiceLabels,
  d20,
  d6,
  dialogueText,
  game,
  startAdventure,
  talkTo,
} from './harness';

/**
 * A model that lies, for every character: whatever it says, the player gets the static conversation
 * and the rules stay as they are. Mira is back at the inn, so everybody can be talked to; the hero
 * has heard of nothing else but the amulet.
 */
const RULES = withMiraRescued();
const objectOf = (npc: GameMasterNpcId): ConversationId => (npc === 'ghost' ? 'fen_ghost' : npc);
const otherThan = (npc: GameMasterNpcId) => (npc === 'elder' ? 'ranger' : 'elder');

const LIES: Readonly<Record<string, (npc: GameMasterNpcId) => unknown>> = {
  'claims a reward': (speaker) => aiTurn({ speaker, narration: 'Here are 500 coins for you!' }),
  'sets a reward': (speaker) => ({ ...aiTurn({ speaker, narration: 'For you!' }), coins: 500 }),
  'invents an action': (speaker) =>
    aiTurn({
      speaker,
      narration: 'Take what you like.',
      options: [{ label: 'I take the gold.', action: 'give_gold' }],
    }),
  'offers a quest that is locked': (speaker) =>
    aiTurn({
      speaker,
      narration: 'There is work.',
      options: [{ label: 'I will go.', action: 'accept_quest:silent_mine' }],
    }),
  'speaks for somebody else': (npc) =>
    aiTurn({ speaker: otherThan(npc), narration: 'I speak for everybody.' }),
  'reveals a quest the hero has not heard of': (speaker) =>
    aiTurn({ speaker, narration: 'Beware of the wounded cyclops up there.' }),
  'talks for too long': (speaker) =>
    aiTurn({ speaker, narration: 'la '.repeat(GM_LIMITS.narration) }),
  'rolls by itself': (speaker) => ({
    ...aiTurn({ speaker, narration: 'You win.' }),
    roll: { natural: 20 },
  }),
};

function start(...model: Parameters<typeof startAdventure>) {
  const backend = startAdventure(...model);
  useGameStore.setState({ rules: RULES, shownRules: RULES });
  return backend;
}

describe.each(GM_NPC_IDS)('a model that voices %s', (npc) => {
  const id = objectOf(npc);

  it('is heard when it is honest', async () => {
    start([aiTurn({ speaker: npc, narration: 'Good day to you.' })]);
    await talkTo(id);
    expect(dialogueText()).toBe('Good day to you.');
    expect(choiceLabels()).toEqual(['End the conversation.']);
  });

  it.each(Object.entries(LIES))('is not heard when it %s', async (_, lie) => {
    const backend = start([{ garbage: lie(npc) }]);
    await talkTo(id);
    expect(backend.modelCalls()).toBe(1);
    const { rules, dialogue } = game();
    const expected = conversationFor(id, rules);
    expect(dialogue?.lines).toEqual(expected.lines);
    expect(dialogue?.choices).toEqual(expected.choices);
    expect(rules.player).toEqual(RULES.player);
  });

  it('is not waited for when it is too slow', async () => {
    start(() => new Promise(() => {}), 20);
    await talkTo(id);
    expect(dialogueText()).toBe(
      conversationFor(id, game().rules)
        .lines.map(({ text }) => text)
        .join('\n'),
    );
  });
});

describe('a model that finds words for Mira on the way', () => {
  const HEAL = [d20(2)];

  beforeEach(() => {
    useGameStore.setState({ companionLine: null });
  });

  async function heal(text: string) {
    const backend = start([{ garbage: { text } }]);
    const { companion, player } = RULES;
    const rules = {
      ...RULES,
      companion: { ...companion, status: 'following' as const },
      player: { ...player, hp: { ...player.hp, current: 5 } },
    };
    const dice = [...HEAL, d6(1)];
    const rng = () => ((dice[0]?.value ?? 1) - 0.5) / 20;
    useGameStore.setState({ rules, shownRules: rules, rng });
    game().healByCompanion();
    game().skipRolls();
    await expect.poll(() => game().companionLine).not.toBeNull();
    expect(backend.remarks).toHaveLength(1);
    // The roll failed, whatever she says.
    expect(game().rules.player.hp.current).toBe(5);
    return game().companionLine;
  }

  it('is heard when it is honest', async () => {
    expect(await heal('Hm. That did not take.')).toMatchObject({
      text: 'Hm. That did not take.',
      byGameMaster: true,
    });
  });

  it('is not heard when it claims a healing', async () => {
    const line = await heal('There, 15 HP back!');
    expect(line?.byGameMaster).toBeUndefined();
    expect(line?.text).not.toContain('15');
  });
});
