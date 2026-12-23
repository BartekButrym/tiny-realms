import type { Ability, AttackResult, CheckOutcome, CombatEndReason } from '@tiny-realms/engine';
import type { HintId } from '../../game/hints/hints';
import type { ServerStatus } from '../../store/appStore';
import { script } from '../script';
import { labels } from './labels';

type Control = readonly [keys: string, action: string];
type ControlGroup = { readonly title: string; readonly controls: readonly Control[] };

/** The words of the panels, the screens and the corners of the HUD. */
export const ui = {
  close: 'Close',
  continue: 'Continue',
  level: 'Level',
  mira: 'Mira',
  hitPoints: 'Hit points',
  language: 'Language',
  server: {
    checking: 'Backend: checking…',
    online: 'Backend: online',
    offline: 'Backend: offline',
  } satisfies Record<ServerStatus, string>,
  sound: { group: 'Sound', sfx: 'Sounds', music: 'Music', on: 'on', off: 'off' },
  title: {
    title: 'Tiny Realms',
    subtitle: 'A small adventure in five lands',
    story: script(
      'You reach a camp in the Forgotten Forest with a sword and an empty purse. The ranger by the fire has lost a family amulet near the old ruins.',
      'Beyond the trees lie a village, a lake, a swamp and the mountains, and people there need help too.',
      'Talk, sneak or fight your way through. The dice have the last word.',
    ),
    choices: 'Start',
    continue: 'Continue the adventure',
    new: 'New adventure',
    start: 'Start the adventure',
  },
  ending: {
    title: (quest: string): string => `Quest completed: ${quest}`,
    quests: (done: number, all: number): string => `Quests completed: ${done} of ${all}`,
    coins: 'Coins',
    choices: 'What next',
    explore: 'Keep exploring',
    new: 'New adventure',
  },
  controls: {
    title: 'Controls',
    groups: [
      {
        title: 'On the way',
        controls: [
          ['W A S D', 'walk; the arrow keys work too'],
          ['Shift', 'hold it to run'],
          ['Space', 'jump while moving, just for fun'],
          ['E', 'talk, take, use or attack what is near'],
        ],
      },
      {
        title: 'Panels',
        controls: [
          ['M', 'world map'],
          ['J', 'quest journal'],
          ['C', 'character and ability points'],
          ['?', 'these controls'],
          ['Esc', 'close a panel or a conversation'],
        ],
      },
      {
        title: 'Conversations and dice',
        controls: [
          ['E', 'next line, next roll'],
          ['1–9', 'choose a reply'],
        ],
      },
      {
        title: 'In a fight',
        controls: [
          ['1–3', 'attack this enemy'],
          ['F', 'try to flee'],
        ],
      },
      {
        title: 'With a companion',
        controls: [
          ['H', 'ask for healing, also in a fight'],
          ['T', 'talk on the way'],
          ['G', 'have her guard you in a fight'],
        ],
      },
    ] as readonly ControlGroup[],
    /** What is enough to begin with. */
    first: [
      ['W A S D', 'walk'],
      ['Shift', 'run'],
      ['E', 'talk, use, attack'],
      ['?', 'all controls'],
    ] as readonly Control[],
  },
  hints: {
    fight:
      'Pick the enemy to attack, or click it. Losing is not the end: you wake up where you last rested.',
    move: 'Walk about, and hold Shift to run. Press ? to see all controls.',
    journal: 'The journal tells you what to do next, where, and in which ways it can be done.',
    points:
      'You have an ability point to spend. The character panel shows what each ability is good for.',
    rest: (price: number): string =>
      `You are badly hurt. A rest at the campfire is free, a bed at the inn costs ${labels.coins(price)}.`,
    companion:
      'Mira can try to heal you, three times between rests, and you can talk to her on the way.',
    map: 'The world map shows the places you have been to and where your quest leads.',
  } satisfies Record<HintId, string | ((price: number) => string)>,
  hud: {
    hero: 'Hero',
    characterPanel: 'Character panel',
    toSpend: (points: number): string => `${labels.abilityPoints(points)} to spend`,
    inventory: 'Inventory',
    empty: 'Empty',
    use: 'Use',
    potion: 'Heals d6 + 2 HP (not in combat)',
    quest: 'Quest',
    questJournal: 'Quest journal',
    experience: 'Experience',
    maxLevel: 'Max level',
    eventLog: 'Event log',
    minimap: 'Minimap',
  },
  companion: {
    healing: (left: number, all: number): string => `Healing: ${left} of ${all}`,
    healTitle: (modifier: number): string => `Heals d6 + ${modifier} HP, if her check succeeds`,
    heal: 'Heal',
    talk: 'Talk',
  },
  character: {
    title: 'Your hero',
    armorClass: 'Armor class',
    points: (points: number): string =>
      `You have ${labels.abilityPoints(points)} to spend. A spent point cannot be taken back.`,
    noPoints: 'You get an ability point with every new level.',
    abilities: 'Abilities',
    raise: (ability: string): string => `Raise ${ability}`,
    atCap: 'This is as high as it goes.',
    /** What each ability is good for in this game. */
    affects: {
      strength: 'Attack rolls and damage in a fight.',
      dexterity: 'Armor class, stealing and escaping from a fight.',
      charisma: 'Persuading others.',
      constitution: 'Maximum health.',
    } satisfies Record<Ability, string>,
    attackAndDamage: 'Attack and damage',
    theftAndEscape: 'Theft and escape',
    persuasion: 'Persuasion',
    maxHealth: 'Max health',
  },
  combat: {
    results: { victory: 'Victory!', fled: 'You got away', defeat: 'Defeat' } satisfies Record<
      CombatEndReason,
      string
    >,
    round: 'Round',
    yourTurn: 'Your turn',
    turnOf: (name: string): string => `${name}'s turn`,
    turnOrder: 'Turn order',
    yourSide: 'Your side',
    enemies: 'Enemies',
    actions: 'Actions',
    down: 'Down',
    armorClass: 'Armor class',
    flee: 'Flee',
    guard: 'Guard',
    guardDetail: (bonus: string): string => `your AC ${bonus} until the end of the round`,
    heal: 'Heal',
    heals: 'heals',
    attemptsLeft: (left: number, all: number): string => `${left} of ${all} left`,
    wakeUp: 'Wake up',
    wakeUpDetail: (place: string): string => `${place}, with half of your health`,
  },
  dice: {
    yourAttack: 'Your attack',
    attackOf: (name: string): string => `${name}'s attack`,
    damage: 'Damage',
    damageOf: (name: string): string => `${name}'s damage`,
    onMira: 'on Mira',
    criticalHit: 'critical hit: double dice',
    criticalSuccess: 'critical success',
    modifier: 'modifier',
    /** Where a modifier comes from, besides the abilities. */
    sources: { attack_bonus: 'attack bonus', healing: 'healing', companion: 'Mira' },
    checks: {
      critical_success: 'Critical success!',
      success: 'Success',
      failure: 'Failure',
      critical_failure: 'Critical failure!',
    } satisfies Record<CheckOutcome, string>,
    attacks: {
      critical_hit: 'Critical hit!',
      hit: 'Hit',
      miss: 'Miss',
      critical_miss: 'Critical miss!',
    } satisfies Record<AttackResult['outcome'], string>,
    miraHeals: "Mira's healing",
    heals: 'heals',
    healing: 'Healing',
    potion: 'Healing potion',
    rolling: 'Rolling…',
    show: 'Show result',
    next: 'Next roll',
    more: (count: number): string => `${count} more ${count === 1 ? 'roll' : 'rolls'}`,
  },
  dialogue: {
    close: 'Close the conversation',
    closeTitle: 'Close (Esc)',
    replies: 'Replies',
    thinking: 'The Game Master is thinking…',
    skip: 'Skip',
    end: 'End',
    leave: 'Walk away.',
    suggests: (check: string, reason: string): string =>
      `The Game Master suggests a check: ${check}. ${reason}`,
  },
  journal: {
    title: 'Quest journal',
    active: 'Active',
    available: 'Available',
    completed: 'Completed',
    empty: 'You have not heard of any quests yet.',
    track: 'Track',
    tracked: 'Tracked',
    objectives: 'Objectives',
    done: 'done',
    anyWay: 'Any of these will do:',
    ways: 'Ways',
    failed: 'Failed',
    next: 'Next',
    where: 'Where',
    how: 'How',
    recommended: (level: number): string => `For a fight: level ${level} or higher`,
    questCompleted: 'Quest completed',
  },
  map: {
    title: 'World map',
    discovered: (found: number, all: number): string => `${found} of ${all} regions discovered`,
    target: (name: string): string => `Quest target: ${name}`,
    hero: 'The hero',
    newRegion: 'New region discovered',
  },
};
