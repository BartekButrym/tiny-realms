import { COMPANION, actionRejection } from '@tiny-realms/engine';
import { rejectionText } from '../game/text/describeEvent';
import { isBusy, useGameStore } from '../store/gameStore';

/** Mira's part of the HUD while she follows: her hit points, her healing and a way to talk to her. */
export function CompanionHud() {
  // As the rest of the HUD: what the player has seen so far.
  const rules = useGameStore((state) => state.shownRules);
  const { hp, healingAttempts } = rules.companion;
  const { current, max } = hp;
  const busy = useGameStore(isBusy);
  const talk = useGameStore((state) => state.talkToCompanion);
  const heal = useGameStore((state) => state.healByCompanion);
  const refusal = actionRejection(rules, { type: 'companion_heal' });
  const { modifier } = COMPANION.healing;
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
      <p className="companion-hud__attempts">
        Healing: {healingAttempts} of {COMPANION.healingAttempts}
      </p>
      <div className="companion-hud__commands">
        <button
          type="button"
          className="inventory__use"
          onClick={heal}
          disabled={busy || refusal !== null}
          title={
            refusal ? rejectionText(refusal) : `Heals d6 + ${modifier} HP, if her check succeeds`
          }
        >
          Heal <kbd>H</kbd>
        </button>
        <button type="button" className="inventory__use" onClick={talk} disabled={busy}>
          Talk <kbd>T</kbd>
        </button>
      </div>
    </div>
  );
}
