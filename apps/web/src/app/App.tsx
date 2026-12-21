import { useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import { CombatPanel } from '../ui/CombatPanel';
import { DiceRollPanel } from '../ui/DiceRollPanel';
import { DialogueBox } from '../ui/DialogueBox';
import { EventLog } from '../ui/EventLog';
import { InteractionPrompt } from '../ui/InteractionPrompt';
import { PlayerHud } from '../ui/PlayerHud';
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
      <aside className="hud-side">
        <PlayerHud />
        <EventLog />
      </aside>
      <div className="hud-bottom">
        <InteractionPrompt />
        <DialogueBox />
        <CombatPanel />
        <DiceRollPanel />
      </div>
    </div>
  );
}
