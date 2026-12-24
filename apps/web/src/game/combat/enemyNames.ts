import type { EnemyId } from '@tiny-realms/engine';

/**
 * What the enemies are called: made-up names, spelled the same in every language. Polish declines
 * them by their ending (`i18n/pl/enemies.ts`), so each ends in a consonant or in "a". The ghost has
 * none here: it has forgotten its name, and only says it once its medallion is buried.
 */
export const ENEMY_NAMES: Readonly<Record<EnemyId, string>> = {
  goblin: 'Snibrik',
  // Mirror Lake: in the woods, and at the fisherman's crates.
  lake_crab_1: 'Klakmor',
  lake_crab_2: 'Skorpin',
  pier_crab_1: 'Kradnok',
  pier_crab_2: 'Klapidor',
  // Gloomfen: between the pools, on Mira's island, and behind the graveyard.
  fen_mushroom_1: 'Sporgul',
  fen_mushroom_2: 'Mulgrib',
  island_mushroom_1: 'Toksmar',
  island_mushroom_2: 'Kapelun',
  fen_bat_1: 'Nokril',
  fen_bat_2: 'Zifrik',
  fen_bat_3: 'Skrimla',
  // Greyridge: before the canyon, in the side chamber of the mine, and at its end.
  ridge_skull: 'Kostrag',
  ridge_bat_1: 'Esprik',
  ridge_bat_2: 'Kirrap',
  mine_skull_1: 'Ossmar',
  mine_skull_2: 'Grimkost',
  mine_bat: 'Mrokil',
  mine_cyclops: 'Ombrug',
  arena_skull_1: 'Kranok',
  arena_skull_2: 'Dentrag',
};
