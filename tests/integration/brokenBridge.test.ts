import { beforeEach, describe, expect, it } from 'vitest';
import { countItem, createActorMovement, questState } from '@tiny-realms/engine';
import { BRIDGE } from '../../apps/web/src/game/world/water';
import { bridgeShown, screenShown, useGameStore } from '../../apps/web/src/store/gameStore';
import {
  choiceLabels,
  choose,
  d20,
  dialogueText,
  game,
  isInWorld,
  journalPage,
  reload,
  startAdventure,
  talkTo,
} from './harness';

/** The broken bridge from the offer to the open way, in every way there is, without AI. */
const QUEST = 'broken_bridge';
const TIMBER = ['timber_road', 'timber_ruins', 'timber_bridge'] as const;

const quest = () => questState(game().rules, QUEST);
const timber = () => countItem(game().rules.player.inventory, 'timber');
const ways = () =>
  journalPage(QUEST)?.ways.map(({ id, count, failed }) => [id, failed ? 'failed' : count]);

async function accept() {
  await talkTo('elder');
  await choose('I will help you mend the bridge');
}

async function gather(ids: readonly (typeof TIMBER)[number][] = TIMBER) {
  for (const id of ids) {
    await talkTo(id);
    expect(isInWorld(id), id).toBe(false);
  }
}

const liftStones = async (roll: number) => {
  await talkTo('broken_bridge');
  await choose('Lift the stones back into place. (Strength, DC 15)', [d20(roll)]);
};

/** The amulet gives 10 coins, and a lucky chest the other 5. */
async function earnCoins() {
  await talkTo('ranger');
  await choose('I will help you');
  await talkTo('goblin');
  await choose('Try to persuade', [d20(20)]);
  await talkTo('ranger');
  await choose('Here is your amulet');
  game().closeDialogue();
  if (screenShown(game()) === 'ending') game().dismissEnding();
  await talkTo('camp_chest');
  await choose('Open', [
    { sides: 3, value: 1 },
    { sides: 4, value: 4 },
  ]);
  expect(game().rules.player.coins).toBe(15);
}

/** Runs at the far bank for two seconds. */
function reachesFarBank(): boolean {
  game().closeDialogue();
  const { center, across } = BRIDGE;
  const start = { x: center.x - across.x * 3.5, z: center.z - across.z * 3.5 };
  useGameStore.setState({ player: createActorMovement(start) });
  for (let i = 0; i < 150; i += 1) game().movePlayer(across, 1 / 60, true);
  const { x, z } = game().player.position;
  return (x - center.x) * across.x + (z - center.z) * across.z > 3;
}

async function turnIn(approach: string) {
  expect(quest()).toMatchObject({ status: 'ready_to_turn_in', approach });
  expect(journalPage(QUEST)).toMatchObject({
    section: 'active',
    ways: [],
    step: 'Tell the village elder that the bridge can be opened.',
  });
  // The masons wait for the elder's word.
  expect(bridgeShown(game())).toBe('broken');
  expect(reachesFarBank()).toBe(false);
  const { xp } = game().rules.player;
  await talkTo('elder');
  await choose('Open the bridge');
  expect(dialogueText()).toContain('The bridge stands!');
  expect(quest().status).toBe('completed');
  expect(game().rules.player.xp).toBe(xp + 100);
  expect(timber()).toBe(0);
  expect(bridgeShown(game())).toBe('open');
  for (const id of [...TIMBER, 'broken_bridge'] as const) expect(isInWorld(id), id).toBe(false);
  expect(reachesFarBank()).toBe(true);
  expect(journalPage(QUEST)).toMatchObject({ section: 'completed', target: null });
}

beforeEach(() => {
  startAdventure(null);
});

describe('the broken bridge', () => {
  it('is in the journal once the elder has told about it', async () => {
    expect(journalPage(QUEST)).toBeNull();
    await talkTo('elder');
    await choose('Maybe later');
    expect(journalPage(QUEST)).toMatchObject({ section: 'available', ways: [] });
    await accept();
    expect(journalPage(QUEST)?.section).toBe('active');
    expect(ways()).toEqual([
      ['bring_timber', '0/3'],
      ['pay_masons', '0/15'],
      ['lift_stones', null],
    ]);
  });

  it('is mended with timber', async () => {
    await accept();
    await gather(['timber_road', 'timber_ruins']);
    expect(ways()?.[0]).toEqual(['bring_timber', '2/3']);
    await talkTo('elder');
    expect(choiceLabels()).toEqual(['I will be back.']);
    await gather(['timber_bridge']);
    expect(journalPage(QUEST)?.step).toBe('Bring the timber to the village elder.');
    await talkTo('elder');
    await choose('Here are 3 bundles of timber');
    expect(timber()).toBe(0);
    await turnIn('bring_timber');
    expect(journalPage(QUEST)?.approach).toContain('gathered the lost timber');
  });

  it('is mended with coins', async () => {
    await earnCoins();
    await accept();
    await gather(['timber_road']);
    await talkTo('elder');
    await choose('Here are 15 coins');
    expect(game().rules.player.coins).toBe(0);
    await turnIn('pay_masons');
    expect(journalPage(QUEST)?.approach).toContain('paid the masons');
  });

  it('is mended by hand', async () => {
    await accept();
    await liftStones(13);
    await turnIn('lift_stones');
    expect(journalPage(QUEST)?.approach).toContain('with your own hands');
  });

  it.each([
    ['failure', 12],
    ['critical failure', 1],
  ])('stays open after a %s at the stones', async (_, roll) => {
    await accept();
    await liftStones(roll);
    expect(quest()).toMatchObject({ status: 'active', approach: null, closed: ['lift_stones'] });
    expect(ways()?.[2]).toEqual(['lift_stones', 'failed']);
    await talkTo('broken_bridge');
    expect(choiceLabels()).toEqual(['Step back.']);
    await talkTo('elder');
    expect(dialogueText()).toContain('No shame in that');
    await gather();
    await talkTo('elder');
    await choose('Here are 3 bundles of timber');
    await turnIn('bring_timber');
  });

  it('can be solved before the elder has asked', async () => {
    await gather(['timber_bridge']);
    await liftStones(20);
    expect(quest().status).toBe('available');
    // The timber that is left is of no use to anybody now.
    expect(isInWorld('timber_road')).toBe(false);
    await talkTo('elder');
    await choose('It was me');
    await turnIn('lift_stones');
  });

  it('goes on after the page is closed in the middle, and stays mended', async () => {
    await accept();
    await liftStones(2);
    await gather(['timber_ruins', 'timber_road']);
    reload();
    expect(ways()).toEqual([
      ['bring_timber', '2/3'],
      ['pay_masons', '0/15'],
      ['lift_stones', 'failed'],
    ]);
    expect(isInWorld('timber_ruins')).toBe(false);
    await gather(['timber_bridge']);
    await talkTo('elder');
    await choose('Here are 3 bundles of timber');
    reload();
    await turnIn('bring_timber');
    reload();
    expect(bridgeShown(game())).toBe('open');
    expect(reachesFarBank()).toBe(true);
  });

  it('is news in the village', async () => {
    for (const id of ['innkeeper', 'blacksmith', 'fisherman'] as const) {
      await talkTo(id);
      expect(dialogueText(), id).not.toMatch(/stands again|mended/);
    }
    await accept();
    await liftStones(20);
    await turnIn('lift_stones');
    for (const id of ['innkeeper', 'blacksmith', 'fisherman'] as const) {
      await talkTo(id);
      expect(dialogueText(), id).toMatch(/stands again|mended/);
    }
  });
});
