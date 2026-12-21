import { getInteractable } from '../game/interactables';
import { isCombatShown, screenShown, useGameStore } from '../store/gameStore';

/** "E — Rozmawiaj · Leśniczy": shown while an object is in range and no dialogue is open. */
export function InteractionPrompt() {
  const nearbyId = useGameStore((state) => state.nearbyInteractableId);
  const busy = useGameStore(
    (state) =>
      state.dialogue !== null ||
      state.pendingRolls.length > 0 ||
      isCombatShown(state) ||
      screenShown(state) !== null,
  );

  if (!nearbyId || busy) return null;
  const object = getInteractable(nearbyId);

  return (
    <p className="interaction-prompt" data-testid="interaction-prompt">
      <kbd>E</kbd>
      <span className="interaction-prompt__action">{object.promptLabel}</span>
      <span className="interaction-prompt__target">{object.name}</span>
    </p>
  );
}
