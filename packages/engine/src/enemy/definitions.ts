import { ROAMING_ENEMY_XP } from '../game/config';
import type { EncounterCatalog, EncounterDefinition, EnemyDefinition, EnemyKind } from './types';

export const MAX_ENEMIES_IN_ENCOUNTER = 3;

/** A free-roaming enemy: hostile from the start and worth XP. */
const roaming = (id: string, kind: EnemyKind): EnemyDefinition => ({
  id,
  kind,
  xp: ROAMING_ENEMY_XP,
  disposition: 'hostile',
  items: [],
});

const encounter = (
  id: string,
  ...enemies: EncounterDefinition['enemies']
): EncounterDefinition => ({ id, enemies });

const LIST: readonly EncounterDefinition[] = [
  // The goblin of the lost amulet (GDD 3.3): it can be talked to, robbed or fought.
  encounter('goblin', {
    id: 'goblin',
    kind: 'goblin',
    xp: 0,
    disposition: 'neutral',
    items: ['ranger_amulet'],
  }),
  // Mirror Lake.
  encounter('lake_crabs', roaming('lake_crab_1', 'crab'), roaming('lake_crab_2', 'crab')),
  // Gloomfen.
  encounter(
    'fen_mushrooms',
    roaming('fen_mushroom_1', 'mushroom'),
    roaming('fen_mushroom_2', 'mushroom'),
  ),
  encounter(
    'fen_bats',
    roaming('fen_bat_1', 'bat'),
    roaming('fen_bat_2', 'bat'),
    roaming('fen_bat_3', 'bat'),
  ),
  // Greyridge: the woods before the canyon, and the side chamber of the mine.
  encounter(
    'ridge_bats',
    roaming('ridge_skull', 'skull'),
    roaming('ridge_bat_1', 'bat'),
    roaming('ridge_bat_2', 'bat'),
  ),
  encounter(
    'mine_skulls',
    roaming('mine_skull_1', 'skull'),
    roaming('mine_skull_2', 'skull'),
    roaming('mine_bat', 'bat'),
  ),
];

/** Every encounter of the world. A new one needs its place and looks in the web app. */
export const ENCOUNTERS: EncounterCatalog = Object.fromEntries(
  LIST.map((definition) => [definition.id, definition]),
);
