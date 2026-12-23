import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createSeededRng,
  rngForRolls,
  gainXp,
  questState,
  raiseAbility,
  type CompanionState,
  type GameAction,
  type GameState,
} from '@tiny-realms/engine';
import { withMiraFollowing, withMiraRescued } from '../../test/companion';
import { fightWith, withEnemy, withEnemyHp } from '../../test/enemies';
import { AMULET_FOUND, withAmuletQuest } from '../../test/quests';
import { getRegion } from '../world/regions';
import savesV1 from './fixtures/savesV1.json';
import savesV2 from './fixtures/savesV2.json';
import savesV3 from './fixtures/savesV3.json';
import savesV4 from './fixtures/savesV4.json';
import savesV5 from './fixtures/savesV5.json';
import savesV6 from './fixtures/savesV6.json';
import { SAVE_KEY, clearSave, fromSavedGame, readSave, toSavedGame, writeSave } from './saveGame';

const fresh = createInitialGameState();
const midQuest: GameState = {
  ...withAmuletQuest(fresh, AMULET_FOUND),
  player: {
    ...fresh.player,
    hp: { ...fresh.player.hp, current: fresh.player.hp.max - 3 },
    coins: 12,
    inventory: [
      { id: 'ranger_amulet', quantity: 1 },
      { id: 'health_potion', quantity: 2 },
    ],
  },
  enemies: withEnemyHp(
    withEnemy(fresh, 'goblin', { items: [], disposition: 'friendly' }),
    'lake_crab_1',
    0,
  ).enemies,
  chest: { opened: true },
  restPlace: 'inn',
};
const found = ['forgotten_forest', 'birchford'] as const;
const hero = { x: -3.5, z: -4.25, facing: 1.2 };
const save = (rules: GameState, tracked: string | null = 'lost_amulet') =>
  toSavedGame(rules, hero, null, found, tracked);

