import {
  COMPANION_ID,
  ENCOUNTERS,
  HERO_ID,
  type EnemyId,
  type EnemyKind,
} from '@tiny-realms/engine';

/** What the enemies are called: the engine knows only their ids and kinds. */
type KindName = { readonly one: string; readonly many: string };

export const KIND_NAMES: Readonly<Record<EnemyKind, KindName>> = {
  goblin: { one: 'goblin', many: 'goblins' },
  crab: { one: 'crab', many: 'crabs' },
  mushroom: { one: 'poisonous mushroom', many: 'poisonous mushrooms' },
  bat: { one: 'bat', many: 'bats' },
  skull: { one: 'skull', many: 'skulls' },
  ghost: { one: 'ghost', many: 'ghosts' },
  cyclops: { one: 'cyclops', many: 'cyclopes' },
};

export type EnemyInfo = {
  readonly kind: EnemyKind;
  /** On a card: "Goblin", or "Crab 2" when there are more of its kind in the fight. */
  readonly name: string;
  /** In a sentence: "the goblin", "crab 2". */
  readonly inText: string;
};

export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const INFO: ReadonlyMap<EnemyId, EnemyInfo> = new Map(
  Object.values(ENCOUNTERS).flatMap(({ enemies }) =>
    enemies.map(({ id, kind }): [EnemyId, EnemyInfo] => {
      const alike = enemies.filter((enemy) => enemy.kind === kind);
      const { one } = KIND_NAMES[kind];
      const numbered = `${one} ${alike.findIndex((enemy) => enemy.id === id) + 1}`;
      const alone = alike.length === 1;
      return [
        id,
        {
          kind,
          name: capitalized(alone ? one : numbered),
          inText: alone ? `the ${one}` : numbered,
        },
      ];
    }),
  ),
);

export function enemyInfo(id: EnemyId): EnemyInfo {
  const info = INFO.get(id);
  if (!info) throw new Error(`Enemy "${id}" has no name`);
  return info;
}

/** Whether an id in a fight is that of an enemy, and not of the hero or of Mira. */
export const isEnemyId = (id: string): boolean => INFO.has(id);

/** Anybody in a fight, on a card and in a sentence. */
export function fighterInfo(id: string): Pick<EnemyInfo, 'name' | 'inText'> {
  if (id === HERO_ID) return { name: 'You', inText: 'you' };
  if (id === COMPANION_ID) return { name: 'Mira', inText: 'Mira' };
  return enemyInfo(id);
}

/** "the goblin", "2 crabs", "a skull and 2 bats". */
export function describeGroup(ids: readonly EnemyId[]): string {
  const counts = new Map<EnemyKind, number>();
  for (const id of ids) {
    const { kind } = enemyInfo(id);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  const parts = [...counts].map(([kind, count]) => {
    if (count > 1) return `${count} ${KIND_NAMES[kind].many}`;
    return `${ids.length === 1 ? 'the' : 'a'} ${KIND_NAMES[kind].one}`;
  });
  return parts.join(' and ');
}
