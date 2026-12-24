import type { EnemyKind } from '@tiny-realms/engine';
import type { Texts } from '../en';
import { capitalized, totalOf, type EnemyCount, type NamedEnemy } from '../types';
import { plural } from './plural';

/** The cases the sentences below need. */
type Forms = {
  /** 1: goblin. */
  readonly one: string;
  /** "Zaatakuj goblina". */
  readonly accusative: string;
  /** "Walka z goblinem". */
  readonly instrumental: string;
  /** 2–4: gobliny. */
  readonly few: string;
  /** 5: goblinów. */
  readonly many: string;
  /** "Walka z 2 goblinami". */
  readonly instrumentalMany: string;
};

const KINDS: Readonly<Record<EnemyKind, Forms>> = {
  goblin: {
    one: 'goblin',
    accusative: 'goblina',
    instrumental: 'goblinem',
    few: 'gobliny',
    many: 'goblinów',
    instrumentalMany: 'goblinami',
  },
  crab: {
    one: 'krab',
    accusative: 'kraba',
    instrumental: 'krabem',
    few: 'kraby',
    many: 'krabów',
    instrumentalMany: 'krabami',
  },
  mushroom: {
    one: 'trujący grzyb',
    accusative: 'trującego grzyba',
    instrumental: 'trującym grzybem',
    few: 'trujące grzyby',
    many: 'trujących grzybów',
    instrumentalMany: 'trującymi grzybami',
  },
  bat: {
    one: 'nietoperz',
    accusative: 'nietoperza',
    instrumental: 'nietoperzem',
    few: 'nietoperze',
    many: 'nietoperzy',
    instrumentalMany: 'nietoperzami',
  },
  skull: {
    one: 'czaszka',
    accusative: 'czaszkę',
    instrumental: 'czaszką',
    few: 'czaszki',
    many: 'czaszek',
    instrumentalMany: 'czaszkami',
  },
  ghost: {
    one: 'duch',
    accusative: 'ducha',
    instrumental: 'duchem',
    few: 'duchy',
    many: 'duchów',
    instrumentalMany: 'duchami',
  },
  cyclops: {
    one: 'cyklop',
    accusative: 'cyklopa',
    instrumental: 'cyklopem',
    few: 'cyklopy',
    many: 'cyklopów',
    instrumentalMany: 'cyklopami',
  },
};

/** "Zaatakuj Klakmora", "Zaatakuj Skrimlę": every name ends in a consonant or in "a". */
const accusative = (name: string) => (name.endsWith('a') ? `${name.slice(0, -1)}ę` : `${name}a`);
const name = (enemy: NamedEnemy) => enemy.name ?? capitalized(KINDS[enemy.kind].one);

/** "goblin", "2 kraby", "czaszka i 2 nietoperze". */
const group = (counts: readonly EnemyCount[]): string =>
  counts
    .map(({ kind, count }) => {
      const { one, few, many } = KINDS[kind];
      return count === 1 ? one : `${count} ${plural(count, one, few, many)}`;
    })
    .join(' i ');

export const enemies: Texts['enemies'] = {
  name,
  group,
  fightWith: (counts) =>
    `Walka z ${counts
      .map(({ kind, count }) =>
        count === 1 ? KINDS[kind].instrumental : `${count} ${KINDS[kind].instrumentalMany}`,
      )
      .join(' i ')}`,
  ambush: (counts) => `${totalOf(counts) === 1 ? 'Atakuje' : 'Atakują'} cię ${group(counts)}!`,
  attack: (enemy) =>
    `Zaatakuj ${enemy.name === null ? KINDS[enemy.kind].accusative : accusative(enemy.name)}`,
  attacks: (enemy) => `${name(enemy)} atakuje`,
  attacksMira: (enemy) => `${name(enemy)} atakuje Mirę`,
  falls: (enemy) => `${name(enemy)} pada i już się nie podnosi.`,
  becomes: (enemy, disposition) =>
    ({
      friendly: `${name(enemy)} patrzy na ciebie życzliwiej.`,
      neutral: `${name(enemy)} uspokaja się.`,
      hostile: `${name(enemy)} pała teraz do ciebie wrogością.`,
    })[disposition],
};
