import { beforeEach, describe, expect, it } from 'vitest';
import { isActionAllowed, questState } from '@tiny-realms/engine';
import { ISLAND_LANDING, ISLAND_NECK } from '../../apps/web/src/game/world/gloomfen';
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

/** The lost healer from the offer to Mira at the inn, in every way there is, without AI. */
const QUEST = 'lost_healer';
const SNEAK = 'Sneak past the mushrooms. (Dexterity, DC 13)';
const HEAVE = 'Heave the tree up and let it crash down. (Strength, DC 13)';
/** A critical hit for 14: enough for any mushroom. */
const KILL = [d20(20), d6(6), d6(6)];
const MISS = d20(2);

const quest = () => questState(game().rules, QUEST);
const failedWays = () => journalPage(QUEST)?.ways.flatMap(({ id, failed }) => (failed ? [id] : []));

async function accept() {
  await talkTo('innkeeper');
  await choose('I will look for Mira');
}

async function winFight() {
  await choose('Attack poisonous mushroom 1', [...KILL, MISS]);
  await choose('Attack poisonous mushroom 2', KILL);
  expect(game().combatResult).toBe('victory');
  await choose('Continue');
}

/** Mira stays on her island until the innkeeper knows; from then on she is at the inn. */
async function turnIn(approach: string) {
  expect(quest()).toMatchObject({ status: 'ready_to_turn_in', approach });
  expect(isInWorld('island_mushrooms')).toBe(false);
  expect(isInWorld('fallen_trunk')).toBe(false);
  expect(isInWorld('mira')).toBe(false);
  await talkTo('mira_trapped');
  expect(dialogueText()).toContain('tell the innkeeper');
  const { xp, coins } = game().rules.player;
  await talkTo('innkeeper');
  await choose('Mira is safe');
  expect(quest().status).toBe('completed');
  expect(game().rules.player).toMatchObject({ xp: xp + 150, coins });
  expect(isInWorld('mira_trapped')).toBe(false);
  await talkTo('mira');
  expect(dialogueText()).toContain('dry bed');
  // And she has a quest of her own.
  expect(choiceLabels()).toEqual([
    'I will look into the lights.',
    'Come with me, Mira.',
    'Maybe later.',
  ]);
  expect(journalPage(QUEST)).toMatchObject({ section: 'completed', target: null });
}

beforeEach(() => {
  startAdventure(null);
});

describe('the lost healer', () => {
  it('is in the journal once the innkeeper has told about it', async () => {
    expect(journalPage(QUEST)).toBeNull();
    await accept();
    expect(journalPage(QUEST)).toMatchObject({
      section: 'active',
      target: { name: 'The island in Gloomfen' },
    });
    expect(journalPage(QUEST)?.ways.map(({ id }) => id)).toEqual([
      'sneak_past',
      'heave_trunk',
      'fight_mushrooms',
    ]);
  });

  it('is solved by sneaking past the mushrooms', async () => {
    await accept();
    await talkTo('island_mushrooms');
    expect(choiceLabels()).toEqual([SNEAK, 'Attack the mushrooms.', 'Back away.']);
    await choose(SNEAK, [d20(11)]);
    expect(dialogueText()).toContain('without a sound');
    expect(game().rules.combat).toBeNull();
    const attack = { type: 'start_combat', encounterId: 'island_mushrooms' } as const;
    expect(isActionAllowed(game().rules, attack)).toBe(false);
    reload();
    await turnIn('sneak_past');
  });

  it('is solved with the fallen tree', async () => {
    await accept();
    await talkTo('fallen_trunk');
    expect(choiceLabels()).toEqual([HEAVE, 'Step back.']);
    await choose(HEAVE, [d20(11)]);
    expect(dialogueText()).toContain('The whole island jumps');
    await turnIn('heave_trunk');
  });

  it('is solved by a fight, which gives no XP of its own', async () => {
    await accept();
    await talkTo('island_mushrooms');
    await choose('Attack the mushrooms');
    expect(Object.keys(game().stances)).toHaveLength(2);
    await winFight();
    expect(game().rules.player.xp).toBe(0);
    await turnIn('fight_mushrooms');
  });

  it('turns into a fight when the hero is noticed, and leaves the other ways', async () => {
    await accept();
    await talkTo('island_mushrooms');
    await choose(SNEAK, [d20(10)]);
    expect(game().combatNote.join(' ')).toContain('A twig snaps');
    await choose('Flee', [d20(19)]);
    await choose('Continue');
    expect(failedWays()).toEqual(['sneak_past']);
    await talkTo('island_mushrooms');
    expect(choiceLabels()).toEqual(['Attack the mushrooms.', 'Back away.']);
    await talkTo('fallen_trunk');
    await choose(HEAVE, [d20(18)]);
    await turnIn('heave_trunk');
  });

  it('can still be won when every check has failed', async () => {
    await accept();
    await talkTo('fallen_trunk');
    await choose(HEAVE, [d20(1)]);
    // Too heavy a tree harms nobody.
    expect(game().rules.combat).toBeNull();
    await talkTo('fallen_trunk');
    expect(choiceLabels()).toEqual(['Step back.']);
    await talkTo('island_mushrooms');
    await choose(SNEAK, [d20(1)]);
    expect(failedWays()).toEqual(['sneak_past', 'heave_trunk']);
    await winFight();
    await turnIn('fight_mushrooms');
  });

  it('can be solved before the innkeeper has asked', async () => {
    await talkTo('fallen_trunk');
    await choose(HEAVE, [d20(20)]);
    expect(quest().status).toBe('available');
    await talkTo('innkeeper');
    await choose('Mira is free');
    await turnIn('heave_trunk');
  });

  it('does not lock in a hero whose save is from the island', () => {
    useGameStore.setState({
      player: { position: ISLAND_LANDING, facing: 0, moving: false, sprinting: false },
    });
    reload();
    const { position } = game().player;
    expect(Math.hypot(position.x - ISLAND_NECK.x, position.z - ISLAND_NECK.z)).toBeLessThan(0.3);
  });
});