describe('saved game', () => {
  beforeEach(() => localStorage.clear());

  it('comes back as the same adventure, with the rules from the engine', () => {
    const loaded = fromSavedGame(JSON.parse(JSON.stringify(save(midQuest))));
    expect(loaded).toEqual({
      rules: midQuest,
      hero,
      dismissedEnding: null,
      discoveredRegions: found,
      trackedQuest: 'lost_amulet',
      companionRegions: [],
    });
  });

  it('keeps the XP, the level, the spent points and those still waiting', () => {
    const levelled = raiseAbility(gainXp(midQuest.player, 250), 'constitution');
    const loaded = fromSavedGame(
      JSON.parse(JSON.stringify(save({ ...midQuest, player: levelled }))),
    );
    expect(loaded?.rules.player).toEqual(levelled);
    expect(levelled).toMatchObject({ level: 3, unspentPoints: 1, hp: { current: 23, max: 26 } });
  });

  it('refuses levels and abilities nobody could have', () => {
    const good = save({ ...midQuest, player: gainXp(midQuest.player, 100) });
    const withPlayer = (patch: object) =>
      fromSavedGame({
        ...good,
        rules: { ...good.rules, player: { ...good.rules.player, ...patch } },
      });
    const none = good.rules.player.spentPoints;
    expect(withPlayer({ spentPoints: { ...none, charisma: 1 } })).not.toBeNull();
    expect(withPlayer({ spentPoints: { ...none, charisma: 2 } })).toBeNull();
    expect(withPlayer({ spentPoints: { ...none, charisma: -1 } })).toBeNull();
    expect(withPlayer({ xp: 700, spentPoints: { ...none, strength: 4 } })).toBeNull();
    expect(withPlayer({ xp: -1 })).toBeNull();
    expect(withPlayer({ xp: undefined })).toBeNull();
    expect(withPlayer({ hp: 23 })).toBeNull();
  });

  it('keeps a fight in progress', () => {
    const hurt = withEnemyHp(fresh, 'fen_bat_2', 0);
    const combat = { ...fightWith(fresh, 'fen_bats'), round: 3 };
    const fighting: GameState = { ...hurt, combat };
    expect(fromSavedGame(JSON.parse(JSON.stringify(save(fighting))))?.rules).toEqual(fighting);
  });

  it('keeps Mira: whether she follows, her HP and her healing attempts', () => {
    const patch = { hp: { current: 9, max: 16 }, healingAttempts: 1 };
    for (const rules of [withMiraRescued(), withMiraFollowing(undefined, patch)]) {
      expect(fromSavedGame(JSON.parse(JSON.stringify(save(rules))))?.rules).toEqual(rules);
    }
  });

  it('refuses a companion who cannot be', () => {
    const good = save(withMiraFollowing());
    const withCompanion = (patch: object, from = good) =>
      fromSavedGame({
        ...from,
        rules: { ...from.rules, companion: { ...from.rules.companion, ...patch } },
      });
    expect(withCompanion({})).not.toBeNull();
    expect(withCompanion({ status: 'waiting' })).not.toBeNull();
    expect(withCompanion({ status: 'asleep' })).toBeNull();
    expect(withCompanion({ hp: 17 })).toBeNull();
    expect(withCompanion({ hp: 0 })).toBeNull();
    expect(withCompanion({ healingAttempts: 4 })).toBeNull();
    // Nobody has rescued her in this one.
    expect(withCompanion({ status: 'following' }, save(midQuest))).toBeNull();
  });

  it('refuses broken, foreign or impossible saves', () => {
    const good = save(midQuest);
    expect(fromSavedGame(null)).toBeNull();
    expect(fromSavedGame({ ...good, version: 99 })).toBeNull();
    const tooMuchHp = structuredClone(good);
    tooMuchHp.rules.player.hp = 999;
    expect(fromSavedGame(tooMuchHp)).toBeNull();
    const twoAmulets = structuredClone(good);
    twoAmulets.rules.player.inventory[0] = { id: 'ranger_amulet', quantity: 2 };
    expect(fromSavedGame(twoAmulets)).toBeNull();
    const unknownItem = structuredClone(good) as unknown as {
      rules: { player: { inventory: { id: string; quantity: number }[] } };
    };
    unknownItem.rules.player.inventory.push({ id: 'dragon_egg', quantity: 1 });
    expect(fromSavedGame(unknownItem)).toBeNull();
  });

  it('refuses quests that cannot be', () => {
    const good = save(midQuest);
    const withQuests = (quests: object, flags: readonly string[] = []) =>
      fromSavedGame({ ...good, rules: { ...good.rules, quests, flags } });
    const amulet = good.rules.quests.lost_amulet;
    expect(withQuests({ lost_amulet: amulet })).not.toBeNull();
    expect(withQuests({ lost_amulet: amulet, dragon: amulet })).toBeNull();
    expect(withQuests({ constructor: amulet })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, status: 'amulet_found' } })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, approach: 'bribe' } })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, closed: ['steal_amulet'] } })).not.toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, closed: ['bribe'] } })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, progress: { amulet: 2 } } })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, progress: { ring: 1 } } })).toBeNull();
    expect(withQuests({ lost_amulet: amulet }, ['moon_fell'])).toBeNull();
  });

  it('starts a quest the save does not know yet, and follows what is in the bag', () => {
    const good = save(midQuest);
    const older = fromSavedGame({ ...good, rules: { ...good.rules, quests: {} } });
    expect(older && questState(older.rules, 'lost_amulet')).toEqual({
      status: 'available',
      known: true,
      progress: { amulet: 1 },
      approach: null,
      closed: [],
    });
    const emptyBag = structuredClone(good);
    emptyBag.rules.player.inventory = [];
    const loaded = fromSavedGame(emptyBag);
    expect(loaded && questState(loaded.rules, 'lost_amulet').status).toBe('active');
  });

  it('keeps what was found and what has failed, and refuses finds that cannot be', () => {
    const questId = 'broken_bridge';
    const act = (state: GameState, action: GameAction, roll = 1) =>
      applyAction(state, action, rngForRolls([{ sides: 20, value: roll }])).state;
    let state = act(fresh, { type: 'talk_to', characterId: 'elder' });
    state = act(state, { type: 'pick_up', questId, pickupId: 'timber_ruins' });
    state = act(state, { type: 'attempt_approach', questId, approachId: 'lift_stones' });
    const good = JSON.parse(JSON.stringify(save(state))) as ReturnType<typeof save>;
    expect(fromSavedGame(good)?.rules).toEqual(state);
    expect(state).toMatchObject({
      taken: ['timber_ruins'],
      quests: { broken_bridge: { closed: ['lift_stones'], known: true } },
    });
    expect(fromSavedGame({ ...good, rules: { ...good.rules, taken: ['excalibur'] } })).toBeNull();
  });

  it('picks a quest to track when the saved one is none', () => {
    for (const tracked of [null, 'dragon', 'toString']) {
      expect(fromSavedGame(save(midQuest, tracked))?.trackedQuest).toBe('lost_amulet');
    }
  });

  it('keeps a defeat, so that a reload does not undo it', () => {
    const player = { ...fresh.player, hp: { ...fresh.player.hp, current: 0 } };
    const fallen: GameState = { ...fresh, player, combat: fightWith(fresh, 'lake_crabs') };
    expect(fromSavedGame(save(fallen))?.rules).toEqual(fallen);
    // Nobody is down without having lost a fight.
    expect(fromSavedGame(save({ ...fallen, combat: null }))).toBeNull();
  });

  it('refuses enemies and fights that cannot be', () => {
    const good = save({ ...fresh, combat: fightWith(fresh, 'lake_crabs') });
    const withRules = (patch: object) =>
      fromSavedGame({ ...good, rules: { ...good.rules, ...patch } });
    const { enemies, combat } = good.rules;
    const goblin = { hp: 9, disposition: 'neutral', items: ['ranger_amulet'] };
    expect(withRules({ enemies: { ...enemies, goblin } })).not.toBeNull();
    expect(withRules({ enemies: { ...enemies, dragon: goblin } })).toBeNull();
    expect(withRules({ enemies: { ...enemies, toString: goblin } })).toBeNull();
    const rich = { ...goblin, items: ['ranger_amulet', 'ranger_amulet'] };
    expect(withRules({ enemies: { ...enemies, goblin: rich } })).toBeNull();
    const crabWithAmulet = { ...goblin, hp: 7 };
    expect(withRules({ enemies: { ...enemies, lake_crab_1: crabWithAmulet } })).toBeNull();

    for (const patch of [
      { encounterId: 'fen_bats' },
      { enemies: ['lake_crab_1', 'goblin'] },
      { enemies: ['lake_crab_1', 'lake_crab_1'] },
      { enemies: ['dragon'] },
      { enemies: [] },
      { party: ['player', 'dragon'] },
      { party: [] },
      { turn: 'lake_crab_1' },
      { round: 0 },
    ]) {
      expect(withRules({ combat: { ...combat, ...patch } }), JSON.stringify(patch)).toBeNull();
    }
    expect(withRules({ restPlace: 'moon' })).toBeNull();
  });

  it('keeps an adventure from when the skulls had 6 HP: they are whole, or as hurt as they were', () => {
    const good = save({ ...midQuest, combat: fightWith(midQuest, 'mine_skulls') });
    const skull = { disposition: 'hostile', items: [] };
    const enemies = {
      ...good.rules.enemies,
      arena_skull_1: { ...skull, hp: 6 },
      mine_skull_1: { ...skull, hp: 6 },
      mine_skull_2: { ...skull, hp: 2 },
    };
    const loaded = fromSavedGame({ ...good, rules: { ...good.rules, enemies } });
    expect(loaded?.rules).toMatchObject({
      player: midQuest.player,
      combat: good.rules.combat,
      enemies: {
        arena_skull_1: { hp: { current: 5, max: 5 } },
        mine_skull_1: { hp: { current: 5, max: 5 } },
        mine_skull_2: { hp: { current: 2, max: 5 } },
      },
    });
  });

  it('starts an enemy the save does not know yet unhurt', () => {
    const good = save(midQuest);
    const loaded = fromSavedGame({ ...good, rules: { ...good.rules, enemies: {} } });
    expect(loaded?.rules.enemies).toEqual(fresh.enemies);
  });

  it('lives in localStorage and survives unreadable data', () => {
    writeSave(toSavedGame(midQuest, hero, 'lost_amulet', found, 'lost_amulet'));
    expect(readSave()?.dismissedEnding).toBe('lost_amulet');
    localStorage.setItem(SAVE_KEY, '{oops');
    expect(readSave()).toBeNull();
    clearSave();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

/** The HP an enemy comes back with: the skulls had 6 until stage 17, and 5 is whole now. */
const savedHp = (id: string, hp: number) => ({
  current: Math.min(hp, fresh.enemies[id]?.hp.max ?? 0),
});

type OldGoblin = { hp: number; alive: boolean; hasAmulet: boolean; disposition: string };
const migratedGoblin = ({ hp, hasAmulet, disposition }: OldGoblin) => ({
  hp: { current: hp, max: 9 },
  items: hasAmulet ? ['ranger_amulet'] : [],
  disposition,
});

/** Written by the game as it was before stage 11 (commit ab6e26e). */
describe('a version 1 save', () => {
  it.each([
    ['notStarted', 'available', 0, null],
    ['active', 'active', 0, null],
    ['inCombat', 'active', 0, null],
    ['amuletFound', 'ready_to_turn_in', 1, 'persuade_goblin'],
    ['completedByPersuasion', 'completed', 1, 'persuade_goblin'],
    ['completedByTheft', 'completed', 1, 'steal_amulet'],
    ['completedByCombat', 'completed', 1, 'fight_goblin'],
    ['foundBeforeTheRanger', 'available', 1, 'steal_amulet'],
    ['beforeTheWorldMap', 'ready_to_turn_in', 1, 'persuade_goblin'],
  ] as const)('"%s" becomes %s', (name, status, amulet, approach) => {
    const loaded = fromSavedGame(savesV1[name]);
    expect(loaded && questState(loaded.rules, 'lost_amulet')).toEqual({
      status,
      known: true,
      progress: { amulet },
      approach,
      closed: [],
    });
  });

  it.each(Object.entries(savesV1))('"%s" keeps everything else', (_, old) => {
    // A completed quest brings its XP, and with level 2 come 2 HP.
    const gained = old.rules.quest === 'completed' ? 2 : 0;
    const loaded = fromSavedGame(old);
    const { player, goblin, chestOpened, combatRound } = old.rules;
    expect(loaded).toMatchObject({
      hero: old.hero,
      dismissedEnding: old.endingDismissed ? 'lost_amulet' : null,
      trackedQuest: 'lost_amulet',
      rules: {
        player: {
          hp: { current: player.hp + gained },
          coins: player.coins,
          inventory: player.inventory,
        },
        enemies: { goblin: migratedGoblin(goblin) },
        chest: { opened: chestOpened },
        flags: [],
      },
    });
    expect(loaded?.rules.combat?.round ?? null).toBe(combatRound);
  });

  it('goes on to the end: the amulet found early is handed over', () => {
    const loaded = fromSavedGame(savesV1.foundBeforeTheRanger);
    if (!loaded) throw new Error('not loaded');
    const rng = createSeededRng(1);
    const questId = 'lost_amulet';
    const accepted = applyAction(loaded.rules, { type: 'accept_quest', questId }, rng).state;
    const done = applyAction(accepted, { type: 'turn_in_quest', questId }, rng).state;
    expect(questState(done, questId).status).toBe('completed');
    expect(done.player.coins).toBe(10);
  });

  it('from before the world map knows the forest and the place it was made in', () => {
    const old = savesV1.beforeTheWorldMap;
    expect(fromSavedGame(old)?.discoveredRegions).toEqual(['forgotten_forest']);
    const inVillage = { ...old, hero: { ...getRegion('birchford').center, facing: 0 } };
    expect(fromSavedGame(inVillage)?.discoveredRegions).toEqual(['forgotten_forest', 'birchford']);
  });

  it('is refused when it is broken', () => {
    const { active } = savesV1;
    expect(fromSavedGame({ ...active, hero: null })).toBeNull();
    expect(fromSavedGame({ ...active, rules: { ...active.rules, quest: 'lost' } })).toBeNull();
    const player = { ...active.rules.player, hp: 999 };
    expect(fromSavedGame({ ...active, rules: { ...active.rules, player } })).toBeNull();
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...active, rules: {} }));
    expect(readSave()).toBeNull();
    localStorage.clear();
  });
});

