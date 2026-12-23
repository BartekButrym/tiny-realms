import { beforeEach, describe, expect, it } from 'vitest';
import {
  BRIDGE_OPEN,
  FOLLOW,
  MINE_FREE,
  PLAYER_MOVEMENT,
  createActorMovement,
  createInitialGameState,
  facingFromDirection,
  isPositionFree,
  questStatus,
  type GameState,
  type Vec2,
} from '@tiny-realms/engine';
import { isAwaitingChoice } from '../game/dialogue/dialogue';
import { getInteractable } from '../game/interactables';
import { MIRA_INN_SPOT } from '../game/world/birchford';
import { PATHS } from '../game/world/paths';
import { REST_SPOTS } from '../game/world/restSpots';
import { collisionMapFor } from '../game/world/worldMap';
import { withMiraFollowing, withMiraRescued } from '../test/companion';
import { bridgeShown, useGameStore } from './gameStore';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const FRAME = 1 / 60;
const apart = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const gap = () => apart(game().player.position, mira().position);

function mira() {
  const { companion } = game();
  if (!companion) throw new Error('Mira is not in the world');
  return companion.actor;
}

function begin(rules: GameState, at: Vec2) {
  useGameStore.setState(initialState, true);
  useGameStore.setState({
    started: true,
    rules,
    shownRules: rules,
    player: createActorMovement(at),
  });
}

function frames(count: number, direction: Vec2 = { x: 0, z: 0 }, sprint = false) {
  for (let i = 0; i < count; i += 1) {
    game().movePlayer(direction, FRAME, sprint);
    game().moveCompanion(FRAME);
  }
}

function skipToChoices() {
  for (let i = 0; i < 10; i += 1) {
    const { dialogue } = game();
    if (!dialogue || isAwaitingChoice(dialogue)) return;
    game().advanceDialogue();
  }
}

function choose(label: string) {
  skipToChoices();
  const index = game().dialogue?.choices.findIndex((choice) => choice.label === label) ?? -1;
  expect(index, label).toBeGreaterThanOrEqual(0);
  game().chooseOption(index);
}

/** Beside her, clear of the bench in front of the inn. */
const IN_FRONT_OF_MIRA = { x: MIRA_INN_SPOT.x - 1.25, z: MIRA_INN_SPOT.z + 0.2 };

describe('Mira joins', () => {
  beforeEach(() => begin(withMiraRescued(), IN_FRONT_OF_MIRA));

  it('is asked at the inn and walks along from where she stood', () => {
    game().interact();
    expect(game().dialogue?.objectId).toBe('mira');
    expect(game().companion).toBeNull();
    choose('Come with me, Mira.');
    expect(game().rules.companion.status).toBe('following');
    expect(mira().position).toEqual(MIRA_INN_SPOT);
    // She answers before anything else is said.
    expect(game().dialogue?.lines.some(({ speaker }) => speaker === 'mira')).toBe(true);
    game().closeDialogue();
    frames(120, { x: -1, z: 0.5 });
    expect(gap()).toBeLessThan(1.7);
    expect(apart(mira().position, MIRA_INN_SPOT)).toBeGreaterThan(2);
  });

  it('is no longer at the inn once she follows', () => {
    begin(withMiraFollowing(), IN_FRONT_OF_MIRA);
    game().interact();
    expect(game().dialogue).toBeNull();
  });
});

describe('Mira at the side of the hero', () => {
  beforeEach(() => begin(withMiraFollowing(), IN_FRONT_OF_MIRA));

  it('stands near a hero whose adventure is continued', () => {
    frames(1);
    expect(gap()).toBeLessThan(1.5);
  });

  it('is talked to with a key of its own, wherever the hero is', () => {
    frames(1);
    game().talkToCompanion();
    expect(game().dialogue?.objectId).toBe('mira');
    const { player } = game();
    const to = {
      x: mira().position.x - player.position.x,
      z: mira().position.z - player.position.z,
    };
    expect(player.facing).toBeCloseTo(facingFromDirection(to));
    choose('I will look into the lights.');
    expect(questStatus(game().rules, 'fen_lights')).toBe('active');
  });

  it('is not talked to while she waits, or while something else is open', () => {
    frames(1);
    game().toggleMap();
    game().talkToCompanion();
    expect(game().dialogue).toBeNull();
    begin(withMiraRescued(), IN_FRONT_OF_MIRA);
    game().talkToCompanion();
    expect(game().dialogue).toBeNull();
  });

  it('turns to whom the hero talks to, and to the hero who talks to her', () => {
    const elder = getInteractable('elder');
    begin(withMiraFollowing(), { x: elder.position.x, z: elder.position.z + 1.2 });
    frames(1);
    game().interact();
    expect(game().dialogue?.objectId).toBe('elder');
    frames(30);
    const towards = (at: Vec2) =>
      facingFromDirection({ x: at.x - mira().position.x, z: at.z - mira().position.z });
    expect(mira().facing).toBeCloseTo(towards(elder.position));
    game().closeDialogue();
    game().talkToCompanion();
    frames(1);
    expect(mira().facing).toBeCloseTo(towards(game().player.position));
  });

  it('finishes her steps while the hero talks', () => {
    frames(1);
    // The hero has just walked on and stopped.
    game().movePlayer({ x: -1, z: 0.5 }, 0.1);
    for (let i = 0; i < 4; i += 1) game().movePlayer({ x: -1, z: 0.5 }, 0.1);
    expect(gap()).toBeGreaterThan(1.8);
    game().talkToCompanion();
    frames(60);
    expect(gap()).toBeCloseTo(FOLLOW.distance, 1);
  });

  it('is there when the hero wakes up after a defeat', () => {
    const rules = withMiraFollowing();
    const fallen: GameState = {
      ...rules,
      restPlace: 'camp',
      player: { ...rules.player, hp: { ...rules.player.hp, current: 0 } },
    };
    begin(rules, { x: -46, z: 31 });
    frames(1);
    useGameStore.setState({ rules: fallen, shownRules: fallen, combatResult: 'defeat' });
    game().chooseInCombat('1');
    frames(1);
    expect(game().player.position).toEqual(REST_SPOTS.camp.position);
    expect(gap()).toBeLessThan(1.5);
  });

  it('is gone from the world in a new adventure', () => {
    frames(1);
    game().restart();
    frames(1);
    expect(game().companion).toBeNull();
  });
});

