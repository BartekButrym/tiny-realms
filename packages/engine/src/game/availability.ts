import { hasItem } from '../inventory/inventory';
import { isWounded } from '../hp/hp';
import { questCompletionBlockers } from '../quest/quest';
import type { Ability } from '../stats/stats';
import { PERSUADE_GOBLIN_DC, STEAL_AMULET_DC } from './config';
import { isGameOver } from './state';
import type { GameAction, GameActionType, GameState, RejectionReason } from './types';

/** Actions allowed while fighting; everything else waits until the fight is over. */
export const COMBAT_ACTIONS: ReadonlySet<GameActionType> = new Set(['attack', 'flee']);

/** The ability check an action is resolved by, as the UI and the Game Master show it. */
export type ActionCheck = { readonly ability: Ability; readonly difficultyClass: number };

/** Actions decided by a d20 ability check, with the ability and the DC the rules use. */
export const ACTION_CHECKS = {
  persuade_goblin: { ability: 'charisma', difficultyClass: PERSUADE_GOBLIN_DC },
  steal_amulet: { ability: 'dexterity', difficultyClass: STEAL_AMULET_DC },
} as const satisfies Partial<Record<GameActionType, ActionCheck>>;

/** The check `action` is resolved by, or null when it needs no ability check. */
export function actionCheck(action: GameAction): ActionCheck | null {
  switch (action.type) {
    case 'persuade_goblin':
    case 'steal_amulet':
      return ACTION_CHECKS[action.type];
    default:
      return null;
  }
}

function goblinRejection(state: GameState): RejectionReason | null {
  if (!state.goblin.alive) return 'goblin_defeated';
  if (!state.goblin.hasAmulet) return 'goblin_has_no_amulet';
  return null;
}

/**
 * Why the rules would refuse `action` in `state`, or null when it is allowed. Pure and rolls
 * nothing, so the UI can offer only the actions that make sense now. `applyAction` uses the
 * same checks; the only refusal it can add later is `inventory_full` for chest loot, which
 * depends on the roll.
 */
export function actionRejection(state: GameState, action: GameAction): RejectionReason | null {
  if (isGameOver(state)) return 'game_over';
  if (state.combat !== null && !COMBAT_ACTIONS.has(action.type)) return 'in_combat';

  switch (action.type) {
    case 'accept_quest':
      return state.quest.status === 'not_started' ? null : 'quest_already_started';
    case 'open_chest':
      return state.chest.opened ? 'chest_already_opened' : null;
    case 'persuade_goblin':
      return (
        goblinRejection(state) ?? (state.goblin.disposition === 'hostile' ? 'goblin_hostile' : null)
      );
    case 'steal_amulet':
      return goblinRejection(state);
    case 'start_combat':
      return state.goblin.alive ? null : 'goblin_defeated';
    case 'attack':
    case 'flee':
      return state.combat === null ? 'not_in_combat' : null;
    case 'use_item':
      if (!hasItem(state.player.inventory, action.itemId)) return 'missing_item';
      if (action.itemId !== 'health_potion') return 'item_not_usable';
      return isWounded(state.player.hp) ? null : 'full_health';
    case 'return_amulet': {
      const [blocker] = questCompletionBlockers({
        status: state.quest.status,
        hasAmulet: hasItem(state.player.inventory, 'ranger_amulet'),
        // This action is only offered in the conversation with the ranger.
        talkingToRanger: true,
      });
      if (blocker === undefined) return null;
      if (blocker === 'quest_not_started' || blocker === 'quest_already_completed') return blocker;
      return 'missing_amulet';
    }
  }
}

/** Whether the rules allow `action` now (chest loot may still not fit, see `actionRejection`). */
export function isActionAllowed(state: GameState, action: GameAction): boolean {
  return actionRejection(state, action) === null;
}
