import { z } from 'zod';

/**
 * Turns the saves of earlier versions into the current one (docs/EXPANSION.md, section 15). Each
 * step goes one version up, and they run one after another. The schemas and lists of an old
 * version are frozen here: they must not follow the engine.
 */

const count = z.number().int().min(0).max(9999);
const finite = z.number().finite();

const SaveV1Schema = z.object({
  version: z.literal(1),
  rules: z.object({
    player: z.object({
      hp: count,
      coins: count,
      inventory: z.array(
        z.object({
          id: z.enum(['ranger_amulet', 'health_potion', 'herbs']),
          quantity: z.number().int().min(1),
        }),
      ),
    }),
    goblin: z.object({
      hp: count,
      alive: z.boolean(),
      hasAmulet: z.boolean(),
      disposition: z.enum(['hostile', 'neutral', 'friendly']),
    }),
    quest: z.enum(['not_started', 'active', 'amulet_found', 'completed']),
    chestOpened: z.boolean(),
    combatRound: z.number().int().min(1).max(999).nullable(),
  }),
  hero: z.object({ x: finite, z: finite, facing: finite }),
  endingDismissed: z.boolean(),
  // Saves from before the world map have none (docs/ARCHITECTURE.md, decision 76).
  discoveredRegions: z
    .array(z.enum(['forgotten_forest', 'birchford', 'mirror_lake', 'gloomfen', 'greyridge']))
    .default(['forgotten_forest']),
});
type SaveV1 = z.infer<typeof SaveV1Schema>;

const V2_STATUS = {
  not_started: 'available',
  active: 'active',
  amulet_found: 'ready_to_turn_in',
  completed: 'completed',
} as const satisfies Record<SaveV1['rules']['quest'], string>;

/** Version 1 did not record how the amulet was won; the goblin's fate tells. */
function amuletApproach({ alive, hasAmulet, disposition }: SaveV1['rules']['goblin']) {
  if (hasAmulet) return null;
  if (!alive) return 'fight_goblin';
  return disposition === 'friendly' ? 'persuade_goblin' : 'steal_amulet';
}

/** Version 2 (stage 11): quests by id with their progress, world flags and the tracked quest. */
function fromV1(raw: unknown): unknown {
  const parsed = SaveV1Schema.safeParse(raw);
  if (!parsed.success) return null;
  const { rules, ...rest } = parsed.data;
  const { quest, ...otherRules } = rules;
  return {
    ...rest,
    version: 2,
    rules: {
      ...otherRules,
      quests: {
        lost_amulet: {
          status: V2_STATUS[quest],
          known: true,
          progress: { amulet: rules.goblin.hasAmulet ? 0 : 1 },
          approach: amuletApproach(rules.goblin),
        },
      },
      flags: [],
    },
    trackedQuest: 'lost_amulet',
  };
}

const SaveV2Schema = z.object({
  version: z.literal(2),
  rules: z.object({
    player: z.object({
      hp: count,
      coins: count,
      inventory: z.array(
        z.object({
          id: z.enum(['ranger_amulet', 'health_potion', 'herbs']),
          quantity: z.number().int().min(1),
        }),
      ),
    }),
    goblin: z.object({
      hp: count,
      alive: z.boolean(),
      hasAmulet: z.boolean(),
      disposition: z.enum(['hostile', 'neutral', 'friendly']),
    }),
    quests: z.record(
      z.string(),
      z.object({
        status: z.enum(['locked', 'available', 'active', 'ready_to_turn_in', 'completed']),
        known: z.boolean(),
        progress: z.record(z.string(), count),
        approach: z.string().nullable(),
      }),
    ),
    flags: z.array(z.string()),
    chestOpened: z.boolean(),
    combatRound: z.number().int().min(1).max(999).nullable(),
  }),
  hero: z.object({ x: finite, z: finite, facing: finite }),
  endingDismissed: z.boolean(),
  discoveredRegions: z.array(
    z.enum(['forgotten_forest', 'birchford', 'mirror_lake', 'gloomfen', 'greyridge']),
  ),
  trackedQuest: z.string().nullable(),
});

/** What the lost amulet, the only quest of version 2, gives since version 3: level 2 and its HP. */
const AMULET_XP = 100;
const AMULET_LEVEL_HP = 2;

