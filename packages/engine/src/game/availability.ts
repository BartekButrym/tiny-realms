import { hasItem } from '../inventory/inventory';
import { enemyState, isEnemyStanding, standingEnemies } from '../enemy/enemies';
import { isWounded } from '../hp/hp';
import { QUESTS } from '../quest/definitions';
import { checkApproach, questDefinition, questState } from '../quest/progress';
import type { ActionCheck, ApproachRequirement, QuestCatalog } from '../quest/types';
import { ABILITY_CAP, REST_COST } from './config';
import { isHeroFallen } from './state';
import type { GameAction, GameActionType, GameState, RejectionReason } from './types';

/** Actions allowed while fighting; everything else waits until the fight is over. */
export const COMBAT_ACTIONS: ReadonlySet<GameActionType> = new Set(['attack', 'flee']);

/** The check `action` is resolved by, or null when it needs no ability check. */
export function actionCheck(action: GameAction, quests: QuestCatalog = QUESTS): ActionCheck | null {
  if (action.type !== 'attempt_approach') return null;
  return checkApproach(questDefinition(quests, action.questId), action.approachId).check;
}

function requirementRejection(
  state: GameState,
  requirement: ApproachRequirement,
): RejectionReason | null {
  switch (requirement.type) {
    case 'enemy_holds_item':
      if (!isEnemyStanding(state, requirement.enemyId)) return 'enemy_defeated';
      return enemyState(state, requirement.enemyId).items.includes(requirement.itemId)
        ? null
        : 'enemy_lacks_item';
    case 'enemy_not_hostile':
      return enemyState(state, requirement.enemyId).disposition === 'hostile'
        ? 'enemy_hostile'
        : null;
  }
}

function approachRejection(
  state: GameState,
  action: Extract<GameAction, { type: 'attempt_approach' }>,
  quests: QuestCatalog,
): RejectionReason | null {
  const approach = checkApproach(questDefinition(quests, action.questId), action.approachId);
  const quest = questState(state, action.questId);
  if (quest.status === 'locked') return 'quest_locked';
  for (const requirement of approach.requires) {
    const reason = requirementRejection(state, requirement);
    if (reason !== null) return reason;
  }
  if (quest.status === 'completed') return 'quest_already_completed';
  return quest.approach === null ? null : 'approach_already_used';
}

function turnInRejection(
  state: GameState,
  questId: string,
  quests: QuestCatalog,
): RejectionReason | null {
  switch (questState(state, questId).status) {
    case 'locked':
    case 'available':
      return 'quest_not_started';
    case 'completed':
      return 'quest_already_completed';
    case 'active':
      return 'quest_not_finished';
    case 'ready_to_turn_in': {
      // The status follows the inventory, but the items are what is handed over.
      const held = questDefinition(quests, questId).objectives.every(
        (objective) =>
          objective.type !== 'have_item' ||
          hasItem(state.player.inventory, objective.itemId, objective.quantity),
      );
      return held ? null : 'quest_not_finished';
    }
  }
}

/**
 * Why the rules would refuse `action` in `state`, or null when it is allowed. Pure and rolls
 * nothing, so the UI can offer only the actions that make sense now. `applyAction` uses the
 * same checks; the only refusal it can add later is `inventory_full` for chest loot, which
 * depends on the roll.
 */
export function actionRejection(
  state: GameState,
  action: GameAction,
  quests: QuestCatalog = QUESTS,
): RejectionReason | null {
  if (isHeroFallen(state)) return action.type === 'wake_up' ? null : 'hero_fallen';
  if (state.combat !== null && !COMBAT_ACTIONS.has(action.type)) return 'in_combat';

  switch (action.type) {
    case 'accept_quest':
      switch (questState(state, action.questId).status) {
        case 'locked':
          return 'quest_locked';
        case 'available':
          return null;
        default:
          return 'quest_already_started';
      }
    case 'attempt_approach':
      return approachRejection(state, action, quests);
    case 'turn_in_quest':
      return turnInRejection(state, action.questId, quests);
    case 'talk_to':
    case 'reach_place':
      return null;
    case 'open_chest':
      return state.chest.opened ? 'chest_already_opened' : null;
    case 'start_combat':
      return standingEnemies(state, action.encounterId).length > 0 ? null : 'enemy_defeated';
    case 'attack':
      if (state.combat === null) return 'not_in_combat';
      return state.combat.enemies.includes(action.targetId) &&
        isEnemyStanding(state, action.targetId)
        ? null
        : 'invalid_target';
    case 'flee':
      return state.combat === null ? 'not_in_combat' : null;
    case 'rest':
      return state.player.coins >= REST_COST[action.place] ? null : 'not_enough_coins';
    case 'wake_up':
      return 'hero_not_fallen';
    case 'use_item':
      if (!hasItem(state.player.inventory, action.itemId)) return 'missing_item';
      if (action.itemId !== 'health_potion') return 'item_not_usable';
      return isWounded(state.player.hp) ? null : 'full_health';
    case 'spend_ability_point':
      if (state.player.unspentPoints === 0) return 'no_ability_points';
      return state.player.stats[action.ability] < ABILITY_CAP ? null : 'ability_at_cap';
  }
}

/** Whether the rules allow `action` now (chest loot may still not fit, see `actionRejection`). */
export function isActionAllowed(
  state: GameState,
  action: GameAction,
  quests: QuestCatalog = QUESTS,
): boolean {
  return actionRejection(state, action, quests) === null;
}
