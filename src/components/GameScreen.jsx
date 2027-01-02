import { useEffect, useMemo, useRef, useState } from 'react';
import Flag from './Flag';
import Silhouette from './Silhouette';
import ModeIcon from './ModeIcon';
import Confetti from './Confetti';
import { LevelBar, Stamp } from './Passport';
import { useArticle } from '../hooks/useArticle';
import { rankFacts } from '../utils/facts';
import { GAME_MODES, KINDS, MAX_SCORE, grade, roundMax } from '../utils/game';
import { STAMPS } from '../utils/profile';
import { formatArea, formatNumber, formatPopulationWords, shortText } from '../utils/format';
import { play } from '../utils/sound';
import { CONTINENTS, CONTINENT_BY_ID, LEGS, PASS_SCORE } from '../utils/tour';
import { SKIN_BY_ID } from '../utils/shop';
import { canChallenge } from '../utils/challenge';
import { ChallengeShare, HeadToHead } from './Challenge';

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

const statText = (entry, stat) => (stat === 'area' ? formatArea(entry?.area) : formatPopulationWords(entry?.population));

/** Everything on screen during a game: top bar, question, round result, final score. */
export default function GameScreen({ game, index, entries, outlines, onLearn, onTour, muted = false, onToggleMute, now = Date.now }) {
  const playing = game.phase === 'playing';
  const msLeft = useCountdown(playing, game.startedAt, game.limitMs, game.timeout, now);
  const name = (code) => index.get(code)?.name ?? code;
  const secs = Math.ceil(msLeft / 1000);
  const count = game.results.length;
  const last = game.lastResult;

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

  // Sounds for each answer, the last seconds, and the end of the game.
  const heard = useRef(0);
  useEffect(() => {
    if (count > heard.current && last) play(last.correct ? 'right' : 'wrong', muted);
    heard.current = count;
  }, [count, last, muted]);
  const lowTick = playing && secs <= 5 && secs > 0 ? secs : 0;
  useEffect(() => {
    if (lowTick) play('tick', muted);
  }, [lowTick, muted]);

  if (game.phase === 'summary') return <Summary game={game} index={index} muted={muted} onTour={onTour} />;
  if (!game.question) return null;

  const q = game.question;
  const timePct = game.limitMs ? (msLeft / game.limitMs) * 100 : 0;
  const blitz = Boolean(game.cfg?.blitz);
  const found = game.results.filter((r) => r.correct).length;

  return (
    <>
      {count > 0 && <div key={`flash-${count}`} className={`flash ${last?.correct ? 'is-right' : 'is-wrong'}`} aria-hidden="true" />}

      <div className="hud" role="group" aria-label="Game status">
        <div className={`hud__mode mode--${game.cfg.color}`}>
          <ModeIcon mode={game.mode} className="hud__icon" />
          <span className="hud__label">{game.title || game.cfg.label}</span>
          <span className="hud__value">{blitz ? `Found ${found}` : `Round ${game.index + 1}/${game.total}`}</span>
        </div>
        <div className={`hud__timer${playing && secs <= 5 ? ' is-low' : ''}`} aria-label={`${secs} seconds left`}>
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="15.5" className="hud__track" />
            <circle cx="18" cy="18" r="15.5" className="hud__ring" style={{ strokeDashoffset: 97.4 - (97.4 * timePct) / 100 }} />
          </svg>
          <span>{playing ? secs : '–'}</span>
        </div>
        <div className="hud__score">
          <span className="hud__label">Score</span>
          <span className="hud__value">{formatNumber(game.score)}</span>
          {last && last.points > 0 && (
            <span key={`pop-${count}`} className="hud__pop" aria-hidden="true">
              +{formatNumber(last.points)}
            </span>
          )}
        </div>
        {game.streak >= 2 && (
          <div key={`streak-${game.streak}`} className="hud__streak" aria-label={`${game.streak} right in a row`}>
            🔥 {game.streak}
          </div>
        )}
        <div className="hud__buttons">
          <button type="button" className="hud__btn" onClick={onToggleMute} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={!muted}>
            {muted ? '🔇' : '🔊'}
          </button>
          <button type="button" className="hud__btn" onClick={game.quit} aria-label="Quit game">
            ✕
          </button>
        </div>
      </div>

      {playing ? (
        <Question game={game} q={q} index={index} outlines={outlines} name={name} />
      ) : (
        <RoundResult game={game} q={q} index={index} entries={entries} name={name} onLearn={onLearn} />
      )}
    </>
  );
}

