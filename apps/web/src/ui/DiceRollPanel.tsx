import { useEffect, useState } from 'react';
import type { RollDisplay } from '../game/dice/rollDisplay';
import { signed } from '../game/text/labels';
import { useTexts } from '../i18n/texts';
import { useGameStore } from '../store/gameStore';

/** How long the die tumbles before it shows its face. */
export const ROLL_ANIMATION_MS = 800;
/** How often a tumbling die shows another face. */
const FACE_INTERVAL_MS = 70;
/** How long the result of one of many enemy rolls stays before the next one. */
export const NEXT_ROLL_MS = 1200;

const SIDES = { d20: 20, d6: 6 } as const;

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Faces shown while tumbling: they change every tick and never depend on the real result. */
function tumblingFaces(roll: RollDisplay, tick: number): number[] {
  const sides = SIDES[roll.die];
  return roll.dice.map((_, index) => ((tick * (7 + index * 4) + index * 3) % sides) + 1);
}

function RollMath({ roll }: { roll: RollDisplay }) {
  const { labels } = useTexts();
  const dice = roll.dice.length === 1 ? String(roll.dice[0]) : roll.dice.join(' + ');
  return (
    <p className="dice-panel__math">
      <span>{dice}</span>
      {roll.modifiers.map((modifier) => (
        <span key={modifier.label} className="dice-panel__modifier">
          {' '}
          {signed(modifier.value)} <small>({modifier.label})</small>
        </span>
      ))}
      {' = '}
      <strong className="dice-panel__total">{roll.total}</strong>
      {roll.target && (
        <span className="dice-panel__target">
          {' '}
          {labels.against} {roll.target.label} {roll.target.value}
        </span>
      )}
    </p>
  );
}

/**
 * The dice panel (GDD 11.1): what is rolled and the stake, a tumbling die, then the face, the
 * modifiers, the total and the verdict. The result was decided by the engine before the panel
 * opened; the animation only reveals it. E, Space, Enter or a click first reveals the result,
 * then moves to the next roll; Escape skips the rest. When several enemies attack, their rolls
 * follow one another without a key; the last one waits.
 */
export function DiceRollPanel() {
  const roll = useGameStore((state) => state.pendingRolls[0]);
  const remaining = useGameStore((state) => state.pendingRolls.length);
  const phase = useGameStore((state) => state.rollPhase);
  const settle = useGameStore((state) => state.settleRoll);
  const advance = useGameStore((state) => state.advanceRoll);
  const [tick, setTick] = useState(0);
  const { labels, ui } = useTexts();
  const words = ui.dice;
  const rollId = roll?.id;

  useEffect(() => {
    if (rollId === undefined || phase !== 'rolling') return;
    if (prefersReducedMotion()) {
      settle();
      return;
    }
    const faces = window.setInterval(() => setTick((value) => value + 1), FACE_INTERVAL_MS);
    const done = window.setTimeout(settle, ROLL_ANIMATION_MS);
    return () => {
      window.clearInterval(faces);
      window.clearTimeout(done);
    };
  }, [rollId, phase, settle]);

  const movesOn = roll?.movesOn === true && remaining > 1 && phase === 'settled';
  useEffect(() => {
    if (!movesOn) return;
    const next = window.setTimeout(advance, NEXT_ROLL_MS);
    return () => window.clearTimeout(next);
  }, [rollId, movesOn, advance]);

  if (!roll) return null;
  const settled = phase === 'settled';
  const faces = settled ? roll.dice : tumblingFaces(roll, tick);
  const tone = settled ? roll.tone : 'rolling';
  const next = remaining > 1 ? words.next : ui.continue;

  return (
    <section
      className={`dice-panel dice-panel--${tone}`}
      role="dialog"
      aria-labelledby="dice-panel-title"
      data-testid="dice-panel"
    >
      <header className="dice-panel__header">
        <h2 id="dice-panel-title" className="dice-panel__title">
          {roll.title}
        </h2>
        <span className="dice-panel__stake">{roll.stake}</span>
      </header>
      <div className="dice-panel__dice" aria-hidden={!settled}>
        {faces.map((face, index) => (
          <span
            key={index}
            className={`die die--${roll.die}${settled ? '' : ' die--rolling'}`}
            aria-label={settled ? `${labels.dice[roll.die]}: ${face}` : undefined}
          >
            {face}
          </span>
        ))}
      </div>
      <div className="dice-panel__result" aria-live="polite">
        {settled ? (
          <>
            <RollMath roll={roll} />
            <p className="dice-panel__verdict">{roll.verdict}</p>
          </>
        ) : (
          <p className="dice-panel__rolling">{words.rolling}</p>
        )}
      </div>
      <footer className="dice-panel__footer">
        <span className="dice-panel__count">{remaining > 1 ? words.more(remaining - 1) : ''}</span>
        <button type="button" className="dice-panel__next" onClick={advance}>
          {settled ? next : words.show} <kbd>E</kbd>
        </button>
      </footer>
    </section>
  );
}
