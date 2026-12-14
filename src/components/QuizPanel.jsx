import { QUIZ_MODES, verdict } from '../utils/quiz';
import Flag from './Flag';

/** The quiz box: pick a mode, answer 10 questions, see the score. */
export default function QuizPanel({ quiz, index }) {
  const { mode, question, picked, score, streak, total, finished, best } = quiz;
  const nameOf = (code) => index.get(code)?.name ?? code;

  let body;
  if (!mode) {
    body = (
      <>
        <p className="quiz__intro">Pick a quiz. Each round has 10 questions.</p>
        <ul className="quiz__modes">
          {Object.entries(QUIZ_MODES).map(([key, m]) => (
            <li key={key}>
              <button type="button" className="quiz__mode" onClick={() => quiz.start(key)}>
                <span className="quiz__mode-name">{m.label}</span>
                <span className="quiz__mode-blurb">{m.blurb}</span>
                {best[key] > 0 && <span className="quiz__best">Best {best[key]}/10</span>}
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  } else if (finished) {
    body = (
      <div className="quiz__done">
        {total === 0 ? (
          <p>There isn’t enough country data for this quiz yet.</p>
        ) : (
          <>
            <p className="quiz__score-big">
              {score}/{total}
            </p>
            <p>{verdict(score, total)}</p>
            <p className="muted">Best in {QUIZ_MODES[mode].label}: {best[mode] ?? score}/{total}</p>
          </>
        )}
        <div className="quiz__actions">
          <button type="button" className="btn btn--primary" onClick={() => quiz.start(mode)}>Play again</button>
          <button type="button" className="btn" onClick={quiz.menu}>Other quizzes</button>
        </div>
      </div>
    );
  } else if (question) {
    const right = picked && picked === question.answer;
    body = (
      <>
        <div className="quiz__meta">
          <span>
            Question {quiz.index + 1} of {total}
          </span>
          <span>
            Score {score}
            {streak >= 3 ? ` · 🔥 ${streak} in a row` : ''}
          </span>
        </div>
        <div className="quiz__progress" aria-hidden="true">
          <span style={{ width: `${((quiz.index + (picked ? 1 : 0)) / total) * 100}%` }} />
        </div>
        {question.mode === 'flags' && <Flag flag={question.flag} name="the mystery country" className="quiz__flag" />}
        <p className="quiz__prompt" id="quiz-prompt">{question.prompt}</p>

        {question.mode === 'find' ? (
          !picked && <p className="quiz__hint">Spin the globe and tap the country. Small islands aren’t on the map.</p>
        ) : (
          <ul className="quiz__options" aria-labelledby="quiz-prompt">
            {question.options.map((o) => {
              const state = !picked ? '' : o.code === question.answer ? ' is-right' : o.code === picked ? ' is-wrong' : ' is-dim';
              return (
                <li key={o.code}>
                  <button type="button" className={`quiz__option${state}`} disabled={Boolean(picked)} onClick={() => quiz.answer(o.code)}>
                    {o.flag && <Flag flag={o.flag} name={o.label} className="quiz__option-flag" />}
                    {o.label}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {picked && (
          <div className={`quiz__feedback ${right ? 'is-right' : 'is-wrong'}`} role="status">
            <p>
              {right ? 'Correct! ' : 'Not quite. '}
              {question.mode === 'find' && !right && `You tapped ${nameOf(picked)}. `}
              {!right && `The answer is ${question.mode === 'capitals' ? `${question.options.find((o) => o.code === question.answer)?.label}` : nameOf(question.answer)}.`}
            </p>
            <button type="button" className="btn btn--primary" onClick={quiz.next} autoFocus>
              {quiz.index + 1 >= total ? 'See score' : 'Next question'}
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <section className="quiz" aria-label="Quiz">
      <div className="quiz__head">
        <h2 className="quiz__title">{mode ? `${QUIZ_MODES[mode].label} quiz` : 'Quiz'}</h2>
        <button type="button" className="panel__close quiz__close" onClick={quiz.close} aria-label="Close quiz">
          ×
        </button>
      </div>
      {body}
    </section>
  );
}
