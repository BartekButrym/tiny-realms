import type { Texts } from '../en';
import { companion } from './companion';
import { conversations } from './conversations';
import { enemies } from './enemies';
import { events } from './events';
import { labels } from './labels';
import { places } from './places';
import { quests } from './quests';
import { ui } from './ui';

/** The game in Polish. The hero is addressed without a gender (docs/ARCHITECTURE.md, "Language"). */
export const pl: Texts = { companion, conversations, enemies, events, labels, places, quests, ui };
