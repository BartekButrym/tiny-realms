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
import { REGION_NAMES } from '../../apps/web/src/game/text/labels';
import { NPC_PROFILES } from '../../apps/server/src/game-master/profiles';
import { QUEST_TEXTS } from '../../apps/server/src/game-master/world';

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
    expect([...GM_REGION_IDS].sort()).toEqual(Object.keys(REGION_NAMES).sort());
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
