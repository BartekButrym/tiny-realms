import type { QuestCatalog, QuestId } from '../types';
import { BROKEN_BRIDGE } from './brokenBridge';
import { CRAB_TROUBLE } from './crabTrouble';
import { FEN_LIGHTS } from './fenLights';
import { LOST_AMULET } from './lostAmulet';
import { LOST_HEALER } from './lostHealer';
import { SILENT_MINE } from './silentMine';

export * from '../flags';

/** Every quest of the game, in the order the journal lists them. */
export const QUESTS: QuestCatalog = {
  [LOST_AMULET.id]: LOST_AMULET,
  [BROKEN_BRIDGE.id]: BROKEN_BRIDGE,
  [CRAB_TROUBLE.id]: CRAB_TROUBLE,
  [LOST_HEALER.id]: LOST_HEALER,
  [FEN_LIGHTS.id]: FEN_LIGHTS,
  [SILENT_MINE.id]: SILENT_MINE,
};

/** The quest that ends the story with the ending screen. */
export const FINAL_QUEST: QuestId = SILENT_MINE.id;
