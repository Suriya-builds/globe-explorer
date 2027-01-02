import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import SearchBar from './components/SearchBar';
import CountryPanel from './components/CountryPanel';
import Controls from './components/Controls';
import MainMenu from './components/MainMenu';
import GameScreen from './components/GameScreen';
import Passport from './components/Passport';
import Shop from './components/Shop';
import Tour from './components/Tour';
import Atlas from './components/Atlas';
import { IncomingChallenge } from './components/Challenge';
import { challengeFromHash } from './utils/challenge';
import { unpackQuestions } from './utils/game';
import { CONTINENTS, CONTINENT_BY_ID, continentOf, tourView } from './utils/tour';
import { dateKey } from './utils/game';
import { SKIN_BY_ID } from './utils/shop';
import { SNAPSHOT_POPULATION_YEAR } from './utils/dataInfo';
import ErrorBoundary from './components/ErrorBoundary';
import { Banner, ErrorCard, Loader } from './components/StatusMessage';
import { useCountryData } from './hooks/useCountryData';
import { useWindowSize } from './hooks/useWindowSize';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useGame } from './hooks/useGame';
import { isWebGLAvailable } from './utils/webgl';
import { outlineMap } from './utils/outline';
import { readMuted, saveMuted } from './utils/sound';
import { usesSnapshot } from './api/restCountries';

// three.js is large, so the globe is loaded in its own chunk after the page shows.
const GlobeView = lazy(() => import('./components/GlobeView'));

const NO_OPTIONS = {};

/**
 * Screens: the menu (pick a game), a game, the passport, the skin shop, or free exploring.
 * The globe stays behind all of them. Tapping a country from the menu starts
 * exploring.
 */
