import { standingEnemies } from '@tiny-realms/engine';
import { countKinds } from '../game/combat/enemyInfo';
import { getInteractable, objectName } from '../game/interactables';
import { useTexts } from '../i18n/texts';
import { isBusy, useGameStore } from '../store/gameStore';

/** "E — Talk · Tarmen the Ranger", or "E — Attack · 2 crabs": shown while something is in range and nothing is open. */
export function InteractionPrompt() {
  const nearbyId = useGameStore((state) => state.nearbyInteractableId);
  const encounterId = useGameStore((state) => state.nearbyEncounterId);
  const rules = useGameStore((state) => state.rules);
  const busy = useGameStore(isBusy);
  const { enemies, places } = useTexts();

  if (busy) return null;
  const object = nearbyId ? getInteractable(nearbyId) : null;
  const prompt = object
    ? { action: places.prompts[object.prompt], target: objectName(object.id) }
    : encounterId
      ? {
          action: places.prompts.attack,
          target: enemies.group(countKinds(standingEnemies(rules, encounterId))),
        }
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
