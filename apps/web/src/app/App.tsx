import { useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import { ServerStatus } from '../ui/ServerStatus';
import { GameCanvas } from '../scene/GameCanvas';

export function App() {
  const checkServerHealth = useAppStore((state) => state.checkServerHealth);

  useEffect(() => {
    void checkServerHealth();
  }, [checkServerHealth]);

  return (
    <div className="app">
      <GameCanvas />
      <div className="vignette" aria-hidden="true" />
      <div className="hud">
        <h1>Tiny Realms — Forgotten Forest</h1>
        <ServerStatus />
      </div>
    </div>
  );
}
