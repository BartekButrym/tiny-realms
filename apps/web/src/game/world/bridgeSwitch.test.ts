import { describe, expect, it } from 'vitest';
import { bridgeAtStart } from './bridgeSwitch';

describe('bridgeAtStart', () => {
  it('opens the bridge only when a development build is asked to', () => {
    expect(bridgeAtStart('?bridge=open', true)).toBe('open');
    expect(bridgeAtStart('?bridge=open', false)).toBe('broken');
    expect(bridgeAtStart('', true)).toBe('broken');
    expect(bridgeAtStart('?bridge=1', true)).toBe('broken');
  });
});
