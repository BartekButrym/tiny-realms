import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyAction, createScriptedRng } from '@tiny-realms/engine';
import { useLanguage } from '../i18n/language';
import { useGameStore } from '../store/gameStore';
import { withMiraFollowing } from '../test/companion';
import { CharacterPanel } from './CharacterPanel';
import { CombatPanel } from './CombatPanel';
import { CompanionHud } from './CompanionHud';
import { ControlsHelp } from './ControlsHelp';
import { PlayerHud } from './PlayerHud';
import { QuestJournal } from './QuestJournal';
import { WorldMap } from './WorldMap';

const initial = useGameStore.getState();
const ENGLISH = /\b(?:the|you|your|and|with|of|is|against|DC|AC|HP|XP|d20|d6|coins?|quests?)\b/i;

/** What is read and what is read aloud. */
function words(root: HTMLElement): string[] {
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const found: string[] = [];
  while (nodes.nextNode()) found.push(nodes.currentNode.textContent ?? '');
  for (const element of root.querySelectorAll('*')) {
    for (const name of ['aria-label', 'aria-valuetext', 'title', 'alt', 'placeholder']) {
      found.push(element.getAttribute(name) ?? '');
    }
  }
  return found.filter((text) => text.trim() !== '');
}

describe('the panels in Polish', () => {
  beforeEach(() => {
    useGameStore.setState(initial, true);
    useLanguage.setState({ language: 'pl' });
    const rules = withMiraFollowing();
    useGameStore.setState({ rules, shownRules: rules });
  });
  afterEach(() => useLanguage.setState({ language: 'en' }));

  it('have no English words', () => {
    const { container } = render(
      <>
        <PlayerHud />
        <CompanionHud />
        <ControlsHelp />
        <CharacterPanel />
        <QuestJournal />
        <WorldMap />
      </>,
    );
    const toggles = ['toggleCharacter', 'toggleJournal', 'toggleMap'] as const;
    for (const toggle of toggles) {
      act(() => useGameStore.getState()[toggle]());
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(words(container).filter((text) => ENGLISH.test(text))).toEqual([]);
      act(() => useGameStore.getState()[toggle]());
    }
  });

  it('show a fight in Polish', () => {
    const { container } = render(<CombatPanel />);
    const start = { type: 'start_combat', encounterId: 'goblin' } as const;
    const fighting = applyAction(useGameStore.getState().rules, start, createScriptedRng([])).state;
    act(() => useGameStore.setState({ rules: fighting, shownRules: fighting, combatNote: [] }));
    expect(screen.getByRole('dialog', { name: 'Walka z goblinem' })).toHaveTextContent('k20');
    expect(words(container).filter((text) => ENGLISH.test(text))).toEqual([]);
  });
});