/** Version 3 (stage 12): experience, and the ability points spent so far. */
function fromV2(raw: unknown): unknown {
  const parsed = SaveV2Schema.safeParse(raw);
  if (!parsed.success) return null;
  const { rules, ...rest } = parsed.data;
  const { player } = rules;
  const rewarded = rules.quests.lost_amulet?.status === 'completed';
  // A fallen hero gets no HP: that would undo the defeat.
  const hp = rewarded && player.hp > 0 ? player.hp + AMULET_LEVEL_HP : player.hp;
  return {
    ...rest,
    version: 3,
    rules: {
      ...rules,
      player: {
        ...player,
        hp,
        xp: rewarded ? AMULET_XP : 0,
        spentPoints: { strength: 0, dexterity: 0, charisma: 0, constitution: 0 },
      },
    },
  };
}

const SaveV3Schema = SaveV2Schema.extend({
  version: z.literal(3),
  rules: SaveV2Schema.shape.rules.extend({
    player: SaveV2Schema.shape.rules.shape.player.extend({
      xp: count,
      spentPoints: z.object({
        strength: count,
        dexterity: count,
        charisma: count,
        constitution: count,
      }),
    }),
  }),
});

/**
 * Version 4 (stage 13): every enemy by id, a fight with both of its sides, and the place to wake up
 * at. The goblin was the only enemy, and a fallen hero left no save.
 */
function fromV3(raw: unknown): unknown {
  const parsed = SaveV3Schema.safeParse(raw);
  if (!parsed.success || parsed.data.rules.player.hp === 0) return null;
  const { rules, ...rest } = parsed.data;
  const { goblin, combatRound, ...otherRules } = rules;
  return {
    ...rest,
    version: 4,
    rules: {
      ...otherRules,
      enemies: {
        goblin: {
          hp: goblin.alive ? goblin.hp : 0,
          disposition: goblin.disposition,
          items: goblin.hasAmulet ? ['ranger_amulet'] : [],
        },
      },
      combat:
        combatRound === null
          ? null
          : {
              encounterId: 'goblin',
              round: combatRound,
              turn: 'player',
              party: ['player'],
              enemies: ['goblin'],
            },
      restPlace: 'camp',
    },
  };
}

const SaveV4Schema = SaveV2Schema.extend({
  version: z.literal(4),
  rules: z.object({
    player: SaveV3Schema.shape.rules.shape.player,
    enemies: z.record(
      z.string(),
      z.object({
        hp: count,
        disposition: z.enum(['hostile', 'neutral', 'friendly']),
        items: z.array(z.enum(['ranger_amulet', 'health_potion', 'herbs'])),
      }),
    ),
    quests: SaveV2Schema.shape.rules.shape.quests,
    flags: z.array(z.string()),
    chestOpened: z.boolean(),
    combat: z
      .object({
        encounterId: z.string(),
        round: z.number().int().min(1).max(999),
        turn: z.string(),
        party: z.array(z.string()),
        enemies: z.array(z.string()),
      })
      .nullable(),
    restPlace: z.enum(['camp', 'inn']),
  }),
});

/**
 * Version 5 (stage 14): approaches that have failed, items taken from the ground, and which ending
 * was closed. Until then that could only be the one of the lost amulet.
 */
function fromV4(raw: unknown): unknown {
  const parsed = SaveV4Schema.safeParse(raw);
  if (!parsed.success) return null;
  const { rules, endingDismissed, ...rest } = parsed.data;
  const quests = Object.entries(rules.quests).map(([id, quest]) => [id, { ...quest, closed: [] }]);
  return {
    ...rest,
    version: 5,
    rules: { ...rules, quests: Object.fromEntries(quests) as unknown, taken: [] },
    dismissedEnding: endingDismissed ? 'lost_amulet' : null,
  };
}

const ITEMS_V5 = ['ranger_amulet', 'health_potion', 'herbs', 'timber', 'medallion'] as const;

