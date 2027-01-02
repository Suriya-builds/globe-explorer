import { useEffect, useRef } from 'react';
import { GAME_MODES, MAX_SCORE, MODE_ORDER, dateKey } from '../utils/game';
import { formatNumber } from '../utils/format';
import { LevelBar } from './Passport';
import { Coins } from './Shop';
import ModeIcon from './ModeIcon';

const metaOf = (m) => (m.blitz ? '60 seconds, no limit' : `${m.rounds} rounds, ${m.seconds}s each`);

/** The home screen: today's trip, the games, the passport, or just exploring. */
export default function MainMenu({ best, level, daily, coins = 0, ready, globeOk = true, onPlay, onExplore, onPassport, onShop, onAtlas, tour, onTour, challenge = null, footer = null, onScrolled, now = Date.now }) {
  // Without a 3D globe the map games can't be played, so Play starts Flag Frenzy.
  const first = globeOk ? 'pinpoint' : 'flags';
  const today = dateKey(now());
  const doneToday = daily?.last === today;
  const dayLabel = new Date(now()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  // Once the menu scrolls, App fades a dark band in under the top bar (.menu-band).
  const scrolled = useRef(false);
  const report = useRef(onScrolled);
  useEffect(() => {
    report.current = onScrolled;
  });
  useEffect(() => () => report.current?.(false), []);
  const onScroll = (e) => {
    const now = e.currentTarget.scrollTop > 8;
    if (now !== scrolled.current) {
      scrolled.current = now;
      report.current?.(now);
    }
  };

  return (
    <section className="menu" aria-labelledby="menu-title" onScroll={onScroll}>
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

        <aside className="player" aria-label="Your level and coins">
          <div className="player__top">
            <LevelBar level={level} compact />
            <Coins coins={coins} className="coins--cover" />
          </div>
          <div className="player__row">
            <button type="button" className="player__passport" onClick={onPassport} aria-label="My passport">
              Passport
            </button>
            <button type="button" className="player__passport player__atlas" onClick={onAtlas} aria-label="My atlas">
              Atlas
            </button>
            <button type="button" className="player__passport player__shop" onClick={onShop}>
              Shop
            </button>
          </div>
        </aside>
      </div>

      {challenge}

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

      {tour && (
        <div className="boarding" aria-labelledby="boarding-title">
          <div className="boarding__main">
            <p className="boarding__kicker">Boarding pass</p>
            <p id="boarding-title" className="boarding__title">
              World Tour
            </p>
            <p className="boarding__blurb">
              {!globeOk
                ? 'The World Tour needs the 3D globe.'
                : tour.worldExplorer
                  ? 'You’ve flown round the world. Replay legs for more stars.'
                  : tour.current?.state === 'visa'
                    ? `Your visa for ${tour.current.name} comes through tomorrow.`
                    : tour.done === 0 && tour.stars === 0
                      ? 'Fly round the world, continent by continent. Six stamps to collect.'
                      : `Next stop: ${tour.current?.name}, leg ${tour.current?.legs.find((l) => l.state === 'open')?.number ?? 1} of 5.`}
            </p>
            <button type="button" className="btn-game btn-game--go" onClick={onTour} disabled={!ready || !globeOk}>
              {tour.done === 0 && tour.stars === 0 ? 'Start the tour' : 'Open the tour'}
            </button>
          </div>
          <div className="boarding__stub" aria-label={`${tour.done} of 6 continents, ${tour.stars} stars`}>
            <span className="boarding__big">{tour.done}/6</span>
            <span className="boarding__small">continents</span>
            <span className="boarding__stars">{tour.stars}★</span>
          </div>
        </div>
      )}

      <ul className="modes" aria-label="Game modes">
        {MODE_ORDER.map((key) => {
          const m = GAME_MODES[key];
          const off = m.onGlobe && !globeOk;
          return (
            <li key={key}>
              <button type="button" className={`mode mode--${m.color}`} onClick={() => onPlay(key)} disabled={!ready || off}>
                <ModeIcon mode={key} className="mode__icon" />
                <span className="mode__name">{m.label}</span>
                <span className="mode__blurb">{m.blurb}</span>
                <span className="mode__meta">{off ? 'Needs the 3D globe' : metaOf(m)}</span>
                {!off && best[key] > 0 && <span className="mode__best">Best {formatNumber(best[key])}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {footer}
    </section>
  );
}
