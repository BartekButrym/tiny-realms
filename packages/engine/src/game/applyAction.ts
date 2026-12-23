import { rollAbilityCheck } from '../checks/checks';
import {
  COMPANION_ID,
  COMPANION_QUEST,
  companionAtLevel,
  companionCombatant,
  isCompanionFollowing,
  restedCompanion,
  revivedCompanion,
  rollHealing,
} from '../companion/companion';
import type { CompanionStatus } from '../companion/types';
import {
  resolveCombatTurn,
  type CombatCommand,
  type CombatOutcome,
  type Combatant,
} from '../combat/combat';
import { resolveDamage } from '../combat/damage';
import { rollDice } from '../dice/dice';
import { enemyCombatant, enemyState, isEnemyStanding, standingEnemies } from '../enemy/enemies';
import type { EncounterId, EnemyDisposition, EnemyId, EnemyState } from '../enemy/types';
import { createHitPoints, heal, isDefeated, type HitPoints } from '../hp/hp';
import { addItem, countItem, removeItem } from '../inventory/inventory';
import type { ItemId } from '../inventory/items';
import { CAMP_CHEST_LOOT, openChest } from '../loot/loot';
import { gainXp, raiseAbility } from '../progression/progression';
import { QUESTS } from '../quest/definitions';
import {
  acceptedStatus,
  attemptableApproach,
  questDefinition,
  questPickup,
  questState,
  settleQuests,
} from '../quest/progress';
import type {
  ActionCheck,
  ApproachCost,
  ApproachEffect,
  QuestCatalog,
  QuestDefinition,
  QuestId,
  QuestState,
  WorldFlag,
} from '../quest/types';
import type { Rng } from '../rng/rng';
import type { Ability } from '../stats/stats';
import {
  DEFEAT_COINS_PERCENT,
  HEALTH_POTION_HEALING,
  REST_COST,
  WAKE_UP_HP_DIVISOR,
} from './config';
import { actionCheck, actionRejection } from './availability';
import { HERO_ID, playerCombatant } from './state';
import type {
  ActionResult,
  CombatStartReason,
  CombatState,
  GameAction,
  GameEvent,
  GameState,
  RejectionReason,
  RestPlace,
} from './types';

type Step = { state: GameState; events: GameEvent[] };

function reject(state: GameState, action: GameAction, reason: RejectionReason): ActionResult {
  return { state, events: [{ type: 'action_rejected', action: action.type, reason }] };
}

function changeEnemy(step: Step, id: EnemyId, patch: Partial<EnemyState>): void {
  const enemy = { ...enemyState(step.state, id), ...patch };
  step.state = { ...step.state, enemies: { ...step.state.enemies, [id]: enemy } };
}

