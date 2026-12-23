/** The keys of the game, for the title screen and the controls screen (`?`). */
export type Control = readonly [keys: string, action: string];

export type ControlGroup = { readonly title: string; readonly controls: readonly Control[] };

export const CONTROL_GROUPS: readonly ControlGroup[] = [
  {
    title: 'On the way',
    controls: [
      ['W A S D', 'walk; the arrow keys work too'],
      ['Shift', 'hold it to run'],
      ['Space', 'jump while moving, just for fun'],
      ['E', 'talk, take, use or attack what is near'],
    ],
  },
  {
    title: 'Panels',
    controls: [
      ['M', 'world map'],
      ['J', 'quest journal'],
      ['C', 'character and ability points'],
      ['?', 'these controls'],
      ['Esc', 'close a panel or a conversation'],
    ],
  },
  {
    title: 'Conversations and dice',
    controls: [
      ['E', 'next line, next roll'],
      ['1–9', 'choose a reply'],
    ],
  },
  {
    title: 'In a fight',
    controls: [
      ['1–3', 'attack this enemy'],
      ['F', 'try to flee'],
    ],
  },
  {
    title: 'With a companion',
    controls: [
      ['H', 'ask for healing, also in a fight'],
      ['T', 'talk on the way'],
      ['G', 'have her guard you in a fight'],
    ],
  },
];

/** What is enough to begin with. */
export const FIRST_CONTROLS: readonly Control[] = [
  ['W A S D', 'walk'],
  ['Shift', 'run'],
  ['E', 'talk, use, attack'],
  ['?', 'all controls'],
];