function Question({ game, q, index, outlines, name }) {
  const kind = q.mode;
  if (kind === 'pinpoint') {
    const last = game.cfg.blitz ? game.lastResult : null;
    return (
      <div className="postcard postcard--q postcard--globe" role="region" aria-label="Question">
        <div className="postcard__inner">
          <span className="qcard__kicker">{game.cfg.blitz ? 'Find it, fast' : 'Tap it on the globe'}</span>
          <p className="qcard__target">{name(q.answer)}</p>
          {last ? (
            <p key={game.results.length} className={`blitz-note ${last.correct ? 'is-right' : 'is-wrong'}`}>
              {last.correct ? `Got ${name(last.answer)}!` : `Missed: that was ${name(last.guess)}.`}
            </p>
          ) : (
            <p className="qcard__hint">Spin and zoom the Earth, then tap the country.</p>
          )}
        </div>
      </div>
    );
  }
  if (kind === 'mystery') {
    const shown = q.clues.slice(0, game.clues);
    return (
      <div className="postcard postcard--q postcard--globe" role="region" aria-label="Question">
        <div className="postcard__inner">
          <span className="qcard__kicker">Mystery country: tap your guess on the globe</span>
          <ol className="clues" aria-label="Clues">
            {shown.map((c, i) => (
              <li key={i} className="clue">
                <span className="clue__n">{i + 1}</span>
                {c}
              </li>
            ))}
          </ol>
          {game.clues < q.clues.length && (
            <button type="button" className="btn-game btn-game--small btn-game--ghost" onClick={game.clue}>
              Another clue (−15%)
            </button>
          )}
        </div>
      </div>
    );
  }
  if (kind === 'higherlower') {
    const a = index.get(q.a);
    const b = index.get(q.b);
    return (
      <div className="postcard postcard--q" role="region" aria-label="Question">
        <div className="postcard__inner">
          <span className="qcard__kicker">{q.stat === 'area' ? 'Bigger or smaller?' : 'More people or fewer?'}</span>
          <p className="versus__prompt">{q.prompt}</p>
          <div className="versus">
            <div className="versus__card">
              <Flag flag={a?.flag} name={a?.name} className="versus__flag" />
              <p className="versus__name">{a?.name}</p>
              <p className="versus__stat">{statText(a, q.stat)}</p>
            </div>
            <span className="versus__vs" aria-hidden="true">
              vs
            </span>
            <div className="versus__card versus__card--mystery">
              <Flag flag={b?.flag} name={b?.name} className="versus__flag" />
              <p className="versus__name">{b?.name}</p>
              <p className="versus__stat">?</p>
            </div>
          </div>
          <ul className="answers answers--2" aria-label={q.prompt}>
            {q.options.map((o, i) => (
              <li key={o.code}>
                <button type="button" className={`answer answer--${o.code}`} onClick={() => game.answer(o.code)}>
                  <kbd aria-hidden="true">{i + 1}</kbd>
                  <span>{o.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }
  return (
    <div className="postcard postcard--q" role="region" aria-label="Question">
      <div className="postcard__inner">
        <span className="qcard__kicker">{q.prompt}</span>
        {kind === 'flags' && q.flag && <Flag flag={q.flag} label="The mystery flag" className="qcard__flag" />}
        {kind === 'silhouette' && <Silhouette geometry={outlines?.get(q.answer)} className="qcard__shape" />}
        <ul className={`answers answers--${q.options.length}${q.reverse && kind === 'flags' ? ' answers--flags' : ''}`} aria-label={q.prompt}>
          {q.options.map((o, i) => (
            <li key={o.code}>
              <button type="button" className={`answer${o.flagOnly ? ' answer--flag' : ''}`} onClick={() => game.answer(o.code)} aria-label={o.flagOnly ? o.label : undefined}>
                <kbd aria-hidden="true">{i + 1}</kbd>
                {/* a flag-only answer is described as "Flag 1" etc., so its picture can't give the name away */}
                {o.flag && <Flag flag={o.flag} name={o.label} label={o.flagOnly ? o.label : undefined} className="answer__flag" />}
                {!o.flagOnly && <span>{o.label}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function RoundResult({ game, q, index, entries, name, onLearn }) {
  const r = game.result;
  const subject = r.subject ?? q.answer;
  const entry = index.get(subject);
  const article = useArticle(subject);
  const fact = useMemo(() => {
    const list = [...(article.data?.facts ?? []), ...rankFacts(entry, entries)];
    return list.length ? list[game.index % list.length] : null;
  }, [article.data, entry, entries, game.index]);

  const onGlobe = KINDS[q.mode]?.onGlobe;
  let headline;
  if (r.timedOut) headline = 'Time’s up!';
  else if (r.correct) headline = r.base >= roundMax(game.mode) * 0.9 ? 'Perfect!' : 'Correct!';
  else if (onGlobe && r.km != null) headline = r.km < 1000 ? 'So close!' : 'Not quite';
  else headline = 'Not quite';

  let detail;
  if (r.timedOut && q.mode !== 'higherlower') detail = `It was ${name(q.answer)}.`;
  else if (onGlobe) detail = r.correct ? `You found ${name(q.answer)}.` : `You tapped ${name(r.guess)}, ${formatNumber(r.km)} km from ${name(q.answer)}.`;
  else if (q.mode === 'capitals') detail = `The capital of ${name(q.answer)} is ${entry?.capital?.[0] ?? '?'}.`;
  else if (q.mode === 'higherlower') {
    const a = index.get(q.a);
    detail = `${entry?.name}: ${statText(entry, q.stat)}. ${a?.name}: ${statText(a, q.stat)}.`;
  } else if (q.mode === 'silhouette') detail = r.correct ? `That’s the shape of ${name(q.answer)}.` : `That was the shape of ${name(q.answer)}.`;
  else detail = r.correct ? `That’s the flag of ${name(q.answer)}.` : `That was the flag of ${name(q.answer)}.`;

  const lastRound = game.index + 1 >= game.total;
  const pct = Math.round((r.base / roundMax(game.mode)) * 100);
  const party = r.correct && r.base >= roundMax(game.mode) * 0.9;

  return (
    <div className={`result ${r.correct ? 'is-right' : 'is-wrong'}`} role="status" aria-live="polite">
      {party && <Confetti key={game.results.length} count={28} />}
      <div className="result__top">
        <Flag flag={entry?.flag} name={entry?.name} className="result__flag" />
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
      {r.bonus > 0 && (
        <p className="result__streak">
          🔥 Streak of {r.streak}: +{formatNumber(r.bonus)} bonus
        </p>
      )}
      {r.capped && <p className="result__streak">🏆 You’ve reached the 10,000 top score for this game.</p>}
      {fact && (
        <p className="result__fact">
          <strong>{fact.lead}:</strong> {shortText(fact.text)}
        </p>
      )}
      <div className="result__actions">
        <button type="button" className="btn-game btn-game--ghost btn-game--small" onClick={() => onLearn(subject)}>
          About {name(subject)}
        </button>
        <button type="button" className="btn-game btn-game--go" onClick={game.next} autoFocus>
          {lastRound ? 'See results' : 'Next round'}
        </button>
      </div>
    </div>
  );
}

function Summary({ game, index, muted, onTour }) {
  const g = grade(game.score);
  const gain = game.gain;
  const fresh = new Set(gain?.newStamps ?? []);
  const blitz = Boolean(game.cfg?.blitz);

  useEffect(() => {
    play('win', muted);
    if (gain?.newStamps?.length) setTimeout(() => play('stamp', muted), 500);
    if (gain?.levelUp) setTimeout(() => play('levelup', muted), 900);
    // only when the summary first shows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="summary" aria-labelledby="summary-title">
      {g.letter !== 'D' && <Confetti />}
      <div className="summary__head">
        <div className={`summary__grade grade--${g.letter}`} aria-label={`Grade ${g.letter}`}>
          {g.letter}
        </div>
        <div>
          <p className="summary__mode">{game.title || GAME_MODES[game.mode].label}</p>
          <h2 id="summary-title" className="summary__score">
            {formatNumber(game.score)} <span>/ {formatNumber(MAX_SCORE)}</span>
          </h2>
          <p className="summary__line">{g.line}</p>
        </div>
      </div>
      {game.newBest && <p className="summary__best">🏆 New personal best!</p>}
      {game.leg && gain?.leg && <LegResult game={game} gain={gain} />}
      <HeadToHead game={game} index={index} />
      <MasteryNews gain={gain} index={index} />

      {gain && (
        <div className="summary__xp">
          <p className="summary__gain">
            +{formatNumber(gain.xp)} XP{gain.levelUp && <strong> · Level up!</strong>}
          </p>
          {gain.coins > 0 && (
            <p className="summary__coins">
              <span className="coins__coin" aria-hidden="true">
                ★
              </span>
              +{formatNumber(gain.coins)} coins
            </p>
          )}
          <LevelBar level={gain.after} />
        </div>
      )}

      {fresh.size > 0 && (
        <>
          <h3 className="summary__subhead">New stamps</h3>
          <ul className="stamps stamps--new" aria-label="New stamps">
            {STAMPS.filter((s) => fresh.has(s.id)).map((s, i) => (
              <Stamp key={s.id} stamp={s} earned fresh tilt={i % 2 ? 6 : -6} />
            ))}
          </ul>
        </>
      )}

      <ol className="summary__rounds" aria-label="Rounds">
        {game.results.map((r, i) => {
          const e = index.get(r.subject ?? r.answer);
          if (blitz && !r.correct) return null;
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
      {game.leg ? (
        <TourActions game={game} onTour={onTour} />
      ) : (
        <div className="summary__actions">
          <button type="button" className="btn-game btn-game--go" onClick={() => game.start(game.mode)}>
            Play again
          </button>
          <button type="button" className="btn-game btn-game--ghost" onClick={game.quit}>
            Main menu
          </button>
        </div>
      )}
      {!game.leg && canChallenge(game.mode) && (
        <div className="summary__challenge">
          <ChallengeShare game={game} onSent={game.challengeSent} label={game.against ? `Send it back to ${game.against.name}` : 'Challenge a friend'} />
        </div>
      )}
    </section>
  );
}

/** How a World Tour leg went: passed with stars, or what it takes to pass; a stamped continent. */
function LegResult({ game, gain }) {
  const { leg } = gain;
  const continent = CONTINENT_BY_ID.get(game.leg.continent);
  const next = CONTINENTS[CONTINENTS.findIndex((c) => c.id === continent.id) + 1];
  const skins = (gain.newSkins ?? []).map((id) => SKIN_BY_ID.get(id)?.name).filter(Boolean);
  return (
    <div className={`leg-result ${leg.passed ? 'is-passed' : 'is-short'}`} role="status">
      <p className="leg-result__stars" aria-label={`${leg.stars} of 3 stars`}>
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= leg.stars ? 'is-on' : ''} aria-hidden="true">
            ★
          </span>
        ))}
      </p>
      {leg.passed ? (
        <p className="leg-result__line">
          Leg passed! {leg.stars < 3 && `Score ${formatNumber(leg.stars === 1 ? 7000 : 8500)} for the next star.`}
        </p>
      ) : (
        <p className="leg-result__line">Not this time: {formatNumber(PASS_SCORE)} passes this leg. Have another go.</p>
      )}
      {leg.continentDone && (
        <div className="leg-result__stamped">
          <strong>
            {continent.icon} {continent.name} stamped!
          </strong>{' '}
          +100 coins{skins.length > 0 && <> and a new globe: {skins.join(' and ')}</>}.{' '}
          {leg.worldExplorer
            ? 'You’ve flown round the whole world. You’re a World Explorer!'
            : next && `Your visa for ${next.name} comes through tomorrow.`}
        </div>
      )}
    </div>
  );
}

function TourActions({ game, onTour }) {
  const { continent, leg } = game.leg;
  const passed = (game.profile.tour?.legs?.[`${continent}-${leg}`]?.stars ?? 0) > 0;
  const hasNext = passed && leg < LEGS.length && !game.gain?.leg?.continentDone;
  return (
    <div className="summary__actions">
      {hasNext ? (
        <button type="button" className="btn-game btn-game--go" onClick={() => game.start('tour', { continent, leg: leg + 1 })}>
          Next leg
        </button>
      ) : (
        !passed && (
          <button type="button" className="btn-game btn-game--go" onClick={() => game.start('tour', { continent, leg })}>
            Try again
          </button>
        )
      )}
      <button type="button" className={`btn-game ${!hasNext && passed ? 'btn-game--go' : 'btn-game--ghost'}`} onClick={onTour}>
        Back to the tour
      </button>
    </div>
  );
}

/** Countries (and whole continents) mastered in this game. */
function MasteryNews({ gain, index }) {
  const news = gain?.mastery;
  if (!news?.newCountries?.length && !news?.newContinents?.length) return null;
  const names = news.newCountries.map((c) => index.get(c)?.name ?? c);
  return (
    <div className="mastery-news" role="status">
      {names.length > 0 && (
        <p>
          🎓 Mastered: <strong>{names.join(', ')}</strong> (+{names.length * 5} coins)
        </p>
      )}
      {news.newContinents.map((id) => (
        <p key={id}>
          🌐 Every country in <strong>{CONTINENT_BY_ID.get(id)?.name}</strong> mastered! (+50 coins)
        </p>
      ))}
    </div>
  );
}
