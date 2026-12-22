import { BRIDGE_COINS, BRIDGE_TIMBER, BROKEN_BRIDGE_XP, LIFT_STONES_DC } from '../../game/config';
import type { QuestDefinition } from '../types';

/** The masons can finish the bridge; they do once the elder knows. */
const MENDED = 'bridge_mended';
/** The bridge can be crossed. */
export const BRIDGE_OPEN = 'bridge_open';

/**
 * The broken bridge (docs/EXPANSION.md, section 8): the elder of Birchford wants the way to
 * Greyridge back. Timber and coins go to the elder, the stones are lifted at the bridge.
 */
export const BROKEN_BRIDGE: QuestDefinition = {
  id: 'broken_bridge',
  giver: 'elder',
  knownFromStart: false,
  prerequisites: [],
  objectives: [{ id: 'mend', type: 'flag', flag: MENDED }],
  approaches: [
    {
      id: 'bring_timber',
      type: 'cost',
      cost: { items: [{ itemId: 'timber', quantity: BRIDGE_TIMBER }] },
      requires: [],
      onSuccess: [{ type: 'set_flag', flag: MENDED }],
    },
    {
      id: 'pay_masons',
      type: 'cost',
      cost: { coins: BRIDGE_COINS },
      requires: [],
      onSuccess: [{ type: 'set_flag', flag: MENDED }],
    },
    {
      id: 'lift_stones',
      type: 'check',
      check: { ability: 'strength', difficultyClass: LIFT_STONES_DC },
      requires: [],
      onSuccess: [{ type: 'set_flag', flag: MENDED }],
      onFailure: [{ type: 'close_approach' }],
      onCriticalFailure: [{ type: 'close_approach' }],
    },
  ],
  pickups: [
    { id: 'timber_bridge', itemId: 'timber' },
    { id: 'timber_ruins', itemId: 'timber' },
    { id: 'timber_road', itemId: 'timber' },
  ],
  rewards: { coins: 0, xp: BROKEN_BRIDGE_XP },
  setsFlags: [BRIDGE_OPEN],
};
