/** Loading spinner or error card shown over the globe area. */
export function Loader({ label = 'Loading…' }) {
  return (
    <div className="overlay" role="status">
      <div className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function ErrorCard({ title, message, onRetry }) {
  return (
    <div className="overlay" role="alert">
      <div className="card">
        <h2>{title}</h2>
        {message && <p>{message}</p>}
        {onRetry && (
          <button type="button" className="btn" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

/** Thin banner along the top for problems that don't block the globe. */
export function Banner({ children, onRetry }) {
  return (
    <div className="banner" role="alert">
      <span>{children}</span>
      {onRetry && (
        <button type="button" className="btn btn--small" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
