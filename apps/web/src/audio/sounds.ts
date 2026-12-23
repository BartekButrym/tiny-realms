import type { EnemyKind } from '@tiny-realms/engine';
import { ASSETS } from '../site';

/**
 * Every sound of the game (GDD 8.4) and how it is played. Files live in
 * `public/assets/audio`; their sources are listed in docs/ASSET_CREDITS.md.
 * Volumes are relative (0–1) and tuned so effects sit over the ambient, not under it.
 */
export type SoundCategory =
  /** One-shot effects and the ambience of the places: the "Sounds" switch. */
  | 'sfx'
  /** The background theme: the "Music" switch. */
  | 'music';

export type SoundDefinition = {
  /** Variants of the same sound; one is picked at random each time. */
  readonly files: readonly string[];
  readonly volume: number;
  readonly category: SoundCategory;
  readonly loop?: true;
  /**
   * Played while it still loads, for minutes of sound that need not be in memory. A streamed loop has a
   * short gap where it starts over, so the short loops are kept in memory.
   */
  readonly streamed?: true;
};

const AUDIO = `${ASSETS}/audio`;
const variants = (path: string, count: number, digits = 2) =>
  Array.from(
    { length: count },
    (_, i) => `${AUDIO}/${path}-${String(i + 1).padStart(digits, '0')}.ogg`,
  );

const inFight = (file: string, volume: number) =>
  ({ files: [`${AUDIO}/combat/${file}.ogg`], volume, category: 'sfx' }) as const;

/** The files differ in loudness; these volumes make them about equal (measured in LUFS). */
const ambient = (file: string, volume: number) =>
  ({ files: [`${AUDIO}/ambient/${file}.ogg`], volume, category: 'sfx', loop: true }) as const;

