import { getInteractable } from '../game/interactables';
import { isBusy, useGameStore } from '../store/gameStore';

/** "E — Talk · Ranger": shown while an object is in range and nothing else is open. */
export function InteractionPrompt() {
  const nearbyId = useGameStore((state) => state.nearbyInteractableId);
  const busy = useGameStore(isBusy);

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
