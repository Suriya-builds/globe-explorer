import { GAME_MODES, MAX_SCORE, MODE_ORDER } from '../utils/game';
import { formatNumber } from '../utils/format';

/** The home screen: pick a game, or just explore the globe. */
export default function MainMenu({ best, ready, globeOk = true, onPlay, onExplore }) {
  // Without a 3D globe the map games can't be played, so Play starts Flag Frenzy.
  const first = globeOk ? 'pinpoint' : 'flags';
  return (
    <section className="menu" aria-labelledby="menu-title">
      <div className="menu__hero">
        <p className="menu__kicker">A geography game on a real Earth</p>
        <h2 id="menu-title" className="menu__title">
          How well do you know <span>the world?</span>
        </h2>
        <div className="menu__cta">
          <button type="button" className="btn-game btn-game--go" onClick={() => onPlay(first)} disabled={!ready}>
            {ready ? 'Play' : 'Loading…'}
          </button>
          <button type="button" className="btn-game btn-game--ghost" onClick={onExplore}>
            Explore the globe
          </button>
        </div>
      </div>

      <ul className="modes" aria-label="Game modes">
        {MODE_ORDER.map((key) => {
          const m = GAME_MODES[key];
          const off = m.onGlobe && !globeOk;
          return (
            <li key={key}>
              <button type="button" className={`mode mode--${key}`} onClick={() => onPlay(key)} disabled={!ready || off}>
                <span className="mode__icon" aria-hidden="true">{m.icon}</span>
                <span className="mode__name">{m.label}</span>
                <span className="mode__blurb">{m.blurb}</span>
                <span className="mode__meta">
                  {off ? 'Needs the 3D globe' : `${m.rounds} rounds · ${m.seconds}s each`}
                  {!off && best[key] > 0 && <strong> · Best {formatNumber(best[key])}</strong>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="menu__foot">Every game is out of {formatNumber(MAX_SCORE)} points.</p>
    </section>
  );
}
