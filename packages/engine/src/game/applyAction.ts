import { rollAbilityCheck } from '../checks/checks';
import { resolveCombatRound, resolveDamage, type CombatOutcome } from '../combat/combat';
import { rollDice } from '../dice/dice';
import { heal, isWounded } from '../hp/hp';
import { addItem, hasItem, removeItem } from '../inventory/inventory';
import type { ItemId } from '../inventory/items';
import { CAMP_CHEST_LOOT, openChest } from '../loot/loot';
import { nextQuestStatus, questCompletionBlockers, type QuestEvent } from '../quest/quest';
import type { Rng } from '../rng/rng';
import {
  HEALTH_POTION_HEALING,
  PERSUADE_GOBLIN_DC,
  QUEST_REWARD_COINS,
  STEAL_AMULET_DC,
} from './config';
import { goblinCombatant, isGameOver, playerCombatant } from './state';
import type {
  ActionResult,
  CombatStartReason,
  GameAction,
  GameEvent,
  GameState,
  GoblinDisposition,
  RejectionReason,
} from './types';

/** Actions allowed while fighting; everything else waits until the fight is over. */
const COMBAT_ACTIONS: ReadonlySet<GameAction['type']> = new Set(['attack', 'flee']);

type Step = { state: GameState; events: GameEvent[] };

function reject(state: GameState, action: GameAction, reason: RejectionReason): ActionResult {
  return { state, events: [{ type: 'action_rejected', action: action.type, reason }] };
}

function setDisposition(step: Step, to: GoblinDisposition): void {
  const from = step.state.goblin.disposition;
  if (from === to) return;
  step.state = { ...step.state, goblin: { ...step.state.goblin, disposition: to } };
  step.events.push({ type: 'goblin_disposition_changed', from, to });
}

function advanceQuest(step: Step, event: QuestEvent): void {
  const from = step.state.quest.status;
  const to = nextQuestStatus(from, event);
  if (to === null) throw new Error(`Quest event ${event.type} is not allowed in status ${from}`);
  if (to === from) return;
  step.state = { ...step.state, quest: { ...step.state.quest, status: to } };
  step.events.push({ type: 'quest_status_changed', from, to });
}

/** Adds an item that must fit (callers check capacity first). */
function giveItem(step: Step, itemId: ItemId, quantity: number): void {
  const result = addItem(step.state.player.inventory, itemId, quantity);
  if (!result.ok) throw new Error(`No room for ${quantity} × ${itemId}`);
  step.state = { ...step.state, player: { ...step.state.player, inventory: result.value } };
  step.events.push({ type: 'item_added', itemId, quantity });
}

function takeItem(step: Step, itemId: ItemId, quantity: number): void {
  const result = removeItem(step.state.player.inventory, itemId, quantity);
  if (!result.ok) throw new Error(`Player does not hold ${quantity} × ${itemId}`);
  step.state = { ...step.state, player: { ...step.state.player, inventory: result.value } };
  step.events.push({ type: 'item_removed', itemId, quantity });
}

function giveCoins(step: Step, amount: number): void {
  step.state = {
    ...step.state,
    player: { ...step.state.player, coins: step.state.player.coins + amount },
  };
  step.events.push({ type: 'coins_added', amount });
}

/** The goblin no longer holds the amulet and the player does: moves the quest forward. */
function transferAmuletToPlayer(step: Step): void {
  step.state = { ...step.state, goblin: { ...step.state.goblin, hasAmulet: false } };
  giveItem(step, 'ranger_amulet', 1);
  advanceQuest(step, { type: 'amulet_obtained' });
}

function startCombat(step: Step, reason: CombatStartReason): void {
  setDisposition(step, 'hostile');
  step.state = { ...step.state, combat: { round: 1 } };
  step.events.push({ type: 'combat_started', reason });
}