/** Written by the game as it was before stage 12 (commit 55be28e). */
describe('a version 2 save', () => {
  it.each(Object.entries(savesV2))('"%s" gets the XP it has earned', (_, old) => {
    const loaded = fromSavedGame(old);
    const { player, quests, flags, chestOpened, combatRound } = old.rules;
    const completed = quests.lost_amulet.status === 'completed';
    expect(loaded?.rules.player).toEqual({
      ...createInitialGameState().player,
      ...(completed
        ? { xp: 100, level: 2, unspentPoints: 1, hp: { current: player.hp + 2, max: 22 } }
        : { xp: 0, level: 1, unspentPoints: 0, hp: { current: player.hp, max: 20 } }),
      coins: player.coins,
      inventory: player.inventory,
    });
    expect(loaded).toMatchObject({
      hero: old.hero,
      dismissedEnding: old.endingDismissed ? 'lost_amulet' : null,
      discoveredRegions: old.discoveredRegions,
      trackedQuest: old.trackedQuest,
      rules: { quests, flags, chest: { opened: chestOpened } },
    });
    expect(loaded?.rules.combat?.round ?? null).toBe(combatRound);
  });

  it('is the same as the version 1 save it came from', () => {
    for (const [name, old] of Object.entries(savesV1)) {
      expect(fromSavedGame(old), name).toEqual(
        fromSavedGame(savesV2[name as keyof typeof savesV2]),
      );
    }
  });

  it('does not bring a fallen hero back, nor allow more HP than there could be', () => {
    const { completedByCombat: old } = savesV2;
    for (const hp of [0, 21, 999]) {
      const player = { ...old.rules.player, hp };
      expect(fromSavedGame({ ...old, rules: { ...old.rules, player } }), `${hp} HP`).toBeNull();
    }
  });
});

