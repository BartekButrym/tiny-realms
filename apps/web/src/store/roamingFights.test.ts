import { beforeEach, describe, expect, it } from 'vitest';
import {
  ESCAPE_GRACE_SECONDS,
  PLAYER_MOVEMENT,
  createActorMovement,
  enemyState,
  findNearestInteractable,
  isEnemyStanding,
  isPositionFree,
  rngForRolls,
  type ScriptedRoll,
  type Vec2,
} from '@tiny-realms/engine';
import { WORLD_INTERACTABLES } from '../game/interactables';
import { FIGHT_DISTANCE, roamingPosition } from '../game/world/enemies';
import { REST_SPOTS } from '../game/world/restSpots';
import { WORLD_COLLISION_MAP } from '../game/world/worldMap';
import { isCombatShown, useGameStore } from './gameStore';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });
const crab = (id = 'lake_crab_1') => {
  const at = roamingPosition(game().rules, id, game().worldClock);
  if (!at) throw new Error('no crab');
  return at;
};
const standAt = (p: Vec2) => useGameStore.setState({ player: createActorMovement(p) });
const nearTheCrabs = (distance: number) => standAt({ x: crab().x - distance, z: crab().z });

/** Picks an option of the combat panel and looks past the rolls. */
function act(key: string, ...rolls: ScriptedRoll[]) {
  useGameStore.setState({ rng: rngForRolls(rolls) });
  game().chooseInCombat(key);
  game().skipRolls();
}

describe('fights with free-roaming enemies', () => {
  beforeEach(() => useGameStore.setState({ ...initialState, started: true }, true));

  it('lets a hero who keeps away pass', () => {
    nearTheCrabs(8);
    game().passTime(0.1);
    expect(game().rules.combat).toBeNull();
    expect(game().nearbyEncounterId).toBeNull();
  });

  it('lets the hero attack first', () => {
    nearTheCrabs(3.2);
    game().passTime(0.1);
    expect(game().rules.combat).toBeNull();
    expect(game().nearbyEncounterId).toBe('lake_crabs');
    game().interact();
    expect(game().rules.combat).toMatchObject({ encounterId: 'lake_crabs', round: 1 });
    expect(game().combatNote).not.toContain('2 crabs attack you!');
    expect(game().dialogue).toBeNull();
  });

  it('starts by itself when the hero comes too close, and brings the enemies up', () => {
    nearTheCrabs(1.8);
    game().passTime(0.1);
    expect(game().rules.combat?.enemies).toEqual(['lake_crab_1', 'lake_crab_2']);
    expect(game().combatNote).toContain('2 crabs attack you!');
    const { stances, player } = game();
    expect(Object.keys(stances).sort()).toEqual(['lake_crab_1', 'lake_crab_2']);
    for (const p of Object.values(stances)) {
      const distance = Math.hypot(p.x - player.position.x, p.z - player.position.z);
      expect(distance).toBeCloseTo(FIGHT_DISTANCE);
    }
  });

  it('time stands still while something is open', () => {
    nearTheCrabs(8);
    game().toggleMap();
    game().passTime(1);
    expect(game().worldClock).toBe(0);
    game().toggleMap();
    game().passTime(1);
    expect(game().worldClock).toBe(1);
  });

  it('nobody attacks before the adventure has started', () => {
    nearTheCrabs(1.8);
    useGameStore.setState({ started: false });
    game().passTime(1);
    expect(game().rules.combat).toBeNull();
  });

  it('is won when both are down; they give XP once and are gone for good', () => {
    nearTheCrabs(1.8);
    game().passTime(0.1);
    act('2', d20(18), d6(6), d20(2));
    expect(isEnemyStanding(game().rules, 'lake_crab_2')).toBe(false);
    expect(game().combatResult).toBeNull();
    // The key of a fallen enemy does nothing, and 3 is nobody.
    const { rules } = game();
    act('2');
    act('3');
    expect(game().rules).toBe(rules);
    act('1', d20(18), d6(6));
    expect(game().combatResult).toBe('victory');
    expect(game().rules.player.xp).toBe(30);
    game().interact();
    expect(isCombatShown(game())).toBe(false);
    for (let i = 0; i < 40; i += 1) game().passTime(0.5);
    game().interact();
    expect(game().rules.combat).toBeNull();
    expect(game().rules.player.xp).toBe(30);
  });

  it('leaves the hero alone for a moment after an escape', () => {
    nearTheCrabs(1.2);
    game().passTime(0.1);
    act('F', d20(15));
    expect(game().combatResult).toBe('fled');
    game().closeDialogue();
    expect(game().stances).toEqual({});
    const fledAt = game().worldClock;
    // Stays right beside them, wherever they go.
    while (game().worldClock < fledAt + ESCAPE_GRACE_SECONDS - 0.2) {
      nearTheCrabs(1.2);
      game().passTime(0.1);
      expect(game().rules.combat).toBeNull();
    }
    for (let i = 0; i < 4; i += 1) {
      nearTheCrabs(1.2);
      game().passTime(0.1);
    }
    expect(game().rules.combat?.encounterId).toBe('lake_crabs');
  });

  it('a defeat ends where the hero last rested, and the crabs are whole again', () => {
    const { rules } = game();
    const player = { ...rules.player, hp: { current: 3, max: 20 }, coins: 10 };
    useGameStore.setState({ rules: { ...rules, player, restPlace: 'inn' } });
    nearTheCrabs(1.8);
    game().passTime(0.1);
    act('1', d20(18), d6(6), d20(18), d6(6));
    expect(game().combatResult).toBe('defeat');
    expect(isEnemyStanding(game().rules, 'lake_crab_1')).toBe(false);
    game().interact();
    expect(game().rules.player).toMatchObject({ hp: { current: 10 }, coins: 8, xp: 0 });
    expect(game().player.position).toEqual(REST_SPOTS.inn.position);
    expect(enemyState(game().rules, 'lake_crab_1').hp).toEqual({ current: 7, max: 7 });

    // And on to a second try.
    nearTheCrabs(1.8);
    game().interact();
    act('1', d20(18), d6(6), d20(2));
    act('2', d20(18), d6(6));
    expect(game().combatResult).toBe('victory');
    expect(game().rules.player.xp).toBe(30);
  });
});

describe('REST_SPOTS', () => {
  it('has the next rest at hand by the fire and at the inn', () => {
    const nearest = (p: Vec2) => findNearestInteractable(p, WORLD_INTERACTABLES)?.id;
    expect(nearest(REST_SPOTS.camp.position)).toBe('campfire');
    expect(nearest(REST_SPOTS.inn.position)).toBe('innkeeper');
  });

  it.each(Object.entries(REST_SPOTS))('%s is free ground, so the hero can walk off', (_, spot) => {
    const { radius } = PLAYER_MOVEMENT;
    expect(isPositionFree(spot.position, radius, WORLD_COLLISION_MAP)).toBe(true);
  });
});
