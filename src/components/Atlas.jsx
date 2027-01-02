import { useMemo, useState } from 'react';
import Flag from './Flag';
import { atlasCountries, atlasSummary, isFound, isMastered, masteryColor, masteryPct } from '../utils/mastery';
import { continentOf } from '../utils/tour';
import { dateKey } from '../utils/game';

function status(entry, today) {
  if (!isFound(entry)) return 'Not met yet';
  if (isMastered(entry)) return 'Mastered';
  if (!entry.seen) return 'Found on the globe';
  if (entry.due && entry.due <= today) return 'Due for review';
  return `Next review ${entry.due ? new Date(`${entry.due}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : 'soon'}`;
}

/**
 * My atlas: every country the games can ask about, how well the player
 * knows it, and how much of each continent is found and mastered. The globe
 * behind switches to mastery colours.
 */
export default function Atlas({ mastery, entries, onOpen, onClose, now = Date.now }) {
  const [tab, setTab] = useState('all');
  const today = dateKey(now());
  const summary = useMemo(() => atlasSummary(mastery, entries), [mastery, entries]);
  const list = useMemo(() => {
    const rows = atlasCountries(entries).filter((e) => tab === 'all' || continentOf(e) === tab);
    // best known first, then the ones met but weak, then the ones not met yet
    return rows.sort((a, b) => {
      const ma = mastery[a.code];
      const mb = mastery[b.code];
      return (mb?.box ?? -1) - (ma?.box ?? -1) || Number(isFound(mb)) - Number(isFound(ma)) || a.name.localeCompare(b.name);
    });
  }, [entries, mastery, tab]);

  return (
    <section className="passport atlas" aria-labelledby="atlas-title">
      <div className="passport__cover">
        <h2 id="atlas-title">My atlas</h2>
        <button type="button" className="btn-game btn-game--ghost btn-game--small" onClick={onClose}>
          Back to games
        </button>
      </div>
      <div className="atlas__totals">
        <div>
          <strong>{summary.found}</strong>
          <span>of {summary.total} found</span>
        </div>
        <div>
          <strong>{summary.mastered}</strong>
          <span>mastered</span>
        </div>
        <div>
          <strong>{summary.accuracy == null ? '–' : `${summary.accuracy}%`}</strong>
          <span>answers right</span>
        </div>
      </div>
      <p className="atlas__lede">
        Every right answer moves a country up a step. The steps need a day or more in between, and countries you miss come back in later
        games, so mastery takes a few days. The globe shows your colours.
      </p>
      <div className="atlas__tabs" role="tablist" aria-label="Continents">
        <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'is-on' : ''} onClick={() => setTab('all')}>
          All
        </button>
        {summary.continents.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={tab === c.id}
            className={tab === c.id ? 'is-on' : ''}
            onClick={() => setTab(c.id)}
            aria-label={`${c.name}: ${c.mastered} of ${c.total} mastered`}
          >
            {c.name} <span className="atlas__tab-count">{c.mastered}/{c.total}</span>
          </button>
        ))}
      </div>
      <ul className="atlas__list" aria-label="Countries">
        {list.map((e) => {
          const m = mastery[e.code];
          const pct = masteryPct(m);
          return (
            <li key={e.code}>
              <button type="button" className={`atlas__row${isFound(m) ? '' : ' is-unmet'}`} onClick={() => onOpen(e.code)} aria-label={isFound(m) ? `${e.name}: mastery ${pct}%` : `A country starting with ${e.name[0]}: not met yet`}>
                <Flag flag={isFound(m) ? e.flag : null} name={e.name} className="atlas__flag" />
                <span className="atlas__name">{isFound(m) ? e.name : e.name.replace(/\S/g, (ch, i) => (i === 0 ? ch : '·'))}</span>
                <span className="atlas__bar" aria-hidden="true">
                  <span style={{ width: `${Math.max(pct, isFound(m) ? 6 : 0)}%`, background: masteryColor(m) }} />
                </span>
                <span className="atlas__meta">
                  {m?.seen ? `${m.right}/${m.seen} right · ` : ''}
                  {status(m, today)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
