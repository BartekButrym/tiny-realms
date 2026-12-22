import { facingFromDirection, type RestPlace, type Vec2 } from '@tiny-realms/engine';

/** Where the hero stands after waking up: by the campfire, or in front of the inn. */
type RestSpot = { readonly position: Vec2; readonly facing: number };

export const REST_SPOTS: Readonly<Record<RestPlace, RestSpot>> = {
  camp: { position: { x: 2.85, z: 3.75 }, facing: facingFromDirection({ x: 1, z: 1 }) },
  inn: { position: { x: 30.6, z: 22.6 }, facing: facingFromDirection({ x: 0, z: 1 }) },
};
