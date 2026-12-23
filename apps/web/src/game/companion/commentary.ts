import {
  MINE_OPEN,
  isCompanionFollowing,
  questState,
  type GameEvent,
  type GameState,
  type QuestId,
  type QuestStatus,
  type Vec2,
} from '@tiny-realms/engine';
import type { DiscoveredRegions } from '../world/discovery';
import { regionAt, type RegionId } from '../world/regions';
import { badlyHurtComment, questComment, regionComment } from './comments';

/**
 * When Mira says something of her own accord (docs/EXPANSION.md, section 13): on entering a region
 * for the first time together, on the next step of a quest, and when the hero drops below half of
 * the HP. Pure; the store asks only while the hero walks about, so never in a conversation, a roll or
 * a fight. What she cannot say yet waits, and is dropped once it is no longer true.
 */
export type Commentary = {
  /** Where she has been with the hero and said something about it. The only part that is saved. */
  readonly regions: DiscoveredRegions;
  /** The last step of a quest that she has not said anything about. */
  readonly news: { readonly questId: QuestId; readonly status: QuestStatus } | null;
  /** `new`: the hero has just dropped below half of the HP; `told`: she has had her say about it. */
  readonly wounds: 'none' | 'new' | 'told';
  /** The time of play before which she says nothing. */
  readonly quietUntil: number;
};

/** The least time between two comments, in seconds of walking about. */
export const COMMENT_PAUSE_SECONDS = 30;

const isBadlyHurt = ({ player }: GameState) => player.hp.current * 2 < player.hp.max;

/** At the start of a game, new or loaded; wounds from before it are no news. */
export function createCommentary(rules: GameState, regions: DiscoveredRegions): Commentary {
  return { regions, news: null, wounds: isBadlyHurt(rules) ? 'told' : 'none', quietUntil: 0 };
}

/** She has just said something: nothing of her own accord for a while. */
export function withPause(commentary: Commentary, clock: number): Commentary {
  return { ...commentary, quietUntil: clock + COMMENT_PAUSE_SECONDS };
}

/** Remembers the last step of a quest among `events`, if she is there to see it. */
export function withNews(
  commentary: Commentary,
  events: readonly GameEvent[],
  rules: GameState,
): Commentary {
  if (!isCompanionFollowing(rules)) return commentary;
  const steps = events.flatMap((event) =>
    event.type === 'quest_status_changed' && questComment(event.questId, event.to, null) !== null
      ? [{ questId: event.questId, status: event.to }]
      : [],
  );
  const news = steps.at(-1);
  return news ? { ...commentary, news } : commentary;
}

type Moment = {
  readonly rules: GameState;
  readonly position: Vec2;
  readonly clock: number;
  /** Grows with every line she says, so that they take turns. */
  readonly turn: number;
};

/** What a comment is about, for the Game Master to find other words. */
export type CommentSubject =
  | { readonly type: 'wound'; readonly canHeal: boolean }
  | { readonly type: 'quest'; readonly questId: QuestId }
  | { readonly type: 'region'; readonly regionId: RegionId };

export type Comment = { readonly line: string; readonly about: CommentSubject };

type Said = { readonly commentary: Commentary; readonly comment: Comment | null };

/** What she says at this moment, if anything: about wounds first, then a quest, then the region. */
export function nextComment(before: Commentary, { rules, position, clock, turn }: Moment): Said {
  const follows = isCompanionFollowing(rules);
  const wounds: Commentary['wounds'] = !isBadlyHurt(rules)
    ? 'none'
    : before.wounds === 'none' && follows
      ? 'new'
      : before.wounds === 'none'
        ? 'told'
        : before.wounds;
  const news = follows ? before.news : null;
  const commentary =
    wounds === before.wounds && news === before.news ? before : { ...before, wounds, news };
  if (!follows || clock < commentary.quietUntil) return { commentary, comment: null };

  const say = (line: string, about: CommentSubject, patch: Partial<Commentary>): Said => ({
    commentary: { ...withPause(commentary, clock), ...patch },
    comment: { line, about },
  });
  if (wounds === 'new') {
    const canHeal = rules.companion.healingAttempts > 0;
    return say(badlyHurtComment(canHeal, turn), { type: 'wound', canHeal }, { wounds: 'told' });
  }
  if (news) {
    const { status, approach } = questState(rules, news.questId);
    const line = status === news.status ? questComment(news.questId, status, approach) : null;
    if (line !== null) return say(line, { type: 'quest', questId: news.questId }, { news: null });
    // The quest has gone on without a word from her.
    return { commentary: { ...commentary, news: null }, comment: null };
  }
  const region = regionAt(position);
  if (region !== null && !commentary.regions.includes(region)) {
    const line = regionComment(region, rules.flags.includes(MINE_OPEN));
    const regions = [...commentary.regions, region];
    return say(line, { type: 'region', regionId: region }, { regions });
  }
  return { commentary, comment: null };
}
