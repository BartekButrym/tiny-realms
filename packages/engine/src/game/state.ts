import type { Combatant } from '../combat/combat';
import { playerAttackModifiers } from '../combat/combat';
import { createHitPoints, isDefeated } from '../hp/hp';
import { QUESTS } from '../quest/definitions';
import { createQuestLog } from '../quest/progress';
import type { QuestCatalog } from '../quest/types';
import { maxHitPoints } from '../progression/progression';
import { armorClass, type Stats } from '../stats/stats';
import { GOBLIN_PROFILE, PLAYER_START_STATS } from './config';
import type { GameState } from './types';

/** A fresh adventure: full HP, empty bag, closed chest, the goblin holding the amulet. */
export function createInitialGameState(
  stats: Stats = PLAYER_START_STATS,
  quests: QuestCatalog = QUESTS,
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
    goblin: {
      hp: createHitPoints(GOBLIN_PROFILE.maxHp),
      alive: true,
      hasAmulet: true,
      disposition: 'neutral',
    },
    ...createQuestLog(quests),
    chest: { opened: false },
    combat: null,
  };
}

/** The adventure ends in defeat when the player drops to 0 HP. */
export function isGameOver(state: GameState): boolean {
  return isDefeated(state.player.hp);
}

export function isInCombat(state: GameState): boolean {
  return state.combat !== null;
}

/** The player's combat profile: AC from Dexterity, attack and damage from Strength. */
export function playerCombatant(state: GameState): Combatant {
  const { stats, hp } = state.player;
  return {
    id: 'player',
    hp,
    armorClass: armorClass(stats),
    attackModifiers: playerAttackModifiers(stats),
    damageModifier: stats.strength,
  };
}

export function goblinCombatant(state: GameState): Combatant {
  return {
    id: 'goblin',
    hp: state.goblin.hp,
    armorClass: GOBLIN_PROFILE.armorClass,
    attackModifiers: [{ source: 'goblin_attack', value: GOBLIN_PROFILE.attackBonus }],
    damageModifier: GOBLIN_PROFILE.damageModifier,
  };
}
