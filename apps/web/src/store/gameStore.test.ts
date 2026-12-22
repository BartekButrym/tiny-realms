import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PLAYER_MOVEMENT,
  createActorMovement,
  enemyState,
  facingFromDirection,
  isEnemyStanding,
  rngForRolls,
  type ScriptedRoll,
  questState,
  questStatus,
} from '@tiny-realms/engine';
import { combatChoices } from '../game/combat/combatView';
import { conversationFor } from '../game/dialogue/conversations';
import { isAwaitingChoice } from '../game/dialogue/dialogue';
import { PLAYER_SPAWN } from '../game/forestMap';
import { REST_SPOTS } from '../game/world/restSpots';
import { VILLAGERS, getInteractable, type InteractableId } from '../game/interactables';
import { isCombatShown, useGameStore } from './gameStore';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });

/** Walks the hero from the spawn point straight towards an object for `seconds`. */
function walkTowards(id: InteractableId, seconds = 0.5) {
  const target = getInteractable(id).position;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const { position } = game().player;
    game().movePlayer({ x: target.x - position.x, z: target.z - position.z }, 1 / 60);
  }
}

/** Puts the hero right next to an object (skips the walk) and opens the conversation. */
function talkTo(id: InteractableId) {
  const object = getInteractable(id);
  useGameStore.setState({
    player: createActorMovement({
      x: object.position.x,
      z: object.position.z - object.interactionRange + 0.3,
    }),
  });
  game().interact();
  skipToChoices();
}

/** Looks past the dice panel, then reads through the lines until the replies are shown. */
function skipToChoices() {
  game().skipRolls();
  for (let i = 0; i < 10; i += 1) {
    const { dialogue } = game();
    if (!dialogue || isAwaitingChoice(dialogue)) return;
    game().advanceDialogue();
  }
}

/** The options on screen: of the combat panel when it is up, otherwise of the dialogue. */
function choiceLabels(): string[] {
  return (combatOptions() ?? game().dialogue?.choices ?? []).map((choice) => choice.label);
}

function combatOptions() {
  const state = game();
  return isCombatShown(state) ? combatChoices(state.rules, state.combatResult) : null;
}

/** Picks the reply whose label starts with `prefix`; the dice panel stays up. */
function pick(prefix: string, rolls: readonly ScriptedRoll[] = []) {
  const index = choiceLabels().findIndex((label) => label.startsWith(prefix));
  expect(index, `no reply "${prefix}" in ${JSON.stringify(choiceLabels())}`).toBeGreaterThanOrEqual(
    0,
  );
  useGameStore.setState({ rng: rngForRolls(rolls) });
  const key = combatOptions()?.[index]?.key;
  if (key === undefined) game().chooseOption(index);
  else game().chooseInCombat(key);
}

/** Picks a reply, then reads to the next replies. */
function choose(prefix: string, rolls: readonly ScriptedRoll[] = []) {
  pick(prefix, rolls);
  skipToChoices();
}

function dialogueText(): string {
  return (
    game()
      .dialogue?.lines.map((line) => line.text)
      .join('\n') ?? ''
  );
}

