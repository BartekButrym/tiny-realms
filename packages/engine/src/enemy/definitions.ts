import { ROAMING_ENEMY_XP } from '../game/config';
import { CRABS_GONE, GHOST_AT_REST, MINE_FREE, MINE_OPEN, MIRA_FREE } from '../quest/flags';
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

/** An enemy of a quest: the quest gives the XP. */
const questEnemy = (id: string, kind: EnemyKind): EnemyDefinition => ({
  ...roaming(id, kind),
  xp: 0,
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
  // Crab trouble: they are at the fisherman's crates by the pier.
  {
    ...encounter(
      'pier_crabs',
      questEnemy('pier_crab_1', 'crab'),
      questEnemy('pier_crab_2', 'crab'),
    ),
    leavesWith: CRABS_GONE,
  },
  // Gloomfen.
  // The lost healer: they stand on the only way to Mira's island.
  {
    ...encounter(
      'island_mushrooms',
      questEnemy('island_mushroom_1', 'mushroom'),
      questEnemy('island_mushroom_2', 'mushroom'),
    ),
    leavesWith: MIRA_FREE,
  },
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
  // Fen lights: it haunts the graveyard.
  { ...encounter('fen_ghost', questEnemy('fen_ghost', 'ghost')), leavesWith: GHOST_AT_REST },
  // Greyridge: the woods before the canyon, and the side chamber of the mine.
  encounter(
    'ridge_bats',
    roaming('ridge_skull', 'skull'),
    roaming('ridge_bat_1', 'bat'),
    roaming('ridge_bat_2', 'bat'),
  ),
  {
    ...encounter(
      'mine_skulls',
      roaming('mine_skull_1', 'skull'),
      roaming('mine_skull_2', 'skull'),
      roaming('mine_bat', 'bat'),
    ),
    leavesWith: MINE_OPEN,
  },
  // The silent mine: they hold the arena at the end of it.
  {
    ...encounter(
      'silent_mine',
      // In pain rather than angry, until it is attacked or startled: Mira may come near.
      { ...questEnemy('mine_cyclops', 'cyclops'), disposition: 'neutral' },
      questEnemy('arena_skull_1', 'skull'),
      questEnemy('arena_skull_2', 'skull'),
    ),
    leavesWith: MINE_FREE,
  },
];

/** Every encounter of the world. A new one needs its place and looks in the web app. */
export const ENCOUNTERS: EncounterCatalog = Object.fromEntries(
  LIST.map((definition) => [definition.id, definition]),
);
