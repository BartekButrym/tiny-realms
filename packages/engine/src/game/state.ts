import { createCompanion } from '../companion/companion';
import type { Combatant } from '../combat/combat';
import { playerAttackModifiers } from '../combat/combat';
import { ENCOUNTERS } from '../enemy/definitions';
import { createEnemies } from '../enemy/enemies';
import type { EncounterCatalog } from '../enemy/types';
import { createHitPoints, isDefeated } from '../hp/hp';
import { QUESTS } from '../quest/definitions';
import { createQuestLog } from '../quest/progress';
import type { QuestCatalog } from '../quest/types';
import { maxHitPoints } from '../progression/progression';
import { armorClass, type Stats } from '../stats/stats';
import { PLAYER_START_STATS } from './config';
import type { GameState } from './types';

/** The hero's id in a fight and in events. */
export const HERO_ID = 'player';

/** A fresh adventure: full HP, empty bag, closed chest, every enemy where it belongs. */
export function createInitialGameState(
  stats: Stats = PLAYER_START_STATS,
  quests: QuestCatalog = QUESTS,
  encounters: EncounterCatalog = ENCOUNTERS,
): GameState {
  return {
    player: {
      hp: createHitPoints(maxHitPoints(stats, 1)),
      stats,
      xp: 0,
      level: 1,
      unspentPoints: 0,
      inventory: [],
      coins: 0,
    },
    companion: createCompanion(),
    enemies: createEnemies(encounters),
    ...createQuestLog(quests),
    chest: { opened: false },
    restPlace: 'camp',
    combat: null,
  };
}

/** The hero lost a fight and has not woken up yet. */
export function isHeroFallen(state: GameState): boolean {
  return isDefeated(state.player.hp);
}

/** A fight is on; a lost one is over, although it stays in the state until the hero wakes up. */
export function isInCombat(state: GameState): boolean {
  return state.combat !== null && !isHeroFallen(state);
}

/** The hero's combat profile: AC from Dexterity, attack and damage from Strength. */
export function playerCombatant(state: GameState): Combatant {
  const { stats, hp } = state.player;
  return {
    id: HERO_ID,
    hp,
    armorClass: armorClass(stats),
    attackModifiers: playerAttackModifiers(stats),
    damageModifier: stats.strength,
  };
}
