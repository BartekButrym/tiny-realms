import { useEffect } from 'react';
import { useGameAudio } from '../audio/useGameAudio';
import { useAppStore } from '../store/appStore';
import { useGamePersistence } from '../store/useGamePersistence';
import { AdventureScreen } from '../ui/AdventureScreen';
import { CharacterPanel } from '../ui/CharacterPanel';
import { CombatPanel } from '../ui/CombatPanel';
import { CompanionLine } from '../ui/CompanionLine';
import { ControlsButton, ControlsHelp } from '../ui/ControlsHelp';
import { DiceRollPanel } from '../ui/DiceRollPanel';
import { DialogueBox } from '../ui/DialogueBox';
import { EventLog } from '../ui/EventLog';
import { Hint } from '../ui/Hint';
import { InteractionPrompt } from '../ui/InteractionPrompt';
import { LanguageSwitch } from '../ui/LanguageSwitch';
import { Minimap } from '../ui/Minimap';
import { PlayerHud } from '../ui/PlayerHud';
import { QuestJournal } from '../ui/QuestJournal';
import { QuestNotice } from '../ui/QuestNotice';
import { RegionBanner } from '../ui/RegionBanner';
import { ServerStatus } from '../ui/ServerStatus';
import { SoundToggles } from '../ui/SoundToggles';
import { WorldMap } from '../ui/WorldMap';
import { useInteractionKeys } from '../ui/useInteractionKeys';
import { useLanguage } from '../i18n/language';
import { GameCanvas } from '../scene/GameCanvas';
import { HAS_SERVER } from '../site';

export function App() {
  const checkServerHealth = useAppStore((state) => state.checkServerHealth);

  useEffect(() => {
    void checkServerHealth();
  }, [checkServerHealth]);

  // For the browser and for screen readers.
  const language = useLanguage((state) => state.language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useInteractionKeys();
  useGameAudio();
  useGamePersistence();

  return (
    <div className="app">
      <GameCanvas />
      <div className="vignette" aria-hidden="true" />
      <div className="hud">
        <h1>Tiny Realms</h1>
        {HAS_SERVER && <ServerStatus />}
        <SoundToggles />
        <LanguageSwitch />
        <ControlsButton />
      </div>
      <aside className="hud-side">
        <Minimap />
        <PlayerHud />
        <EventLog />
      </aside>
      <div className="hud-bottom">
        <CompanionLine />
        <InteractionPrompt />
        <DialogueBox />
        <CombatPanel />
        <DiceRollPanel />
      </div>
      <RegionBanner />
      <QuestNotice />
      <WorldMap />
      <QuestJournal />
      <CharacterPanel />
      <Hint />
      <AdventureScreen />
      <ControlsHelp />
    </div>
  );
}