export const SOUNDS = {
  forestAmbient: { ...ambient('forest', 0.35), streamed: true },
  riverAmbient: ambient('river', 0.2),
  nightAmbient: ambient('night', 0.19),
  windAmbient: ambient('wind', 0.17),
  caveAmbient: ambient('cave', 0.45),
  campfireAmbient: ambient('campfire', 0.25),
  forestTheme: {
    files: [`${AUDIO}/music/forest-theme.ogg`],
    // Just below the sounds of the forest.
    volume: 0.11,
    category: 'music',
    loop: true,
    streamed: true,
  },

  dialogue: { files: [`${AUDIO}/ui/dialogue.ogg`], volume: 0.4, category: 'sfx' },
  error: { files: [`${AUDIO}/ui/error.ogg`], volume: 0.4, category: 'sfx' },
  questUpdate: { files: [`${AUDIO}/ui/quest-update.ogg`], volume: 0.5, category: 'sfx' },
  questComplete: { files: [`${AUDIO}/ui/quest-complete.ogg`], volume: 0.6, category: 'sfx' },
  levelUp: { files: [`${AUDIO}/ui/level-up.ogg`], volume: 0.55, category: 'sfx' },
  abilityUp: { files: [`${AUDIO}/dice/success.ogg`], volume: 0.45, category: 'sfx' },
  potion: { files: [`${AUDIO}/ui/inventory.ogg`], volume: 0.6, category: 'sfx' },

  diceRoll: { files: variants('dice/roll', 3), volume: 0.55, category: 'sfx' },
  diceLand: { files: variants('dice/land', 4), volume: 0.7, category: 'sfx' },
  checkSuccess: { files: [`${AUDIO}/dice/success.ogg`], volume: 0.45, category: 'sfx' },
  checkFailure: { files: [`${AUDIO}/dice/fail.ogg`], volume: 0.45, category: 'sfx' },

  swordSwing: { files: variants('combat/swing', 3), volume: 0.6, category: 'sfx' },
  hit: { files: variants('combat/hit', 2), volume: 0.6, category: 'sfx' },
  miss: { files: [`${AUDIO}/combat/miss.ogg`], volume: 0.5, category: 'sfx' },
  drawWeapon: { files: [`${AUDIO}/combat/draw.ogg`], volume: 0.6, category: 'sfx' },
  goblinAttack: { files: [`${AUDIO}/combat/goblin-attack.ogg`], volume: 0.5, category: 'sfx' },
  goblinHurt: { files: [`${AUDIO}/combat/goblin-hurt.ogg`], volume: 0.55, category: 'sfx' },
  goblinDie: { files: [`${AUDIO}/combat/goblin-die.ogg`], volume: 0.6, category: 'sfx' },
  crabAttack: inFight('crab-attack', 0.5),
  crabHurt: inFight('crab-hurt', 0.55),
  crabDie: inFight('crab-die', 0.6),
  mushroomAttack: inFight('mushroom-attack', 0.5),
  mushroomHurt: inFight('mushroom-hurt', 0.55),
  mushroomDie: inFight('mushroom-die', 0.6),
  batAttack: inFight('bat-attack', 0.5),
  batHurt: inFight('bat-hurt', 0.55),
  batDie: inFight('bat-die', 0.6),
  skullAttack: inFight('skull-attack', 0.5),
  skullHurt: inFight('skull-hurt', 0.55),
  skullDie: inFight('skull-die', 0.6),
  ghostAttack: inFight('ghost-attack', 0.5),
  ghostHurt: inFight('ghost-hurt', 0.55),
  ghostDie: inFight('ghost-die', 0.6),
  cyclopsAttack: inFight('cyclops-attack', 0.5),
  cyclopsHurt: inFight('cyclops-hurt', 0.55),
  cyclopsDie: inFight('cyclops-die', 0.6),

  footstep: {
    files: Array.from({ length: 10 }, (_, i) => `${AUDIO}/world/footstep-0${i}.ogg`),
    volume: 0.22,
    category: 'sfx',
  },
  chestOpen: { files: [`${AUDIO}/world/chest-open.ogg`], volume: 0.6, category: 'sfx' },
  coins: { files: [`${AUDIO}/world/coins.ogg`], volume: 0.6, category: 'sfx' },
  pickupPotion: { files: [`${AUDIO}/world/pickup-potion.ogg`], volume: 0.5, category: 'sfx' },
  pickupHerbs: { files: [`${AUDIO}/world/pickup-herbs.ogg`], volume: 0.5, category: 'sfx' },
  pickupAmulet: { files: [`${AUDIO}/world/pickup-amulet.ogg`], volume: 0.6, category: 'sfx' },
} as const satisfies Record<string, SoundDefinition>;

export type SoundId = keyof typeof SOUNDS;

/** The loops of the places; `ambience.ts` says how loud each of them is. */
export type AmbienceId = Extract<SoundId, `${string}Ambient`>;

type EnemyVoice = { readonly attack: SoundId; readonly hurt: SoundId; readonly die: SoundId };

export const ENEMY_VOICES: Readonly<Record<EnemyKind, EnemyVoice>> = {
  goblin: { attack: 'goblinAttack', hurt: 'goblinHurt', die: 'goblinDie' },
  crab: { attack: 'crabAttack', hurt: 'crabHurt', die: 'crabDie' },
  mushroom: { attack: 'mushroomAttack', hurt: 'mushroomHurt', die: 'mushroomDie' },
  bat: { attack: 'batAttack', hurt: 'batHurt', die: 'batDie' },
  skull: { attack: 'skullAttack', hurt: 'skullHurt', die: 'skullDie' },
  ghost: { attack: 'ghostAttack', hurt: 'ghostHurt', die: 'ghostDie' },
  cyclops: { attack: 'cyclopsAttack', hurt: 'cyclopsHurt', die: 'cyclopsDie' },
};

/** Milliseconds between footsteps at walking speed. */
export const FOOTSTEP_INTERVAL_MS = 330;
/** The same while sprinting. */
export const SPRINT_FOOTSTEP_INTERVAL_MS = 255;