describe('useGameStore', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('starts the hero idle at the spawn point with a fresh adventure', () => {
    const { player, rules } = game();
    expect(player.position).toEqual(PLAYER_SPAWN);
    expect(player.moving).toBe(false);
    expect(rules.player.hp).toEqual({ current: 20, max: 20 });
    expect(questStatus(rules, 'lost_amulet')).toBe('available');
  });

  it('moves the hero through the engine at the configured speed', () => {
    game().movePlayer({ x: -1, z: 0 }, 0.05);
    const { player } = game();
    expect(player.position.x).toBeCloseTo(PLAYER_SPAWN.x - PLAYER_MOVEMENT.speed * 0.05);
    expect(player.position.z).toBeCloseTo(PLAYER_SPAWN.z);
    expect(player.moving).toBe(true);
  });

  it('sprints when asked, and stops sprinting to talk', () => {
    game().movePlayer({ x: -1, z: 0 }, 0.05, true);
    const { player } = game();
    const { speed, sprintFactor } = PLAYER_MOVEMENT;
    expect(player.position.x).toBeCloseTo(PLAYER_SPAWN.x - speed * sprintFactor * 0.05);
    expect(player.sprinting).toBe(true);

    const { position } = getInteractable('ranger');
    useGameStore.setState({
      started: true,
      player: { ...player, position: { x: position.x - 1, z: position.z } },
    });
    game().interact();
    expect(game().dialogue).not.toBeNull();
    expect(game().player).toMatchObject({ moving: false, sprinting: false });
  });

  it('does not notify subscribers while the hero stands still', () => {
    const listener = vi.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    game().movePlayer({ x: 0, z: 0 }, 1 / 60);
    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('useGameStore interactions', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('has nothing to interact with at the spawn point', () => {
    expect(game().nearbyInteractableId).toBeNull();
    game().interact();
    expect(game().dialogue).toBeNull();
  });

  it('detects the nearest object as the hero walks up to it', () => {
    walkTowards('ranger');
    expect(game().nearbyInteractableId).toBe('ranger');
  });

  it('forgets the object when the hero walks away', () => {
    walkTowards('ranger');
    // Back up the screen, towards the path, for one second.
    for (let t = 0; t < 1; t += 0.1) game().movePlayer({ x: -1, z: -1 }, 0.1);
    expect(game().nearbyInteractableId).toBeNull();
  });

  it('opens the conversation of the nearby object on E and turns the hero towards it', () => {
    walkTowards('ranger');
    game().interact();
    const { dialogue, player, rules } = game();
    const expected = conversationFor('ranger', rules);
    expect(dialogue).toEqual({
      objectId: 'ranger',
      lines: expected.lines,
      lineIndex: 0,
      choices: expected.choices,
    });
    const ranger = getInteractable('ranger').position;
    expect(player.facing).toBeCloseTo(
      facingFromDirection({ x: ranger.x - player.position.x, z: ranger.z - player.position.z }),
    );
    expect(player.moving).toBe(false);
  });

  it('moves through the lines on E and waits for a reply on the last one', () => {
    walkTowards('ranger');
    game().interact();
    const lineCount = game().dialogue?.lines.length ?? 0;
    for (let line = 1; line < lineCount; line += 1) {
      game().interact();
      expect(game().dialogue?.lineIndex).toBe(line);
    }
    game().interact();
    expect(game().dialogue?.lineIndex).toBe(lineCount - 1);
    choose('Maybe later');
    expect(game().dialogue).toBeNull();
    expect(questStatus(game().rules, 'lost_amulet')).toBe('available');
  });

  it('closes the dialogue at any line', () => {
    walkTowards('camp_chest', 1);
    expect(game().nearbyInteractableId).toBe('camp_chest');
    game().interact();
    expect(game().dialogue?.objectId).toBe('camp_chest');
    game().closeDialogue();
    expect(game().dialogue).toBeNull();
    expect(game().nearbyInteractableId).toBe('camp_chest');
  });

  it('keeps the hero in place while a dialogue is open', () => {
    walkTowards('ranger');
    game().interact();
    const before = game().player;
    game().movePlayer({ x: -1, z: 0 }, 0.1);
    expect(game().player).toBe(before);
    game().closeDialogue();
    game().movePlayer({ x: -1, z: 0 }, 0.1);
    expect(game().player.position.x).toBeLessThan(before.position.x);
  });

  it('ignores advance, choices and close without an open dialogue', () => {
    const listener = vi.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    game().advanceDialogue();
    game().chooseOption(0);
    game().closeDialogue();
    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('useGameStore with the engine', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('opens the chest once and puts the loot into the inventory', () => {
    talkTo('camp_chest');
    // Loot table row 2 of 3 (health potion), quantity 1.
    useGameStore.setState({ rng: () => 0.5 });
    game().chooseOption(choiceLabels().findIndex((label) => label.startsWith('Open')));
    expect(game().rules.chest.opened).toBe(true);
    expect(game().rules.player.inventory).toEqual([{ id: 'health_potion', quantity: 1 }]);
    expect(dialogueText()).toContain('You get: Healing potion ×1.');
    skipToChoices();
    expect(choiceLabels()).toEqual(['Walk away.']);
  });

  it('path 1: persuasion, then the ranger takes the amulet back', () => {
    talkTo('ranger');
    choose('I will help you');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('active');
    game().closeDialogue();

    talkTo('goblin');
    expect(choiceLabels()).toEqual([
      'Try to persuade the goblin to give the amulet back. (Charisma, DC 12)',
      'Try to take the amulet unseen. (Dexterity, DC 13)',
      'Attack the goblin.',
      'Walk away.',
    ]);
    pick('Try to persuade', [d20(15)]);
    expect(game().pendingRolls).toEqual([
      expect.objectContaining({ title: 'Persuasion', dice: [15], total: 16, verdict: 'Success' }),
    ]);
    expect(dialogueText()).not.toContain('d20');
    skipToChoices();
    expect(game().eventLog.map((entry) => entry.text)).toContain(
      'Persuasion (Charisma): d20 15 +1 = 16 against DC 12 — success',
    );
    expect(questStatus(game().rules, 'lost_amulet')).toBe('ready_to_turn_in');
    expect(isEnemyStanding(game().rules, 'goblin')).toBe(true);
    game().closeDialogue();

    talkTo('ranger');
    choose('Here is your amulet');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('completed');
    expect(game().rules.player.coins).toBe(10);
    expect(game().eventLog.map((entry) => entry.text)).toContain(
      `Quest "The Lost Amulet": Completed: the ranger has the amulet back.`,
    );
  });

  it('path 2: a failed theft starts a fight that cannot be walked away from', () => {
    talkTo('goblin');
    choose('Try to take the amulet unseen', [d20(5)]);
    expect(game().rules.combat).not.toBeNull();
    // The combat panel replaces the conversation.
    expect(game().dialogue).toBeNull();
    expect(game().combatNote).toContain('The goblin catches you red-handed. Fight!');
    expect(choiceLabels()).toEqual(['Attack the goblin', 'Flee']);
    game().closeDialogue();
    game().advanceDialogue();
    expect(game().rules.combat).not.toBeNull();
    const before = game().player;
    game().movePlayer({ x: 1, z: 0 }, 0.1);
    expect(game().player).toBe(before);
  });

  it('a successful escape ends the fight and lets the hero walk on', () => {
    talkTo('goblin');
    choose('Attack the goblin');
    choose('Flee', [d20(15)]);
    expect(game().rules.combat).toBeNull();
    expect(game().combatResult).toBe('fled');
    expect(choiceLabels()).toEqual(['Continue']);
    game().interact(); // E leaves the result screen
    expect(game().combatResult).toBeNull();
    expect(isCombatShown(game())).toBe(false);
    expect(isEnemyStanding(game().rules, 'goblin')).toBe(true);
  });

  it('path 3: a won fight leaves the goblin behind, no longer in the way', () => {
    talkTo('goblin');
    choose('Attack the goblin');
    // Two hits of 6 + 2 against 9 HP: the goblin falls in the second round.
    choose('Attack', [d20(18), d6(6), d20(2)]);
    expect(game().rules.combat?.round).toBe(2);
    choose('Attack', [d20(18), d6(6)]);
    expect(isEnemyStanding(game().rules, 'goblin')).toBe(false);
    expect(game().rules.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    expect(game().combatResult).toBe('victory');
    expect(game().combatNote).toContain("You get: Ranger's amulet ×1.");
    choose('Continue');
    expect(isCombatShown(game())).toBe(false);
    expect(game().nearbyInteractableId).toBeNull();
    game().interact();
    expect(game().dialogue).toBeNull();
  });

  it('a defeat ends with a wake-up by the campfire, and the adventure goes on', () => {
    const { rules } = game();
    const player = { ...rules.player, hp: { current: 1, max: 20 }, coins: 11 };
    useGameStore.setState({ rules: { ...rules, player } });
    talkTo('ranger');
    choose('I will help you');
    game().closeDialogue();
    talkTo('goblin');
    choose('Attack the goblin');
    choose('Attack', [d20(2), d20(19), d6(4)]);
    game().skipRolls();
    expect(game().rules.player.hp.current).toBe(0);
    expect(game().combatResult).toBe('defeat');
    expect(choiceLabels()).toEqual(['Wake up']);
    choose('Wake up');
    expect(isCombatShown(game())).toBe(false);
    expect(game().rules.player).toMatchObject({ hp: { current: 10, max: 20 }, coins: 9 });
    expect(game().player.position).toEqual(REST_SPOTS.camp.position);
    expect(questStatus(game().rules, 'lost_amulet')).toBe('active');
    expect(game().eventLog.map((entry) => entry.text)).toContain('You lose 2 coins.');
    // The goblin is as it was before the fight, but it has not forgotten.
    expect(enemyState(game().rules, 'goblin').hp).toEqual({ current: 9, max: 9 });
    talkTo('goblin');
    choose('Attack the goblin');
    choose('Attack', [d20(20), d6(6), d6(6)]);
    expect(questStatus(game().rules, 'lost_amulet')).toBe('ready_to_turn_in');
  });

  it('drinks a potion from the inventory and logs the healing', () => {
    useGameStore.setState({
      rules: {
        ...game().rules,
        player: {
          ...game().rules.player,
          hp: { current: 10, max: 20 },
          inventory: [{ id: 'health_potion', quantity: 1 }],
        },
      },
      rng: rngForRolls([d6(4)]),
    });
    game().applyItem('health_potion');
    game().skipRolls();
    expect(game().rules.player.hp.current).toBe(16);
    expect(game().rules.player.inventory).toEqual([]);
    expect(game().eventLog.at(-1)?.text).toBe(
      'You drink the potion: d6 4 +2 = 6 HP. Health: 16/20.',
    );
  });
});

describe('useGameStore dice panel', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  function attackGoblin() {
    talkTo('goblin');
    choose('Attack the goblin');
    // Hero hits for 4 + 2, the goblin misses.
    pick('Attack', [d20(15), d6(4), d20(3)]);
  }

  it('queues every roll of an action in order', () => {
    attackGoblin();
    expect(game().pendingRolls.map((roll) => roll.title)).toEqual([
      'Your attack',
      'Damage',
      "Goblin's attack",
    ]);
    expect(game().rollPhase).toBe('rolling');
  });

  it('reveals the result, then moves to the next roll', () => {
    attackGoblin();
    const [first] = game().pendingRolls;
    game().interact();
    expect(game().rollPhase).toBe('settled');
    expect(game().pendingRolls[0]).toBe(first);
    game().interact();
    expect(game().rollPhase).toBe('rolling');
    expect(game().pendingRolls.map((roll) => roll.title)).toEqual(['Damage', "Goblin's attack"]);
  });

  it('holds the HUD state and the log back until the rolls have been seen', () => {
    attackGoblin();
    const { rules, shownRules } = game();
    expect(enemyState(rules, 'goblin').hp.current).toBe(3);
    expect(enemyState(shownRules, 'goblin').hp.current).toBe(9);
    expect(game().eventLog.map((entry) => entry.text)).not.toContain(
      expect.stringContaining('You attack'),
    );
    game().skipRolls();
    expect(game().shownRules).toBe(game().rules);
    expect(game().eventLog.map((entry) => entry.text)).toContainEqual(
      expect.stringContaining('You attack: d20 15 +2 = 17'),
    );
  });

  it('shows the events of an action once its rolls have been seen', () => {
    attackGoblin();
    expect(game().shownEvents?.events.some((event) => event.type === 'attack')).not.toBe(true);
    game().skipRolls();
    expect(game().shownEvents?.events.map((event) => event.type)).toEqual(['attack', 'attack']);
  });

  it('settles a roll when its animation ends, only once', () => {
    attackGoblin();
    game().settleRoll();
    expect(game().rollPhase).toBe('settled');
    game().settleRoll();
    expect(game().pendingRolls).toHaveLength(3);
  });

  it('blocks replies and movement until the rolls have been seen', () => {
    attackGoblin();
    const hp = enemyState(game().rules, 'goblin').hp.current;
    game().chooseOption(0);
    expect(enemyState(game().rules, 'goblin').hp.current).toBe(hp);
    const before = game().player;
    game().closeDialogue(); // skips the rolls; the fight goes on
    expect(game().pendingRolls).toEqual([]);
    expect(isCombatShown(game())).toBe(true);
    game().movePlayer({ x: 1, z: 0 }, 0.1);
    expect(game().player).toBe(before);
  });

  it('shows the potion roll outside a dialogue', () => {
    useGameStore.setState({
      rules: {
        ...game().rules,
        player: {
          ...game().rules.player,
          hp: { current: 10, max: 20 },
          inventory: [{ id: 'health_potion', quantity: 1 }],
        },
      },
      rng: rngForRolls([d6(5)]),
    });
    game().applyItem('health_potion');
    expect(game().pendingRolls).toEqual([
      expect.objectContaining({ title: 'Healing potion', dice: [5], total: 7 }),
    ]);
    const before = game().player;
    game().movePlayer({ x: 1, z: 0 }, 0.1);
    expect(game().player).toBe(before);
    game().interact();
    game().interact();
    expect(game().pendingRolls).toEqual([]);
  });

  it('has no rolls for actions without dice', () => {
    talkTo('ranger');
    choose('I will help you');
    expect(game().pendingRolls).toEqual([]);
    expect(game().shownEvents?.events).toEqual([
      { type: 'quest_status_changed', questId: 'lost_amulet', from: 'available', to: 'active' },
    ]);
  });
});

describe('talking to the villagers', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it.each(VILLAGERS.map((villager) => villager.id))(
    'the %s says 2 to 4 short lines and lets the hero go',
    (id) => {
      const before = game().rules;
      talkTo(id);
      const lines = game().dialogue?.lines ?? [];
      expect(game().dialogue?.objectId).toBe(id);
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(lines.length).toBeLessThanOrEqual(4);
      for (const line of lines) {
        expect(line.speaker).toBe(id);
        expect(line.text.length).toBeLessThan(160);
      }
      const quest = {
        elder: { id: 'broken_bridge', yes: 'I will help you mend the bridge.', no: 'Maybe later.' },
        fisherman: { id: 'crab_trouble', yes: 'I will get rid of the crabs.', no: 'Maybe later.' },
        innkeeper: { id: 'lost_healer', yes: 'I will look for Mira.', no: 'Farewell.' },
        blacksmith: null,
      }[id];
      if (quest) {
        expect(choiceLabels()).toEqual([quest.yes, quest.no]);
        choose(quest.no);
        // The talk alone only tells the hero about the quest.
        expect(questState(game().rules, quest.id)).toMatchObject({
          status: 'available',
          known: true,
        });
      } else {
        // The mine cannot be reached before the bridge is mended: the only reply ends the talk.
        expect(choiceLabels()).toEqual(['Farewell.']);
        choose('Farewell');
        expect(game().rules).toBe(before);
      }
      expect(game().dialogue).toBeNull();
      // And it can be opened again, and left with Escape.
      game().interact();
      expect(game().dialogue).not.toBeNull();
      game().closeDialogue();
      expect(game().dialogue).toBeNull();
      expect(game().nearbyInteractableId).toBe(id);
    },
  );
});

describe('jumping', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('needs a moving hero, and one jump ends before the next', () => {
    game().jump();
    expect(game().jumping).toBe(false);
    game().movePlayer({ x: -1, z: 0 }, 0.05);
    game().jump();
    expect(game().jumping).toBe(true);
    game().land();
    expect(game().jumping).toBe(false);
  });

  it('changes neither the way of the hero nor the rules', () => {
    const walk = (jump: boolean) => {
      useGameStore.setState(initialState, true);
      const { rules } = game();
      for (let i = 0; i < 60; i += 1) {
        game().movePlayer({ x: -1, z: -0.4 }, 1 / 60);
        if (jump) game().jump();
      }
      expect(game().rules).toBe(rules);
      return game().player;
    };
    expect(walk(true)).toEqual(walk(false));
  });

  it('is not possible in a conversation', () => {
    game().movePlayer({ x: -1, z: 0 }, 0.05);
    talkTo('ranger');
    game().jump();
    expect(game().jumping).toBe(false);
  });
});
