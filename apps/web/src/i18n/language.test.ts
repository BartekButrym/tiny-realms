import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LANGUAGE_KEY, loadLanguage, preferredLanguage, useLanguage } from './language';
import { texts } from './texts';

const storage = (value: string | null) => ({ getItem: () => value });

describe('the language at the start', () => {
  it('is that of the browser, or English', () => {
    expect(preferredLanguage('pl')).toBe('pl');
    expect(preferredLanguage('pl-PL')).toBe('pl');
    expect(preferredLanguage('en-US')).toBe('en');
    expect(preferredLanguage('de-DE')).toBe('en');
    expect(preferredLanguage(undefined)).toBe('en');
  });

  it('is the one picked before, whatever the browser says', () => {
    expect(loadLanguage(storage('en'), 'pl-PL')).toBe('en');
    expect(loadLanguage(storage('pl'), 'en-US')).toBe('pl');
  });

  it('is that of the browser when what was saved is of no use', () => {
    expect(loadLanguage(storage(null), 'pl-PL')).toBe('pl');
    expect(loadLanguage(storage('klingon'), 'pl-PL')).toBe('pl');
    expect(loadLanguage(undefined, 'pl-PL')).toBe('pl');
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadLanguage(blocked, 'en-US')).toBe('en');
  });
});

describe('a picked language', () => {
  const initial = useLanguage.getState();
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    useLanguage.setState(initial, true);
    localStorage.clear();
  });

  it('changes the words and is remembered', () => {
    expect(texts().places.regions.birchford).toBe('Birchford');
    useLanguage.getState().setLanguage('pl');
    expect(texts().places.regions.birchford).toBe('Brzozowy Bród');
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('pl');
  });
});
