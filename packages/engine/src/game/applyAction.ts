import { rollAbilityCheck } from '../checks/checks';
import { resolveCombatRound, resolveDamage, type CombatOutcome } from '../combat/combat';
import { rollDice } from '../dice/dice';
import { heal } from '../hp/hp';
import { addItem, removeItem } from '../inventory/inventory';
import type { ItemId } from '../inventory/items';
import { CAMP_CHEST_LOOT, openChest } from '../loot/loot';
import { gainXp, raiseAbility } from '../progression/progression';
import { QUESTS } from '../quest/definitions';
import {
  acceptedStatus,
  checkApproach,
  questDefinition,
  questState,
  settleQuests,
} from '../quest/progress';
import type {
  ApproachEffect,
  QuestCatalog,
  QuestDefinition,
  QuestId,
  QuestState,
  WorldFlag,
} from '../quest/types';
import type { Rng } from '../rng/rng';
import type { Ability } from '../stats/stats';
import { HEALTH_POTION_HEALING } from './config';
import { actionRejection } from './availability';
import { goblinCombatant, playerCombatant } from './state';
import type {
  ActionResult,
  CombatStartReason,
  GameAction,
  GameEvent,
  GameState,
  GoblinDisposition,
  RejectionReason,
} from './types';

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

function changeQuest(step: Step, questId: QuestId, patch: Partial<QuestState>): void {
  const before = questState(step.state, questId);
  const after = { ...before, ...patch };
  step.state = { ...step.state, quests: { ...step.state.quests, [questId]: after } };
  if (after.status === before.status) return;
  step.events.push({
    type: 'quest_status_changed',
    questId,
    from: before.status,
    to: after.status,
  });
}

