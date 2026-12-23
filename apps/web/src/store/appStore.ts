import { create } from 'zustand';
import { fetchHealth } from '../api/health';
import { HAS_SERVER } from '../site';

export type ServerStatus = 'checking' | 'online' | 'offline';

type AppState = {
  serverStatus: ServerStatus;
  checkServerHealth: () => Promise<void>;
};

/**
 * Application-level UI state (not game state). Game state will live in the engine
 * and be exposed through a separate store adapter in later stages.
 */
export const useAppStore = create<AppState>()((set) => ({
  serverStatus: 'checking',
  checkServerHealth: async () => {
    if (!HAS_SERVER) return;
    set({ serverStatus: 'checking' });
    try {
      await fetchHealth();
      set({ serverStatus: 'online' });
    } catch {
      set({ serverStatus: 'offline' });
    }
  },
}));
