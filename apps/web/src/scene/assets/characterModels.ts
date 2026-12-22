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

/** A character that also runs; `clipSpeed` is to `clip` what `walkClipSpeed` is to the walk. */
export type RunningCharacterModel = CharacterModel & {
  readonly run: { readonly clip: string; readonly clipSpeed: number };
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

export const HERO_MODEL: RunningCharacterModel = {
  url: '/assets/models/characters/hero-knight.glb',
  scale: HERO_SCALE,
  clips: { idle: 'Idle', walk: 'Walk' },
  combatClips: { attack: 'SwordSlash', hit: 'RecieveHit', down: 'Death', victory: 'Victory' },
  walkClipSpeed: HERO_WALK_CLIP_SPEED,
  run: { clip: 'Run', clipSpeed: HERO_RUN_CLIP_SPEED },
  materialColors: { Skin: SKIN_COLOR },
};

/** The ranger NPC (`Elf`): green clothes and a hat; the hat makes it look a bit taller. */
export const RANGER_MODEL: CharacterModel = {
  url: '/assets/models/characters/ranger-elf.glb',
  scale: HERO_SCALE,
  clips: { idle: 'Idle', walk: 'Walk' },
  walkClipSpeed: HERO_WALK_CLIP_SPEED,
  materialColors: { Skin: SKIN_COLOR },
};

const GOBLIN_SCALE = 0.4;

/** The goblin (`Goblin_Male`): smaller than the hero; its green `Skin` needs no override. */
export const GOBLIN_MODEL: CharacterModel = {
  url: '/assets/models/characters/goblin.glb',
  scale: GOBLIN_SCALE,
  clips: { idle: 'Idle', walk: 'Walk' },
  combatClips: { attack: 'Punch', hit: 'RecieveHit', down: 'Death' },
  walkClipSpeed: (HERO_WALK_CLIP_SPEED * GOBLIN_SCALE) / HERO_SCALE,
};