function goblinRejection(state: GameState): RejectionReason | null {
  if (!state.goblin.alive) return 'goblin_defeated';
  if (!state.goblin.hasAmulet) return 'goblin_has_no_amulet';
  return null;
}

function acceptQuest(state: GameState, action: GameAction): ActionResult {
  if (state.quest.status !== 'not_started') return reject(state, action, 'quest_already_started');
  const step: Step = { state, events: [] };
  advanceQuest(step, {
    type: 'accepted',
    hasAmulet: hasItem(state.player.inventory, 'ranger_amulet'),
  });
  return step;
}

function openCampChest(state: GameState, action: GameAction, rng: Rng): ActionResult {
  const opened = openChest(state.chest, CAMP_CHEST_LOOT, rng);
  if (!opened.ok) return reject(state, action, 'chest_already_opened');
  const { loot } = opened;
  if (loot.kind === 'item' && !addItem(state.player.inventory, loot.itemId, loot.quantity).ok) {
    // The chest stays closed, so nothing is lost; the player can make room and try again.
    return reject(state, action, 'inventory_full');
  }
  const step: Step = { state: { ...state, chest: opened.chest }, events: [] };
  step.events.push({ type: 'chest_opened', loot });
  if (loot.kind === 'coins') giveCoins(step, loot.amount);
  else giveItem(step, loot.itemId, loot.quantity);
  return step;
}

/**
 * Persuasion (CHA vs DC 12). Success: the goblin hands the amulet over and turns friendly.
 * Failure: it turns hostile and will not listen again. Critical failure: it also attacks.
 */
function persuadeGoblin(state: GameState, action: GameAction, rng: Rng): ActionResult {
  const blocked = goblinRejection(state);
  if (blocked) return reject(state, action, blocked);
  if (state.goblin.disposition === 'hostile') return reject(state, action, 'goblin_hostile');

  const check = rollAbilityCheck(rng, state.player.stats, 'charisma', PERSUADE_GOBLIN_DC);
  const step: Step = {
    state,
    events: [{ type: 'ability_check', purpose: 'persuade_goblin', check }],
  };
  if (check.success) {
    setDisposition(step, 'friendly');
    transferAmuletToPlayer(step);
  } else if (check.outcome === 'critical_failure') {
    startCombat(step, 'persuasion_backfired');
  } else {
    setDisposition(step, 'hostile');
  }
  return step;
}

/**
 * Stealing (DEX vs DC 13). Success: the amulet changes hands unnoticed, the goblin's mood
 * stays as it was. Any failure: the goblin notices and attacks.
 */
function stealAmulet(state: GameState, action: GameAction, rng: Rng): ActionResult {
  const blocked = goblinRejection(state);
  if (blocked) return reject(state, action, blocked);

  const check = rollAbilityCheck(rng, state.player.stats, 'dexterity', STEAL_AMULET_DC);
  const step: Step = { state, events: [{ type: 'ability_check', purpose: 'steal_amulet', check }] };
  if (check.success) transferAmuletToPlayer(step);
  else startCombat(step, 'theft_noticed');
  return step;
}

function startCombatAction(state: GameState, action: GameAction): ActionResult {
  if (!state.goblin.alive) return reject(state, action, 'goblin_defeated');
  const step: Step = { state, events: [] };
  startCombat(step, 'player_attack');
  return step;
}

function endCombat(step: Step, outcome: Exclude<CombatOutcome, 'ongoing'>): void {
  step.state = { ...step.state, combat: null };
  step.events.push({ type: 'combat_ended', outcome });
  if (outcome === 'victory') {
    step.state = { ...step.state, goblin: { ...step.state.goblin, alive: false } };
    // The amulet drops from the defeated goblin straight into the player's bag.
    if (step.state.goblin.hasAmulet) transferAmuletToPlayer(step);
  } else if (outcome === 'defeat') {
    step.events.push({ type: 'player_defeated' });
  }
}

