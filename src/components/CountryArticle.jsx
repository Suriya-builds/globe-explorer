import { useEffect, useMemo, useRef } from 'react';
import Flag from './Flag';
import { useArticle } from '../hooks/useArticle';
import { useCountryDetails } from '../hooks/useCountryDetails';
import { rankFacts } from '../utils/facts';
import { formatArea, formatCurrencies, formatList, formatPopulationWords } from '../utils/format';

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The opening sentence, written from the summary data, like a Wikipedia lead. */
function leadSentence(entry, article) {
  const parts = [];
  const official = article?.longName && article.longName !== entry.name ? `, officially the ${article.longName.replace(/^the /i, '')},` : '';
  const where = entry.subregion || entry.region;
  let s = `is a ${entry.hasShape || entry.area > 1000 ? 'country' : 'place'}${where ? ` in ${where}` : ''}`;
  if (entry.population > 0) s += ` with about ${formatPopulationWords(entry.population)} people`;
  parts.push(s + '.');
  if (entry.capital?.length) parts.push(`Its capital is ${formatList(entry.capital)}.`);
  if (entry.area > 0) parts.push(`It covers ${formatArea(entry.area)}.`);
  return { official, rest: parts.join(' ') };
}

/**
 * A Wikipedia-style page for one country: lead, infobox, contents, "Did you
 * know?" facts and the full article sections. Opens over the globe.
 */
export default function CountryArticle({ entry, index, entries, onClose, onSelect, reducedMotion }) {
  const article = useArticle(entry.code);
  const details = useCountryDetails(entry.code, Boolean(entry.hasDetails));
  const scrollRef = useRef(null);
  const backRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // New country: back to the top, focus on the back button.
  useEffect(() => {
    scrollRef.current?.scrollTo?.(0, 0);
    backRef.current?.focus({ preventScroll: true });
  }, [entry.code]);

  const data = article.status === 'ready' ? article.data : null;
  const facts = useMemo(() => [...rankFacts(entry, entries), ...(data?.facts ?? [])], [entry, entries, data]);
  const lead = leadSentence(entry, data);
  const borders = details.status === 'ready' ? details.data?.borders ?? [] : [];

  const sections = [
    ...(data?.summary?.length ? [{ title: 'History' }] : []),
    ...(facts.length ? [{ title: 'Did you know?' }] : []),
    ...(data?.sections ?? []),
    ...(borders.length ? [{ title: 'Neighbours' }] : []),
  ];

  const jump = (title) => {
    const el = scrollRef.current?.querySelector(`#sec-${slug(title)}`);
    if (el?.tagName === 'DETAILS') el.open = true;
    el?.scrollIntoView?.({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  };

  const infobox = [
    { label: 'Capital', value: formatList(entry.capital) },
    ...(data?.infobox ?? []).filter((r) => r.label !== 'Capital'),
    { label: 'Languages', value: formatList(entry.languages) },
    ...(details.status === 'ready' && details.data?.currencies
      ? [{ label: 'Currency', value: formatCurrencies(details.data.currencies) }]
      : []),
    ...(details.status === 'ready' && details.data?.timezones?.length
      ? [{ label: 'Time zones', value: formatList(details.data.timezones) }]
      : []),
  ].filter((r) => r.value && r.value !== '—');

  const wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(entry.name.replace(/ /g, '_'))}`;

  return (
    <div className="article-layer" role="dialog" aria-modal="true" aria-labelledby="article-title">
      <div className="article-bar">
        <button ref={backRef} type="button" className="article-bar__back" onClick={onClose}>
          ← Back to globe
        </button>
        <span className="article-bar__brand">Globe Explorer · Encyclopedia</span>
      </div>

      <div className="article-scroll" ref={scrollRef}>
        <article className="wiki">
          <h1 id="article-title" className="wiki__title">{entry.name}</h1>
          <p className="wiki__from">From Globe Explorer’s country encyclopedia</p>

          <aside className="infobox" aria-label={`${entry.name} at a glance`}>
            <div className="infobox__name">{data?.longName || entry.officialName || entry.name}</div>
            {data?.localName && data.localName !== entry.name && <div className="infobox__local">{data.localName}</div>}
            <div className="infobox__flag">
              <Flag flag={entry.flag} name={entry.name} />
              <div className="infobox__caption">Flag</div>
            </div>
            <table>
              <tbody>
                {infobox.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td>{row.value}</td>
                  </tr>
                ))}
                {entry.population > 0 && (
                  <tr>
                    <th scope="row">Population (data)</th>
                    <td>{formatPopulationWords(entry.population)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </aside>

          <p className="wiki__lead">
            <b>{entry.name}</b>
            {lead.official} {lead.rest}
          </p>

          {article.status === 'loading' && <p className="wiki__status">Loading the full article…</p>}
          {article.status === 'error' && (
            <div className="wiki__status" role="alert">
              <p>{article.error?.message ?? 'The article couldn’t load.'}</p>
              {article.error?.status !== 404 && (
                <button type="button" className="wiki-btn" onClick={article.retry}>Try again</button>
              )}
            </div>
          )}

          {sections.length > 1 && (
            <nav className="toc" aria-label="Contents">
              <div className="toc__title">Contents</div>
              <ol>
                {sections.map((s) => (
                  <li key={s.title}>
                    <button type="button" onClick={() => jump(s.title)}>{s.title}</button>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          {data?.summary?.length > 0 && (
            <Section title="History">
              {data.summary.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </Section>
          )}

          {facts.length > 0 && (
            <Section title="Did you know?" className="dyk">
              <ul className="dyk__list">
                {facts.map((f) => (
                  <li key={f.lead + f.text}>
                    <b>{f.lead}:</b> {f.text}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {data?.sections.map((section) => (
            <Section key={section.title} title={section.title}>
              <dl className="wiki__fields">
                {section.items.map((item) => (
                  <div key={item.label} className="wiki__field">
                    <dt>{item.label}</dt>
                    <dd>
                      {item.text.split('\n').map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>
          ))}

          {borders.length > 0 && (
            <Section title="Neighbours">
              <p>{entry.name} shares a land border with:</p>
              <ul className="wiki__links">
                {borders.map((code) => (
                  <li key={code}>
                    <button type="button" className="wiki-link" onClick={() => onSelect(code)}>
                      {index.get(code)?.name ?? code}
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <footer className="wiki__sources">
            <h2>Sources</h2>
            <ul>
              {data && (
                <li>
                  Article text: {data.source.name || 'The World Factbook'} (public domain)
                  {data.source.updated ? `, data as of ${data.source.updated}` : ''}. Figures marked “est.” are estimates.
                </li>
              )}
              <li>Summary figures: REST Countries and Natural Earth.</li>
              <li>
                <a href={wikiUrl} target="_blank" rel="noopener noreferrer">
                  Read about {entry.name} on Wikipedia ↗
                </a>
              </li>
            </ul>
          </footer>
        </article>
      </div>
    </div>
  );
}

function Section({ title, className = '', children }) {
  return (
    <details className={`wiki__section ${className}`} id={`sec-${slug(title)}`} open>
      <summary>
        <h2>{title}</h2>
      </summary>
      <div className="wiki__body">{children}</div>
    </details>
  );
}
