import { z } from 'zod';
import {
  COMPANION_ID,
  COMPANION,
  COMPANION_QUEST,
  HERO_ID,
  ITEMS,
  QUESTS,
  companionAtLevel,
  createInitialGameState,
  isDefeated,
  objectiveTarget,
  questDefinition,
  questState,
  questStatus,
  restoreGameState,
  restoreProgress,
  spentAbilityPoints,
  type CombatState,
  type CompanionState,
  type EnemyStates,
  type GameState,
  type ItemId,
  type QuestDefinition,
  type QuestId,
  type QuestState,
  type Vec2,
} from '@tiny-realms/engine';
import { nextTracked } from '../quests/questView';
import { discoverAt, type DiscoveredRegions } from '../world/discovery';
import { REGION_IDS } from '../world/regions';
import { migrateSave } from './migrations';

/**
 * The adventure kept between visits (GDD stage 6: session saved in localStorage).
 *
 * Only what changes during play is stored: the rules (starting stats, levels, max HP, loot tables)
 * always come from the engine, and the saved parts are laid over a fresh `createInitialGameState()`.
 * What comes back from storage is external data, so it is validated with Zod and checked
 * against the engine's limits; anything that does not fit means no save at all.
 * A dialogue or a roll in progress is not saved: a loaded game resumes in the forest. Neither is
 * where the free-roaming enemies are on their routes.
 */
export const SAVE_KEY = 'tiny-realms.save';
export const SAVE_VERSION = 7;

const ITEM_IDS = Object.keys(ITEMS) as [ItemId, ...ItemId[]];
const count = z.number().int().min(0).max(9999);
const finite = z.number().finite();

const SavedQuestSchema = z.object({
  status: z.enum(['locked', 'available', 'active', 'ready_to_turn_in', 'completed']),
  known: z.boolean(),
  progress: z.record(z.string(), count),
  approach: z.string().nullable(),
  closed: z.array(z.string()),
});

const SavedEnemySchema = z.object({
  hp: count,
  disposition: z.enum(['hostile', 'neutral', 'friendly']),
  items: z.array(z.enum(ITEM_IDS)),
});

const SavedCombatSchema = z.object({
  encounterId: z.string(),
  round: z.number().int().min(1).max(999),
  turn: z.string(),
  party: z.array(z.string()),
  enemies: z.array(z.string()),
});

const SavedGameSchema = z.object({
  version: z.literal(SAVE_VERSION),
  rules: z.object({
    player: z.object({
      hp: count,
      coins: count,
      /** The level, the points left, the abilities and max HP follow from these two. */
      xp: count,
      spentPoints: z.object({
        strength: count,
        dexterity: count,
        charisma: count,
        constitution: count,
      }),
      inventory: z
        .array(z.object({ id: z.enum(ITEM_IDS), quantity: z.number().int().min(1) }))
        .max(ITEM_IDS.length),
    }),
    /** Her max HP follows from the hero's level. */
    companion: z.object({
      status: z.enum(['unmet', 'available', 'following', 'waiting']),
      hp: count,
      healingAttempts: count,
    }),
    /** By enemy id. An enemy that is not there yet is new to the world. */
    enemies: z.record(z.string(), SavedEnemySchema),
    /** By quest id. A quest that is not there yet starts from the beginning. */
    quests: z.record(z.string(), SavedQuestSchema),
    flags: z.array(z.string()),
    /** The quest items picked up from the ground, by pickup id. */
    taken: z.array(z.string()),
    chestOpened: z.boolean(),
    /** Also the lost fight of a fallen hero, who wakes up when the game is loaded. */
    combat: SavedCombatSchema.nullable(),
    restPlace: z.enum(['camp', 'inn']),
  }),
  hero: z.object({ x: finite, z: finite, facing: finite }),
  /** The final quest may change with the story, so an ending is closed by its quest. */
  dismissedEnding: z.string().nullable(),
  discoveredRegions: z.array(z.enum(REGION_IDS)).max(REGION_IDS.length),
  trackedQuest: z.string().nullable(),
  /** Where Mira has been with the hero, and has said something about it. */
  companionRegions: z.array(z.enum(REGION_IDS)).max(REGION_IDS.length),
});

export type SavedGame = z.infer<typeof SavedGameSchema>;

/** What the store needs to resume: the rules state and where the hero stood. */
export type LoadedGame = {
  readonly rules: GameState;
  readonly hero: Vec2 & { readonly facing: number };
  readonly dismissedEnding: QuestId | null;
  readonly discoveredRegions: DiscoveredRegions;
  readonly trackedQuest: QuestId | null;
  readonly companionRegions: DiscoveredRegions;
};

