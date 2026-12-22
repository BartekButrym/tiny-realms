import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActorMovement, type Vec2 } from '@tiny-realms/engine';
import { discoverAt } from '../game/world/discovery';
import { getRegion } from '../game/world/regions';
import { useGameStore } from '../store/gameStore';
import { BANNER_MS, RegionBanner } from './RegionBanner';

const initialState = useGameStore.getState();
/** As the store does it: the position and the discovery change together. */
const moveTo = (position: Vec2) =>
  act(() =>
    useGameStore.setState((state) => ({
      player: createActorMovement(position),
      discoveredRegions: discoverAt(state.discoveredRegions, position),
    })),
  );
const banner = () => screen.queryByRole('status');
const wait = () => act(() => vi.advanceTimersByTime(BANNER_MS));

const fen = getRegion('gloomfen');
const outside = (distance: number) => ({
  x: fen.center.x + fen.radius + distance,
  z: fen.center.z,
});

describe('RegionBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useGameStore.setState({ ...initialState, started: true }, true);
  });
  afterEach(() => vi.useRealTimers());

  it('names a region for a moment, and says when it is new', () => {
    render(<RegionBanner />);
    moveTo(fen.center);
    expect(banner()).toHaveTextContent('Gloomfen');
    expect(banner()).toHaveTextContent('New region discovered');
    wait();
    expect(banner()).not.toBeInTheDocument();

    moveTo(outside(10));
    expect(banner()).not.toBeInTheDocument();
    moveTo(fen.center);
    expect(banner()).toHaveTextContent('Gloomfen');
    expect(banner()).not.toHaveTextContent('New region discovered');
  });

  it('is quiet while the hero walks along the edge', () => {
    render(<RegionBanner />);
    moveTo(outside(-0.5));
    wait();
    moveTo(outside(1));
    moveTo(outside(-0.5));
    expect(banner()).not.toBeInTheDocument();
  });

  it('greets a continued adventure without calling its region new', () => {
    useGameStore.setState({ started: false });
    render(<RegionBanner />);
    expect(banner()).not.toBeInTheDocument();
    act(() =>
      useGameStore.setState({
        started: true,
        player: createActorMovement(fen.center),
        discoveredRegions: ['forgotten_forest', 'gloomfen'],
      }),
    );
    expect(banner()).toHaveTextContent('Gloomfen');
    expect(banner()).not.toHaveTextContent('New region discovered');
  });
});
