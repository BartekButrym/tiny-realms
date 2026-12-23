import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createActorMovement } from '@tiny-realms/engine';
import { getInteractable } from '../game/interactables';
import { REGION_NAMES } from '../game/text/labels';
import { REGIONS, REGION_IDS } from '../game/world/regions';
import { screenShown, useGameStore } from '../store/gameStore';
import { withAmuletQuest } from '../test/quests';
import { useInteractionKeys } from './useInteractionKeys';
import { setBridge } from '../dev/bridgeSwitch';
import { WorldMap } from './WorldMap';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const press = (code: string) => fireEvent.keyDown(window, { code });
const map = () => screen.queryByRole('dialog', { name: 'World map' });

function Game() {
  useInteractionKeys();
  return <WorldMap />;
}

describe('WorldMap', () => {
  beforeEach(() => useGameStore.setState({ ...initialState, started: true }, true));

  it('opens and closes with M, and closes with Escape', () => {
    render(<Game />);
    expect(map()).not.toBeInTheDocument();
    press('KeyM');
    expect(map()).toBeInTheDocument();
    press('KeyM');
    expect(map()).not.toBeInTheDocument();
    press('KeyM');
    press('Escape');
    expect(map()).not.toBeInTheDocument();
  });

  it('keeps the hero still and the other keys quiet while it is open', () => {
    const { position, interactionRange } = getInteractable('ranger');
    const beside = { x: position.x + interactionRange - 0.3, z: position.z };
    useGameStore.setState({ player: createActorMovement(beside) });
    render(<Game />);
    press('KeyM');
    act(() => game().movePlayer({ x: 1, z: 0 }, 0.5));
    for (const code of ['KeyE', 'Space', 'Digit1']) press(code);
    expect(game().player.position).toEqual(beside);
    expect(game().player.moving).toBe(false);
    expect(game().dialogue).toBeNull();
    expect(game().jumping).toBe(false);
    expect(map()).toBeInTheDocument();
    press('KeyM');
    act(() => game().movePlayer({ x: 1, z: 0 }, 0.1));
    expect(game().player.position.x).toBeGreaterThan(beside.x);
  });

  it('does not open over a conversation or the title screen', () => {
    const { position, interactionRange } = getInteractable('ranger');
    useGameStore.setState({
      player: createActorMovement({ x: position.x + interactionRange - 0.3, z: position.z }),
    });
    render(<Game />);
    press('KeyE');
    expect(game().dialogue).not.toBeNull();
    press('KeyM');
    expect(map()).not.toBeInTheDocument();

    act(() => useGameStore.setState({ ...initialState, started: false }, true));
    expect(screenShown(game())).toBe('title');
    press('KeyM');
    expect(map()).not.toBeInTheDocument();
  });

  it('shows only the discovered regions', () => {
    const { container } = render(<WorldMap />);
    act(() => useGameStore.setState({ discoveredRegions: ['forgotten_forest', 'mirror_lake'] }));
    act(() => game().toggleMap());
    const shown = REGION_IDS.filter((id) => screen.queryByText(REGION_NAMES[id]));
    expect(shown).toEqual(['forgotten_forest', 'mirror_lake']);
    const drawn = REGION_IDS.filter((id) => container.querySelector(`.map__region--${id}`));
    expect(drawn).toEqual(['forgotten_forest', 'mirror_lake']);
    // What stands in the others is hidden with them.
    expect(container.querySelector('.map__building')).toBeNull();
    expect(container.querySelector('.map__lake')).not.toBeNull();
    expect(container.querySelectorAll('circle.map__wilds')).toHaveLength(REGIONS.length - 2);
    expect(screen.getByText('2 of 5 regions discovered')).toBeInTheDocument();
  });

  it('marks the target of the tracked quest', () => {
    const { container } = render(<WorldMap />);
    act(() => game().toggleMap());
    const pin = () => container.querySelector('.world-map__target')?.getAttribute('transform');
    expect(screen.getByRole('img', { name: /The ranger at the camp/ })).toBeInTheDocument();
    const camp = pin();
    act(() =>
      useGameStore.setState({
        shownRules: withAmuletQuest(game().shownRules, { status: 'active' }),
      }),
    );
    expect(screen.getByRole('img', { name: /The old ruins/ })).toBeInTheDocument();
    expect(pin()).not.toBe(camp);
    // Nowhere to go once the quest is completed, and nothing to follow without one.
    const completed = withAmuletQuest(game().shownRules, { status: 'completed' });
    act(() => useGameStore.setState({ shownRules: completed }));
    expect(pin()).toBeUndefined();
    act(() => useGameStore.setState({ shownRules: game().rules, trackedQuest: null }));
    expect(pin()).toBeUndefined();
  });

  it('shows the state of the bridge', () => {
    const { container } = render(<WorldMap />);
    act(() => game().toggleMap());
    expect(container.querySelectorAll('.map__bridge--broken polyline')).toHaveLength(2);
    act(() => setBridge('open'));
    expect(container.querySelectorAll('.map__bridge--open polyline')).toHaveLength(1);
  });
});
