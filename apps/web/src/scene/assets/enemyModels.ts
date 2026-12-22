import { enemyInfo } from '../../game/combat/enemyInfo';
import { enemiesAt } from '../../game/world/enemies';
import type { PlaceId } from '../../game/world/places';
import { ENEMY_MODELS, type CharacterModel } from './characterModels';

/** The models of the enemies of a place, to load together with it. */
export function enemyModelsOf(place: PlaceId): readonly CharacterModel[] {
  return enemiesAt(place).map((id) => ENEMY_MODELS[enemyInfo(id).kind]);
}
