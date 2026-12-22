import { enemyInfo } from '../../game/combat/enemyInfo';
import { ROAMING_GROUPS } from '../../game/world/enemies';
import type { PlaceId } from '../../game/world/places';
import { ENEMY_MODELS, type CharacterModel } from './characterModels';

/** The models of the free-roaming enemies of a place, to load together with it. */
export function enemyModelsOf(place: PlaceId): readonly CharacterModel[] {
  return ROAMING_GROUPS.filter((group) => group.place === place).flatMap(({ members }) =>
    members.map(({ id }) => ENEMY_MODELS[enemyInfo(id).kind]),
  );
}