/** Written by the game as it was before stage 13 (commit b8fa658). */
describe('a version 3 save', () => {
  it.each(Object.entries(savesV3))(
    '"%s" keeps everything, the goblin now among others',
    (_, old) => {
      const { player, goblin, quests, flags, chestOpened, combatRound } = old.rules;
      const loaded = fromSavedGame(old);
      expect(loaded).toMatchObject({
        hero: old.hero,
        dismissedEnding: old.endingDismissed ? 'lost_amulet' : null,
        discoveredRegions: old.discoveredRegions,
        trackedQuest: old.trackedQuest,
        rules: {
          player: {
            hp: { current: player.hp },
            coins: player.coins,
            xp: player.xp,
            inventory: player.inventory,
          },
          quests,
          flags,
          chest: { opened: chestOpened },
          restPlace: 'camp',
        },
      });
      expect(loaded?.rules.enemies).toEqual({
        ...fresh.enemies,
        goblin: { ...fresh.enemies.goblin, ...migratedGoblin(goblin) },
      });
      expect(loaded?.rules.combat).toEqual(
        combatRound === null ? null : { ...fightWith(fresh, 'goblin'), round: combatRound },
      );
    },
  );

  it('is the same as the version 1 and 2 saves it came from', () => {
    for (const [name, old] of Object.entries({ ...savesV1, ...savesV2 })) {
      expect(fromSavedGame(old), name).toEqual(
        fromSavedGame(savesV3[name as keyof typeof savesV3]),
      );
    }
  });

  it('goes on with the fight it was made in', () => {
    const loaded = fromSavedGame(savesV3.lateFightRoundThree);
    if (!loaded) throw new Error('not loaded');
    const attack = { type: 'attack', targetId: 'goblin' } as const;
    const { state, events } = applyAction(loaded.rules, attack, createSeededRng(3));
    expect(events[0]?.type).toBe('attack');
    expect(state.combat?.round ?? 4).toBe(4);
  });

  it('is refused for a fallen hero: such saves were never written', () => {
    const { inCombat: old } = savesV3;
    const player = { ...old.rules.player, hp: 0 };
    expect(fromSavedGame({ ...old, rules: { ...old.rules, player } })).toBeNull();
  });
});

