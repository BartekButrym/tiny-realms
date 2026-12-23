import type { GameMasterNpcId } from '@tiny-realms/shared';

/**
 * Who the characters are. This never comes from the browser, which only sends an id. Anything that
 * depends on how far the hero is belongs to the facts of a turn (`world.ts`), not here: a profile
 * is in every prompt, also before the hero has heard of a quest.
 */
export type NpcProfile = {
  readonly name: string;
  readonly voice: string;
  readonly knowledge: string;
  readonly limits: string;
};

export const NPC_PROFILES: Readonly<Record<GameMasterNpcId, NpcProfile>> = {
  ranger: {
    name: 'the ranger',
    voice: 'A tired, kind forest warden who talks plainly and warmly.',
    knowledge:
      'Sits by the campfire of the camp in the Forgotten Forest. Lost a family amulet near the old ruins during a patrol. Knows the forest and its paths.',
    limits: 'Stays at the camp. Does not know where exactly the amulet is or who has it.',
  },
  goblin: {
    name: 'the goblin',
    voice: 'Small, greedy, cowardly and boastful. Speaks in short, broken, excitable sentences.',
    knowledge:
      'Lives in the old ruins and calls them its own. Found a shiny amulet there and hides it, as long as the hero has not got it.',
    limits:
      'Never hands the amulet over in talk: only the action for it can do that. Knows nothing of the world outside the ruins.',
  },
};
