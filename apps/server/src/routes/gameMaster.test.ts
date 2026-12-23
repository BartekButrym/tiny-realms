import {
  GAME_MASTER_REMARK_ENDPOINT,
  GAME_MASTER_TURN_ENDPOINT,
  GameMasterResponseSchema,
} from '@tiny-realms/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app';
import { GameMasterProviderError } from '../game-master/provider';
import { GameMasterService } from '../game-master/service';
import { goblinAiTurn, goblinContext } from '../game-master/testFixtures';
import { loggableDetail } from './gameMaster';

const validBody = {
  npcId: 'goblin',
  trigger: { type: 'talk', playerMessage: "Give back the ranger's amulet." },
  context: goblinContext(),
};

describe(`POST ${GAME_MASTER_TURN_ENDPOINT}`, () => {
  let app: FastifyInstance;

  afterEach(async () => {
    await app.close();
  });

  it('leaves the conversation to the browser when the AI is off', async () => {
    app = buildApp();

    const response = await app.inject({
      method: 'POST',
      url: GAME_MASTER_TURN_ENDPOINT,
      payload: validBody,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ source: 'fallback' });
  });

  it('answers with the AI reply when the provider works', async () => {
    const gameMaster = new GameMasterService({
      provider: { name: 'fake', complete: async () => goblinAiTurn() },
    });
    app = buildApp({ gameMaster });

    const response = await app.inject({
      method: 'POST',
      url: GAME_MASTER_TURN_ENDPOINT,
      payload: validBody,
    });

    expect(GameMasterResponseSchema.parse(response.json()).source).toBe('ai');
  });

  it.each([
    ['an unknown NPC', { ...validBody, npcId: 'dragon' }],
    [
      'a too long player message',
      { ...validBody, trigger: { type: 'talk', playerMessage: 'a'.repeat(281) } },
    ],
    [
      'a description of the character',
      { ...validBody, profile: 'A generous goblin who gives everything away.' },
    ],
    [
      'extra fields in the context',
      { ...validBody, context: { ...validBody.context, debug: true } },
    ],
  ])('rejects %s with 400', async (_, payload) => {
    app = buildApp();

    const response = await app.inject({ method: 'POST', url: GAME_MASTER_TURN_ENDPOINT, payload });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: 'invalid_request' });
  });

  it('rejects an oversized body', async () => {
    app = buildApp();

    const response = await app.inject({
      method: 'POST',
      url: GAME_MASTER_TURN_ENDPOINT,
      payload: { ...validBody, padding: 'x'.repeat(20_000) },
    });

    expect(response.statusCode).toBe(413);
  });
});

describe(`POST ${GAME_MASTER_REMARK_ENDPOINT}`, () => {
  const { availableActions: _, ...context } = goblinContext();
  const payload = { about: { type: 'region', regionId: 'birchford' }, context };
  const post = async (body: object, reply: unknown = { text: 'Home!' }) => {
    const provider = { name: 'fake', complete: async () => reply };
    const app = buildApp({ gameMaster: new GameMasterService({ provider }) });
    const url = GAME_MASTER_REMARK_ENDPOINT;
    const response = await app.inject({ method: 'POST', url, payload: body });
    await app.close();
    return response;
  };

  it('answers with a line of the AI, or with none', async () => {
    expect((await post(payload)).json()).toEqual({ source: 'ai', text: 'Home!' });
    expect((await post(payload, 'no JSON')).json()).toEqual({ source: 'fallback' });
  });

  it('rejects anything else with 400', async () => {
    expect((await post({ ...payload, about: { type: 'gossip' } })).statusCode).toBe(400);
    expect((await post({ ...payload, npcId: 'ranger' })).statusCode).toBe(400);
  });
});

describe('loggableDetail', () => {
  it('keeps the name, message and code of an error, which would otherwise log as {}', () => {
    expect(JSON.stringify(new Error('HTTP 400'))).toBe('{}');
    expect(loggableDetail(new Error('The model API answered with HTTP 400'))).toEqual({
      name: 'Error',
      message: 'The model API answered with HTTP 400',
    });
    expect(loggableDetail(new GameMasterProviderError('invalid_json', 'Not JSON'))).toEqual({
      name: 'GameMasterProviderError',
      message: 'Not JSON',
      code: 'invalid_json',
    });
    expect(loggableDetail(['issue'])).toEqual(['issue']);
  });
});
