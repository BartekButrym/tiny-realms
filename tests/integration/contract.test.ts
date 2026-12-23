import { describe, expect, it } from 'vitest';
import {
  ABILITIES,
  BRIDGE_COINS,
  BRIDGE_TIMBER,
  ITEMS,
  QUESTS,
  REST_COST,
  type GameAction,
} from '@tiny-realms/engine';
import {
  GM_ABILITIES,
  GM_ITEM_IDS,
  GM_QUEST_APPROACHES,
  GM_REGION_IDS,
  GM_REST_PLACES,
  GM_WORLD_FLAGS,
  type GameMasterEngineAction,
} from '@tiny-realms/shared';
import { REGION_IDS } from '../../apps/web/src/game/world/regions';
import { NPC_PROFILES } from '../../apps/server/src/game-master/profiles';
import {
  POLISH_ITEMS,
  POLISH_NPCS,
  POLISH_QUESTS,
  POLISH_REGIONS,
} from '../../apps/server/src/game-master/language';
import { QUEST_TEXTS } from '../../apps/server/src/game-master/world';
import { pl } from '../../apps/web/src/i18n/pl';

/** The contract repeats the ids of the engine, as neither package may import the other. */
describe('the Game Master contract and the engine', () => {
  it('have the same quests and approaches', () => {
    const approaches = Object.values(QUESTS).map((q) => [q.id, q.approaches.map(({ id }) => id)]);
    expect(GM_QUEST_APPROACHES).toEqual(Object.fromEntries(approaches));
  });

  it('have the same world flags', () => {
    const flags = Object.values(QUESTS).flatMap(({ approaches, setsFlags }) => [
      ...setsFlags,
      ...approaches.flatMap(({ onSuccess }) =>
        onSuccess.flatMap((effect) => (effect.type === 'set_flag' ? [effect.flag] : [])),
      ),
    ]);
    expect([...GM_WORLD_FLAGS].sort()).toEqual([...new Set(flags)].sort());
  });

  it('have the same items, abilities and places to rest', () => {
    expect([...GM_ITEM_IDS].sort()).toEqual(Object.keys(ITEMS).sort());
    expect([...GM_ABILITIES].sort()).toEqual([...ABILITIES].sort());
    expect([...GM_REST_PLACES].sort()).toEqual(Object.keys(REST_COST).sort());
  });

  it('have the same regions', () => {
    expect([...GM_REGION_IDS].sort()).toEqual([...REGION_IDS].sort());
  });

  it('agree on what an action looks like', () => {
    // A type check: an action of the contract goes to the engine as it is.
    const toEngine = (action: GameMasterEngineAction): GameAction => action;
    expect(toEngine({ type: 'rest', place: 'inn' })).toEqual({ type: 'rest', place: 'inn' });
  });
});

describe('the numbers in the texts of the server', () => {
  it('are those of the engine', () => {
    const { about, ways } = QUEST_TEXTS.broken_bridge;
    expect(about).toContain(`${BRIDGE_TIMBER} bundles of timber`);
    expect(about).toContain(`${BRIDGE_COINS} coins`);
    expect(ways.bring_timber.attempt).toContain(`${BRIDGE_TIMBER} bundles`);
    expect(NPC_PROFILES.innkeeper.knowledge).toContain(`${REST_COST.inn} coins`);
    expect(ways.pay_masons.attempt).toContain(`${BRIDGE_COINS} coins`);
  });
});

describe('the Polish names the server knows', () => {
  it('are those the player reads', () => {
    const lower = (names: object) =>
      Object.fromEntries(
        Object.entries(names).map(([id, name]) => [id, String(name).toLowerCase()]),
      );
    expect(POLISH_REGIONS).toEqual(pl.places.regions);
    expect(POLISH_QUESTS).toEqual(
      Object.fromEntries(Object.entries(pl.quests).map(([id, { title }]) => [id, title])),
    );
    expect(lower(POLISH_ITEMS)).toEqual(lower(pl.labels.items));
    const names = Object.entries(POLISH_NPCS).map(([id, { name }]) => [id, name]);
    expect(Object.fromEntries(names)).toEqual(pl.labels.speakers);
  });
});
