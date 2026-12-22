import type { QuestCatalog, QuestId } from '../types';
import { LOST_AMULET } from './lostAmulet';

/** Every quest of the game, in the order the journal lists them. */
export const QUESTS: QuestCatalog = {
  [LOST_AMULET.id]: LOST_AMULET,
};

/** The quest that ends the story with the ending screen (stage 14 moves it to `silent_mine`). */
export const FINAL_QUEST: QuestId = LOST_AMULET.id;
