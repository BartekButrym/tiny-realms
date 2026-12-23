import { isBusy, useGameStore } from '../store/gameStore';

/** Mira's part of the HUD while she follows: her hit points, and a way to talk to her. */
export function CompanionHud() {
  const { current, max } = useGameStore((state) => state.shownRules.companion.hp);
  const busy = useGameStore(isBusy);
  const talk = useGameStore((state) => state.talkToCompanion);
  const percent = Math.round((current / max) * 100);

  return (
    <div>
      <h2 className="player-hud__heading">Mira</h2>
      <div className="player-hud__hp">
        <div
          className="hp-bar"
          role="meter"
          aria-label="Hit points: Mira"
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={current}
        >
          <div
            className={percent <= 30 ? 'hp-bar__fill hp-bar__fill--low' : 'hp-bar__fill'}
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="player-hud__value">
          {current}/{max}
        </span>
      </div>
      <div className="companion-hud__commands">
        <button type="button" className="inventory__use" onClick={talk} disabled={busy}>
          Talk <kbd>T</kbd>
        </button>
      </div>
    </div>
  );
}
