import type { EnemyDisposition, EnemyKind } from '@tiny-realms/engine';
import { capitalized, totalOf, type EnemyCount, type NamedEnemy } from '../types';

const KINDS: Readonly<Record<EnemyKind, { readonly one: string; readonly many: string }>> = {
  goblin: { one: 'goblin', many: 'goblins' },
  crab: { one: 'crab', many: 'crabs' },
  mushroom: { one: 'poisonous mushroom', many: 'poisonous mushrooms' },
  bat: { one: 'bat', many: 'bats' },
  skull: { one: 'skull', many: 'skulls' },
  ghost: { one: 'ghost', many: 'ghosts' },
  cyclops: { one: 'cyclops', many: 'cyclopes' },
};

/** In a sentence: "the goblin", "crab 2". */
const inText = ({ kind, number }: NamedEnemy): string =>
  number === null ? `the ${KINDS[kind].one}` : `${KINDS[kind].one} ${number}`;

/** "the goblin", "2 crabs", "a skull and 2 bats". */
const group = (counts: readonly EnemyCount[]): string =>
  counts
    .map(({ kind, count }) => {
      if (count > 1) return `${count} ${KINDS[kind].many}`;
      return `${totalOf(counts) === 1 ? 'the' : 'a'} ${KINDS[kind].one}`;
    })
    .join(' and ');

/** What the enemies are called: the engine knows only their ids and kinds. */
export const enemies = {
  /** On a card: "Goblin", or "Crab 2" when there are more of its kind in the fight. */
  name: ({ kind, number }: NamedEnemy): string =>
    capitalized(number === null ? KINDS[kind].one : `${KINDS[kind].one} ${number}`),
  group,
  fightWith: (counts: readonly EnemyCount[]): string => `Fight with ${group(counts)}`,
  ambush: (counts: readonly EnemyCount[]): string =>
    `${capitalized(group(counts))} ${totalOf(counts) === 1 ? 'attacks' : 'attack'} you!`,
  /** The hero's option. */
  attack: (enemy: NamedEnemy): string => `Attack ${inText(enemy)}`,
  attacks: (enemy: NamedEnemy): string => `${capitalized(inText(enemy))} attacks`,
  attacksMira: (enemy: NamedEnemy): string => `${capitalized(inText(enemy))} attacks Mira`,
  falls: (enemy: NamedEnemy): string => `${capitalized(inText(enemy))} falls, defeated.`,
  becomes: (enemy: NamedEnemy, disposition: EnemyDisposition): string => {
    const who = capitalized(inText(enemy));
    return {
      friendly: `${who} looks at you more kindly.`,
      neutral: `${who} calms down.`,
      hostile: `${who} is hostile now.`,
    }[disposition];
  },
};
