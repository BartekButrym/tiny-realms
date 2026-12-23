import { beforeEach, describe, expect, it } from 'vitest';
import { hasEnemyLeft, questState } from '@tiny-realms/engine';
import { screenShown } from '../../apps/web/src/store/gameStore';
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

/** The finale from the blacksmith's request to the ending screen, in every way, without AI. */
const QUEST = 'silent_mine';
const KICK = 'Kick out the cracked prop, quick and quiet. (Dexterity, DC 15)';
const KILL = [d20(20), d6(6), d6(6)];
const MISS = d20(2);

const quest = () => questState(game().rules, QUEST);
const failedWays = () => journalPage(QUEST)?.ways.flatMap(({ id, failed }) => (failed ? [id] : []));

async function openBridge() {
  await talkTo('broken_bridge');
  await choose('Lift the stones', [d20(20)]);
  await talkTo('elder');
  await choose('It was me');
  await talkTo('elder');
  await choose('Open the bridge');
  game().closeDialogue();
}

async function accept() {
  await talkTo('blacksmith');
  await choose('I will see what is in the mine');
}

async function winFight() {
  await choose('Attack the cyclops', [...KILL, MISS, MISS]);
  await choose('Attack skull 1', [...KILL, MISS]);
  await choose('Attack skull 2', KILL);
  expect(game().combatResult).toBe('victory');
  await choose('Continue');
}

async function turnIn(approach: string, thanks: string) {
  expect(quest()).toMatchObject({ status: 'ready_to_turn_in', approach });
  expect(isInWorld('silent_mine')).toBe(false);
  expect(isInWorld('mine_shaft')).toBe(false);
  expect(hasEnemyLeft(game().rules, 'mine_skull_1')).toBe(false);
  const { xp, coins } = game().rules.player;
  await talkTo('blacksmith');
  expect(dialogueText()).toContain(thanks);
  await choose('It is over');
  expect(quest().status).toBe('completed');
  expect(game().rules.player).toMatchObject({ xp: xp + 250, coins: coins + 30 });
  // The rest of the monsters go with it, and the story ends, after the blacksmith's last words.
  expect(hasEnemyLeft(game().rules, 'mine_skull_1')).toBe(true);
  expect(dialogueText()).toContain('Hammers!');
  expect(screenShown(game())).toBeNull();
  game().closeDialogue();
  expect(screenShown(game())).toBe('ending');
  // The hero can go on playing, also after a reload.
  game().chooseOption(0);
  expect(screenShown(game())).toBeNull();
  reload();
  expect(screenShown(game())).toBeNull();
  expect(journalPage(QUEST)).toMatchObject({ section: 'completed', target: null });
}

beforeEach(async () => {
  startAdventure(null);
});

describe('the silent mine', () => {
  it('waits until the bridge is open', async () => {
    await talkTo('blacksmith');
    expect(choiceLabels()).toEqual(['Farewell.']);
    expect(journalPage(QUEST)).toBeNull();
    await openBridge();
    await talkTo('blacksmith');
    expect(choiceLabels()).toEqual(['I will see what is in the mine.', 'Maybe later.']);
    await choose('I will see');
    expect(journalPage(QUEST)).toMatchObject({
      section: 'active',
      target: { name: 'The end of the mine in Greyridge' },
    });
    expect(journalPage(QUEST)?.ways.map(({ id }) => id)).toEqual([
      'collapse_shaft',
      'fight_cyclops',
    ]);
  });

  it('is solved by bringing down the shaft', async () => {
    await openBridge();
    await accept();
    await talkTo('mine_shaft');
    expect(choiceLabels()).toEqual([KICK, 'Step back.']);
    // Dexterity +2.
    await choose(KICK, [d20(13)]);
    expect(game().rules.combat).toBeNull();
    expect(dialogueText()).toContain('the mountain groans');
    reload();
    await turnIn('collapse_shaft', 'The whole ridge shook');
  });

  it('is solved by a fight, which gives no XP of its own', async () => {
    await openBridge();
    await accept();
    const { xp } = game().rules.player;
    await talkTo('silent_mine');
    expect(choiceLabels()).toEqual(['Attack the cyclops.', 'Back away.']);
    await choose('Attack the cyclops');
    expect(Object.keys(game().stances)).toHaveLength(3);
    await winFight();
    expect(game().rules.player.xp).toBe(xp);
    await turnIn('fight_cyclops', 'dents in your armour');
  });

  it('turns into a fight when the prop cracks too early, and can still be won', async () => {
    await openBridge();
    await accept();
    await talkTo('mine_shaft');
    await choose(KICK, [d20(12)]);
    expect(game().combatNote.join(' ')).toContain('The prop cracks too early');
    await choose('Flee', [d20(19)]);
    await choose('Continue');
    expect(failedWays()).toEqual(['collapse_shaft']);
    await talkTo('mine_shaft');
    expect(choiceLabels()).toEqual(['Step back.']);
    await talkTo('silent_mine');
    await choose('Attack the cyclops');
    await winFight();
    await turnIn('fight_cyclops', 'dents in your armour');
  });

  it('can be solved before the blacksmith has asked', async () => {
    await openBridge();
    await talkTo('mine_shaft');
    await choose(KICK, [d20(20)]);
    expect(quest().status).toBe('available');
    await talkTo('blacksmith');
    await choose('It was me');
    await turnIn('collapse_shaft', 'The whole ridge shook');
  });
});

describe('the silent mine with Mira', () => {
  const TREAT = 'Let Mira treat its wound.';

  beforeEach(async () => {
    await recruitMira();
    await openBridge();
    await accept();
  });

  it('is solved by treating the wound of the cyclops', async () => {
    expect(journalPage(QUEST)?.ways.map(({ id }) => id)).toEqual([
      'collapse_shaft',
      'treat_wound',
      'fight_cyclops',
    ]);
    await talkTo('silent_mine');
    expect(choiceLabels()).toEqual([TREAT, 'Attack the cyclops.', 'Back away.']);
    await choose(TREAT);
    expect(game().rules.combat).toBeNull();
    expect(dialogueText()).toContain('pulls the pick out');
    reload();
    await turnIn('treat_wound', 'a sore leg');
  });

  it('has her help at the shaft, and no treatment after it went wrong', async () => {
    await talkTo('mine_shaft');
    await choose('Kick out the cracked prop, quick and quiet. (Dexterity, DC 15, Mira +2)', [
      d20(10),
    ]);
    expect(game().rules.combat?.party).toEqual(['player', 'mira']);
    await choose('Flee', [d20(19)]);
    await choose('Continue');
    expect(failedWays()).toEqual(['collapse_shaft', 'treat_wound']);
    await talkTo('silent_mine');
    expect(choiceLabels()).toEqual(['Attack the cyclops.', 'Back away.']);
  });

  it('cannot treat it from the inn', async () => {
    game().closeDialogue();
    game().talkToCompanion();
    await readOn();
    await choose('Wait for me at the inn.');
    await talkTo('silent_mine');
    expect(choiceLabels()).toEqual(['Attack the cyclops.', 'Back away.']);
  });
});
