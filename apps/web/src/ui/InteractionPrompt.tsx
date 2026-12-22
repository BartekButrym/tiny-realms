import { standingEnemies } from '@tiny-realms/engine';
import { describeGroup } from '../game/combat/enemyInfo';
import { getInteractable } from '../game/interactables';
import { isBusy, useGameStore } from '../store/gameStore';

/** "E — Talk · Ranger", or "E — Attack · 2 crabs": shown while something is in range and nothing is open. */
export function InteractionPrompt() {
  const nearbyId = useGameStore((state) => state.nearbyInteractableId);
  const encounterId = useGameStore((state) => state.nearbyEncounterId);
  const rules = useGameStore((state) => state.rules);
  const busy = useGameStore(isBusy);

  if (busy) return null;
  const object = nearbyId ? getInteractable(nearbyId) : null;
  const prompt = object
    ? { action: object.promptLabel, target: object.name }
    : encounterId
      ? { action: 'Attack', target: describeGroup(standingEnemies(rules, encounterId)) }
      : null;
  if (!prompt) return null;

  return (
    <p className="interaction-prompt" data-testid="interaction-prompt">
      <kbd>E</kbd>
      <span className="interaction-prompt__action">{prompt.action}</span>
      <span className="interaction-prompt__target">{prompt.target}</span>
    </p>
  );
}
