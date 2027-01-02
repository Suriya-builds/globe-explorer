import { useState } from 'react';
import { GAME_MODES, packQuestions } from '../utils/game';
import { challengeUrl, encodeChallenge, readName, saveName, shareText } from '../utils/challenge';
import { formatNumber } from '../utils/format';

/**
 * "Challenge a friend" after a game: a name, then a link with this game's
 * exact questions and score, sent with the phone's share sheet or copied.
 */
export function ChallengeShare({ game, onSent, label = 'Challenge a friend' }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(readName);
  const [status, setStatus] = useState('');
  const [link, setLink] = useState('');

  const makeLink = () => {
    const code = encodeChallenge({
      mode: game.mode,
      questions: packQuestions(game.questions),
      name,
      score: game.score,
      rounds: game.results.map((r) => r.points),
    });
    return challengeUrl(code);
  };

  const send = async () => {
    saveName(name);
    const url = makeLink();
    setLink(url);
    const text = shareText({ mode: game.mode, score: game.score, name });
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Globe Explorer challenge', text, url });
        setStatus('Sent! When your friend plays, they’ll see your score to beat.');
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setStatus('Link copied. Paste it to a friend in any chat.');
      }
      onSent?.();
    } catch (err) {
      if (err?.name === 'AbortError') return; // closed the share sheet
      setStatus('Copy the link below and send it to a friend.');
      onSent?.();
    }
  };

  if (!open) {
    return (
      <button type="button" className="btn-game btn-game--sun" onClick={() => setOpen(true)}>
        🥊 {label}
      </button>
    );
  }
  return (
    <div className="challenge-share" role="group" aria-label="Challenge a friend">
      <p className="challenge-share__lede">
        Your friend gets these exact {game.questions.length > 20 ? 'countries' : `${game.questions.length} questions`} and your{' '}
        {formatNumber(game.score)} to beat. No sign-up needed.
      </p>
      <label className="challenge-share__field">
        <span>Your name</span>
        <input type="text" value={name} maxLength={20} placeholder="So they know who it’s from" onChange={(e) => setName(e.target.value.slice(0, 20))} />
      </label>
      <button type="button" className="btn-game btn-game--go" onClick={send}>
        Send the challenge
      </button>
      {status && (
        <p className="challenge-share__status" role="status">
          {status}
        </p>
      )}
      {link && (
        <label className="challenge-share__field">
          <span>Challenge link</span>
          <input type="text" readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Challenge link" />
        </label>
      )}
    </div>
  );
}

/** After playing a friend's challenge: who won, and the rounds side by side. */
export function HeadToHead({ game, index }) {
  const { against, verdict } = game;
  if (!against || !verdict) return null;
  const headline =
    verdict.outcome === 'win'
      ? `You beat ${against.name} by ${formatNumber(verdict.by)}!`
      : verdict.outcome === 'lose'
        ? `${against.name} wins by ${formatNumber(verdict.by)}.`
        : `A tie with ${against.name}!`;
  const blitz = Boolean(GAME_MODES[game.mode]?.blitz);
  return (
    <div className={`versus versus--${verdict.outcome}`} role="status" aria-label="Challenge result">
      <p className="versus__headline">{headline}</p>
      <div className="versus__scores">
        <span>
          <strong>You</strong> {formatNumber(game.score)}
        </span>
        <span className="versus__vs" aria-hidden="true">
          vs
        </span>
        <span>
          <strong>{against.name}</strong> {formatNumber(against.score)}
        </span>
      </div>
      {!blitz && against.rounds.length === game.results.length && (
        <ol className="versus__rounds" aria-label="Round by round">
          {game.results.map((r, i) => {
            const e = index.get(r.subject ?? r.answer);
            const theirs = against.rounds[i] ?? 0;
            return (
              <li key={i}>
                <span className="versus__name">{e?.name ?? r.answer}</span>
                <span className={r.points >= theirs ? 'is-ahead' : ''}>{formatNumber(r.points)}</span>
                <span className={theirs >= r.points ? 'is-ahead' : ''}>{formatNumber(theirs)}</span>
              </li>
            );
          })}
        </ol>
      )}
      {verdict.outcome === 'win' && <p className="versus__bonus">+25 coins for the win</p>}
    </div>
  );
}

/** The menu's card for a challenge link a friend sent. */
export function IncomingChallenge({ challenge, ready, globeOk, error, onAccept, onDismiss }) {
  const m = GAME_MODES[challenge.mode];
  const needs3d = m.onGlobe && !globeOk;
  return (
    <div className="challenge-card" role="region" aria-labelledby="challenge-title">
      <p id="challenge-title" className="challenge-card__title">
        🥊 {challenge.name} challenges you!
      </p>
      <p className="challenge-card__line">
        {m.icon} {m.label}: <strong>{formatNumber(challenge.score)}</strong> to beat, with the same questions they had.
      </p>
      {needs3d && <p className="challenge-card__note">This game needs the 3D globe, which this browser can’t show.</p>}
      {error && <p className="challenge-card__note">{error}</p>}
      <div className="challenge-card__actions">
        <button type="button" className="btn-game btn-game--go" onClick={onAccept} disabled={!ready || needs3d || Boolean(error)}>
          {ready ? 'Accept the challenge' : 'Loading…'}
        </button>
        <button type="button" className="btn-game btn-game--ghost btn-game--small" onClick={onDismiss}>
          Not now
        </button>
      </div>
    </div>
  );
}