/** Written by the game as it was before stage 14 (commit c63cf5f). */
describe('a version 4 save', () => {
  it.each(Object.entries(savesV4))('"%s" keeps everything', (_, old) => {
    const { player, enemies, quests, flags, chestOpened, combat, restPlace } = old.rules;
    const loaded = fromSavedGame(old);
    expect(loaded).toMatchObject({
      hero: old.hero,
      dismissedEnding: old.endingDismissed ? 'lost_amulet' : null,
      discoveredRegions: old.discoveredRegions,
      trackedQuest: old.trackedQuest,
      rules: {
        player: {
          hp: { current: player.hp },
          coins: player.coins,
          xp: player.xp,
          inventory: player.inventory,
        },
        quests: { lost_amulet: { ...quests.lost_amulet, closed: [] } },
        flags,
        taken: [],
        chest: { opened: chestOpened },
        combat,
        restPlace,
      },
    });
    for (const [id, enemy] of Object.entries(enemies)) {
      expect(loaded?.rules.enemies[id], id).toMatchObject({ ...enemy, hp: savedHp(id, enemy.hp) });
    }
  });

  it('is the same as the older saves it came from', () => {
    for (const [name, old] of Object.entries(savesV3)) {
      expect(fromSavedGame(old), name).toEqual(
        fromSavedGame(savesV4[name as keyof typeof savesV4]),
      );
    }
  });

  it('opens the new quests, which nobody has told the hero about yet', () => {
    const loaded = fromSavedGame(savesV4.stayedInTheForest);
    expect(loaded && questState(loaded.rules, 'broken_bridge')).toMatchObject({
      status: 'available',
      known: false,
    });
  });

  it('is refused when it is broken', () => {
    const { active } = savesV4;
    expect(fromSavedGame({ ...active, endingDismissed: 'yes' })).toBeNull();
    expect(fromSavedGame({ ...active, rules: { ...active.rules, enemies: null } })).toBeNull();
  });
});

