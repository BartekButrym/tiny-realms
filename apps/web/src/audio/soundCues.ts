import type { GameEvent, ItemId } from '@tiny-realms/engine';
import type { RollDisplay } from '../game/dice/rollDisplay';
import type { SoundId } from './sounds';

/**
 * Which sounds go with what the player sees (GDD 8.4). Pure: the audio hook only plays what
 * these return, at the moment the UI shows it, so the sound never gives a result away early.
 */

const PICKUP_SOUNDS: Readonly<Record<ItemId, SoundId>> = {
  ranger_amulet: 'pickupAmulet',
  health_potion: 'pickupPotion',
  herbs: 'pickupHerbs',
};

/** Sounds for the events of an action, once they are on screen. */
export function eventSounds(events: readonly GameEvent[]): SoundId[] {
  const sounds: SoundId[] = [];
  for (const event of events) {
    switch (event.type) {
      case 'chest_opened':
        sounds.push('chestOpen');
        break;
      case 'coins_added':
        sounds.push('coins');
        break;
      case 'item_added':
        sounds.push(PICKUP_SOUNDS[event.itemId]);
        break;
      case 'healed':
        sounds.push('potion');
        break;
      case 'quest_status_changed':
        // A quest that opens is no news until the hero hears of it.
        if (event.to === 'available') break;
        sounds.push(event.to === 'completed' ? 'questComplete' : 'questUpdate');
        break;
      case 'quest_objective_progressed':
        sounds.push('questUpdate');
        break;
      case 'level_up':
        sounds.push('levelUp');
        break;
      case 'ability_increased':
        sounds.push('abilityUp');
        break;
      case 'combat_started':
        sounds.push('drawWeapon');
        break;
      case 'combat_ended':
        if (event.outcome === 'victory') sounds.push('goblinDie');
        break;
      case 'action_rejected':
        sounds.push('error');
        break;
      default:
        break;
    }
  }
  // One sound per kind is enough: two pickups at once would only be louder.
  return [...new Set(sounds)];
}

/** The die starts tumbling. */
export function rollStartSounds(roll: RollDisplay): SoundId[] {
  return roll.die === 'd20' ? ['diceRoll'] : [];
}

/**
 * The die shows its face: it lands, and the result is heard. An attack is a swing (the hero's
 * sword or the goblin's lunge) and then a hit or a whoosh; a check is a success or a failure.
 * Damage dice only land: their blow was heard with the attack roll.
 */
export function rollRevealSounds(roll: RollDisplay): SoundId[] {
  const sounds: SoundId[] = ['diceLand'];
  if (roll.strike) {
    const byHero = roll.strike.attacker === 'player';
    sounds.push(byHero ? 'swordSwing' : 'goblinAttack');
    if (!roll.strike.hit) sounds.push('miss');
    else sounds.push(...(byHero ? (['hit', 'goblinHurt'] as const) : (['hit'] as const)));
    return sounds;
  }
  if (roll.target) {
    const success = roll.tone === 'success' || roll.tone === 'critical-success';
    sounds.push(success ? 'checkSuccess' : 'checkFailure');
  }
  return sounds;
}

/** The part of the game store the sounds follow. */
export type AudibleState = {
  readonly pendingRolls: readonly (RollDisplay & { readonly id: number })[];
  readonly rollPhase: 'rolling' | 'settled';
  readonly shownEvents: { readonly id: number; readonly events: readonly GameEvent[] } | null;
  readonly dialogue: object | null;
};

/** The sounds for one change of the game store: a die thrown or landing, events shown, a talk. */
export function soundsForChange(state: AudibleState, previous: AudibleState): SoundId[] {
  const sounds: SoundId[] = [];
  const roll = state.pendingRolls[0];
  const previousRoll = previous.pendingRolls[0];
  const newRoll = roll !== undefined && roll.id !== previousRoll?.id;
  if (roll && newRoll && state.rollPhase === 'rolling') sounds.push(...rollStartSounds(roll));
  if (roll && state.rollPhase === 'settled' && (newRoll || previous.rollPhase !== 'settled')) {
    sounds.push(...rollRevealSounds(roll));
  }
  if (state.shownEvents && state.shownEvents.id !== previous.shownEvents?.id) {
    sounds.push(...eventSounds(state.shownEvents.events));
  }
  if (state.dialogue && !previous.dialogue) sounds.push('dialogue');
  return sounds;
}
