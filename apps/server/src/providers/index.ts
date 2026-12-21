import type { GameMasterProvider } from '../game-master/provider';
import { AnthropicGameMasterProvider } from './anthropic';

export type ProviderSettings = {
  readonly provider: 'none' | 'anthropic';
  readonly model: string;
  readonly timeoutMs: number;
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
  }
}