export function toSavedGame(
  rules: GameState,
  hero: Vec2 & { readonly facing: number },
  dismissedEnding: QuestId | null,
  discoveredRegions: DiscoveredRegions,
  trackedQuest: QuestId | null,
  companionRegions: DiscoveredRegions = [],
): SavedGame {
  return {
    version: SAVE_VERSION,
    rules: {
      player: {
        hp: rules.player.hp.current,
        coins: rules.player.coins,
        xp: rules.player.xp,
        spentPoints: spentAbilityPoints(rules.player.stats),
        inventory: rules.player.inventory.map(({ id, quantity }) => ({ id, quantity })),
      },
      companion: { ...rules.companion, hp: rules.companion.hp.current },
      enemies: Object.fromEntries(
        Object.entries(rules.enemies).map(([id, { hp, disposition, items }]) => [
          id,
          { hp: hp.current, disposition, items: [...items] },
        ]),
      ),
      quests: Object.fromEntries(
        Object.entries(rules.quests).map(([id, quest]) => [
          id,
          { ...quest, progress: { ...quest.progress }, closed: [...quest.closed] },
        ]),
      ),
      flags: [...rules.flags],
      taken: [...rules.taken],
      chestOpened: rules.chest.opened,
      combat: rules.combat && {
        ...rules.combat,
        party: [...rules.combat.party],
        enemies: [...rules.combat.enemies],
      },
      restPlace: rules.restPlace,
    },
    hero: { x: hero.x, z: hero.z, facing: hero.facing },
    dismissedEnding,
    discoveredRegions: [...discoveredRegions],
    trackedQuest,
    companionRegions: [...companionRegions],
  };
}

/** The world flags the quests can set. */
const WORLD_FLAGS: ReadonlySet<string> = new Set(
  Object.values(QUESTS).flatMap((quest) => [
    ...quest.setsFlags,
    ...quest.approaches.flatMap((approach) =>
      [
        ...approach.onSuccess,
        ...(approach.type === 'check'
          ? [...approach.onFailure, ...approach.onCriticalFailure]
          : []),
      ].flatMap((effect) => (effect.type === 'set_flag' ? [effect.flag] : [])),
    ),
  ]),
);

const PICKUP_IDS: ReadonlySet<string> = new Set(
  Object.values(QUESTS).flatMap((quest) => quest.pickups.map(({ id }) => id)),
);

/** Whether the saved state is possible for this quest: known objectives, targets and approaches. */
function questFits(definition: QuestDefinition, saved: QuestState): boolean {
  const targets = new Map(definition.objectives.map((o) => [o.id, objectiveTarget(o)]));
  return (
    Object.entries(saved.progress).every(([id, value]) => value <= (targets.get(id) ?? -1)) &&
    [...saved.closed, ...(saved.approach === null ? [] : [saved.approach])].every((way) =>
      definition.approaches.some(({ id }) => id === way),
    )
  );
}

/**
 * The saved enemies laid over fresh ones, or null when one of them cannot be. One with more HP than it
 * can have now is whole: its max HP may have been lowered since, and that is not worth losing the save.
 */
function restoreEnemies(
  fresh: EnemyStates,
  saved: Readonly<Record<string, z.infer<typeof SavedEnemySchema>>>,
): EnemyStates | null {
  const enemies = { ...fresh };
  for (const [id, { hp, disposition, items }] of Object.entries(saved)) {
    const enemy = Object.hasOwn(fresh, id) ? fresh[id] : undefined;
    if (!enemy) return null;
    if (items.length > enemy.items.length || !items.every((item) => enemy.items.includes(item))) {
      return null;
    }
    const current = Math.min(hp, enemy.hp.max);
    enemies[id] = { ...enemy, hp: { ...enemy.hp, current }, disposition, items };
  }
  return enemies;
}

/**
 * The saved companion with the max HP of the hero's level, or null when she cannot be. She is only
 * unconscious in a fight.
 */
function restoreCompanion(
  fresh: CompanionState,
  { status, hp, healingAttempts }: SavedGame['rules']['companion'],
  heroLevel: number,
  isFighting: boolean,
): CompanionState | null {
  const { max } = companionAtLevel(fresh, heroLevel).hp;
  if (hp < (isFighting ? 0 : 1) || hp > max || healingAttempts > COMPANION.healingAttempts)
    return null;
  return { status, hp: { current: hp, max }, healingAttempts };
}

