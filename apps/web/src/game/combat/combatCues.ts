import type { CombatEndReason, GameState } from '@tiny-realms/engine';
import type { CombatSide, RollDisplay } from '../dice/rollDisplay';

/**
 * Which short animation a character plays during a fight (GDD 4.3: readable states, short
 * animations). Pure decisions from what the player has already seen: a blow when its attack
 * roll is revealed, a fall once the dice panel is done. The scene only plays the clips.
 */
export type StrikeCue = 'attack' | 'hit';
export type CombatPose = 'down' | 'victory' | null;

/** The blow shown when an attack roll is revealed: the attacker swings, a hit target flinches. */
export function strikeCue(roll: RollDisplay | undefined, side: CombatSide): StrikeCue | null {
  if (!roll?.strike) return null;
  if (roll.strike.attacker === side) return 'attack';
  return roll.strike.hit ? 'hit' : null;
}

/**
 * The pose that lasts: down at 0 HP, a victory cheer for the hero after a won fight. It reads
 * the state the HUD shows, so nobody falls before the deciding roll has been seen.
 */
export function combatPose(
  shown: GameState,
  combatResult: CombatEndReason | null,
  rolling: boolean,
  side: CombatSide,
): CombatPose {
  const down = side === 'player' ? shown.player.hp.current === 0 : !shown.goblin.alive;
  if (down) return 'down';
  if (side === 'player' && combatResult === 'victory' && !rolling) return 'victory';
  return null;
}
