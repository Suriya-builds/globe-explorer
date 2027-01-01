import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { searchCountries } from '../utils/search';

/**
 * Search box with a suggestion list (an accessible "combobox").
 * Keyboard: ↑/↓ move, Enter picks, Esc closes, "/" anywhere focuses the box.
 */
export default function SearchBar({ entries, onSelect, disabled = false }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listId = useId();

  const results = useMemo(() => searchCountries(entries, query), [entries, query]);
  const showList = open && query.trim().length > 0;

  // "/" focuses the search box, like on many sites.
  useEffect(() => {
    const onKey = (e) => {
      const typing = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const choose = (entry) => {
    if (!entry) return;
    onSelect(entry.code);
    setQuery('');
    setOpen(false);
    setActive(0);
    inputRef.current?.blur();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === 'Escape') {
      // First Esc closes the suggestions only; it shouldn't also close the country panel.
      if (showList) e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="search">
      <label htmlFor={`${listId}-input`} className="visually-hidden">
        Search for a country
      </label>
      <svg className="search__icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.2 4.2-1.4 1.4-4.2-4.2A7.5 7.5 0 1 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z" />
      </svg>
      <input
        id={`${listId}-input`}
        ref={inputRef}
        className="search__input"
        type="search"
        placeholder="Search a country or capital  ( / )"
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        value={query}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${results[active].code}` : undefined}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul id={listId} role="listbox" className="search__list" aria-label="Matching countries">
          {results.length === 0 && <li className="search__empty">No countries match “{query.trim()}”</li>}
          {results.map((entry, i) => (
            <li
              key={entry.code}
              id={`${listId}-${entry.code}`}
              role="option"
              aria-selected={i === active}
              className={`search__option${i === active ? ' is-active' : ''}`}
              // mousedown (not click) so it fires before the input's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault();
                choose(entry);
              }}
              onMouseEnter={() => setActive(i)}
            >
              {entry.flag?.png || entry.flag?.svg ? (
                <img src={entry.flag.png ?? entry.flag.svg} alt="" className="search__flag" loading="lazy" />
              ) : entry.flag?.emoji ? (
                <span className="search__flag search__flag--emoji" aria-hidden="true">{entry.flag.emoji}</span>
              ) : (
                <span className="search__flag search__flag--empty" aria-hidden="true" />
              )}
              <span className="search__name">{entry.name}</span>
              <span className="search__meta">{entry.capital?.[0] ?? entry.region}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