function setDisposition(step: Step, enemyId: EnemyId, to: EnemyDisposition): void {
  const from = enemyState(step.state, enemyId).disposition;
  if (from === to) return;
  changeEnemy(step, enemyId, { disposition: to });
  step.events.push({ type: 'enemy_disposition_changed', enemyId, from, to });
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

function takeCoins(step: Step, amount: number): void {
  if (amount === 0) return;
  step.state = {
    ...step.state,
    player: { ...step.state.player, coins: step.state.player.coins - amount },
  };
  step.events.push({ type: 'coins_removed', amount });
}

/** XP, with the levels it brings. */
function giveXp(step: Step, amount: number): void {
  const before = step.state.player;
  const player = gainXp(before, amount);
  step.state = { ...step.state, player };
  step.events.push({ type: 'xp_gained', amount });
  if (player.level === before.level) return;
  const companion = companionAtLevel(step.state.companion, player.level);
  step.state = { ...step.state, companion };
  const points = player.unspentPoints - before.unspentPoints;
  step.events.push({ type: 'level_up', level: player.level, points, hp: player.hp });
}

/** Something an enemy holds goes to the hero. */
function takeFromEnemy(step: Step, enemyId: EnemyId, itemId: ItemId): void {
  const { items } = enemyState(step.state, enemyId);
  changeEnemy(step, enemyId, { items: items.filter((id) => id !== itemId) });
  giveItem(step, itemId, 1);
}

function startCombat(step: Step, encounterId: EncounterId, reason: CombatStartReason): void {
  const enemies = standingEnemies(step.state, encounterId);
  for (const id of enemies) setDisposition(step, id, 'hostile');
  const party = isCompanionFollowing(step.state) ? [HERO_ID, COMPANION_ID] : [HERO_ID];
  const combat = { encounterId, round: 1, turn: HERO_ID, party, enemies };
  step.state = { ...step.state, combat };
  step.events.push({ type: 'combat_started', reason, enemies });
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

function pickUp(state: GameState, definition: QuestDefinition, pickupId: string): ActionResult {
  const step: Step = { state: { ...state, taken: [...state.taken, pickupId] }, events: [] };
  giveItem(step, questPickup(definition, pickupId).itemId, 1);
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

/** `questId` and `approachId` say whose effect it is. */
function applyEffect(
  step: Step,
  effect: ApproachEffect,
  questId: QuestId,
  approachId: string,
): void {
  switch (effect.type) {
    case 'enemy_disposition':
      setDisposition(step, effect.enemyId, effect.to);
      break;
    case 'take_from_enemy':
      takeFromEnemy(step, effect.enemyId, effect.itemId);
      break;
    case 'start_combat':
      startCombat(step, effect.encounterId, effect.reason);
      break;
    case 'set_flag':
      setFlag(step, effect.flag);
      break;
    case 'close_approach': {
      const { closed } = questState(step.state, questId);
      if (!closed.includes(approachId)) {
        changeQuest(step, questId, { closed: [...closed, approachId] });
      }
      break;
    }
  }
}

function payCost(step: Step, { coins = 0, items = [] }: ApproachCost): void {
  for (const { itemId, quantity } of items) takeItem(step, itemId, quantity);
  takeCoins(step, coins);
}

/**
 * One ability check, or a price that is simply paid; the definition of the approach says what each
 * result leads to.
 */
function attemptApproach(
  state: GameState,
  action: Extract<GameAction, { type: 'attempt_approach' }>,
  rng: Rng,
  quests: QuestCatalog,
): ActionResult {
  const { approachId } = action;
  const definition = questDefinition(quests, action.questId);
  const approach = attemptableApproach(definition, approachId);
  if (approach.type === 'cost') {
    const paid: Step = { state, events: [] };
    payCost(paid, approach.cost);
    changeQuest(paid, definition.id, { approach: approachId });
    for (const effect of approach.onSuccess) applyEffect(paid, effect, definition.id, approachId);
    return paid;
  }
  const rolled: ActionCheck = actionCheck(state, action, quests) ?? approach.check;
  const { ability, difficultyClass, assistBonus = 0 } = rolled;
  const check = rollAbilityCheck(rng, state.player.stats, ability, difficultyClass, [
    { source: 'companion', value: assistBonus },
  ]);
  const step: Step = { state, events: [{ type: 'ability_check', purpose: approachId, check }] };
  if (approach.cost) payCost(step, approach.cost);
  if (check.success) changeQuest(step, definition.id, { approach: approachId });
  const effects = check.success
    ? approach.onSuccess
    : check.outcome === 'critical_failure'
      ? approach.onCriticalFailure
      : approach.onFailure;
  for (const effect of effects) applyEffect(step, effect, definition.id, approachId);
  return step;
}

function startCombatAction(
  state: GameState,
  action: Extract<GameAction, { type: 'start_combat' }>,
): ActionResult {
  const step: Step = { state, events: [] };
  startCombat(step, action.encounterId, action.ambush ? 'ambush' : 'player_attack');
  return step;
}

/**
 * Beating the whole encounter, in one fight or in several, is the approach of its quests, unless
 * another one has worked before.
 */
function recordCombatApproach(step: Step, encounterId: EncounterId, quests: QuestCatalog): void {
  if (standingEnemies(step.state, encounterId).length > 0) return;
  for (const definition of Object.values(quests)) {
    const { status, approach } = questState(step.state, definition.id);
    if (status === 'completed' || approach !== null) continue;
    const way = definition.approaches.find(
      (candidate) => candidate.type === 'combat' && candidate.encounterId === encounterId,
    );
    if (way?.type !== 'combat') continue;
    changeQuest(step, definition.id, { approach: way.id });
    for (const effect of way.onSuccess) applyEffect(step, effect, definition.id, way.id);
  }
}

/** Once the fight is over, or after a lost one when the hero wakes up. */
function reviveCompanion(step: Step): void {
  const companion = revivedCompanion(step.state.companion);
  if (companion === step.state.companion) return;
  step.state = { ...step.state, companion };
  step.events.push({ type: 'companion_revived', hp: companion.hp });
}

/**
 * The fight is over. Whoever is beaten by then is beaten for good, also after an escape: only now
 * they give their XP and what they held. A lost fight undoes all of that, so nothing is given for
 * it, and it stays in the state until the hero wakes up (`wakeUp`).
 */
function endCombat(
  step: Step,
  outcome: Exclude<CombatOutcome, 'ongoing'>,
  { encounterId, enemies }: CombatState,
  quests: QuestCatalog,
): void {
  if (outcome === 'defeat') {
    step.events.push(
      { type: 'combat_ended', outcome, enemies, defeated: [] },
      { type: 'player_defeated' },
    );
    return;
  }
  const defeated = enemies.filter((id) => !isEnemyStanding(step.state, id));
  step.state = { ...step.state, combat: null };
  step.events.push({ type: 'combat_ended', outcome, enemies, defeated });
  reviveCompanion(step);
  for (const id of defeated) {
    for (const itemId of enemyState(step.state, id).items) takeFromEnemy(step, id, itemId);
  }
  recordCombatApproach(step, encounterId, quests);
  const xp = defeated.reduce((sum, id) => sum + enemyState(step.state, id).xp, 0);
  if (xp > 0) giveXp(step, xp);
}

function partyCombatant(state: GameState, id: string): Combatant {
  if (id === HERO_ID) return playerCombatant(state);
  if (id === COMPANION_ID) return companionCombatant(state.companion);
  throw new Error(`"${id}" is not in the party`);
}

/** Writes the HP back to their only home. */
function setHitPoints(step: Step, id: string, hp: HitPoints): void {
  if (id === HERO_ID) step.state = { ...step.state, player: { ...step.state.player, hp } };
  else if (id === COMPANION_ID) {
    step.state = { ...step.state, companion: { ...step.state.companion, hp } };
  } else changeEnemy(step, id, { hp });
}

/** One of her attempts is used up, whatever the roll; the hero's `hp` is written back by the caller. */
function recordHealing(
  step: Step,
  healing: Omit<Extract<GameEvent, { type: 'companion_healing' }>, 'type' | 'attemptsLeft'>,
): void {
  const { check, roll, hp } = healing;
  const { companion } = step.state;
  const attemptsLeft = companion.healingAttempts - 1;
  step.state = { ...step.state, companion: { ...companion, healingAttempts: attemptsLeft } };
  step.events.push({ type: 'companion_healing', check, roll, hp, attemptsLeft });
}

type CombatAction = Extract<
  GameAction,
  { type: 'attack' | 'flee' | 'companion_guard' | 'companion_heal' }
>;

function combatCommand(action: CombatAction): CombatCommand {
  switch (action.type) {
    case 'companion_guard':
      return { type: 'guard' };
    case 'companion_heal':
      return { type: 'heal' };
    default:
      return action;
  }
}

function combatTurn(
  state: GameState,
  action: CombatAction,
  rng: Rng,
  quests: QuestCatalog,
): ActionResult {
  const { combat } = state;
  if (combat === null) throw new Error('A turn needs a fight');

  const { outcome, roundOver, steps, fight } = resolveCombatTurn(
    {
      party: combat.party.map((id) => partyCombatant(state, id)),
      enemies: combat.enemies.map((id) => enemyCombatant(state, id)),
      turn: combat.turn,
    },
    state.player.stats,
    combatCommand(action),
    rng,
  );
  const round = combat.round + (roundOver && outcome === 'ongoing' ? 1 : 0);
  const step: Step = {
    state: { ...state, combat: { ...combat, round, turn: fight.turn } },
    events: [],
  };
  for (const { id, hp } of [...fight.party, ...fight.enemies]) setHitPoints(step, id, hp);
  for (const done of steps) {
    if (done.type === 'flee') {
      step.events.push({ type: 'ability_check', purpose: 'flee', check: done.check });
      continue;
    }
    if (done.type === 'guard') {
      step.events.push({ type: 'companion_guarding', armorClassBonus: done.armorClassBonus });
      continue;
    }
    if (done.type === 'healing') {
      recordHealing(step, done);
      continue;
    }
    const { attack } = done;
    step.events.push({ type: 'attack', attack });
    if (isDefeated(attack.targetHp) && combat.enemies.includes(attack.targetId)) {
      step.events.push({ type: 'enemy_fallen', enemyId: attack.targetId });
    }
    if (isDefeated(attack.targetHp) && attack.targetId === COMPANION_ID) {
      step.events.push({ type: 'companion_fallen' });
    }
  }
  if (outcome !== 'ongoing') endCombat(step, outcome, combat, quests);
  return step;
}

function withCompanionStatus(state: GameState, status: CompanionStatus): GameState {
  return { ...state, companion: { ...state.companion, status } };
}

/** Outside a fight; in one it is a turn (`combatTurn`). */
function companionHeal(state: GameState, rng: Rng): ActionResult {
  const { check, roll } = rollHealing(rng);
  const hp = roll ? heal(state.player.hp, roll.total) : state.player.hp;
  const step: Step = { state: { ...state, player: { ...state.player, hp } }, events: [] };
  recordHealing(step, { check, roll, hp });
  return step;
}

function rest(state: GameState, place: RestPlace): ActionResult {
  const hp = createHitPoints(state.player.hp.max);
  const step: Step = {
    state: {
      ...state,
      restPlace: place,
      player: { ...state.player, hp },
      companion: restedCompanion(state.companion),
    },
    events: [],
  };
  takeCoins(step, REST_COST[place]);
  step.events.push({ type: 'rested', place, hp });
  return step;
}

/**
 * After a defeat (docs/EXPANSION.md, section 12): the hero wakes up where they last rested, with
 * half of the HP and fewer coins. Quests and items stay, and the enemies of the lost fight are as
 * they were before anybody hurt them.
 */
function wakeUp(state: GameState): ActionResult {
  const { max } = state.player.hp;
  const hp: HitPoints = { current: Math.ceil(max / WAKE_UP_HP_DIVISOR), max };
  const step: Step = {
    state: { ...state, combat: null, player: { ...state.player, hp } },
    events: [],
  };
  for (const id of state.combat?.enemies ?? []) {
    changeEnemy(step, id, { hp: createHitPoints(enemyState(state, id).hp.max) });
  }
  takeCoins(step, Math.floor((state.player.coins * DEFEAT_COINS_PERCENT) / 100));
  step.events.push({ type: 'woke_up', place: state.restPlace, hp });
  reviveCompanion(step);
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
  // What was found for the quest and not needed after all.
  for (const itemId of new Set(definition.pickups.map((pickup) => pickup.itemId))) {
    const left = countItem(step.state.player.inventory, itemId);
    if (left > 0) takeItem(step, itemId, left);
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
      return attemptApproach(state, action, rng, quests);
    case 'turn_in_quest':
      return turnInQuest(state, questDefinition(quests, action.questId));
    case 'talk_to':
      return { state, events: [{ type: 'talked_to', characterId: action.characterId }] };
    case 'reach_place':
      return { state, events: [{ type: 'place_reached', placeId: action.placeId }] };
    case 'pick_up':
      return pickUp(state, questDefinition(quests, action.questId), action.pickupId);
    case 'open_chest':
      return openCampChest(state, action, rng);
    case 'recruit_companion':
      return {
        state: withCompanionStatus(state, 'following'),
        events: [{ type: 'companion_joined' }],
      };
    case 'dismiss_companion':
      return { state: withCompanionStatus(state, 'waiting'), events: [{ type: 'companion_left' }] };
    case 'companion_heal':
      return state.combat === null
        ? companionHeal(state, rng)
        : combatTurn(state, action, rng, quests);
    case 'start_combat':
      return startCombatAction(state, action);
    case 'attack':
    case 'flee':
    case 'companion_guard':
      return combatTurn(state, action, rng, quests);
    case 'rest':
      return rest(state, action.place);
    case 'wake_up':
      return wakeUp(state);
    case 'use_item':
      return useItem(state, action, rng);
    case 'spend_ability_point':
      return spendAbilityPoint(state, action.ability);
  }
}

/** Once her quest is completed, the companion can be asked to come along. */
function withCompanionMet(state: GameState): GameState {
  const met = state.quests[COMPANION_QUEST]?.status === 'completed';
  return met && state.companion.status === 'unmet'
    ? withCompanionStatus(state, 'available')
    : state;
}

/** The quests follow what the action has led to; their news come after its own events. */
function withQuestProgress(result: ActionResult, quests: QuestCatalog): ActionResult {
  const { state, events } = result;
  const settled = settleQuests(state, quests, {
    inventory: state.player.inventory,
    talkedTo: events.flatMap((event) => (event.type === 'talked_to' ? [event.characterId] : [])),
    reached: events.flatMap((event) => (event.type === 'place_reached' ? [event.placeId] : [])),
    defeated: events.flatMap((event) => (event.type === 'combat_ended' ? event.defeated : [])),
  });
  const next = settled.quests === state.quests ? state : { ...state, quests: settled.quests };
  return {
    state: withCompanionMet(next),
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
