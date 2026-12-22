import { z } from 'zod';
import {
  ITEMS,
  createInitialGameState,
  type GameState,
  type ItemId,
  type Vec2,
} from '@tiny-realms/engine';
import { START_REGIONS, discoverAt, type DiscoveredRegions } from '../world/discovery';
import { REGION_IDS } from '../world/regions';

/**
 * The adventure kept between visits (GDD stage 6: session saved in localStorage).
 *
 * Only what changes during play is stored: the rules (stats, max HP, loot tables) always come
 * from the engine, and the saved parts are laid over a fresh `createInitialGameState()`.
 * What comes back from storage is external data, so it is validated with Zod and checked
 * against the engine's limits; anything that does not fit means no save at all.
 * A dialogue or a roll in progress is not saved: a loaded game resumes in the forest.
 */
export const SAVE_KEY = 'tiny-realms.save';
export const SAVE_VERSION = 1;

const ITEM_IDS = Object.keys(ITEMS) as [ItemId, ...ItemId[]];
const count = z.number().int().min(0).max(9999);
const finite = z.number().finite();

const SavedGameSchema = z.object({
  version: z.literal(SAVE_VERSION),
  rules: z.object({
    player: z.object({
      hp: count,
      coins: count,
      inventory: z
        .array(z.object({ id: z.enum(ITEM_IDS), quantity: z.number().int().min(1) }))
        .max(ITEM_IDS.length),
    }),
    goblin: z.object({
      hp: count,
      alive: z.boolean(),
      hasAmulet: z.boolean(),
      disposition: z.enum(['hostile', 'neutral', 'friendly']),
    }),
    quest: z.enum(['not_started', 'active', 'amulet_found', 'completed']),
    chestOpened: z.boolean(),
    combatRound: z.number().int().min(1).max(999).nullable(),
  }),
  hero: z.object({ x: finite, z: finite, facing: finite }),
  endingDismissed: z.boolean(),
  /** Optional: saves from before the world map have none (docs/ARCHITECTURE.md, decision 76). */
  discoveredRegions: z
    .array(z.enum(REGION_IDS))
    .max(REGION_IDS.length)
    .default([...START_REGIONS]),
});

export type SavedGame = z.infer<typeof SavedGameSchema>;

/** What the store needs to resume: the rules state and where the hero stood. */
export type LoadedGame = {
  readonly rules: GameState;
  readonly hero: Vec2 & { readonly facing: number };
  readonly endingDismissed: boolean;
  readonly discoveredRegions: DiscoveredRegions;
};

export function toSavedGame(
  rules: GameState,
  hero: Vec2 & { readonly facing: number },
  endingDismissed: boolean,
  discoveredRegions: DiscoveredRegions,
): SavedGame {
  return {
    version: SAVE_VERSION,
    rules: {
      player: {
        hp: rules.player.hp.current,
        coins: rules.player.coins,
        inventory: rules.player.inventory.map(({ id, quantity }) => ({ id, quantity })),
      },
      goblin: {
        hp: rules.goblin.hp.current,
        alive: rules.goblin.alive,
        hasAmulet: rules.goblin.hasAmulet,
        disposition: rules.goblin.disposition,
      },
      quest: rules.quest.status,
      chestOpened: rules.chest.opened,
      combatRound: rules.combat?.round ?? null,
    },
    hero: { x: hero.x, z: hero.z, facing: hero.facing },
    endingDismissed,
    discoveredRegions: [...discoveredRegions],
  };
}

/** Rebuilds the game from a save, or null when it is missing, broken or out of bounds. */
export function fromSavedGame(raw: unknown): LoadedGame | null {
  const parsed = SavedGameSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { rules: saved, hero, endingDismissed } = parsed.data;
  const fresh = createInitialGameState();

  const inventoryFits = saved.player.inventory.every(
    (entry, index, all) =>
      entry.quantity <= ITEMS[entry.id].maxQuantity &&
      all.findIndex((other) => other.id === entry.id) === index,
  );
  const hpFits =
    saved.player.hp <= fresh.player.hp.max &&
    saved.goblin.hp <= fresh.goblin.hp.max &&
    // A save is never written for a fallen hero (see `shouldKeepSave`).
    saved.player.hp > 0;
  if (!inventoryFits || !hpFits) return null;

  const rules: GameState = {
    player: {
      ...fresh.player,
      hp: { ...fresh.player.hp, current: saved.player.hp },
      coins: saved.player.coins,
      inventory: saved.player.inventory,
    },
    goblin: {
      ...fresh.goblin,
      hp: { ...fresh.goblin.hp, current: saved.goblin.hp },
      alive: saved.goblin.alive,
      hasAmulet: saved.goblin.hasAmulet,
      disposition: saved.goblin.disposition,
    },
    quest: { ...fresh.quest, status: saved.quest },
    chest: { ...fresh.chest, opened: saved.chestOpened },
    combat: saved.combatRound === null ? null : { round: saved.combatRound },
  };
  // Whoever saved in a region has been there, even if the save does not say so.
  const discoveredRegions = discoverAt([...new Set(parsed.data.discoveredRegions)], hero);
  return { rules, hero, endingDismissed, discoveredRegions };
}

/** A fallen hero leaves no save: a reload must not undo the defeat. */
export function shouldKeepSave(rules: GameState): boolean {
  return rules.player.hp.current > 0;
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
