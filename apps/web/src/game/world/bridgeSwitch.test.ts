import { describe, expect, it } from 'vitest';
import { bridgeSwitchAtStart } from './bridgeSwitch';

describe('bridgeSwitchAtStart', () => {
  it('opens the bridge only when a development build is asked to', () => {
    expect(bridgeSwitchAtStart('?bridge=open', true)).toBe('open');
    expect(bridgeSwitchAtStart('?bridge=open', false)).toBeNull();
    expect(bridgeSwitchAtStart('', true)).toBeNull();
    expect(bridgeSwitchAtStart('?bridge=1', true)).toBeNull();
  });
});
