import { useEffect, useState } from 'react';
import { fetchCountryDetails } from '../api/restCountries';

/**
 * Fetches the extra details for the selected country.
 *
 * Each request is tagged with a key (code + attempt number). While the stored
 * result's key doesn't match the current key, the hook reports 'loading'.
 * The old request is cancelled when the selection changes, so a slow answer
 * for an old country can never overwrite the new one.
 *
 * Returns { status: 'idle' | 'loading' | 'ready' | 'error', data, error, retry }.
 */
export function useCountryDetails(code, enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const key = code && enabled ? `${code}#${attempt}` : null;

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    fetchCountryDetails(code, { signal: controller.signal })
      .then((data) => setResult({ key, data, error: null }))
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        setResult({ key, data: null, error });
      });
    return () => controller.abort();
  }, [key, code]);

  const retry = () => setAttempt((n) => n + 1);

  if (!key) return { status: 'idle', data: null, error: null, retry };
  if (result.key !== key) return { status: 'loading', data: null, error: null, retry };
  if (result.error) return { status: 'error', data: null, error: result.error, retry };
  return { status: 'ready', data: result.data, error: null, retry };
}
