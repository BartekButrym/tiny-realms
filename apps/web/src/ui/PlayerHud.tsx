import { isActionAllowed } from '@tiny-realms/engine';
import { ITEM_NAMES, QUEST_STATUS_TEXT, QUEST_TITLE, coinsLabel } from '../game/text/labels';
import { useGameStore } from '../store/gameStore';

/**
 * The hero's state as the engine holds it: hit points, coins, inventory and the quest log.
 * Read-only, except the "Use" button, which asks the engine to use the potion.
 */
export function PlayerHud() {
  // The HUD shows the state as of the last roll seen, so it does not spoil the dice panel.
  const rules = useGameStore((state) => state.shownRules);
  const rolling = useGameStore((state) => state.pendingRolls.length > 0);
  const applyItem = useGameStore((state) => state.applyItem);
  const { player, quest } = rules;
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
      <div>
        <h2 className="player-hud__heading">Quest: {QUEST_TITLE}</h2>
        <p className="player-hud__quest" data-status={quest.status}>
          {QUEST_STATUS_TEXT[quest.status]}
        </p>
      </div>
    </section>
  );
}
