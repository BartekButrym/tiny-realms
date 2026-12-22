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

const MIGRATIONS: ReadonlyMap<number, (raw: unknown) => unknown> = new Map([[1, fromV1]]);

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
