import { useEffect, useState } from 'react';
import { fetchArticle } from '../api/encyclopedia';

/**
 * Loads the encyclopedia article for a country code (same pattern as
 * useCountryDetails: a stale answer for an older code is ignored).
 * Returns { status: 'idle' | 'loading' | 'ready' | 'error', data, error, retry }.
 */
export function useArticle(code) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const key = code ? `${code}#${attempt}` : null;

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    fetchArticle(code, { signal: controller.signal })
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
