import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import SearchBar from './components/SearchBar';
import CountryPanel from './components/CountryPanel';
import Controls from './components/Controls';
import MainMenu from './components/MainMenu';
import GameScreen from './components/GameScreen';
import ErrorBoundary from './components/ErrorBoundary';
import { Banner, ErrorCard, Loader } from './components/StatusMessage';
import { useCountryData } from './hooks/useCountryData';
import { useWindowSize } from './hooks/useWindowSize';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useGame } from './hooks/useGame';
import { isWebGLAvailable } from './utils/webgl';

// three.js is large, so the globe is loaded in its own chunk after the page shows.
const GlobeView = lazy(() => import('./components/GlobeView'));

const NO_OPTIONS = {};

/**
 * Screens: the menu (pick a game), a game, or free exploring. The globe stays
 * behind all of them. Tapping a country from the menu starts exploring.
 */
export default function App({ gameOptions = NO_OPTIONS }) {
  const { features, index, shapes, countries, retryShapes, retryCountries } = useCountryData();
  const { width, height } = useWindowSize();
  const reducedMotion = useReducedMotion();
  const [webglOk] = useState(isWebGLAvailable);

  const [screen, setScreen] = useState('menu');
  const [colorMode, setColorMode] = useState('satellite');
  const [autoRotate, setAutoRotate] = useState(true);
  const [hoveredCode, setHoveredCode] = useState(null);
  const [selectedCode, setSelectedCode] = useState(null);

  const entries = useMemo(() => [...index.values()], [index]);
  const game = useGame(entries, index, gameOptions);
  const inGame = screen === 'game' && game.phase !== 'idle';
  const ready = entries.some((e) => e.hasDetails) && shapes.status === 'ready';

  // After a round, show the answer on the globe: green for right, red for the guess, an arc between.
  const result = inGame ? game.result : null;
  const marks = useMemo(() => {
    if (!result) return null;
    if (result.correct || !result.guess) return { [result.answer]: 'right' };
    return { [result.guess]: 'wrong', [result.answer]: 'right' };
  }, [result]);
  const arc = useMemo(() => {
    if (!result?.guess || result.correct || !game.cfg?.onGlobe) return null;
    const from = index.get(result.guess)?.center;
    const to = index.get(result.answer)?.center;
    return from && to ? { from, to } : null;
  }, [result, game.cfg, index]);

  const focusCode = inGame ? (result ? result.answer : null) : screen === 'explore' ? selectedCode : null;
  const focusEntry = focusCode ? index.get(focusCode) : null;
  const selected = screen === 'explore' && selectedCode ? index.get(selectedCode) : null;

  // Camera target. Memoised so the globe only flies when the target changes.
  const focus = useMemo(
    () => (focusEntry?.center ? { lat: focusEntry.center.lat, lng: focusEntry.center.lng } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [focusCode, focusEntry?.center?.lat, focusEntry?.center?.lng],
  );

  const explore = useCallback((code = null) => {
    setScreen('explore');
    setSelectedCode(code);
  }, []);
  const close = useCallback(() => setSelectedCode(null), []);
  const toMenu = () => {
    game.quit();
    setSelectedCode(null);
    setScreen('menu');
  };
  const play = (mode) => {
    setSelectedCode(null);
    setScreen('game');
    game.start(mode);
  };
  const learn = (code) => {
    game.quit();
    explore(code);
  };

  const onGlobeSelect = useCallback(
    (code) => {
      if (screen === 'game') {
        if (game.awaitingGlobe) game.answer(code);
      } else explore(code);
    },
    [screen, game, explore],
  );

  // Back to the menu when a game is quit from its own screen.
  const gameGone = screen === 'game' && game.phase === 'idle';

  // Spin while nothing needs the user's eye on one spot.
  const spinning = autoRotate && !selectedCode && !hoveredCode && !inGame;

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
            colorMode={inGame ? 'satellite' : colorMode}
            hoveredCode={inGame && !game.awaitingGlobe ? null : hoveredCode}
            selectedCode={screen === 'explore' ? selectedCode : null}
            marks={marks}
            arc={arc}
            onHover={setHoveredCode}
            onSelect={onGlobeSelect}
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

  const showMenu = screen === 'menu' || gameGone;

  return (
    <div className={`app screen-${showMenu ? 'menu' : screen}${hoveredCode ? ' is-hovering' : ''}`}>
      <main className="globe-layer" aria-label="Interactive 3D globe">
        {globeArea}
      </main>
      <div className="vignette" aria-hidden="true" />

      {!inGame && (
        <header className="topbar">
          <button type="button" className="brand" onClick={toMenu} aria-label="Globe Explorer home">
            <span className="brand__logo" aria-hidden="true" />
            <h1 className="brand__title">
              Globe<span>Explorer</span>
            </h1>
          </button>
          <div className="topbar__actions">
            <SearchBar entries={entries} onSelect={explore} disabled={entries.length === 0} />
            {screen === 'explore' && (
              <button type="button" className="btn-game btn-game--go btn-game--small" onClick={toMenu}>
                Play
              </button>
            )}
          </div>
        </header>
      )}

      {countries.status === 'error' && (
        <Banner onRetry={retryCountries}>Country details couldn’t load. The globe still works.</Banner>
      )}

      {showMenu && <MainMenu best={game.best} ready={ready} globeOk={webglOk} onPlay={play} onExplore={() => explore()} />}

      {inGame && <GameScreen game={game} index={index} entries={entries} onLearn={learn} now={gameOptions.now} />}

      {screen === 'explore' && (
        <Controls
          colorMode={colorMode}
          onColorModeChange={setColorMode}
          autoRotate={autoRotate}
          onAutoRotateChange={setAutoRotate}
          rotateDisabled={reducedMotion || !webglOk}
        />
      )}

      {selected && (
        <CountryPanel
          entry={selected}
          index={index}
          entries={entries}
          countriesStatus={countries.status}
          onClose={close}
          onSelect={explore}
          onRetryCountries={retryCountries}
        />
      )}

      {!inGame && (
        <footer className="credits">
          Data: <a href="https://restcountries.com" target="_blank" rel="noopener noreferrer">REST Countries</a> ·
          Facts: <a href="https://www.cia.gov/the-world-factbook/" target="_blank" rel="noopener noreferrer">World Factbook</a> ·
          Earth: <a href="https://visibleearth.nasa.gov" target="_blank" rel="noopener noreferrer">NASA</a> ·
          Shapes: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener noreferrer">Natural Earth</a>
        </footer>
      )}
    </div>
  );
}
