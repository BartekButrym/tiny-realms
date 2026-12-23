import { Html } from '@react-three/drei';
import type { EnemyId } from '@tiny-realms/engine';
import { fighterName } from '../../game/combat/enemyInfo';
import { isNamedInFight } from '../../game/combat/combatView';
import { useTexts } from '../../i18n/texts';
import { useGameStore } from '../../store/gameStore';

/** Gap between the head and the name, in map units. */
const GAP = 0.25;

/**
 * "Bat 2" over an enemy that fights beside others, as on its card in the combat panel: which of the
 * bats is which. `height` is that of the model.
 */
export function EnemyName({ id, height }: { readonly id: EnemyId; readonly height: number }) {
  const shown = useGameStore((state) => isNamedInFight(state.shownRules, id));
  useTexts();
  if (!shown) return null;
  return (
    <Html position={[0, height + GAP, 0]} center zIndexRange={[1, 0]} className="enemy-name">
      {fighterName(id)}
    </Html>
  );
}
