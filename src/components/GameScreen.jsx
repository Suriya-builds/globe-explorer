import { useEffect, useMemo, useState } from 'react';
import Flag from './Flag';
import { useArticle } from '../hooks/useArticle';
import { rankFacts } from '../utils/facts';
import { GAME_MODES, MAX_SCORE, grade, roundMax } from '../utils/game';
import { formatNumber } from '../utils/format';

/** Counts down from the round's start; calls onExpire once when time runs out. */
function useCountdown(active, startedAt, limitMs, onExpire, now) {
  const [, tick] = useState(0);
  const left = Math.max(0, limitMs - (now() - startedAt));
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => {
      tick((n) => n + 1);
      if (now() - startedAt >= limitMs) onExpire();
    }, 200);
    return () => clearInterval(id);
  }, [active, startedAt, limitMs, onExpire, now]);
  return left;
}

/** Everything on screen during a game: top bar, question, round result, final score. */
export default function GameScreen({ game, index, entries, onLearn, now = Date.now }) {
  const playing = game.phase === 'playing';
  const msLeft = useCountdown(playing, game.startedAt, game.limitMs, game.timeout, now);
  const name = (code) => index.get(code)?.name ?? code;

  // Keys: 1-4 answer a multiple-choice question, Enter moves on after a round.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target?.closest?.('input, textarea')) return;
      if (game.phase === 'playing' && game.question?.options?.length) {
        const option = game.question.options[Number(e.key) - 1];
        if (option) game.answer(option.code);
      } else if (game.phase === 'reveal' && e.key === 'Enter' && !e.target?.closest?.('button, a')) {
        game.next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game]);

  if (game.phase === 'summary') return <Summary game={game} index={index} />;
  if (!game.question) return null;

  const q = game.question;
  const secs = Math.ceil(msLeft / 1000);
  const timePct = game.limitMs ? (msLeft / game.limitMs) * 100 : 0;

  return (
    <>
      <div className="hud" role="group" aria-label="Game status">
        <div className="hud__cell">
          <span className="hud__label">{GAME_MODES[game.mode].label}</span>
          <span className="hud__value">
            Round {game.index + 1}/{game.total}
          </span>
        </div>
        <div className={`hud__timer${playing && secs <= 5 ? ' is-low' : ''}`} aria-label={`${secs} seconds left`}>
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="15.5" className="hud__track" />
            <circle cx="18" cy="18" r="15.5" className="hud__ring" style={{ strokeDashoffset: 97.4 - (97.4 * timePct) / 100 }} />
          </svg>
          <span>{playing ? secs : '–'}</span>
        </div>
        <div className="hud__cell hud__cell--end">
          <span className="hud__label">Score</span>
          <span className="hud__value hud__value--score">{formatNumber(game.score)}</span>
        </div>
        <button type="button" className="hud__quit" onClick={game.quit} aria-label="Quit game">
          ✕
        </button>
      </div>

      {playing ? (
        <Question game={game} q={q} name={name} />
      ) : (
        <RoundResult game={game} q={q} index={index} entries={entries} name={name} onLearn={onLearn} />
      )}
    </>
  );
}

