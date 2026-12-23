import { describe, expect, it } from 'vitest';
import {
  ABILITIES,
  COMPANION_ID,
  QUESTS,
  createActorMovement,
  createSeededRng,
  enemyState,
  isActionAllowed,
  isEnemyStanding,
  questState,
  type Ability,
  type EncounterId,
  type QuestId,
} from '@tiny-realms/engine';
import { enemyPosition, groupNear } from '../../apps/web/src/game/world/enemies';
import { REST_SPOTS } from '../../apps/web/src/game/world/restSpots';
import { endingSummary } from '../../apps/web/src/game/screens/screens';
import { texts } from '../../apps/web/src/i18n/texts';
import {
  bridgeShown,
  isCombatShown,
  screenShown,
  useGameStore,
} from '../../apps/web/src/store/gameStore';
import type { InteractableId } from '../../apps/web/src/game/interactables';
import {
  choiceLabels,
  chooseWithLuck,
  game,
  isInWorld,
  readOn,
  reload,
  startAdventure,
  talkTo,
} from './harness';

/**
 * From the title screen to the ending without AI, the way a player gets there: the dice fall as they
 * may, fights are fought to the end, lost ones are tried again after a rest, the ability points are
 * spent and Mira helps. All six quests, and level 5 before the finale. Only the walks are skipped
 * (the walkthrough tests of the world cover them).
 */

/** More tries than anybody needs; a quest that cannot be finished ends here. */
const TRIES = 25;
const POINTS: readonly Ability[] = ['strength', 'dexterity', 'strength', 'dexterity'];

const status = (id: QuestId) => questState(game().rules, id).status;
const offered = (prefix: string) => choiceLabels().some((label) => label.startsWith(prefix));

async function say(id: InteractableId, prefix: string) {
  await talkTo(id);
  await chooseWithLuck(prefix);
}

/** Spends the points in the character panel (`C`), as they come. */
function spendPoints() {
  game().closeDialogue();
  while (game().rules.player.unspentPoints > 0) {
    const { level, unspentPoints } = game().rules.player;
    const ability = POINTS[level - 1 - unspentPoints] ?? 'constitution';
    game().toggleCharacter();
    game().chooseOption(ABILITIES.indexOf(ability));
    game().toggleCharacter();
    expect(game().rules.player.unspentPoints).toBe(unspentPoints - 1);
  }
}

/** `T`: a talk with Mira on the way. */
async function sayToMira(prefix: string) {
  game().closeDialogue();
  game().talkToCompanion();
  await readOn();
  await chooseWithLuck(prefix);
}

async function rest() {
  game().closeDialogue();
  // Where the hero also wakes up: from the other side of the fire the ranger is nearer.
  useGameStore.setState({ player: createActorMovement(REST_SPOTS.camp.position) });
  game().interact();
  await readOn();
  if (offered('Rest by the fire')) await chooseWithLuck('Rest by the fire');
  game().closeDialogue();
  const { hp } = game().rules.player;
  expect(hp.current).toBe(hp.max);
}

/** Fights on: the weakest enemy first, and Mira heals a hero who is down to half. */
function fightOn() {
  for (let turn = 0; game().rules.combat !== null && game().combatResult === null; turn += 1) {
    expect(turn, 'the fight ends').toBeLessThan(200);
    const { rules } = game();
    const { combat } = rules;
    if (!combat) break;
    const { current, max } = rules.player.hp;
    const heals =
      combat.turn === COMPANION_ID &&
      current * 2 <= max &&
      isActionAllowed(rules, { type: 'companion_heal' });
    const standing = combat.enemies.filter((id) => isEnemyStanding(rules, id));
    const weakest = standing.reduce((best, id) =>
      enemyState(rules, id).hp.current < enemyState(rules, best).hp.current ? id : best,
    );
    game().chooseInCombat(heals ? 'H' : String(combat.enemies.indexOf(weakest) + 1));
    game().skipRolls();
  }
  // "Continue", or "Wake up" after a defeat.
  if (isCombatShown(game())) game().advanceDialogue();
  expect(isCombatShown(game())).toBe(false);
  expect(game().rules.player.hp.current).toBeGreaterThan(0);
}

