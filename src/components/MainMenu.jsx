import { GAME_MODES, MAX_SCORE, MODE_ORDER, dateKey } from '../utils/game';
import { formatNumber } from '../utils/format';
import { LevelBar } from './Passport';
import { Coins } from './Shop';

const metaOf = (m) => (m.blitz ? '60 seconds, no limit' : `${m.rounds} rounds, ${m.seconds}s each`);

/** The home screen: today's trip, the games, the passport, or just exploring. */
export default function MainMenu({ best, level, daily, coins = 0, ready, globeOk = true, onPlay, onExplore, onPassport, onShop, now = Date.now }) {
  // Without a 3D globe the map games can't be played, so Play starts Flag Frenzy.
  const first = globeOk ? 'pinpoint' : 'flags';
  const today = dateKey(now());
  const doneToday = daily?.last === today;
  const dayLabel = new Date(now()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <section className="menu" aria-labelledby="menu-title">
      <div className="menu__top">
        <div className="menu__hero">
          <h2 id="menu-title" className="menu__title">
            Where in the world?
          </h2>
          <p className="menu__lede">Seven quick games on a real, spinning Earth. Every game is out of {formatNumber(MAX_SCORE)} points.</p>
          <div className="menu__cta">
            <button type="button" className="btn-game btn-game--go btn-game--big" onClick={() => onPlay(first)} disabled={!ready}>
              {ready ? 'Play' : 'Loading…'}
            </button>
            <button type="button" className="btn-game btn-game--ghost" onClick={onExplore}>
              Explore the globe
            </button>
          </div>
        </div>

        <aside className="player" aria-label="Your level">
          <LevelBar level={level} compact />
          <div className="player__row">
            <button type="button" className="player__passport" onClick={onPassport}>
              My passport
            </button>
            <button type="button" className="player__passport player__shop" onClick={onShop}>
              Shop <Coins coins={coins} className="coins--pill" />
            </button>
          </div>
        </aside>
      </div>

      <div className="postcard postcard--daily">
        <div className="postcard__inner">
          <div className="postcard__text">
            <p className="postcard__date">{dayLabel}</p>
            <p className="postcard__title">Today’s trip</p>
            <p className="postcard__blurb">
              {globeOk ? 'Six mixed rounds, the same for every player today.' : 'Today’s trip needs the 3D globe.'}
              {daily?.streak > 0 && ` You’re on a ${daily.streak}-day streak.`}
            </p>
          </div>
          <button type="button" className="btn-game btn-game--sun" onClick={() => onPlay('daily')} disabled={!ready || !globeOk}>
            {doneToday ? 'Play it again' : 'Start today’s trip'}
          </button>
          <span className="postcard__postmark" aria-hidden="true">
            {today.slice(5).replace('-', '·')}
          </span>
        </div>
      </div>

      <ul className="modes" aria-label="Game modes">
        {MODE_ORDER.map((key) => {
          const m = GAME_MODES[key];
          const off = m.onGlobe && !globeOk;
          return (
            <li key={key}>
              <button type="button" className={`mode mode--${m.color}`} onClick={() => onPlay(key)} disabled={!ready || off}>
                <span className="mode__icon" aria-hidden="true">
                  {m.icon}
                </span>
                <span className="mode__name">{m.label}</span>
                <span className="mode__blurb">{m.blurb}</span>
                <span className="mode__meta">{off ? 'Needs the 3D globe' : metaOf(m)}</span>
                {!off && best[key] > 0 && <span className="mode__best">Best {formatNumber(best[key])}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