function Question({ game, q, name }) {
  const entry = { flag: q.flag };
  if (q.mode === 'pinpoint') {
    return (
      <div className="qcard qcard--globe" role="region" aria-label="Question">
        <span className="qcard__kicker">Tap it on the globe</span>
        <p className="qcard__target">{name(q.answer)}</p>
        <p className="qcard__hint">Spin and zoom the Earth, then tap the country.</p>
      </div>
    );
  }
  if (q.mode === 'mystery') {
    const shown = q.clues.slice(0, game.clues);
    return (
      <div className="qcard qcard--globe" role="region" aria-label="Question">
        <span className="qcard__kicker">Mystery country · tap your guess on the globe</span>
        <ol className="clues" aria-label="Clues">
          {shown.map((c, i) => (
            <li key={i} className="clue">
              <span className="clue__n">{i + 1}</span>
              {c}
            </li>
          ))}
        </ol>
        {game.clues < q.clues.length && (
          <button type="button" className="btn-game btn-game--small" onClick={game.clue}>
            Another clue (−15%)
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="qcard" role="region" aria-label="Question">
      <span className="qcard__kicker">{q.prompt}</span>
      {q.mode === 'flags' && <Flag flag={entry.flag} label="The mystery flag" className="qcard__flag" />}
      <ul className={`answers answers--${q.options.length}`} aria-label={q.prompt}>
        {q.options.map((o, i) => (
          <li key={o.code}>
            <button type="button" className="answer" onClick={() => game.answer(o.code)}>
              <kbd aria-hidden="true">{i + 1}</kbd>
              {o.flag && <Flag flag={o.flag} name={o.label} className="answer__flag" />}
              <span>{o.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RoundResult({ game, q, index, entries, name, onLearn }) {
  const r = game.result;
  const answer = index.get(q.answer);
  const article = useArticle(q.answer);
  const fact = useMemo(() => {
    const list = [...(article.data?.facts ?? []), ...rankFacts(answer, entries)];
    return list.length ? list[game.index % list.length] : null;
  }, [article.data, answer, entries, game.index]);

  let headline;
  if (r.timedOut) headline = 'Time’s up!';
  else if (r.correct) headline = r.points >= roundMax(game.mode) * 0.9 ? 'Perfect!' : 'Correct!';
  else if (game.cfg.onGlobe && r.km != null) headline = r.km < 1000 ? 'So close!' : 'Not quite';
  else headline = 'Not quite';

  let detail;
  if (r.timedOut) detail = `It was ${name(q.answer)}.`;
  else if (game.cfg.onGlobe) detail = r.correct ? `You found ${name(q.answer)}.` : `You tapped ${name(r.guess)}, ${formatNumber(r.km)} km from ${name(q.answer)}.`;
  else if (q.mode === 'capitals') detail = `The capital of ${name(q.answer)} is ${answer?.capital?.[0] ?? '?'}.`;
  else if (q.mode === 'population') detail = `${name(q.answer)} has more people.`;
  else detail = r.correct ? `That’s the flag of ${name(q.answer)}.` : `That was the flag of ${name(q.answer)}.`;

  const last = game.index + 1 >= game.total;
  const pct = Math.round((r.points / roundMax(game.mode)) * 100);

  return (
    <div className={`result ${r.correct ? 'is-right' : 'is-wrong'}`} role="status" aria-live="polite">
      <div className="result__top">
        <Flag flag={answer?.flag} name={answer?.name} className="result__flag" />
        <div>
          <p className="result__headline">{headline}</p>
          <p className="result__detail">{detail}</p>
        </div>
        <p className="result__points" aria-label={`${r.points} points`}>
          +{formatNumber(r.points)}
        </p>
      </div>
      <div className="meter" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      {fact && (
        <p className="result__fact">
          <strong>{fact.lead}:</strong> {fact.text}
        </p>
      )}
      <div className="result__actions">
        <button type="button" className="btn-game btn-game--ghost btn-game--small" onClick={() => onLearn(q.answer)}>
          About {name(q.answer)}
        </button>
        <button type="button" className="btn-game btn-game--go" onClick={game.next} autoFocus>
          {last ? 'See results' : 'Next round'}
        </button>
      </div>
    </div>
  );
}

function Summary({ game, index }) {
  const g = grade(game.score);
  return (
    <section className="summary" aria-labelledby="summary-title">
      <p className="summary__kicker">{GAME_MODES[game.mode].label} · game over</p>
      <div className={`summary__grade grade--${g.letter}`} aria-label={`Grade ${g.letter}`}>{g.letter}</div>
      <h2 id="summary-title" className="summary__score">
        {formatNumber(game.score)} <span>/ {formatNumber(MAX_SCORE)}</span>
      </h2>
      <p className="summary__line">{g.line}</p>
      {game.newBest && <p className="summary__best">🏆 New personal best!</p>}
      <ol className="summary__rounds" aria-label="Rounds">
        {game.results.map((r, i) => {
          const e = index.get(r.answer);
          return (
            <li key={i} className={r.correct ? 'is-right' : 'is-wrong'}>
              <span className="summary__n">{i + 1}</span>
              <Flag flag={e?.flag} name={e?.name} className="summary__flag" />
              <span className="summary__name">{e?.name ?? r.answer}</span>
              <span className="summary__pts">{formatNumber(r.points)}</span>
            </li>
          );
        })}
      </ol>
      <div className="summary__actions">
        <button type="button" className="btn-game btn-game--go" onClick={() => game.start(game.mode)}>
          Play again
        </button>
        <button type="button" className="btn-game btn-game--ghost" onClick={game.quit}>
          Main menu
        </button>
      </div>
    </section>
  );
}