const SaveV5Schema = z.object({
  version: z.literal(5),
  rules: z.object({
    player: SaveV4Schema.shape.rules.shape.player.extend({
      inventory: z.array(z.object({ id: z.enum(ITEMS_V5), quantity: z.number().int().min(1) })),
    }),
    enemies: z.record(
      z.string(),
      z.object({
        hp: count,
        disposition: z.enum(['hostile', 'neutral', 'friendly']),
        items: z.array(z.enum(ITEMS_V5)),
      }),
    ),
    quests: z.record(
      z.string(),
      z.object({
        status: z.enum(['locked', 'available', 'active', 'ready_to_turn_in', 'completed']),
        known: z.boolean(),
        progress: z.record(z.string(), count),
        approach: z.string().nullable(),
        closed: z.array(z.string()),
      }),
    ),
    flags: z.array(z.string()),
    taken: z.array(z.string()),
    chestOpened: z.boolean(),
    combat: SaveV4Schema.shape.rules.shape.combat,
    restPlace: z.enum(['camp', 'inn']),
  }),
  hero: SaveV4Schema.shape.hero,
  dismissedEnding: z.string().nullable(),
  discoveredRegions: SaveV4Schema.shape.discoveredRegions,
  trackedQuest: z.string().nullable(),
});

/** The XP of each level, and the HP Mira has at it, as they were when she joined the game. */
const LEVEL_XP_V6 = [0, 100, 250, 450, 700];
const MIRA_HP_V6 = [14, 16, 18, 20, 22];

/** Version 6 (stage 15): the companion. Whoever has rescued Mira can ask her to come along. */
function fromV5(raw: unknown): unknown {
  const parsed = SaveV5Schema.safeParse(raw);
  if (!parsed.success) return null;
  const { rules, ...rest } = parsed.data;
  const level = LEVEL_XP_V6.filter((xp) => rules.player.xp >= xp).length;
  const rescued = rules.quests.lost_healer?.status === 'completed';
  return {
    ...rest,
    version: 6,
    rules: {
      ...rules,
      companion: {
        status: rescued ? 'available' : 'unmet',
        hp: MIRA_HP_V6[level - 1],
        healingAttempts: 3,
      },
    },
  };
}

const SaveV6Schema = SaveV5Schema.extend({
  version: z.literal(6),
  rules: SaveV5Schema.shape.rules.extend({
    companion: z.object({
      status: z.enum(['unmet', 'available', 'following', 'waiting']),
      hp: count,
      healingAttempts: count,
    }),
  }),
});

/** Who is at the end of the mine, with their full HP. */
const MINE_HP_V6 = { mine_cyclops: 12, arena_skull_1: 6, arena_skull_2: 6 };

/** Whether the save shows that the cyclops was attacked or startled. An escape unhurt does not. */
function hasMetCyclops({ enemies, quests, combat }: z.infer<typeof SaveV6Schema>['rules']) {
  return (
    combat?.encounterId === 'silent_mine' ||
    quests.silent_mine?.closed.includes('collapse_shaft') === true ||
    Object.entries(MINE_HP_V6).some(([id, full]) => (enemies[id]?.hp ?? full) < full)
  );
}

/**
 * Version 7 (the end of stage 15): where Mira has been with the hero, and a cyclops that is not
 * hostile from the start, so that she can treat its wound.
 */
function fromV6(raw: unknown): unknown {
  const parsed = SaveV6Schema.safeParse(raw);
  if (!parsed.success) return null;
  const { rules, ...rest } = parsed.data;
  const { mine_cyclops: cyclops } = rules.enemies;
  const enemies =
    cyclops && !hasMetCyclops(rules)
      ? { ...rules.enemies, mine_cyclops: { ...cyclops, disposition: 'neutral' } }
      : rules.enemies;
  return { ...rest, version: 7, rules: { ...rules, enemies }, companionRegions: [] };
}

const MIGRATIONS: ReadonlyMap<number, (raw: unknown) => unknown> = new Map([
  [1, fromV1],
  [2, fromV2],
  [3, fromV3],
  [4, fromV4],
  [5, fromV5],
  [6, fromV6],
]);

const VersionSchema = z.object({ version: z.number().int() });

/** The save in the newest format, or null when it is broken. The caller still validates it. */
export function migrateSave(raw: unknown): unknown {
  let save = raw;
  for (;;) {
    const parsed = VersionSchema.safeParse(save);
    if (!parsed.success) return null;
    const migrate = MIGRATIONS.get(parsed.data.version);
    if (!migrate) return save;
    save = migrate(save);
  }
}
