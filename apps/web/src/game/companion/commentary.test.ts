import { describe, expect, it } from 'vitest';
import type { GameState } from '@tiny-realms/engine';
import { withMiraFollowing, withMiraRescued } from '../../test/companion';
import { getRegion, type RegionId } from '../world/regions';
import {
  COMMENT_PAUSE_SECONDS,
  createCommentary,
  nextComment,
  withNews,
  withPause,
  type Commentary,
} from './commentary';

const rules = withMiraFollowing();
const withHp = (current: number, state: GameState = rules): GameState => ({
  ...state,
  player: { ...state.player, hp: { current, max: 22 } },
});
const at = (id: RegionId) => getRegion(id).center;
const WILDS = { x: 200, z: 200 };

/** One moment of play; Mira has already been everywhere unless a test says otherwise. */
const everywhere = createCommentary(rules, [
  'forgotten_forest',
  'birchford',
  'mirror_lake',
  'gloomfen',
  'greyridge',
]);
const moment = (
  commentary: Commentary,
  { state = withHp(22), position = WILDS, clock = 0, turn = 0 } = {},
) => {
  const next = nextComment(commentary, { rules: state, position, clock, turn });
  return { ...next, line: next.comment?.line ?? null };
};

describe('on entering a region', () => {
  const fresh = createCommentary(rules, []);

  it('says something the first time she is there with the hero, and only then', () => {
    const first = moment(fresh, { position: at('gloomfen') });
    expect(first.line).toBeTruthy();
    expect(first.commentary.regions).toEqual(['gloomfen']);
    const later = moment(first.commentary, { position: at('gloomfen'), clock: 1000 });
    expect(later.line).toBeNull();
    expect(moment(first.commentary, { position: at('greyridge'), clock: 1000 }).line).toBeTruthy();
  });

  it('says what it is about', () => {
    const { comment } = moment(fresh, { position: at('gloomfen') });
    expect(comment?.about).toEqual({ type: 'region', regionId: 'gloomfen' });
    const hurt = moment(everywhere, { state: withHp(5) });
    expect(hurt.comment?.about).toEqual({ type: 'wound', canHeal: true });
  });

  it('says nothing between the regions, or while she is not there', () => {
    expect(moment(fresh).line).toBeNull();
    const alone = moment(fresh, { state: withMiraRescued(), position: at('gloomfen') });
    expect(alone.line).toBeNull();
    // It is still new to her once she comes along.
    expect(alone.commentary.regions).toEqual([]);
  });
});

describe('on a badly hurt hero', () => {
  it('says something when they drop below half of the HP, once', () => {
    expect(moment(everywhere, { state: withHp(11) }).line).toBeNull();
    const hurt = moment(everywhere, { state: withHp(10) });
    expect(hurt.line).toBeTruthy();
    expect(moment(hurt.commentary, { state: withHp(4), clock: 1000 }).line).toBeNull();
    const healed = moment(hurt.commentary, { state: withHp(20), clock: 1000 });
    expect(moment(healed.commentary, { state: withHp(9), clock: 1001 }).line).toBeTruthy();
  });

  it('knows whether she can help', () => {
    const empty = withMiraFollowing(undefined, { healingAttempts: 0 });
    expect(moment(everywhere, { state: withHp(5, empty) }).line).toMatch(/rest/);
    expect(moment(everywhere, { state: withHp(5) }).line).not.toMatch(/rest/);
  });

  it('says nothing about wounds the adventure is continued with', () => {
    const commentary = createCommentary(withHp(5), everywhere.regions);
    expect(moment(commentary, { state: withHp(5) }).line).toBeNull();
  });

  it('forgets it when the hero is healed before she gets a word in', () => {
    const quiet = withPause(everywhere, 0);
    const hurt = moment(quiet, { state: withHp(5), clock: 1 });
    const healed = moment(hurt.commentary, { state: withHp(20), clock: 2 });
    expect(moment(healed.commentary, { state: withHp(20), clock: 1000 }).line).toBeNull();
  });
});

describe('on a quest', () => {
  const active: GameState = {
    ...withHp(22),
    quests: {
      ...rules.quests,
      crab_trouble: {
        status: 'active',
        known: true,
        progress: {},
        approach: null,
        closed: [],
      },
    },
  };
  const change = (questId: string) => ({
    type: 'quest_status_changed' as const,
    questId,
    from: 'available' as const,
    to: 'active' as const,
  });

  it('says something about its next step, once', () => {
    const news = withNews(everywhere, [change('crab_trouble')], active);
    const said = moment(news, { state: active });
    expect(said.line).toBeTruthy();
    expect(moment(said.commentary, { state: active, clock: 1000 }).line).toBeNull();
  });

  it('is about nothing that is out of date, or that she has not been there for', () => {
    const news = withNews(everywhere, [change('crab_trouble')], active);
    // The quest has gone on since.
    expect(moment(news, { state: withHp(22) }).line).toBeNull();
    const alone = withMiraRescued();
    expect(withNews(everywhere, [change('crab_trouble')], alone)).toBe(everywhere);
  });
});

describe('the pause between two comments', () => {
  it('is at least 30 seconds, and what is still true is said after it', () => {
    expect(COMMENT_PAUSE_SECONDS).toBe(30);
    const fresh = createCommentary(rules, []);
    const first = moment(fresh, { position: at('birchford'), clock: 100 });
    const early = moment(first.commentary, {
      position: at('gloomfen'),
      state: withHp(5),
      clock: 129.9,
    });
    expect(early.line).toBeNull();
    // Wounds come before the view.
    const second = moment(early.commentary, {
      position: at('gloomfen'),
      state: withHp(5),
      clock: 130,
    });
    expect(second.line).toBeTruthy();
    expect(second.commentary.regions).toEqual(['birchford']);
    const third = moment(second.commentary, {
      position: at('gloomfen'),
      state: withHp(5),
      clock: 160,
    });
    expect(third.commentary.regions).toEqual(['birchford', 'gloomfen']);
  });

  it('starts anew after a healing', () => {
    const fresh = withPause(createCommentary(rules, []), 50);
    expect(moment(fresh, { position: at('gloomfen'), clock: 79 }).line).toBeNull();
    expect(moment(fresh, { position: at('gloomfen'), clock: 80 }).line).toBeTruthy();
  });

  it('changes nothing in a quiet moment', () => {
    expect(moment(everywhere).commentary).toBe(everywhere);
  });
});
