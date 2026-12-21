import type { InteractableId } from '../interactables';
import type { DialogueScript, DialogueSpeaker } from './dialogue';

/** Display names of speaking characters; narrator lines are titled with the object's name. */
export const SPEAKER_NAMES: Readonly<Record<Exclude<DialogueSpeaker, 'narrator'>, string>> = {
  ranger: 'Leśniczy',
  goblin: 'Goblin',
};

/**
 * Static dialogues (Stage 3). They do not change game state. The AI Game Master replaces
 * them in Stage 5; they then remain the fallback when the AI is unavailable.
 */
export const DIALOGUE_SCRIPTS: Readonly<Record<InteractableId, DialogueScript>> = {
  ranger: [
    {
      speaker: 'ranger',
      text: 'Witaj, wędrowcze. Niewielu zapuszcza się tak głęboko w ten las.',
    },
    {
      speaker: 'ranger',
      text: 'Podczas ostatniego patrolu zgubiłem rodzinny amulet. Ostatni raz miałem go przy starych ruinach, na końcu ścieżki.',
    },
    {
      speaker: 'ranger',
      text: 'Jeśli pójdziesz w tamtą stronę, uważaj. Od kilku dni kręci się tam goblin.',
    },
  ],
  goblin: [
    { speaker: 'goblin', text: 'Stój! To moje ruiny. Moje kamienie, moje skarby!' },
    { speaker: 'goblin', text: 'Nic tu nie ma. Nic błyszczącego. Wcale!' },
    { speaker: 'goblin', text: 'Idź sobie, zanim się zdenerwuję!' },
  ],
  camp_chest: [
    {
      speaker: 'narrator',
      text: 'Drewniana skrzynia okuta żelazem. Zawiasy porósł mech, ale wieko wygląda na całe.',
    },
  ],
};
