import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createActorMovement, type Vec2 } from '@tiny-realms/engine';
import { getRegion } from '../game/world/regions';
import { useGameStore } from '../store/gameStore';
import { Minimap } from './Minimap';

const initialState = useGameStore.getState();
const moveTo = (position: Vec2) =>
  act(() => useGameStore.setState({ player: createActorMovement(position) }));

const minimap = () => screen.getByRole('region', { name: 'Minimap' });
const arrow = () => {
  const element = minimap().querySelector<HTMLElement>('.minimap__hero');
  const [, left, top] = /translate\((.+)px, (.+)px\)/.exec(element?.style.transform ?? '') ?? [];
  return { left: Number(left), top: Number(top) };
};

describe('Minimap', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('names the region the hero is in', () => {
    render(<Minimap />);
    expect(minimap()).toHaveTextContent('Forgotten Forest');
    moveTo(getRegion('birchford').center);
    expect(minimap()).toHaveTextContent('Birchford');
    moveTo({ x: 18, z: 0 });
    expect(minimap()).toHaveTextContent('The wilds');
  });

  it('moves the arrow with the hero', () => {
    render(<Minimap />);
    moveTo({ x: 0, z: 0 });
    const middle = arrow();
    // Mirror Lake lies to the right of the forest on the screen, Greyridge above it.
    moveTo(getRegion('mirror_lake').center);
    expect(arrow().left).toBeGreaterThan(middle.left + 40);
    moveTo(getRegion('greyridge').center);
    expect(arrow().top).toBeLessThan(middle.top - 30);
  });
});
