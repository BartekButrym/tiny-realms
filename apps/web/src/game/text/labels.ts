import type { Ability, CheckOutcome, ItemId, QuestStatus } from '@tiny-realms/engine';

/** Polish names of game terms shown in the HUD, the dialogue and the event log. */

export const ABILITY_NAMES: Readonly<Record<Ability, string>> = {
  strength: 'Siła',
  dexterity: 'Zręczność',
  charisma: 'Charyzma',
  constitution: 'Kondycja',
};

export const ITEM_NAMES: Readonly<Record<ItemId, string>> = {
  ranger_amulet: 'Amulet leśniczego',
  health_potion: 'Mikstura lecząca',
  herbs: 'Zioła',
};

export const QUEST_TITLE = 'Zaginiony amulet';

/** What the quest log says to do next in each quest status. */
export const QUEST_STATUS_TEXT: Readonly<Record<QuestStatus, string>> = {
  not_started: 'Porozmawiaj z leśniczym przy obozie.',
  active: 'Odnajdź amulet leśniczego w starych ruinach.',
  amulet_found: 'Wróć z amuletem do leśniczego.',
  completed: 'Ukończony: leśniczy odzyskał amulet.',
};

export const OUTCOME_NAMES: Readonly<Record<CheckOutcome, string>> = {
  critical_success: 'krytyczny sukces!',
  success: 'sukces',
  failure: 'porażka',
  critical_failure: 'krytyczna porażka!',
};

/** "+2", "0", "-1": a modifier as the roll breakdown shows it. */
export function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value);
}

/** Polish plural of "moneta": 1 moneta, 2–4 monety, 5–21 monet, 22–24 monety… */
export function coinsLabel(amount: number): string {
  const lastTwo = Math.abs(amount) % 100;
  const last = lastTwo % 10;
  let word = 'monet';
  if (amount === 1) word = 'moneta';
  else if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) word = 'monety';
  return `${amount} ${word}`;
}