describe('healing by Mira', () => {
  const hurt = (healingAttempts = 3): GameState => {
    const rules = withMiraFollowing(undefined, { healingAttempts });
    return { ...rules, player: { ...rules.player, hp: { current: 5, max: 22 } } };
  };

  it('keeps the hero in place while the dice are on, and she looks at the hero', () => {
    begin(hurt(), IN_FRONT_OF_MIRA);
    frames(1);
    game().healByCompanion();
    expect(game().pendingRolls.length).toBeGreaterThan(0);
    const { position } = game().player;
    frames(30, { x: -1, z: 0 });
    expect(game().player.position).toEqual(position);
    const at = mira().position;
    const towards = facingFromDirection({ x: position.x - at.x, z: position.z - at.z });
    expect(mira().facing).toBeCloseTo(towards);
  });

  it('says why it cannot be, instead of doing nothing', () => {
    begin(hurt(0), IN_FRONT_OF_MIRA);
    game().healByCompanion();
    expect(game().pendingRolls).toEqual([]);
    expect(game().eventLog.at(-1)?.text).toMatch(/rest/);
  });

  it('does not come in the middle of a conversation, or from the inn', () => {
    begin(hurt(), IN_FRONT_OF_MIRA);
    game().talkToCompanion();
    game().healByCompanion();
    expect(game().pendingRolls).toEqual([]);
    const { player } = hurt();
    begin({ ...withMiraRescued(), player }, IN_FRONT_OF_MIRA);
    game().healByCompanion();
    expect(game().pendingRolls).toEqual([]);
    expect(game().eventLog).toEqual([]);
  });
});

describe('the whole map with Mira', () => {
  const rules: GameState = (() => {
    const state = withMiraFollowing({
      ...createInitialGameState(),
      flags: [BRIDGE_OPEN, MINE_FREE],
    });
    const beaten = Object.entries(state.enemies).map(([id, enemy]) => [
      id,
      { ...enemy, hp: { ...enemy.hp, current: 0 } },
    ]);
    return { ...state, enemies: Object.fromEntries(beaten) as GameState['enemies'] };
  })();

  it.each(
    Object.entries(PATHS).flatMap(([id, path]) => [
      { id, way: 'there', sprint: false, path },
      { id, way: 'back', sprint: true, path: [...path].reverse() },
    ]),
  )('never loses her on $id, $way', ({ path, sprint }) => {
    const [start] = path;
    if (!start) throw new Error('An empty path');
    begin(rules, start);
    const map = collisionMapFor(rules, bridgeShown(game()));
    frames(1);
    let before = mira().position;
    let furthest = 0;
    let longestStep = 0;
    for (const target of path) {
      for (let i = 0; i < 600 && apart(game().player.position, target) > 0.4; i += 1) {
        const { position } = game().player;
        frames(1, { x: target.x - position.x, z: target.z - position.z }, sprint);
        const now = mira().position;
        longestStep = Math.max(longestStep, apart(before, now));
        furthest = Math.max(furthest, gap());
        if (!isPositionFree(now, PLAYER_MOVEMENT.radius - 1e-6, map)) {
          expect.fail(`in an obstacle at ${JSON.stringify(now)}`);
        }
        before = now;
      }
    }
    // She walked all the way: no jump, and never far behind.
    expect(longestStep).toBeLessThan(0.2);
    expect(furthest).toBeLessThan(4);
    const end = path[path.length - 1];
    expect(end && apart(game().player.position, end)).toBeLessThan(1.5);
  });
});
