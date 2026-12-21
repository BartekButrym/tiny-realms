import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAudioSettings } from '../audio/audioSettings';
import { SoundToggles } from './SoundToggles';

const initial = useAudioSettings.getState();

describe('SoundToggles', () => {
  beforeEach(() => {
    localStorage.clear();
    useAudioSettings.setState(initial, true);
  });

  it('switches effects and music separately', () => {
    render(<SoundToggles />);
    const music = screen.getByRole('button', { name: /Muzyka/ });
    expect(music).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(music);
    expect(music).toHaveAttribute('aria-pressed', 'false');
    expect(music).toHaveTextContent('Muzyka: wył.');
    expect(screen.getByRole('button', { name: /Dźwięki/ })).toHaveTextContent('Dźwięki: wł.');
  });
});
