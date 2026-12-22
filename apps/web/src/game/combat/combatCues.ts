import {
  HERO_ID,
  isEnemyStanding,
  isHeroFallen,
  type CombatEndReason,
  type GameState,
} from '@tiny-realms/engine';
import type { RollDisplay } from '../dice/rollDisplay';

/**
 * Which short animation a character plays during a fight (GDD 4.3: readable states, short
 * animations). Pure decisions from what the player has already seen: a blow when its attack
 * roll is revealed, a fall once the dice panel is done. The scene only plays the clips.
 */
export type StrikeCue = 'attack' | 'hit';
export type CombatPose = 'down' | 'victory' | null;

/** The blow shown when an attack roll is revealed: the attacker swings, a hit target flinches. */
export function strikeCue(roll: RollDisplay | undefined, id: string): StrikeCue | null {
  if (!roll?.strike) return null;
  const { attacker, target, hit } = roll.strike;
  if (attacker === id) return 'attack';
  return hit && target === id ? 'hit' : null;
}

/**
 * The pose that lasts: down at 0 HP, a victory cheer for the hero after a won fight. It reads
 * the state the HUD shows, so nobody falls before the deciding roll has been seen.
 */
export function combatPose(
  shown: GameState,
  combatResult: CombatEndReason | null,
  rolling: boolean,
  id: string,
): CombatPose {
  const isHero = id === HERO_ID;
  if (isHero ? isHeroFallen(shown) : !isEnemyStanding(shown, id)) return 'down';
  if (isHero && combatResult === 'victory' && !rolling) return 'victory';
  return null;
}
