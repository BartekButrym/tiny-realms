import { BRIDGE_COINS, BRIDGE_TIMBER, questState, type GameState } from '@tiny-realms/engine';
import { coinsLabel } from '../text/labels';
import { close, isClosed, narrator, offer, says, type Conversation } from './conversation';

/** The broken bridge: the village elder, and the bridge itself. */
const BRIDGE = { questId: 'broken_bridge' } as const;

const elder = says('elder');

/** What the elder says once the masons can finish the bridge, by how that came about. */
const READY_LINES: Readonly<Record<string, string>> = {
  bring_timber: 'Good, straight timber. My masons are hammering the frame together as we speak.',
  pay_masons: 'Every coin counted, and not one missing. The masons have already set out.',
  lift_stones:
    'The masons came back pale as flour. They say somebody lifted the fallen stones back onto the piers. By hand!',
};

export function elderConversation(state: GameState): Conversation {
  const { status, approach } = questState(state, BRIDGE.questId);
  const accept = { type: 'accept_quest', ...BRIDGE } as const;
  switch (status) {
    case 'locked':
    case 'available':
      if (approach !== null) {
        return {
          lines: [
            elder('Welcome to Birchford, traveller. You come on a day of wonders.'),
            elder(READY_LINES[approach] ?? 'Somebody has been at work on the old bridge.'),
            elder('Was that you? Then let us finish it together.'),
          ],
          choices: [...offer(state, 'It was me. Let us finish it.', accept), close('Maybe later.')],
        };
      }
      return {
        lines: [
          elder('Welcome to Birchford, traveller. We do not see many new faces these days.'),
          elder(
            'The old stone bridge beyond the ruins has fallen into the river, and nobody has crossed to Greyridge since.',
          ),
          elder(
            `My masons could mend it with ${BRIDGE_TIMBER} bundles of timber. The carter lost some on the way here. Or bring ${coinsLabel(BRIDGE_COINS)}, and they buy their own.`,
          ),
          elder('Or lift the fallen stones yourself. My grandmother always said it could be done.'),
        ],
        choices: [
          ...offer(state, 'I will help you mend the bridge.', accept),
          close('Maybe later.'),
        ],
      };
    case 'active':
      return {
        lines: [
          elder(
            isClosed(state, BRIDGE.questId, 'lift_stones')
              ? `So the stones would not move for you? No shame in that. ${BRIDGE_TIMBER} bundles of timber or ${coinsLabel(BRIDGE_COINS)} will do as well.`
              : `The masons are waiting. ${BRIDGE_TIMBER} bundles of timber, ${coinsLabel(BRIDGE_COINS)}, or a very strong back: any of them will do.`,
          ),
          elder(
            'Look for the timber along the paths: on the road from the camp, by the old ruins, and near the bridge.',
          ),
        ],
        choices: [
          ...offer(state, `Here are ${BRIDGE_TIMBER} bundles of timber.`, {
            type: 'attempt_approach',
            approachId: 'bring_timber',
            ...BRIDGE,
          }),
          ...offer(state, `Here are ${coinsLabel(BRIDGE_COINS)} for the masons.`, {
            type: 'attempt_approach',
            approachId: 'pay_masons',
            ...BRIDGE,
          }),
          close('I will be back.'),
        ],
      };
    case 'ready_to_turn_in':
      return {
        lines: [
          elder(READY_LINES[approach ?? ''] ?? 'The masons have all they need.'),
          elder('Say the word, traveller, and the way to Greyridge is open again.'),
        ],
        choices: [
          ...offer(state, 'Open the bridge.', { type: 'turn_in_quest', ...BRIDGE }),
          close('Not just yet.'),
        ],
      };
    case 'completed':
      return {
        lines: [
          elder('The bridge stands! I walked over it this morning, there and back. Twice.'),
          elder('My grandmother crossed it to be married. She would have liked you, traveller.'),
        ],
        choices: [close('Farewell.')],
      };
  }
}

/** The bridge while it cannot be crossed; afterwards there is nothing to examine. */
export function brokenBridgeConversation(state: GameState): Conversation {
  if (questState(state, BRIDGE.questId).approach !== null) {
    return {
      lines: [
        narrator(
          'The masons have everything they need. They are only waiting for a word from the village elder in Birchford.',
        ),
      ],
      choices: [close('Step back.')],
    };
  }
  if (isClosed(state, BRIDGE.questId, 'lift_stones')) {
    return {
      lines: [
        narrator(
          'You gave these stones all your strength, and they sank even deeper into the mud. It will take timber, or masons, to mend the bridge.',
        ),
      ],
      choices: [close('Step back.')],
    };
  }
  return {
    lines: [
      narrator('The middle of the old bridge lies in the river. There is no way across.'),
      narrator('Some of the fallen stones are within reach of the bank. They look very heavy.'),
    ],
    choices: [
      ...offer(state, 'Lift the stones back into place.', {
        type: 'attempt_approach',
        approachId: 'lift_stones',
        ...BRIDGE,
      }),
      close('Step back.'),
    ],
  };
}
