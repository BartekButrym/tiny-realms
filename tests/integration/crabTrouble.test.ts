import { beforeEach, describe, expect, it } from 'vitest';
import { hasEnemyLeft, isActionAllowed, questState, rngForRolls } from '@tiny-realms/engine';
import { useGameStore } from '../../apps/web/src/store/gameStore';
import {
  choiceLabels,
  choose,
  d20,
  d6,
  dialogueText,
  game,
  isInWorld,
  journalPage,
  reload,
  startAdventure,
  talkTo,
} from './harness';

/** Crab trouble from the offer to the reward, in every way there is, without AI. */
const QUEST = 'crab_trouble';
const LURE = 'Lure them into the lake with some bait. (Dexterity, DC 12)';
const KILL = [d20(20), d6(6), d6(6)];
const MISS = d20(2);

const quest = () => questState(game().rules, QUEST);
const ways = () => journalPage(QUEST)?.ways.map(({ id, failed }) => [id, failed]);

async function accept() {
  await talkTo('fisherman');
  await choose('I will get rid of the crabs');
}

async function winFight() {
  await choose('Attack Kradnok', [...KILL, MISS]);
  await choose('Attack Klapidor', KILL);
  expect(game().combatResult).toBe('victory');
  await choose('Continue');
}

async function turnIn(approach: string) {
  expect(quest()).toMatchObject({ status: 'ready_to_turn_in', approach });
  expect(isInWorld('pier_crabs')).toBe(false);
  expect(journalPage(QUEST)).toMatchObject({
    ways: [],
    step: 'Tell the fisherman that the crabs are gone.',
  });
  const { xp, coins } = game().rules.player;
  await talkTo('fisherman');
  await choose('Your bait is safe now');
  expect(quest().status).toBe('completed');
  expect(game().rules.player).toMatchObject({ xp: xp + 75, coins: coins + 10 });
  expect(dialogueText()).toContain('Three bites');
  expect(journalPage(QUEST)).toMatchObject({ section: 'completed', target: null });
}

beforeEach(() => {
  startAdventure(null);
});

describe('crab trouble', () => {
  it('is in the journal once the fisherman has told about it', async () => {
    expect(journalPage(QUEST)).toBeNull();
    await talkTo('fisherman');
    await choose('Maybe later');
    expect(journalPage(QUEST)?.section).toBe('available');
    await accept();
    expect(ways()).toEqual([
      ['lure_crabs', false],
      ['fight_crabs', false],
    ]);
    expect(journalPage(QUEST)?.target?.name).toBe('The crates by the pier');
  });

  it('is solved with bait: the crabs leave without XP and cannot be fought any more', async () => {
    await accept();
    await talkTo('pier_crabs');
    expect(choiceLabels()).toEqual([LURE, 'Attack the crabs.', 'Back away.']);
    await choose(LURE, [d20(10)]);
    expect(dialogueText()).toContain('out of sight');
    expect(choiceLabels()).toEqual(['Wipe your hands.']);
    expect(game().rules.combat).toBeNull();
    expect(game().rules.player.xp).toBe(0);
    expect(hasEnemyLeft(game().rules, 'pier_crab_1')).toBe(true);
    const attack = { type: 'start_combat', encounterId: 'pier_crabs' } as const;
    expect(isActionAllowed(game().rules, attack)).toBe(false);
    reload();
    await turnIn('lure_crabs');
  });

  it('is solved by a fight, which gives no XP of its own', async () => {
    await accept();
    await talkTo('pier_crabs');
    await choose('Attack the crabs');
    expect(Object.keys(game().stances).sort()).toEqual(['pier_crab_1', 'pier_crab_2']);
    await winFight();
    expect(game().rules.player.xp).toBe(0);
    await turnIn('fight_crabs');
  });

  it.each([
    ['failure', 9],
    ['critical failure', 1],
  ])('turns into a fight after a %s with the bait', async (_, roll) => {
    await accept();
    await talkTo('pier_crabs');
    await choose(LURE, [d20(roll)]);
    expect(quest()).toMatchObject({ approach: null, closed: ['lure_crabs'] });
    expect(ways()?.[0]).toEqual(['lure_crabs', true]);
    expect(game().combatNote.join(' ')).toContain('turn on you');
    // Running away leaves the fight as the only way.
    await choose('Flee', [d20(19)]);
    await choose('Continue');
    await talkTo('pier_crabs');
    expect(choiceLabels()).toEqual(['Attack the crabs.', 'Back away.']);
    await talkTo('fisherman');
    expect(dialogueText()).toContain('better than the bait');
    await talkTo('pier_crabs');
    await choose('Attack the crabs');
    await winFight();
    await turnIn('fight_crabs');
  });

  it('keeps the crabs where they are until the failed roll has been seen', async () => {
    await talkTo('pier_crabs');
    useGameStore.setState({ rng: rngForRolls([d20(3)]) });
    game().chooseOption(0);
    expect(game().pendingRolls).toHaveLength(1);
    expect(game().rules.combat).not.toBeNull();
    expect(game().stances).toEqual({});
    game().skipRolls();
    expect(Object.keys(game().stances)).toHaveLength(2);
  });

  it('can be solved after a defeat', async () => {
    await accept();
    const { rules } = game();
    const hurt = { ...rules, player: { ...rules.player, hp: { current: 1, max: 20 } } };
    useGameStore.setState({ rules: hurt, shownRules: hurt });
    await talkTo('pier_crabs');
    await choose(LURE, [d20(3)]);
    await choose('Attack Kradnok', [MISS, d20(19), d6(6)]);
    await choose('Wake up');
    expect(isInWorld('pier_crabs')).toBe(true);
    await talkTo('pier_crabs');
    await choose('Attack the crabs');
    await winFight();
    await turnIn('fight_crabs');
  });

  it('can be solved before the fisherman has asked', async () => {
    await talkTo('pier_crabs');
    await choose(LURE, [d20(20)]);
    expect(quest().status).toBe('available');
    await talkTo('fisherman');
    await choose('It was me');
    await turnIn('lure_crabs');
  });
});
