import { useEffect, useMemo, useRef, useState } from 'react';
import Flag from './Flag';
import { useArticle } from '../hooks/useArticle';
import { useCountryDetails } from '../hooks/useCountryDetails';
import { rankFacts } from '../utils/facts';
import { formatArea, formatCurrencies, formatList, formatNumber } from '../utils/format';
import { sourceLine } from '../utils/dataInfo';
import { isMastered, masteryColor, masteryPct } from '../utils/mastery';

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * The country sheet (a bottom sheet on phones): flag and key numbers, then
 * tabs with interesting facts, history and the full encyclopedia sections
 * (geography, people, government, economy and more), all inside the app.
 */
export default function CountryPanel({ entry, index, entries = [], countriesStatus, onClose, onSelect, onRetryCountries, mastery = null }) {
  const closeRef = useRef(null);
  const bodyRef = useRef(null);
  const details = useCountryDetails(entry?.code, Boolean(entry?.hasDetails));
  const article = useArticle(entry?.hasDetails ? entry.code : null);
  // The open tab belongs to one country: a new country starts on the overview.
  const [picked, setPicked] = useState({ code: null, tab: 'overview' });
  const tab = picked.code === entry?.code ? picked.tab : 'overview';
  const setTab = (id) => setPicked({ code: entry?.code, tab: id });

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // New country: scroll to the top, focus on the close button.
  useEffect(() => {
    bodyRef.current?.scrollTo?.(0, 0);
    closeRef.current?.focus({ preventScroll: true });
  }, [entry?.code]);

  const data = article.status === 'ready' ? article.data : null;
  const facts = useMemo(() => (entry ? [...rankFacts(entry, entries), ...(data?.facts ?? [])] : []), [entry, entries, data]);

  if (!entry) return null;

  const tabs = [
    { id: 'overview', title: 'Overview' },
    ...(facts.length ? [{ id: 'facts', title: 'Did you know?' }] : []),
    ...(data?.summary?.length ? [{ id: 'history', title: 'History' }] : []),
    ...(data?.sections ?? []).map((s) => ({ id: slug(s.title), title: s.title, section: s })),
  ];
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];
  const pick = (id) => {
    setTab(id);
    bodyRef.current?.scrollTo?.(0, 0);
  };

  return (
    <aside className="panel" aria-labelledby="panel-title" aria-live="polite">
      <div className="panel__hero">
        <Flag flag={entry.flag} name={entry.name} className="panel__flag" />
        <div className="panel__heading">
          <h2 id="panel-title" className="panel__title">{entry.name}</h2>
          {(data?.longName || entry.officialName) && (data?.longName || entry.officialName) !== entry.name && (
            <p className="panel__official">{entry.officialName || data.longName}</p>
          )}
          <p className="panel__tags">
            {[entry.region, entry.subregion].filter(Boolean).map((t) => (
              <span key={t} className="tag">{t}</span>
            ))}
          </p>
        </div>
        <button ref={closeRef} type="button" className="panel__close" onClick={onClose} aria-label="Close country details">
          ✕
        </button>
      </div>
      {entry.hasDetails && <MasteryLine entry={mastery} />}

      {entry.hasDetails && tabs.length > 1 && (
        <div className="tabs" role="tablist" aria-label={`About ${entry.name}`}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={t.id === current.id}
              aria-controls="panel-body"
              className="tab"
              onClick={() => pick(t.id)}
            >
              {t.title}
            </button>
          ))}
        </div>
      )}

      <div className="panel__body" id="panel-body" role="tabpanel" aria-labelledby={`tab-${current.id}`} ref={bodyRef}>
        {!entry.hasDetails ? (
          <div className="panel__notice">
            {countriesStatus === 'error' ? (
              <>
                <p>Country details couldn’t load.</p>
                <button type="button" className="btn-game btn-game--small" onClick={onRetryCountries}>Try again</button>
              </>
            ) : countriesStatus === 'loading' ? (
              <p>Loading country details…</p>
            ) : (
              <p>There are no details for this territory yet.</p>
            )}
          </div>
        ) : current.id === 'overview' ? (
          <Overview entry={entry} index={index} details={details} data={data} onSelect={onSelect} />
        ) : current.id === 'facts' ? (
          <ul className="facts">
            {facts.map((f, i) => (
              <li key={i} className="fact">
                <strong>{f.lead}</strong>
                <span>{f.text}</span>
              </li>
            ))}
          </ul>
        ) : current.id === 'history' ? (
          <div className="prose">
            {data.summary.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        ) : (
          <dl className="info">
            {current.section.items.map((item) => (
              <div key={item.label} className="info__row">
                <dt>{item.label}</dt>
                <dd>
                  {item.text.split('\n').map((line, i) => (
                    <span key={i}>{line}</span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {entry.hasDetails && <p className="panel__source">{sourceLine(data?.source)}</p>}
      </div>
    </aside>
  );
}

function Overview({ entry, index, details, data, onSelect }) {
  const borders = details.data?.borders ?? [];
  const mapUrl = details.data?.maps?.googleMaps;
  const pending = (fn) => (details.status === 'ready' ? fn(details.data) : details.status === 'error' ? '—' : 'Loading…');
  const extra = (data?.infobox ?? []).filter((r) => !['Capital', 'Population', 'Area', 'Internet domain'].includes(r.label));

  return (
    <>
      <dl className="stats">
        <Stat label="Capital" value={formatList(entry.capital)} />
        <Stat label="Population" value={formatNumber(entry.population)} />
        <Stat label="Area" value={formatArea(entry.area)} />
        <Stat label="Languages" value={formatList(entry.languages)} wide />
        <Stat label="Currencies" value={pending((d) => formatCurrencies(d.currencies))} wide />
        {/* The offline demo data has no time zones, so the row is hidden there. */}
        {!(details.status === 'ready' && !details.data.timezones) && (
          <Stat label="Time zones" value={pending((d) => formatList(d.timezones))} wide />
        )}
        {extra.map((r) => (
          <Stat key={r.label} label={r.label} value={r.value} wide />
        ))}
      </dl>

      {details.status === 'error' && (
        <div className="panel__notice" role="alert">
          <p>{details.error?.message ?? 'Extra details failed to load.'}</p>
          <button type="button" className="btn-game btn-game--small" onClick={details.retry}>Try again</button>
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

/** How well the player knows this country, from their games. */
function MasteryLine({ entry }) {
  const pct = masteryPct(entry);
  return (
    <div className="panel__mastery" aria-label="Your mastery">
      <span className="panel__mastery-bar" aria-hidden="true">
        <span style={{ width: `${Math.max(pct, 4)}%`, background: masteryColor(entry) }} />
      </span>
      <span>
        {!entry?.seen
          ? 'Not asked in a game yet. Play to start learning it.'
          : isMastered(entry)
            ? `Mastered · ${entry.right} of ${entry.seen} answers right`
            : `Mastery ${pct}% · ${entry.right} of ${entry.seen} answers right`}
      </span>
    </div>
  );
}
