import type { GameMasterProvider } from '../game-master/provider';
import { AnthropicGameMasterProvider } from './anthropic';
import { OpenAICompatibleGameMasterProvider } from './openaiCompatible';

export type ProviderSettings = {
  readonly provider: 'none' | 'anthropic' | 'openai-compatible';
  readonly model: string;
  readonly timeoutMs: number;
  /** `openai-compatible` only. */
  readonly baseUrl?: string;
  /** `openai-compatible` only; absent for a local server. */
  readonly apiKey?: string;
};

/** Picks the Game Master provider from configuration; `none` keeps the static fallback only. */
export function createGameMasterProvider(settings: ProviderSettings): GameMasterProvider | null {
  switch (settings.provider) {
    case 'none':
      return null;
    case 'anthropic':
      return AnthropicGameMasterProvider.fromEnvironment({
        model: settings.model,
        timeoutMs: settings.timeoutMs,
      });
    case 'openai-compatible':
      if (!settings.baseUrl) throw new Error('openai-compatible needs a base URL');
      return new OpenAICompatibleGameMasterProvider({
        baseUrl: settings.baseUrl,
        model: settings.model,
        ...(settings.apiKey ? { apiKey: settings.apiKey } : {}),
      });
  }
}
