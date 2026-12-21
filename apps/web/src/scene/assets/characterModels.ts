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
  /**
   * Ground speed (map units per second, at `scale`) at which the walk clip played at
   * normal speed shows no foot sliding. The clip's playback rate is scaled by
   * movement speed / walkClipSpeed.
   */
  readonly walkClipSpeed: number;
  /** Base colour overrides per material name (the pack's `Skin` material is almost black). */
  readonly materialColors?: Readonly<Record<string, string>>;
};

export const HERO_MODEL: CharacterModel = {
  url: '/assets/models/characters/hero-knight.glb',
  scale: 0.48,
  clips: { idle: 'Idle', walk: 'Walk' },
  walkClipSpeed: 0.85,
  materialColors: { Skin: '#c98f6b' },
};
