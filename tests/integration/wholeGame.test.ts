import { describe, expect, it } from 'vitest';
import { QUESTS, questState, type ScriptedRoll } from '@tiny-realms/engine';
import { GM_LIMITS, GM_NPC_IDS } from '@tiny-realms/shared';
import { createGameMasterClient } from '../../apps/web/src/api/gameMaster';
import type { InteractableId } from '../../apps/web/src/game/interactables';
import { screenShown, useGameStore } from '../../apps/web/src/store/gameStore';
import {
  choose,
  d20,
  game,
  readOn,
  startAdventure,
  talkTo,
  type Backend,
  type LiveModel,
} from './harness';

/**
 * The whole game, all six quests in one go, talking to every character: with a model that plays
 * along, with one that never helps, without any, and without a backend.
 */

/** A reply by what it does for the AI (its key) and by what it says in the static conversation. */
type Reply = readonly [key: string, label: string];
type Pick = (reply: Reply, rolls?: readonly ScriptedRoll[]) => Promise<void>;

async function playThrough(pick: Pick) {
  const way = (quest: string, approach: string) => `attempt_approach:${quest}:${approach}`;
  const talk = async (id: InteractableId, reply: Reply, rolls: readonly ScriptedRoll[] = []) => {
    await talkTo(id);
    await pick(reply, rolls);
  };

  await talk('ranger', ['accept_quest:lost_amulet', 'I will help you']);
  await talk('goblin', [way('lost_amulet', 'persuade_goblin'), 'Try to persuade'], [d20(20)]);
  await talk('ranger', ['turn_in_quest:lost_amulet', 'Here is your amulet']);

  await talk('innkeeper', ['accept_quest:lost_healer', 'I will look for Mira']);
  await talkTo('fallen_trunk');
  await choose('Heave the tree up', [d20(20)]);
  await talk('mira_trapped', ['end_dialogue', 'See you at the inn']);
  await talk('innkeeper', ['turn_in_quest:lost_healer', 'Mira is safe']);
  await talk('mira', ['recruit_companion', 'Come with me']);

  await talk('elder', ['accept_quest:broken_bridge', 'I will help you mend']);
  for (const id of ['timber_bridge', 'timber_ruins', 'timber_road'] as const) await talkTo(id);
  await talk('elder', [way('broken_bridge', 'bring_timber'), 'Here are 3 bundles']);
  await talk('elder', ['turn_in_quest:broken_bridge', 'Open the bridge']);

  await talk('fisherman', ['accept_quest:crab_trouble', 'I will get rid']);
  await talkTo('pier_crabs');
  await choose('Lure them', [d20(20)]);
  await talk('fisherman', ['turn_in_quest:crab_trouble', 'Your bait is safe']);

  const talkToMira = async (reply: Reply) => {
    game().closeDialogue();
    game().talkToCompanion();
    await readOn();
    await pick(reply);
  };
  await talkToMira(['accept_quest:fen_lights', 'I will look into']);
  await talk('fen_ghost', [way('fen_lights', 'comfort_ghost'), 'Stay with the ghost'], [d20(20)]);
  await talkToMira(['turn_in_quest:fen_lights', 'The ghost is at rest']);

  await talk('blacksmith', ['accept_quest:silent_mine', 'I will see what']);
  await talkTo('silent_mine');
  await choose('Let Mira treat its wound');
  await talk('blacksmith', ['turn_in_quest:silent_mine', 'It is over']);

  for (const id of Object.keys(QUESTS)) {
    expect(questState(game().rules, id).status, id).toBe('completed');
  }
  // What the engine gives for them, whatever anybody said: 800 XP and 65 coins.
  expect(game().rules.player).toMatchObject({ xp: 800, coins: 65 });
  game().closeDialogue();
  expect(screenShown(game())).toBe('ending');
}

const byKey: Pick = ([key], rolls) => choose(key, rolls);
const byLabel: Pick = ([, label], rolls) => choose(label, rolls);
const spoken = ({ requests }: Backend) => [...new Set(requests.map(({ npcId }) => npcId))].sort();
const everybody = [...GM_NPC_IDS].sort();

/** Offers every action it is allowed, under its key, in the voice it was asked for. */
const playsAlong: LiveModel = async ({ system, prompt }) => {
  const speaker = /speaker "(\w+)"/.exec(system)?.[1];
  const keys = [...prompt.matchAll(/^- (\w+(?::\w+)*) = /gm)].map(([, key]) => key);
  return {
    speaker,
    narration: `So says the ${speaker}.`,
    emotion: 'neutral',
    options: [...keys.slice(0, GM_LIMITS.options - 1), 'end_dialogue'].map((key) => ({
      label: key,
      action: key,
    })),
    proposedCheck: null,
  };
};

describe('the whole game', () => {
  it('can be played with every character voiced by the AI', async () => {
    const backend = startAdventure(playsAlong);
    await playThrough(byKey);
    expect(spoken(backend)).toEqual(everybody);
    expect(backend.modelCalls()).toBe(backend.requests.length);
  });

  it('can be played with GAME_MASTER_PROVIDER=none', async () => {
    const backend = startAdventure(null);
    await playThrough(byLabel);
    expect(spoken(backend)).toEqual(everybody);
    expect(backend.modelCalls()).toBe(0);
  });

  it('can be played with a model that always fails', async () => {
    const backend = startAdventure(() => Promise.reject(new Error('529 overloaded')));
    await playThrough(byLabel);
    expect(backend.modelCalls()).toBe(backend.requests.length);
  });

  it('can be played without a backend', async () => {
    startAdventure(null);
    const offline = () => Promise.reject(new TypeError('Failed to fetch'));
    useGameStore.setState({ gameMaster: createGameMasterClient(offline) });
    await playThrough(byLabel);
  });
});