function combatRound(
  state: GameState,
  action: Extract<GameAction, { type: 'attack' | 'flee' }>,
  rng: Rng,
): ActionResult {
  const combat = state.combat;
  if (combat === null) return reject(state, action, 'not_in_combat');

  const round = resolveCombatRound(
    playerCombatant(state),
    goblinCombatant(state),
    state.player.stats,
    action.type,
    rng,
  );
  const step: Step = {
    state: {
      ...state,
      player: { ...state.player, hp: round.player.hp },
      goblin: { ...state.goblin, hp: round.enemy.hp },
      combat: { round: combat.round + 1 },
    },
    events: round.steps.map((roundStep) =>
      roundStep.type === 'attack'
        ? { type: 'attack', attack: roundStep.attack }
        : { type: 'ability_check', purpose: 'flee', check: roundStep.check },
    ),
  };
  if (round.outcome !== 'ongoing') endCombat(step, round.outcome);
  return step;
}

/** Only the health potion can be used: it heals d6 + 2 and is consumed. */
function useItem(
  state: GameState,
  action: Extract<GameAction, { type: 'use_item' }>,
  rng: Rng,
): ActionResult {
  const { itemId } = action;
  if (!hasItem(state.player.inventory, itemId)) return reject(state, action, 'missing_item');
  if (itemId !== 'health_potion') return reject(state, action, 'item_not_usable');
  if (!isWounded(state.player.hp)) return reject(state, action, 'full_health');

  const roll = resolveDamage(
    rollDice(HEALTH_POTION_HEALING.dice, 'd6', rng),
    HEALTH_POTION_HEALING.modifier,
  );
  const step: Step = { state, events: [] };
  takeItem(step, itemId, 1);
  const hp = heal(step.state.player.hp, roll.total);
  step.state = { ...step.state, player: { ...step.state.player, hp } };
  step.events.push({ type: 'healed', roll, hp });
  return step;
}

/** Hand the amulet to the ranger: completes the quest and pays the reward (GDD 3.3). */
function returnAmulet(state: GameState, action: GameAction): ActionResult {
  const [blocker] = questCompletionBlockers({
    status: state.quest.status,
    hasAmulet: hasItem(state.player.inventory, 'ranger_amulet'),
    // This action is only offered in the conversation with the ranger.
    talkingToRanger: true,
  });
  if (blocker === 'quest_not_started') return reject(state, action, 'quest_not_started');
  if (blocker === 'quest_already_completed') {
    return reject(state, action, 'quest_already_completed');
  }
  if (blocker !== undefined) return reject(state, action, 'missing_amulet');

  const step: Step = { state, events: [] };
  takeItem(step, 'ranger_amulet', 1);
  advanceQuest(step, { type: 'amulet_returned' });
  giveCoins(step, QUEST_REWARD_COINS);
  return step;
}

/**
 * The rules reducer: the only way to change the game state.
 *
 * Pure and deterministic: the same state, action and RNG sequence always give the same result.
 * The input state is never mutated. A disallowed action returns the state unchanged with a
 * single `action_rejected` event and consumes no randomness.
 */
export function applyAction(state: GameState, action: GameAction, rng: Rng): ActionResult {
  if (isGameOver(state)) return reject(state, action, 'game_over');
  if (state.combat !== null && !COMBAT_ACTIONS.has(action.type)) {
    return reject(state, action, 'in_combat');
  }

  switch (action.type) {
    case 'accept_quest':
      return acceptQuest(state, action);
    case 'open_chest':
      return openCampChest(state, action, rng);
    case 'persuade_goblin':
      return persuadeGoblin(state, action, rng);
    case 'steal_amulet':
      return stealAmulet(state, action, rng);
    case 'start_combat':
      return startCombatAction(state, action);
    case 'attack':
    case 'flee':
      return combatRound(state, action, rng);
    case 'use_item':
      return useItem(state, action, rng);
    case 'return_amulet':
      return returnAmulet(state, action);
  }
}