/** Whether the saved fight can be: a fallen hero has just lost one, any other still has an enemy. */
function combatFits(
  combat: CombatState | null,
  enemies: EnemyStates,
  heroHp: number,
  companion: CompanionState,
): boolean {
  if (combat === null) return heroHp > 0;
  const { encounterId, turn, party, enemies: ids } = combat;
  const members = ids.flatMap((id) => (Object.hasOwn(enemies, id) ? (enemies[id] ?? []) : []));
  // Who follows may still not be in it: until stage 15 was finished, the hero fought alone.
  const [first, second, ...others] = party;
  const withCompanion = second === COMPANION_ID && companion.status === 'following';
  return (
    first === HERO_ID &&
    (second === undefined || withCompanion) &&
    others.length === 0 &&
    (turn === HERO_ID || (withCompanion && turn === COMPANION_ID && companion.hp.current > 0)) &&
    new Set(ids).size === members.length &&
    ids.length === members.length &&
    members.every((enemy) => enemy.encounterId === encounterId) &&
    members.some((enemy) => !isDefeated(enemy.hp))
  );
}

/** Rebuilds the game from a save of any version, or null when it is missing, broken or out of bounds. */
export function fromSavedGame(raw: unknown): LoadedGame | null {
  const parsed = SavedGameSchema.safeParse(migrateSave(raw));
  if (!parsed.success) return null;
  const { rules: saved, hero, dismissedEnding } = parsed.data;
  const fresh = createInitialGameState();
  const progress = restoreProgress(saved.player.xp, saved.player.spentPoints);
  if (progress === null) return null;
  const { maxHp, ...levels } = progress;

  const inventoryFits = saved.player.inventory.every(
    (entry, index, all) =>
      entry.quantity <= ITEMS[entry.id].maxQuantity &&
      all.findIndex((other) => other.id === entry.id) === index,
  );
  const enemies = restoreEnemies(fresh.enemies, saved.enemies);
  const isFighting = saved.combat?.party.includes(COMPANION_ID) ?? false;
  const companion = restoreCompanion(fresh.companion, saved.companion, levels.level, isFighting);
  if (saved.player.hp > maxHp || enemies === null || companion === null) return null;
  if (!combatFits(saved.combat, enemies, saved.player.hp, companion)) return null;
  const questsFit =
    Object.entries(saved.quests).every(
      ([id, quest]) => Object.hasOwn(QUESTS, id) && questFits(questDefinition(QUESTS, id), quest),
    ) &&
    saved.flags.every((flag) => WORLD_FLAGS.has(flag)) &&
    saved.taken.every((id) => PICKUP_IDS.has(id));
  if (!inventoryFits || !questsFit) return null;

  const rules = restoreGameState({
    player: {
      ...levels,
      hp: { current: saved.player.hp, max: maxHp },
      coins: saved.player.coins,
      inventory: saved.player.inventory,
    },
    companion,
    enemies,
    quests: { ...fresh.quests, ...saved.quests },
    flags: [...new Set(saved.flags)],
    taken: [...new Set(saved.taken)],
    chest: { ...fresh.chest, opened: saved.chestOpened },
    restPlace: saved.restPlace,
    combat: saved.combat,
  });
  // Nobody has met her without completing her quest.
  const isMet = questStatus(rules, COMPANION_QUEST) === 'completed';
  if (isMet !== (rules.companion.status !== 'unmet')) return null;
  // Whoever saved in a region has been there, even if the save does not say so.
  const discoveredRegions = discoverAt([...new Set(parsed.data.discoveredRegions)], hero);
  const { trackedQuest: tracked } = parsed.data;
  // Only a choice of the player, so a wrong one is not worth losing the save.
  const trackedQuest =
    tracked !== null && Object.hasOwn(QUESTS, tracked) && questState(rules, tracked).known
      ? tracked
      : nextTracked(rules, null);
  return {
    rules,
    hero,
    dismissedEnding,
    discoveredRegions,
    trackedQuest,
    companionRegions: [...new Set(parsed.data.companionRegions)],
  };
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storage(): Storage | undefined {
  try {
    // Only a browser page has one; outside it (Node) even looking warns.
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    // Storage can be blocked by the browser.
    return undefined;
  }
}

export function readSave(store: Storage | undefined = storage()): LoadedGame | null {
  try {
    const raw = store?.getItem(SAVE_KEY);
    return raw ? fromSavedGame(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeSave(save: SavedGame, store: Storage | undefined = storage()): void {
  try {
    store?.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Full or blocked storage: the game goes on, only unsaved.
  }
}

export function clearSave(store: Storage | undefined = storage()): void {
  try {
    store?.removeItem(SAVE_KEY);
  } catch {
    // Nothing to do: there is no save to worry about.
  }
}
