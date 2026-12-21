import { useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import { DialogueBox } from '../ui/DialogueBox';
import { InteractionPrompt } from '../ui/InteractionPrompt';
import { ServerStatus } from '../ui/ServerStatus';
import { useInteractionKeys } from '../ui/useInteractionKeys';
import { GameCanvas } from '../scene/GameCanvas';

export function App() {
  const checkServerHealth = useAppStore((state) => state.checkServerHealth);

  useEffect(() => {
    void checkServerHealth();
  }, [checkServerHealth]);

  useInteractionKeys();

  return (
    <div className="app">
      <GameCanvas />
      <div className="vignette" aria-hidden="true" />
      <div className="hud">
        <h1>Tiny Realms — Forgotten Forest</h1>
        <ServerStatus />
      </div>
      <div className="hud-bottom">
        <InteractionPrompt />
        <DialogueBox />
      </div>
    </div>
  );
}