/** Written by the game as it was before stage 15 (commit 5446824). */
describe('a version 5 save', () => {
  it.each(Object.entries(savesV5))('"%s" keeps everything', (_, old) => {
    const { player, enemies, quests, flags, taken, chestOpened, combat, restPlace } = old.rules;
    const loaded = fromSavedGame(old);
    expect(loaded).toMatchObject({
      hero: old.hero,
      dismissedEnding: old.dismissedEnding,
      discoveredRegions: old.discoveredRegions,
      trackedQuest: old.trackedQuest,
      rules: {
        player: {
          hp: { current: player.hp },
          coins: player.coins,
          xp: player.xp,
          inventory: player.inventory,
        },
        quests,
        flags,
        taken,
        chest: { opened: chestOpened },
        combat,
        restPlace,
      },
    });
    for (const [id, enemy] of Object.entries(enemies)) {
      // Nobody has been to the end of the mine in these, and the cyclops waits there in peace now.
      const disposition = id === 'mine_cyclops' ? 'neutral' : enemy.disposition;
      expect(loaded?.rules.enemies[id], id).toMatchObject({
        ...enemy,
        disposition,
        hp: savedHp(id, enemy.hp),
      });
    }
  });

  it('is the same as the older saves it came from', () => {
    for (const [name, old] of Object.entries(savesV4)) {
      expect(fromSavedGame(old), name).toEqual(
        fromSavedGame(savesV5[name as keyof typeof savesV5]),
      );
    }
  });

  it('has Mira available once lost_healer is completed, rested and as strong as the level says', () => {
    // 250 XP: level 3.
    expect(fromSavedGame(savesV5.healerRescued)?.rules.companion).toEqual({
      status: 'available',
      hp: { current: 18, max: 18 },
      healingAttempts: 3,
    });
    expect(fromSavedGame(savesV5.healerWaitsForTheNews)?.rules.companion).toEqual({
      status: 'unmet',
      hp: { current: 16, max: 16 },
      healingAttempts: 3,
    });
  });

  it('goes on with a fight the hero began alone', () => {
    const loaded = fromSavedGame(savesV5.healerRescuedInCombat);
    expect(loaded?.rules.combat?.party).toEqual(['player']);
    expect(loaded?.rules.companion.status).toBe('available');
  });

  it('is refused when it is broken', () => {
    const { active } = savesV5;
    expect(fromSavedGame({ ...active, trackedQuest: 5 })).toBeNull();
    expect(fromSavedGame({ ...active, rules: { ...active.rules, taken: null } })).toBeNull();
  });
});

