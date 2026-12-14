import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import SearchBar from './components/SearchBar';
import CountryPanel from './components/CountryPanel';
import Controls from './components/Controls';
import CountryArticle from './components/CountryArticle';
import QuizPanel from './components/QuizPanel';
import ErrorBoundary from './components/ErrorBoundary';
import { Banner, ErrorCard, Loader } from './components/StatusMessage';
import { useCountryData } from './hooks/useCountryData';
import { useWindowSize } from './hooks/useWindowSize';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useQuiz } from './hooks/useQuiz';
import { isWebGLAvailable } from './utils/webgl';

// three.js is large, so the globe is loaded in its own chunk after the page shows.
const GlobeView = lazy(() => import('./components/GlobeView'));

export default function App() {
  const { features, index, shapes, countries, retryShapes, retryCountries } = useCountryData();
  const { width, height } = useWindowSize();
  const reducedMotion = useReducedMotion();
  const [webglOk] = useState(isWebGLAvailable);

  const [colorMode, setColorMode] = useState('satellite');
  const [autoRotate, setAutoRotate] = useState(true);
  const [hoveredCode, setHoveredCode] = useState(null);
  const [selectedCode, setSelectedCode] = useState(null);
  const [articleOpen, setArticleOpen] = useState(false);

  const entries = useMemo(() => [...index.values()], [index]);
  const quiz = useQuiz(entries);

  // While a quiz answer is showing, the globe flies to the right answer and colours it.
  const quizQuestion = quiz.open && !quiz.finished ? quiz.question : null;
  const quizReveal = quizQuestion && quiz.picked ? quizQuestion.answer : null;
  const marks = useMemo(() => {
    if (!quizReveal) return null;
    return quiz.picked === quizReveal ? { [quizReveal]: 'right' } : { [quiz.picked]: 'wrong', [quizReveal]: 'right' };
  }, [quizReveal, quiz.picked]);

  const focusCode = quiz.open ? quizReveal : selectedCode;
  const focusEntry = focusCode ? index.get(focusCode) : null;
  const selected = selectedCode ? index.get(selectedCode) : null;

  // Camera target. Memoised so the globe only flies when the target changes.
  const focus = useMemo(
    () => (focusEntry?.center ? { lat: focusEntry.center.lat, lng: focusEntry.center.lng } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [focusCode, focusEntry?.center?.lat, focusEntry?.center?.lng],
  );

  const select = useCallback((code) => setSelectedCode(code), []);
  const close = useCallback(() => {
    setSelectedCode(null);
    setArticleOpen(false);
  }, []);
  const openArticle = useCallback(() => setArticleOpen(true), []);
  const closeArticle = useCallback(() => setArticleOpen(false), []);

  const openQuiz = () => {
    setSelectedCode(null);
    setArticleOpen(false);
    quiz.show();
  };

  // Clicks on the globe answer "find it" questions while the quiz is open.
  const onGlobeSelect = useCallback(
    (code) => {
      if (!quiz.open) setSelectedCode(code);
      else if (quiz.awaitingGlobe) quiz.answer(code);
    },
    [quiz],
  );

  // Pause spinning while the user is looking at something.
  const spinning = autoRotate && !selectedCode && !hoveredCode && !quiz.open;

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
            selectedCode={quiz.open ? null : selectedCode}
            marks={marks}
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
            <p className="brand__subtitle">Spin the Earth, open any country, take a quiz</p>
          </div>
        </div>
        <div className="topbar__actions">
          <SearchBar entries={entries} onSelect={select} disabled={entries.length === 0 || quiz.open} />
          <button
            type="button"
            className={`quiz-btn${quiz.open ? ' is-on' : ''}`}
            onClick={quiz.open ? quiz.close : openQuiz}
            disabled={entries.length === 0}
            aria-pressed={quiz.open}
          >
            {quiz.open ? 'End quiz' : 'Quiz'}
          </button>
        </div>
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

      {quiz.open && <QuizPanel quiz={quiz} index={index} />}

      {selected && !quiz.open && !articleOpen && (
        <CountryPanel
          entry={selected}
          index={index}
          countriesStatus={countries.status}
          onClose={close}
          onSelect={select}
          onRetryCountries={retryCountries}
          onOpenArticle={openArticle}
        />
      )}

      {selected && articleOpen && !quiz.open && (
        <CountryArticle
          entry={selected}
          index={index}
          entries={entries}
          onClose={closeArticle}
          onSelect={select}
          reducedMotion={reducedMotion}
        />
      )}

      <footer className="credits">
        Data: <a href="https://restcountries.com" target="_blank" rel="noopener noreferrer">REST Countries</a> ·
        Articles: <a href="https://www.cia.gov/the-world-factbook/" target="_blank" rel="noopener noreferrer">World Factbook</a> ·
        Earth: <a href="https://visibleearth.nasa.gov" target="_blank" rel="noopener noreferrer">NASA</a> ·
        Shapes: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener noreferrer">Natural Earth</a>
      </footer>
    </div>
  );
}
