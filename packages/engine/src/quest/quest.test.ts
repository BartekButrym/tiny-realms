import { describe, expect, it } from 'vitest';
import {
  canCompleteQuest,
  createQuest,
  nextQuestStatus,
  questCompletionBlockers,
  type QuestStatus,
} from './quest';

describe('nextQuestStatus', () => {
  it('follows the main path not_started → active → amulet_found → completed', () => {
    let status: QuestStatus = createQuest().status;
    expect(status).toBe('not_started');
    status = nextQuestStatus(status, { type: 'accepted', hasAmulet: false })!;
    expect(status).toBe('active');
    status = nextQuestStatus(status, { type: 'amulet_obtained' })!;
    expect(status).toBe('amulet_found');
    status = nextQuestStatus(status, { type: 'amulet_returned' })!;
    expect(status).toBe('completed');
  });

  it('skips straight to amulet_found when the amulet was found before meeting the ranger', () => {
    expect(nextQuestStatus('not_started', { type: 'amulet_obtained' })).toBe('not_started');
    expect(nextQuestStatus('not_started', { type: 'accepted', hasAmulet: true })).toBe(
      'amulet_found',
    );
  });

  it('rejects transitions that make no sense', () => {
    expect(nextQuestStatus('active', { type: 'accepted', hasAmulet: false })).toBeNull();
    expect(nextQuestStatus('active', { type: 'amulet_returned' })).toBeNull();
    expect(nextQuestStatus('not_started', { type: 'amulet_returned' })).toBeNull();
    expect(nextQuestStatus('completed', { type: 'amulet_obtained' })).toBeNull();
    expect(nextQuestStatus('completed', { type: 'amulet_returned' })).toBeNull();
  });
});

describe('quest completion conditions', () => {
  it('needs the amulet, the conversation with the ranger and a started quest', () => {
    expect(
      questCompletionBlockers({ status: 'amulet_found', hasAmulet: true, talkingToRanger: true }),
    ).toEqual([]);
    expect(
      canCompleteQuest({ status: 'amulet_found', hasAmulet: true, talkingToRanger: true }),
    ).toBe(true);
  });

  it('lists every missing condition', () => {
    expect(
      questCompletionBlockers({ status: 'active', hasAmulet: false, talkingToRanger: false }),
    ).toEqual(['missing_amulet', 'not_talking_to_ranger']);
    expect(
      questCompletionBlockers({ status: 'not_started', hasAmulet: true, talkingToRanger: true }),
    ).toEqual(['quest_not_started']);
    expect(
      questCompletionBlockers({ status: 'completed', hasAmulet: false, talkingToRanger: true }),
    ).toEqual(['quest_already_completed']);
  });
});