describe('a fight with Mira in a save', () => {
  const following = withMiraFollowing();
  const fighting = (patch: Partial<CompanionState> = {}, turn = 'player'): GameState => {
    const rules = { ...following, companion: { ...following.companion, ...patch } };
    const combat = { ...fightWith(rules, 'lake_crabs'), turn };
    expect(combat.party).toEqual(['player', 'mira']);
    return { ...rules, combat };
  };

  it('goes on at the turn it was saved at', () => {
    for (const turn of ['player', 'mira']) {
      const state = fighting({ healingAttempts: 1 }, turn);
      expect(fromSavedGame(save(state))?.rules).toEqual(state);
    }
  });

  it('may have her unconscious, but then it is not her turn', () => {
    const hp = { current: 0, max: 16 };
    const state = fighting({ hp });
    expect(fromSavedGame(save(state))?.rules).toEqual(state);
    expect(fromSavedGame(save(fighting({ hp }, 'mira')))).toBeNull();
    // Outside a fight she is always up.
    expect(fromSavedGame(save({ ...state, combat: null }))).toBeNull();
  });

  it('may have begun without her, before she fought at all', () => {
    const state = fighting();
    const combat = state.combat && { ...state.combat, party: ['player'] };
    expect(fromSavedGame(save({ ...state, combat }))?.rules.combat?.party).toEqual(['player']);
  });

  it('cannot have her while she waits at the inn', () => {
    const state = fighting();
    const companion = { ...state.companion, status: 'waiting' as const };
    expect(fromSavedGame(save({ ...state, companion }))).toBeNull();
  });
});

/** Written by the game as it was after commit 06d9d5e, in the middle of stage 15. */
describe('a version 6 save', () => {
  it.each(Object.entries(savesV6))('"%s" keeps everything', (_, old) => {
    const { player, companion, quests, flags, combat } = old.rules;
    expect(fromSavedGame(old)).toMatchObject({
      hero: old.hero,
      trackedQuest: old.trackedQuest,
      companionRegions: [],
      rules: {
        player: { hp: { current: player.hp }, xp: player.xp, inventory: player.inventory },
        companion: { ...companion, hp: { current: companion.hp } },
        quests,
        flags,
        combat,
      },
    });
  });

  it('has a peaceful cyclops, unless it has been attacked or startled', () => {
    const cyclops = (name: keyof typeof savesV6) =>
      fromSavedGame(savesV6[name])?.rules.enemies.mine_cyclops?.disposition;
    expect(cyclops('atTheMine')).toBe('neutral');
    expect(cyclops('withMira')).toBe('neutral');
    expect(cyclops('fightingTheCyclops')).toBe('hostile');
    expect(cyclops('woundedTheCyclops')).toBe('hostile');
    expect(cyclops('failedAtTheShaft')).toBe('hostile');
    // The skulls are nobody's friends.
    expect(fromSavedGame(savesV6.atTheMine)?.rules.enemies.arena_skull_1?.disposition).toBe(
      'hostile',
    );
  });

  it('is the same as the version 5 save it came from', () => {
    for (const [name, old] of Object.entries(savesV5)) {
      if (!(name in savesV6)) continue;
      expect(fromSavedGame(old), name).toEqual(
        fromSavedGame(savesV6[name as keyof typeof savesV6]),
      );
    }
  });

  it('is refused when it is broken', () => {
    const { withMira: old } = savesV6;
    expect(fromSavedGame({ ...old, rules: { ...old.rules, companion: null } })).toBeNull();
  });
});

describe('where Mira has been with the hero', () => {
  it('is kept', () => {
    const good = toSavedGame(withMiraFollowing(), hero, null, found, null, ['birchford']);
    expect(fromSavedGame(good)?.companionRegions).toEqual(['birchford']);
    expect(fromSavedGame({ ...good, companionRegions: ['moon'] })).toBeNull();
  });
});