export default function App({ gameOptions = NO_OPTIONS }) {
  const { features, index, shapes, countries, retryShapes, retryCountries } = useCountryData();
  const { width, height } = useWindowSize();
  const reducedMotion = useReducedMotion();
  const [webglOk] = useState(isWebGLAvailable);

  const [screen, setScreen] = useState('menu');
  const [menuScrolled, setMenuScrolled] = useState(false);
  // A skin being tried on in the shop; it shows only while the shop is open.
  const [preview, setPreview] = useState(null);
  const [colorMode, setColorMode] = useState('satellite');
  const [autoRotate, setAutoRotate] = useState(true);
  const [hoveredCode, setHoveredCode] = useState(null);
  const [selectedCode, setSelectedCode] = useState(null);
  const [muted, setMuted] = useState(readMuted);
  // The continent open on the tour screen (null: the one the player is on)
  const [tourPick, setTourPick] = useState(null);
  // A friend's challenge from the page address (#c=...), until it's played or put aside
  const [incoming, setIncoming] = useState(() => challengeFromHash());
  const [challengeError, setChallengeError] = useState(null);
  useEffect(() => {
    const onHash = () => {
      const next = challengeFromHash();
      if (next) {
        setIncoming(next);
        setChallengeError(null);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const entries = useMemo(() => [...index.values()], [index]);
  const outlines = useMemo(() => outlineMap(features), [features]);
  const options = useMemo(() => ({ ...gameOptions, shapes: outlines }), [gameOptions, outlines]);
  const game = useGame(entries, index, options);
  const inGame = screen === 'game' && game.phase !== 'idle';
  const ready = entries.some((e) => e.hasDetails) && shapes.status === 'ready';

  // After a round, show the answer on the globe: green for right, red for the guess, an arc between.
  // Map Blitz has no pause, so it flashes the last answer while you look for the next.
  const result = inGame ? (game.result ?? (game.cfg?.blitz ? game.lastResult : null)) : null;
  const marks = useMemo(() => {
    if (!result) return null;
    const subject = result.subject ?? result.answer;
    if (result.correct || !result.guess || !index.has(result.guess)) return { [subject]: 'right' };
    return { [result.guess]: 'wrong', [subject]: 'right' };
  }, [result, index]);
  // In the shop, trying an answer marker shows one: a ring on India and an arc from a guess in France.
  const pinDemo = screen === 'shop' && preview ? SKIN_BY_ID.get(preview)?.slot === 'pin' : false;
  const arc = useMemo(() => {
    if (pinDemo) return { from: { lat: 46.5, lng: 2.5 }, to: { lat: 21, lng: 78 } };
    if (!result?.guess || result.correct || !index.has(result.guess)) return null;
    const from = index.get(result.guess)?.center;
    const to = index.get(result.answer)?.center;
    return from && to ? { from, to } : null;
  }, [result, index, pinDemo]);

  const now = gameOptions.now ?? Date.now;
  const tour = useMemo(() => tourView(game.profile.tour, dateKey(now())), [game.profile.tour, now]);
  const onTour = screen === 'tour';
  const tourContinent = onTour ? (CONTINENT_BY_ID.get(tourPick) ?? tour.current ?? CONTINENTS[0]) : null;

  // The route on the globe: a name at each continent and arcs between them
  const journey = useMemo(() => {
    if (!onTour) return null;
    const states = new Map(tour.continents.map((c) => [c.id, c.state]));
    const stops = CONTINENTS.map((c) => ({ ...c.hub, name: c.name, state: states.get(c.id), current: c.id === tourContinent?.id }));
    const arcs = CONTINENTS.slice(1).map((c, i) => {
      const from = CONTINENTS[i];
      const flown = states.get(from.id) === 'done' && states.get(c.id) === 'done';
      const next = states.get(from.id) === 'done' && states.get(c.id) !== 'done';
      return { from: from.hub, to: c.hub, state: flown ? 'flown' : next ? 'next' : 'later' };
    });
    return { stops, arcs };
  }, [onTour, tour, tourContinent]);
  const highlight = useMemo(() => {
    if (!tourContinent) return null;
    return { color: tourContinent.color, codes: new Set(entries.filter((e) => continentOf(e) === tourContinent.id).map((e) => e.code)) };
  }, [tourContinent, entries]);

  const narrow = width < 700;
  const inShop = screen === 'shop';
  const inAtlas = screen === 'atlas';
  const focusCode = inGame ? (game.result ? (game.result.subject ?? game.result.answer) : null) : screen === 'explore' ? selectedCode : null;
  const focusEntry = focusCode ? index.get(focusCode) : null;
  const selected = screen === 'explore' && selectedCode ? index.get(selectedCode) : null;

  // Camera target. Memoised so the globe only flies when the target changes.
  const focus = useMemo(
    () => {
      if (tourContinent) return { ...tourContinent.hub, altitude: narrow ? 3.4 : 2.3, noRing: true };
      // the shop pulls the globe back so the sky behind it shows
      if (inShop) return { lat: 21, lng: pinDemo ? 78 : 60, altitude: narrow ? 3.8 : 2.7, noRing: !pinDemo };
      if (inAtlas) return { lat: 20, lng: 40, altitude: narrow ? 3.8 : 2.6, noRing: true };
      return focusEntry?.center ? { lat: focusEntry.center.lat, lng: focusEntry.center.lng } : null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [focusCode, focusEntry?.center?.lat, focusEntry?.center?.lng, tourContinent?.id, narrow, inShop, inAtlas, pinDemo],
  );

  const { found } = game;
  const explore = useCallback(
    (code = null) => {
      setScreen('explore');
      setSelectedCode(code);
      if (code) found(code); // a country opened on the globe joins the atlas
    },
    [found],
  );
  const close = useCallback(() => setSelectedCode(null), []);
  const toggleMute = () => {
    saveMuted(!muted);
    setMuted(!muted);
  };
  const toMenu = () => {
    setPreview(null);
    game.quit();
    setSelectedCode(null);
    setScreen('menu');
  };
  const play = (mode) => {
    setSelectedCode(null);
    setScreen('game');
    game.start(mode);
  };
  const clearChallenge = () => {
    setIncoming(null);
    setChallengeError(null);
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  };
  const acceptChallenge = () => {
    const questions = unpackQuestions(incoming.mode, incoming.questions, index);
    if (!questions) {
      setChallengeError('This link doesn’t fit this version of the game, so it can’t be played. Ask your friend for a new one.');
      return;
    }
    const { mode, name, score, rounds } = incoming;
    clearChallenge();
    setSelectedCode(null);
    setScreen('game');
    game.start(mode, { questions, against: { name, score, rounds } });
  };
  const openTour = () => {
    game.quit();
    setSelectedCode(null);
    setScreen('tour');
  };
  const fly = (continent, leg) => {
    setTourPick(continent);
    setScreen('game');
    game.start('tour', { continent, leg });
  };
  const learn = (code) => {
    game.quit();
    explore(code);
  };

  const onGlobeSelect = useCallback(
    (code) => {
      if (screen === 'game') {
        if (game.awaitingGlobe) game.answer(code);
      } else if (screen === 'tour') {
        // on the tour, tapping a country opens its continent's boarding pass
        const continent = continentOf(index.get(code));
        if (continent) setTourPick(continent);
      } else explore(code);
    },
    [screen, game, explore, index],
  );

  // Back to the menu when a game is quit from its own screen.
  const gameGone = screen === 'game' && game.phase === 'idle';

  // Spin while nothing needs the user's eye on one spot.
  const spinning = autoRotate && !selectedCode && !hoveredCode && !inGame && !onTour;

  const tried = screen === 'shop' && preview ? SKIN_BY_ID.get(preview) : null;
  const looks = tried ? { ...game.profile.equipped, [tried.slot]: tried.id } : game.profile.equipped;

  let globeArea;
  if (!webglOk && (inGame || screen === 'menu')) {
    // The question cards need the space, and the menu already says which games need 3D.
    globeArea = null;
  } else if (!webglOk) {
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
            colorMode={inGame ? 'satellite' : screen === 'atlas' ? 'mastery' : colorMode}
            mastery={game.mastery}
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
            showLabels={!inGame}
            thinClouds={inGame}
            globeSkin={looks.globe}
            pinSkin={looks.pin}
            journey={journey}
            highlight={highlight}
            zoomable={screen !== 'menu' && !gameGone && screen !== 'passport' && screen !== 'shop'}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const showMenu = screen === 'menu' || gameGone;
  const credits = (
    <footer className="credits">
      {usesSnapshot() ? (
        <>
          Data: <a href="https://github.com/mledoze/countries" target="_blank" rel="noopener noreferrer">mledoze/countries</a>{' '}
          (<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>), population est. {SNAPSHOT_POPULATION_YEAR} ·{' '}
        </>
      ) : (
        <>
          Data: <a href="https://restcountries.com" target="_blank" rel="noopener noreferrer">REST Countries</a> ·{' '}
        </>
      )}
      Facts: <a href="https://www.cia.gov/the-world-factbook/" target="_blank" rel="noopener noreferrer">World Factbook</a> ·
      Earth: <a href="https://visibleearth.nasa.gov" target="_blank" rel="noopener noreferrer">NASA</a> ·
      Shapes: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener noreferrer">Natural Earth</a> ·{' '}
      {usesSnapshot() && (
        <>
          Flags: <a href="https://github.com/catamphetamine/country-flag-icons" target="_blank" rel="noopener noreferrer">country-flag-icons</a> ·{' '}
        </>
      )}
      Fonts: Lilita One, Nunito (<a href="https://openfontlicense.org" target="_blank" rel="noopener noreferrer">OFL</a>)
    </footer>
  );
  const passport = screen === 'passport';

  return (
    <div className={`app screen-${showMenu ? 'menu' : screen}${hoveredCode ? ' is-hovering' : ''}`} data-card={looks.card} data-sky={looks.sky}>
      <div className="sky" aria-hidden="true" />
      <main className="globe-layer" aria-label="Interactive 3D globe">
        {globeArea}
      </main>

      {showMenu && <div className={`menu-band${menuScrolled ? ' is-on' : ''}`} aria-hidden="true" />}
      {!inGame && (
        <header className="topbar">
          <button type="button" className="brand" onClick={toMenu} aria-label="Globe Explorer home">
            <span className="brand__logo" aria-hidden="true">
              <span>GE</span>
            </span>
            <h1 className="brand__title">Globe Explorer</h1>
          </button>
          <div className="topbar__actions">
            <SearchBar entries={entries} onSelect={explore} disabled={entries.length === 0} />
            <button type="button" className="hud__btn topbar__sound" onClick={toggleMute} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={!muted}>
              {muted ? '🔇' : '🔊'}
            </button>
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

      {showMenu && (
        <MainMenu
          best={game.best}
          level={game.level}
          daily={game.profile.daily}
          ready={ready}
          globeOk={webglOk}
          onPlay={play}
          onExplore={() => explore()}
          onPassport={() => setScreen('passport')}
          onAtlas={() => setScreen('atlas')}
          coins={game.profile.coins}
          onShop={() => setScreen('shop')}
          tour={tour}
          onTour={openTour}
          now={gameOptions.now}
          footer={credits}
          onScrolled={setMenuScrolled}
          challenge={
            incoming && (
              <IncomingChallenge
                challenge={incoming}
                ready={ready}
                globeOk={webglOk}
                error={challengeError}
                onAccept={acceptChallenge}
                onDismiss={clearChallenge}
              />
            )
          }
        />
      )}

      {onTour && (
        <Tour view={tour} selected={tourContinent?.id} onSelect={setTourPick} onFly={fly} onClose={toMenu} globeOk={webglOk} />
      )}

      {screen === 'atlas' && <Atlas mastery={game.mastery} entries={entries} onOpen={explore} onClose={toMenu} now={gameOptions.now} />}
      {passport && <Passport profile={game.profile} best={game.best} onClose={toMenu} />}
      {screen === 'shop' && (
        <Shop profile={game.profile} features={features} previewId={preview} onPreview={setPreview} onBuy={game.buy} onEquip={game.equip} onClose={toMenu} />
      )}

      {inGame && (
        <GameScreen
          game={game}
          index={index}
          entries={entries}
          outlines={outlines}
          onLearn={learn}
          onTour={openTour}
          muted={muted}
          onToggleMute={toggleMute}
          now={gameOptions.now}
        />
      )}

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
          mastery={game.mastery[selected.code] ?? null}
        />
      )}

      {!inGame && !showMenu && screen === 'explore' && credits}
    </div>
  );
}
