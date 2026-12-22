import { useFrame } from '@react-three/fiber';
import { useState } from 'react';
import { isPlaceNear, type PlaceId } from '../../game/world/places';
import { useGameStore } from '../../store/gameStore';

/**
 * Turns true once the hero comes near a place, and stays true: what has been loaded is kept.
 * On the title screen it looks at the saved adventure, so that continuing it in the village
 * does not start on an empty meadow.
 */
export function usePlaceNear(id: PlaceId): boolean {
  const [near, setNear] = useState(false);
  useFrame(() => {
    if (near) return;
    const { player, started, savedGame } = useGameStore.getState();
    const hero = !started && savedGame ? savedGame.hero : player.position;
    if (isPlaceNear(id, hero)) setNear(true);
  });
  return near;
}
