import { LEGS, PASS_SCORE } from '../utils/tour';
import { formatNumber } from '../utils/format';

const STATE_LABEL = {
  done: 'Stamped',
  open: 'Now boarding',
  visa: 'Visa comes tomorrow',
  locked: 'Later on the route',
};

function Stars({ n, label }) {
  return (
    <span className="tour-stars" aria-label={label ?? `${n} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? 'is-on' : ''} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

/**
 * The World Tour: the route round the world as a stack of boarding passes,
 * one per continent, with its five legs. The globe behind shows the journey.
 */
export default function Tour({ view, selected, onSelect, onFly, onClose, globeOk = true }) {
  const shown = view.continents.find((c) => c.id === selected) ?? view.current ?? view.continents[0];
  return (
    <section className="passport tour" aria-labelledby="tour-title">
      <div className="passport__cover">
        <div>
          <h2 id="tour-title">World Tour</h2>
          <p className="tour__sub">
            {view.done} of {view.continents.length} continents · {view.stars} of {view.maxStars} stars
          </p>
        </div>
        <button type="button" className="btn-game btn-game--ghost btn-game--small" onClick={onClose}>
          Back to games
        </button>
      </div>

      {view.worldExplorer ? (
        <p className="tour__banner tour__banner--gold">🏆 You’ve flown round the whole world. You’re a World Explorer! Replay any leg for more stars.</p>
      ) : (
        <p className="tour__lede">
          Six continents, five legs each. Score {formatNumber(PASS_SCORE)} to pass a leg and open the next. When you finish a continent,
          the next one’s visa comes through the following day.
        </p>
      )}
      {!globeOk && <p className="tour__banner">The World Tour needs the 3D globe, so it can’t be played in this browser.</p>}

      <ol className="tour__route" aria-label="Route">
        {view.continents.map((c) => {
          const isShown = c.id === shown.id;
          return (
            <li key={c.id} className={`ticket ticket--${c.state}${isShown ? ' is-shown' : ''}`} style={{ '--c': c.color }}>
              <button
                type="button"
                className="ticket__head"
                onClick={() => onSelect(c.id)}
                aria-expanded={isShown}
                aria-label={`${c.name}: ${STATE_LABEL[c.state]}, ${c.passed} of ${LEGS.length} legs, ${c.stars} stars`}
              >
                <span className="ticket__icon" aria-hidden="true">
                  {c.state === 'locked' ? '🔒' : c.icon}
                </span>
                <span className="ticket__name">{c.name}</span>
                <span className="ticket__state">{STATE_LABEL[c.state]}</span>
                <span className="ticket__count" aria-hidden="true">
                  {c.passed}/{LEGS.length} · {c.stars}★
                </span>
              </button>
              {isShown && (
                <ol className="legs" aria-label={`${c.name} legs`}>
                  {c.legs.map((leg) => (
                    <li key={leg.number} className={`leg leg--${leg.state}`}>
                      <span className="leg__icon" aria-hidden="true">
                        {leg.icon}
                      </span>
                      <span className="leg__text">
                        <span className="leg__name">
                          Leg {leg.number}: {leg.name}
                        </span>
                        <span className="leg__meta">
                          {leg.state === 'done' ? `Best ${formatNumber(leg.best)}` : leg.state === 'open' ? 'Ready to fly' : 'Pass the leg before'}
                        </span>
                      </span>
                      <Stars n={leg.stars} />
                      {leg.state !== 'locked' && (
                        <button
                          type="button"
                          className={`btn-game btn-game--small ${leg.state === 'open' ? 'btn-game--go' : 'btn-game--ghost'}`}
                          onClick={() => onFly(c.id, leg.number)}
                          disabled={!globeOk}
                          aria-label={`${leg.state === 'open' ? 'Fly' : 'Fly again'}: ${c.name} leg ${leg.number}`}
                        >
                          {leg.state === 'open' ? 'Fly' : 'Again'}
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              {isShown && c.state === 'visa' && <p className="ticket__note">Your visa for {c.name} comes through tomorrow. Replay earlier legs for stars while you wait.</p>}
              {isShown && c.state === 'locked' && <p className="ticket__note">Finish the continents before this one to fly here.</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