/** Tries the ways of a quest, best first, until its objective is done. */
async function solve(quest: QuestId, at: InteractableId, ways: readonly string[]) {
  for (let i = 0; i < TRIES && status(quest) === 'active'; i += 1) {
    await rest();
    if (!isInWorld(at)) return;
    await talkTo(at);
    const way = ways.find(offered);
    if (way !== undefined) await chooseWithLuck(way);
    if (isCombatShown(game())) fightOn();
    game().closeDialogue();
  }
  expect(status(quest), quest).toBe('ready_to_turn_in');
}

/** Beats a group of free-roaming enemies. */
async function clear(encounterId: EncounterId, first: string) {
  for (let i = 0; i < TRIES && isEnemyStanding(game().rules, first); i += 1) {
    await rest();
    const at = enemyPosition(game().rules, first, game().worldClock);
    if (!at) throw new Error(`${first} is nowhere`);
    useGameStore.setState({ player: createActorMovement({ x: at.x + 3, z: at.z }), graceUntil: 0 });
    expect(groupNear(game().rules, game().player.position, game().worldClock)).toMatchObject({
      encounterId,
    });
    game().interact();
    expect(game().rules.combat?.encounterId).toBe(encounterId);
    fightOn();
  }
  spendPoints();
}

describe('the whole adventure, played honestly and without AI', () => {
  it.each([1, 2, 3, 4, 5, 6])('can be finished with dice %i', async (seed) => {
    const backend = startAdventure(null);
    useGameStore.setState({ started: false, rng: createSeededRng(seed) });
    expect(screenShown(game())).toBe('title');
    expect(texts().ui.title.story.length).toBeGreaterThan(0);
    game().interact();
    expect(screenShown(game())).toBeNull();

    // Quest 1, at level 1.
    await say('ranger', 'I will help you');
    await solve('lost_amulet', 'goblin', ['Try to take', 'Attack']);
    await say('ranger', 'Here is your amulet');
    spendPoints();
    expect(game().rules.player.level).toBe(2);

    // Quest 4 brings Mira.
    await say('innkeeper', 'I will look for Mira');
    await talkTo('fallen_trunk');
    await chooseWithLuck('Heave the tree up');
    if (status('lost_healer') === 'active') {
      await solve('lost_healer', 'island_mushrooms', ['Attack']);
    }
    await say('innkeeper', 'Mira is safe');
    spendPoints();
    await say('mira', 'Come with me');
    expect(game().rules.companion.status).toBe('following');

    // Quest 3 at the lake, and the enemies on this side of the river.
    await say('fisherman', 'I will get rid');
    await solve('crab_trouble', 'pier_crabs', ['Lure them', 'Attack']);
    await say('fisherman', 'Your bait is safe');
    spendPoints();
    await clear('lake_crabs', 'lake_crab_1');
    await clear('fen_mushrooms', 'fen_mushroom_1');
    await clear('fen_bats', 'fen_bat_1');

    // The page is closed, and the adventure goes on another day.
    reload();
    useGameStore.setState({ rng: createSeededRng(seed + 100) });

    // Quest 5, from Mira.
    await sayToMira('I will look into');
    await solve('fen_lights', 'fen_ghost', ['Stay with the ghost', 'Attack']);
    await sayToMira('The ghost is at rest');
    spendPoints();

    // Quest 2 opens the way over the river.
    expect(bridgeShown(game())).toBe('broken');
    await say('elder', 'I will help you mend');
    for (const id of ['timber_bridge', 'timber_ruins', 'timber_road'] as const) await talkTo(id);
    await say('elder', 'Here are 3 bundles');
    await say('elder', 'Open the bridge');
    expect(bridgeShown(game())).toBe('open');
    spendPoints();
    await clear('ridge_bats', 'ridge_skull');

    // Five quests and ten enemies: level 5 before the finale, as docs/EXPANSION.md promises.
    expect(game().rules.player).toMatchObject({ xp: 700, level: 5, unspentPoints: 0 });

    // The finale, the hard way.
    await say('blacksmith', 'I will see what');
    await solve('silent_mine', 'silent_mine', ['Attack']);
    await say('blacksmith', 'It is over');
    game().closeDialogue();

    for (const id of Object.keys(QUESTS)) expect(status(id), id).toBe('completed');
    expect(screenShown(game())).toBe('ending');
    expect(endingSummary(game().shownRules).lines).toContain('Quests completed: 6 of 6');
    expect(backend.modelCalls()).toBe(0);

    // And the world stays open afterwards.
    game().interact();
    expect(screenShown(game())).toBeNull();
  });
});
