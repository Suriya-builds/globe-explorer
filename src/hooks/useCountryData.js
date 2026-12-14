import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAllCountries } from '../api/restCountries';
import { loadCountryShapes } from '../api/geoData';
import { buildCountryIndex } from '../utils/countryIndex';

/**
 * Loads the globe shapes and the REST Countries list in parallel.
 *
 * The two are tracked separately on purpose: if the API fails, the globe can
 * still be shown (with a warning and a Retry button) instead of a blank page.
 *
 * Returns { features, index, shapes: {status, error}, countries: {status, error}, retryCountries, retryShapes }
 * where status is 'loading' | 'ready' | 'error'.
 */
export function useCountryData() {
  const [features, setFeatures] = useState([]);
  const [apiCountries, setApiCountries] = useState([]);
  const [shapes, setShapes] = useState({ status: 'loading', error: null });
  const [countries, setCountries] = useState({ status: 'loading', error: null });
  // Bumping these numbers re-runs the matching effect (that is how Retry works).
  const [shapesAttempt, setShapesAttempt] = useState(0);
  const [countriesAttempt, setCountriesAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadCountryShapes({ signal: controller.signal })
      .then((list) => {
        setFeatures(list);
        setShapes({ status: 'ready', error: null });
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        setShapes({ status: 'error', error });
      });
    return () => controller.abort();
  }, [shapesAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAllCountries({ signal: controller.signal })
      .then((list) => {
        setApiCountries(list);
        setCountries({ status: 'ready', error: null });
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        setCountries({ status: 'error', error });
      });
    return () => controller.abort();
  }, [countriesAttempt]);

  const retryShapes = useCallback(() => {
    setShapes({ status: 'loading', error: null });
    setShapesAttempt((n) => n + 1);
  }, []);

  const retryCountries = useCallback(() => {
    setCountries({ status: 'loading', error: null });
    setCountriesAttempt((n) => n + 1);
  }, []);

  const index = useMemo(() => buildCountryIndex(features, apiCountries), [features, apiCountries]);

  return { features, index, shapes, countries, retryShapes, retryCountries };
}
