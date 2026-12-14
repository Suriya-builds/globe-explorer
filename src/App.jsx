import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import SearchBar from './components/SearchBar';
import CountryPanel from './components/CountryPanel';
import Controls from './components/Controls';
import ErrorBoundary from './components/ErrorBoundary';
import { Banner, ErrorCard, Loader } from './components/StatusMessage';
import { useCountryData } from './hooks/useCountryData';
import { useWindowSize } from './hooks/useWindowSize';
import { useReducedMotion } from './hooks/useReducedMotion';
import { isWebGLAvailable } from './utils/webgl';

// three.js is large, so the globe is loaded in its own chunk after the page shows.
const GlobeView = lazy(() => import('./components/GlobeView'));

export default function App() {
  const { features, index, shapes, countries, retryShapes, retryCountries } = useCountryData();
  const { width, height } = useWindowSize();
  const reducedMotion = useReducedMotion();
  const [webglOk] = useState(isWebGLAvailable);

  const [colorMode, setColorMode] = useState('region');
  const [autoRotate, setAutoRotate] = useState(true);
  const [hoveredCode, setHoveredCode] = useState(null);
  const [selectedCode, setSelectedCode] = useState(null);

  const entries = useMemo(() => [...index.values()], [index]);
  const selected = selectedCode ? index.get(selectedCode) : null;

  // Camera target. Memoised so the globe only flies when the selection changes.
  const focus = useMemo(
    () => (selected?.center ? { lat: selected.center.lat, lng: selected.center.lng } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedCode, selected?.center?.lat, selected?.center?.lng],
  );

  const select = useCallback((code) => setSelectedCode(code), []);
  const close = useCallback(() => setSelectedCode(null), []);

  // Pause spinning while the user is looking at something.
  const spinning = autoRotate && !selectedCode && !hoveredCode;

  let globeArea;
  if (!webglOk) {
    globeArea = (
      <ErrorCard
        title="3D isn’t available in this browser"
        message="Your browser or device can’t show WebGL graphics. You can still search for any country above."
      />
    );
  } else if (shapes.status === 'error') {
    globeArea = <ErrorCard title="The map couldn’t load" message={shapes.error?.message} onRetry={retryShapes} />;
  } else if (shapes.status === 'loading') {
    globeArea = <Loader label="Loading the globe…" />;
  } else {
    globeArea = (
      <ErrorBoundary fallback={<ErrorCard title="The 3D globe stopped working" message="Reload the page to try again. Search still works." />}>
        <Suspense fallback={<Loader label="Preparing 3D view…" />}>
          <GlobeView
            features={features}
            index={index}
            colorMode={colorMode}
            hoveredCode={hoveredCode}
            selectedCode={selectedCode}
            onHover={setHoveredCode}
            onSelect={select}
            focus={focus}
            autoRotate={spinning}
            reducedMotion={reducedMotion}
            width={width}
            height={height}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <div className={`app${hoveredCode ? ' is-hovering' : ''}`}>
      <main className="globe-layer" aria-label="Interactive 3D globe">
        {globeArea}
      </main>

      <header className="topbar">
        <div className="brand">
          <span className="brand__logo" aria-hidden="true" />
          <div>
            <h1 className="brand__title">Globe Explorer</h1>
            <p className="brand__subtitle">Spin, hover and click any country</p>
          </div>
        </div>
        <SearchBar entries={entries} onSelect={select} disabled={entries.length === 0} />
      </header>

      {countries.status === 'error' && (
        <Banner onRetry={retryCountries}>Country details couldn’t load. The globe still works.</Banner>
      )}

      <Controls
        colorMode={colorMode}
        onColorModeChange={setColorMode}
        autoRotate={autoRotate}
        onAutoRotateChange={setAutoRotate}
        rotateDisabled={reducedMotion || !webglOk}
      />

      {selected && (
        <CountryPanel
          entry={selected}
          index={index}
          countriesStatus={countries.status}
          onClose={close}
          onSelect={select}
          onRetryCountries={retryCountries}
        />
      )}

      <footer className="credits">
        Data: <a href="https://restcountries.com" target="_blank" rel="noopener noreferrer">REST Countries</a> ·
        Shapes: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener noreferrer">Natural Earth</a>
      </footer>
    </div>
  );
}
