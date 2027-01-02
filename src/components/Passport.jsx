import { GAME_MODES, MODE_ORDER } from '../utils/game';
import ModeIcon from './ModeIcon';
import { STAMPS, levelOf } from '../utils/profile';
import { formatNumber } from '../utils/format';

/** Level bar: where the player is on the way to the next level. */
export function LevelBar({ level, compact = false }) {
  return (
    <div className={`levelbar${compact ? ' levelbar--compact' : ''}`}>
      <span className="levelbar__badge" aria-hidden="true">
        {level.level}
      </span>
      <div className="levelbar__body">
        <p className="levelbar__title">
          Level {level.level} · {level.title}
        </p>
        <div
          className="levelbar__track"
          role="progressbar"
          aria-label="Progress to the next level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(level.progress * 100)}
        >
          <span style={{ width: `${Math.round(level.progress * 100)}%` }} />
        </div>
        {!compact && (
          <p className="levelbar__next">
            {level.next == null ? 'Top level reached' : `${formatNumber(level.toNext)} XP to level ${level.level + 1}`}
          </p>
        )}
      </div>
    </div>
  );
}

/** One passport stamp, earned or still blank. */
export function Stamp({ stamp, earned, fresh = false, tilt = 0 }) {
  return (
    <li className={`stamp${earned ? ' is-earned' : ''}${fresh ? ' is-fresh' : ''}`} style={{ '--tilt': `${tilt}deg` }}>
      <span className="stamp__icon" aria-hidden="true">
        {earned ? stamp.icon : '?'}
      </span>
      <span className="stamp__name">{stamp.name}</span>
      <span className="stamp__how">{earned ? 'Stamped' : stamp.how}</span>
    </li>
  );
}

/** The passport: level, stamps, and best scores. */
export default function Passport({ profile, best, onClose }) {
  const level = levelOf(profile.xp);
  const count = STAMPS.filter((s) => profile.stamps[s.id]).length;
  return (
    <section className="passport" aria-labelledby="passport-title">
      <div className="passport__cover">
        <h2 id="passport-title">My passport</h2>
        <button type="button" className="btn-game btn-game--ghost btn-game--small" onClick={onClose}>
          Back to games
        </button>
      </div>
      <LevelBar level={level} />
      <h3 className="passport__heading">
        Stamps <span>{count} of {STAMPS.length}</span>
      </h3>
      <ul className="stamps" aria-label="Stamps">
        {STAMPS.map((s, i) => (
          <Stamp key={s.id} stamp={s} earned={Boolean(profile.stamps[s.id])} tilt={((i * 7) % 11) - 5} />
        ))}
      </ul>
      <h3 className="passport__heading">Best scores</h3>
      <ul className="bests" aria-label="Best scores">
        {[...MODE_ORDER, 'daily'].map((key) => (
          <li key={key}>
            <ModeIcon mode={key} className="bests__icon" />
            <span className="bests__name">{GAME_MODES[key].label}</span>
            <strong>{best[key] ? formatNumber(best[key]) : '–'}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