function setFlag(step: Step, flag: WorldFlag): void {
  if (step.state.flags.includes(flag)) return;
  step.state = { ...step.state, flags: [...step.state.flags, flag] };
  step.events.push({ type: 'flag_set', flag });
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

/** XP, with the levels it brings. */
function giveXp(step: Step, amount: number): void {
  const before = step.state.player;
  const player = gainXp(before, amount);
  step.state = { ...step.state, player };
  step.events.push({ type: 'xp_gained', amount });
  if (player.level === before.level) return;
  const points = player.unspentPoints - before.unspentPoints;
  step.events.push({ type: 'level_up', level: player.level, points, hp: player.hp });
}

/** The amulet goes from the goblin to the hero. */
function takeGoblinAmulet(step: Step): void {
  step.state = { ...step.state, goblin: { ...step.state.goblin, hasAmulet: false } };
  giveItem(step, 'ranger_amulet', 1);
}

function startCombat(step: Step, reason: CombatStartReason): void {
  setDisposition(step, 'hostile');
  step.state = { ...step.state, combat: { round: 1 } };
  step.events.push({ type: 'combat_started', reason });
}

// The handlers below run only after `actionRejection` allowed the action.

function acceptQuest(state: GameState, definition: QuestDefinition): ActionResult {
  const step: Step = { state, events: [] };
  const { progress } = questState(state, definition.id);
  // What was done before the hero agreed counts, so the quest may be ready at once.
  const status = acceptedStatus(definition, progress);
  changeQuest(step, definition.id, { status, known: true });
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

function applyEffect(step: Step, effect: ApproachEffect): void {
  switch (effect.type) {
    case 'goblin_disposition':
      setDisposition(step, effect.to);
      break;
    case 'goblin_loses_amulet':
      takeGoblinAmulet(step);
      break;
    case 'start_combat':
      startCombat(step, effect.reason);
      break;
    case 'set_flag':
      setFlag(step, effect.flag);
      break;
  }
}

/** One ability check; the definition of the approach says what each result leads to. */
function attemptApproach(
  state: GameState,
  definition: QuestDefinition,
  approachId: string,
  rng: Rng,
): ActionResult {
  const approach = checkApproach(definition, approachId);
  const { ability, difficultyClass } = approach.check;
  const check = rollAbilityCheck(rng, state.player.stats, ability, difficultyClass);
  const step: Step = { state, events: [{ type: 'ability_check', purpose: approachId, check }] };
  if (check.success) changeQuest(step, definition.id, { approach: approachId });
  const effects = check.success
    ? approach.onSuccess
    : check.outcome === 'critical_failure'
      ? approach.onCriticalFailure
      : approach.onFailure;
  for (const effect of effects) applyEffect(step, effect);
  return step;
}

function startCombatAction(state: GameState): ActionResult {
  const step: Step = { state, events: [] };
  startCombat(step, 'player_attack');
  return step;
}

/** Beating an enemy is the approach of its quests, unless another one has worked before. */
function recordCombatApproach(step: Step, enemyId: string, quests: QuestCatalog): void {
  for (const definition of Object.values(quests)) {
    const { status, approach } = questState(step.state, definition.id);
    if (status === 'completed' || approach !== null) continue;
    const way = definition.approaches.find(
      (candidate) => candidate.type === 'combat' && candidate.enemyId === enemyId,
    );
    if (way) changeQuest(step, definition.id, { approach: way.id });
  }
}

function endCombat(
  step: Step,
  outcome: Exclude<CombatOutcome, 'ongoing'>,
  quests: QuestCatalog,
): void {
  step.state = { ...step.state, combat: null };
  step.events.push({ type: 'combat_ended', outcome });
  if (outcome === 'victory') {
    step.state = { ...step.state, goblin: { ...step.state.goblin, alive: false } };
    recordCombatApproach(step, 'goblin', quests);
    // The amulet drops from the defeated goblin straight into the player's bag.
    if (step.state.goblin.hasAmulet) takeGoblinAmulet(step);
  } else if (outcome === 'defeat') {
    step.events.push({ type: 'player_defeated' });
  }
}

function combatRound(
  state: GameState,
  action: Extract<GameAction, { type: 'attack' | 'flee' }>,
  rng: Rng,
  quests: QuestCatalog,
): ActionResult {
  const combat = state.combat;
  if (combat === null) throw new Error('A combat round needs a fight');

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
  if (round.outcome !== 'ongoing') endCombat(step, round.outcome, quests);
  return step;
}

/** Only the health potion can be used: it heals d6 + 2 and is consumed. */
function useItem(
  state: GameState,
  action: Extract<GameAction, { type: 'use_item' }>,
  rng: Rng,
): ActionResult {
  const { itemId } = action;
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

/** Hands over what the quest asked for, completes it and pays the reward (GDD 3.3). */
function turnInQuest(state: GameState, definition: QuestDefinition): ActionResult {
  const step: Step = { state, events: [] };
  for (const objective of definition.objectives) {
    if (objective.type === 'have_item') takeItem(step, objective.itemId, objective.quantity);
  }
  changeQuest(step, definition.id, { status: 'completed' });
  if (definition.rewards.coins > 0) giveCoins(step, definition.rewards.coins);
  if (definition.rewards.xp > 0) giveXp(step, definition.rewards.xp);
  for (const flag of definition.setsFlags) setFlag(step, flag);
  return step;
}

function spendAbilityPoint(state: GameState, ability: Ability): ActionResult {
  const player = raiseAbility(state.player, ability);
  const { stats, hp } = player;
  return {
    state: { ...state, player },
    events: [{ type: 'ability_increased', ability, value: stats[ability], hp }],
  };
}

function perform(
  state: GameState,
  action: GameAction,
  rng: Rng,
  quests: QuestCatalog,
): ActionResult {
  switch (action.type) {
    case 'accept_quest':
      return acceptQuest(state, questDefinition(quests, action.questId));
    case 'attempt_approach':
      return attemptApproach(
        state,
        questDefinition(quests, action.questId),
        action.approachId,
        rng,
      );
    case 'turn_in_quest':
      return turnInQuest(state, questDefinition(quests, action.questId));
    case 'talk_to':
      return { state, events: [{ type: 'talked_to', characterId: action.characterId }] };
    case 'reach_place':
      return { state, events: [{ type: 'place_reached', placeId: action.placeId }] };
    case 'open_chest':
      return openCampChest(state, action, rng);
    case 'start_combat':
      return startCombatAction(state);
    case 'attack':
    case 'flee':
      return combatRound(state, action, rng, quests);
    case 'use_item':
      return useItem(state, action, rng);
    case 'spend_ability_point':
      return spendAbilityPoint(state, action.ability);
  }
}

/** The quests follow what the action has led to; their news come after its own events. */
function withQuestProgress(result: ActionResult, quests: QuestCatalog): ActionResult {
  const { state, events } = result;
  const settled = settleQuests(state, quests, {
    inventory: state.player.inventory,
    talkedTo: events.flatMap((event) => (event.type === 'talked_to' ? [event.characterId] : [])),
    reached: events.flatMap((event) => (event.type === 'place_reached' ? [event.placeId] : [])),
    // Until stage 13 every fight is with the goblin.
    defeated: events.flatMap((event) =>
      event.type === 'combat_ended' && event.outcome === 'victory' ? ['goblin'] : [],
    ),
  });
  return {
    state: settled.quests === state.quests ? state : { ...state, quests: settled.quests },
    events: settled.events.length === 0 ? events : [...events, ...settled.events],
  };
}

/**
 * The rules reducer: the only way to change the game state.
 *
 * Pure and deterministic: the same state, action and RNG sequence always give the same result.
 * The input state is never mutated. A disallowed action returns the state unchanged with a
 * single `action_rejected` event and consumes no randomness. The state has to be made with the
 * same `quests`; only tests pass their own.
 */
export function applyAction(
  state: GameState,
  action: GameAction,
  rng: Rng,
  quests: QuestCatalog = QUESTS,
): ActionResult {
  const rejection = actionRejection(state, action, quests);
  if (rejection !== null) return reject(state, action, rejection);
  return withQuestProgress(perform(state, action, rng, quests), quests);
}

/**
 * A state put together from a save, with its quests brought up to date: they follow the saved
 * items, and quests that have become possible since then are open.
 */
export function restoreGameState(state: GameState, quests: QuestCatalog = QUESTS): GameState {
  return withQuestProgress({ state, events: [] }, quests).state;
}
