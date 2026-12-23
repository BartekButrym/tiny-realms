import { HERO_ID, type GameEvent, type ItemId } from '@tiny-realms/engine';
import { enemyInfo, isEnemyId } from '../game/combat/enemyInfo';
import type { RollDisplay } from '../game/dice/rollDisplay';
import { ENEMY_VOICES, type SoundId } from './sounds';

/**
 * Which sounds go with what the player sees (GDD 8.4). Pure: the audio hook only plays what
 * these return, at the moment the UI shows it, so the sound never gives a result away early.
 */

const PICKUP_SOUNDS: Readonly<Record<ItemId, SoundId>> = {
  ranger_amulet: 'pickupAmulet',
  health_potion: 'pickupPotion',
  herbs: 'pickupHerbs',
  timber: 'pickupHerbs',
  medallion: 'pickupAmulet',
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
      case 'companion_healing':
        if (event.roll) sounds.push('potion');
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
      case 'enemy_fallen':
        sounds.push(ENEMY_VOICES[enemyInfo(event.enemyId).kind].die);
        break;
      case 'rested':
        sounds.push('questUpdate');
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
 * sword or the lunge of an enemy) and then a hit or a whoosh; a check is a success or a failure.
 * Damage dice only land: their blow was heard with the attack roll.
 */
export function rollRevealSounds(roll: RollDisplay): SoundId[] {
  const sounds: SoundId[] = ['diceLand'];
  if (roll.strike) {
    const { attacker, target, hit } = roll.strike;
    const voice = (id: string) => ENEMY_VOICES[enemyInfo(id).kind];
    // Mira strikes with her bare hands: only the hit or the miss is heard.
    if (attacker === HERO_ID) sounds.push('swordSwing');
    else if (isEnemyId(attacker)) sounds.push(voice(attacker).attack);
    sounds.push(hit ? 'hit' : 'miss');
    if (hit && isEnemyId(target)) sounds.push(voice(target).hurt);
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
