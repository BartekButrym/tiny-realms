import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useLanguage } from '../i18n/language';
import { useGameStore } from '../store/gameStore';
import { AdventureScreen } from './AdventureScreen';
import { LanguageSwitch } from './LanguageSwitch';
import { PlayerHud } from './PlayerHud';

const language = useLanguage.getState();
const game = useGameStore.getState();
const pick = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('LanguageSwitch', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    useLanguage.setState(language, true);
    useGameStore.setState(game, true);
    localStorage.clear();
  });

  it('shows which language is on', () => {
    render(<LanguageSwitch />);
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    pick('Polski');
    expect(screen.getByRole('button', { name: 'Polski' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('group', { name: 'Język' })).toBeInTheDocument();
  });

  it('changes what is on screen at once, and back', () => {
    render(
      <>
        <LanguageSwitch />
        <PlayerHud />
      </>,
    );
    expect(screen.getByText('Inventory')).toBeInTheDocument();
    pick('Polski');
    expect(screen.getByText('Ekwipunek')).toBeInTheDocument();
    expect(screen.queryByText('Inventory')).toBeNull();
    pick('English');
    expect(screen.getByText('Inventory')).toBeInTheDocument();
  });

  it('is on the title screen too', () => {
    useGameStore.setState({ started: false });
    render(<AdventureScreen />);
    pick('Polski');
    expect(screen.getByRole('button', { name: /Rozpocznij przygodę/ })).toBeInTheDocument();
  });
});
