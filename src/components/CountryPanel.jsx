import { useEffect, useRef } from 'react';
import { useCountryDetails } from '../hooks/useCountryDetails';
import { formatArea, formatCurrencies, formatList, formatNumber } from '../utils/format';

/**
 * Side panel (a bottom sheet on phones) with one country's details.
 * The summary comes from the start-up data; currencies, time zones, borders
 * and the map link are fetched when the panel opens.
 */
export default function CountryPanel({ entry, index, countriesStatus, onClose, onSelect, onRetryCountries, onOpenArticle }) {
  const closeRef = useRef(null);
  const details = useCountryDetails(entry?.code, Boolean(entry?.hasDetails));

  // Esc closes the panel.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Move keyboard focus into the panel when a new country opens.
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, [entry?.code]);

  if (!entry) return null;

  const borders = details.data?.borders ?? [];
  const mapUrl = details.data?.maps?.googleMaps;

  return (
    <aside className="panel" aria-labelledby="panel-title" aria-live="polite">
      <button ref={closeRef} type="button" className="panel__close" onClick={onClose} aria-label="Close country details">
        ×
      </button>

      <div className="panel__header">
        {entry.flag?.svg || entry.flag?.png ? (
          <img className="panel__flag" src={entry.flag.svg ?? entry.flag.png} alt={entry.flag.alt || `Flag of ${entry.name}`} />
        ) : entry.flag?.emoji ? (
          <div className="panel__flag panel__flag--emoji" role="img" aria-label={entry.flag.alt || `Flag of ${entry.name}`}>
            {entry.flag.emoji}
          </div>
        ) : (
          <div className="panel__flag panel__flag--empty" aria-hidden="true">🏳️</div>
        )}
        <div>
          <h2 id="panel-title" className="panel__title">{entry.name}</h2>
          {entry.officialName && entry.officialName !== entry.name && (
            <p className="panel__official">{entry.officialName}</p>
          )}
          <p className="panel__tags">
            {[entry.region, entry.subregion].filter(Boolean).map((t) => (
              <span key={t} className="tag">{t}</span>
            ))}
          </p>
        </div>
      </div>

      {onOpenArticle && (
        <button type="button" className="btn btn--primary panel__article" onClick={onOpenArticle}>
          📖 Read the full article
        </button>
      )}

      {!entry.hasDetails ? (
        <div className="panel__notice">
          {countriesStatus === 'error' ? (
            <>
              <p>Country details couldn’t load from REST Countries.</p>
              <button type="button" className="btn" onClick={onRetryCountries}>Try again</button>
            </>
          ) : countriesStatus === 'loading' ? (
            <p>Loading country details…</p>
          ) : (
            <p>REST Countries has no details for this territory.</p>
          )}
        </div>
      ) : (
        <>
          <dl className="stats">
            <Stat label="Capital" value={formatList(entry.capital)} />
            <Stat label="Population" value={formatNumber(entry.population)} />
            <Stat label="Area" value={formatArea(entry.area)} />
            <Stat label="Languages" value={formatList(entry.languages)} wide />
            <Stat
              label="Currencies"
              value={details.status === 'ready' ? formatCurrencies(details.data.currencies) : details.status === 'error' ? '—' : 'Loading…'}
              wide
            />
            {/* The offline demo data has no time zones, so the row is hidden there. */}
            {!(details.status === 'ready' && !details.data.timezones) && (
              <Stat
                label="Time zones"
                value={details.status === 'ready' ? formatList(details.data.timezones) : details.status === 'error' ? '—' : 'Loading…'}
                wide
              />
            )}
          </dl>

          {details.status === 'error' && (
            <div className="panel__notice" role="alert">
              <p>{details.error?.message ?? 'Extra details failed to load.'}</p>
              <button type="button" className="btn" onClick={details.retry}>Try again</button>
            </div>
          )}

          {details.status === 'ready' && (
            <section className="panel__section">
              <h3>Neighbours</h3>
              {borders.length === 0 ? (
                <p className="muted">No land borders.</p>
              ) : (
                <ul className="chips">
                  {borders.map((code) => (
                    <li key={code}>
                      <button type="button" className="chip" onClick={() => onSelect(code)}>
                        {index.get(code)?.name ?? code}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {mapUrl && /^https:\/\//.test(mapUrl) && (
                <a className="panel__link" href={mapUrl} target="_blank" rel="noopener noreferrer">
                  Open in Google Maps ↗
                </a>
              )}
            </section>
          )}
        </>
      )}
    </aside>
  );
}

function Stat({ label, value, wide = false }) {
  return (
    <div className={`stat${wide ? ' stat--wide' : ''}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
