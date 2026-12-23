import { beforeEach, describe, expect, it } from 'vitest';
import { countItem, isActionAllowed, questState } from '@tiny-realms/engine';
import {
  choiceLabels,
  choose,
  d20,
  d6,
  dialogueText,
  game,
  isInWorld,
  journalPage,
  readOn,
  recruitMira,
  reload,
  startAdventure,
  talkTo,
} from './harness';

/** The lights over the fen from Mira's request to her thanks, in every way there is, without AI. */
const QUEST = 'fen_lights';
const COMFORT = 'Stay with the ghost and comfort it. (Charisma, DC 13)';
/** A critical hit for 14; the ghost has 20 HP. */
const HIT = [d20(20), d6(6), d6(6)];
const MISS = d20(2);

const quest = () => questState(game().rules, QUEST);
const medallions = () => countItem(game().rules.player.inventory, 'medallion');
const failedWays = () => journalPage(QUEST)?.ways.flatMap(({ id, failed }) => (failed ? [id] : []));

/** Mira has to be back at the inn first; the tree is the shortest way. */
async function freeMira() {
  await talkTo('fallen_trunk');
  await choose('Heave the tree up', [d20(20)]);
  await talkTo('innkeeper');
  await choose('Mira is free');
  await talkTo('innkeeper');
  await choose('Mira is safe');
}

async function accept() {
  await talkTo('mira');
  await choose('I will look into the lights');
}

async function turnIn(approach: string, thanks: string) {
  expect(quest()).toMatchObject({ status: 'ready_to_turn_in', approach });
  for (const id of ['fen_ghost', 'ghost_grave', 'ghost_medallion'] as const) {
    expect(isInWorld(id), id).toBe(false);
  }
  const { xp, coins } = game().rules.player;
  await talkTo('mira');
  expect(dialogueText()).toContain(thanks);
  await choose('The ghost is at rest');
  expect(quest().status).toBe('completed');
  expect(game().rules.player).toMatchObject({ xp: xp + 125, coins: coins + 15 });
  expect(medallions()).toBe(0);
  await talkTo('mira');
  expect(choiceLabels()).toEqual(['Come with me, Mira.', 'Farewell.']);
  expect(journalPage(QUEST)).toMatchObject({ section: 'completed', target: null });
}

beforeEach(() => {
  startAdventure(null);
});

describe('before Mira is back', () => {
  it('has a ghost that nobody can help, and the medallion can already be found', async () => {
    await talkTo('fen_ghost');
    expect(dialogueText()).toContain('looks right through you');
    expect(choiceLabels()).toEqual(['Leave it alone.']);
    await talkTo('ghost_medallion');
    expect(medallions()).toBe(1);
    await talkTo('ghost_grave');
    expect(choiceLabels()).toEqual(['Step back.']);
    expect(journalPage(QUEST)).toBeNull();
    await freeMira();
    await accept();
    await talkTo('ghost_grave');
    await choose('Bury the medallion');
    await turnIn('bury_medallion', 'its medallion');
  });
});

describe('the lights over the fen', () => {
  beforeEach(freeMira);

  it('are in the journal once Mira has told about them', async () => {
    expect(journalPage(QUEST)).toBeNull();
    await accept();
    expect(journalPage(QUEST)).toMatchObject({
      section: 'active',
      target: { name: 'The graveyard in Gloomfen' },
    });
    expect(journalPage(QUEST)?.ways.map(({ id, count }) => [id, count])).toEqual([
      ['comfort_ghost', null],
      ['bury_medallion', '0/1'],
      ['fight_ghost', null],
    ]);
  });

  it('go out when the ghost is comforted', async () => {
    await accept();
    await talkTo('fen_ghost');
    expect(choiceLabels()).toEqual([COMFORT, 'Attack the ghost.', 'Back away.']);
    // Charisma +1.
    await choose(COMFORT, [d20(12)]);
    expect(dialogueText()).toContain('You listened');
    const attack = { type: 'start_combat', encounterId: 'fen_ghost' } as const;
    expect(isActionAllowed(game().rules, attack)).toBe(false);
    reload();
    await turnIn('comfort_ghost', 'just listened');
  });

  it('go out when the medallion is buried', async () => {
    await accept();
    await talkTo('ghost_grave');
    expect(choiceLabels()).toEqual(['Step back.']);
    await talkTo('ghost_medallion');
    expect(isInWorld('ghost_medallion')).toBe(false);
    expect(journalPage(QUEST)?.target?.name).toBe('The nameless grave');
    reload();
    expect(medallions()).toBe(1);
    await talkTo('fen_ghost');
    expect(dialogueText()).toContain('You carry it');
    await talkTo('ghost_grave');
    await choose('Bury the medallion');
    expect(medallions()).toBe(0);
    expect(dialogueText()).toContain('I can sleep now');
    await turnIn('bury_medallion', 'its medallion');
  });

  it('go out when the ghost is beaten, which gives no XP of its own', async () => {
    await accept();
    const { xp } = game().rules.player;
    await talkTo('fen_ghost');
    await choose('Attack the ghost');
    await choose('Attack', [...HIT, MISS]);
    await choose('Attack', HIT);
    expect(game().combatResult).toBe('victory');
    await choose('Continue');
    expect(game().rules.player.xp).toBe(xp);
    await turnIn('fight_ghost', 'You fought it?');
  });

  it('can still be put out when the words fail, and what is left in the bag goes', async () => {
    await accept();
    await talkTo('ghost_medallion');
    await talkTo('fen_ghost');
    await choose(COMFORT, [d20(1)]);
    // Clumsy words anger nobody.
    expect(game().rules.combat).toBeNull();
    expect(failedWays()).toEqual(['comfort_ghost']);
    await talkTo('fen_ghost');
    expect(choiceLabels()).toEqual(['Attack the ghost.', 'Back away.']);
    await choose('Attack the ghost');
    await choose('Attack', [...HIT, MISS]);
    await choose('Attack', HIT);
    await choose('Continue');
    expect(medallions()).toBe(1);
    await turnIn('fight_ghost', 'You fought it?');
  });

  it('can be put out before Mira has asked', async () => {
    await talkTo('fen_ghost');
    await choose(COMFORT, [d20(20)]);
    expect(quest().status).toBe('available');
    await talkTo('mira');
    await choose('There was a ghost');
    await turnIn('comfort_ghost', 'just listened');
  });
});

describe('the ghost with Mira', () => {
  it('is easier to comfort, and she hears of it wherever the hero is', async () => {
    await recruitMira();
    game().closeDialogue();
    game().talkToCompanion();
    await readOn();
    await choose('I will look into the lights');
    await talkTo('fen_ghost');
    expect(dialogueText()).toContain('It is only lonely');
    await choose('Stay with the ghost and comfort it. (Charisma, DC 10)', [d20(9)]);
    expect(quest()).toMatchObject({ status: 'ready_to_turn_in', approach: 'comfort_ghost' });
    game().closeDialogue();
    game().talkToCompanion();
    await readOn();
    await choose('The ghost is at rest');
    expect(quest().status).toBe('completed');
  });
});
