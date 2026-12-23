import { companion } from './companion';
import { conversations } from './conversations';
import { enemies } from './enemies';
import { events } from './events';
import { labels } from './labels';
import { places } from './places';
import { quests } from './quests';
import { ui } from './ui';

/** The game in English. Its type is what every other language has to provide. */
export const en = { companion, conversations, enemies, events, labels, places, quests, ui };

export type Texts = typeof en;
