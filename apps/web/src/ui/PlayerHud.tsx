import { isActionAllowed, isCompanionFollowing, questStatus } from '@tiny-realms/engine';
import { questTexts } from '../game/quests/questTexts';
import { nextStep } from '../game/quests/questView';
import { ITEM_NAMES, abilityPointsLabel, coinsLabel } from '../game/text/labels';
import { useGameStore } from '../store/gameStore';
import { CompanionHud } from './CompanionHud';
import { ExperienceBar } from './ExperienceBar';

/**
 * The hero's state as the engine holds it: hit points, level, coins, inventory and the tracked
 * quest. Read-only, except the "Use" button, which asks the engine to use the potion, and the hint
 * about waiting ability points, which opens the character panel.
 */
export function PlayerHud() {
  // The HUD shows the state as of the last roll seen, so it does not spoil the dice panel.
  const rules = useGameStore((state) => state.shownRules);
  const tracked = useGameStore((state) => state.trackedQuest);
  const rolling = useGameStore((state) => state.pendingRolls.length > 0);
  const applyItem = useGameStore((state) => state.applyItem);
  const toggleCharacter = useGameStore((state) => state.toggleCharacter);
  const { player } = rules;
  const { current, max } = player.hp;
  const percent = Math.round((current / max) * 100);

  return (
    <section className="player-hud" aria-label="Hero">
      <div className="player-hud__hp">
        <span className="player-hud__label">Health</span>
        <div
          className="hp-bar"
          role="meter"
          aria-label="Hit points"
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
      <div>
        <h2 className="player-hud__heading">
          Level {player.level}
          <kbd className="player-hud__hint" title="Character panel">
            C
          </kbd>
        </h2>
        <div className="player-hud__hp">
          <ExperienceBar xp={player.xp} />
        </div>
        <div role="status">
          {player.unspentPoints > 0 && (
            <button type="button" className="player-hud__points" onClick={toggleCharacter}>
              {abilityPointsLabel(player.unspentPoints)} to spend
            </button>
          )}
        </div>
      </div>
      {isCompanionFollowing(rules) && <CompanionHud />}
      <p className="player-hud__coins">
        <span className="coin-icon" aria-hidden="true" />
        {coinsLabel(player.coins)}
      </p>
      <div>
        <h2 className="player-hud__heading">Inventory</h2>
        {player.inventory.length === 0 ? (
          <p className="player-hud__empty">Empty</p>
        ) : (
          <ul className="inventory">
            {player.inventory.map((entry) => {
              const action = { type: 'use_item', itemId: entry.id } as const;
              return (
                <li key={entry.id} className="inventory__item">
                  <span>
                    {ITEM_NAMES[entry.id]} ×{entry.quantity}
                  </span>
                  {entry.id === 'health_potion' && (
                    <button
                      type="button"
                      className="inventory__use"
                      onClick={() => applyItem(entry.id)}
                      disabled={rolling || !isActionAllowed(rules, action)}
                      title="Heals d6 + 2 HP (not in combat)"
                    >
                      Use
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {tracked !== null && (
        <div>
          <h2 className="player-hud__heading">
            Quest: {questTexts(tracked).title}
            <kbd className="player-hud__hint" title="Quest journal">
              J
            </kbd>
          </h2>
          <p className="player-hud__quest" data-status={questStatus(rules, tracked)}>
            {nextStep(rules, tracked).text}
          </p>
        </div>
      )}
    </section>
  );
}
