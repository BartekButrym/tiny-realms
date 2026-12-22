import type { QuestCatalog, QuestId } from '../types';
import { BROKEN_BRIDGE } from './brokenBridge';
import { LOST_AMULET } from './lostAmulet';

export { BRIDGE_OPEN } from './brokenBridge';

/** Every quest of the game, in the order the journal lists them. */
export const QUESTS: QuestCatalog = {
  [LOST_AMULET.id]: LOST_AMULET,
  [BROKEN_BRIDGE.id]: BROKEN_BRIDGE,
};

/** The quest that ends the story with the ending screen (stage 14 moves it to `silent_mine`). */
export const FINAL_QUEST: QuestId = LOST_AMULET.id;
