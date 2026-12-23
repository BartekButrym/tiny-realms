import type { EnemyKind } from '@tiny-realms/engine';
import { ASSETS } from '../../site';

/**
 * Animated characters (Quaternius Ultimate Animated Character Pack, converted glTF -> GLB).
 * Scale, clip names and material fixes live here, not in the model files.
 * Source files and credits: docs/ASSET_CATALOG.md, docs/ASSET_CREDITS.md.
 */
export type CharacterModel = {
  readonly url: string;
  /** Uniform scale bringing the pack's ~3.2-3.6 unit tall characters to ~1.7 map units. */
  readonly scale: number;
  readonly clips: { readonly idle: string; readonly walk: string };
  /** One-shot clips for the fight (GDD 4.3); characters that never fight have none. */
  readonly combatClips?: CombatClips;
  /**
   * Ground speed (map units per second, at `scale`) at which the walk clip played at
   * normal speed shows no foot sliding. The clip's playback rate is scaled by
   * movement speed / walkClipSpeed.
   */
  readonly walkClipSpeed: number;
  /** Base colour overrides per material name (the pack's `Skin` material is almost black). */
  readonly materialColors?: Readonly<Record<string, string>>;
};

/** The hero and the companion also run. */
export type WalkerModel = CharacterModel & {
  /** `clipSpeed` is to `clip` what `walkClipSpeed` is to the walk. */
  readonly run: { readonly clip: string; readonly clipSpeed: number };
};

/** The hero jumps too. */
export type HeroModel = WalkerModel & {
  /** The part of the clip to play, in seconds: from `takeOff` until the feet are down again. */
  readonly jump: { readonly clip: string; readonly takeOff: number; readonly landing: number };
};

export type CombatClips = {
  readonly attack: string;
  readonly hit: string;
  /** Played once and held: the character stays down. */
  readonly down: string;
  readonly victory?: string;
};

/** The pack shares one skeleton and clip set; the measured walk speed scales with the model. */
const HERO_SCALE = 0.48;
const HERO_WALK_CLIP_SPEED = 0.85;
/** Measured the same way: the speed of a foot over the ground while it carries the weight. */
const HERO_RUN_CLIP_SPEED = 2.05;
const SKIN_COLOR = '#c98f6b';

export const HERO_MODEL: HeroModel = {
  url: `${ASSETS}/models/characters/hero-knight.glb`,
  scale: HERO_SCALE,
  clips: { idle: 'Idle', walk: 'Walk' },
  combatClips: { attack: 'SwordSlash', hit: 'RecieveHit', down: 'Death', victory: 'Victory' },
  walkClipSpeed: HERO_WALK_CLIP_SPEED,
  run: { clip: 'Run', clipSpeed: HERO_RUN_CLIP_SPEED },
  // Without the long crouch before and after: the hero does not stop for a jump.
  jump: { clip: 'Jump', takeOff: 0.13, landing: 0.7 },
  materialColors: { Skin: SKIN_COLOR },
};

/** The ranger NPC (`Elf`): green clothes and a hat; the hat makes it look a bit taller. */
export const RANGER_MODEL: CharacterModel = {
  url: `${ASSETS}/models/characters/ranger-elf.glb`,
  scale: HERO_SCALE,
  clips: { idle: 'Idle', walk: 'Walk' },
  walkClipSpeed: HERO_WALK_CLIP_SPEED,
  materialColors: { Skin: SKIN_COLOR },
};

/** The villagers only stand and talk; they share the hero's skeleton, clips and size. */
const villager = (file: string, materialColors: Readonly<Record<string, string>> = {}) =>
  ({
    url: `${ASSETS}/models/characters/${file}.glb`,
    scale: HERO_SCALE,
    clips: { idle: 'Idle', walk: 'Walk' },
    walkClipSpeed: HERO_WALK_CLIP_SPEED,
    materialColors: { Skin: SKIN_COLOR, ...materialColors },
  }) satisfies CharacterModel;

/** `Wizard`: blue robe, pointed hat, white beard. */
export const ELDER_MODEL: CharacterModel = villager('elder-wizard');
/** `Chef_Female`, dressed in warm browns instead of kitchen whites. */
export const INNKEEPER_MODEL: CharacterModel = villager('innkeeper-chef', {
  Clothes: '#a8653a',
  Band: '#e6d3a8',
  DarkClothes: '#5a4130',
  Hair: '#7a4524',
});
/** `Viking_Male`: bare arms and a red beard. */
export const BLACKSMITH_MODEL: CharacterModel = villager('blacksmith-viking');
/** `Pirate_Male`: a captain's hat and a wooden leg. */
export const FISHERMAN_MODEL: CharacterModel = villager('fisherman-pirate');

/** Mira, the healer (`Witch`): a plum dress and hat instead of the pack's black. */
export const MIRA_MODEL: WalkerModel = {
  ...villager('mira-witch', {
    Clothes: '#7d3f5c',
    Hat: '#543057',
    Belt: '#5a4130',
    Gold: '#d9a441',
    Hair: '#a9592f',
  }),
  combatClips: { attack: 'Punch', hit: 'RecieveHit', down: 'Death', victory: 'Victory' },
  run: { clip: 'Run', clipSpeed: HERO_RUN_CLIP_SPEED },
};

const GOBLIN_SCALE = 0.4;

/** The goblin (`Goblin_Male`): smaller than the hero; its green `Skin` needs no override. */
export const GOBLIN_MODEL: CharacterModel = {
  url: `${ASSETS}/models/characters/goblin.glb`,
  scale: GOBLIN_SCALE,
  clips: { idle: 'Idle', walk: 'Walk' },
  combatClips: { attack: 'Punch', hit: 'RecieveHit', down: 'Death' },
  walkClipSpeed: (HERO_WALK_CLIP_SPEED * GOBLIN_SCALE) / HERO_SCALE,
};

/** Ground speed of the walk clip at scale 1. */
const MONSTER_WALK_CLIP_SPEED = 1.6;
const ON_FOOT = { idle: 'Idle', walk: 'Walk' };

/**
 * The monsters (Quaternius Cute Animated Monsters): another skeleton with its own clip names, some
 * of them misspelled. The bat has no idle and no walk: it is always flying.
 */
const monster = (file: string, scale: number, clip: { idle: string; walk: string }) =>
  ({
    url: `${ASSETS}/models/monsters/${file}.glb`,
    scale,
    clips: clip,
    combatClips: { attack: 'Bite_Front', hit: 'HitRecieve', down: 'Death' },
    walkClipSpeed: MONSTER_WALK_CLIP_SPEED * scale,
  }) satisfies CharacterModel;

/** What every kind of enemy looks like. */
export const ENEMY_MODELS: Readonly<Record<EnemyKind, CharacterModel>> = {
  goblin: GOBLIN_MODEL,
  crab: monster('crab', 0.45, ON_FOOT),
  mushroom: monster('mushroom', 0.45, ON_FOOT),
  bat: monster('bat', 0.38, { idle: 'Flying', walk: 'Flying' }),
  skull: monster('skull', 0.52, ON_FOOT),
  ghost: monster('ghost', 0.8, ON_FOOT),
  cyclops: monster('cyclops', 1.05, ON_FOOT),
};
