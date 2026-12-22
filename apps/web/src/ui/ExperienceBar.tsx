import { levelProgress } from '@tiny-realms/engine';

/** How far the next level is; full at the last one. */
export function ExperienceBar({ xp }: { readonly xp: number }) {
  const { current, needed } = levelProgress(xp);
  const max = needed ?? 1;
  const value = needed === null ? 1 : current;
  const text = needed === null ? 'Max level' : `${current}/${needed} XP`;
  return (
    <>
      <div
        className="hp-bar xp-bar"
        role="meter"
        aria-label="Experience"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
      >
        <div className="hp-bar__fill xp-bar__fill" style={{ width: `${(value / max) * 100}%` }} />
      </div>
      <span className="player-hud__value">{text}</span>
    </>
  );
}
