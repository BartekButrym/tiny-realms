import { afterEach, describe, expect, it } from 'vitest';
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
import { useLanguage } from '../../apps/web/src/i18n/language';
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
 * (the walkthrough tests of the world cover them). Played in Polish too: the replies are picked by
 * their words, and nothing the player reads on the way may be in English.
 */

/** More tries than anybody needs; a quest that cannot be finished ends here. */
const TRIES = 25;
const POINTS: readonly Ability[] = ['strength', 'dexterity', 'strength', 'dexterity'];

/** What the replies are called in the language of the game. */
const words = () => texts().conversations;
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
  if (offered(words().camp.rest)) await chooseWithLuck(words().camp.rest);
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

/** Everything the store has shown so far: conversations, replies, rolls, the log and Mira's words. */
function readEverything(): { readonly seen: ReadonlySet<string>; readonly stop: () => void } {
  const seen = new Set<string>();
  const stop = useGameStore.subscribe((state) => {
    const { dialogue, eventLog, combatNote, companionLine, pendingRolls } = state;
    for (const { text } of dialogue?.lines ?? []) seen.add(text);
    for (const { label } of dialogue?.choices ?? []) seen.add(label);
    for (const { text } of eventLog) seen.add(text);
    for (const text of combatNote) seen.add(text);
    if (companionLine) seen.add(companionLine.text);
    for (const { title, stake, verdict, modifiers } of pendingRolls) {
      for (const text of [title, stake, verdict, ...modifiers.map(({ label }) => label)]) {
        seen.add(text);
      }
    }
  });
  return { seen, stop };
}

const ENGLISH = /\b(?:the|you|your|and|with|of|is|against|DC|AC|HP|XP|d20|d6|coins?)\b/i;

describe('the whole adventure, played honestly and without AI', () => {
  afterEach(() => useLanguage.setState({ language: 'en' }));

  it.each([
    ['en', 1],
    ['en', 2],
    ['en', 3],
    ['en', 4],
    ['en', 5],
    ['en', 6],
    ['pl', 1],
    ['pl', 2],
  ] as const)('can be finished in %s with dice %i', async (language, seed) => {
    useLanguage.setState({ language });
    const { seen, stop } = readEverything();
    const backend = startAdventure(null);
    useGameStore.setState({ started: false, rng: createSeededRng(seed) });
    expect(screenShown(game())).toBe('title');
    expect(texts().ui.title.story.length).toBeGreaterThan(0);
    game().interact();
    expect(screenShown(game())).toBeNull();

    // Quest 1, at level 1.
    await say('ranger', words().amulet.accept);
    await solve('lost_amulet', 'goblin', [words().goblin.steal, words().goblin.attack]);
    await say('ranger', words().amulet.turnIn);
    spendPoints();
    expect(game().rules.player.level).toBe(2);

    // Quest 4 brings Mira.
    await say('innkeeper', words().healer.accept);
    await talkTo('fallen_trunk');
    await chooseWithLuck(words().healer.heave);
    if (status('lost_healer') === 'active') {
      await solve('lost_healer', 'island_mushrooms', [words().healer.attack]);
    }
    await say('innkeeper', words().healer.turnIn);
    spendPoints();
    await say('mira', words().mira.askToJoin);
    expect(game().rules.companion.status).toBe('following');

    // Quest 3 at the lake, and the enemies on this side of the river.
    await say('fisherman', words().crabs.accept);
    await solve('crab_trouble', 'pier_crabs', [words().crabs.lure, words().crabs.attack]);
    await say('fisherman', words().crabs.turnIn);
    spendPoints();
    await clear('lake_crabs', 'lake_crab_1');
    await clear('fen_mushrooms', 'fen_mushroom_1');
    await clear('fen_bats', 'fen_bat_1');

    // The page is closed, and the adventure goes on another day.
    reload();
    useGameStore.setState({ rng: createSeededRng(seed + 100) });

    // Quest 5, from Mira.
    await sayToMira(words().lights.accept);
    await solve('fen_lights', 'fen_ghost', [words().lights.comfort, words().lights.attack]);
    await sayToMira(words().lights.turnIn);
    spendPoints();

    // Quest 2 opens the way over the river.
    expect(bridgeShown(game())).toBe('broken');
    await say('elder', words().bridge.accept);
    for (const id of ['timber_bridge', 'timber_ruins', 'timber_road'] as const) await talkTo(id);
    await say('elder', words().bridge.giveTimber);
    await say('elder', words().bridge.open);
    expect(bridgeShown(game())).toBe('open');
    spendPoints();
    await clear('ridge_bats', 'ridge_skull');

    // Five quests and ten enemies: level 5 before the finale, as docs/EXPANSION.md promises.
    expect(game().rules.player).toMatchObject({ xp: 700, level: 5, unspentPoints: 0 });

    // The finale, the hard way.
    await say('blacksmith', words().mine.accept);
    await solve('silent_mine', 'silent_mine', [words().mine.attack]);
    await say('blacksmith', words().mine.turnIn);
    game().closeDialogue();

    for (const id of Object.keys(QUESTS)) expect(status(id), id).toBe('completed');
    expect(screenShown(game())).toBe('ending');
    expect(endingSummary(game().shownRules).lines).toContain(texts().ui.ending.quests(6, 6));
    expect(backend.modelCalls()).toBe(0);

    stop();
    expect(seen.size).toBeGreaterThan(200);
    const english = [...seen].filter((text) => ENGLISH.test(text));
    if (language === 'pl') expect(english).toEqual([]);
    else expect(english.length).toBeGreaterThan(100);

    // And the world stays open afterwards.
    game().interact();
    expect(screenShown(game())).toBeNull();
  });
});
